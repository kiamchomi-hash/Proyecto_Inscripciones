import assert from 'node:assert/strict';
import test from 'node:test';
import { crearD1, insertarCarrera, insertarPrecio } from './helpers/d1.mjs';
import { cotizarFicha } from '../src/api/cotizacion-teclab.ts';

const ficha = { carreraId: 1, zona: 'caba' };
const precio = {
  vigente_hasta: '2999-01-01', nota: 'no exponer', total: '$ 2.040,50',
  conceptos: [
    { concepto: 'Matrícula', monto: '$ 0,00', descuento: 100 },
    { concepto: 'Bimestre (marzo-mayo)', monto: '$ 1.020,25', descuento: 25 },
    { concepto: 'Bimestre (junio-julio)', monto: '$ 1.020,25', descuento: 25 },
  ],
};
const pedir = (db, datos = ficha, headers = {}) => cotizarFicha(new Request('https://local.test/api/cotizacion-teclab', {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(datos),
}), db);

test('cotiza sólo la zona seleccionada, sin contacto, efectos ni catálogo de aranceles', async t => {
  const { db } = await crearD1(t);
  await insertarCarrera(db, 1, { nivel: 'Teclab - Tecnología' });
  await insertarPrecio(db, 1, { institucion: 'Teclab', vigente_hasta: precio.vigente_hasta, zonas: JSON.stringify({ caba: precio }) });
  const r = await pedir(db);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Cache-Control'), /no-store/);
  assert.deepEqual(await r.json(), {
    vigenteHasta: precio.vigente_hasta,
    conceptos: [{ centavos: 0, descuento: 100 }, { centavos: 102025, descuento: 25 }, { centavos: 102025, descuento: 25 }],
  });
  assert.equal((await pedir(db, { ...ficha, zona: 'conurbano' })).status, 404);
  for (const datos of [{ ...ficha, telefono: '123' }, { ...ficha, zona: 'otra' }, {}, null]) {
    assert.equal((await pedir(db, datos)).status, 400);
  }
  assert.equal((await pedir(db, ficha, { 'sec-fetch-site': 'cross-site' })).status, 403);
  for (const tabla of ['consultas', 'outbox', 'reservas_mail_precio']) {
    assert.equal(await db.prepare(`SELECT count(*) AS n FROM ${tabla}`).first('n'), 0);
  }
});

test('no revela importes vencidos, inconsistentes, de otra casa ni de fichas cerradas', async t => {
  const { db } = await crearD1(t);
  for (const [i, [cambios, zona, base]] of [
    [{}, { vigente_hasta: '2000-01-01' }], [{}, { total: '$ 1,00' }],
    [{}, { conceptos: [] }], [{}, {}, { vigente_hasta: '2000-01-01' }],
    [{ nivel: 'Grado' }, {}], [{ nivel: 'Teclab - Curso' }, {}],
    [{ activa: 0 }, {}], [{ proximamente: 1 }, {}],
  ].entries()) {
    await insertarCarrera(db, i + 1, { nivel: 'Teclab - Gestión', ...cambios });
    await insertarPrecio(db, i + 1, { institucion: 'Teclab', vigente_hasta: precio.vigente_hasta,
      zonas: JSON.stringify({ caba: { ...precio, ...zona } }), ...base });
    const r = await pedir(db, { ...ficha, carreraId: i + 1 });
    assert.equal(r.status, 404);
    assert.equal(await r.text(), '');
  }
});
