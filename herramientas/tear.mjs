#!/usr/bin/env node
// Corre los modelos de Tear del Worker (`cloudflare/tests/tear/*.tear.ts`).
//
// Por cada modelo hace dos corridas:
// - `--fixed`: el código real. Si falla, Tear encontró un bug (o el modelo está mal).
// - `--plant-bug`: el mutante que declara el modelo. TIENE que fallar: si pasa,
//   el modelo dejó de detectar lo que dice detectar y su verde no vale nada.
//
// La semilla sale de la fecha: cada día se exploran órdenes nuevos y cualquier
// corrida se repite igual con `--seed`. Detalle en docs/herramientas.md.
//
// Uso:
//   node herramientas/tear.mjs                 # corrida diaria: 1000 trials, informe y aviso si falla
//   node herramientas/tear.mjs --rapido        # 200 trials, sin informe ni aviso (antes de commitear)
//   node herramientas/tear.mjs --seed 20261210 --runs 300 --sin-aviso
//
// Salida: 0 todo bien · 1 Tear encontró una falla en el código real ·
//         2 un mutante no se detectó o no se pudo correr un modelo.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mandarAlTema } from './telegram-temas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLOUDFLARE = path.join(RAIZ, 'cloudflare');
const MODELOS = path.join(CLOUDFLARE, 'tests', 'tear');
const TEAR = path.join(CLOUDFLARE, 'node_modules', '.bin', 'tear');

const args = process.argv.slice(2);
const valor = (nombre, defecto) => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : defecto;
};
const rapido = args.includes('--rapido');
const sinAviso = rapido || args.includes('--sin-aviso');
const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' });
const seed = valor('--seed', hoy.replaceAll('-', ''));
const runs = valor('--runs', rapido ? '200' : '1000');

if (!existsSync(TEAR)) {
  console.error('Falta Tear: correr `npm install` en cloudflare/.');
  process.exit(2);
}

// Presupuesto total por debajo del TimeoutStartSec=45min del servicio: lo que no
// alcanza queda como `no-corrio` y el informe y el aviso salen igual.
const PRESUPUESTO_MS = 40 * 60 * 1000;
const inicio = Date.now();
// Tear corre código del repo: no necesita ningún secreto del entorno.
const ENTORNO = { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '' };

function correr(archivo, modo) {
  const restante = PRESUPUESTO_MS - (Date.now() - inicio);
  if (restante < 60 * 1000) {
    return { modo, codigo: null, veredicto: 'error', trials: 0, pasos: 0, falla: null, error: 'sin tiempo: se agotó el presupuesto de la corrida' };
  }
  const r = spawnSync(TEAR, ['test', archivo, modo, '--runs', runs, '--seed', seed, '--json'], {
    cwd: CLOUDFLARE, env: ENTORNO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: Math.min(restante, 10 * 60 * 1000),
  });
  let informe = null;
  try { informe = JSON.parse(r.stdout); } catch { /* el error queda en stderr */ }
  const falla = informe?.failure ?? null;
  return {
    modo,
    codigo: r.status,
    veredicto: informe?.verdict ?? 'error',
    trials: informe?.passed ?? 0,
    pasos: informe?.totalSteps ?? 0,
    // Sólo datos sintéticos del modelo: los pasos mínimos sirven para leer la falla.
    falla: falla && {
      id: falla.origin?.operator ?? null,
      mensaje: falla.kind?.message ?? null,
      pasos: falla.steps ?? [],
      replay: falla.replayToken
        ? `cd cloudflare && npx tear test ${archivo} --test ${informe.testId} ${modo} --replay ${falla.replayToken}`
        : null,
    },
    error: informe ? null : (r.stderr || r.error?.message || '').slice(-2000),
  };
}

let archivos = [];
try {
  archivos = readdirSync(MODELOS).filter(a => a.endsWith('.tear.ts')).sort();
} catch (error) {
  console.error(`No se pudo leer ${MODELOS}: ${error.code ?? error.name}.`);
}
if (!archivos.length) {
  console.error('No hay modelos de Tear para correr.');
  process.exit(2);
}
const resultados = [];
for (const archivo of archivos) {
  const relativo = path.join('tests', 'tear', archivo);
  const real = correr(relativo, '--fixed');
  const mutante = correr(relativo, '--plant-bug');
  // El mutante sólo cuenta como detectado si cayó por una invariante del modelo
  // (`assert:…`), no por un error de arranque o un timeout.
  const mutanteCae = mutante.veredicto === 'fail' && /^assert:/.test(mutante.falla?.id ?? '');
  const estado = real.veredicto === 'fail' ? 'bug'
    : real.veredicto !== 'pass' || real.codigo !== 0 ? 'no-corrio'
      : !mutanteCae ? 'mutante-vivo'
        : 'ok';
  resultados.push({ modelo: archivo, estado, real, mutante });
  const linea = {
    ok: `ok    ${archivo}: ${real.trials} trials, ${real.pasos} pasos; el mutante cae`,
    bug: `FALLA ${archivo}: ${real.falla?.id ?? ''} ${real.falla?.mensaje ?? ''}`,
    'mutante-vivo': `AVISO ${archivo}: el código real pasa, pero el mutante también (el modelo no detecta lo que dice)`,
    'no-corrio': `ERROR ${archivo}: no se pudo correr (${(real.error ?? real.veredicto).trim().split('\n').at(-1)})`,
  }[estado];
  console.log(linea);
}

const bugs = resultados.filter(r => r.estado === 'bug');
const problemas = resultados.filter(r => r.estado === 'mutante-vivo' || r.estado === 'no-corrio');
const codigo = bugs.length ? 1 : problemas.length ? 2 : 0;
const resumen = {
  fecha: hoy, seed, runs: Number(runs), modelos: resultados.length,
  veredicto: codigo === 0 ? 'ok' : codigo === 1 ? 'bug' : 'problema', resultados,
};

if (!rapido) {
  const dir = path.join(RAIZ, 'herramientas', 'vigilancia-logs', 'tear', hoy);
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'informe.json'), `${JSON.stringify(resumen, null, 2)}\n`);
    console.log(`Informe: herramientas/vigilancia-logs/tear/${hoy}/informe.json`);
  } catch (error) {
    // No cambia el veredicto: el aviso sale igual.
    console.error(`No se pudo escribir el informe: ${error.code ?? error.name}.`);
  }
}

// Sólo las dos variables de Telegram, nunca el resto de .env.local.
function credencial(nombre) {
  if (process.env[nombre]) return process.env[nombre];
  try {
    const linea = readFileSync(path.join(RAIZ, '.env.local'), 'utf8').split('\n')
      .map(l => l.trim().replace(/^export\s+/, ''))
      .find(l => l.startsWith(`${nombre}=`));
    return linea?.slice(nombre.length + 1).trim().replace(/^["']|["']$/g, '') || undefined;
  } catch {
    return undefined;
  }
}

if (codigo !== 0 && !sinAviso) {
  const token = credencial('TELEGRAM_BOT_TOKEN');
  const chat = credencial('TELEGRAM_CHAT_ID');
  const texto = [
    codigo === 1 ? 'FALLA: modelos de Tear' : 'AVISO: modelos de Tear',
    `${hoy} · seed ${seed} · ${runs} trials por modelo`,
    '',
    ...[...bugs, ...problemas].map(r => `${r.modelo}: ${r.estado}${r.real.falla?.id ? ` (${r.real.falla.id})` : ''}`),
    '',
    `Informe: herramientas/vigilancia-logs/tear/${hoy}/informe.json`,
    'Para revisarlo: abrir el proyecto en OpenCode y pedir el agente "cazador-tear".',
  ].join('\n');
  if (!token || !chat) console.log('Sin TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID: el aviso queda en el informe.');
  else {
    try {
      const respuesta = await mandarAlTema({ token, chat, texto, tema: 'sistema' });
      console.log(respuesta.ok ? 'Aviso enviado a Telegram (tema sistema).' : `Telegram respondió ${respuesta.status}.`);
    } catch (error) {
      console.log(`No se pudo avisar por Telegram: ${error.name}.`);
    }
  }
}

process.exit(codigo);