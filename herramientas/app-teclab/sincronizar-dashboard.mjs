#!/usr/bin/env node
/* Baja el Dashboard Comercial de Agentes de Teclab (HTML público, los datos viajan adentro del
 * script) y actualiza carreras/teclab/dashboard-comercial.json con los bloques que ya guardaba.
 * Lo llama el botón «Sincronizar» de la app de escritorio (herramientas/app-teclab).
 *
 *   node herramientas/app-teclab/sincronizar-dashboard.mjs
 *
 * Los datos se extraen evaluando cada `const NOMBRE = <literal>` en un contexto vacío: no se
 * ejecuta el resto del script del dashboard (que toca el DOM y tiene login propio). */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import vm from "node:vm";

const RAIZ = join(dirname(new URL(import.meta.url).pathname), "../..");
const SALIDA = join(RAIZ, "carreras/teclab/dashboard-comercial.json");
const RESUMEN_RSP = join(RAIZ, "carreras/teclab/rsp-2027.json");
const GUIA_RSP = join(RAIZ, "carreras/teclab/rsp-2027-guia.html");
const URL_FUENTE = "https://informacion.teclab.edu.ar/hubfs/ADMISION/CALIDAD%20Y%20%20TRAINING/Dashboard_Comercial_Teclab%20(Agentes).html";
const CLAVES = ["DATA", "BENCHX", "GUIAS", "DOCS", "CONV", "AMIGOREF", "MATERIAS", "OBJX", "PROP_DIFS", "CAL2026_GRUPOS"];
const CLAVES_RSP = ["RSP_STUDY_PLANS_1A_2027", "RSP_CAREER_PATHS", "RSP_2027_HTML_B64"];

const leerLiteral = (texto, nombre) => {
  const marca = texto.search(new RegExp(`(?:const|let|var)\\s+${nombre}\\s*=`));
  if (marca < 0) return null;
  const igual = texto.indexOf("=", marca) + 1;
  let desde = igual;
  while (desde < texto.length && /\s/.test(texto[desde])) desde++;
  const abreChar = texto[desde];
  if (abreChar === '"' || abreChar === "'" || abreChar === "`") {
    let escape = false;
    for (let i = desde + 1; i < texto.length; i++) {
      const c = texto[i];
      if (escape) { escape = false; continue; }
      if (c === "\\") { escape = true; continue; }
      if (c === abreChar) return texto.slice(desde, i + 1);
    }
    return null;
  }
  if (abreChar !== "{" && abreChar !== "[") return null;
  const cierraChar = abreChar === "{" ? "}" : "]";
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

const escribirSiCambia = async (ruta, contenido) => {
  try { if (await readFile(ruta, "utf8") === contenido) return false; } catch { /* no existe todavía */ }
  await writeFile(ruta, contenido);
  return true;
};

const fechaGuia = texto => {
  const m = String(texto || "").match(/Actualización\s+(\d{1,2})[-/](\d{1,2})[-/](\d{4})/i);
  return m ? `${m[1].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[3]}` : "";
};

const actualizarResumenRsp = async ({ actualizacion, huella, planes }) => {
  let resumen;
  try { resumen = JSON.parse(await readFile(RESUMEN_RSP, "utf8")); } catch { return false; }
  if (!resumen || typeof resumen !== "object") return false;
  resumen.meta = {
    ...(resumen.meta ?? {}),
    guiaActualizacion: actualizacion || resumen.meta?.guiaActualizacion || "",
    huella,
    sincronizado: new Date().toISOString(),
  };
  if (!resumen.carreras || typeof resumen.carreras !== "object") resumen.carreras = {};
  for (const [id, plan] of Object.entries(planes ?? {})) {
    const previa = resumen.carreras[id] ?? { materias: [] };
    resumen.carreras[id] = {
      ...previa,
      nombre: plan.career ?? previa.nombre ?? "",
      proceso: plan.mode ?? previa.proceso ?? "",
      plan2027: plan.url ?? previa.plan2027 ?? "",
    };
  }
  await writeFile(RESUMEN_RSP, JSON.stringify(resumen, null, 2) + "\n");
  return true;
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

// RSP y Exámenes Libres 2027: la guía viaja embebida en base64 y los planes y
// caminos son objetos del script. Se guarda la guía decodificada y la huella
// para que la automation semanal detecte cambios sin comparar todo el panel.
const literalesRsp = Object.fromEntries(CLAVES_RSP.map(nombre => [nombre, leerLiteral(html, nombre)]));
const faltanRsp = CLAVES_RSP.filter(nombre => !literalesRsp[nombre]);
const b64Guia = literalesRsp.RSP_2027_HTML_B64;
const guiaRsp = b64Guia && b64Guia[0] === "'" ? Buffer.from(b64Guia.slice(1, -1), "base64").toString("utf8") : null;
const planesRsp = literalesRsp.RSP_STUDY_PLANS_1A_2027 && intentar(literalesRsp.RSP_STUDY_PLANS_1A_2027);
const caminosRsp = literalesRsp.RSP_CAREER_PATHS && intentar(literalesRsp.RSP_CAREER_PATHS);
if (!guiaRsp) faltanRsp.push("guía RSP decodificada");
if (!planesRsp || typeof planesRsp !== "object") faltanRsp.push("planes RSP");
if (!caminosRsp || typeof caminosRsp !== "object") faltanRsp.push("caminos RSP");

let cambioRsp = false;
if (!faltanRsp.length) {
  const huella = createHash("sha256")
    .update(literalesRsp.RSP_2027_HTML_B64)
    .update(literalesRsp.RSP_STUDY_PLANS_1A_2027)
    .update(literalesRsp.RSP_CAREER_PATHS)
    .digest("hex");
  const actualizacion = fechaGuia(guiaRsp);
  const carrerasRsp = Object.fromEntries(Object.entries(caminosRsp).map(([id, item]) => [
    id, { nombre: item.name, proceso: item.process, pagina: item.page },
  ]));
  cambioRsp = previo.RSP?.huella !== huella;
  nuevo.RSP = {
    actualizacion,
    huella,
    planes: planesRsp,
    carreras: carrerasRsp,
    guia: "carreras/teclab/rsp-2027-guia.html",
    completo: true,
  };
  await mkdir(join(RAIZ, "carreras/teclab"), { recursive: true });
  await escribirSiCambia(GUIA_RSP, guiaRsp);
  await actualizarResumenRsp({ actualizacion, huella, planes: planesRsp });
  if (cambioRsp) cambiados.push("RSP");
} else {
  nuevo.RSP = {
    ...(previo.RSP ?? {}),
    completo: false,
    error: `Faltan bloques RSP: ${faltanRsp.join(", ")}`,
  };
}

nuevo._bajado = new Date().toISOString();
await writeFile(SALIDA, JSON.stringify(nuevo, null, 1) + "\n");

const carreras = Array.isArray(nuevo.GUIAS) ? nuevo.GUIAS.length : 0;
console.log(`Dashboard sincronizado: ${carreras} carreras en GUIAS, ${Array.isArray(nuevo.CONV) ? nuevo.CONV.length : 0} en CONV.`);
if (!faltanRsp.length) {
  const planes = Object.keys(nuevo.RSP.planes).length;
  console.log(`RSP 2027: actualización ${nuevo.RSP.actualizacion || "sin fecha"}, ${planes} planes, huella ${nuevo.RSP.huella.slice(0, 12)}${cambioRsp ? " (cambió)" : " (sin cambios)"}.`);
} else {
  console.log(`RSP 2027: no se pudo actualizar; se conserva la copia anterior. Faltan: ${faltanRsp.join(", ")}.`);
}
console.log(cambiados.length ? `Bloques actualizados: ${cambiados.join(", ")}.` : "Sin cambios respecto de la copia anterior.");
if (fallidos.length) console.log(`No se pudieron leer: ${fallidos.join(", ")}.`);