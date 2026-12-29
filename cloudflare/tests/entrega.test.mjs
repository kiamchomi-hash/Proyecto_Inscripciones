import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createTestHarness } from 'wrangler';
import { insertarCatalogo } from './fixtures/catalogo-home.mjs';
import {
  buscarRedireccion, redireccionDeHost, ubicacionRedireccion,
} from '../src/entrega/redirects.ts';
import { destinoRetirada, esDestinoRetirado } from '../src/entrega/retiradas.ts';
import { aplicarCabeceras, cabecerasAssets, robotsDeRuta } from '../src/entrega/cabeceras.ts';
import { generarRobots, generarSitemap } from '../src/entrega/sitemap-xml.ts';
import { construirSitemap } from '../src/entrega/sitemap.ts';
import { CARRERAS_NO_INDEXADAS, robotsCarrera } from '../src/entrega/noindex.ts';
import { datosSitemap } from '../src/datos/sitemap.ts';
import {
  CABECERAS_ESPERADAS, HSTS_ESPERADO, NOINDEX,
} from '../../lib/vigilancia-esperado.ts';

const CONFIG = './dist/server/wrangler.json';

// Unidad: serialización, redirects y política de cabeceras. No toca red ni D1.
test('las tecnicaturas de Siglo 21 que comparten carrera con Teclab no se indexan', () => {
  for (const ruta of [
    '/carreras/siglo-21-video-juegos',
    '/carreras/tecnicatura-en-higiene-y-seguridad-laboral',
    '/carreras/tecnicatura-en-direccion-de-protocolo-organizacion-de-eventos-y-rrpp',
  ]) {
    assert.ok(CARRERAS_NO_INDEXADAS.has(ruta), ruta);
    assert.equal(robotsCarrera(ruta), 'noindex, follow', ruta);
  }
  // Sus pares de Teclab siguen indexadas.
  assert.equal(robotsCarrera('/carreras/tecnicatura-superior-en-desarrollo-de-videojuegos'), undefined);
});

test('robots.txt reproduce exactamente las reglas de app/robots.ts', () => {
  assert.equal(
    generarRobots(),
    'User-Agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: https://www.siglo21sur.com/sitemap.xml\n',
  );
});

test('el sitemap serializa igual que Next, con xmlns:image sólo si hay imágenes', () => {
  const simple = generarSitemap([
    { url: 'https://www.siglo21sur.com', changeFrequency: 'monthly', priority: 1 },
  ]);
  assert.equal(simple, '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + '<url>\n<loc>https://www.siglo21sur.com</loc>\n<changefreq>monthly</changefreq>\n<priority>1</priority>\n</url>\n'
    + '</urlset>\n');

  const conImagen = generarSitemap([{
    url: 'https://www.siglo21sur.com/novedades/articulo/x',
    images: ['https://www.siglo21sur.com/imagenes/x.webp'],
    lastModified: '2026-10-24T00:00:00.000Z',
    changeFrequency: 'monthly',
    priority: 0.6,
  }]);
  assert.match(conImagen, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
  assert.equal(conImagen.indexOf('<image:image>') < conImagen.indexOf('<lastmod>'), true);
  assert.match(conImagen, /<image:loc>https:\/\/www\.siglo21sur\.com\/imagenes\/x\.webp<\/image:loc>/);
});

test('el sitemap busca la portada de Teclab también por nombre_corto', () => {
  const entradas = construirSitemap({
    carreras: [{
      nombre: 'Experiencia del Cliente', nombre_corto: 'Customer Experience',
      prefix: 'Tecnicatura Superior en', nivel: 'Teclab - Gestión',
      slides: null, updated_at: '2026-10-30T16:59:48.951Z', proximamente: false,
    }],
    materias: [], totalNovedades: 0, articulos: [],
  });
  const ficha = entradas.find(e => e.url.includes('/carreras/') && e.url.endsWith('experiencia-del-cliente'));
  assert.ok(ficha, 'la ficha tiene que estar en el sitemap');
  assert.deepEqual(ficha.images, ['https://www.siglo21sur.com/imagenes/teclab/carreras/customer-experience.webp']);
});

test('datosSitemap lee nombre_corto de D1 y lo pasa al sitemap', async () => {
  const consultas = [];
  const fila = {
    nombre: 'Experiencia del Cliente', nombre_corto: 'Customer Experience',
    prefix: 'Tecnicatura Superior en', nivel: 'Teclab - Gestión',
    slides: null, updated_at: null, proximamente: 0,
  };
  const db = {
    prepare(sql) {
      consultas.push(sql);
      return {
        all: async () => ({ results: sql.includes('FROM carreras') ? [fila] : [] }),
        first: async () => 0,
      };
    },
  };
  const datos = await datosSitemap(db);
  assert.match(consultas.find(sql => sql.includes('FROM carreras')), /\bnombre_corto\b/);
  assert.equal(datos.carreras[0].nombre_corto, 'Customer Experience');
});

test('el sitemap escapa los caracteres XML de URLs e imágenes', () => {
  const sitemap = generarSitemap([{
    url: 'https://www.siglo21sur.com/carreras/x?a=1&b=2',
    images: ['https://www.siglo21sur.com/imagenes/x.webp?w=1&h=2'],
  }]);
  assert.match(sitemap, /<loc>https:\/\/www\.siglo21sur\.com\/carreras\/x\?a=1&amp;b=2<\/loc>/);
  assert.match(sitemap, /<image:loc>https:\/\/www\.siglo21sur\.com\/imagenes\/x\.webp\?w=1&amp;h=2<\/image:loc>/);
});

test('redirects: códigos exactos, barra final y query conservada', () => {
  const casos = [
    ['/index.html', '/', 308],
    ['/contactos', '/contacto', 308],
    ['/novedades', '/novedades/1', 308],
    ['/carreras', '/', 308],
    ['/clases-apoyo/fisico-quimica', '/clases-apoyo/fisica', 301],
    ['/novedades/articulo/segundo-semestre-2026-inicio-3-de-agosto', '/novedades/articulo/inicio-de-clases', 301],
    ['/novedades/articulo/teclab-tecnicaturas-online', '/teclab', 301],
    ['/carrera/licenciatura-en-administracion', '/carreras/licenciatura-en-administracion', 308],
    ['/carreras/licenciatura-en-agroinformatica', '/', 301],
    ['/carreras/tecnicatura-superior-en-fintech', '/', 308],
    ['/carreras/diplomatura-en-inteligencia-artificial', '/', 302],
    ['/carreras/tecnicatura-superior-en-energias-renovables', '/', 301],
    ['/carreras/tecnicatura-superior-en-gestion-de-energias-renovables', '/', 301],
    ['/carreras/tecnicatura-en-videojuegos', '/carreras/siglo-21-video-juegos', 301],
    ['/carreras/tecnicatura-en-videojuegos/inscripcion', '/carreras/siglo-21-video-juegos', 301],
  ];
  for (const [ruta, destino, estado] of casos) {
    const redireccion = buscarRedireccion(ruta);
    assert.ok(redireccion, ruta);
    assert.equal(redireccion.estado, estado, ruta);
    assert.equal(redireccion.destino, destino, ruta);
    assert.equal(ubicacionRedireccion(redireccion, '?origen=prueba'), `${destino}?origen=prueba`, ruta);
    // La barra final se normaliza antes de buscar, como en Next.
    const conBarra = buscarRedireccion(`${ruta}/`);
    assert.equal(conBarra?.destino ?? destino, destino, `${ruta}/`);
  }

  // Rutas que no son un redirect de config: la ficha existe o está diferida.
  for (const ruta of [
    '/carreras/licenciatura-en-administracion',
    '/carreras/licenciatura-en-administracion/inscripcion',
    '/carrera/una/ruta/con/barras',
    '/no-existe',
  ]) {
    assert.equal(buscarRedireccion(ruta), null, ruta);
  }
});

test('redirects de fichas .md: bajas y renombres conservan su forma', () => {
  // Las bajas van al mismo destino que su HTML, sin pegarle `.md`.
  const bajas = [
    ['/carreras/licenciatura-en-nutricion.md', '/', 301],
    ['/carreras/tecnicatura-superior-en-comercio-exterior.md', '/teclab', 301],
  ];
  for (const [ruta, destino, estado] of bajas) {
    const redireccion = buscarRedireccion(ruta);
    assert.ok(redireccion, ruta);
    assert.equal(redireccion.destino, destino, ruta);
    assert.equal(redireccion.estado, estado, ruta);
  }

  // Un renombre a ficha activa conserva `.md`.
  const activo = buscarRedireccion('/carreras/tecnicatura-superior-en-customer-experience.md');
  assert.ok(activo);
  assert.equal(activo.destino, '/carreras/tecnicatura-superior-en-experiencia-del-cliente.md');
  assert.equal(activo.estado, 301);

  // Un renombre a ficha retirada conserva `.md`; el middleware lo manda en un
  // solo salto a topykly con la extensión.
  const retirada = buscarRedireccion('/carreras/diplomatura-en-fraude-financiero-y-digital.md');
  assert.ok(retirada);
  assert.equal(retirada.destino, '/carreras/diplomatura-en-prevencion-de-fraude-financiero-y-digital.md');
  assert.equal(retirada.estado, 301);
  assert.equal(esDestinoRetirado(retirada.destino), true);
  assert.equal(destinoRetirada(retirada.destino),
    'https://topykly.com/carreras/diplomatura-en-prevencion-de-fraude-financiero-y-digital.md');

  // La versión HTML del mismo renombre sigue yendo sin `.md`.
  const retiradaHtml = buscarRedireccion('/carreras/diplomatura-en-fraude-financiero-y-digital');
  assert.ok(retiradaHtml);
  assert.equal(retiradaHtml.destino, '/carreras/diplomatura-en-prevencion-de-fraude-financiero-y-digital');
  assert.equal(esDestinoRetirado(retiradaHtml.destino), true);
  assert.equal(destinoRetirada(retiradaHtml.destino),
    'https://topykly.com/carreras/diplomatura-en-prevencion-de-fraude-financiero-y-digital');
});

test('redirects de host: apex al dominio propio, sin bucles ni localhost', () => {
  for (const host of ['siglo21sur.com', 'siglo21sur.com:443']) {
    const redireccion = redireccionDeHost(host, '/carreras/x');
    assert.deepEqual(redireccion, { destino: 'https://www.siglo21sur.com/carreras/x', estado: 308 }, host);
    assert.equal(ubicacionRedireccion(redireccion, '?a=1'),
      'https://www.siglo21sur.com/carreras/x?a=1', host);
  }
  for (const host of ['www.siglo21sur.com', '127.0.0.1:4329', 'localhost:4329', 'preview.example']) {
    assert.equal(redireccionDeHost(host, '/'), null, host);
  }
});

test('X-Robots-Tag se decide por ruta: público sin noindex, privado y 404 con noindex', () => {
  const casos = [
    ['/', 200, null],
    ['/carreras/licenciatura-en-administracion', 200, null],
    ['/novedades/1', 200, null],
    ['/api/formularios', 405, 'noindex'],
    ['/imagenes', 200, 'noindex, nofollow'],
    ['/carreras/licenciatura-en-administracion/inscripcion', 200, 'noindex, follow'],
    ['/teclab/inscripcion', 200, 'noindex, follow'],
    ['/no-existe', 404, 'noindex, nofollow'],
  ];
  for (const [ruta, estado, esperado] of casos) {
    assert.equal(robotsDeRuta(ruta, estado), esperado, ruta);
  }
  // La autoinscripción se dio de baja el 27/10/2026: ninguna ruta `/inscripcion/`
  // tiene regla propia; si no existe, la cubre el 404.
  assert.equal(robotsDeRuta('/inscripcion/codigo', 404), 'noindex, nofollow');
  assert.equal(robotsDeRuta('/inscripcion/codigo', 200), null);

  // No pisa lo que la ruta ya decidió (no-referrer y cache propio), y agrega
  // las cabeceras globales que sí vienen de next.config.ts.
  const original = new Response('x', { status: 200, headers: {
    'Cache-Control': 'public, max-age=0, must-revalidate', 'Referrer-Policy': 'no-referrer',
  } });
  const respuesta = aplicarCabeceras(original, { ruta: '/carreras/licenciatura-en-administracion/inscripcion', estado: 200 });
  assert.equal(respuesta.headers.get('Referrer-Policy'), 'no-referrer');
  assert.equal(respuesta.headers.get('Cache-Control'), 'public, max-age=0, must-revalidate');
  assert.equal(respuesta.headers.get('X-Robots-Tag'), 'noindex, follow');
  assert.match(respuesta.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.equal(respuesta.headers.get('Strict-Transport-Security'),
    'max-age=63072000; includeSubDomains; preload');
});

test('la CSP con hashes que genera Astro no se pisa con unsafe-inline', () => {
  const construida = "script-src 'self' 'sha256-abc'; object-src 'none'";
  const html = new Response('<html></html>', {
    status: 200, headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': construida,
    },
  });
  const pagina = aplicarCabeceras(html, { ruta: '/', estado: 200 });
  assert.equal(pagina.headers.get('Content-Security-Policy'), construida);
  assert.equal(pagina.headers.get('X-Frame-Options'), 'DENY');

  const api = aplicarCabeceras(new Response('{}', {
    status: 200, headers: { 'Content-Type': 'application/json' },
  }), { ruta: '/api/estado', estado: 200 });
  const csp = api.headers.get('Content-Security-Policy');
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
  assert.match(csp, /script-src 'self' https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp, /frame-ancestors 'none'/);
});

test('la cabecera Link apunta al llms.txt en las páginas y en nada más', () => {
  const html = new Response('<html></html>', {
    status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
  const pagina = aplicarCabeceras(html, { ruta: '/', estado: 200 });
  assert.equal(pagina.headers.get('Link'),
    '</index.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"');

  // El propio archivo, el sitemap y las APIs no son páginas que describir.
  for (const [tipo, ruta] of [
    ['text/markdown; charset=utf-8', '/llms.txt'],
    ['application/xml', '/sitemap.xml'],
    ['text/plain', '/robots.txt'],
    ['application/json', '/api/estado'],
  ]) {
    const respuesta = aplicarCabeceras(new Response('x', {
      status: 200, headers: { 'Content-Type': tipo },
    }), { ruta, estado: 200 });
    assert.equal(respuesta.headers.get('Link'), null, ruta);
  }

  // Un 404 no describe nada.
  const inexistente = aplicarCabeceras(new Response('<html></html>', {
    status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' },
  }), { ruta: '/no-existe', estado: 404 });
  assert.equal(inexistente.headers.get('Link'), null);

  // Si la ruta ya trajo su propia cabecera `Link`, no se pisa.
  const propia = aplicarCabeceras(new Response('<html></html>', {
    status: 200, headers: {
      'Content-Type': 'text/html; charset=utf-8',
      Link: '</carreras/x.md>; rel="alternate"; type="text/markdown"',
    },
  }), { ruta: '/carreras/x', estado: 200 });
  assert.equal(propia.headers.get('Link'), '</carreras/x.md>; rel="alternate"; type="text/markdown"');
});

test('_headers de assets lleva seguridad y cache, sin cabeceras de HTML', () => {
  const contenido = cabecerasAssets();
  assert.match(contenido, /^\/\*\n/m);
  assert.match(contenido, /Content-Security-Policy: .*frame-ancestors 'none'/);
  assert.match(contenido, /Strict-Transport-Security: max-age=63072000/);
  assert.match(contenido, /X-Content-Type-Options: nosniff/);
  assert.match(contenido, /\/_astro\/\*\n  Cache-Control: public, max-age=31536000, immutable/);
  // Los derivados llevan el hash del original en el nombre: pueden ser inmutables.
  assert.match(contenido, /\/derivados\/\*\n  Cache-Control: public, max-age=31536000, immutable/);
  assert.match(contenido, /\/imagenes\/\*\n  Cache-Control: public, max-age=86400/);
  // Los programas de Teclab son archivos pesados que se sirven tal cual.
  assert.match(contenido, /\/planes\/\*\n  Cache-Control: public, max-age=86400, stale-while-revalidate=604800\n  X-Robots-Tag: noindex\n/);
  // Los PDF de los planes competían con la ficha en Google: son la única
  // excepción. Ningún otro asset lleva X-Robots-Tag ni no-store.
  const sinPlanes = contenido.replace(/\/planes\/\*\n(  .*\n)+/, '');
  assert.doesNotMatch(sinPlanes, /X-Robots-Tag|no-store/i);
});

test('precarga sólo la fuente del título que corresponde a cada ficha', async t => {
  const astro = createTestHarness({ workers: [{ configPath: CONFIG }] });
  t.after(() => astro.close());
  await astro.listen();
  const worker = astro.getWorker();
  await worker.applyD1Migrations('DB');
  await insertarCatalogo((await worker.getEnv()).DB);

  for (const [ruta, fuente] of [
    ['/carreras/licenciatura-en-administracion', 'bricolage-grotesque-latin-700.woff2'],
    ['/carreras/tecnicatura-en-programacion', 'manrope-latin-700.woff2'],
    ['/carreras/curso-de-inteligencia-artificial', 'manrope-latin-700.woff2'],
    ['/', null],
  ]) {
    const respuesta = await astro.fetch(ruta);
    assert.equal(respuesta.status, 200, ruta);
    const head = (await respuesta.text()).split('</head>', 1)[0];
    const precargas = [...head.matchAll(/<link\b[^>]*>/g)].map(([link]) => link)
      .filter(link => link.includes('rel="preload"') && link.includes('as="font"')
        && /\/fuentes\/(?:inter|bricolage-grotesque|manrope)-latin[-.]/.test(link));
    assert.deepEqual(precargas.map(link => link.match(/href="([^"]+)"/)?.[1]),
      ['/fuentes/inter-latin.woff2', ...(fuente ? [`/fuentes/${fuente}`] : [])], ruta);
    if (fuente) {
      assert.match(precargas[1], /\btype="font\/woff2"/);
      assert.match(precargas[1], /\bcrossorigin(?:[\s=>])/);
    }
  }
  for (const fuente of ['bricolage-grotesque-latin-700.woff2', 'manrope-latin-700.woff2']) {
    const respuesta = await astro.fetch(`/fuentes/${fuente}`);
    assert.equal(respuesta.status, 200, fuente);
    assert.equal(Buffer.from(await respuesta.arrayBuffer()).toString('ascii', 0, 4), 'wOF2');
  }
});

// Integración: build compilado en workerd y D1 efímero, sin red externa.
test('Excel: página presencial del centro, sin calendario ni marcas de las casas', async t => {
  const astro = createTestHarness({ workers: [{ configPath: CONFIG }] });
  t.after(() => astro.close());
  await astro.listen();
  const ruta = '/clases-apoyo/computacion/excel';
  const pagina = await astro.fetch(ruta);
  assert.equal(pagina.status, 200);
  assert.ok(pagina.headers.get('link')?.includes(`${ruta}.md`));
  const html = await pagina.text();
  assert.match(html, /<body data-solo-centro/);
  assert.ok(html.includes(`rel="canonical" href="https://www.siglo21sur.com${ruta}"`));
  assert.match(html, /logo_cau-160\.webp/);
  assert.match(html, /href="\/clases-apoyo\/computacion"/);
  assert.match(html, /<h1\b[^>]*>Clases de <em\b[^>]*>Excel<\/em>/);
  assert.equal(html.match(/<dt\b/g)?.length, 6);
  assert.equal(html.match(/href="https:\/\/wa\.me\//g)?.length, 1);
  assert.match(html, /property="og:image" content="https:\/\/www\.siglo21sur\.com\/imagenes\/og\/clases-excel\.jpg"/);
  assert.doesNotMatch(html, /Siglo 21|Teclab|UFASTA|<form\b|reserva-clase|favicon\.ico/i);
  const md = await astro.fetch(`${ruta}.md`);
  assert.equal(md.status, 200);
  for (const texto of [html, await md.text()]) {
    assert.doesNotMatch(texto, /verificador|corrección automática/i);
    for (const dato of ['Guaminí 4876', 'Villa Lugano', 'presenciales', 'BUSCARV', 'simulacros', 'https://wa.me/5491132973801']) {
      assert.ok(texto.includes(dato), dato);
    }
  }
  const worker = astro.getWorker();
  await worker.applyD1Migrations('DB');
  await insertarCatalogo((await worker.getEnv()).DB);
  for (const origen of ['/clases-apoyo', '/clases-apoyo/computacion']) {
    const respuesta = await astro.fetch(origen);
    assert.ok((await respuesta.text()).includes(`href="${ruta}"`), origen);
  }
  for (const origen of ['/llms.txt', '/clases-apoyo.md', '/sitemap.xml']) {
    assert.ok((await (await astro.fetch(origen)).text()).includes(`https://www.siglo21sur.com${ruta}`), origen);
  }
});

test('sitemap, robots y cabeceras reales en el build compilado', async t => {
  assert.ok(existsSync(CONFIG),
    'Falta el build de Astro: correr `npm --prefix cloudflare run build` antes de test:entrega.');
  const astro = createTestHarness({ workers: [{ configPath: CONFIG }] });
  t.after(() => astro.close());
  await astro.listen();
  const worker = astro.getWorker();
  await worker.applyD1Migrations('DB');
  await insertarCatalogo((await worker.getEnv()).DB);

  const sitemap = await astro.fetch('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.equal(sitemap.headers.get('content-type'), 'application/xml');
  assert.equal(sitemap.headers.get('x-robots-tag'), null);
  assert.equal(sitemap.headers.get('cache-control'), 'no-store');
  assert.match(sitemap.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const xml = await sitemap.text();
  const locales = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
  assert.deepEqual(locales, [
    'https://www.siglo21sur.com',
    'https://www.siglo21sur.com/teclab',
    'https://www.siglo21sur.com/teclab/test-vocacional',
    'https://www.siglo21sur.com/clases-apoyo',
    'https://www.siglo21sur.com/clases-apoyo/computacion/excel',
    'https://www.siglo21sur.com/contacto',
    'https://www.siglo21sur.com/faq',
    'https://www.siglo21sur.com/test-vocacional',
    'https://www.siglo21sur.com/calendario-academico',
    'https://www.siglo21sur.com/sobre-nosotros',
    'https://www.siglo21sur.com/carreras/licenciatura-en-administracion',
    'https://www.siglo21sur.com/carreras/contador-publico',
    'https://www.siglo21sur.com/carreras/tecnicatura-superior-en-programacion',
    'https://www.siglo21sur.com/carreras/tecnicatura-en-desarrollo-de-software',
    'https://www.siglo21sur.com/carreras/curso-de-inteligencia-artificial',
    // Renombre viejo: redirige a la ficha vigente.
    'https://www.siglo21sur.com/carreras/tecnicatura-en-programacion',
    'https://www.siglo21sur.com/clases-apoyo/matematica',
    'https://www.siglo21sur.com/clases-apoyo/computacion',
    'https://www.siglo21sur.com/novedades/1',
    'https://www.siglo21sur.com/novedades/2',
    'https://www.siglo21sur.com/novedades/3',
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17]
      .map(id => `https://www.siglo21sur.com/novedades/articulo/novedad-sintetica-${id}`),
  ]);
  for (const excluida of [
    '/carreras/maestria-en-gestion-educativa',
    '/carreras/licenciatura-en-agroinformatica', '/clases-apoyo/arte',
    '/clases-apoyo/oculta', '/novedades/articulo/novedad-sintetica-13', '/novedades/4',
    '/api/', '.env',
  ]) {
    assert.ok(!locales.some(url => url.includes(excluida)), `${excluida} no debe publicarse`);
  }
  assert.match(xml, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);

  const db = (await worker.getEnv()).DB;
  await db.prepare(`INSERT INTO carreras
    (id, nombre, nivel, modalidad, orden, prefix, nombre_corto, duracion)
    VALUES (30, 'Marketing y Publicidad Digital', 'Pregrado', 'A distancia', 90,
      'Tecnicatura', 'Marketing y Publicidad Digital', '2 años')`).run();
  for (const [id, nombre, nombreCorto] of [
    [31, 'Relaciones Laborales', 'Relaciones Laborales'],
    [32, 'Gestión Contable e Impositiva', 'Gestión Contable e Impositiva'],
    [33, 'Redes Informáticas y Telecomunicaciones', 'Redes Informáticas y Telecomunicaciones'],
  ]) {
    await db.prepare(`INSERT INTO carreras
      (id, nombre, nivel, modalidad, orden, prefix, nombre_corto, duracion)
      VALUES (?, ?, 'Pregrado', 'A distancia', ?, 'Tecnicatura', ?, '2 años')`)
      .bind(id, nombre, id, nombreCorto).run();
  }

  const sitemapActualizado = await astro.fetch('/sitemap.xml');
  assert.equal(sitemapActualizado.status, 200);
  const sitemapTexto = await sitemapActualizado.text();
  for (const ruta of [
    '/carreras/tecnicatura-en-marketing-y-publicidad-digital',
    '/carreras/tecnicatura-en-relaciones-laborales',
    '/carreras/tecnicatura-en-gestion-contable-e-impositiva',
    '/carreras/tecnicatura-en-redes-informaticas-y-telecomunicaciones',
  ]) {
    assert.ok(!sitemapTexto.includes(ruta), `${ruta} no debe aparecer en el sitemap`);
  }

  for (const [ruta, robotsEsperado] of [
    ['/carreras/tecnicatura-en-marketing-y-publicidad-digital', 'noindex, follow'],
    ['/carreras/tecnicatura-en-relaciones-laborales', 'noindex, follow'],
    ['/carreras/tecnicatura-en-gestion-contable-e-impositiva', 'noindex, follow'],
    ['/carreras/tecnicatura-en-redes-informaticas-y-telecomunicaciones', 'noindex, follow'],
    ['/carreras/tecnicatura-superior-en-programacion', undefined],
    ['/carreras/tecnicatura-en-programacion', undefined],
  ]) {
    const respuesta = await astro.fetch(ruta);
    assert.equal(respuesta.status, 200, ruta);
    const head = (await respuesta.text()).split('</head>', 1)[0];
    assert.equal(
      head.match(/<meta name="robots" content="([^"]+)">/)?.[1],
      robotsEsperado,
      ruta,
    );
  }

  await db.prepare(`INSERT INTO carreras
    (id, nombre, nivel, modalidad, orden, prefix, nombre_corto, duracion, titulo)
    VALUES (34, 'Tecnicatura Superior en Marketing Digital', 'Teclab - Gestión',
      '100% online', 34, 'Tecnicatura Superior', 'Marketing Digital', '2 años',
      'Técnico Superior en Marketing Digital')`).run();
  // La ficha del CAU no nombra la Academia, ni siquiera en las islas: las
  // relacionadas y el selector del formulario son de su casa.
  const fichaCau = await astro.fetch('/carreras/licenciatura-en-administracion');
  assert.doesNotMatch(await fichaCau.text(), /Identidad Argentina/);

  const marketingTeclab = await astro.fetch('/carreras/tecnicatura-superior-en-marketing-digital');
  assert.equal(marketingTeclab.status, 200);
  assert.match(
    (await marketingTeclab.text()).split('</head>', 1)[0],
    /<title>Tecnicatura Superior en Marketing Digital \| Teclab<\/title>/,
  );

  // Las fichas de la Academia se mudaron a topykly: el CAU responde 301 con el
  // mismo slug. Oratoria, que la Academia también retiró, va a su portada.
  const oratoria = await astro.fetch('/carreras/diplomatura-en-oratoria?q=1', { redirect: 'manual' });
  assert.equal(oratoria.status, 301);
  assert.equal(oratoria.headers.get('location'), 'https://topykly.com/');
  const oratoriaMd = await astro.fetch('/carreras/diplomatura-en-oratoria.md', { redirect: 'manual' });
  assert.equal(oratoriaMd.status, 301);
  assert.equal(oratoriaMd.headers.get('location'), 'https://topykly.com/');

  // Una ficha que no está en la lista pública pero su nivel está retirado se
  // busca en la base y también se redirige.
  await db.prepare(`INSERT INTO carreras
    (id, nombre, nivel, modalidad, orden, prefix, nombre_corto, duracion)
    VALUES (35, 'Diplomatura en Compliance', 'Identidad Argentina', 'A distancia', 100,
      'Diplomatura', 'Compliance', '4 meses')`).run();
  const compliance = await astro.fetch('/carreras/diplomatura-en-compliance', { redirect: 'manual' });
  assert.equal(compliance.status, 301);
  assert.equal(compliance.headers.get('location'), 'https://topykly.com/carreras/diplomatura-en-compliance');
  const complianceMd = await astro.fetch('/carreras/diplomatura-en-compliance.md', { redirect: 'manual' });
  assert.equal(complianceMd.status, 301);
  assert.equal(complianceMd.headers.get('location'), 'https://topykly.com/carreras/diplomatura-en-compliance.md');

  const robots = await astro.fetch('/robots.txt');
  assert.equal(robots.status, 200);  assert.equal(robots.headers.get('content-type'), 'text/plain');
  assert.equal(robots.headers.get('x-robots-tag'), null);
  assert.equal(robots.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
  assert.equal(await robots.text(), generarRobots());

  // `/llms.txt` es el mapa del sitio para los agentes de IA: se genera con la
  // misma oferta que el sitemap y con las mismas URLs.
  const llms = await astro.fetch('/llms.txt');
  assert.equal(llms.status, 200);
  assert.equal(llms.headers.get('content-type'), 'text/markdown; charset=utf-8');
  assert.equal(llms.headers.get('x-robots-tag'), null);
  assert.equal(llms.headers.get('cache-control'), 'no-store');
  // El archivo no se describe a sí mismo: la cabecera `Link` va en las páginas.
  assert.equal(llms.headers.get('link'), null);
  const markdown = await llms.text();
  assert.match(markdown, /^# Universidad Siglo 21 — CAU Villa Lugano\n/);
  assert.match(markdown, /\n## Licenciaturas de Universidad Siglo 21\n/);
  assert.match(markdown, /\n## Clases de apoyo\n/);
  assert.match(markdown, /\n## Artículos\n/);
  for (const esperado of [
    '- [Licenciatura en Administración](https://www.siglo21sur.com/carreras/licenciatura-en-administracion):',
    '- [Matemática](https://www.siglo21sur.com/clases-apoyo/matematica):',
    '- [Clases de Excel](https://www.siglo21sur.com/clases-apoyo/computacion/excel):',
    '- [Novedad destacada sintética](https://www.siglo21sur.com/novedades/articulo/novedad-sintetica-1):',
    '- [Contacto](https://www.siglo21sur.com/contacto):',
  ]) {
    assert.ok(markdown.includes(esperado), esperado);
  }
  for (const fuera of [
    '/carreras/maestria-en-gestion-educativa',
    '/carreras/licenciatura-en-agroinformatica',
    '/clases-apoyo/arte', '/clases-apoyo/oculta',
    // El artículo 13 es un borrador: no se publica.
    '/novedades/articulo/novedad-sintetica-13',
  ]) {
    assert.ok(!markdown.includes(fuera), `${fuera} no debe publicarse`);
  }

  // Cabeceras globales en HTML, y ninguna en los redirects (como Next).
  const home = await astro.fetch('/');
  assert.equal(home.status, 200);
  for (const [cabecera, valor] of [
    ['x-content-type-options', 'nosniff'],
    ['referrer-policy', 'strict-origin-when-cross-origin'],
    ['permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'],
    ['strict-transport-security', 'max-age=63072000; includeSubDomains; preload'],
  ]) {
    assert.equal(home.headers.get(cabecera), valor, cabecera);
  }
  assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(home.headers.get('x-robots-tag'), null);
  // La convención llmstxt.org: la página dice cuál es su versión para agentes.
  assert.equal(home.headers.get('link'),
    '</index.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"');

  // La lista que vigila producción (`lib/vigilancia-esperado.ts`) se cumple
  // sobre la home y sobre las rutas que exige noindex, sin relajarla.
  for (const [cabecera, patron] of Object.entries(CABECERAS_ESPERADAS)) {
    assert.match(home.headers.get(cabecera) ?? '', patron, cabecera);
  }
  assert.match(home.headers.get('strict-transport-security') ?? '', HSTS_ESPERADO);
  const respuestasNoindex = {
    '/api/formularios': await astro.fetch('/api/formularios', { method: 'POST' }),
    '/carreras/tecnicatura-superior-en-programacion/inscripcion':
      await astro.fetch('/carreras/tecnicatura-superior-en-programacion/inscripcion'),
    // La inscripción de Teclab declara el mismo noindex desde el 30/10/2026
    // (lib/vigilancia-esperado.ts): sin este pedido, la sonda no tenía contra
    // qué comparar y la prueba fallaba con «undefined».
    '/teclab/inscripcion': await astro.fetch('/teclab/inscripcion'),
  };
  for (const [ruta, patron] of NOINDEX) {
    const respuesta = respuestasNoindex[ruta];
    assert.ok(respuesta, ruta);
    assert.match(respuesta.headers.get('x-robots-tag') ?? '', patron, ruta);
  }

  const noExiste = await astro.fetch('/no-existe');
  assert.equal(noExiste.status, 404);
  assert.equal(noExiste.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(noExiste.headers.get('cache-control'), 'no-store');

  const api = await astro.fetch('/api/formularios', { method: 'POST' });
  assert.equal(api.status, 400);
  assert.equal(api.headers.get('x-robots-tag'), 'noindex');
  assert.equal((await astro.fetch('/imagenes')).headers.get('x-robots-tag'), 'noindex, nofollow');
  const inscripcion = await astro.fetch('/carreras/licenciatura-en-administracion/inscripcion');
  assert.equal(inscripcion.headers.get('x-robots-tag'), 'noindex, follow');
  // La autoinscripción se dio de baja el 27/10/2026: la ruta del enlace ya no existe.
  assert.equal((await astro.fetch('/inscripcion/EnlaceSinteticoLocal1234567890ABCD')).status, 404);

  // Assets: Workers Assets los sirve fuera del Worker; `_headers` les lleva
  // seguridad y cache, pero no X-Robots-Tag ni no-store de HTML.
  for (const ruta of ['/favicon.ico', '/imagenes/og/default.jpg']) {
    const asset = await astro.fetch(ruta);
    assert.equal(asset.status, 200, ruta);
    assert.equal(asset.headers.get('x-robots-tag'), null, ruta);
    assert.notEqual(asset.headers.get('cache-control'), 'no-store', ruta);
    assert.equal(asset.headers.get('strict-transport-security'),
      'max-age=63072000; includeSubDomains; preload', ruta);
    assert.match(asset.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.doesNotMatch(asset.headers.get('content-type') ?? '', /text\/html/, ruta);
  }
  assert.ok(readFileSync(new URL('../dist/client/_headers', import.meta.url), 'utf8').includes('Content-Security-Policy'));
});

test('sitemap con D1 vacío: sólo las páginas fijas y /novedades/1', async t => {
  assert.ok(existsSync(CONFIG), 'Falta el build de Astro.');
  const astro = createTestHarness({ workers: [{ configPath: CONFIG }] });
  t.after(() => astro.close());
  await astro.listen();
  await astro.getWorker().applyD1Migrations('DB');

  const respuesta = await astro.fetch('/sitemap.xml');
  assert.equal(respuesta.status, 200);
  const locales = [...(await respuesta.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
  assert.deepEqual(locales, [
    'https://www.siglo21sur.com',
    'https://www.siglo21sur.com/teclab',
    'https://www.siglo21sur.com/teclab/test-vocacional',
    'https://www.siglo21sur.com/clases-apoyo',
    'https://www.siglo21sur.com/clases-apoyo/computacion/excel',
    'https://www.siglo21sur.com/contacto',
    'https://www.siglo21sur.com/faq',
    'https://www.siglo21sur.com/test-vocacional',
    'https://www.siglo21sur.com/calendario-academico',
    'https://www.siglo21sur.com/sobre-nosotros',
    'https://www.siglo21sur.com/novedades/1',
  ]);
  assert.equal((await astro.fetch('/robots.txt')).status, 200);
});

test('redirects y códigos reales desde el Worker, con query y sin seguir el salto', async t => {
  assert.ok(existsSync(CONFIG), 'Falta el build de Astro.');
  const astro = createTestHarness({ workers: [{ configPath: CONFIG }] });
  t.after(() => astro.close());
  await astro.listen();
  await astro.getWorker().applyD1Migrations('DB');
  await insertarCatalogo((await astro.getWorker().getEnv()).DB);

  const casos = [
    ['/index.html?x=1', 308, '/?x=1'],
    ['/contactos?x=1', 308, '/contacto?x=1'],
    ['/novedades?pagina=2', 308, '/novedades/1?pagina=2'],
    ['/carreras?y=2', 308, '/?y=2'],
    ['/carrera/licenciatura-en-administracion?q=1', 308, '/carreras/licenciatura-en-administracion?q=1'],
    ['/clases-apoyo/fisico-quimica?z=3', 301, '/clases-apoyo/fisica?z=3'],
    ['/novedades/articulo/teclab-tecnicaturas-online?z=2', 301, '/teclab?z=2'],
    ['/carreras/licenciatura-en-agroinformatica?q=1', 301, '/?q=1'],
    ['/carreras/diplomatura-en-inteligencia-artificial', 302, '/'],
    ['/carreras/tecnicatura-superior-en-energias-renovables', 301, '/'],
    ['/carreras/tecnicatura-superior-en-gestion-de-energias-renovables', 301, '/'],
  ];
  for (const [ruta, estado, destino] of casos) {
    const respuesta = await astro.fetch(ruta, { redirect: 'manual' });
    assert.equal(respuesta.status, estado, ruta);
    assert.equal(respuesta.headers.get('location'), destino, ruta);
    // Next no agrega cabeceras de seguridad a un redirect de config.
    assert.equal(respuesta.headers.get('content-security-policy'), null, ruta);
    assert.equal(respuesta.headers.get('x-robots-tag'), null, ruta);
  }
});

test('bajas y renombres de fichas con .md responden un solo salto', async t => {
  assert.ok(existsSync(CONFIG), 'Falta el build de Astro.');
  const astro = createTestHarness({ workers: [{ configPath: CONFIG }] });
  t.after(() => astro.close());
  await astro.listen();
  await astro.getWorker().applyD1Migrations('DB');
  await insertarCatalogo((await astro.getWorker().getEnv()).DB);

  const casos = [
    // BAJAS_301: misma baja que su HTML, sin `.md` en el destino.
    ['/carreras/licenciatura-en-nutricion.md', 301, '/'],
    // BAJAS_TECLAB: a la landing de Teclab, sin `.md`.
    ['/carreras/tecnicatura-superior-en-comercio-exterior.md', 301, '/teclab'],
    // Renombre a ficha activa: sigue yendo a la ficha nueva con `.md`.
    [
      '/carreras/tecnicatura-superior-en-customer-experience.md',
      301,
      '/carreras/tecnicatura-superior-en-experiencia-del-cliente.md',
    ],
    // Renombre a ficha retirada: directo a topykly en un solo salto.
    [
      '/carreras/diplomatura-en-fraude-financiero-y-digital.md',
      301,
      'https://topykly.com/carreras/diplomatura-en-prevencion-de-fraude-financiero-y-digital.md',
    ],
    // El HTML del mismo renombre sigue yendo sin `.md`.
    [
      '/carreras/diplomatura-en-fraude-financiero-y-digital',
      301,
      'https://topykly.com/carreras/diplomatura-en-prevencion-de-fraude-financiero-y-digital',
    ],
  ];
  for (const [ruta, estado, destino] of casos) {
    const respuesta = await astro.fetch(ruta, { redirect: 'manual' });
    assert.equal(respuesta.status, estado, ruta);
    assert.equal(respuesta.headers.get('location'), destino, ruta);
  }
});

test('las rutas públicas sólo GET responden 405 con Allow a otros métodos', async t => {
  assert.ok(existsSync(CONFIG), 'Falta el build de Astro.');
  const astro = createTestHarness({ workers: [{ configPath: CONFIG }] });
  t.after(() => astro.close());
  await astro.listen();
  await astro.getWorker().applyD1Migrations('DB');
  await insertarCatalogo((await astro.getWorker().getEnv()).DB);

  // Muestra de todos los tipos de ruta pública que sólo exportan GET.
  const rutas = [
    '/robots.txt',
    '/sitemap.xml',
    '/llms.txt',
    '/index.md',
    '/faq.md',
    '/contacto.md',
    '/carreras/licenciatura-en-administracion.md',
    '/clases-apoyo.md',
    '/novedades/1.md',
    '/licencias/dm-sans.txt',
  ];
  for (const ruta of rutas) {
    const get = await astro.fetch(ruta, { redirect: 'manual' });
    assert.equal(get.status, 200, `GET ${ruta}`);
    for (const metodo of ['POST', 'PUT']) {
      const respuesta = await astro.fetch(ruta, { method: metodo, redirect: 'manual' });
      assert.equal(respuesta.status, 405, `${metodo} ${ruta}`);
      assert.equal(respuesta.headers.get('allow'), 'GET, HEAD', `Allow ${metodo} ${ruta}`);
    }
  }
});
