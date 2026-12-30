import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearD1 } from './helpers/d1.mjs';
import { manejarAlertaAnalytics } from '../src/api/alertas-analytics.ts';
import {
  HERO_AB_CASAS, HERO_AB_MOMENTOS, HERO_AB_VARIANTES,
} from '../../lib/hero-ab.ts';
import { leerHeroAb } from '../src/datos/hero-ab.ts';

const pedirAlerta = (cuerpo, headers = {}) => new Request('https://local.test/api/alertas-analytics', {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify(cuerpo),
});

test('el endpoint ya no acepta eventos del A/B cerrado y conserva lectura histórica', async t => {
  const { db } = await crearD1(t);
  const evento = await manejarAlertaAnalytics(pedirAlerta({
    evento: 'hero-ab',
    datos: { casa: 'siglo21', variante: 'b', momento: 'visto' },
  }), db, {});
  assert.equal(evento.status, 400);

  await db.prepare(`INSERT INTO hero_ab(fecha, casa, variante, momento, veces)
    VALUES ('2026-12-29', 'siglo21', 'b', 'visto', 46)`).run();
  assert.deepEqual(await leerHeroAb(db, '2026-12-29', '2026-12-29'), [
    { fecha: '2026-12-29', casa: 'siglo21', variante: 'b', momento: 'visto', veces: 46 },
  ]);
});

test('las listas de casas, variantes y momentos coinciden con el CHECK de la migración', () => {
  assert.deepEqual([...HERO_AB_CASAS], ['siglo21', 'teclab']);
  assert.deepEqual([...HERO_AB_VARIANTES], ['a', 'b']);
  assert.deepEqual([...HERO_AB_MOMENTOS], ['visto', 'envio']);
  const migracion = readFileSync(new URL('../migrations/0027_hero_ab.sql', import.meta.url), 'utf8');
  for (const casa of HERO_AB_CASAS) {
    assert.ok(migracion.includes(`'${casa}'`), `la migración no acepta ${casa}`);
  }
  for (const variante of HERO_AB_VARIANTES) {
    assert.ok(migracion.includes(`'${variante}'`), `la migración no acepta ${variante}`);
  }
  for (const momento of HERO_AB_MOMENTOS) {
    assert.ok(migracion.includes(`'${momento}'`), `la migración no acepta ${momento}`);
  }
});
