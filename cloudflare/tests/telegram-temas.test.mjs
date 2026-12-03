import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registrarAlias } from './helpers/alias.mjs';
import { crearD1, insertarCarrera } from './helpers/d1.mjs';
import { insertarConsulta } from './helpers/consultas.mjs';

// Temas del grupo de avisos. `buscar` simulado: nada sale a la red.

registrarAlias();
const {
  TEMAS_TELEGRAM, idsDeTemas, enviarTelegramSeguro, enviarTelegramDirecto,
} = await import('../src/operativa/telegram.ts');
const { crearTransportes } = await import('../src/operativa/transportes.ts');
const { esPaginaTeclab } = await import('../src/api/alertas-analytics.ts');
const { carreraToSlug } = await import('../../components/index/types.ts');
const { hiloDelTema } = await import('../../herramientas/telegram-temas.mjs');

function espia(responder = () => new Response('{}', { status: 200 })) {
  const cuerpos = [];
  const buscar = async (_url, init) => {
    cuerpos.push(JSON.parse(init.body));
    return responder(cuerpos.length);
  };
  return { buscar, cuerpos };
}

const config = { token: 't', chatId: '-100', temas: { sistema: 7, leads_teclab: 10 } };

test('temas: se aceptan objeto o texto JSON y se descarta lo inválido', () => {
  assert.deepEqual(idsDeTemas({ leads_teclab: 10, clics: 1, resumen: 'x', otro: 9, sistema: 7.5 }), { leads_teclab: 10 });
  assert.deepEqual(idsDeTemas('{"resumen":6}'), { resumen: 6 });
  assert.deepEqual(idsDeTemas('no es json'), {});
  assert.deepEqual(idsDeTemas(undefined), {});
});

test('temas: el aviso lleva el hilo de su tema', async () => {
  const { buscar, cuerpos } = espia();
  assert.equal(await enviarTelegramSeguro(config, buscar, 'hola', 1000, 'sistema'), 'enviado');
  assert.equal(cuerpos.length, 1);
  assert.equal(cuerpos[0].message_thread_id, 7);
  assert.equal(cuerpos[0].chat_id, '-100');
});

test('temas: el digest pide Markdown y el resto va en texto plano', async () => {
  const { buscar, cuerpos } = espia();
  await enviarTelegramSeguro(config, buscar, '*hola*', 1000, 'sistema');
  await enviarTelegramSeguro(config, buscar, '*hola*', 1000, 'sistema', 'Markdown');
  assert.equal('parse_mode' in cuerpos[0], false);
  assert.equal(cuerpos[1].parse_mode, 'Markdown');
});

test('temas: sin hilo configurado el aviso va al General', async () => {
  const { buscar, cuerpos } = espia();
  assert.equal(await enviarTelegramDirecto(config, buscar, 'hola', 1000, 'clics'), true);
  assert.equal('message_thread_id' in cuerpos[0], false);
});

test('temas: si el tema ya no existe, reintenta una vez en el General', async () => {
  const { buscar, cuerpos } = espia(n => new Response('{}', { status: n === 1 ? 400 : 200 }));
  assert.equal(await enviarTelegramSeguro(config, buscar, 'hola', 1000, 'sistema'), 'enviado');
  assert.equal(cuerpos.length, 2);
  assert.equal(cuerpos[0].message_thread_id, 7);
  assert.equal('message_thread_id' in cuerpos[1], false);
});

test('temas: otro error no se reintenta', async () => {
  const { buscar, cuerpos } = espia(() => new Response('{}', { status: 429 }));
  assert.equal(await enviarTelegramSeguro(config, buscar, 'hola', 1000, 'sistema'), 'error HTTP 429');
  assert.equal(cuerpos.length, 1);
});

test('temas: wrangler.json declara un hilo para cada tema y las herramientas lo leen', () => {
  const vars = JSON.parse(readFileSync(new URL('../produccion/wrangler.json', import.meta.url), 'utf8')).vars;
  const temas = idsDeTemas(vars.TELEGRAM_TEMAS);
  assert.deepEqual(Object.keys(temas).sort(), [...TEMAS_TELEGRAM].sort());
  for (const tema of TEMAS_TELEGRAM) assert.equal(hiloDelTema(tema), temas[tema]);
});

test('temas: cada lead va al tema de su casa, y sin casa al de Siglo 21', async t => {
  const { db } = await crearD1(t);
  const temas = { leads_siglo21: 3, leads_teclab: 10, leads_identidad: 11 };
  const { buscar, cuerpos } = espia();
  const transportes = crearTransportes({ telegram: { token: 't', chatId: '-100', temas } }, buscar, db);
  for (const casa of ['teclab', 'identidad', 'siglo21', null]) {
    const id = await insertarConsulta(db, { casa });
    assert.equal(await transportes.telegram({ tipo: 'aviso-lead', fuente: 'consulta', id }), 'enviado');
  }
  assert.deepEqual(cuerpos.map(c => c.message_thread_id), [10, 11, 3, 3]);
});

test('temas: los clics de páginas de Teclab se separan del resto', async t => {
  const { db } = await crearD1(t);
  await insertarCarrera(db, 1, { nombre: 'Tecnicatura sintética', nivel: 'Teclab - Tecnología' });
  await insertarCarrera(db, 2, { nombre: 'Licenciatura sintética', nivel: 'Pregrado' });
  const teclab = carreraToSlug({ nombre: 'Tecnicatura sintética', nivel: 'Teclab - Tecnología' });
  const siglo = carreraToSlug({ nombre: 'Licenciatura sintética', nivel: 'Pregrado' });
  assert.equal(await esPaginaTeclab(db, '/teclab'), true);
  assert.equal(await esPaginaTeclab(db, '/teclab/test-vocacional'), true);
  assert.equal(await esPaginaTeclab(db, `/carreras/${teclab}`), true);
  assert.equal(await esPaginaTeclab(db, `/carreras/${siglo}`), false);
  assert.equal(await esPaginaTeclab(db, '/faq'), false);
  assert.equal(await esPaginaTeclab(db, '/'), false);
  assert.equal(await esPaginaTeclab(db, '/teclabx'), false);
  assert.equal(await esPaginaTeclab(db, '/carreras/no-existe'), false);
});
