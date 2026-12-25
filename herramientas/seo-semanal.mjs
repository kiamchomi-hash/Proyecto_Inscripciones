#!/usr/bin/env node
// Informe semanal de SEO: baja los datos de Search Console, los cruza con el
// sitemap y con la oferta real de la base publicada, y deja un .md con los hallazgos
// duros. No propone nada — eso es criterio y lo pone el agente `estratega-seo`,
// que lee este informe cuando se lo invoca a mano.
//
//   npm run seo                # 28 dias contra los 28 anteriores, solo Argentina
//   npm run seo -- --rapido    # saltea la inspeccion URL por URL (la parte lenta)
//   npm run seo -- --dias=7
//   npm run seo -- --pais=todo # sin filtro por pais (por defecto: arg)
//
// El sitio vende en Argentina y el 95% de los clics de /carreras/ son de AR,
// pero las impresiones de otros paises llegan a posiciones 20-30 y hace tiempo
// que falsean las caidas de posicion del informe. El filtro se aplica en una
// sola parte: `consultar`, asi ninguna consulta nueva se olvida del pais. La
// inspeccion de indexacion sigue siendo por URL, sin pais.
//
// La separacion es la misma que en vigilancia.mjs: bajar y contar sale gratis
// porque no llama a ningun modelo; interpretar es lo que cuesta.
//
// Autentica con la service account de ~/.gsc/service_account.json (la misma que
// usa el MCP gsc) firmando un JWT a mano. La API de Search Console es REST
// plana, asi que no hace falta el SDK de Google ni ninguna dependencia nueva.

import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { acceso, consultar as consultarGsc, sitemaps } from './gsc.mjs';
import { buscarRedireccion } from '../cloudflare/src/entrega/redirects.ts';
import { resolverConBusqueda, consolidarFilasSeo } from './seo-rutas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const LOGS = path.join(RAIZ, 'herramientas', 'vigilancia-logs');
const ESTADO = path.join(LOGS, 'seo-estado.json');
const ULTIMO = path.join(LOGS, 'seo-ultimo.md');

const args = process.argv.slice(2);
const opcion = (nombre, porDefecto) => {
  const encontrado = args.find(a => a.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};
const RAPIDO = args.includes('--rapido');
const DIAS = Number(opcion('dias', '28'));
const SITIO = opcion('sitio', 'sc-domain:siglo21sur.com');
const BASE = opcion('base', 'https://www.siglo21sur.com');
const PAIS = opcion('pais', 'arg');

const INSPECCION = opcion('inspeccion', null);


// Search Console consolida con dos o tres dias de atraso. Si la ventana llega
// hasta hoy, los ultimos dias entran a medias y toda comparacion contra el
// periodo anterior exagera la caida.
const RETRASO_DIAS = 3;

const problemas = [];
const sugerencias = [];
const contexto = [];

const problema = (grupo, detalle) => problemas.push({ grupo, detalle });
const sugerencia = (grupo, detalle) => sugerencias.push({ grupo, detalle });

// ── Fechas ──────────────────────────────────────────────────────────────────

const iso = (d) => d.toISOString().slice(0, 10);
const hace = (dias) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - dias);
  return d;
};

const finActual = hace(RETRASO_DIAS);
const inicioActual = hace(RETRASO_DIAS + DIAS - 1);
const finPrevio = hace(RETRASO_DIAS + DIAS);
const inicioPrevio = hace(RETRASO_DIAS + DIAS * 2 - 1);

const PERIODO_ACTUAL = { startDate: iso(inicioActual), endDate: iso(finActual) };
const PERIODO_PREVIO = { startDate: iso(inicioPrevio), endDate: iso(finPrevio) };

// ── Autenticacion ───────────────────────────────────────────────────────────

// Sin Search Console este informe no tiene nada que decir, asi que la falta de
// credencial corta el proceso. El modulo lanza en vez de salir porque el otro
// que lo usa -el tablero de leads- sigue adelante con las demas fuentes.
async function token() {
  try {
    return await acceso();
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}

// ── API de Search Console ───────────────────────────────────────────────────

let ACCESO = null;

// Toda consulta de analytics va por aca. Si hay grupos previos se mete el pais
// dentro de cada uno (los grupos se combinan con OR en la API, asi que agregar
// uno aparte dejaría entrar el resto del mundo).
const consultar = (cuerpo) => {
  const grupos = cuerpo.dimensionFilterGroups ?? [];
  const conPais = PAIS === 'todo' ? grupos
    : grupos.length ? grupos.map(g => ({ ...g, filters: [...g.filters, { dimension: 'country', operator: 'equals', expression: PAIS }] }))
      : [{ groupType: 'and', filters: [{ dimension: 'country', operator: 'equals', expression: PAIS }] }];
  return consultarGsc(ACCESO, SITIO, {
    ...cuerpo,
    ...(conPais.length ? { dimensionFilterGroups: conPais } : {}),
  });
};

async function inspeccionar(url) {
  const r = await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {
    method: 'POST',
    headers: { Authorization: `Bearer ${ACCESO}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ inspectionUrl: url, siteUrl: SITIO, languageCode: 'es-AR' }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) return { url, error: `${r.status}` };
  const idx = (await r.json())?.inspectionResult?.indexStatusResult ?? {};
  return {
    url,
    verdict: idx.verdict ?? 'DESCONOCIDO',
    estado: idx.coverageState ?? '—',
    rastreo: idx.lastCrawlTime ? idx.lastCrawlTime.slice(0, 10) : null,
    robots: idx.robotsTxtState ?? null,
    canonicaGoogle: idx.googleCanonical ?? null,
  };
}

// De a cinco: la cuota son 600 inspecciones por minuto y ~115 URLs entran
// comodas, pero de a una sola el barrido tarda varios minutos.

// Inspección puntual de una URL: reemplaza la que se hacía desde el MCP de
// Search Console, cuyas 21 herramientas costaban ~11 KB de prompt en cada turno.
//   npm run seo -- --inspeccion=https://www.siglo21sur.com/calendario-academico
if (INSPECCION) {
  ACCESO = await acceso();
  console.log(JSON.stringify(await inspeccionar(INSPECCION), null, 1));
  process.exit(0);
}

// Lo que Google tiene registrado de los sitemaps de la propiedad: última
// descarga y URLs indexadas por sitemap. Era el único dato del MCP `gsc` que
// ningún script cubría.
//   npm run seo -- --sitemaps
if (args.includes('--sitemaps')) {
  const lista = await sitemaps(await acceso(), SITIO);
  const filas = lista.map(s => ({
    ruta: s.path,
    ultimaDescarga: s.lastDownloaded ?? null,
    estado: s.errors ? `errores: ${s.errors}` : (s.isPending ? 'pendiente' : 'procesado'),
    indexadas: s.contents?.[0]?.indexed ?? null,
    enviadas: s.contents?.[0]?.submitted ?? null,
  }));
  console.log(JSON.stringify(filas, null, 1));
  process.exit(0);
}async function enTanda(items, tamano, fn) {
  const salida = [];
  for (let i = 0; i < items.length; i += tamano) {
    salida.push(...await Promise.all(items.slice(i, i + tamano).map(fn)));
  }
  return salida;
}

// ── Oferta real (para no reportar carreras dadas de baja) ───────────────────

// Las carreras que salieron de la oferta siguen recibiendo trafico y redirigen
// a la home. Eso esta bien y no es un problema, pero si no se filtran copan el
// informe: hoy la pagina con mas clics del sitio es una de esas.
async function slugsDeLaOferta() {
  // Lee D1 para separar la oferta vigente de lo viejo en el informe.
  try {
    const { consultar } = await import('./d1-consulta.mjs');
    const { carreraToSlug, esCarreraVisible } = await import('../components/index/types.ts');
    const filas = consultar('SELECT id, nombre, prefix, nivel, activa, proximamente FROM carreras WHERE activa = 1');
    return new Set(filas.map(fila => ({ ...fila, activa: fila.activa === 1, proximamente: fila.proximamente === 1 }))
      .filter(esCarreraVisible).map(carreraToSlug));
  } catch (error) {
    contexto.push(`No se pudo leer carreras de la base: ${String(error.message ?? error).slice(0, 120)}`);
    return null;
  }
}

async function urlsDelSitemap() {
  // Devuelve null cuando no se pudo leer: vacío y roto no son lo mismo.
  const r = await fetch(`${BASE}/sitemap.xml`, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) {
    contexto.push(`No se pudo leer el sitemap (${r.status}).`);
    return null;
  }
  const xml = await r.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
}

// ── Criterio numerico ───────────────────────────────────────────────────────

// CTR que se espera por posicion en una busqueda informativa. No es una ley:
// sirve para ordenar cual pagina rinde peor de lo que su posicion permitiria,
// que es distinto de "cual tiene el CTR mas bajo" (las posiciones malas siempre
// tendrian el CTR mas bajo y no habria nada que hacer al respecto).
const CURVA_CTR = [null, 0.28, 0.15, 0.10, 0.07, 0.053, 0.042, 0.034, 0.028, 0.024, 0.021];

function ctrEsperado(pos) {
  if (pos <= 1) return CURVA_CTR[1];
  if (pos <= 10) {
    const bajo = Math.floor(pos);
    const alto = Math.min(10, bajo + 1);
    const t = pos - bajo;
    return CURVA_CTR[bajo] * (1 - t) + CURVA_CTR[alto] * t;
  }
  if (pos <= 20) return Math.max(0.010, 0.021 - (pos - 10) * 0.0011);
  return 0.006;
}

// ── Intencion de la consulta: marca o generica ──────────────────────────────

// La curva de arriba vale para una busqueda informativa, donde los diez
// resultados compiten de igual a igual. Una consulta de marca no es eso: quien
// escribe "martillero publico siglo 21" quiere 21.edu.ar, ve el dominio oficial
// en los primeros lugares y nos saltea aunque estemos quintos. Medido sobre 28
// dias, la marca se lleva ~78% de las impresiones nombradas y clickea a un
// tercio de lo que la curva predice.
//
// Sin separar las dos cosas, el informe entero se llena de paginas de marca
// —martillero, calendario, finanzas, todas entre 77% y 96% de consultas con
// "siglo 21" adentro— prometiendo clics que no estan ahi, y tapa a las pocas
// paginas genericas que si tienen margen.
const MARCA = /siglo\s*(21|xxi|veintiuno)|21\.edu|teclab|identidad\s+argentina|universidad\s+(de\s+)?lugano|cau|siglo21sur/i;

const esDeMarca = (consulta) => MARCA.test(consulta);

/**
 * Cuanto se despega la realidad de la curva, por intencion.
 *
 * En vez de inventar una segunda curva para marca, se mide el desvio contra la
 * que ya hay: para cada fila se calculan los clics que la curva predeciria y se
 * compara con los que hubo. El cociente es el factor. Se recalcula en cada
 * corrida, asi que sigue solo los cambios de la SERP y del sitio, y no hay
 * ningun numero magico que envejezca en el codigo.
 *
 * Los limites son para que un periodo flaco no de un factor absurdo: con pocos
 * clics el cociente salta mucho. Fuera de rango se cae al valor de referencia
 * medido el 25/08/2026 (marca 0.28, generica 0.45).
 */
function factoresPorIntencion(filas) {
  const acumular = (predicado, porDefecto) => {
    let clics = 0;
    let esperados = 0;
    for (const f of filas) {
      if (!predicado(f.keys[0])) continue;
      clics += f.clicks;
      esperados += ctrEsperado(f.position) * f.impressions;
    }
    // Menos de 300 impresiones esperadas no alcanza para calibrar nada.
    if (esperados < 300 * 0.02) return porDefecto;
    const factor = clics / esperados;
    return factor >= 0.1 && factor <= 2 ? factor : porDefecto;
  };

  return {
    marca: acumular(esDeMarca, 0.28),
    generica: acumular((q) => !esDeMarca(q), 0.45),
  };
}

const rutaDe = (url) => { try { return new URL(url).pathname; } catch { return url; } };
const slugCarrera = (ruta) => ruta.startsWith('/carreras/') ? ruta.slice('/carreras/'.length) : null;
const pct = (n) => `${(n * 100).toFixed(1)}%`;

// ── Informe ─────────────────────────────────────────────────────────────────

function bloque(titulo, lista) {
  if (!lista.length) return '';
  const grupos = new Map();
  for (const { grupo, detalle } of lista) {
    if (!grupos.has(grupo)) grupos.set(grupo, []);
    grupos.get(grupo).push(detalle);
  }
  const partes = [`## ${titulo}`, ''];
  for (const [grupo, detalles] of grupos) {
    partes.push(`### ${grupo}`, '');
    for (const d of detalles) partes.push(`- ${d}`);
    partes.push('');
  }
  return partes.join('\n');
}

async function main() {
  mkdirSync(LOGS, { recursive: true });
  ACCESO = await token();

  // ── Totales y tendencia ───────────────────────────────────────────────────

  const [totalAhora] = await consultar({ ...PERIODO_ACTUAL, dimensions: [] });
  const [totalAntes] = await consultar({ ...PERIODO_PREVIO, dimensions: [] });

  const clicsAhora = totalAhora?.clicks ?? 0;
  const clicsAntes = totalAntes?.clicks ?? 0;
  const imprAhora = totalAhora?.impressions ?? 0;
  const imprAntes = totalAntes?.impressions ?? 0;
  const variacion = clicsAntes ? (clicsAhora - clicsAntes) / clicsAntes : null;

  contexto.push(
    `Periodo ${PERIODO_ACTUAL.startDate} → ${PERIODO_ACTUAL.endDate} contra ${PERIODO_PREVIO.startDate} → ${PERIODO_PREVIO.endDate}.`,
    `Alcance: ${PAIS === 'todo' ? 'todos los paises' : 'Argentina (pais=arg)'}.`,
    `Clics ${clicsAhora} (antes ${clicsAntes}${variacion === null ? '' : `, ${variacion >= 0 ? '+' : ''}${pct(variacion)}`}) · ` +
    `impresiones ${imprAhora} (antes ${imprAntes}) · ` +
    `CTR ${pct(totalAhora?.ctr ?? 0)} · posicion ${(totalAhora?.position ?? 0).toFixed(1)}.`,
  );

  // El resto del mundo se mide aparte, solo como contexto: no se inscribe y
  // nunca entra en los hallazgos (--pais=todo lo devuelve a la comparacion).
  if (PAIS !== 'todo') {
    const porPais = await consultarGsc(ACCESO, SITIO, { ...PERIODO_ACTUAL, dimensions: ['country'], rowLimit: 250 });
    const fuera = porPais.filter(r => r.keys[0] !== PAIS);
    const clicsFuera = fuera.reduce((a, r) => a + r.clicks, 0);
    const imprFuera = fuera.reduce((a, r) => a + r.impressions, 0);
    contexto.push(
      `Fuera de Argentina en el mismo periodo: ${imprFuera} impresiones y ${clicsFuera} clics. ` +
      `Quedan afuera del informe a proposito porque no se inscriben y distorsionan la posicion media.`,
    );
  }

  // Una caida fuerte de clics con el trafico ya asentado es de las pocas cosas
  // que ameritan mirar el sitio hoy y no la semana que viene.
  if (variacion !== null && clicsAntes >= 50 && variacion <= -0.4) {
    problema('Caida de trafico', `los clics bajaron ${pct(Math.abs(variacion))} contra el periodo anterior (${clicsAntes} → ${clicsAhora}).`);
  }

  // ── Paginas ───────────────────────────────────────────────────────────────

  const oferta = await slugsDeLaOferta();
  const resolver = resolverConBusqueda(buscarRedireccion);
  const consolidar = (filas, indice) => consolidarFilasSeo(filas, indice, resolver, BASE);
  const paginasAhora = consolidar(await consultar({ ...PERIODO_ACTUAL, dimensions: ['page'], rowLimit: 500 }), 0);
  const paginasAntes = consolidar(await consultar({ ...PERIODO_PREVIO, dimensions: ['page'], rowLimit: 500 }), 0);
  contexto.push('Las URLs renombradas se consolidan por destino antes de comparar periodos; las bajas que terminan en la home quedan separadas.');
  const antesPorRuta = new Map(paginasAntes.map(r => [rutaDe(r.keys[0]), r]));

  const vigentes = [];
  const fueraDeOferta = [];
  for (const fila of paginasAhora) {
    const ruta = rutaDe(fila.keys[0]);
    const slug = slugCarrera(ruta);
    const esBaja = oferta && slug !== null && !oferta.has(slug);
    (esBaja ? fueraDeOferta : vigentes).push({ ...fila, ruta });
  }

  if (fueraDeOferta.length) {
    const clics = fueraDeOferta.reduce((a, f) => a + f.clicks, 0);
    const top = [...fueraDeOferta].sort((a, b) => b.clicks - a.clicks).slice(0, 5);
    contexto.push(
      `${fueraDeOferta.length} URLs de carreras sin ficha vigente juntaron ${clics} clics. ` +
      `Quedan afuera del informe a proposito. Las de mas trafico: ${top.map(f => `${f.ruta} (${f.clicks})`).join(', ')}.`,
    );
  }

  // ── Intencion: cuanto de cada pagina es marca ─────────────────────────────

  // Se piden con la pagina al lado, no sueltas: saber que consulta cae en que
  // pagina es lo que hace accionable el dato, permite descartar las que caen en
  // carreras dadas de baja, y es lo unico con lo que se puede separar marca de
  // generica pagina por pagina.
  //
  // El tope es 5000 y no 500 porque con 500 filas la cola larga queda afuera y
  // los factores salen inflados (0.50 y 0.80 en vez de 0.28 y 0.45). Aun asi
  // Search Console anonimiza las consultas raras: estas filas cubren ~27% de las
  // impresiones del periodo. Como lo anonimizado es cola larga, y la cola larga
  // es mas generica que de marca, el share de marca que sale de aca es un techo.
  const consultas = consolidar(await consultar({ ...PERIODO_ACTUAL, dimensions: ['query', 'page'], rowLimit: 5000 }), 1);

  const factores = factoresPorIntencion(consultas);

  const intencionPorRuta = new Map();
  let imprMarca = 0;
  let imprGenerica = 0;
  let clicsMarca = 0;
  let clicsGenerica = 0;

  for (const fila of consultas) {
    const ruta = rutaDe(fila.keys[1]);
    const acum = intencionPorRuta.get(ruta) ?? { marca: 0, generica: 0 };
    if (esDeMarca(fila.keys[0])) {
      acum.marca += fila.impressions;
      imprMarca += fila.impressions;
      clicsMarca += fila.clicks;
    } else {
      acum.generica += fila.impressions;
      imprGenerica += fila.impressions;
      clicsGenerica += fila.clicks;
    }
    intencionPorRuta.set(ruta, acum);
  }

  const nombradas = imprMarca + imprGenerica;
  const shareMarcaSitio = nombradas ? imprMarca / nombradas : 0;

  if (nombradas) {
    contexto.push(
      `Intencion, sobre las ${nombradas} impresiones que Search Console nombra (el resto las anonimiza): ` +
      `marca ${imprMarca} impresiones y ${clicsMarca} clics (${pct(clicsMarca / imprMarca)}), ` +
      `genericas ${imprGenerica} y ${clicsGenerica} (${pct(clicsGenerica / (imprGenerica || 1))}). ` +
      `La marca clickea a ${factores.marca.toFixed(2)}x lo que predice la curva y las genericas a ${factores.generica.toFixed(2)}x; ` +
      `el CTR esperado de cada pagina se corrige con esa mezcla.`,
    );
  }

  // Share de marca de una pagina. Sin consultas nombradas no se puede saber, y
  // se asume la mezcla del sitio antes que tratarla como si fuera generica: dar
  // por generica una pagina que no lo es es justamente el error que se corrige.
  const shareMarcaDe = (ruta) => {
    const acum = intencionPorRuta.get(ruta);
    if (!acum || acum.marca + acum.generica === 0) return shareMarcaSitio;
    return acum.marca / (acum.marca + acum.generica);
  };

  // Lo que esta pagina puede aspirar a sacar en su posicion, dado quien la
  // busca. Una ficha que vive de "<carrera> siglo 21" tiene un techo mucho mas
  // bajo que una que vive de "<carrera> a distancia", aunque esten las dos
  // septimas.
  const ctrEsperadoDe = (ruta, pos) => {
    const share = shareMarcaDe(ruta);
    return ctrEsperado(pos) * (share * factores.marca + (1 - share) * factores.generica);
  };

  // Rinde por debajo de lo que su posicion permitiria: son las que ya estan
  // arriba y no se hacen clic, o sea titulo y descripcion, no contenido.
  const flojas = vigentes
    .map(f => ({ ...f, esperado: ctrEsperadoDe(f.ruta, f.position), share: shareMarcaDe(f.ruta) }))
    .filter(f => f.impressions >= 150 && f.ctr < f.esperado * 0.5)
    .sort((a, b) => (b.esperado - b.ctr) * b.impressions - (a.esperado - a.ctr) * a.impressions)
    .slice(0, 10);

  for (const f of flojas) {
    const perdidos = Math.round((f.esperado - f.ctr) * f.impressions);
    sugerencia(
      'CTR por debajo de lo esperado para su posicion (titulo y descripcion)',
      `\`${f.ruta}\` — ${f.impressions} impresiones, ${f.clicks} clics (${pct(f.ctr)}) en posicion ${f.position.toFixed(1)}; ` +
      `con ${pct(f.share)} de consultas de marca lo esperable seria ~${pct(f.esperado)}, o sea unos ${perdidos} clics mas.`,
    );
  }

  // Perdio posicion contra el periodo anterior.
  const caidas = vigentes
    .map(f => {
      const antes = antesPorRuta.get(f.ruta);
      if (!antes || antes.impressions < 50) return null;
      return { ...f, antes: antes.position, delta: f.position - antes.position };
    })
    .filter(f => f && f.delta >= 2)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 10);

  for (const f of caidas) {
    const detalle = `\`${f.ruta}\` — posicion ${f.antes.toFixed(1)} → ${f.position.toFixed(1)} (${f.delta.toFixed(1)} peor), ${f.impressions} impresiones.`;
    (f.delta >= 5 && f.impressions >= 100 ? problema : sugerencia)('Paginas que perdieron posicion', detalle);
  }

  // ── Consultas al borde ────────────────────────────────────────────────────

  const deLaOferta = consultas
    .map(q => ({ ...q, consulta: q.keys[0], ruta: rutaDe(q.keys[1]), marca: esDeMarca(q.keys[0]) }))
    .filter(q => {
      const slug = slugCarrera(q.ruta);
      return !(oferta && slug !== null && !oferta.has(slug));
    });

  // Entre la 4 y la 15 esta lo unico que se mueve con trabajo de pagina: mas
  // arriba ya se gano y mas abajo hace falta otra cosa (enlaces, tiempo).
  //
  // El umbral de impresiones es distinto por intencion a proposito. Con 25 para
  // las dos, la lista salia entera de marca: las consultas genericas del sitio
  // son muchas y chicas (la mas grande del 25/08 tenia 35 impresiones) y son
  // justo las que rinden, porque ahi no compite el dominio oficial. Ocho
  // impresiones en cuatro semanas ya alcanza para saber que la consulta existe.
  const genericasAlBorde = deLaOferta
    .filter(q => !q.marca && q.position >= 4 && q.position <= 20 && q.impressions >= 8)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 15);

  for (const q of genericasAlBorde) {
    sugerencia(
      'Consultas genericas cerca de los primeros lugares (aca esta el margen)',
      `"${q.consulta}" — posicion ${q.position.toFixed(1)}, ${q.impressions} impresiones, ${q.clicks} clics → \`${q.ruta}\``,
    );
  }

  // Las de marca van aparte y en una lista corta. No se sacan del informe
  // —sirven para ver si el dominio oficial nos esta comiendo terreno— pero
  // dejan de ocupar los quince renglones que antes copaban.
  const marcaAlBorde = deLaOferta
    .filter(q => q.marca && q.position >= 4 && q.position <= 15 && q.impressions >= 25)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 5);

  for (const q of marcaAlBorde) {
    sugerencia(
      'Consultas de marca cerca de los primeros lugares (techo bajo: buscan 21.edu.ar)',
      `"${q.consulta}" — posicion ${q.position.toFixed(1)}, ${q.impressions} impresiones, ${q.clicks} clics → \`${q.ruta}\``,
    );
  }

  // Racimos: varias consultas genericas distintas cayendo en la misma pagina,
  // todas fuera del top 10. Es la senal de que hay demanda con nombre propio y
  // la pagina no llega — el trabajo ahi es de contenido y enlaces, no de titulo,
  // y rinde por racimo entero y no por consulta suelta.
  const racimos = new Map();
  for (const q of deLaOferta) {
    if (q.marca || q.position <= 10 || q.position > 30 || q.impressions < 5) continue;
    const acum = racimos.get(q.ruta) ?? { consultas: [], impresiones: 0 };
    acum.consultas.push(q);
    acum.impresiones += q.impressions;
    racimos.set(q.ruta, acum);
  }

  const racimosOrdenados = [...racimos.entries()]
    .filter(([, a]) => a.consultas.length >= 2)
    .sort((a, b) => b[1].impresiones - a[1].impresiones)
    .slice(0, 5);

  for (const [ruta, acum] of racimosOrdenados) {
    const top = acum.consultas.sort((a, b) => b.impressions - a.impressions).slice(0, 4);
    sugerencia(
      'Racimos genericos fuera del top 10 (contenido y enlaces, no titulo)',
      `\`${ruta}\` — ${acum.consultas.length} consultas, ${acum.impresiones} impresiones: ` +
      top.map(q => `"${q.consulta}" (${q.impressions}, pos ${q.position.toFixed(1)})`).join(', ') +
      (acum.consultas.length > top.length ? ', ...' : ''),
    );
  }

  // ── Indexacion ────────────────────────────────────────────────────────────

  const estadoPrevio = existsSync(ESTADO) ? JSON.parse(readFileSync(ESTADO, 'utf8')) : {};
  let estadoNuevo = estadoPrevio;
  // Sitemap ilegible o ninguna inspección válida: la corrida no verificó nada.
  let fuenteIncompleta = false;

  if (RAPIDO) {
    contexto.push('Inspeccion de indexacion salteada (--rapido).');
  } else {
    const urls = await urlsDelSitemap();
    if (urls === null) {
      fuenteIncompleta = true;
    } else if (urls.length) {
      const inspecciones = await enTanda(urls, 5, inspeccionar);
      // Sin una sola inspección exitosa no hay veredicto: es falta de fuente.
      if (!inspecciones.some(i => !i.error)) fuenteIncompleta = true;
      estadoNuevo = {};
      let indexadas = 0;

      for (const i of inspecciones) {
        if (i.error) {
          contexto.push(`No se pudo inspeccionar ${i.url} (${i.error}).`);
          estadoNuevo[i.url] = estadoPrevio[i.url];
          continue;
        }
        const ok = i.verdict === 'PASS';
        if (ok) indexadas++;
        estadoNuevo[i.url] = { verdict: i.verdict, estado: i.estado, rastreo: i.rastreo };

        const ruta = rutaDe(i.url);
        // Que una pagina nueva no este indexada todavia es normal; que una que
        // ya lo estaba se caiga del indice, no.
        if (!ok && estadoPrevio[i.url]?.verdict === 'PASS') {
          problema('Paginas que salieron del indice', `\`${ruta}\` — ahora "${i.estado}".`);
        } else if (!ok) {
          sugerencia('Sin indexar', `\`${ruta}\` — "${i.estado}".`);
        }
        if (i.robots === 'DISALLOWED') {
          problema('Bloqueadas por robots.txt', `\`${ruta}\``);
        }
        if (i.canonicaGoogle && i.canonicaGoogle !== i.url) {
          problema('Google eligio otra canonica', `\`${ruta}\` → ${i.canonicaGoogle}`);
        }
      }

      contexto.push(`Indexacion: ${indexadas} de ${urls.length} URLs del sitemap (${pct(indexadas / urls.length)}).`);
      writeFileSync(ESTADO, JSON.stringify(estadoNuevo, null, 2), 'utf8');
    }
  }

  // ── Salida ────────────────────────────────────────────────────────────────

  const fecha = new Date().toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  const informe = [
    `# SEO — ${fecha}`,
    '',
    ...contexto.map(c => `${c}\n`),
    bloque('Problemas', problemas),
    bloque('Para mirar', sugerencias),
    problemas.length || sugerencias.length ? '' : 'Sin hallazgos.',
    '',
    '---',
    '',
    'Generado por `herramientas/seo-semanal.mjs`. Los numeros son medidos; las',
    'sugerencias de que hacer con ellos las arma el agente `estratega-seo`.',
    '',
  ].join('\n');

  const sello = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  writeFileSync(ULTIMO, informe, 'utf8');
  writeFileSync(path.join(LOGS, `seo-${sello}.md`), informe, 'utf8');

  for (const c of contexto) console.log(c);
  console.log(`\n${problemas.length} problema(s), ${sugerencias.length} cosa(s) para mirar.`);
  console.log(`Informe: ${ULTIMO}`);

  if (fuenteIncompleta) {
    console.log('\nFaltó una fuente (sitemap o inspecciones): la corrida no verificó la indexación.');
    process.exit(problemas.length ? 1 : 2);
  }
  process.exit(problemas.length ? 1 : 0);
}

main().catch(err => {
  console.error(err.message);
  process.exit(2);
});
