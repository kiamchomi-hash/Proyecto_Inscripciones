#!/usr/bin/env node
// Avisa a IndexNow (Bing y los demás buscadores del protocolo) las URLs del
// sitemap de producción.
//
//   npm run indexnow                  # manda el sitemap entero
//   npm run indexnow -- --probar      # sólo lista lo que mandaría
//   npm run indexnow -- --pendientes  # sólo las nuevas o cambiadas, y las anota en D1
//
// El aviso diario corre en la máquina de casa con `--pendientes` (timer
// `cau-indexnow.timer`): desde el 17/11/2026 IndexNow responde 429 a la salida
// de Cloudflare Workers, así que el cron del Worker (`15 */6 * * *`) intenta
// cada 6 horas y no logra anotar nada. `--pendientes` repite lo que hace
// `cloudflare/src/api/indexnow.ts`: compara el sitemap con `indexnow_avisadas`
// en la D1 de producción, manda sólo lo que falta y lo anota cuando IndexNow
// contesta 200 o 202.
//
// `--probar` no toca la base. Antes de mandar confirma que la clave esté
// publicada, y sale con código 1 si IndexNow no aceptó el pedido.
// No se puede llamar desde el workflow de publicación: Cloudflare devuelve 403
// al leer `/sitemap.xml` desde las IPs de GitHub (10/11/2026). `/api/revalidar`
// del Worker no manda IndexNow (no hay ISR ni caché que invalidar).

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { avisarIndexNow, INDEXNOW_HOST, INDEXNOW_KEY } from '../lib/indexnow.ts';
import { consultar } from './d1-consulta.mjs';
import { ejecutarD1 } from './d1-wrangler.mjs';

const BASE = `https://${INDEXNOW_HOST}`;
// Tope del protocolo por pedido.
const MAXIMO = 10000;
const probar = process.argv.includes('--probar');
const pendientes = process.argv.includes('--pendientes');

const clave = await fetch(`${BASE}/${INDEXNOW_KEY}.txt`, { signal: AbortSignal.timeout(30_000) });
const textoClave = clave.ok ? (await clave.text()).trim() : '';
if (textoClave !== INDEXNOW_KEY) {
  console.error(`La clave no está publicada en ${BASE}/${INDEXNOW_KEY}.txt (HTTP ${clave.status}). Deployar antes de avisar.`);
  process.exit(1);
}

const sitemap = await fetch(`${BASE}/sitemap.xml`, { signal: AbortSignal.timeout(30_000) });
if (!sitemap.ok) {
  console.error(`No se pudo leer el sitemap (HTTP ${sitemap.status}).`);
  process.exit(1);
}
const entradas = [...(await sitemap.text()).matchAll(/<url>([\s\S]*?)<\/url>/g)]
  .map(([, bloque]) => ({
    url: (bloque.match(/<loc>([^<]+)<\/loc>/) ?? [])[1]?.trim() ?? '',
    huella: (bloque.match(/<lastmod>([^<]+)<\/lastmod>/) ?? [])[1]?.trim() ?? '-',
  }))
  .filter((entrada) => entrada.url.startsWith(`${BASE}/`) || entrada.url === BASE);

if (entradas.length === 0 || entradas.length > MAXIMO) {
  console.error(`El sitemap trae ${entradas.length} URLs: fuera de lo esperado, no se manda nada.`);
  process.exit(1);
}

let aEnviar = entradas;
if (pendientes) {
  const avisadas = new Map(
    consultar('SELECT url, huella FROM indexnow_avisadas').map((fila) => [fila.url, fila.huella]),
  );
  aEnviar = entradas.filter((entrada) => avisadas.get(entrada.url) !== entrada.huella);
}

if (probar) {
  for (const entrada of aEnviar) console.log(entrada.url);
  console.log(`\n${aEnviar.length} URLs${pendientes ? ' pendientes' : ''}. Sin --probar se mandan a IndexNow.`);
  process.exit(0);
}

if (aEnviar.length === 0) {
  console.log('IndexNow: sin URLs nuevas ni cambiadas.');
  process.exit(0);
}

const estado = await avisarIndexNow(aEnviar.map((entrada) => entrada.url));
if (estado === 200 || estado === 202) {
  if (pendientes) anotar(aEnviar);
  console.log(`IndexNow tomó ${aEnviar.length} URLs (HTTP ${estado}).`);
} else {
  console.error(`IndexNow no tomó el pedido (${estado === null ? 'sin respuesta' : `HTTP ${estado}`}).`);
  process.exit(1);
}

/** Deja anotadas las huellas avisadas, igual que `anotarAvisadas` del Worker. */
function anotar(enviadas) {
  const esc = (texto) => `'${String(texto).replace(/'/g, "''")}'`;
  const sql = enviadas.map(({ url, huella }) => `INSERT INTO indexnow_avisadas (url, huella)
    VALUES (${esc(url)}, ${esc(huella)})
    ON CONFLICT (url) DO UPDATE SET huella = excluded.huella, avisada_en = datetime('now');`).join('\n');
  const carpeta = mkdtempSync(path.join(os.tmpdir(), 'cau-indexnow-'));
  const archivo = path.join(carpeta, 'avisadas.sql');
  try {
    writeFileSync(archivo, `${sql}\n`, { mode: 0o600 });
    ejecutarD1({ archivo });
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}
