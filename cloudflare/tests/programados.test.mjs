import test from 'node:test';
import assert from 'node:assert/strict';
import { crearD1 } from './helpers/d1.mjs';
import { consumirEfecto } from '../src/operativa/consumidores.ts';
import { barridoDeEfectos } from '../src/operativa/colas.ts';
import { manejarColaLocal, manejarProgramadoLocal, CRON_EFECTOS } from '../src/operativa/programados.ts';
import { reintentar } from '../src/operativa/outbox.ts';

async function aviso(db, clave = 'fixture') {
  return (await db.prepare("INSERT INTO outbox(tipo,clave,consulta_id) VALUES ('aviso-lead',?1,1) RETURNING id")
    .bind(clave).first()).id;
}
async function consulta(db) {
  await db.prepare("INSERT INTO consultas(id,email) VALUES (1,'sintetico@example.invalid')").run();
}

test('cron y entregas concurrentes reclaman una sola intención antes del transporte', async t => {
  const { db } = await crearD1(t);
  await consulta(db);
  const id = await aviso(db);
  let llamadas = 0;
  let liberar;
  const espera = new Promise(resolve => { liberar = resolve; });
  let entrar;
  const entrada = new Promise(resolve => { entrar = resolve; });
  const transportes = { telegram: async () => { llamadas++; entrar(); if (llamadas === 1) await espera; return 'enviado'; } };
  const primero = consumirEfecto(db, id, transportes);
  await entrada;
  await Promise.all(Array.from({ length: 12 }, () => consumirEfecto(db, id, transportes)));
  await barridoDeEfectos(db, transportes);
  liberar();
  await primero;
  assert.equal(llamadas, 1);
});

test('excepción inesperada del transporte es ambigua y nunca se reenvía sola', async t => {
  const { db } = await crearD1(t);
  await consulta(db);
  const id = await aviso(db);
  let llamadas = 0;
  const transportes = { telegram: async () => { llamadas++; throw new Error('resultado incierto'); } };
  assert.equal(await consumirEfecto(db, id, transportes), 'ambiguo');
  await consumirEfecto(db, id, transportes);
  await barridoDeEfectos(db, transportes);
  assert.equal(llamadas, 1);
});

test('pendientes sin transporte no impiden avanzar el barrido entre invocaciones', async t => {
  const { db } = await crearD1(t);
  await consulta(db);
  for (let i = 0; i < 25; i++) await aviso(db, `sin-transporte:${i}`);
  const id = (await db.prepare("INSERT INTO outbox(tipo,clave,consulta_id) VALUES ('newsletter-alta','newsletter',1) RETURNING id").first()).id;
  await barridoDeEfectos(db, {});
  await barridoDeEfectos(db, {});
  assert.equal((await db.prepare('SELECT estado FROM outbox WHERE id=?1').bind(id).first()).estado, 'enviado');
});

test('sin stage, DB, cola o nombre autorizado los handlers fallan cerrados', async () => {
  for (const entorno of [{}, { APP_STAGE: 'production', DB: {}, EFECTOS: {} },
    { APP_STAGE: 'local', DB: {} }, { APP_STAGE: 'local', EFECTOS: {} }]) {
    await assert.rejects(manejarProgramadoLocal({ cron: CRON_EFECTOS }, entorno), /sin configurar/);
    await assert.rejects(manejarColaLocal({ queue: 'cau-efectos-local', messages: [] }, entorno), /sin configurar/);
  }
  const entorno = { APP_STAGE: 'local', DB: {}, EFECTOS: {} };
  await assert.rejects(manejarProgramadoLocal({ cron: '* * * * *' }, entorno), /no autorizado/);
  await assert.rejects(manejarColaLocal({ queue: 'ajena', messages: [] }, entorno), /no autorizada/);
});

test('fallo D1 después del envío conserva ambigüedad y reclamo aun con redelivery', async t => {
  const { db } = await crearD1(t);
  await consulta(db);
  const id = await aviso(db);
  await db.prepare(`CREATE TRIGGER fallo_resultado BEFORE UPDATE OF estado ON outbox
    WHEN NEW.estado='enviado' BEGIN SELECT RAISE(ABORT,'fallo sintético'); END`).run();
  let llamadas = 0;
  const transportes = { telegram: async () => { llamadas++; return 'enviado'; } };
  await assert.rejects(consumirEfecto(db, id, transportes));
  assert.equal((await db.prepare('SELECT estado FROM outbox WHERE id=?1').bind(id).first()).estado, 'ambiguo');
  assert.equal(await reintentar(db, id), false);
  assert.equal(await consumirEfecto(db, id, transportes), 'no-pendiente');
  await barridoDeEfectos(db, transportes);
  assert.equal(llamadas, 1);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM outbox_reclamos').first()).n, 1);
});

test('un reclamo abandonado con la fila pendiente se libera y se reintenta', async t => {
  const { db } = await crearD1(t);
  await consulta(db);
  const id = await aviso(db);
  await db.prepare("INSERT INTO outbox_reclamos VALUES (?1,'proceso-interrumpido','2000-01-01')").bind(id).run();
  const segundo = await aviso(db, 'segunda');
  let llamadas = 0;
  const transportes = { telegram: async () => { llamadas++; return 'enviado'; } };
  await barridoDeEfectos(db, transportes);
  assert.equal(llamadas, 2);
  assert.equal((await db.prepare('SELECT estado FROM outbox WHERE id=?1').bind(id).first()).estado, 'enviado');
  assert.equal((await db.prepare('SELECT estado FROM outbox WHERE id=?1').bind(segundo).first()).estado, 'enviado');
});

test('si falta la fila del cursor, el barrido la recrea y despacha los pendientes', async t => {
  const { db } = await crearD1(t);
  await consulta(db);
  const id = await aviso(db);
  await db.prepare('DELETE FROM outbox_barrido WHERE id=1').run();
  let llamadas = 0;
  const transportes = { telegram: async () => { llamadas++; return 'enviado'; } };
  await barridoDeEfectos(db, transportes);
  assert.equal(llamadas, 1);
  assert.equal((await db.prepare('SELECT estado FROM outbox WHERE id=?1').bind(id).first()).estado, 'enviado');
  assert.equal(await db.prepare('SELECT count(*) AS n FROM outbox_barrido WHERE id=1').first('n'), 1);
});

// 104 = 103 del barrido + 1 de la liberación de reclamos huérfanos (una sola
// consulta, con el corte calculado por el reloj de la base en el mismo SQL).
test('presupuesto del barrido actual: lote de 20 sin transporte usa 104 consultas D1', async t => {
  const { db } = await crearD1(t);
  await consulta(db);
  for (let i = 0; i < 20; i++) await aviso(db, `presupuesto:${i}`);
  let consultas = 0;
  const contado = { prepare(sql) { consultas++; return db.prepare(sql); } };
  await barridoDeEfectos(contado, {});
  assert.equal(consultas, 104, 'Free permite 50: requiere reducir/batchear el lote o Paid antes del corte');
});

test('error conocido libera el reclamo pero sólo vuelve a enviar por reintento explícito', async t => {
  const { db } = await crearD1(t);
  await consulta(db);
  const id = await aviso(db);
  let llamadas = 0;
  const transportes = { telegram: async () => ++llamadas === 1 ? 'rechazado' : 'enviado' };
  assert.equal(await consumirEfecto(db, id, transportes), 'error');
  assert.equal(await consumirEfecto(db, id, transportes), 'no-pendiente');
  await barridoDeEfectos(db, transportes);
  assert.equal(llamadas, 1);
  assert.equal(await reintentar(db, id), true);
  assert.equal(await consumirEfecto(db, id, transportes), 'enviado');
  assert.equal(llamadas, 2);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM outbox_reclamos').first()).n, 0);
});
