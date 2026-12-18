import test from 'node:test';
import assert from 'node:assert/strict';
import { crearD1, insertarCarrera } from './helpers/d1.mjs';

test('el catálogo usa el índice de expresión y conserva los NULL al final', async t => {
  const { db } = await crearD1(t);
  await insertarCarrera(db, 1, { activa: 1, orden: 10 });
  await insertarCarrera(db, 2, { activa: 1, orden: null });
  await insertarCarrera(db, 3, { activa: 1, orden: 5 });

  const plan = await db.prepare(
    'EXPLAIN QUERY PLAN SELECT id FROM carreras WHERE activa = 1 ORDER BY ifnull(orden, 2147483647), id',
  ).all();
  const detalle = plan.results.map(fila => fila.detail ?? JSON.stringify(fila)).join(' | ');
  assert.match(detalle, /carreras_catalogo_orden_nullslast/, detalle);
  assert.doesNotMatch(detalle, /TEMP B-TREE/, detalle);

  const filas = await db.prepare(
    'SELECT id FROM carreras WHERE activa = 1 ORDER BY ifnull(orden, 2147483647), id',
  ).all();
  assert.deepEqual(filas.results.map(fila => fila.id), [3, 1, 2]);
});
