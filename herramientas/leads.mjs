#!/usr/bin/env node
// De donde vienen los leads, en una sola pantalla: los clics a WhatsApp, las
// consultas que entran por formulario y el trafico que llega desde Google.
//
//   npm run leads                # ultimos 14 dias
//   npm run leads -- --dias=30
//
// Existe porque las tres cosas viven en tres lugares distintos y ninguno solo
// contesta la pregunta que importa, que es "por que no me estan llegando
// mensajes". Un clic a WhatsApp no es un mensaje recibido: en escritorio wa.me
// abre WhatsApp Web y el que no tiene la sesion iniciada se queda en la
// pantalla de descarga, asi que el numero que mas se parece a un lead es el de
// los clics desde el movil. Por eso el desglose por dispositivo esta arriba y
// no como un detalle al final.
//
// Desde el corte a Cloudflare (27/10/2026) las fuentes son tres:
//   - Clics a WhatsApp  D1 de produccion, tabla `whatsapp_clicks`
//   - Consultas         D1 de produccion, tabla `consultas`
//   - Search Console    ~/.gsc/service_account.json, la misma del informe SEO
//
// Las visitas del sitio salen de Cloudflare Web Analytics y necesitan un token
// con permiso de lectura de analitica en `.env.local`; sin el, esa linea no se
// muestra y el resto funciona igual. La medición de eventos vive en D1 desde el
// corte: la del sitio anterior ya no existe.
//
// Si falta alguna fuente, esa seccion sale como no disponible y el resto se
// muestra igual: media respuesta sirve mas que un error. Sale con codigo 1 solo
// si no se pudo leer la base ni Search Console.

import { consultar } from './d1-consulta.mjs';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { acceso as accesoGsc, consultar as consultarGsc } from './gsc.mjs';
import { clasificarCanal, ETIQUETAS_CANAL, GRUPO_CANAL } from '../lib/canal-referente.ts';

const RAIZ = path.resolve(import.meta.dirname, '..');

/** Los valores vienen de la web: un control de terminal no puede mover la salida. */
const limpio = (valor) => String(valor ?? '').replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ');

const args = process.argv.slice(2);
const opcion = (nombre, porDefecto) => {
  const encontrado = args.find(a => a.startsWith(`--${nombre}=`));
  return encontrado ? encontrado.slice(nombre.length + 3) : porDefecto;
};

const TOPE_DIAS = 62;
const DIAS = Math.min(Math.max(Number(opcion('dias', '14')) || 14, 1), TOPE_DIAS);
const SITIO = opcion('sitio', 'sc-domain:siglo21sur.com');

// Los clics se empezaron a guardar en D1 con el corte. Antes de esa fecha no
// hay ceros: hay ausencia de medicion, que en una tabla se lee igual de bien y
// no es lo mismo.
const DESDE_QUE_SE_MIDE = '2026-10-27';

// Search Console consolida con dos o tres dias de atraso, asi que su ventana
// termina antes que la de las otras fuentes. Se avisa en el encabezado en vez
// de recortar todo a la fuente mas lenta: los clics de hoy son justamente lo
// que uno viene a mirar.
const RETRASO_GSC = 3;

const iso = (d) => d.toISOString().slice(0, 10);
const hace = (dias) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - dias);
  return d;
};
const dm = (fechaIso) => `${fechaIso.slice(8, 10)}/${fechaIso.slice(5, 7)}`;

const DESDE = iso(hace(DIAS - 1));
const HASTA = iso(hace(0));
const GSC_HASTA = iso(hace(RETRASO_GSC));
const GSC_DESDE = iso(hace(RETRASO_GSC + DIAS - 1));
const GSC_PREVIO_HASTA = iso(hace(RETRASO_GSC + DIAS));
const GSC_PREVIO_DESDE = iso(hace(RETRASO_GSC + DIAS * 2 - 1));

const num = (n) => Number(n).toLocaleString('es-AR');
const dec = (n, d = 1) =>
  Number(n).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (parte, total) => (total > 0 ? `${dec((parte / total) * 100, 1)}%` : 'n/d');
const plural = (n, singular, prural) => `${num(n)} ${n === 1 ? singular : prural}`;

const fuentesLeidas = [];
const avisos = [];

// ── D1: los clics a WhatsApp ────────────────────────────────────────────────

async function leerClicksWhatsapp() {
  return consultar(`SELECT fecha, origen, movil, canal, clicks
    FROM whatsapp_clicks
    WHERE fecha BETWEEN '${DESDE}' AND '${HASTA}'
    ORDER BY fecha, clicks DESC`);
}

// ── D1: las salidas del calendario hacia la oferta ──────────────────────────

async function leerSalidasCalendario() {
  return consultar(`SELECT destino, sum(salidas) AS salidas
    FROM calendario_salidas
    WHERE fecha BETWEEN '${DESDE}' AND '${HASTA}'
    GROUP BY destino
    ORDER BY salidas DESC`);
}

// ── D1: el embudo del test vocacional ───────────────────────────────────────

async function leerEmbudoVocacional() {
  return consultar(`SELECT test, evento, pregunta, sum(veces) AS veces
    FROM vocacional_embudo
    WHERE fecha BETWEEN '${DESDE}' AND '${HASTA}'
    GROUP BY test, evento, pregunta
    ORDER BY test, evento, pregunta`);
}

// ── D1: los clics de salida del test vocacional ─────────────────────────────

async function leerCtasVocacional() {
  return consultar(`SELECT test, destino, etapa, sum(veces) AS veces
    FROM vocacional_ctas
    WHERE fecha BETWEEN '${DESDE}' AND '${HASTA}'
    GROUP BY test, destino, etapa
    ORDER BY test, destino, etapa`);
}

// ── D1: el recorrido de Teclab (modal y ficha) ──────────────────────────────

async function leerEmbudoTeclab() {
  return consultar(`SELECT superficie, carrera, evento, paso, movil, sum(veces) AS veces
    FROM teclab_embudo
    WHERE fecha BETWEEN '${DESDE}' AND '${HASTA}'
    GROUP BY superficie, carrera, evento, paso, movil`);
}

// ── D1: el A/B del formulario en el hero de las fichas ──────────────────────

async function leerHeroAb() {
  return consultar(`SELECT casa, variante, momento, sum(veces) AS veces
    FROM hero_ab
    WHERE fecha BETWEEN '${DESDE}' AND '${HASTA}'
    GROUP BY casa, variante, momento
    ORDER BY casa, variante, momento`);
}

// ── D1: el A/B del CTA de precio de Teclab ───────────────────────────────────

async function leerPrecioTeclabAb() {
  return consultar(`SELECT carrera, variante, evento, movil, sum(veces) AS veces
    FROM precio_teclab_ab
    WHERE fecha BETWEEN '${DESDE}' AND '${HASTA}'
    GROUP BY carrera, variante, evento, movil
    ORDER BY carrera, variante, evento, movil`);
}

// ── D1: las consultas que entraron de verdad ────────────────────────────────

async function leerConsultas() {
  return consultar(`SELECT strftime('%d/%m %H:%M', created_at, '-3 hours') AS cuando,
      date(created_at, '-3 hours') AS dia_utc,
      coalesce(casa, '-') AS casa,
      coalesce(tipo_formulario, '-') AS tipo,
      coalesce(carrera, '-') AS carrera
    FROM consultas
    WHERE date(created_at, '-3 hours') BETWEEN '${DESDE}' AND '${HASTA}'
    ORDER BY created_at DESC`);
}

/**
 * Una consulta guardada tiene que dejar un aviso en el outbox. Es el reemplazo
 * de la conciliación que hacía la app anterior: si hay más filas que avisos,
 * hubo envíos que se guardaron sin notificar (o el barrido los salteó).
 */
async function leerAvisos() {
  const [fila] = consultar(`SELECT count(*) AS n FROM outbox
    WHERE tipo = 'aviso-lead'
      AND date(created_at, '-3 hours') BETWEEN '${DESDE}' AND '${HASTA}'`);
  return fila?.n ?? 0;
}

// ── Cloudflare Web Analytics: las visitas del sitio ─────────────────────────

const CONFIG_PRODUCCION = path.join(RAIZ, 'cloudflare', 'produccion', 'wrangler.json');
const ARCHIVO_CLAVE_ANALYTICS = path.join(RAIZ, 'cloudflare', '.local', 'produccion', 'cf-analytics.key');
const URL_GRAPHQL = 'https://api.cloudflare.com/client/v4/graphql';

function configAnalytics() {
  if (!existsSync(CONFIG_PRODUCCION)) return null;
  const config = JSON.parse(readFileSync(CONFIG_PRODUCCION, 'utf8'));
  const cuenta = config.vars?.CF_ACCOUNT_TAG;
  const sitio = config.vars?.CF_RUM_SITE_TAG;
  return cuenta && sitio ? { cuenta, sitio } : null;
}

/** El token nunca se imprime: solo se informa si esta o no. */
function tokenAnalytics() {
  for (const clave of ['CF_ANALYTICS_TOKEN', 'CLOUDFLARE_API_TOKEN']) {
    if (process.env[clave]) return process.env[clave];
  }
  const archivo = path.join(RAIZ, '.env.local');
  if (existsSync(archivo)) {
    const linea = readFileSync(archivo, 'utf8').split(/\r?\n/)
      .find(fila => /^\s*(?:export\s+)?(?:CF_ANALYTICS_TOKEN|CLOUDFLARE_API_TOKEN)\s*=/.test(fila));
    if (linea) {
      const valor = linea.slice(linea.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
      if (valor) return valor;
    }
  }
  // La entrada que ya existe para esto es `cargar-clave-analytics.py`, que pide
  // el token por consola con la entrada oculta y lo deja en 0600 dentro de la
  // carpeta privada. Se lee de ahi antes que obligar a pegarlo en `.env.local`,
  // que ademas viaja en los respaldos de entorno.
  if (existsSync(ARCHIVO_CLAVE_ANALYTICS)) {
    const valor = readFileSync(ARCHIVO_CLAVE_ANALYTICS, 'utf8').trim();
    if (valor) return valor;
  }
  return null;
}

const CONSULTA_VISITAS = `query Visitas($cuenta: String!, $sitio: String!, $desde: Date!, $hasta: Date!) {
  viewer { accounts(filter: { accountTag: $cuenta }) {
    porDia: rumPageloadEventsAdaptiveGroups(limit: 200, filter: { siteTag: $sitio, date_geq: $desde, date_leq: $hasta },
      orderBy: [date_ASC]) {
      count
      sum { visits }
      dimensions { date }
    }
    porOrigen: rumPageloadEventsAdaptiveGroups(limit: 100, filter: { siteTag: $sitio, date_geq: $desde, date_leq: $hasta },
      orderBy: [sum_visits_DESC]) {
      sum { visits }
      dimensions { refererHost }
    }
  } }
}`;

async function leerVisitas() {
  const config = configAnalytics();
  if (!config) {
    throw Object.assign(new Error('falta cloudflare/produccion/wrangler.json con CF_ACCOUNT_TAG y CF_RUM_SITE_TAG'),
      { code: 'sin-config' });
  }
  const token = tokenAnalytics();
  if (!token) {
    throw Object.assign(new Error('sin CF_ANALYTICS_TOKEN en .env.local (lectura de analitica de Cloudflare)'),
      { code: 'sin-token' });
  }

  const respuesta = await fetch(URL_GRAPHQL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: CONSULTA_VISITAS,
      variables: { cuenta: config.cuenta, sitio: config.sitio, desde: DESDE, hasta: HASTA },
    }),
    // 45 s: con la máquina ocupada la consulta de 28 días pasó los 20 s.
    signal: AbortSignal.timeout(45000),
  });
  if (!respuesta.ok) throw new Error(`graphql ${respuesta.status}`);

  const cuerpo = await respuesta.json();
  const cuenta = cuerpo?.data?.viewer?.accounts?.[0];
  const grupos = cuenta?.porDia;
  if (!Array.isArray(grupos)) {
    const detalle = cuerpo?.errors?.[0]?.message ?? 'respuesta sin datos';
    throw new Error(detalle.slice(0, 120));
  }
  const porDia = grupos.map(g => ({ dia: g.dimensions.date, visitas: g.sum?.visits ?? 0 }));
  const origenes = Array.isArray(cuenta?.porOrigen)
    ? cuenta.porOrigen.map(g => ({ host: g.dimensions?.refererHost ?? '', visitas: g.sum?.visits ?? 0 }))
    : [];
  return { porDia, total: porDia.reduce((a, d) => a + d.visitas, 0), origenes };
}

// ── Search Console ──────────────────────────────────────────────────────────

async function leerGoogle() {
  const token = await accesoGsc();
  const [actual, previo, paginas] = await Promise.all([
    consultarGsc(token, SITIO, { startDate: GSC_DESDE, endDate: GSC_HASTA }),
    consultarGsc(token, SITIO, { startDate: GSC_PREVIO_DESDE, endDate: GSC_PREVIO_HASTA }),
    consultarGsc(token, SITIO, {
      startDate: GSC_DESDE, endDate: GSC_HASTA, dimensions: ['page'], rowLimit: 5,
    }),
  ]);
  return { actual: actual[0] ?? null, previo: previo[0] ?? null, paginas };
}

// ── Informe ─────────────────────────────────────────────────────────────────

const titulo = (texto, nota) => {
  console.log(`\n${texto}`);
  if (nota) console.log(`  [${nota}]`);
};

const noDisponible = (error) => console.log(`  no disponible: ${error.message}`);

console.log(`LEADS - ultimos ${DIAS} dias (${dm(DESDE)} al ${dm(HASTA)})`);

// Cada fuente se lee aparte: son tres servicios distintos y ninguno depende de
// otro. El error se guarda como valor en vez de cortar, para que la caida de
// uno no se lleve puestos los otros.
const [clicks, avisosLeidos, consultas, visitas, google, salidasCalendario, embudoVocacional, ctasVocacional, embudoTeclab, heroAb, precioTeclabAb] = await Promise.all([
  leerClicksWhatsapp().then(d => (fuentesLeidas.push('d1'), d), e => e),
  leerAvisos().catch(e => e),
  leerConsultas().catch(e => e),
  leerVisitas().then(d => (fuentesLeidas.push('cloudflare'), d), e => e),
  leerGoogle().then(d => (fuentesLeidas.push('gsc'), d), e => e),
  leerSalidasCalendario().catch(e => e),
  leerEmbudoVocacional().catch(e => e),
  leerCtasVocacional().catch(e => e),
  leerEmbudoTeclab().catch(e => e),
  leerHeroAb().catch(e => e),
  leerPrecioTeclabAb().catch(e => e),
]);

// ── 1. Clics a WhatsApp ─────────────────────────────────────────────────────

titulo('Clics a WhatsApp', 'D1, en vivo');

let clicksTotal = null;
let clicksMovil = null;

if (clicks instanceof Error) {
  noDisponible(clicks);
} else if (clicks.length === 0) {
  console.log('  Ninguno en la ventana.');
  if (DESDE < DESDE_QUE_SE_MIDE) {
    console.log(`  Ojo: los clics se guardan desde el ${dm(DESDE_QUE_SE_MIDE)}, el dia del corte.`);
    console.log('  Los dias anteriores figuran vacios porque no habia medicion.');
  }
} else {
  if (DESDE < DESDE_QUE_SE_MIDE) {
    console.log(`  Ojo: los clics se guardan desde el ${dm(DESDE_QUE_SE_MIDE)}, el dia del corte.`);
    console.log('  Los dias anteriores figuran en cero porque no habia medicion, no porque nadie haya tocado.\n');
  }

  const porDia = new Map();
  for (const fila of clicks) {
    const dia = porDia.get(fila.fecha) ?? { movil: 0, escritorio: 0 };
    if (fila.movil === 1) dia.movil += fila.clicks;
    else dia.escritorio += fila.clicks;
    porDia.set(fila.fecha, dia);
  }
  const dias = [...porDia.entries()]
    .map(([dia, d]) => ({ dia, clics: d.movil + d.escritorio, movil: d.movil, escritorio: d.escritorio }))
    .sort((a, b) => a.dia.localeCompare(b.dia));

  const pico = Math.max(1, ...dias.map(d => d.clics));
  console.log('   dia    clics  movil  escritorio');
  for (const d of dias) {
    const barra = '#'.repeat(Math.round((d.clics / pico) * 20));
    console.log(`  ${dm(d.dia)}  ${String(d.clics).padStart(5)}  ${String(d.movil).padStart(5)}  ${String(d.escritorio).padStart(10)}  ${barra}`.trimEnd());
  }

  clicksTotal = dias.reduce((a, d) => a + d.clics, 0);
  clicksMovil = dias.reduce((a, d) => a + d.movil, 0);
  console.log(`  Total  ${plural(clicksTotal, 'clic', 'clics')}, ${plural(clicksMovil, 'desde el movil', 'desde el movil')}`);

  const porOrigen = new Map();
  for (const fila of clicks) porOrigen.set(fila.origen, (porOrigen.get(fila.origen) ?? 0) + fila.clicks);
  console.log('\n  Desde que paginas');
  for (const [origen, n] of [...porOrigen].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
    console.log(`    ${String(n).padStart(3)}  ${limpio(origen)}`);
  }

  const porCanal = new Map();
  for (const fila of clicks) {
    const canal = fila.canal ?? 'desconocido';
    const cuenta = porCanal.get(canal) ?? { clicks: 0, movil: 0 };
    cuenta.clicks += fila.clicks;
    if (fila.movil === 1) cuenta.movil += fila.clicks;
    porCanal.set(canal, cuenta);
  }
  console.log('\n  Desde que canal');
  console.log('   canal           clics   movil');
  for (const [canal, c] of [...porCanal].sort((a, b) => b[1].clicks - a[1].clicks)) {
    const etiqueta = ETIQUETAS_CANAL[canal] ?? limpio(canal);
    console.log(`  ${etiqueta.padEnd(16)}${String(c.clicks).padStart(6)}${String(c.movil).padStart(8)}`);
  }
  console.log('  El escritorio abre WhatsApp Web y el que no tiene la sesion iniciada se');
  console.log('  queda ahi: el numero que predice mensajes recibidos es el del movil.');
}

// ── 2. Calendario académico hacia la oferta ─────────────────────────────────

titulo('Calendario académico hacia la oferta', 'D1, en vivo');

if (salidasCalendario instanceof Error) {
  noDisponible(salidasCalendario);
} else if (salidasCalendario.length === 0) {
  console.log('  Ninguna salida en la ventana.');
  if (DESDE < DESDE_QUE_SE_MIDE) {
    console.log(`  Ojo: las salidas se guardan desde el ${dm(DESDE_QUE_SE_MIDE)}.`);
  }
} else {
  for (const fila of salidasCalendario) {
    console.log(`  ${String(num(fila.salidas)).padStart(5)}  ${fila.destino}`);
  }
  console.log(`  Total  ${plural(salidasCalendario.reduce((a, f) => a + Number(f.salidas), 0), 'salida', 'salidas')}`);
  console.log('  Son los enlaces del calendario que llevan a la oferta: el destino dice a dónde fue cada uno.');
}

// ── 3. Test vocacional ──────────────────────────────────────────────────────

titulo('Test vocacional', 'D1, en vivo: iniciados, completados y donde se cae');

let iniciadosVocacional = null;

const ROTULO_CTA = {
  carrera: 'ficha de una carrera',
  inscripcion: 'ficha con preinscripcion',
  whatsapp: 'WhatsApp',
  oferta: 'oferta (todas las carreras)',
  inicio: 'volver al inicio',
};

if (ctasVocacional instanceof Error) noDisponible(ctasVocacional);

if (embudoVocacional instanceof Error) {
  noDisponible(embudoVocacional);
} else if (embudoVocacional.length === 0) {
  console.log('  Ningun intento en la ventana.');
  if (DESDE < DESDE_QUE_SE_MIDE) {
    console.log(`  Ojo: el embudo se cuenta desde el ${dm(DESDE_QUE_SE_MIDE)}, el dia del corte.`);
  }
} else {
  const cuentaEmbudo = (test, evento) => embudoVocacional
    .filter(f => f.test === test && f.evento === evento)
    .reduce((a, f) => a + Number(f.veces), 0);

  if (DESDE < DESDE_QUE_SE_MIDE) {
    console.log(`  Ojo: el embudo se cuenta desde el ${dm(DESDE_QUE_SE_MIDE)}, el dia del corte.`);
  }

  iniciadosVocacional = 0;
  for (const test of ['general', 'teclab']) {
    const iniciados = cuentaEmbudo(test, 'vocacional-iniciado');
    const completados = cuentaEmbudo(test, 'vocacional-completado');
    const salidas = cuentaEmbudo(test, 'vocacional-salida');
    if (iniciados === 0 && completados === 0) continue;
    iniciadosVocacional += iniciados;

    console.log(`\n  ${test === 'general' ? 'General' : 'Teclab'}`);
    console.log(`    ${String(num(iniciados)).padStart(4)}  iniciaron`);
    console.log(`    ${String(num(completados)).padStart(4)}  completaron  (${pct(completados, iniciados)})`);
    if (salidas > 0) console.log(`    ${String(num(salidas)).padStart(4)}  salieron sin terminar`);

    // Dónde se cae: cuántos alcanzaron cada pregunta.
    const porPregunta = new Map();
    for (const f of embudoVocacional) {
      if (f.test !== test || f.evento !== 'vocacional-pregunta') continue;
      const pregunta = Number(f.pregunta);
      porPregunta.set(pregunta, (porPregunta.get(pregunta) ?? 0) + Number(f.veces));
    }
    if (porPregunta.size > 0) {
      const alcanzadas = [...porPregunta.entries()].sort((a, b) => a[0] - b[0]);
      const pico = Math.max(...alcanzadas.map(([, n]) => n));
      console.log('    Pregunta  alcanzaron');
      for (const [pregunta, n] of alcanzadas) {
        const barra = '#'.repeat(Math.round((n / pico) * 16));
        console.log(`    ${String(pregunta).padStart(8)}  ${String(num(n)).padStart(10)}  ${barra}`.trimEnd());
      }
    }

    const ctas = ctasVocacional instanceof Error ? [] : ctasVocacional.filter(f => f.test === test);
    if (ctas.length > 0) {
      const porDestino = new Map();
      for (const f of ctas) porDestino.set(f.destino, (porDestino.get(f.destino) ?? 0) + Number(f.veces));
      console.log('    Clics a otras paginas');
      for (const [destino, n] of [...porDestino].sort((a, b) => b[1] - a[1])) {
        console.log(`      ${String(num(n)).padStart(4)}  ${ROTULO_CTA[destino] ?? limpio(destino)}`);
      }
    }
  }
  if (iniciadosVocacional === 0) {
    console.log('  Ningun intento iniciado en la ventana.');
  }
  console.log('  Una salida es una salida observable: no prueba que la persona no vuelva.');
}

// ── 3 bis. Recorrido de Teclab: modal y ficha ───────────────────────────────

titulo('Recorrido de Teclab', 'D1, en vivo: hasta dónde llegan, dónde se van y desde dónde escriben');

const visitasTeclab = { modal: null, ficha: null };

if (embudoTeclab instanceof Error) {
  noDisponible(embudoTeclab);
} else if (embudoTeclab.length === 0) {
  console.log('  Ninguna visita en la ventana (se mide desde que se publicó la tabla).');
} else {
  const SUPERFICIES = {
    modal: {
      nombre: 'Modal de la home', unidad: ['apertura', 'aperturas'],
      pasos: ['portada', 'cursada', 'plan', 'cierre', 'precio', 'preinscripcion'],
      columnas: ['whatsapp', 'inscripcion'],
    },
    ficha: {
      nombre: 'Ficha /carreras/...', unidad: ['visita', 'visitas'],
      pasos: ['portada', 'plan', 'faq', 'formulario', 'perfil', 'oficial', 'precio', 'relacionadas'],
      columnas: ['whatsapp', 'inscripcion', 'consulta', 'relacionada'],
    },
  };
  const ROTULO = { whatsapp: 'WhatsApp', inscripcion: 'inscribirse', consulta: 'consulta', relacionada: 'otra carrera' };

  for (const [superficie, conf] of Object.entries(SUPERFICIES)) {
    const filas = embudoTeclab.filter(f => f.superficie === superficie);
    if (filas.length === 0) continue;
    const suma = (filtro) => filas.filter(filtro).reduce((a, f) => a + Number(f.veces), 0);
    const entradas = suma(f => f.evento === 'alcanzado' && f.paso === 'portada');
    const entradasMovil = suma(f => f.evento === 'alcanzado' && f.paso === 'portada' && Number(f.movil) === 1);
    visitasTeclab[superficie] = entradas;

    console.log(`\n  ${conf.nombre}: ${plural(entradas, ...conf.unidad)}, ${num(entradasMovil)} desde el movil`);
    const cabecera = ['llegaron', 'se fueron', ...conf.columnas.map(c => ROTULO[c])];
    console.log(`    ${'paso'.padEnd(12)}${cabecera.map(c => c.padStart(13)).join('')}`);
    for (const paso of conf.pasos) {
      const valores = [
        suma(f => f.evento === 'alcanzado' && f.paso === paso),
        suma(f => f.evento === 'cerrado' && f.paso === paso),
        ...conf.columnas.map(c => suma(f => f.evento === c && f.paso === paso)),
      ];
      if (valores.every(v => v === 0)) continue;
      console.log(`    ${paso.padEnd(12)}${valores.map(v => String(num(v)).padStart(13)).join('')}`);
    }

    // Por carrera: qué parte de las entradas termina en WhatsApp o en una consulta.
    const porCarrera = new Map();
    for (const f of filas) {
      const c = porCarrera.get(f.carrera) ?? { entradas: 0, wa: 0, consultas: 0 };
      if (f.evento === 'alcanzado' && f.paso === 'portada') c.entradas += Number(f.veces);
      if (f.evento === 'whatsapp') c.wa += Number(f.veces);
      if (f.evento === 'consulta') c.consultas += Number(f.veces);
      porCarrera.set(f.carrera, c);
    }
    console.log(`    Por carrera (${conf.unidad[1]}, WhatsApp${superficie === 'ficha' ? ', consultas' : ''})`);
    for (const [carrera, c] of [...porCarrera].sort((a, b) => b[1].entradas - a[1].entradas).slice(0, 10)) {
      const extra = superficie === 'ficha' ? `  ${String(num(c.consultas)).padStart(3)}` : '';
      console.log(`      ${String(num(c.entradas)).padStart(4)}  ${String(num(c.wa)).padStart(3)} (${pct(c.wa, c.entradas)})${extra}  ${limpio(carrera)}`);
    }
  }
  console.log('\n  «Se fueron»: cerró el modal o la página sin escribir. En el modal es el slide');
  console.log('  visible; en la ficha, la sección más honda que vio. En la ficha «inscribirse»');
  console.log('  sólo baja al formulario: lo que cuenta como resultado es la consulta enviada.');
  console.log('  El cierre de la pestaña desde el celular no siempre llega: «se fueron» es un piso.');
}

// ── 3 ter. A/B del formulario en el hero de las fichas ─────────────────────

titulo('A/B del formulario en el hero', 'D1, en vivo: vistas y envios por casa y variante');

if (heroAb instanceof Error) {
  noDisponible(heroAb);
} else if (heroAb.length === 0) {
  console.log('  Ningun evento en la ventana.');
} else {
  for (const casa of ['teclab', 'siglo21']) {
    const filasCasa = heroAb.filter(f => f.casa === casa);
    if (filasCasa.length === 0) continue;
    const suma = (variante, momento) => filasCasa
      .filter(f => f.variante === variante && f.momento === momento)
      .reduce((a, f) => a + Number(f.veces), 0);
    console.log(`\n  ${casa === 'teclab' ? 'Teclab' : 'Siglo 21'}`);
    for (const variante of ['a', 'b']) {
      const vistas = suma(variante, 'visto');
      const envios = suma(variante, 'envio');
      console.log(`    ${variante.toUpperCase()}  ${String(num(vistas)).padStart(6)} vistas  ${String(num(envios)).padStart(5)} envios  (${pct(envios, vistas)})`);
    }
  }
  console.log('  A: hero actual. B: hero con el formulario de nombre, apellido, mail y telefono.');
  console.log('  La variante sale de la cookie cau_hero_ab; las vistas las manda tambien la A.');
}

// ── 3 quater. A/B del botón de precio Teclab ─────────────────────────────────

titulo('A/B del botón de precio Teclab', 'D1, en vivo: recorrido y pedidos por variante');

if (precioTeclabAb instanceof Error) {
  noDisponible(precioTeclabAb);
} else if (precioTeclabAb.length === 0) {
  console.log('  Ningún evento en la ventana.');
} else {
  const carreras = [...new Set(precioTeclabAb.map(f => f.carrera))];
  for (const carrera of carreras) {
    console.log(`\n  ${limpio(carrera)}`);
    for (const variante of ['control', 'destacado']) {
      const suma = evento => precioTeclabAb
        .filter(f => f.carrera === carrera && f.variante === variante && f.evento === evento)
        .reduce((total, f) => total + Number(f.veces), 0);
      const asignados = suma('asignado');
      const vistos = suma('precio-visto');
      const clics = suma('precio-clic');
      const pedidos = suma('precio-solicitado');
      const abandonos = suma('abandono');
      console.log(`    ${variante.padEnd(10)} ${String(num(asignados)).padStart(6)} asignados  ${String(num(vistos)).padStart(6)} llegaron  ${String(num(clics)).padStart(5)} clics  ${String(num(pedidos)).padStart(5)} pedidos  ${String(num(abandonos)).padStart(5)} abandonos`);
    }
  }
  console.log('  Reparto independiente del A/B del hero; el botón conserva texto y destino.');
  console.log('  «Abandono» es agregado: llegó a precio y se fue sin solicitarlo.');
}

// ── 4. Consultas del formulario ─────────────────────────────────────────────

titulo('Consultas del formulario', 'D1, en vivo');

if (consultas instanceof Error) {
  noDisponible(consultas);
} else if (consultas.length === 0) {
  console.log('  Ninguna en la ventana.');
} else {
  for (const c of consultas) {
    console.log(`  ${c.cuando}  ${c.casa.padEnd(10)}${limpio(c.tipo).padEnd(16)}${limpio(c.carrera)}`);
  }
  console.log(`  Total  ${plural(consultas.length, 'consulta', 'consultas')}`);

  // Cada consulta guardada deja un aviso en el outbox. Si sobran filas, hubo
  // envios que entraron sin notificar: se guardaron pero nadie se entero.
  if (!(avisosLeidos instanceof Error) && avisosLeidos !== consultas.length) {
    console.log(`  Avisos generados: ${avisosLeidos}. La diferencia es un envio que no notifico.`);
    avisos.push(
      `Hay ${consultas.length} consulta(s) guardada(s) y ${avisosLeidos} aviso(s) en el outbox. `
      + 'Una fila sin aviso se guardo pero no se notifico; revisar el barrido del outbox.',
    );
  }
}

// ── 5. Trafico desde Google ─────────────────────────────────────────────────

titulo(
  'Trafico desde Google',
  `Search Console, ${dm(GSC_DESDE)} al ${dm(GSC_HASTA)}: consolida con ${RETRASO_GSC} dias de atraso`,
);

if (google instanceof Error) {
  noDisponible(google);
} else if (!google.actual) {
  console.log('  Sin datos en la ventana.');
} else {
  const { actual: a, previo: p } = google;
  const variacion = (ahora, antes) => {
    if (!antes) return '';
    const cambio = ((ahora - antes) / antes) * 100;
    return `  (antes ${num(Math.round(antes))}, ${cambio >= 0 ? '+' : ''}${dec(cambio, 0)}%)`;
  };

  console.log(`  clics          ${String(num(a.clicks)).padStart(7)}${variacion(a.clicks, p?.clicks)}`);
  console.log(`  impresiones    ${String(num(a.impressions)).padStart(7)}${variacion(a.impressions, p?.impressions)}`);
  console.log(`  posicion media ${String(dec(a.position, 1)).padStart(7)}${p ? `  (antes ${dec(p.position, 1)})` : ''}`);

  if (google.paginas.length) {
    console.log('\n  Paginas que mas clics traen');
    for (const fila of google.paginas) {
      console.log(`    ${String(fila.clicks).padStart(3)}  ${new URL(fila.keys[0]).pathname}`);
    }
  }
}

// ── 5 bis. De donde llegan las visitas ──────────────────────────────────────

titulo('De donde llegan las visitas', `Cloudflare, ${dm(DESDE)} al ${dm(HASTA)}`);

if (visitas instanceof Error) {
  noDisponible(visitas);
} else {
  const porGrupo = new Map();
  for (const o of visitas.origenes ?? []) {
    const host = String(o.host ?? '').toLowerCase().replace(/^www\./, '');
    // Los enlaces internos no son un origen externo.
    const canal = !host || host === 'siglo21sur.com' ? 'directo' : clasificarCanal(host);
    const grupo = GRUPO_CANAL[canal] ?? 'otros';
    porGrupo.set(grupo, (porGrupo.get(grupo) ?? 0) + Number(o.visitas));
  }
  const totalOrigenes = [...porGrupo.values()].reduce((a, b) => a + b, 0);
  if (totalOrigenes === 0) {
    console.log('  Sin visitas por origen en la ventana.');
  } else {
    for (const [grupo, n] of [...porGrupo].sort((a, b) => b[1] - a[1])) {
      console.log(`  ${String(num(n)).padStart(5)}  ${grupo}  (${pct(n, totalOrigenes)})`);
    }
  }
  console.log('  «IA» suma chatgpt, gemini, perplexity, copilot y claude. Cloudflare');
  console.log('  redondea los origenes con pocas visitas: una visita suelta puede no figurar.');
}

// ── 6. El embudo ────────────────────────────────────────────────────────────

titulo('Embudo', `${dm(DESDE)} al ${dm(HASTA)}`);

const visitantes = visitas instanceof Error ? null : visitas.total;
// Sin token y con token que falla (tiempo agotado, permiso, error de GraphQL)
// son casos distintos: sólo el primero se arregla cargando la clave.
const sinTokenAnalytics = visitas instanceof Error && visitas.code === 'sin-token';
const motivoSinVisitas = sinTokenAnalytics ? 'falta el token de Cloudflare'
  : visitas instanceof Error && visitas.code === 'sin-config' ? 'falta la configuracion local de Cloudflare'
    : 'Cloudflare no devolvio las visitas; ver la nota al final';
const fila = (n, texto) => console.log(`  ${String(num(n)).padStart(6)}  ${texto}`);

if (visitantes !== null) fila(visitantes, 'personas entraron al sitio');
else console.log(`        -  visitas del sitio: no disponible (${motivoSinVisitas})`);
if (clicksTotal !== null) {
  fila(clicksTotal, `tocaron el boton de WhatsApp${visitantes ? `  (${pct(clicksTotal, visitantes)})` : ''}`);
}
if (clicksMovil !== null) fila(clicksMovil, 'de esos clics, desde el movil');
if (!(salidasCalendario instanceof Error) && salidasCalendario.length) {
  fila(salidasCalendario.reduce((a, f) => a + Number(f.salidas), 0), 'salieron del calendario hacia la oferta');
}
if (iniciadosVocacional) fila(iniciadosVocacional, 'iniciaron el test vocacional');
if (!(ctasVocacional instanceof Error)) {
  const aCarreras = ctasVocacional
    .filter(f => f.destino === 'carrera' || f.destino === 'inscripcion')
    .reduce((a, f) => a + Number(f.veces), 0);
  fila(aCarreras, 'clicaron una carrera desde el test vocacional');
}
if (visitasTeclab.modal) fila(visitasTeclab.modal, 'abrieron el modal de una carrera de Teclab');
if (visitasTeclab.ficha) fila(visitasTeclab.ficha, 'entraron a la ficha de una carrera de Teclab');
if (!(consultas instanceof Error)) {
  fila(consultas.length, `dejaron el formulario${visitantes ? `  (${pct(consultas.length, visitantes)})` : ''}`);
}

// ── Cierre ──────────────────────────────────────────────────────────────────

for (const aviso of avisos) console.log(`\nAviso: ${aviso}`);

if (!(clicks instanceof Error) && visitas instanceof Error) {
  console.log(`\nNota: las visitas salen de Cloudflare Web Analytics; ${visitas.message}.`);
  if (sinTokenAnalytics) {
    console.log('Se cargan una vez: python3 cloudflare/.local/produccion/cargar-clave-analytics.py');
    console.log('(pide el token por consola, sin mostrarlo) o CF_ANALYTICS_TOKEN en .env.local.');
  }
}

if (fuentesLeidas.length === 0) {
  console.log('\nNo se pudo leer ninguna fuente.');
  process.exit(1);
}
// En una auditoria la falta de una fuente o una discrepancia no puede dar verde.
if (args.includes('--estricto')) {
  const base = fuentesLeidas.includes('d1') && fuentesLeidas.includes('gsc');
  if (!base) process.exitCode = 2;
  else if (avisos.length > 0) process.exitCode = 1;
}
