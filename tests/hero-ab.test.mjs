import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cargarTypescript } from './helpers/cargar-typescript.mjs';

test('el formulario rápido queda fijo y se conserva la tabla histórica', () => {
  const layout = readFileSync('cloudflare/src/layouts/Sitio.astro', 'utf8');
  const ficha = readFileSync('cloudflare/src/pages/carreras/[slug].astro', 'utf8');
  const estilos = readFileSync('estilos/carreras/career-detail.css', 'utf8');
  assert.doesNotMatch(layout, /cau_hero_ab|heroAbCookie|heroAbDias/);
  assert.doesNotMatch(ficha, /heroAb=/);
  assert.doesNotMatch(estilos, /data-hero-ab/);
  assert.match(estilos, /\.career-hero-copy--siglo21 \.career-hero-form-panel \{\s*display: block;/);
  assert.match(estilos, /\.career-hero-form-panel \{\s*display: none;/);
  const migracion = readFileSync('cloudflare/migrations/0027_hero_ab.sql', 'utf8');
  for (const valor of ['siglo21', 'teclab', 'a', 'b', 'visto', 'envio']) {
    assert.ok(migracion.includes(`'${valor}'`), valor);
  }
});

test('el embudo de precio usa su cookie independiente y sólo envía agregados', async t => {
  const avisos = [];
  const eventos = [];
  const globales = [];
  const ventanaAnterior = globalThis.window;
  const documentoAnterior = globalThis.document;
  const fetchAnterior = globalThis.fetch;
  t.after(() => {
    globalThis.window = ventanaAnterior;
    globalThis.document = documentoAnterior;
    globalThis.fetch = fetchAnterior;
  });
  globalThis.window = {
    navigator: { userAgentData: { mobile: true } },
    dispatchEvent: evento => { globales.push(evento.type); return true; },
  };
  globalThis.document = { documentElement: { dataset: { precioTeclabAb: 'destacado' } } };
  globalThis.fetch = async (url, opciones) => {
    avisos.push({ url, cuerpo: JSON.parse(opciones.body) });
    return new Response(null, { status: 200 });
  };
  const analytics = cargarTypescript('lib/analytics.ts', {
    '@/lib/analytics-destino': { track: (nombre, datos) => eventos.push({ nombre, datos }) },
  });

  analytics.trackPrecioTeclabAb('tecnicatura-superior-en-programacion', 'precio-visto');
  analytics.trackSolicitudPrecioTeclabAb('tecnicatura-superior-en-programacion');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(eventos, []);
  assert.deepEqual(avisos.map(a => a.cuerpo), [
    { evento: 'precio-teclab-ab', datos: {
      carrera: 'tecnicatura-superior-en-programacion', variante: 'destacado', evento: 'precio-visto', movil: 1,
    } },
    { evento: 'precio-teclab-ab', datos: {
      carrera: 'tecnicatura-superior-en-programacion', variante: 'destacado', evento: 'precio-solicitado', movil: 1,
    } },
  ]);
  assert.deepEqual(globales, ['cau:precio-teclab-solicitado']);
  assert.equal(document.documentElement.dataset.precioTeclabSolicitado, 'si');
});
