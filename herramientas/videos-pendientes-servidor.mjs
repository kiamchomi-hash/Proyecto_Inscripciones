#!/usr/bin/env node
/* Videos pendientes en el celular (1/12/2026).
 *
 * Sirve por HTTP la misma página de herramientas/videos-pendientes.mjs para
 * abrirla desde el navegador del teléfono (Wi-Fi de casa o Tailscale) y
 * agregarla a la pantalla de inicio. La compu tiene que estar prendida.
 *
 *   node herramientas/videos-pendientes-servidor.mjs            # puerto 8787
 *   PUERTO=9000 node herramientas/videos-pendientes-servidor.mjs
 *
 * Seguridad:
 * - Pide una clave. La primera vez se abre con ?k=<clave>; el servidor deja
 *   una cookie y desde ahí no hace falta. La clave vive fuera del repo, en
 *   ~/.config/videos-pendientes/clave (se crea sola).
 * - Sólo entrega audio y video de contenidos/<casa>/en-curso y
 *   contenidos/<casa>/aprobados; nada más del repo ni de contenidos/.
 * - En el Wi-Fi viaja sin cifrar (HTTP); por Tailscale va cifrado.
 *
 * Los favoritos se guardan en contenidos/favoritos.json, el mismo archivo de
 * la app de escritorio. Nada de esto entra al bundle del sitio. */
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { homedir, networkInterfaces, tmpdir } from "node:os";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// fileURLToPath en vez de import.meta.dirname: el node del sistema (18) no lo tiene
const RAIZ = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const CONTENIDOS = join(RAIZ, "contenidos");
const PUERTO = Number(process.env.PUERTO ?? 8787);
const CASAS = ["teclab", "siglo21", "cau", "identidad"];
const TIPOS = {
  ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".ogg": "audio/ogg",
};

/* ---------- clave ---------- */
const dirClave = join(homedir(), ".config", "videos-pendientes");
const archivoClave = join(dirClave, "clave");
if (!existsSync(archivoClave)) {
  mkdirSync(dirClave, { recursive: true, mode: 0o700 });
  writeFileSync(archivoClave, randomBytes(18).toString("base64url"), { mode: 0o600 });
}
const CLAVE = readFileSync(archivoClave, "utf8").trim();
const iguales = (a, b) => {
  const x = Buffer.from(String(a ?? "")), y = Buffer.from(String(b ?? ""));
  return x.length === y.length && timingSafeEqual(x, y);
};
/* Revisión del 1/12/2026: la cookie ya no es la clave. Cada entrada con
 * ?k=… crea una sesión aleatoria de 90 días; en disco se guarda sólo su hash,
 * así que borrar sesiones.json cierra todas. */
const archivoSesiones = join(dirClave, "sesiones.json");
const DIAS = 90;
let sesiones = {};
try { sesiones = JSON.parse(readFileSync(archivoSesiones, "utf8")); } catch {}
const hash = (t) => createHash("sha256").update(t).digest("hex");
const guardarSesiones = () => {
  const ahora = Date.now();
  for (const [h, vence] of Object.entries(sesiones)) if (vence < ahora) delete sesiones[h];
  writeFileSync(archivoSesiones, JSON.stringify(sesiones), { mode: 0o600 });
};
const nuevaSesion = () => {
  const t = randomBytes(24).toString("base64url");
  sesiones[hash(t)] = Date.now() + DIAS * 864e5;
  guardarSesiones();
  return t;
};
const sesionValida = (req) => {
  const t = /(?:^|;\s*)vp=([A-Za-z0-9_-]+)/.exec(req.headers.cookie ?? "")?.[1];
  if (!t) return false;
  const vence = sesiones[hash(t)];
  return typeof vence === "number" && vence > Date.now();
};

/* ---------- página ---------- */
const PREFIJO = pathToFileURL(CONTENIDOS).href + "/";
// portadas de los videos (6/12/2026): JPG que arma videos-pendientes.mjs en ~/.cache; los videos no se bajan hasta el play
const PORTADAS = join(homedir(), ".cache", "videos-pendientes", "portadas");
const PREFIJO_PORTADAS = pathToFileURL(PORTADAS).href + "/";
const TMP = mkdtempSync(join(tmpdir(), "videos-pendientes-")); // privado (0700), uno por arranque
const generar = () => {
  const salida = join(TMP, "pagina.html");
  // modo --app: no abre el navegador y trae los favoritos de favoritos.json
  execFileSync(process.execPath, [join(RAIZ, "herramientas", "videos-pendientes.mjs"), "--app", salida], { stdio: "ignore" });
  let html = readFileSync(salida, "utf8").replaceAll(PREFIJO, "/m/").replaceAll(PREFIJO_PORTADAS, "/p/");
  // La página le habla a la app de escritorio cambiando el título
  // («app:favs:{…}», «app:recargar»). Acá esos mensajes van al servidor.
  const puente = '<script>\n'
    + 'new MutationObserver(() => {\n'
    + '  const t = document.title;\n'
    + '  if (!t.startsWith("app:")) return;\n'
    + '  const cuerpo = t.slice(4).replace(/ #\\d+$/, "");\n'
    + '  document.title = "Videos pendientes";\n'
    + '  if (cuerpo === "recargar") location.reload();\n'
    + '  else if (cuerpo.startsWith("favs:")) fetch("/api/favs", { method: "POST", headers: { "content-type": "application/json" }, body: cuerpo.slice(5) });\n'
    + '}).observe(document.querySelector("title") || document.head.appendChild(document.createElement("title")), { childList: true, characterData: true, subtree: true });\n'
    + '</script>';
  // EN_APP de la página depende de window.ipc: con esto los favoritos van al
  // servidor (favoritos.json, compartido con la compu) y no al localStorage
  const cabeza = '<script>window.ipc = { postMessage() {} };</script><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="manifest" href="/manifest.json"><meta name="theme-color" content="#013729"><link rel="icon" href="/icono.svg">';
  return html.replace("<head>", "<head>" + cabeza).replace("</body>", puente + "</body>");
};

const MANIFIESTO = JSON.stringify({
  name: "Videos pendientes", short_name: "Pendientes", start_url: "/", display: "standalone",
  background_color: "#013729", theme_color: "#013729",
  icons: [{ src: "/icono.svg", sizes: "any", type: "image/svg+xml" }],
});
const ICONO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="22" fill="#013729"/><path d="M38 30v36l30-18z" fill="#00c7b1"/></svg>';

/* ---------- archivos ---------- */
/* Se valida la ruta REAL (resueltos los enlaces simbólicos) contra la
 * carpeta real autorizada: un enlace dentro de en-curso no lleva afuera. */
const CONTENIDOS_REAL = realpathSync(CONTENIDOS);
const archivoPermitido = (rel) => {
  let ruta;
  try { ruta = realpathSync(resolve(CONTENIDOS, rel)); } catch { return null; }
  if (!ruta.startsWith(CONTENIDOS_REAL + sep)) return null;
  const [casa, carpeta] = relative(CONTENIDOS_REAL, ruta).split(sep);
  if (!CASAS.includes(casa) || !["en-curso", "aprobados"].includes(carpeta)) return null;
  if (!TIPOS[extname(ruta).toLowerCase()]) return null;
  try { return statSync(ruta).isFile() ? ruta : null; } catch { return null; }
};

/* Con Range: sin esto el video no se puede adelantar en el teléfono. */
const enviarArchivo = (req, res, ruta) => {
  let size;
  try { ({ size } = statSync(ruta)); } catch { res.writeHead(404); return res.end(); }
  const flujo = (opciones) => {
    const s = createReadStream(ruta, opciones);
    s.on("error", () => res.destroy());
    res.on("close", () => s.destroy());
    return s;
  };
  const tipo = TIPOS[extname(ruta).toLowerCase()];
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? ""); // un solo rango; lo demás se ignora
  if (m && (m[1] || m[2])) {
    const ini = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const fin = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (!(ini >= 0 && ini <= fin)) { res.writeHead(416, { "content-range": "bytes */" + size }); return res.end(); }
    res.writeHead(206, { "content-type": tipo, "content-length": fin - ini + 1, "content-range": "bytes " + ini + "-" + fin + "/" + size, "accept-ranges": "bytes" });
    return flujo({ start: ini, end: fin }).pipe(res);
  }
  res.writeHead(200, { "content-type": tipo, "content-length": size, "accept-ranges": "bytes" });
  flujo().pipe(res);
};

/* ---------- servidor ---------- */
const servidor = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("referrer-policy", "no-referrer");

  if (iguales(url.searchParams.get("k"), CLAVE)) {
    res.writeHead(302, { "set-cookie": "vp=" + nuevaSesion() + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + DIAS * 86400, location: "/" });
    return res.end();
  }
  if (url.pathname === "/manifest.json") { res.writeHead(200, { "content-type": "application/manifest+json" }); return res.end(MANIFIESTO); }
  if (url.pathname === "/icono.svg") { res.writeHead(200, { "content-type": "image/svg+xml" }); return res.end(ICONO); }
  if (!sesionValida(req)) {
    res.writeHead(401, { "content-type": "text/plain; charset=utf-8" });
    return res.end("Falta la clave: abrí el enlace con ?k=… que muestra la compu.");
  }

  if (req.method === "GET" && url.pathname === "/") {
    try {
      const html = generar();
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      return res.end(html);
    } catch (e) {
      res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      return res.end("No se pudo armar la página.");
    }
  }
  /* El APK de «Pendientes» (herramientas/pendientes-android), para bajarlo
   * desde el navegador del celular con la sesión ya abierta. */
  if (req.method === "GET" && url.pathname === "/pendientes.apk") {
    const apk = join(RAIZ, "herramientas", "pendientes-android", "salida", "pendientes.apk");
    if (!existsSync(apk)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": "application/vnd.android.package-archive", "content-disposition": 'attachment; filename="pendientes.apk"', "content-length": statSync(apk).size });
    return createReadStream(apk).on("error", () => res.destroy()).pipe(res);
  }
  if (req.method === "GET" && url.pathname.startsWith("/m/")) {
    let rel;
    try { rel = decodeURIComponent(url.pathname.slice(3)); } catch { res.writeHead(400); return res.end(); }
    const ruta = archivoPermitido(rel);
    if (!ruta) { res.writeHead(404); return res.end(); }
    return enviarArchivo(req, res, ruta);
  }
  if (req.method === "GET" && /^\/p\/[0-9a-f]{40}\.jpg$/.test(url.pathname)) {
    const ruta = join(PORTADAS, url.pathname.slice(3));
    if (!existsSync(ruta)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": "image/jpeg", "content-length": statSync(ruta).size, "cache-control": "private, max-age=86400" });
    return createReadStream(ruta).on("error", () => res.destroy()).pipe(res);
  }
  if (req.method === "POST" && url.pathname === "/api/favs") {
    const origen = req.headers.origin;
    if ((origen && origen !== "http://" + req.headers.host) || !/^application\/json\b/.test(req.headers["content-type"] ?? "")) {
      res.writeHead(403); return res.end();
    }
    let cuerpo = "";
    req.on("data", (c) => { cuerpo += c; if (cuerpo.length > 1e6) req.destroy(); });
    req.on("end", () => {
      try {
        const favs = JSON.parse(cuerpo);
        // { ruta: { nombre?: string, video?: string } }, como lo arma la página
        if (typeof favs !== "object" || favs === null || Array.isArray(favs)) throw new Error("formato");
        for (const [k, v] of Object.entries(favs)) {
          if (typeof k !== "string" || typeof v !== "object" || v === null || Array.isArray(v)) throw new Error("formato");
          for (const x of Object.values(v)) if (typeof x !== "string") throw new Error("formato");
        }
        const destino = join(CONTENIDOS, "favoritos.json");
        writeFileSync(destino + ".tmp", JSON.stringify(favs));
        renameSync(destino + ".tmp", destino);
        res.writeHead(204); res.end();
      } catch { res.writeHead(400); res.end(); }
    });
    return;
  }
  res.writeHead(404); res.end();
});

/* La clave no se imprime en el journal: el enlace se pide aparte con
 *   node herramientas/videos-pendientes-servidor.mjs --enlace */
const ips = () => Object.values(networkInterfaces()).flat().filter((i) => i && i.family === "IPv4" && !i.internal).map((i) => i.address);
if (process.argv.includes("--enlace")) {
  console.log("Abrí uno de estos en el celular (una sola vez):");
  for (const ip of ips()) console.log("  http://" + ip + ":" + PUERTO + "/?k=" + CLAVE + (ip.startsWith("100.") ? "   (Tailscale, cifrado)" : "   (Wi-Fi, sin cifrar)"));
  process.exit(0);
}
servidor.listen(PUERTO, "0.0.0.0", () => console.log("Videos pendientes en el puerto " + PUERTO + " (" + ips().join(", ") + ")"));
