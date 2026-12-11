#!/usr/bin/env node
/* Baja el Dashboard Comercial de Agentes de Teclab (HTML público, los datos viajan adentro del
 * script) y actualiza carreras/teclab/dashboard-comercial.json con los bloques que ya guardaba.
 * Lo llama el botón «Sincronizar» de la app de escritorio (herramientas/app-teclab).
 *
 *   node herramientas/app-teclab/sincronizar-dashboard.mjs
 *
 * Los datos se extraen evaluando cada `const NOMBRE = <literal>` en un contexto vacío: no se
 * ejecuta el resto del script del dashboard (que toca el DOM y tiene login propio). */
import { readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import vm from "node:vm";

const RAIZ = join(dirname(new URL(import.meta.url).pathname), "../..");
const SALIDA = join(RAIZ, "carreras/teclab/dashboard-comercial.json");
const URL_FUENTE = "https://informacion.teclab.edu.ar/hubfs/ADMISION/CALIDAD%20Y%20%20TRAINING/Dashboard_Comercial_Teclab%20(Agentes).html";
const CLAVES = ["DATA", "BENCHX", "GUIAS", "DOCS", "CONV", "AMIGOREF", "MATERIAS", "OBJX", "PROP_DIFS", "CAL2026_GRUPOS"];

const leerLiteral = (texto, nombre) => {
  const marca = texto.search(new RegExp(`(?:const|let|var)\\s+${nombre}\\s*=`));
  if (marca < 0) return null;
  const igual = texto.indexOf("=", marca) + 1;
  const abre = texto.slice(igual).search(/[[{]/);
  if (abre < 0) return null;
  const desde = igual + abre;
  const abreChar = texto[desde], cierraChar = abreChar === "{" ? "}" : "]";
  let nivel = 0, enCadena = null, escape = false;
  for (let i = desde; i < texto.length; i++) {
    const c = texto[i];
    if (enCadena) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === enCadena) enCadena = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { enCadena = c; continue; }
    if (c === abreChar) nivel++;
    else if (c === cierraChar) { nivel--; if (nivel === 0) return texto.slice(desde, i + 1); }
  }
  return null;
};

const intentar = (literal) => {
  try { return vm.runInNewContext(`(${literal})`, Object.create(null), { timeout: 5000 }); }
  catch { return null; }
};

const respuesta = await fetch(URL_FUENTE, { headers: { "User-Agent": "Mozilla/5.0 app-teclab" } });
if (!respuesta.ok) { console.error(`La fuente respondió ${respuesta.status}`); process.exit(1); }
const html = await respuesta.text();

const previo = JSON.parse(await readFile(SALIDA, "utf8").catch(() => "{}"));
const nuevo = { ...previo };
const cambiados = [], fallidos = [];
for (const clave of CLAVES) {
  const literal = leerLiteral(html, clave);
  const valor = literal && intentar(literal);
  if (valor === null || valor === undefined) { fallidos.push(clave); continue; }
  const antes = JSON.stringify(previo[clave]);
  const ahora = JSON.stringify(valor);
  if (antes !== ahora) cambiados.push(clave);
  nuevo[clave] = valor;
}
nuevo._bajado = new Date().toISOString();
await writeFile(SALIDA, JSON.stringify(nuevo, null, 1) + "\n");

const carreras = Array.isArray(nuevo.GUIAS) ? nuevo.GUIAS.length : 0;
console.log(`Dashboard sincronizado: ${carreras} carreras en GUIAS, ${Array.isArray(nuevo.CONV) ? nuevo.CONV.length : 0} en CONV.`);
console.log(cambiados.length ? `Bloques actualizados: ${cambiados.join(", ")}.` : "Sin cambios respecto de la copia anterior.");
if (fallidos.length) console.log(`No se pudieron leer: ${fallidos.join(", ")}.`);