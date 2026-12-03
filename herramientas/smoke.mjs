#!/usr/bin/env node
// Chequeo de produccion post-deploy: que el sitio publicado responda lo que
// tiene que responder. Reemplaza la tanda de curl a mano.
//
//   npm run smoke                          # contra www.siglo21sur.com
//   npm run smoke -- --base=http://localhost:3000
//   npm run smoke -- --rapido              # saltea el barrido del sitimap
//
// Que verifica:
//   1. Rutas fijas devuelven 200.
//   2. Las cabeceras de seguridad de cloudflare/src/entrega/cabeceras.ts estan puestas.
//   3. /api lleva X-Robots-Tag noindex.
//   4. Los endpoints de escritura declarados como sonda responden lo esperado con
//      datos inexistentes: la baja del newsletter no vuelve a quedar en 503.
//   5. Los redirects declarados siguen vivos (solo contra el dominio propio).
//   6. Todas las URLs del sitemap responden 200.
//   7. Peso real comprimido del HTML de la home, medido contra el server: el borde
//      comprime al vuelo, asi que gzipear el HTML local da otro numero.
//
// Sale con codigo 1 si algo fallo.

import { request as httpsRequest } from 'node:https';
import { request as httpRequest } from 'node:http';
import { randomUUID } from 'node:crypto';
import { esperarPortadaCandidata } from './smoke-canary.mjs';
// Que se espera de produccion lo declara un solo archivo, que tambien lee el
// cron del Worker (cloudflare/src/api/vigilancia.ts). Si la lista viviera duplicada, uno de
// los dos chequeos quedaria viejo sin que nadie se entere.
import {
  BASE_PROD,
  CABECERAS_ESPERADAS,
  HSTS_ESPERADO,
  RETIRADAS,
  NOINDEX,
  RUTAS,
  SONDAS,
  destinoRetirada,
  redirectsEsperados,
} from '../lib/vigilancia-esperado.ts';

const args = process.argv.slice(2);
const baseArg = args.find(a => a.startsWith('--base='));
const BASE = (baseArg ? baseArg.slice('--base='.length) : BASE_PROD).replace(/\/$/, '');
const RAPIDO = args.includes('--rapido');
const versionArg = args.find(a => a.startsWith('--version-worker='));
const VERSION_WORKER = versionArg?.slice('--version-worker='.length);
if (versionArg && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(VERSION_WORKER)) {
  throw new Error('--version-worker requiere un Worker Version ID UUID.');
}
const CONCURRENCIA = 8;

const esProd = BASE === BASE_PROD;
const fallos = [];
const notas = [];

function fallo(que, detalle) {
  fallos.push(`${que} — ${detalle}`);
  console.log(`  FALLA  ${que} — ${detalle}`);
}
function ok(que, detalle = '') {
  console.log(`  ok     ${que}${detalle ? ` — ${detalle}` : ''}`);
}

// Pedido crudo: no descomprime, asi podemos contar los bytes que viajan de
// verdad y ver los redirects sin que fetch los siga solo.
function pedir(url, { metodo = 'GET', encoding = 'br, gzip', cuerpo, tipo, timeout = 30000 } = {}) {
  const u = new URL(url);
  const fn = u.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const req = fn(
      u,
      {
        method: metodo,
        headers: {
          'accept-encoding': encoding,
          'user-agent': 'smoke-siglo21sur/1.0',
          accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          ...(VERSION_WORKER ? {
            'cloudflare-workers-version-overrides': `cau-produccion-20261026="${VERSION_WORKER}"`,
          } : {}),
          ...(tipo ? { 'content-type': tipo, 'content-length': Buffer.byteLength(cuerpo) } : {}),
        },
      },
      res => {
        let bytes = 0;
        const trozos = [];
        res.on('data', d => {
          bytes += d.length;
          if (trozos.length < 4000) trozos.push(d);
        });
        res.on('end', () => resolve({
          status: res.statusCode,
          headers: res.headers,
          bytes,
          crudo: Buffer.concat(trozos),
        }));
      },
    );
    req.on('error', reject);
    req.setTimeout(timeout, () => req.destroy(new Error('timeout')));
    req.end(cuerpo);
  });
}

async function enTandas(items, fn, limite = CONCURRENCIA) {
  const resultados = [];
  let i = 0;
  const obreros = Array.from({ length: Math.min(limite, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      resultados[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(obreros);
  return resultados;
}

// ── 1. Rutas fijas ──────────────────────────────────────────────────────────

console.log(`\nBase: ${BASE}\n`);
if (VERSION_WORKER) {
  const portada = new URL(`${BASE}/`);
  // Cada pedido tiene una clave distinta: ni el navegador ni una caché que
  // ignore el header de override deben reciclar el HTML de otro intento.
  const { asset, intentos } = await esperarPortadaCandidata(VERSION_WORKER,
    () => {
      portada.searchParams.set('__smoke_canary', randomUUID());
      return pedir(portada, { encoding: 'identity', timeout: 8000 });
    });
  const assetUrl = new URL(asset, BASE).href;
  const respuestaAsset = await pedir(assetUrl, { encoding: 'identity', timeout: 8000 });
  if (respuestaAsset.status !== 200 || !respuestaAsset.headers['content-type']) {
    throw new Error(`Asset versionado en R2: ${asset} → HTTP ${respuestaAsset.status}, tipo: ${respuestaAsset.headers['content-type'] ?? 'ausente'}.`);
  }
  ok('asset versionado en R2', `${new URL(assetUrl).pathname} → HTTP 200 (portada confirmada en ${intentos} pedido(s))`);
}
console.log('Rutas principales');

for (const ruta of RUTAS) {
  try {
    const r = await pedir(BASE + ruta);
    if (r.status === 200) ok(ruta);
    else fallo(ruta, `HTTP ${r.status}`);
  } catch (e) {
    fallo(ruta, e.message);
  }
}

// ── 2. Cabeceras de la home ─────────────────────────────────────────────────

console.log('\nCabeceras de la home (seguridad y versión para agentes)');

// Durante un despliegue conviven dos versiones del Worker unos segundos: un
// nodo puede seguir sirviendo la anterior y la home llega sin la cabecera
// nueva. Se reintenta unas pocas veces antes de declararla ausente.
let home = await pedir(BASE + '/');
for (let intento = 0; intento < 3; intento++) {
  const faltan = Object.keys(CABECERAS_ESPERADAS).filter(c => !home.headers[c]);
  if (!faltan.length) break;
  await new Promise(resolver => setTimeout(resolver, 3000));
  home = await pedir(BASE + '/');
}
for (const [cabecera, patron] of Object.entries(CABECERAS_ESPERADAS)) {
  const valor = home.headers[cabecera];
  if (!valor) fallo(cabecera, 'ausente');
  else if (!patron.test(valor)) fallo(cabecera, `valor inesperado: ${String(valor).slice(0, 80)}`);
  else ok(cabecera);
}
// HSTS solo tiene sentido sobre https.
if (BASE.startsWith('https://')) {
  const hsts = home.headers['strict-transport-security'];
  if (hsts && HSTS_ESPERADO.test(hsts)) ok('strict-transport-security');
  else fallo('strict-transport-security', hsts ? `valor inesperado: ${hsts}` : 'ausente');
}

// ── 3. noindex en el panel y las APIs ───────────────────────────────────────

console.log('\nnoindex donde corresponde');
for (const [ruta, esperado] of NOINDEX) {
  try {
    const r = await pedir(BASE + ruta);
    const tag = r.headers['x-robots-tag'];
    if (tag && esperado.test(tag)) ok(`${ruta} → ${tag}`);
    else fallo(ruta, tag ? `X-Robots-Tag: ${tag}` : 'sin X-Robots-Tag — indexable');
  } catch (e) {
    fallo(ruta, e.message);
  }
}

// ── 4. Fichas que ya no se sirven desde el CAU ──────────────────────────────

console.log('\nfichas que se mudaron a topykly');
for (const ruta of RETIRADAS.flatMap(r => [r, `${r}.md`])) {
  try {
    const r = await pedir(BASE + ruta);
    const destino = destinoRetirada(ruta);
    const location = r.headers.location;
    if (r.status === 301 && location === destino) ok(`${ruta} → 301 ${destino}`);
    else fallo(ruta, `HTTP ${r.status} ${location ?? 'sin Location'}, esperaba 301 ${destino}`);
  } catch (e) {
    fallo(ruta, e.message);
  }
}

// ── 5. Sondas que no son GET ────────────────────────────────────────────────

console.log('\nSondas de escritura');
for (const sonda of SONDAS) {
  try {
    const r = await pedir(BASE + sonda.ruta, {
      metodo: sonda.metodo,
      cuerpo: sonda.cuerpo,
      tipo: sonda.tipo,
      encoding: 'identity',
    });
    if (r.status === sonda.esperado) ok(`${sonda.etiqueta} → HTTP ${r.status}`);
    else fallo(sonda.etiqueta, `HTTP ${r.status} (esperaba ${sonda.esperado}) — ${sonda.problema}`);
  } catch (e) {
    fallo(sonda.etiqueta, e.message);
  }
}

// ── 6. Redirects declarados ─────────────────────────────────────────────────

if (esProd) {
  console.log('\nRedirects');
  for (const [desde, hasta, codigo] of redirectsEsperados(BASE)) {
    try {
      const r = await pedir(desde);
      const destino = r.headers.location
        ? new URL(r.headers.location, desde).href.replace(/\/$/, '')
        : null;
      const esperado = hasta.replace(/\/$/, '');
      const codigoOk = codigo ? r.status === codigo : r.status >= 300 && r.status < 400;
      if (codigoOk && destino === esperado) ok(`${desde} → ${r.status} ${hasta}`);
      else fallo(desde, `HTTP ${r.status}${destino ? ` → ${destino}` : ''}, esperaba ${codigo ?? '3xx'} → ${hasta}`);
    } catch (e) {
      fallo(desde, e.message);
    }
  }
} else {
  notas.push('Redirects salteados: solo se prueban contra el dominio propio.');
}

// ── 7. Barrido del sitemap ──────────────────────────────────────────────────

if (!RAPIDO) {
  console.log('\nSitemap');
  const sm = await pedir(BASE + '/sitemap.xml', { encoding: 'identity' });
  const xml = sm.crudo.toString('utf8');
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());

  if (urls.length === 0) {
    fallo('/sitemap.xml', 'no devolvio ninguna <loc>');
  } else {
    console.log(`  ${urls.length} URLs, verificando...`);
    // Contra local, reapuntar las URLs de prod que genera el sitemap.
    const objetivos = esProd ? urls : urls.map(u => BASE + new URL(u).pathname);
    const rotas = [];
    await enTandas(objetivos, async u => {
      try {
        const r = await pedir(u);
        if (r.status !== 200) rotas.push(`${u} → HTTP ${r.status}`);
      } catch (e) {
        rotas.push(`${u} → ${e.message}`);
      }
    });
    if (rotas.length === 0) ok(`las ${urls.length} URLs del sitemap responden 200`);
    else for (const r of rotas) fallo('URL del sitemap', r);
  }
} else {
  notas.push('Sitemap salteado por --rapido.');
}

// ── 8. Peso real del HTML ───────────────────────────────────────────────────

console.log('\nPeso de la home');
const kb = n => `${(n / 1024).toFixed(1)} KB`;
const comprimido = await pedir(BASE + '/');
const plano = await pedir(BASE + '/', { encoding: 'identity' });
const cod = comprimido.headers['content-encoding'] || 'sin comprimir';
console.log(`  ${kb(comprimido.bytes)} en el cable (${cod}) — ${kb(plano.bytes)} sin comprimir`);
if (!comprimido.headers['content-encoding']) {
  fallo('compresion', 'el server devolvio la home sin comprimir');
}

// ── Informe ─────────────────────────────────────────────────────────────────

for (const n of notas) console.log(`\nNota: ${n}`);

if (fallos.length === 0) {
  console.log('\nTodo verde.');
  process.exit(0);
}
console.log(`\n${fallos.length} falla(s):`);
for (const f of fallos) console.log(`  - ${f}`);
process.exit(1);
