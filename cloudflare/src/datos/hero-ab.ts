import {
  esHeroAbCasa, esHeroAbMomento, esHeroAbVariante,
  type HeroAbCasa, type HeroAbMomento, type HeroAbVariante,
} from '../../../lib/hero-ab.ts';
import { comprobarCupo, fechaClicksDesdeUTC } from './control.ts';
import { leerRelojBase } from './reloj.ts';

/**
 * Contadores del A/B del formulario en el hero de las fichas de carrera.
 *
 * Mismo patrón que `vocacional_ctas` y `calendario_salidas`: cupo por IP
 * hasheada y UPSERT por día, casa, variante y momento. La IP no se guarda.
 */

/** Cada ficha manda un `visto` y, si hubo envío, un `envio`: 120 sobra para una visita. */
export const MAXIMO_POR_IP = 120;
const VENTANA_SEGUNDOS = 600;

export const SQL_HERO_AB = `
  INSERT INTO hero_ab(fecha, casa, variante, momento, veces) VALUES (?1, ?2, ?3, ?4, 1)
  ON CONFLICT (fecha, casa, variante, momento) DO UPDATE SET veces = hero_ab.veces + 1`;

/** Misma derivación que `claveIp` de `vocacional-ctas.ts`, con prefijo propio. */
async function claveIp(ip: string): Promise<string> {
  if (typeof ip !== 'string') throw new TypeError('IP inválida.');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  return `hero-ab:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Suma un evento. Devuelve `false` cuando la casa, la variante o el momento no
 * son válidos, o cuando la IP gastó su cupo; el endpoint igual responde 200
 * porque la medición no puede romper la ficha.
 */
export async function registrarHeroAb(
  db: D1Database, datos: Record<string, unknown>, ip: string,
): Promise<boolean> {
  if (!esHeroAbCasa(datos.casa) || !esHeroAbVariante(datos.variante) || !esHeroAbMomento(datos.momento)) {
    return false;
  }
  if (!await comprobarCupo(db, await claveIp(ip), MAXIMO_POR_IP, VENTANA_SEGUNDOS)) return false;
  const dia = fechaClicksDesdeUTC(await leerRelojBase(db));
  await db.prepare(SQL_HERO_AB).bind(dia, datos.casa, datos.variante, datos.momento).run();
  return true;
}

export interface FilaHeroAb {
  fecha: string;
  casa: HeroAbCasa;
  variante: HeroAbVariante;
  momento: HeroAbMomento;
  veces: number;
}

/** Lectura para el informe: una fila por día, casa, variante y momento. */
export async function leerHeroAb(db: D1Database, desde: string, hasta: string): Promise<FilaHeroAb[]> {
  const fechaValida = (valor: string) => /^\d{4}-\d{2}-\d{2}$/.test(valor)
    && Number.isFinite(Date.parse(`${valor}T00:00:00Z`));
  if (!fechaValida(desde) || !fechaValida(hasta)) throw new TypeError('Fecha inválida.');
  return (await db.prepare(`SELECT fecha, casa, variante, momento, veces FROM hero_ab
    WHERE fecha BETWEEN ?1 AND ?2 ORDER BY fecha, casa, variante, momento`)
    .bind(desde, hasta).all<FilaHeroAb>()).results;
}
