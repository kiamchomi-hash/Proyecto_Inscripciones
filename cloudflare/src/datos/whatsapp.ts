import { clasificarCanal, type Canal } from '../../../lib/canal-referente.ts';
import { comprobarCupo, fechaClicksDesdeUTC } from './control.ts';
import { leerRelojBase } from './reloj.ts';

/**
 * Contador de clics al botón de WhatsApp del CAU.
 *
 * Es el mismo patrón que `registrarApertura` de `control.ts`: primero el cupo
 * por IP (que además garantiza que la IP nunca se guarde en claro) y después el
 * UPSERT que suma un clic al agregado del día. La tabla no tiene filas por
 * visita: sólo (día, página, móvil, canal).
 *
 * El cupo es más alto que el de las alertas de Telegram a propósito: acá se
 * cuenta todo clic, también los de escritorio, y una persona puede tocar el
 * botón más de una vez mientras compara carreras. Con 60 cada diez minutos por
 * IP sobra para una persona real y frena un lazo.
 */

const MAXIMO_POR_IP = 60;
const VENTANA_SEGUNDOS = 600;

export const SQL_CLICK_WHATSAPP = `
  INSERT INTO whatsapp_clicks(fecha, origen, movil, canal, clicks) VALUES (?1, ?2, ?3, ?4, 1)
  ON CONFLICT (fecha, origen, movil, canal) DO UPDATE SET clicks = whatsapp_clicks.clicks + 1`;

/** UPSERT anterior a la migración 0025: sólo mientras el deploy y la migración se cruzan. */
const SQL_CLICK_WHATSAPP_SIN_CANAL = `
  INSERT INTO whatsapp_clicks(fecha, origen, movil, clicks) VALUES (?1, ?2, ?3, 1)
  ON CONFLICT (fecha, origen, movil) DO UPDATE SET clicks = whatsapp_clicks.clicks + 1`;

/**
 * El origen es el pathname donde se tocó el botón: lo manda el navegador, así
 * que se recorta y se valida. Sin query ni hash, porque si no cada variante de
 * campaña sería una fila distinta y la tabla crecería sin techo.
 */
export function normalizarOrigen(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  // El origen se imprime en `herramientas/leads.mjs`: un control de terminal
  // guardado acá movería la salida de quien corre el informe.
  const sinQuery = valor.split('#')[0].split('?')[0]
    .replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ')
    .trim();
  if (!sinQuery.startsWith('/')) return null;
  return sinQuery.slice(0, 120);
}

/** Misma derivación que `claveHash` de `control.ts`, local para no acoplar módulos. */
async function claveIp(ip: string): Promise<string> {
  if (typeof ip !== 'string') throw new TypeError('IP inválida.');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  return `whatsapp:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Suma un clic. Devuelve `false` cuando el origen no sirve o cuando la IP ya
 * gastó su cupo; en los dos casos la respuesta al navegador sigue siendo 200,
 * porque la telemetría no puede romper la navegación.
 */
export async function registrarClickWhatsapp(
  db: D1Database, origen: unknown, movil: boolean, ip: string, referente?: unknown,
): Promise<boolean> {
  const ruta = normalizarOrigen(origen);
  if (!ruta) return false;
  if (!await comprobarCupo(db, await claveIp(ip), MAXIMO_POR_IP, VENTANA_SEGUNDOS)) return false;
  const dia = fechaClicksDesdeUTC(await leerRelojBase(db));
  const canal = clasificarCanal(referente);
  try {
    await db.prepare(SQL_CLICK_WHATSAPP).bind(dia, ruta, movil ? 1 : 0, canal).run();
  } catch {
    // Si el Worker nuevo llega antes que la migración 0025, la tabla todavía no
    // tiene `canal`: el clic se cuenta igual con la sentencia anterior.
    await db.prepare(SQL_CLICK_WHATSAPP_SIN_CANAL).bind(dia, ruta, movil ? 1 : 0).run();
  }
  return true;
}

export interface ClicksWhatsapp {
  fecha: string;
  origen: string;
  movil: number;
  canal: Canal;
  clicks: number;
}

/** Lectura para el informe de leads: una fila por (día, página, dispositivo, canal). */
export async function leerClicksWhatsapp(db: D1Database, desde: string, hasta: string): Promise<ClicksWhatsapp[]> {
  const fechaValida = (valor: string) => /^\d{4}-\d{2}-\d{2}$/.test(valor)
    && Number.isFinite(Date.parse(`${valor}T00:00:00Z`));
  if (!fechaValida(desde) || !fechaValida(hasta)) throw new TypeError('Fecha inválida.');
  return (await db.prepare(`SELECT fecha, origen, movil, canal, clicks FROM whatsapp_clicks
    WHERE fecha BETWEEN ?1 AND ?2 ORDER BY fecha, clicks DESC, origen, movil, canal`).bind(desde, hasta).all<ClicksWhatsapp>()).results;
}
