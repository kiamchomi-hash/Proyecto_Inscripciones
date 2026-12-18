import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { crearD1 } from './helpers/d1.mjs';
import { manejarAlertaAnalytics } from '../src/api/alertas-analytics.ts';
import { normalizarOrigen, registrarClickWhatsapp } from '../src/datos/whatsapp.ts';
import { CANALES, clasificarCanal, ETIQUETAS_CANAL } from '../../lib/canal-referente.ts';

// El clic a WhatsApp es la conversión más transitada del sitio y desde el corte
// a Cloudflare no la medía nadie. Estos tests fijan las tres reglas que la
// sostienen: se cuenta en los dos dispositivos, el aviso de Telegram sale por
// cada clic que entra al contador en cualquier dispositivo, y nada de esto
// puede romper la navegación.

const hash = ip => createHash('sha256').update(ip).digest('hex');

const pedirAlerta = (cuerpo, headers = {}) => new Request('https://local.test/api/alertas-analytics', {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify(cuerpo),
});

const filas = db => db.prepare('SELECT fecha, origen, movil, canal, clicks FROM whatsapp_clicks ORDER BY origen, movil, canal')
  .all().then(r => r.results);

const telegram = () => {
  const enviados = [];
  const fn = async texto => { enviados.push(texto); return true; };
  return { enviados, fn };
};

test('el clic se cuenta desde móvil y desde escritorio, con el día de Argentina', async t => {
  const { db } = await crearD1(t);
  const { enviados, fn } = telegram();
  const ip = n => ({ 'cf-connecting-ip': `203.0.113.${n}` });

  for (const [n, movil] of [[1, 1], [2, 0], [3, 1]]) {
    const r = await manejarAlertaAnalytics(
      pedirAlerta({ evento: 'whatsapp', datos: { origen: '/carreras/x', movil } }, ip(n)), db, { telegram: fn },
    );
    assert.equal(r.status, 200);
  }

  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
  assert.deepEqual(await filas(db), [
    { fecha: hoy, origen: '/carreras/x', movil: 0, canal: 'desconocido', clicks: 1 },
    { fecha: hoy, origen: '/carreras/x', movil: 1, canal: 'desconocido', clicks: 2 },
  ]);

  // Tres clics, tres avisos: el de escritorio también avisa.
  assert.equal(enviados.length, 3);
});

test('el origen se normaliza: sin query ni hash, y sólo rutas del sitio', async t => {
  const { db } = await crearD1(t);
  const { enviados, fn } = telegram();

  await manejarAlertaAnalytics(
    pedirAlerta({ evento: 'whatsapp', datos: { origen: '/teclab?utm=x#formulario', movil: 0 } },
      { 'cf-connecting-ip': '203.0.113.9' }), db, { telegram: fn },
  );
  const [fila] = await filas(db);
  assert.equal(fila.origen, '/teclab');
  assert.equal(enviados.length, 1);

  assert.equal(normalizarOrigen('https://evil.example/x'), null);
  assert.equal(normalizarOrigen(''), null);
  assert.equal(normalizarOrigen(null), null);
  // Un control de terminal se colapsa: el origen se imprime en `npm run leads`.
  assert.equal(normalizarOrigen('/teclab\u001b[31m'), '/teclab [31m');
  assert.equal(normalizarOrigen('/x\u0000y'), '/x y');

  // Un origen que no es ruta se rechaza antes de escribir (allowlist del aviso).
  const r = await manejarAlertaAnalytics(
    pedirAlerta({ evento: 'whatsapp', datos: { origen: 'https://evil.example', movil: 1 } },
      { 'cf-connecting-ip': '203.0.113.10' }), db, { telegram: fn },
  );
  assert.equal(r.status, 400);
  assert.equal((await filas(db)).length, 1);
});

test('el canal se clasifica, entra en la clave y viaja al aviso de Telegram', async t => {
  const { db } = await crearD1(t);
  const { enviados, fn } = telegram();
  const ip = n => ({ 'cf-connecting-ip': `203.0.113.${n}` });
  const casos = [
    ['www.google.com', 'google', 'Google'],
    ['www.google.com.ar', 'google', 'Google'],
    ['com.google.android.googlequicksearchbox', 'google', 'Google'],
    ['www.bing.com', 'bing', 'Bing'],
    ['chatgpt.com', 'chatgpt', 'ChatGPT'],
    ['gemini.google.com', 'gemini', 'Gemini'],
    ['www.perplexity.ai', 'perplexity', 'Perplexity'],
    ['copilot.microsoft.com', 'copilot', 'Copilot'],
    ['claude.ai', 'claude', 'Claude'],
    ['ar.search.yahoo.com', 'yahoo', 'Yahoo'],
    ['duckduckgo.com', 'duckduckgo', 'DuckDuckGo'],
    ['www.ecosia.org', 'ecosia', 'Ecosia'],
    ['l.instagram.com', 'instagram', 'Instagram'],
    ['www.facebook.com', 'facebook', 'Facebook'],
    ['', 'directo', 'directo'],
    ['sitio-desconocido.example', 'otro', 'otro'],
    [null, 'desconocido', 'sin dato'],
  ];

  let n = 1;
  for (const [referente, canal, etiqueta] of casos) {
    assert.equal(clasificarCanal(referente), canal, String(referente));
    const datos = { origen: '/carreras/x', movil: 1 };
    if (referente !== null) datos.referente = referente;
    const r = await manejarAlertaAnalytics(
      pedirAlerta({ evento: 'whatsapp', datos }, ip(n++)), db, { telegram: fn },
    );
    assert.equal(r.status, 200);
    assert.match(enviados.at(-1), new RegExp(`Canal: ${etiqueta}$`), String(referente));
  }

  // Misma página, mismo día y mismo dispositivo: cada canal es una fila propia.
  const rows = await db.prepare('SELECT canal, clicks FROM whatsapp_clicks ORDER BY canal').all().then(r => r.results);
  const esperados = new Map();
  for (const [, canal] of casos) esperados.set(canal, (esperados.get(canal) ?? 0) + 1);
  assert.deepEqual(Object.fromEntries(rows.map(r => [r.canal, r.clicks])), Object.fromEntries(esperados));
});

test('el canal desconocido y el directo no se mezclan; la clasificación es cerrada', async t => {
  const { db } = await crearD1(t);
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
  await manejarAlertaAnalytics(
    pedirAlerta({ evento: 'whatsapp', datos: { origen: '/x', movil: 1 } }, { 'cf-connecting-ip': '203.0.113.70' }),
    db, { telegram: async () => true },
  );
  await manejarAlertaAnalytics(
    pedirAlerta({ evento: 'whatsapp', datos: { origen: '/x', movil: 1, referente: '' } }, { 'cf-connecting-ip': '203.0.113.71' }),
    db, { telegram: async () => true },
  );
  assert.deepEqual(await filas(db), [
    { fecha: hoy, origen: '/x', movil: 1, canal: 'desconocido', clicks: 1 },
    { fecha: hoy, origen: '/x', movil: 1, canal: 'directo', clicks: 1 },
  ]);
  // El CHECK de la migración y la lista del código no pueden separarse.
  const migracion = readFileSync(new URL('../migrations/0025_whatsapp_clicks_canal.sql', import.meta.url), 'utf8');
  for (const canal of CANALES) assert.match(migracion, new RegExp(`'${canal}'`), canal);
});

test('el cupo por IP corta el lazo sin devolver error al navegador', async t => {
  const { db } = await crearD1(t);
  const { enviados, fn } = telegram();
  const headers = { 'cf-connecting-ip': '203.0.113.50' };

  // Se deja el cupo en el máximo: el siguiente clic ya no suma.
  const ahora = await db.prepare("SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AS ahora").first('ahora');
  await db.prepare(`INSERT INTO form_rate_limits(key, window_started_at, request_count)
    VALUES (?1, ?2, 60)`).bind(`whatsapp:${hash('203.0.113.50')}`, ahora).run();

  const r = await manejarAlertaAnalytics(
    pedirAlerta({ evento: 'whatsapp', datos: { origen: '/', movil: 1 } }, headers), db, { telegram: fn },
  );
  assert.equal(r.status, 200);
  assert.deepEqual(await filas(db), []);
  // El aviso tampoco sale: el cupo es anterior a cualquier efecto.
  assert.equal(enviados.length, 0);
});

test('sin base o con la tabla caída, la respuesta sigue siendo 200', async t => {
  const { db } = await crearD1(t);
  await db.prepare('DROP TABLE whatsapp_clicks').run();
  const r = await manejarAlertaAnalytics(
    pedirAlerta({ evento: 'whatsapp', datos: { origen: '/', movil: 1 } },
      { 'cf-connecting-ip': '203.0.113.7' }), db, { telegram: async () => true },
  );
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: false });
});

test('registrarClickWhatsapp rechaza un origen que no es ruta', async t => {
  const { db } = await crearD1(t);
  assert.equal(await registrarClickWhatsapp(db, 'no-es-ruta', true, '203.0.113.8'), false);
  assert.deepEqual(await filas(db), []);
});

test('el layout monta el script que dispara el clic', async () => {
  // En Next vivía en `app/layout.tsx`. Al portar a Astro se perdió y el sitio
  // quedó sin medir un solo clic y sin mandar el aviso de Telegram del móvil.
  // Desde el 18/12/2026 es un módulo liviano sin React (isla global).
  const layout = readFileSync(new URL('../src/layouts/Sitio.astro', import.meta.url), 'utf8');
  assert.match(layout, /import \{ iniciarWhatsappReparto \} from '@\/components\/shell\/whatsapp-reparto'/);
  assert.match(layout, /iniciarWhatsappReparto\(\)/);
  const shell = readFileSync(new URL('../../components/shell/whatsapp-reparto.ts', import.meta.url), 'utf8');
  assert.match(shell, /trackWhatsapp\(/);
  assert.match(shell, /addEventListener\('click'/);
});
