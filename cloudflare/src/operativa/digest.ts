/**
 * Resumen diario de clics de tarjetas.
 *
 * El texto es el mismo contrato: encabezado con la fecha, total, top 10 con
 * medallas y escape de Markdown; y un segundo mensaje sólo si hubo aperturas
 * directas. La fecha por defecto es **ayer** en hora argentina, no el día en
 * curso: el cron corre a las 09:00 y con el día en curso se perdía la noche.
 *
 * «Usuarios activos» no se reimplementó: al dejar
 * la plataforma anterior esa fuente desapareció. Queda como dato opcional que se agrega sólo si
 * hay un lector configurado.
 */

import { construirDigestHeroAb, leerHeroAbDia } from './digest-hero-ab.ts';
import { construirDigestTeclab, leerEmbudoTeclabDia } from './digest-teclab.ts';
import {
  construirDigestVocacionalCalendario, leerVocacionalCalendarioDia,
} from './digest-vocacional-calendario.ts';

export const TOP_N = 10;

export interface FilaClick {
  carrera: string;
  clicks: number;
}

/** `YYYY-MM-DD` de hoy en Buenos Aires, con desplazamiento en días. */
export function fechaArgentina(desplazamiento = 0, ahora: Date = new Date()): string {
  const hoy = ahora.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
  if (desplazamiento === 0) return hoy;
  const [anio, mes, dia] = hoy.split('-').map(Number);
  const base = new Date(Date.UTC(anio, mes - 1, dia));
  base.setUTCDate(base.getUTCDate() + desplazamiento);
  return base.toISOString().slice(0, 10);
}

/** Markdown de Telegram: los nombres de carrera traen paréntesis y guiones. */
const escapar = (texto: string): string => texto.replace(/([\\_*\[\]`])/g, '\\$1');

const largo = (fecha: string): string => {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
};

export function construirDigest(fecha: string, filas: FilaClick[]): string {
  const total = filas.reduce((suma, fila) => suma + fila.clicks, 0);
  const encabezado = `📊 *Resumen del ${largo(fecha)}*`;
  if (!total) return `${encabezado}\n\nSin aperturas de tarjetas ese día.`;

  const apertura = total === 1 ? 'apertura' : 'aperturas';
  const carrera = filas.length === 1 ? 'carrera' : 'carreras';
  const top = filas.slice(0, TOP_N).map((fila, i) => {
    const medalla = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
    return `${medalla} ${escapar(fila.carrera)} — *${fila.clicks}*`;
  }).join('\n');
  const resto = filas.length > TOP_N ? `\n\n_y ${filas.length - TOP_N} carreras más_` : '';
  return `${encabezado}\n\n👆 *${total}* ${apertura} desde tarjetas en *${filas.length}* ${carrera}\n\n${top}${resto}`;
}

export function construirDigestDirectas(fecha: string, filas: FilaClick[]): string {
  const total = filas.reduce((suma, fila) => suma + fila.clicks, 0);
  const apertura = total === 1 ? 'apertura directa' : 'aperturas directas';
  const carrera = filas.length === 1 ? 'carrera' : 'carreras';
  const encabezado = `📊 *Aperturas directas del ${largo(fecha)}*`;
  // Telegram corta en 4096 caracteres: sin tope, un día con muchas carreras
  // distintas hacía fallar el mensaje entero (400, sin reintento).
  const visibles = filas.slice(0, TOP_N);
  const lista = visibles.map((fila, i) => `${i + 1}. ${escapar(fila.carrera)} — *${fila.clicks}*`).join('\n');
  const resto = filas.length > TOP_N ? `\n\n_y ${filas.length - TOP_N} carreras más_` : '';
  return `${encabezado}\n\n🔗 *${total}* ${apertura} en *${filas.length}* ${carrera}\n\n${lista}${resto}`;
}

export interface ResultadoDigest {
  fecha: string;
  carreras: number;
  directas: number;
  enviados: number;
  usuariosActivos: number | null;
  /** Si salió el mensaje del recorrido de Teclab. */
  teclab: boolean;
  /** Si salió el mensaje del test vocacional y el calendario. */
  vocacionalCalendario: boolean;
  /** Si salió el mensaje del A/B del formulario en el hero. */
  heroAb: boolean;
  /** Todos los bloques aplicables quedaron enviados (ahora o antes). */
  completo: boolean;
}

export interface DependenciasDigest {
  db: D1Database;
  telegram: (texto: string) => Promise<string>;
  /** Opcional: sin lector, la línea de usuarios activos no se envía. */
  usuariosActivos?: (fecha: string) => Promise<number>;
  /** Sólo para reenviar un día puntual o probar la frontera. */
  fecha?: string;
}

async function leerClicks(db: D1Database, fecha: string, origen: 'modal' | 'directa'): Promise<FilaClick[]> {
  const filas = await db.prepare(
    'SELECT carrera, clicks FROM career_clicks WHERE fecha = ?1 AND origen = ?2 ORDER BY clicks DESC',
  ).bind(fecha, origen).all<FilaClick>();
  return filas.results;
}

export async function enviarDigest({ db, telegram, usuariosActivos, fecha }: DependenciasDigest): Promise<ResultadoDigest> {
  const dia = fecha ?? fechaArgentina(-1);
  const [modales, directas] = await Promise.all([
    leerClicks(db, dia, 'modal'),
    leerClicks(db, dia, 'directa'),
  ]);

  let enviados = 0;
  let completo = true;
  const enviarBloque = async (bloque: string, texto: string | null | undefined): Promise<boolean> => {
    if (!texto) return true;
    const ya = await db.prepare('SELECT 1 AS enviado FROM digest_envios WHERE fecha = ?1 AND bloque = ?2')
      .bind(dia, bloque).first();
    if (ya) return true;
    if (await telegram(texto) !== 'enviado') {
      completo = false;
      return false;
    }
    await db.prepare('INSERT OR IGNORE INTO digest_envios(fecha, bloque) VALUES (?1, ?2)')
      .bind(dia, bloque).run();
    enviados += 1;
    return true;
  };

  await enviarBloque('modales', construirDigest(dia, modales));
  await enviarBloque('directas', directas.length > 0 ? construirDigestDirectas(dia, directas) : null);

  // El recorrido de Teclab va en su propio mensaje. Si la tabla falla, el resto
  // del resumen sale igual: es un agregado, no la razón del cron.
  let teclab = false;
  try {
    const texto = construirDigestTeclab(dia, await leerEmbudoTeclabDia(db, dia));
    if (texto) teclab = await enviarBloque('teclab', texto);
  } catch (error) {
    console.error('[digest] Recorrido de Teclab', { code: error instanceof Error ? error.name : 'desconocido' });
  }

  // Test vocacional y calendario: otro mensaje aparte. Si falla, el resumen
  // de siempre sale igual.
  let vocacionalCalendario = false;
  try {
    const texto = construirDigestVocacionalCalendario(
      dia, await leerVocacionalCalendarioDia(db, dia),
    );
    if (texto) vocacionalCalendario = await enviarBloque('vocacional-calendario', texto);
  } catch (error) {
    console.error('[digest] Test vocacional y calendario', {
      code: error instanceof Error ? error.name : 'desconocido',
    });
  }

  // A/B del formulario en el hero: otro mensaje aparte, con vistas y envíos
  // por casa y variante. Si falla, el resumen de siempre sale igual.
  let heroAb = false;
  try {
    const texto = construirDigestHeroAb(dia, await leerHeroAbDia(db, dia));
    if (texto) heroAb = await enviarBloque('hero-ab', texto);
  } catch (error) {
    console.error('[digest] A/B del formulario en el hero', {
      code: error instanceof Error ? error.name : 'desconocido',
    });
  }

  let activos: number | null = null;
  if (usuariosActivos) {
    try { activos = await usuariosActivos(dia); } catch { activos = null; }
    if (activos !== null) {
      await enviarBloque('usuarios', `Usuarios activos del ${largo(dia)}: ${activos}.`);
    }
  }

  return {
    fecha: dia, carreras: modales.length, directas: directas.length,
    enviados, usuariosActivos: activos, teclab, vocacionalCalendario, heroAb, completo,
  };
}
