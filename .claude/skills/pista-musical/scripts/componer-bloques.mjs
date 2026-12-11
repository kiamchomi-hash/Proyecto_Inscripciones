#!/usr/bin/env node
// Plantilla de tema por bloques: JSON -> MIDI -> FluidSynth -> WAV masterizado -> medición.
// Uso: node componer-bloques.mjs tema.json carpeta-de-salida
// Requiere node, fluidsynth, ffmpeg y FluidR3_GM (o SF2=/ruta/otra.sf2). Sin dependencias de npm.
// Es un punto de partida: cambiar progresión, motivo, tempo y patrones para cada video.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const [json, dir] = process.argv.slice(2);
if (!json || !dir) { console.error("Uso: node componer-bloques.mjs tema.json carpeta-de-salida"); process.exit(1); }
const T = JSON.parse(readFileSync(json, "utf8"));
const SF2 = process.env.SF2 ?? "/usr/share/sounds/sf2/FluidR3_GM.sf2";
if (!existsSync(SF2)) { console.error(`Falta el SoundFont: ${SF2}`); process.exit(1); }
T.bloques.forEach((b, i) => {
  const antes = i ? T.bloques[i - 1].fin : 0;
  if (Math.abs(b.inicio - antes) > 0.001 || b.fin <= b.inicio) throw new Error(`Bloque ${b.id}: hueco, solapamiento o duración inválida`);
  if (!T.acordes[b.acorde]) throw new Error(`Bloque ${b.id}: no existe el acorde ${b.acorde}`);
});

const TPS = 960; // 480 pulsos por negra a 120 bpm: los tiempos se escriben en segundos
const eventos = [];
const ev = (t, ...bytes) => eventos.push([Math.max(0, Math.round(t * TPS)), bytes]);
const nota = (canal, t, dur, n, vel) => { ev(t, 0x90 | canal, n, vel); ev(t + dur, 0x80 | canal, n, 0); };
// canal, programa General MIDI, volumen CC7, paneo CC10, reverberación CC91
for (const [c, programa, vol, pan, rev] of [
  [0, 28, 90, 43, 22], // guitarra apagada: pulso
  [1, 33, 105, 64, 5], // bajo: sostiene
  [2, 12, 94, 77, 34], // marimba: motivo
  [3, 89, 63, 66, 40], // colchón: presencia en los medios
  [9, 0, 94, 62, 14], // batería
]) {
  ev(0, 0xc0 | c, programa);
  for (const [cc, v] of [[7, vol], [10, pan], [91, rev], [93, 0]]) ev(0, 0xb0 | c, cc, v);
}

const PASO = 60 / T.bpm; // una negra
for (const b of T.bloques) {
  const acorde = T.acordes[b.acorde]; // [bajo, voz, voz, voz...]
  const voces = acorde.slice(1);
  const largo = b.fin - b.inicio;
  voces.forEach((n, i) => nota(3, b.inicio + i * 0.012, largo - i * 0.012 - 0.02, n, 55 - i * 2));
  for (let i = 0, t = b.inicio; t < b.fin - 0.05; i++, t = b.inicio + i * PASO) {
    const queda = b.fin - t;
    if (i % 2 === 0) nota(1, t, Math.min(PASO * 0.9, queda), acorde[0] - 12 + (i % 4 ? 7 : 0), i % 4 ? 68 : 84);
    if (b.rol === "cierre") continue;
    if (i % 2 === 0) nota(9, t, 0.09, 36, b.rol === "objetos" ? 60 : 80);
    if (b.rol === "objetos") continue; // bajo los 3D: sin ataques brillantes ni golpes por objeto
    if (b.rol === "base") {
      if (i % 2 === 1) nota(9, t, 0.09, 37, 66);
      nota(9, t + PASO / 2, 0.09, 42, 38);
      nota(0, t + PASO / 2, 0.13, voces[i % voces.length], 62);
    }
  }
  // motivo: [pulso dentro del bloque, grado del acorde, duración en segundos]
  for (const [pulso, grado, dur] of b.motivo ?? []) {
    const t = b.inicio + pulso * PASO;
    if (t < b.fin) nota(2, t, Math.min(dur, b.fin - t), voces[grado % voces.length] + 12 * (1 + Math.floor(grado / voces.length)), 68);
  }
}

const vlq = (n) => { const o = [n & 127]; while ((n >>= 7)) o.unshift((n & 127) | 128); return o; };
// En un mismo instante: primero programa y controles, después se apagan notas y recién entonces se encienden.
const orden = ([estado]) => ({ 0xc0: 0, 0xb0: 0, 0x80: 1, 0x90: 2 })[estado & 0xf0];
eventos.sort((a, b) => a[0] - b[0] || orden(a[1]) - orden(b[1]));
let previo = 0;
const pista = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20];
for (const [t, bytes] of eventos) { pista.push(...vlq(t - previo), ...bytes); previo = t; }
pista.push(0, 0xff, 0x2f, 0);
const cabecera = Buffer.from("4d546864000000060000000101e04d54726b", "hex");
const tam = Buffer.alloc(4);
tam.writeUInt32BE(pista.length);

const midi = join(dir, "tema.mid"), crudo = join(dir, "instrumentos.wav"), final = join(dir, "pista.wav");
const ocupados = [midi, crudo, final].filter((f) => existsSync(f));
if (ocupados.length) {
  console.error(`Ya existe ${ocupados.join(", ")}. No se sobrescribe: usar una carpeta nueva (musica-v2, musica-v3…).`);
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
writeFileSync(midi, Buffer.concat([cabecera, tam, Buffer.from(pista)]));
function correr(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`${cmd} falló: ${r.error?.message ?? r.stderr}`);
  return r.stderr;
}
correr("fluidsynth", ["-ni", "-F", crudo, "-r", "48000", "-g", "0.4", "-R", "1", "-C", "0", SF2, midi]);

const dur = T.bloques.at(-1).fin;
const filtro = `highpass=f=34,lowpass=f=12100,equalizer=f=310:t=q:w=1.0:g=-1.3,apad,atrim=duration=${dur},afade=t=out:st=${(dur - 0.26).toFixed(3)}:d=0.26`;
// Ganancia por sección, en rampas de 0,38 s que empiezan en el corte.
let anterior = 0;
const curva = T.bloques.map((b) => {
  const g = b.gananciaDb ?? 0, delta = g - anterior;
  anterior = g;
  return `+(${delta.toFixed(3)})*clip((t-${b.inicio})/0.38,0,1)`;
}).join("");
const mezcla = `${filtro},volume='pow(10,(0${curva})/20)':eval=frame`;
const informe = correr("ffmpeg", ["-hide_banner", "-i", crudo, "-af", `${mezcla},loudnorm=print_format=json`, "-f", "null", "-"]);
const m = JSON.parse(informe.slice(informe.lastIndexOf("{")));
// Una sola ganancia para todo el tema. El limitador sólo recorta picos, y como mucho unos 3 dB.
const objetivo = T.lufs ?? -18.6;
const ganancia = Math.min(objetivo - Number(m.input_i), 1.5 - Number(m.input_tp));
correr("ffmpeg", ["-y", "-v", "error", "-i", crudo, "-af", `${mezcla},volume=${ganancia.toFixed(3)}dB,alimiter=limit=0.82:attack=5:release=80:level=disabled`, "-c:a", "pcm_s24le", final]);

const total = correr("ffmpeg", ["-hide_banner", "-i", final, "-af", "ebur128=peak=true", "-f", "null", "-"]);
console.log(total.slice(total.lastIndexOf("Summary:")));
for (const b of T.bloques) {
  const r = correr("ffmpeg", ["-hide_banner", "-ss", String(b.inicio), "-t", String(b.fin - b.inicio), "-i", final, "-af", "volumedetect", "-f", "null", "-"]);
  console.log(`${b.id}: media ${/mean_volume: (\S+)/.exec(r)[1]} dB · pico ${/max_volume: (\S+)/.exec(r)[1]} dB`);
}
console.log(`Listo: ${final}`);
