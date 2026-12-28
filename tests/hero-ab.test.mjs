import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cargarTypescript } from './helpers/cargar-typescript.mjs';

test('el contrato del A/B acepta sólo las listas cerradas y lee la variante del documento', () => {
  const heroAb = cargarTypescript('lib/hero-ab.ts', {});
  assert.deepEqual([...heroAb.HERO_AB_CASAS], ['siglo21', 'teclab']);
  assert.deepEqual([...heroAb.HERO_AB_VARIANTES], ['a', 'b']);
  assert.deepEqual([...heroAb.HERO_AB_MOMENTOS], ['visto', 'envio']);
  assert.equal(heroAb.HERO_AB_COOKIE, 'cau_hero_ab');
  assert.equal(heroAb.HERO_AB_DIAS, 30);
  assert.equal(heroAb.HERO_AB_EVENTO, 'hero-ab');

  const documentoAnterior = globalThis.document;
  try {
    assert.equal(heroAb.varianteHeroAbActual(), null);
    globalThis.document = { documentElement: { dataset: {} } };
    assert.equal(heroAb.varianteHeroAbActual(), null);
    globalThis.document = { documentElement: { dataset: { heroAb: 'c' } } };
    assert.equal(heroAb.varianteHeroAbActual(), null);
    globalThis.document = { documentElement: { dataset: { heroAb: 'b' } } };
    assert.equal(heroAb.varianteHeroAbActual(), 'b');
  } finally {
    globalThis.document = documentoAnterior;
  }

  const migracion = readFileSync('cloudflare/migrations/0027_hero_ab.sql', 'utf8');
  for (const valor of ['siglo21', 'teclab', 'a', 'b', 'visto', 'envio']) {
    assert.ok(migracion.includes(`'${valor}'`), valor);
  }
});

test('la impresión y el envío del hero viajan con casa, variante y momento, sin datos del lead', async t => {
  const eventos = [];
  const avisos = [];
  const ventanaAnterior = globalThis.window;
  const documentoAnterior = globalThis.document;
  const fetchAnterior = globalThis.fetch;
  t.after(() => {
    globalThis.window = ventanaAnterior;
    globalThis.document = documentoAnterior;
    globalThis.fetch = fetchAnterior;
  });
  globalThis.window = {};
  globalThis.document = { documentElement: { dataset: { heroAb: 'b' } } };
  globalThis.fetch = async (url, opciones) => {
    avisos.push({ url, cuerpo: JSON.parse(opciones.body) });
    return new Response(null, { status: 200 });
  };
  const analytics = cargarTypescript('lib/analytics.ts', {
    '@/lib/analytics-destino': { track: (nombre, datos) => eventos.push({ nombre, datos }) },
  });

  analytics.trackHeroAbVisto('teclab');
  analytics.trackHeroAbEnvio('siglo21');
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(eventos, [
    { nombre: 'hero-ab', datos: { casa: 'teclab', variante: 'b', momento: 'visto' } },
    { nombre: 'hero-ab', datos: { casa: 'siglo21', variante: 'b', momento: 'envio' } },
  ]);
  assert.deepEqual(avisos, [
    { url: '/api/alertas-analytics', cuerpo: { evento: 'hero-ab', datos: { casa: 'teclab', variante: 'b', momento: 'visto' } } },
    { url: '/api/alertas-analytics', cuerpo: { evento: 'hero-ab', datos: { casa: 'siglo21', variante: 'b', momento: 'envio' } } },
  ]);

  // Sin la variante fijada no se atribuye nada a A por defecto.
  globalThis.document = { documentElement: { dataset: {} } };
  analytics.trackHeroAbVisto('teclab');
  analytics.trackHeroAbEnvio('teclab');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(eventos.length, 2);
  assert.equal(avisos.length, 2);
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
