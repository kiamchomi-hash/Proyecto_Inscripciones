#!/usr/bin/env node
/* Videos pendientes: arma una página con los videos que están en
 * contenidos/<casa>/en-curso/ (lo que todavía no se aprobó), del más nuevo al
 * más viejo, y la abre en el navegador. Cada video se reproduce ahí mismo.
 * Abajo van los audios (voces, locuciones, pistas), agrupados por carpeta; si
 * la carpeta tiene un VOCES.md, cada muestra lleva su nombre y descripción.
 * Cada audio se puede marcar como favorito (★) y vincular a un video; los
 * favoritos quedan arriba y se copian con un botón para pasarlos al chat. Se
 * guardan en el localStorage del navegador: la página sigue siendo estática.
 *
 *   node herramientas/videos-pendientes.mjs
 *
 * No escribe nada en el repo: la página va a la carpeta temporal del sistema.
 *
 * La app de escritorio (herramientas/pendientes-app) lo corre con
 * `--app <salida.html>`: no abre el navegador y los favoritos se guardan en
 * contenidos/favoritos.json en lugar del localStorage. */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { homedir, tmpdir } from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

const RAIZ = join(import.meta.dirname, "..");
const iApp = process.argv.indexOf("--app");
const SALIDA_APP = iApp > -1 ? process.argv[iApp + 1] : undefined;
const CONTENIDOS = join(RAIZ, "contenidos");
const CASAS = ["teclab", "siglo21", "cau", "identidad"];

const videos = [];
const audios = [];
const recorrer = (dir) => {
  let entradas = [];
  try { entradas = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entradas) {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) recorrer(ruta);
    else if (/\.(mp4|webm|mov)$/i.test(e.name)) videos.push({ ruta, fecha: statSync(ruta).mtimeMs });
    else if (/\.(mp3|wav|m4a|ogg)$/i.test(e.name)) audios.push({ ruta, fecha: statSync(ruta).mtimeMs });
  }
};
for (const casa of CASAS) recorrer(join(CONTENIDOS, casa, "en-curso"));
videos.sort((a, b) => b.fecha - a.fecha);

const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fecha = (ms) => new Date(ms).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });

// Portadas: un JPG chico por video, sacado con ffmpeg y guardado en
// ~/.cache/videos-pendientes/portadas (la clave es ruta + fecha + tamaño, así
// que un render nuevo saca portada nueva). Los videos van con preload="none":
// la página no lee ni un byte de un video hasta que se le da play.
const PORTADAS = join(homedir(), ".cache", "videos-pendientes", "portadas");
mkdirSync(PORTADAS, { recursive: true });
const portada = (ruta) => {
  const { mtimeMs, size } = statSync(ruta);
  const jpg = join(PORTADAS, createHash("sha1").update(`${ruta}|${mtimeMs}|${size}`).digest("hex") + ".jpg");
  if (!existsSync(jpg)) {
    // Un segundo adentro para saltear el cuadro negro del arranque; si el video es más corto, el primero.
    for (const ss of ["1", "0"]) {
      spawnSync("ffmpeg", ["-v", "error", "-y", "-ss", ss, "-i", ruta, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "5", jpg], { stdio: "ignore" });
      if (existsSync(jpg) && statSync(jpg).size > 0) break;
    }
  }
  return existsSync(jpg) ? ` poster="${pathToFileURL(jpg).href}"` : "";
};
const video = (ruta) => `<video src="${pathToFileURL(ruta).href}" controls preload="none"${portada(ruta)}></video>`;
const tarjetas = videos.map((v) => {
  const rel = relative(CONTENIDOS, v.ruta);
  const [casa, , pieza, ...resto] = rel.split("/");
  return `<article>
  ${video(v.ruta)}
  <h2>${esc(resto.join("/") || pieza)}</h2>
  <p>${esc(casa)} · ${esc(pieza)} · ${fecha(v.fecha)}</p>
</article>`;
}).join("\n");

// Catálogo de éxito: sólo las piezas aprobadas guardadas en estas carpetas.
const catalogoRaiz = join(CONTENIDOS, "teclab", "aprobados", "catalogo-exito");
const categorias = [
  { carpeta: "general", titulo: "General" },
  { carpeta: "desarrollo-de-videojuegos", titulo: "Desarrollo de Videojuegos" },
];
const catalogo = categorias.map(({ carpeta, titulo }) => {
  const dir = join(catalogoRaiz, carpeta);
  let archivos = [];
  try { archivos = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && /\.(mp4|webm|mov)$/i.test(e.name)); } catch { /* Todavía no hay videos. */ }
  return { titulo, archivos: archivos.map((e) => join(dir, e.name)) };
}).filter((g) => g.archivos.length);
const catalogoHtml = catalogo.map((g) => `<section><h2>${esc(g.titulo)}</h2><div class="catalogo-videos">${g.archivos.map((ruta) => `<article>${video(ruta)}<p>${esc(basename(ruta))}</p></article>`).join("")}</div></section>`).join("");

const piezas = [...new Set(videos.map((v) => relative(CONTENIDOS, v.ruta).split("/")[2]))];
const opciones = piezas.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");

/* Fichas de VOCES.md: «| 03 | ★ Nombre | M | descripción | id |». */
const fichas = (dir) => {
  const md = join(dir, "VOCES.md");
  if (!existsSync(md)) return {};
  const mapa = {};
  for (const l of readFileSync(md, "utf8").split("\n")) {
    const c = l.split("|").map((x) => x.trim());
    if (/^\d+$/.test(c[1] ?? "")) mapa[c[1]] = { nombre: c[2], desc: c[4] };
  }
  return mapa;
};
const carpetas = new Map();
for (const a of audios) {
  const dir = dirname(a.ruta);
  if (!carpetas.has(dir)) carpetas.set(dir, []);
  carpetas.get(dir).push(a);
}
const grupos = [...carpetas.entries()]
  .map(([dir, lista]) => ({ dir, lista, fecha: Math.max(...lista.map((a) => a.fecha)) }))
  .sort((a, b) => b.fecha - a.fecha);
/* Una fila de audio. `conCarpeta` agrega de qué carpeta viene (para la
 * sección de últimos, que mezcla carpetas). */
const filaAudio = (a, ficha, conCarpeta = false) => {
  const rel = relative(CONTENIDOS, a.ruta);
  const nombre = (ficha?.nombre ?? basename(a.ruta)).replace(/^★ /, "");
  const pre = ficha?.nombre.startsWith("★") ? ' <em class="pre">preselección</em>' : "";
  const detalle = conCarpeta ? `${relative(CONTENIDOS, dirname(a.ruta))} · ${fecha(a.fecha)}` : ficha?.desc;
  return `<li data-ruta="${esc(rel)}" data-nombre="${esc(nombre)}" data-pieza="${esc(rel.split("/")[2] ?? "")}"><button class="fav" title="Favorito">☆</button><div><strong>${esc(nombre)}${pre}</strong>${detalle ? `<span>${esc(detalle)}</span>` : ""}</div><select hidden title="Video al que va">${opciones}</select><audio src="${pathToFileURL(a.ruta).href}" controls preload="none"></audio></li>`;
};

/* Últimos audios: los de las últimas 24 h (hasta 16), del más nuevo al más
 * viejo, en su propia sección arriba de todo. */
const ultimos = [...audios]
  .filter((a) => Date.now() - a.fecha < 24 * 3600 * 1000)
  .sort((a, b) => b.fecha - a.fecha)
  .slice(0, 16);
const bloqueUltimos = ultimos.length
  ? `<h1 style="margin-top:36px">Últimos audios</h1><details open class="ultimos"><summary>Generados en las últimas 24 horas (${ultimos.length})</summary><ul>${ultimos
      .map((a) => {
        const n = basename(a.ruta).match(/^(\d+)-/)?.[1];
        return filaAudio(a, n ? fichas(dirname(a.ruta))[n] : undefined, true);
      })
      .join("\n")}</ul></details>`
  : "";

const bloqueAudios = grupos.map((g, i) => {
  const info = fichas(g.dir);
  const filas = g.lista
    .map((a) => {
      const n = basename(a.ruta).match(/^(\d+)-/)?.[1];
      const ficha = n ? info[n] : undefined;
      return { a, ficha, estrella: ficha?.nombre.startsWith("★") };
    })
    .sort((x, y) => Number(Boolean(y.estrella)) - Number(Boolean(x.estrella)) || basename(x.a.ruta).localeCompare(basename(y.a.ruta)))
    .map(({ a, ficha }) => filaAudio(a, ficha))
    .join("\n");
  return `<details${i === 0 ? " open" : ""}><summary>${esc(relative(CONTENIDOS, g.dir))} (${g.lista.length})</summary><ul>${filas}</ul></details>`;
}).join("\n");


/* Favoritos: { ruta: { nombre, video } } en localStorage. */
const script = `
const CLAVE = "videos-pendientes:favoritos";
const EN_APP = Boolean(window.ipc);
// la app escucha los cambios de título (el IPC de wry no anda con file://)
let envios = 0;
const aApp = (m) => { document.title = "app:" + m + " #" + envios++; };
window.aApp = aApp;
let enMemoria = window.FAVS_INICIALES || {};
const leer = () => (EN_APP ? structuredClone(enMemoria) : JSON.parse(localStorage.getItem(CLAVE) || "{}"));
const guardar = (f) => {
  if (EN_APP) { enMemoria = f; aApp("favs:" + JSON.stringify(f)); }
  else localStorage.setItem(CLAVE, JSON.stringify(f));
  pintar();
};
window.hayNovedades = () => { document.getElementById("novedades").hidden = false; };
function pintar() {
  const favs = leer();
  document.querySelectorAll("li[data-ruta]").forEach((li) => {
    const f = favs[li.dataset.ruta];
    li.classList.toggle("es-fav", Boolean(f));
    li.querySelector(".fav").textContent = f ? "★" : "☆";
    const sel = li.querySelector("select");
    sel.hidden = !f;
    if (f) sel.value = f.video;
  });
  const panel = document.getElementById("favoritos");
  const porVideo = {};
  for (const [ruta, f] of Object.entries(favs)) (porVideo[f.video] ??= []).push({ ruta, ...f });
  const claves = Object.keys(porVideo);
  panel.hidden = !claves.length;
  document.getElementById("lista-favs").innerHTML = claves.map((v) =>
    "<h3>" + v + "</h3><ul>" + porVideo[v].map((f) => "<li>★ " + f.nombre + " <span>" + f.ruta + "</span></li>").join("") + "</ul>").join("");
}
document.addEventListener("click", (e) => {
  const b = e.target.closest(".fav");
  if (!b) return;
  const li = b.closest("li");
  const favs = leer();
  if (favs[li.dataset.ruta]) delete favs[li.dataset.ruta];
  else favs[li.dataset.ruta] = { nombre: li.dataset.nombre, video: li.querySelector("select").value || li.dataset.pieza };
  guardar(favs);
});
document.addEventListener("change", (e) => {
  if (e.target.tagName !== "SELECT") return;
  const li = e.target.closest("li");
  const favs = leer();
  if (favs[li.dataset.ruta]) { favs[li.dataset.ruta].video = e.target.value; guardar(favs); }
});
document.getElementById("copiar").addEventListener("click", async () => {
  const favs = leer();
  const porVideo = {};
  for (const f of Object.values(favs)) (porVideo[f.video] ??= []).push(f.nombre);
  const texto = Object.entries(porVideo).map(([v, n]) => "Favoritos para " + v + ": " + n.join(", ")).join("\\n");
  await navigator.clipboard.writeText(texto);
  document.getElementById("copiar").textContent = "Copiado";
});
document.querySelectorAll("li[data-ruta] select").forEach((s) => {
  const p = s.closest("li").dataset.pieza;
  if ([...s.options].some((o) => o.value === p)) s.value = p;
});
pintar();
`;

const FAVORITOS = join(CONTENIDOS, "favoritos.json");
const favsIniciales = SALIDA_APP && existsSync(FAVORITOS) ? readFileSync(FAVORITOS, "utf8") : "{}";

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Videos pendientes</title>
<style>
  body { margin: 0; padding: 24px; background: #0f1418; color: #e8eef0; font: 15px system-ui, sans-serif; }
  h1 { margin: 0 0 20px; font-size: 22px; }
  main { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 20px; }
  .catalogo-videos { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 300px)); gap: 20px; }\n  article { background: #1a2227; border-radius: 12px; padding: 12px; }
  video { width: 100%; aspect-ratio: 9 / 16; background: #000; border-radius: 8px; }
  h2 { font-size: 14px; margin: 10px 0 4px; word-break: break-all; }
  p { margin: 0; color: #8fa3a9; font-size: 13px; }
  details { background: #1a2227; border-radius: 12px; padding: 12px 16px; margin-bottom: 12px; }
  summary { cursor: pointer; font-weight: 600; }
  ul { list-style: none; padding: 0; margin: 12px 0 0; }
  li { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 8px 0; border-top: 1px solid #26323a; }
  li div { display: flex; flex-direction: column; gap: 2px; }
  li span { color: #8fa3a9; font-size: 13px; }
  audio { flex-shrink: 0; width: 320px; }
  li div { flex: 1; }
  .fav { background: none; border: 0; color: #e69b05; font-size: 24px; cursor: pointer; padding: 0 4px; }
  li.es-fav { background: #22302a; }
  .ultimos { border: 1px solid #00c7b1; }
  .pre { font-style: normal; font-weight: 500; font-size: 12px; color: #00c7b1; border: 1px solid #00c7b1; border-radius: 999px; padding: 1px 8px; margin-left: 6px; }
  select { background: #0f1418; color: #e8eef0; border: 1px solid #3a4a52; border-radius: 6px; padding: 4px; }
  #novedades { position: sticky; top: 0; z-index: 9; background: #00c7b1; color: #013729; font-weight: 700; padding: 10px 16px; border-radius: 10px; margin-bottom: 16px; }
  #novedades button { margin-left: 10px; background: #013729; color: #fff; border: 0; border-radius: 6px; padding: 4px 12px; cursor: pointer; }
  #favoritos { background: #1d2a24; border: 1px solid #e69b05; border-radius: 12px; padding: 12px 16px; margin-bottom: 20px; }
  #favoritos h3 { font-size: 14px; margin: 10px 0 4px; }
  #favoritos li { border: 0; padding: 2px 0; justify-content: flex-start; }
  #copiar { background: #e69b05; color: #0f1418; border: 0; border-radius: 8px; padding: 6px 14px; font-weight: 700; cursor: pointer; }
</style></head>
<body>
<div id="novedades" hidden>Hay archivos nuevos <button onclick="window.aApp('recargar')">Recargar</button></div>
<h1>Videos pendientes (${videos.length})</h1><main>
${tarjetas || "<p>No hay videos en en-curso.</p>"}
</main>
${catalogoHtml ? `<h1 style="margin-top:36px">Catálogo de éxito</h1>${catalogoHtml}` : ""}
${bloqueUltimos}
${grupos.length ? `<h1 style="margin-top:36px">Audios por carpeta</h1><section id="favoritos" hidden><strong>Favoritos</strong> <button id="copiar">Copiar para el chat</button><div id="lista-favs"></div></section>${bloqueAudios}` : ""}
<script>window.FAVS_INICIALES = ${favsIniciales.replace(/</g, "\\u003c")};${script}</script>
</body></html>`;

const salida = SALIDA_APP ?? join(tmpdir(), "videos-pendientes.html");
writeFileSync(salida, html);
if (!SALIDA_APP) spawn("xdg-open", [salida], { detached: true, stdio: "ignore" }).unref();
console.log(`${videos.length} videos y ${audios.length} audios -> ${salida}`);
