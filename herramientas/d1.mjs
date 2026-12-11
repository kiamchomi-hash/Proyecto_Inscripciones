#!/usr/bin/env node
// Consulta y escribe en la base de producción de Cloudflare (D1), con la misma
// red de seguridad que `herramientas/db.mjs`:
//
//   npm run db:d1 "select count(*) from carreras"
//   npm run db:d1 -- --escribir "update carreras set activa = 0 where id = 12"
//   npm run db:d1 -- --archivo ruta.sql --escribir
//
// Dos frenos, no uno: un UPDATE o DELETE sin WHERE se rechaza siempre (salvo
// `--sin-red`), y cualquier sentencia que no
// sea de lectura exige `--escribir` explícito. No hay transacciones visibles acá:
// D1 aplica cada `execute` como un lote.
import { existsSync, readFileSync } from 'node:fs';

import { ejecutarD1, RUTA_WRANGLER } from './d1-wrangler.mjs';

const BASE = process.env.D1_PRODUCCION || 'cau-produccion';

const args = process.argv.slice(2);
let archivo = null;
let sinRed = false;
let escribir = false;
const sueltos = [];

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--sin-red') sinRed = true;
  else if (a === '--escribir') escribir = true;
  else if (a.startsWith('--archivo=')) archivo = a.slice('--archivo='.length);
  else if (a === '--archivo') archivo = args[++i];
  else sueltos.push(a);
}

const sql = archivo ? readFileSync(archivo, 'utf8') : sueltos.join(' ').trim();

if (!sql) {
  console.error('Falta la consulta. Ej: npm run db:d1 "select count(*) from carreras"');
  process.exit(2);
}

const sinComentarios = sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');

/** Un UPDATE o DELETE sin WHERE toca la tabla entera y no hay undo. */
function sentenciaSinWhere(sentencia) {
  const limpia = sentencia.trim();
  const esEscritura = /^(?:update|delete)\b/i.test(limpia)
    // Un WITH que termina en UPDATE/DELETE también escribe.
    || (/^with\b/i.test(limpia) && /\b(?:update|delete)\b/i.test(limpia));
  return esEscritura && !/\bwhere\b/i.test(limpia);
}

/**
 * Separa sentencias por `;` ignorando lo que va dentro de literales de texto:
 * un punto y coma o un `where` escrito en un valor no son sintaxis.
 */
function sentenciasSinLiterales(sql) {
  const partes = [];
  let actual = '';
  let comilla = null;
  for (let i = 0; i < sql.length; i++) {
    const caracter = sql[i];
    if (comilla) {
      if (caracter === comilla) {
        // En SQLite una comilla se escapa duplicándola: sigue siendo el mismo literal.
        if (sql[i + 1] === comilla) i++;
        else comilla = null;
      }
      continue;
    }
    if (caracter === "'" || caracter === '"' || caracter === '`') {
      comilla = caracter;
      continue;
    }
    if (caracter === ';') { partes.push(actual); actual = ''; continue; }
    actual += caracter;
  }
  partes.push(actual);
  return partes;
}

// Se evalúa sentencia por sentencia: un WHERE en otra sentencia del mismo
// archivo no puede habilitar una escritura que toca la tabla entera.
if (!sinRed && sentenciasSinLiterales(sinComentarios).some(sentenciaSinWhere)) {
  console.error('Frenado: hay un UPDATE o DELETE sin WHERE, que toca la tabla entera.');
  console.error('Si es a propósito, repetirlo con --sin-red.');
  process.exit(2);
}
// Lectura sin ceremonia; escritura, siempre declarada.
const soloLectura = /^\s*(?:select|pragma|explain|with)\b/i.test(sinComentarios)
  && !/\b(insert|update|delete|replace|create|drop|alter)\b/i.test(sinComentarios);
if (!soloLectura && !escribir) {
  console.error('Frenado: la sentencia escribe. Repetir con --escribir.');
  process.exit(2);
}

if (!existsSync(RUTA_WRANGLER)) {
  console.error('No está Wrangler en cloudflare/node_modules. Correr npm --prefix cloudflare install.');
  process.exit(2);
}

try {
  const bloques = ejecutarD1({ base: BASE, ...(archivo ? { archivo } : { sql }) });
  for (const bloque of bloques) {
    for (const fila of bloque.results ?? []) console.log(JSON.stringify(fila));
    if (bloque.meta) {
      console.error(JSON.stringify({ changes: bloque.meta.changes, rows_read: bloque.meta.rows_read, rows_written: bloque.meta.rows_written }));
    }
  }
} catch (error) {
  console.error(error.message);
  if (error.transitorio) {
    console.error('Se reintentó y siguió fallando la autenticación: probar `npx wrangler login` en cloudflare/.');
  }
  process.exit(1);
}
