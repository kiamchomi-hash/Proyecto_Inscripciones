import test from 'node:test';
import assert from 'node:assert/strict';
import { registrarAlias } from './helpers/alias.mjs';
import { crearD1 } from './helpers/d1.mjs';
import { insertarApoyoFaq, SUSCRIPCION_ID } from './fixtures/apoyo-faq.mjs';
registrarAlias();
const { manejarBaja } = await import('../src/api/newsletter-baja.ts');
const { listarFaqPublicas } = await import('../src/datos/faq.ts');
const { suscribirNewsletter } = await import('../src/datos/newsletter.ts');
const pedir = (query = '', body = new URLSearchParams({ id: SUSCRIPCION_ID })) => new Request(`http://127.0.0.1/api/newsletter/baja${query}`, { method: 'POST', body });

test('FAQ: proyección, filtros, cinco, nulos al final y fecha descendente', async t => {
  const { db } = await crearD1(t);
  await insertarApoyoFaq(db);
  await db.prepare('UPDATE faq_preguntas SET orden = 1 WHERE id = 3').run();
  const lista = await listarFaqPublicas(db);
  assert.deepEqual(lista.map(f => f.id), [3, 2, 4, 5, 6]);
  assert.deepEqual(Object.keys(lista[0]).sort(), ['id', 'titulo', 'descripcion', 'respuesta', 'created_at'].sort());
  assert.ok(!JSON.stringify(lista).includes('privado@example.invalid'));
  await db.prepare('DELETE FROM faq_preguntas').run();
  assert.deepEqual(await listarFaqPublicas(db), []);
  await db.prepare('DROP TABLE faq_preguntas').run();
  await assert.rejects(listarFaqPublicas(db));
});

test('baja: inválidos, query prevalente, cuerpo ilegible y sin DB fallan cerrados', async () => {
  for (const request of [pedir('?id='), pedir('?id=mal'), pedir('', 'ilegible'), pedir('', new URLSearchParams()), pedir('', new URLSearchParams({ id: "' OR 1=1 --" }))]) {
    const r = await manejarBaja(request, null);
    assert.equal(r.status, 400);
    assert.deepEqual(await r.json(), { error: 'Solicitud inválida' });
  }
  assert.equal((await manejarBaja(pedir(), null)).status, 503);
});

test('baja: formulario 303, one-click 200, inexistente y repetida no revelan existencia', async t => {
  const { db } = await crearD1(t);
  await insertarApoyoFaq(db);
  const antes = await db.prepare('SELECT consentimiento_at FROM suscripciones_newsletter').first('consentimiento_at');
  const r = await manejarBaja(pedir(), db);
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), 'http://127.0.0.1/newsletter/baja?listo=1');
  const conocido = await manejarBaja(pedir(`?id=${SUSCRIPCION_ID}`, new URLSearchParams({ 'List-Unsubscribe': 'One-Click' })), db);
  const desconocido = await manejarBaja(pedir('?id=bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), db);
  assert.equal(conocido.status, 200);
  assert.equal(desconocido.status, conocido.status);
  assert.deepEqual(await desconocido.json(), await conocido.json());
  const fila = await db.prepare('SELECT * FROM suscripciones_newsletter').first();
  assert.equal(fila.activo, 0);
  assert.equal(fila.consentimiento_at, antes);
  assert.equal(await db.prepare('SELECT count(*) AS n FROM outbox').first('n'), 0);
});

test('baja: UUID mayúscula, concurrencia e idempotencia; alta posterior renueva consentimiento', async t => {
  const { db } = await crearD1(t);
  await insertarApoyoFaq(db);
  const respuestas = await Promise.all(Array.from({ length: 16 }, () => manejarBaja(pedir(`?id=${SUSCRIPCION_ID.toUpperCase()}`), db)));
  assert.ok(respuestas.every(r => r.status === 200));
  assert.equal(await db.prepare('SELECT activo FROM suscripciones_newsletter').first('activo'), 0);
  assert.equal(await db.prepare('SELECT count(*) AS n FROM suscripciones_newsletter').first('n'), 1);
  const id = await suscribirNewsletter(db, { email: 'baja@example.invalid', carrera: null, ahora: '2026-10-26T00:00:00.000Z' });
  assert.equal(id, SUSCRIPCION_ID);
  const fila = await db.prepare('SELECT activo, consentimiento_at FROM suscripciones_newsletter').first();
  assert.deepEqual(fila, { activo: 1, consentimiento_at: '2026-10-26T00:00:00.000Z' });
});

test('baja: el token rota al renovar, el legado se corta y vence a los 90 días', async t => {
  const { db } = await crearD1(t);
  await insertarApoyoFaq(db);
  const pedirToken = (token) => new Request(
    `http://127.0.0.1/api/newsletter/baja?id=${SUSCRIPCION_ID}${token ? `&token=${token}` : ''}`,
    { method: 'POST' },
  );
  const activo = () => db.prepare('SELECT activo FROM suscripciones_newsletter WHERE id = ?1')
    .bind(SUSCRIPCION_ID).first('activo');

  // Renovar el consentimiento rota el token y elimina la ventana legada.
  await suscribirNewsletter(db, { email: 'baja@example.invalid', carrera: null, ahora: '2026-10-26T00:00:00.000Z' });
  const renovada = await db.prepare('SELECT baja_token, baja_token_legacy_hasta FROM suscripciones_newsletter').first();
  assert.match(renovada.baja_token, /^[0-9a-f]{32}$/);
  assert.equal(renovada.baja_token_legacy_hasta, null);
  assert.equal((await manejarBaja(pedirToken(null), db)).status, 200);
  assert.equal(await activo(), 1, 'el enlace sin token ya no sirve tras renovar');

  // Si el token venció, tampoco baja.
  await db.prepare("UPDATE suscripciones_newsletter SET baja_token_expira_at='2000-01-01T00:00:00.000Z'").run();
  assert.equal((await manejarBaja(pedirToken(renovada.baja_token), db)).status, 200);
  assert.equal(await activo(), 1);

  // Un alta posterior genera otro token y el anterior queda invalidado.
  const otraVez = await suscribirNewsletter(db, {
    email: 'baja@example.invalid', carrera: null, ahora: '2026-10-27T00:00:00.000Z',
  });
  const segundo = (await db.prepare('SELECT baja_token FROM suscripciones_newsletter').first()).baja_token;
  assert.equal(otraVez, SUSCRIPCION_ID);
  assert.notEqual(segundo, renovada.baja_token);
  await manejarBaja(pedirToken(renovada.baja_token), db);
  assert.equal(await activo(), 1);
  assert.equal((await manejarBaja(pedirToken(segundo), db)).status, 200);
  assert.equal(await activo(), 0, 'el token vigente sí da de baja');
});

test('baja: error D1 no informa éxito ni filtra token, email o SQL en respuesta/log', async t => {
  const mensajes = [];
  t.mock.method(console, 'error', (...args) => mensajes.push(args));
  const db = { prepare() { throw new Error(`SQL ${SUSCRIPCION_ID} privado@example.invalid`); } };
  const r = await manejarBaja(pedir(), db);
  assert.equal(r.status, 500);
  assert.equal(r.headers.get('location'), null);
  assert.deepEqual(await r.json(), { error: 'No se pudo procesar la baja' });
  assert.equal(JSON.stringify(mensajes).includes(SUSCRIPCION_ID), false);
  assert.equal(JSON.stringify(mensajes).includes('example.invalid'), false);
});

test('baja: el id general apaga también la suscripción por carrera del mismo correo', async t => {
  const { db } = await crearD1(t);
  await insertarApoyoFaq(db);
  // La persona se suscribió a una carrera: esa fila es la que mira el cron.
  await db.prepare("INSERT INTO carreras(id,nombre,nivel,modalidad) VALUES (1,'Fixture','Pregrado','A distancia')").run();
  const carreraId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  await db.prepare(`INSERT INTO suscripciones_newsletter(id, email, carrera_id, carrera_nombre, activo)
    VALUES (?1, 'baja@example.invalid', 1, 'Fixture', 1)`).bind(carreraId).run();

  // El enlace del mail de precio trae el id de la fila general.
  const r = await manejarBaja(pedir(), db);
  assert.equal(r.status, 303);
  const filas = await db.prepare('SELECT id, activo FROM suscripciones_newsletter ORDER BY id').all();
  assert.equal(filas.results.length, 2);
  assert.ok(filas.results.every(fila => fila.activo === 0), 'quedó una suscripción viva');
});