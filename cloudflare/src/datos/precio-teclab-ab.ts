import {
  esEventoPrecioTeclabAb, esVariantePrecioTeclabAb,
} from '../../../lib/precio-teclab-ab.ts';
import { comprobarCupo, fechaClicksDesdeUTC } from './control.ts';
import { leerRelojBase } from './reloj.ts';

/** El cliente genera cinco eventos por carga; se frena abuso sin registrar IP. */
export const MAXIMO_POR_IP = 240;
const VENTANA_SEGUNDOS = 600;

export const SQL_PRECIO_TECLAB_AB = `
  INSERT INTO precio_teclab_ab(fecha, carrera, variante, evento, movil, veces)
  VALUES (?1, ?2, ?3, ?4, ?5, 1)
  ON CONFLICT (fecha, carrera, variante, evento, movil)
  DO UPDATE SET veces = precio_teclab_ab.veces + 1`;

async function claveIp(ip: string): Promise<string> {
  if (typeof ip !== 'string') throw new TypeError('IP inválida.');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  return `precio-teclab-ab:${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

export interface DatosPrecioTeclabAb {
  carrera: string;
  variante: string;
  evento: string;
  movil: number;
}

/** Sólo guarda agregados cerrados; los campos personales o desconocidos se ignoran. */
export async function registrarPrecioTeclabAb(
  db: D1Database, datos: Record<string, unknown>, ip: string,
): Promise<boolean> {
  if (typeof datos.carrera !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(datos.carrera) || datos.carrera.length > 120) return false;
  if (!esVariantePrecioTeclabAb(datos.variante) || !esEventoPrecioTeclabAb(datos.evento)) return false;
  if (datos.movil !== 0 && datos.movil !== 1) return false;
  if (!await comprobarCupo(db, await claveIp(ip), MAXIMO_POR_IP, VENTANA_SEGUNDOS)) return false;
  const dia = fechaClicksDesdeUTC(await leerRelojBase(db));
  await db.prepare(SQL_PRECIO_TECLAB_AB)
    .bind(dia, datos.carrera, datos.variante, datos.evento, datos.movil).run();
  return true;
}
