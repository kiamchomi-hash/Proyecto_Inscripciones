import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { crearD1 } from './helpers/d1.mjs';
import { manejarAlertaAnalytics } from '../src/api/alertas-analytics.ts';
import {
  HERO_AB_CASAS, HERO_AB_EVENTO, HERO_AB_MOMENTOS, HERO_AB_VARIANTES,
  esHeroAbCasa, esHeroAbMomento, esHeroAbVariante,
} from '../../lib/hero-ab.ts';
import {
  MAXIMO_POR_IP, leerHeroAb, registrarHeroAb,
} from '../src/datos/hero-ab.ts';

// El A/B del formulario en el hero cuenta la ficha vista y el envío por casa y
// variante, sin aviso de Telegram y sin guardar la carrera ni ningún dato del
// lead. El cupo por IP y los valores cerrados se prueban igual que en el resto
// de los contadores.

const hash = ip => createHash('sha256').update(ip).digest('hex');

const pedirAlerta = (cuerpo, headers = {}) => new Request('https://local.test/api/alertas-analytics', {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify(cuerpo),
});

const filas = db => db.prepare(
  'SELECT fecha, casa, variante, momento, veces FROM hero_ab ORDER BY casa, variante, momento',
).all().then(r => r.results);

test('cada ficha vista y cada envío se cuentan por día, casa, variante y momento, sin aviso', async t => {
  const { db } = await crearD1(t);
  const enviados = [];
  const telegram = async texto => { enviados.push(texto); return true; };
  const ip = n => ({ 'cf-connecting-ip': `198.51.100.${n}` });

  const eventos = [
    [1, { casa: 'teclab', variante: 'a', momento: 'visto' }],
    [2, { casa: 'teclab', variante: 'a', momento: 'visto' }],
    [3, { casa: 'teclab', variante: 'b', momento: 'visto' }],
    [4, { casa: 'teclab', variante: 'b', momento: 'envio' }],
    [5, { casa: 'siglo21', variante: 'a', momento: 'visto' }],
    [6, { casa: 'siglo21', variante: 'b', momento: 'envio' }],
  ];

  for (const [n, datos] of eventos) {
    const r = await manejarAlertaAnalytics(
      pedirAlerta({ evento: HERO_AB_EVENTO, datos }, ip(n)), db, { telegram },
    );
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
  }

  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
  assert.deepEqual(await filas(db), [
    { fecha: hoy, casa: 'siglo21', variante: 'a', momento: 'visto', veces: 1 },
    { fecha: hoy, casa: 'siglo21', variante: 'b', momento: 'envio', veces: 1 },
    { fecha: hoy, casa: 'teclab', variante: 'a', momento: 'visto', veces: 2 },
    { fecha: hoy, casa: 'teclab', variante: 'b', momento: 'envio', veces: 1 },
    { fecha: hoy, casa: 'teclab', variante: 'b', momento: 'visto', veces: 1 },
  ]);
  assert.deepEqual(enviados, []);

  assert.deepEqual(await leerHeroAb(db, hoy, hoy), await filas(db));
  assert.equal((await leerHeroAb(db, '2026-01-01', '2026-01-02')).length, 0);
});

test('un evento con casa, variante o momento inválido no se guarda ni avisa', async t => {
  const { db } = await crearD1(t);
  const enviados = [];
  const telegram = async texto => { enviados.push(texto); return true; };
  const cabeceras = { 'cf-connecting-ip': '198.51.100.20' };

  const invalidos = [
    { casa: 'teclab', variante: 'a', momento: 'otro' },
    { casa: 'teclab', variante: 'c', momento: 'visto' },
    { casa: 'siglo', variante: 'a', momento: 'visto' },
    { casa: 'teclab', variante: 'a' },
    { casa: 'teclab', momento: 'visto' },
    {},
  ];

  for (const datos of invalidos) {
    const r = await manejarAlertaAnalytics(
      pedirAlerta({ evento: HERO_AB_EVENTO, datos }, cabeceras), db, { telegram },
    );
    assert.equal(r.status, 200, JSON.stringify(datos));
    assert.deepEqual(await r.json(), { ok: false }, JSON.stringify(datos));
  }

  // Campos extra no viajan ni se guardan: la tabla no tiene columna de carrera.
  const conExtra = await manejarAlertaAnalytics(pedirAlerta({
    evento: HERO_AB_EVENTO,
    datos: { casa: 'teclab', variante: 'b', momento: 'envio', carrera: 'secreto', email: 'x@y.invalid' },
  }, cabeceras), db, { telegram });
  assert.equal(conExtra.status, 200);
  assert.deepEqual(await conExtra.json(), { ok: true });
  const [fila] = await filas(db);
  assert.deepEqual(Object.keys(fila).sort(), ['casa', 'fecha', 'momento', 'variante', 'veces']);

  assert.equal(await registrarHeroAb(db, { casa: 'teclab', variante: 'a', momento: 'visto' }, '198.51.100.21'), true);
  assert.deepEqual(enviados, []);
});

test('el cupo por IP frena el abuso sin romper la respuesta', async t => {
  const { db } = await crearD1(t);
  const telegram = async () => { throw new Error('no debe avisar'); };
  const cabeceras = { 'cf-connecting-ip': '198.51.100.30' };
  const datos = { casa: 'teclab', variante: 'a', momento: 'visto' };
  const clave = `hero-ab:${hash('198.51.100.30')}`;

  assert.equal(await registrarHeroAb(db, datos, '198.51.100.30'), true);
  const claves = await db.prepare('SELECT key FROM form_rate_limits').all()
    .then(r => r.results.map(f => f.key));
  assert.ok(claves.every(k => !k.includes('198.51.100.30')));
  assert.ok(claves.includes(clave));

  await db.prepare('UPDATE form_rate_limits SET request_count = ?1 WHERE key = ?2')
    .bind(MAXIMO_POR_IP, clave).run();
  assert.equal(await registrarHeroAb(db, datos, '198.51.100.30'), false);

  const r = await manejarAlertaAnalytics(
    pedirAlerta({ evento: HERO_AB_EVENTO, datos }, cabeceras), db, { telegram },
  );
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: false });
  assert.equal((await filas(db))[0].veces, 1);
});

test('las listas de casas, variantes y momentos coinciden con el CHECK de la migración', () => {
  assert.deepEqual([...HERO_AB_CASAS], ['siglo21', 'teclab']);
  assert.deepEqual([...HERO_AB_VARIANTES], ['a', 'b']);
  assert.deepEqual([...HERO_AB_MOMENTOS], ['visto', 'envio']);
  const migracion = readFileSync(new URL('../migrations/0027_hero_ab.sql', import.meta.url), 'utf8');
  for (const casa of HERO_AB_CASAS) {
    assert.ok(esHeroAbCasa(casa), casa);
    assert.ok(migracion.includes(`'${casa}'`), `la migración no acepta ${casa}`);
  }
  for (const variante of HERO_AB_VARIANTES) {
    assert.ok(esHeroAbVariante(variante), variante);
    assert.ok(migracion.includes(`'${variante}'`), `la migración no acepta ${variante}`);
  }
  for (const momento of HERO_AB_MOMENTOS) {
    assert.ok(esHeroAbMomento(momento), momento);
    assert.ok(migracion.includes(`'${momento}'`), `la migración no acepta ${momento}`);
  }
  assert.equal(esHeroAbCasa('identidad'), false);
  assert.equal(esHeroAbVariante('c'), false);
  assert.equal(esHeroAbMomento('otro'), false);
});
