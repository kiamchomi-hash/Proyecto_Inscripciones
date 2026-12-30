import test from 'node:test';
import assert from 'node:assert/strict';
import { crearD1 } from './helpers/d1.mjs';
import { enviarDigest } from '../src/operativa/digest.ts';

test('el resumen diario ya no consulta ni envía el bloque del A/B cerrado', async t => {
  const { db } = await crearD1(t);
  const fecha = '2026-12-21';
  await db.prepare(`INSERT INTO hero_ab(fecha, casa, variante, momento, veces)
    VALUES (?1, 'siglo21', 'b', 'visto', 46)`).bind(fecha).run();

  const mensajes = [];
  const telegram = async texto => { mensajes.push(texto); return 'enviado'; };
  const primero = await enviarDigest({ db, telegram, fecha });
  assert.equal(primero.enviados, 1);
  assert.equal(mensajes.length, 1);
  assert.doesNotMatch(mensajes.join('\n'), /A\/B del formulario en el hero/);
});
