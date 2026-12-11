#!/usr/bin/env node
// Avisa a IndexNow (Bing y los demás buscadores del protocolo) todas las URLs
// del sitemap de producción, de una vez.
//
//   npm run indexnow              # manda el sitemap entero
//   npm run indexnow -- --probar  # sólo lista lo que mandaría
//
// El aviso de todos los días no pasa por acá: lo hace el cron `indexnow` del
// Worker cada 6 horas (`cloudflare/src/api/indexnow.ts`), que arma la lista
// desde D1 y avisa sólo las URLs nuevas o cambiadas. No se puede llamar desde
// el workflow de publicación: Cloudflare devuelve 403 al leer `/sitemap.xml`
// desde las IPs de GitHub (10/11/2026). Esto queda para la primera carga, para
// un deploy que se saltó el aviso o para cuando IndexNow estuvo caído.
// `/api/revalidar` del Worker no manda IndexNow (no hay ISR ni caché que
// invalidar).
//
// Sale con código 1 si IndexNow no aceptó el pedido.

import { avisarIndexNow, INDEXNOW_HOST, INDEXNOW_KEY } from '../lib/indexnow.ts';

const BASE = `https://${INDEXNOW_HOST}`;
// Tope del protocolo por pedido.
const MAXIMO = 10000;
const probar = process.argv.includes('--probar');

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
const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map(([, url]) => url.trim())
  .filter((url) => url.startsWith(`${BASE}/`) || url === BASE);

if (urls.length === 0 || urls.length > MAXIMO) {
  console.error(`El sitemap trae ${urls.length} URLs: fuera de lo esperado, no se manda nada.`);
  process.exit(1);
}

if (probar) {
  for (const url of urls) console.log(url);
  console.log(`\n${urls.length} URLs. Sin --probar se mandan a IndexNow.`);
  process.exit(0);
}

const estado = await avisarIndexNow(urls);
if (estado === 200 || estado === 202) {
  console.log(`IndexNow tomó ${urls.length} URLs (HTTP ${estado}).`);
} else {
  console.error(`IndexNow no tomó el pedido (${estado === null ? 'sin respuesta' : `HTTP ${estado}`}).`);
  process.exit(1);
}
