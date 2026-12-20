import {
  DESTINOS_VOCACIONAL_CTA, ETAPAS_VOCACIONAL_CTA, EVENTO_VOCACIONAL_CTA,
} from '../../../lib/vocacional-analytics.ts';
import { comprobarCupo, fechaClicksDesdeUTC } from './control.ts';
import { leerRelojBase } from './reloj.ts';
import { testEmbudoValido, type TestEmbudo } from './vocacional-embudo.ts';

/**
 * Clics de salida del test vocacional hacia otras páginas.
 *
 * `vocacional_embudo` dice hasta qué pregunta llegó cada intento; esta tabla
 * dice qué CTA tocó después (ficha, inscripción, WhatsApp, oferta o volver).
 * Mismo patrón que `calendario_salidas`: cupo por IP hasheada y UPSERT por día,
 * test, destino y etapa. Nunca guarda respuestas, carrera ni identificadores.
 */

/** Importado por las pruebas: el tope real del cupo por IP. */
export const MAXIMO_POR_IP = 60;
const VENTANA_SEGUNDOS = 600;

export type DestinoCtaVocacional = (typeof DESTINOS_VOCACIONAL_CTA)[number];
export type EtapaCtaVocacional = (typeof ETAPAS_VOCACIONAL_CTA)[number];

export function destinoCtaValido(valor: unknown): valor is DestinoCtaVocacional {
  return typeof valor === 'string' && (DESTINOS_VOCACIONAL_CTA as readonly string[]).includes(valor);
}

export function etapaCtaValida(valor: unknown): valor is EtapaCtaVocacional {
  return typeof valor === 'string' && (ETAPAS_VOCACIONAL_CTA as readonly string[]).includes(valor);
}

export const SQL_CTA_VOCACIONAL = `
  INSERT INTO vocacional_ctas(fecha, test, destino, etapa, veces) VALUES (?1, ?2, ?3, ?4, 1)
  ON CONFLICT (fecha, test, destino, etapa) DO UPDATE SET veces = vocacional_ctas.veces + 1`;

/** Misma derivación que `claveIp` de `vocacional-embudo.ts`, con prefijo propio. */
async function claveIp(ip: string): Promise<string> {
  if (typeof ip !== 'string') throw new TypeError('IP inválida.');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  return `vocacional-cta:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Suma una CTA. Devuelve `false` cuando el evento, el test, el destino o la
 * etapa no son válidos, o cuando la IP gastó su cupo; la respuesta al navegador
 * sigue siendo 200 porque la medición no puede romper la navegación.
 */
export async function registrarCtaVocacional(
  db: D1Database, evento: unknown, datos: Record<string, unknown>, ip: string,
): Promise<boolean> {
  if (evento !== EVENTO_VOCACIONAL_CTA) return false;
  if (!testEmbudoValido(datos.test) || !destinoCtaValido(datos.destino) || !etapaCtaValida(datos.etapa)) return false;
  if (!await comprobarCupo(db, await claveIp(ip), MAXIMO_POR_IP, VENTANA_SEGUNDOS)) return false;
  const dia = fechaClicksDesdeUTC(await leerRelojBase(db));
  await db.prepare(SQL_CTA_VOCACIONAL).bind(dia, datos.test, datos.destino, datos.etapa).run();
  return true;
}

export interface FilaCtaVocacional {
  fecha: string;
  test: string;
  destino: string;
  etapa: string;
  veces: number;
}

/** Lectura para el informe: una fila por día, test, destino y etapa. */
export async function leerCtasVocacional(
  db: D1Database, desde: string, hasta: string, test?: TestEmbudo,
): Promise<FilaCtaVocacional[]> {
  const fechaValida = (valor: string) => /^\d{4}-\d{2}-\d{2}$/.test(valor)
    && Number.isFinite(Date.parse(`${valor}T00:00:00Z`));
  if (!fechaValida(desde) || !fechaValida(hasta)) throw new TypeError('Fecha inválida.');
  if (test !== undefined && !testEmbudoValido(test)) throw new TypeError('Test inválido.');
  const filtro = test ? 'AND test = ?3' : '';
  const sentencia = `SELECT fecha, test, destino, etapa, veces FROM vocacional_ctas
    WHERE fecha BETWEEN ?1 AND ?2 ${filtro} ORDER BY fecha, test, destino, etapa`;
  const enlace = db.prepare(sentencia);
  return (await (test ? enlace.bind(desde, hasta, test) : enlace.bind(desde, hasta))
    .all<FilaCtaVocacional>()).results;
}
