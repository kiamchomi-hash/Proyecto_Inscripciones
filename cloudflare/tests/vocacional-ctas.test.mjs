import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { crearD1 } from './helpers/d1.mjs';
import { manejarAlertaAnalytics } from '../src/api/alertas-analytics.ts';
import {
  DESTINOS_VOCACIONAL_CTA, ETAPAS_VOCACIONAL_CTA, EVENTO_VOCACIONAL_CTA,
} from '../../lib/vocacional-analytics.ts';
import {
  MAXIMO_POR_IP, destinoCtaValido, etapaCtaValida, leerCtasVocacional, registrarCtaVocacional,
} from '../src/datos/vocacional-ctas.ts';

// `vocacional_embudo` cuenta hasta dónde llega cada intento; estas pruebas fijan
// el contador aparte de las CTA de salida: por día, test, destino y etapa, sin
// aviso de Telegram y sin guardar la carrera ni las respuestas.

const hash = ip => createHash('sha256').update(ip).digest('hex');

const pedirAlerta = (cuerpo, headers = {}) => new Request('https://local.test/api/alertas-analytics', {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify(cuerpo),
});

const filas = db => db.prepare(
  'SELECT fecha, test, destino, etapa, veces FROM vocacional_ctas ORDER BY test, destino, etapa',
).all().then(r => r.results);

const telegram = () => {
  const enviados = [];
  const fn = async texto => { enviados.push(texto); return true; };
  return { enviados, fn };
};

test('cada CTA del test se cuenta por día, test, destino y etapa, sin aviso', async t => {
  const { db } = await crearD1(t);
  const { enviados, fn } = telegram();
  const ip = n => ({ 'cf-connecting-ip': `198.51.100.${n}` });

  const ctas = [
    [1, { test: 'general', destino: 'carrera', etapa: 'preguntas' }],
    [2, { test: 'general', destino: 'carrera', etapa: 'preguntas' }],
    [3, { test: 'general', destino: 'inscripcion', etapa: 'resultado' }],
    [4, { test: 'general', destino: 'whatsapp', etapa: 'resultado' }],
    [5, { test: 'teclab', destino: 'carrera', etapa: 'resultado' }],
    [6, { test: 'teclab', destino: 'oferta', etapa: 'resultado' }],
  ];

  for (const [n, datos] of ctas) {
    const r = await manejarAlertaAnalytics(
      pedirAlerta({ evento: EVENTO_VOCACIONAL_CTA, datos }, ip(n)), db, { telegram: fn },
    );
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
  }

  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
  assert.deepEqual(await filas(db), [
    { fecha: hoy, test: 'general', destino: 'carrera', etapa: 'preguntas', veces: 2 },
    { fecha: hoy, test: 'general', destino: 'inscripcion', etapa: 'resultado', veces: 1 },
    { fecha: hoy, test: 'general', destino: 'whatsapp', etapa: 'resultado', veces: 1 },
    { fecha: hoy, test: 'teclab', destino: 'carrera', etapa: 'resultado', veces: 1 },
    { fecha: hoy, test: 'teclab', destino: 'oferta', etapa: 'resultado', veces: 1 },
  ]);
  assert.deepEqual(enviados, []);

  // La lectura del informe filtra por test y no inventa filas vacías.
  assert.deepEqual(await leerCtasVocacional(db, hoy, hoy, 'teclab'), [
    { fecha: hoy, test: 'teclab', destino: 'carrera', etapa: 'resultado', veces: 1 },
    { fecha: hoy, test: 'teclab', destino: 'oferta', etapa: 'resultado', veces: 1 },
  ]);
  assert.equal((await leerCtasVocacional(db, hoy, hoy)).length, 5);
});

test('una CTA con destino, etapa o test inválido no se guarda ni avisa', async t => {
  const { db } = await crearD1(t);
  const { enviados, fn } = telegram();
  const cabeceras = { 'cf-connecting-ip': '198.51.100.20' };

  const invalidos = [
    { evento: EVENTO_VOCACIONAL_CTA, datos: { test: 'general', etapa: 'resultado' } },
    { evento: EVENTO_VOCACIONAL_CTA, datos: { test: 'general', destino: 'carrera' } },
    { evento: EVENTO_VOCACIONAL_CTA, datos: { test: 'general', destino: 'otro', etapa: 'resultado' } },
    { evento: EVENTO_VOCACIONAL_CTA, datos: { test: 'general', destino: 'carrera', etapa: 'otra' } },
    { evento: EVENTO_VOCACIONAL_CTA, datos: { test: 'identidad', destino: 'carrera', etapa: 'resultado' } },
    { evento: EVENTO_VOCACIONAL_CTA, datos: {} },
  ];

  for (const cuerpo of invalidos) {
    const r = await manejarAlertaAnalytics(pedirAlerta(cuerpo, cabeceras), db, { telegram: fn });
    assert.equal(r.status, 200, JSON.stringify(cuerpo));
    assert.deepEqual(await r.json(), { ok: false }, JSON.stringify(cuerpo));
  }

  // El campo extra no viaja ni se guarda: la tabla no tiene columna de carrera.
  const conExtra = await manejarAlertaAnalytics(
    pedirAlerta({
      evento: EVENTO_VOCACIONAL_CTA,
      datos: { test: 'general', destino: 'carrera', etapa: 'resultado', carrera: 'secreto', respuestas: [1, 2] },
    }, cabeceras),
    db, { telegram: fn },
  );
  assert.equal(conExtra.status, 200);
  assert.deepEqual(await conExtra.json(), { ok: true });
  const [fila] = await filas(db);
  assert.deepEqual(Object.keys(fila).sort(), ['destino', 'etapa', 'fecha', 'test', 'veces']);
  assert.equal(fila.destino, 'carrera');

  assert.equal(await registrarCtaVocacional(db, 'vocacional-pregunta', {
    test: 'general', destino: 'carrera', etapa: 'resultado',
  }, '198.51.100.21'), false);
  assert.deepEqual(enviados, []);
});

test('las listas de destinos y etapas coinciden con el CHECK de la migración', () => {
  assert.deepEqual([...DESTINOS_VOCACIONAL_CTA], ['carrera', 'inscripcion', 'whatsapp', 'oferta', 'inicio']);
  assert.deepEqual([...ETAPAS_VOCACIONAL_CTA], ['preguntas', 'resultado']);
  const migracion = readFileSync(
    new URL('../migrations/0026_vocacional_ctas.sql', import.meta.url), 'utf8',
  );
  for (const destino of DESTINOS_VOCACIONAL_CTA) {
    assert.ok(destinoCtaValido(destino), destino);
    assert.ok(migracion.includes(`'${destino}'`), `la migración no acepta ${destino}`);
  }
  for (const etapa of ETAPAS_VOCACIONAL_CTA) {
    assert.ok(etapaCtaValida(etapa), etapa);
    assert.ok(migracion.includes(`'${etapa}'`), `la migración no acepta ${etapa}`);
  }
  assert.equal(destinoCtaValido('otro'), false);
  assert.equal(etapaCtaValida('otra'), false);
});

test('cada IP tiene cupo: un lazo no infla el contador de CTA', async t => {
  const { db } = await crearD1(t);
  const ip = '198.51.100.30';
  const clave = `vocacional-cta:${hash(ip)}`;

  assert.equal(
    await registrarCtaVocacional(db, EVENTO_VOCACIONAL_CTA,
      { test: 'general', destino: 'whatsapp', etapa: 'resultado' }, ip),
    true,
  );
  const [fila] = await filas(db);
  assert.equal(fila.veces, 1);

  // La IP no se guarda en claro: queda su hash como clave del cupo.
  const claves = await db.prepare('SELECT key FROM form_rate_limits').all()
    .then(r => r.results.map(f => f.key));
  assert.ok(claves.every(clave => !clave.includes(ip)));
  assert.ok(claves.includes(clave));

  // Con el cupo agotado la CTA no se suma, pero la respuesta sigue siendo 200.
  await db.prepare('UPDATE form_rate_limits SET request_count = ?1 WHERE key = ?2')
    .bind(MAXIMO_POR_IP, clave).run();
  const r = await manejarAlertaAnalytics(
    pedirAlerta({
      evento: EVENTO_VOCACIONAL_CTA,
      datos: { test: 'general', destino: 'whatsapp', etapa: 'resultado' },
    }, { 'cf-connecting-ip': ip }),
    db, { telegram: async () => true },
  );
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: false });
  assert.equal((await filas(db))[0].veces, 1);
});

test('leerCtasVocacional valida fechas y test', async t => {
  const { db } = await crearD1(t);
  await assert.rejects(() => leerCtasVocacional(db, '2026-13-01', '2026-12-20'), TypeError);
  await assert.rejects(() => leerCtasVocacional(db, '2026-12-01', '2026-12-20', 'otro'), TypeError);
  assert.deepEqual(await leerCtasVocacional(db, '2026-12-01', '2026-12-20'), []);
});
