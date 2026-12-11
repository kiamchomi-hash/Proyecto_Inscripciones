#!/usr/bin/env node
/* Sintetizador de pistas musicales para videos (skill pista-musical).
 * Node puro, sin dependencias. Lee un estilo en JSON y escribe un WAV estéreo
 * de 44,1 kHz / 16 bits.
 *
 *   node sintetizar.mjs estilo.json salida.wav
 *
 * El formato del JSON está en ../references/estilos.md; hay ejemplos en
 * ../estilos/. La melodía se escribe en GRADOS DEL ACORDE (0, 1, 2 = notas del
 * acorde; 3 = fundamental una octava arriba; null = silencio), nunca en notas
 * fijas: así no choca con la armonía. Al terminar informa cuántas notas
 * quedaron fuera del acorde (tiene que ser 0). */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const [, , rutaEstilo, rutaSalida = "pista.wav"] = process.argv;
if (!rutaEstilo) {
  console.error("uso: node sintetizar.mjs estilo.json salida.wav");
  process.exit(1);
}
const E = JSON.parse(readFileSync(rutaEstilo, "utf8"));

const SR = 44100;
// --- tiempo: las secciones salen del guion del video (segundos por bloque) ---
const secciones = E.secciones;
const cortes = secciones.reduce((a, s) => [...a, a[a.length - 1] + s.segundos], [0]);
const TOTAL = cortes[cortes.length - 1];
const N = Math.ceil(TOTAL * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);
const BPM = E.bpm ?? 110;
const SEMI = 60 / BPM / 4;
const PASOS_COMPAS = 16;
const seccionDe = (t) => Math.max(0, cortes.findIndex((c, i) => t >= c && t < cortes[i + 1]));

// --- armonía ---
const NOTAS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const tonica = (n) => 48 + NOTAS[n[0].toUpperCase()] + (n.includes("#") ? 1 : n.includes("b") ? -1 : 0);
const ESCALAS = {
  mayor: [0, 2, 4, 5, 7, 9, 11],
  menor: [0, 2, 3, 5, 7, 8, 10],
  dorica: [0, 2, 3, 5, 7, 9, 10],
  mixolidia: [0, 2, 4, 5, 7, 9, 10],
};
const ROMANOS = { I: 0, II: 1, III: 2, IV: 3, V: 4, VI: 5, VII: 6 };
const escala = ESCALAS[E.modo ?? "menor"];
const raiz = tonica(E.tonalidad ?? "A");
const grado = (g) => raiz + escala[((g % 7) + 7) % 7] + 12 * Math.floor(g / 7);
// cada acorde es una tríada diatónica: la calidad (mayor/menor) sale sola
const ACORDES = (E.progresion ?? ["i", "VI", "III", "VII"]).map((r) => {
  const d = ROMANOS[r.replace(/[^ivxIVX]/g, "").toUpperCase()];
  return [grado(d), grado(d + 2), grado(d + 4)];
});
const compasesPorAcorde = E.compasesPorAcorde ?? 1;
const acordeEn = (t) => ACORDES[Math.floor(t / (SEMI * PASOS_COMPAS * compasesPorAcorde)) % ACORDES.length];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// --- síntesis ---
let semilla = E.semilla ?? 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647) * 2 - 1;
// Pulsos y sierra limitados en banda (PolyBLEP): las ingenuas generan aliasing,
// que en los agudos se oye sucio y desafinado.
const blep = (p, dt) => (p < dt ? ((p /= dt), p + p - p * p - 1) : p > 1 - dt ? ((p = (p - 1) / dt), p * p + p + p + 1) : 0);
const pulsoBL = (f, t, a) => { const dt = f / SR; const p = (t * f) % 1; return (p < a ? 1 : -1) + blep(p, dt) - blep((p - a + 1) % 1, dt); };
const triangular = (f, t) => 4 * Math.abs(((t * f) % 1) - 0.5) - 1;
const ONDAS = {
  cuadrada: (f, t) => pulsoBL(f, t, 0.5),
  pulso25: (f, t) => pulsoBL(f, t, 0.25),
  pulso12: (f, t) => pulsoBL(f, t, 0.125),
  triangular,
  sierra: (f, t) => { const dt = f / SR; const p = (t * f) % 1; return 2 * p - 1 - blep(p, dt); },
  seno: (f, t) => Math.sin(2 * Math.PI * f * t),
  // triangular con algo de cuadrada: melodías que no lastiman en los agudos
  suave: (f, t) => 0.7 * triangular(f, t) + 0.3 * pulsoBL(f, t, 0.5),
};
// brillo 0..1: filtro de un polo; 1 = sin filtrar, 0.2 = muy apagado
function sumar(t0, dur, fn, { vol = 1, pan = 0, brillo = 1 } = {}) {
  const i0 = Math.max(0, Math.floor(t0 * SR));
  const i1 = Math.min(N, Math.floor((t0 + dur) * SR));
  const gl = vol * (pan <= 0 ? 1 : 1 - pan);
  const gr = vol * (pan >= 0 ? 1 : 1 + pan);
  const a = Math.min(1, Math.max(0.01, brillo * brillo));
  let y = 0;
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SR;
    y += a * (fn(t, dur) - y);
    L[i] += y * gl;
    R[i] += y * gr;
  }
}
const env = (t, d, ataque, caida, decaimiento) =>
  Math.min(1, t / ataque) * Math.min(1, Math.max(0, (d - t) / caida)) * Math.exp(-t * decaimiento);
function tocar(t0, midi, dur, inst) {
  const onda = ONDAS[inst.onda ?? "cuadrada"];
  const f = hz(midi);
  sumar(t0, dur, (t, d) => onda(f, t) * env(t, d, inst.ataque ?? 0.005, inst.caida ?? 0.05, inst.decaimiento ?? 2.5), inst);
}
// bombo corto: la altura cae rápido y dura ~0,12 s. Uno largo se oye como una
// nota grave fija y choca con los acordes que no la contienen.
const bombo = (t0, vol) =>
  sumar(t0, 0.16, (t) => Math.sin(2 * Math.PI * (45 * t + 115 * (1 - Math.exp(-t * 40)) / 40)) * Math.exp(-t * 26), { vol });
const caja = (t0, vol, brillo = 0.8) => sumar(t0, 0.2, (t) => azar() * Math.exp(-t * 20), { vol, brillo });
const hihat = (t0, vol, brillo = 0.9) => {
  let p = 0;
  sumar(t0, 0.05, (t) => { const n = azar(); const v = n - p; p = n; return v * Math.exp(-t * 70); }, { vol, pan: 0.3, brillo });
};
const platillo = (t0, vol, brillo = 0.7) => {
  let p = 0;
  sumar(t0, 1.6, (t) => { const n = azar(); const v = n - p * 0.6; p = n; return v * Math.exp(-t * 2.6); }, { vol, brillo });
};
const subida = (t0, dur, vol) => {
  let p = 0;
  sumar(t0, dur, (t, d) => { const k = t / d; const v = azar() * k + p * (1 - k); p = v; return v * k * k; }, { vol, brillo: 0.6 });
};
const EFECTOS = {
  moneda: (t0, v = 0.2) => { tocar(t0, 83, 0.08, { onda: "cuadrada", vol: v, decaimiento: 20 }); tocar(t0 + 0.08, 88, 0.35, { onda: "cuadrada", vol: v, decaimiento: 9 }); },
  campana: (t0, v = 0.2) => [0, 7, 12].forEach((s) => tocar(t0, raiz + 24 + s, 1.5, { onda: "seno", vol: v, decaimiento: 2 })),
  golpe: (t0, v = 0.6) => { bombo(t0, v); platillo(t0, v * 0.4); },
};

// --- baterías ---
const BATERIAS = {
  // [bombo, caja, hihat] en pasos de semicorchea dentro del compás
  cuatro: { bombo: [0, 4, 8, 12], caja: [4, 12], hihat: [0, 2, 4, 6, 8, 10, 12, 14] },
  backbeat: { bombo: [0, 6, 8], caja: [4, 12], hihat: [0, 2, 4, 6, 8, 10, 12, 14] },
  lento: { bombo: [0, 10], caja: [8], hihat: [0, 4, 8, 12] },
  hiphop: { bombo: [0, 7, 10], caja: [4, 12], hihat: [0, 2, 4, 6, 8, 10, 12, 14] },
  ninguna: { bombo: [], caja: [], hihat: [] },
};

// --- capas ---
const I = E.instrumentos ?? {};
const MOTIVO = E.motivo ?? [3, null, 2, null, 1, null, 2, 0, null, 1, null, 2, null, null, 1, null];
const gradoANota = (ac, g) => (g === 3 ? ac[0] + 12 : ac[g]);
let fueraDelAcorde = 0;
const fin = TOTAL - (E.final?.segundos ?? 1.2);

for (let k = 0; ; k++) {
  const t = k * SEMI;
  if (t >= fin) break;
  const sec = secciones[seccionDe(t)];
  const capas = new Set(sec.capas ?? []);
  const ac = acordeEn(t);
  const paso = k % PASOS_COMPAS;
  const inicioAcorde = paso === 0 && Math.floor(k / PASOS_COMPAS) % compasesPorAcorde === 0;

  if (capas.has("pad") && inicioAcorde && I.pad) {
    const dur = SEMI * PASOS_COMPAS * compasesPorAcorde;
    ac.forEach((m) => tocar(t, m + 12 * (I.pad.octava ?? 0), dur, { ataque: 0.4, caida: 0.5, decaimiento: 0, ...I.pad }));
  }
  if (capas.has("arpegio") && I.arpegio && k % (I.arpegio.cada ?? 1) === 0) {
    tocar(t, ac[(k / (I.arpegio.cada ?? 1)) % 3 | 0] + 12 * (I.arpegio.octava ?? 1), SEMI * (I.arpegio.cada ?? 1) * 0.9, I.arpegio);
  }
  if (capas.has("bajo") && I.bajo && k % (I.bajo.cada ?? 2) === 0) {
    const quinta = I.bajo.quintas && paso === 6 ? 7 : 0;
    tocar(t, ac[0] + 12 * (I.bajo.octava ?? -1) + quinta, SEMI * (I.bajo.cada ?? 2) * 0.9, { onda: "triangular", decaimiento: 0, ...I.bajo });
  }
  if (capas.has("melodia") && I.melodia) {
    const g = MOTIVO[k % MOTIVO.length];
    if (g !== null && g !== undefined) {
      const m = gradoANota(ac, g) + 12 * (I.melodia.octava ?? 1);
      if (!ac.some((x) => (((m - x) % 12) + 12) % 12 === 0)) fueraDelAcorde++;
      tocar(t, m, SEMI * (I.melodia.largo ?? 1.6), { onda: "suave", ...I.melodia });
    }
  }
  if (capas.has("bateria")) {
    const b = BATERIAS[E.bateria?.patron ?? "cuatro"];
    const vb = E.bateria?.vol ?? 1;
    if (b.bombo.includes(paso)) bombo(t, 0.9 * vb);
    if (b.caja.includes(paso)) caja(t, 0.32 * vb, E.bateria?.brillo ?? 0.8);
    if (b.hihat.includes(paso)) hihat(t, (paso % 4 === 0 ? 0.11 : 0.07) * vb, E.bateria?.brillo ?? 0.9);
  }
  if (capas.has("bombo") && paso % 4 === 0) bombo(t, 0.6 * (E.bateria?.vol ?? 1));
}

// acentos en los cortes: subida antes y platillo en el cambio
if (E.acentos?.cortes !== false) {
  for (let i = 1; i < cortes.length - 1; i++) {
    subida(cortes[i] - 0.45, 0.45, E.acentos?.subida ?? 0.14);
    platillo(cortes[i], E.acentos?.platillo ?? 0.18, E.bateria?.brillo ?? 0.7);
  }
}
for (const ef of E.efectos ?? []) EFECTOS[ef.tipo]?.(cortes[ef.seccion ?? 0] + (ef.desde ?? 0), ef.vol);
// final: acorde de la tónica sostenido
if (E.final !== false) {
  bombo(fin, 0.8);
  platillo(fin, 0.22);
  const tonicaAc = ACORDES[0];
  [...tonicaAc, tonicaAc[0] + 12].forEach((m) => tocar(fin, m + 12, TOTAL - fin, { onda: I.pad?.onda ?? "suave", vol: 0.06, ataque: 0.01, caida: 0.6, decaimiento: 0 }));
  tocar(fin, tonicaAc[0] - 12, TOTAL - fin, { onda: "triangular", vol: 0.3, decaimiento: 0, caida: 0.6 });
}

// --- mezcla y WAV ---
let pico = 0;
for (let i = 0; i < N; i++) pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
const g = 0.89 / pico;
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVE", 8);
buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const f = Math.min(1, (N - i) / (SR * 0.3));
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g * f)) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g * f)) * 32767), 46 + i * 4);
}
mkdirSync(dirname(rutaSalida) || ".", { recursive: true });
writeFileSync(rutaSalida, buf);
console.log(rutaSalida, TOTAL.toFixed(2) + " s", "| cortes:", cortes.map((c) => c.toFixed(2)).join(" "), "| notas fuera del acorde:", fueraDelAcorde);
