#!/usr/bin/env node
// Auditoria de contenido contra la base publicada: busca filas publicadas a las que les
// falta algo, para que el desfasaje entre la base y las fuentes reales se note
// solo. Fue lo que no paso con los planes de estudio de Identidad Argentina
// (162 puntos del temario faltantes, descubierto de casualidad).
//
//   npm run auditar
//
// Consulta D1 con las credenciales locales de Cloudflare. Sale con codigo 1 si
// encontro algun problema, 0 si esta limpio.
//
// Importa esCarreraVisible() del modulo real (Node 24 strippea los tipos): si
// manana se agrega una categoria, la auditoria la toma sola.

import { existsSync } from 'node:fs';
import { consultar } from './d1-consulta.mjs';
import { carreraToSlug, esCarreraVisible, getCategoryForCarrera } from '../components/index/types.ts';
import { esCursoTeclab } from '../components/index/teclab.ts';

// D1 guarda los booleanos como 0/1 y el JSON como texto: se normaliza acá.
const json = (valor) => {
  if (typeof valor !== 'string') return valor;
  try { return JSON.parse(valor); } catch { return valor; }
};

const leer = (sql, tabla) => {
  try {
    return consultar(sql);
  } catch (error) {
    console.error(`No se pudo leer ${tabla}: ${String(error.message ?? error).slice(0, 200)}`);
    process.exit(2);
  }
};

// Niveles que sabemos que estan fuera de la oferta a proposito. Cualquier otro
// nivel sin categoria es sospechoso: suele ser un typo al cargar la fila.
const NIVELES_FUERA_DE_OFERTA = new Set([
  'Posgrado',
  'APLV - Extragrado',
  'Certificación',
  'Curso',
]);

// Un plan de estudios mas corto que esto es casi seguro un resumen de relleno,
// no el temario real. Umbral a ojo, ajustable.
const PLAN_MINIMO_CARACTERES = 200;

// Piso de preguntas frecuentes de una ficha de Teclab. Viene del alta: la FAQ es
// lo que atiende a quien llega desde el buscador con una duda concreta, y una
// ficha con 3 preguntas deja esa consulta sin responder. En Siglo 21 no hay
// piso definido, asi que solo se controla Teclab.
const FAQ_MINIMO_PREGUNTAS = 6;

const problemas = [];
const avisos = [];
// Fuentes que no se pudieron leer: un bloque sin revisar no es un bloque limpio.
const sinFuente = [];

function problema(grupo, detalle) {
  problemas.push({ grupo, detalle });
}
function aviso(grupo, detalle) {
  avisos.push({ grupo, detalle });
}

// ── Carreras ────────────────────────────────────────────────────────────────

const carreras = leer(`SELECT id, nombre, prefix, nivel, activa, proximamente, duracion,
    titulo, descripcion, plan_estudios, slides FROM carreras WHERE activa = 1`, 'carreras')
  .map(fila => ({
    ...fila,
    activa: fila.activa === 1,
    proximamente: fila.proximamente === 1,
    slides: json(fila.slides),
  }));

const visibles = carreras.filter(esCarreraVisible);
const ocultas = carreras.filter(c => !esCarreraVisible(c));

// El plan puede venir de dos lados y la ficha se conforma con cualquiera de los
// dos: la columna plan_estudios (texto plano, Teclab e Identidad Argentina) o un
// slide de tipo plan_estudios con materias cargadas. Mismo criterio que el
// hasPlan de components/carreras/career-detail.tsx.
function slideDePlanConMaterias(slides) {
  if (!Array.isArray(slides)) return false;
  return slides.some(s =>
    s?.type === 'plan_estudios' &&
    (s.paginas || []).some(p =>
      [p?.izquierda, p?.derecha].some(lado =>
        (lado?.cuatrimestres || []).some(cu => (cu?.materias || []).length > 0))));
}

for (const c of visibles) {
  const nombre = `#${c.id} ${c.nombre}`;
  const columna = (c.plan_estudios || '').trim();
  const enSlides = slideDePlanConMaterias(c.slides);
  // Una carrera anunciada pero sin inscripcion abierta todavia no tiene por que
  // tener el temario: la universidad no lo publico. Se avisa, no se marca falla.
  // Un curso corto tampoco: no tiene plan de estudios por cuatrimestre, y en su
  // columna plan_estudios va como se cursa, que es mas corto que el umbral.
  const curso = esCursoTeclab(c);
  const categoria = getCategoryForCarrera(c);
  const registrar = c.proximamente || curso ? aviso : problema;
  const sufijo = c.proximamente ? ' (proximamente)' : curso ? ' (curso)' : '';

  if (!columna && !enSlides) {
    registrar('Carreras sin plan de estudios (ni columna ni slide)', nombre + sufijo);
  } else if (columna && !enSlides && columna.length < PLAN_MINIMO_CARACTERES) {
    registrar('Plan de estudios sospechosamente corto', `${nombre}${sufijo} — ${columna.length} caracteres`);
  }

  const slides = Array.isArray(c.slides) ? c.slides : null;
  if (!slides || slides.length === 0) {
    // Convenio y la oferta Teclab arman la ficha desde sus campos, sin slides.
    const tieneModalPropio = categoria === 'teclab_tecnologia' || categoria === 'teclab_gestion';
    if (!tieneModalPropio) {
      // Esta lista es la unica red que queda: hasta el 01/08/2026 habia ademas
      // un aviso por clic (/api/notificar-carrera), que se elimino.
      registrar('Carreras sin slides (la ficha se abre vacia)', nombre + sufijo);
    }
  }

  // La FAQ de la ficha vive en el slide `faq` de `slides` y la lee
  // components/carreras/career-detail.tsx. Se cuentan solo preguntas con sus dos
  // partes cargadas: una entrada a medias no responde nada.
  if (categoria === 'teclab_tecnologia' || categoria === 'teclab_gestion') {
    const faq = slides?.find(s => s?.type === 'faq');
    const preguntas = (faq?.items || []).filter(i => (i?.pregunta || '').trim() && (i?.respuesta || '').trim()).length;
    if (preguntas < FAQ_MINIMO_PREGUNTAS) {
      registrar(`Fichas de Teclab con menos de ${FAQ_MINIMO_PREGUNTAS} preguntas frecuentes`, `${nombre}${sufijo} — ${preguntas}`);
    }
  }

  for (const campo of ['duracion', 'titulo', 'descripcion']) {
    if (!c[campo] || !String(c[campo]).trim()) {
      // Una anunciada puede no tener duracion ni titulo confirmados todavia: la
      // ficha muestra "A confirmar". Queda como aviso para completarla despues.
      const pendiente = c.proximamente && campo !== 'descripcion';
      (pendiente ? aviso : problema)(`Carreras con "${campo}" vacio`, nombre + (pendiente ? sufijo : ''));
    }
  }
}

// Colision de slugs: dos carreras visibles que resuelven a la misma URL. La
// pagina /carreras/[slug] sirve una sola, la otra queda inalcanzable.
const porSlug = new Map();
for (const c of visibles) {
  const slug = carreraToSlug(c);
  if (!porSlug.has(slug)) porSlug.set(slug, []);
  porSlug.get(slug).push(c);
}
for (const [slug, filas] of porSlug) {
  if (filas.length > 1) {
    problema('Slugs de carrera duplicados', `${slug} → ${filas.map(f => `#${f.id}`).join(', ')}`);
  }
}

// Niveles sin categoria que no estan en la lista conocida: typo al cargar.
const nivelesRaros = new Map();
for (const c of ocultas) {
  if (!NIVELES_FUERA_DE_OFERTA.has(c.nivel)) {
    if (!nivelesRaros.has(c.nivel)) nivelesRaros.set(c.nivel, []);
    nivelesRaros.get(c.nivel).push(c.id);
  }
}
for (const [nivel, ids] of nivelesRaros) {
  problema('Nivel desconocido (no se lista en ningun lado)', `"${nivel}" → #${ids.join(', #')}`);
}

// ── Materias ────────────────────────────────────────────────────────────────

let materias = null;
try {
  materias = consultar('SELECT id, label, slug, activa FROM materias WHERE activa = 1')
    .map(fila => ({ ...fila, activa: fila.activa === 1 }));
} catch (error) {
  sinFuente.push({ grupo: 'Materias', detalle: `no se pudieron leer: ${String(error.message ?? error).slice(0, 200)}` });
}
if (!materias) {
  // sin materias no hay nada más que revisar en ese bloque
} else {
  const slugsMateria = new Map();
  for (const m of materias) {
    if (!m.slug || !m.slug.trim()) {
      problema('Materias activas sin slug (van al sitemap rotas)', `#${m.id} ${m.label}`);
      continue;
    }
    if (!slugsMateria.has(m.slug)) slugsMateria.set(m.slug, []);
    slugsMateria.get(m.slug).push(m.id);
  }
  for (const [slug, ids] of slugsMateria) {
    if (ids.length > 1) problema('Slugs de materia duplicados', `${slug} → #${ids.join(', #')}`);
  }
}

// ── Novedades ───────────────────────────────────────────────────────────────

let novedades = null;
try {
  novedades = consultar('SELECT id, titulo, slug, imagen_url, extracto, publicada FROM novedades WHERE publicada = 1')
    .map(fila => ({ ...fila, publicada: fila.publicada === 1 }));
} catch (error) {
  sinFuente.push({ grupo: 'Novedades', detalle: `no se pudieron leer: ${String(error.message ?? error).slice(0, 200)}` });
}
if (!novedades) {
  // sin novedades no hay nada más que revisar en ese bloque
} else {
  const slugsNovedad = new Map();
  for (const n of novedades) {
    const nombre = `#${n.id} ${n.titulo}`;
    if (!n.slug || !n.slug.trim()) {
      aviso('Novedades publicadas sin slug (no tienen articulo propio)', nombre);
    } else {
      if (!slugsNovedad.has(n.slug)) slugsNovedad.set(n.slug, []);
      slugsNovedad.get(n.slug).push(n.id);
    }
    if (!n.imagen_url || !n.imagen_url.trim()) {
      problema('Novedades publicadas sin imagen (tarjeta y cabecera vacias)', nombre);
    }
    // La imagen para compartir no vive en la base: se sirve por convencion de ruta
    // desde generateMetadata. Si falta el archivo, el og:image apunta a un 404 y no
    // hay forma de notarlo desde la base — por eso se chequea el disco.
    if (n.slug && n.slug.trim() && !existsSync(`public/imagenes/og/${n.slug}.jpg`)) {
      problema('Novedades sin imagen para compartir (correr `node herramientas/generar-og.mjs`)', nombre);
    }
    if (!n.extracto || !n.extracto.trim()) {
      aviso('Novedades publicadas sin extracto', nombre);
    }
  }
  for (const [slug, ids] of slugsNovedad) {
    if (ids.length > 1) problema('Slugs de novedad duplicados', `${slug} → #${ids.join(', #')}`);
  }
}

// ── Informe ─────────────────────────────────────────────────────────────────

function imprimir(titulo, lista) {
  if (lista.length === 0) return;
  const grupos = new Map();
  for (const { grupo, detalle } of lista) {
    if (!grupos.has(grupo)) grupos.set(grupo, []);
    grupos.get(grupo).push(detalle);
  }
  console.log(`\n${titulo}`);
  for (const [grupo, detalles] of grupos) {
    console.log(`\n  ${grupo} (${detalles.length})`);
    for (const d of detalles) console.log(`    - ${d}`);
  }
}

console.log(`Carreras activas: ${carreras.length} — visibles ${visibles.length}, fuera de oferta ${ocultas.length}`);
console.log(`Materias activas: ${materias?.length ?? '?'} — Novedades publicadas: ${novedades?.length ?? '?'}`);

imprimir('PROBLEMAS', problemas);
imprimir('SIN FUENTE (no se pudo verificar)', sinFuente);
imprimir('AVISOS (no bloquean)', avisos);

if (problemas.length === 0 && sinFuente.length === 0) {
  console.log('\nSin problemas.');
  process.exit(0);
}
if (problemas.length === 0) {
  // Faltó una fuente: el bloque no se revisó y esto no es un aprobado.
  console.log(`\n${sinFuente.length} fuente(s) sin leer: la auditoría quedó incompleta.`);
  process.exit(2);
}
console.log(`\n${problemas.length} problema(s).`);
process.exit(1);
