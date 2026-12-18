import { COLUMNAS_CATALOGO, esCarreraVisible } from '../../../components/index/types.ts';
import type { Tables } from '../../../lib/tipos-datos.ts';
import { leerRelojBase } from './reloj.ts';

// Se comparten los contratos puros, sin clientes ni credenciales externos.
export type CarreraCatalogoPublico = Pick<Tables<'carreras'>,
  'id' | 'nombre' | 'nivel' | 'duracion' | 'titulo' | 'modalidad' | 'prefix' |
  'nombre_corto' | 'orden' | 'activa' | 'destacada' | 'nueva' | 'proximamente'>
  & { tieneSlides: boolean };

type Flags = 'activa' | 'destacada' | 'nueva' | 'proximamente' | 'tieneSlides';
type FilaCatalogo = Omit<CarreraCatalogoPublico, Flags> & Record<Flags, number>;

export async function listarCatalogoPublico(db: D1Database): Promise<CarreraCatalogoPublico[]> {
  // COLUMNAS_CATALOGO es una constante del código, nunca texto recibido por API.
  const filas = await db.prepare(`SELECT ${COLUMNAS_CATALOGO},
    CASE WHEN json_type(slides) = 'array' AND json_array_length(slides) > 0 THEN 1 ELSE 0 END AS tieneSlides
    FROM carreras WHERE activa = 1 ORDER BY ifnull(orden, 2147483647), id`).all<FilaCatalogo>();
  return filas.results.filter(esCarreraVisible).map(fila => ({
    ...fila, activa: fila.activa === 1, destacada: fila.destacada === 1,
    nueva: fila.nueva === 1, proximamente: fila.proximamente === 1,
    tieneSlides: fila.tieneSlides === 1,
  }));
}

function idValido(id: unknown): id is number {
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0;
}

// Este acceso es sólo para backend. No autoriza entregar un precio sin lead:
// la validación de casa, vigencia y el registro de consulta pertenecen a la API futura.
export async function leerPrecioPrivado(db: D1Database, carreraId: number, zona?: string | null) {
  if (!idValido(carreraId)) throw new TypeError('ID de carrera inválido.');
  const fila = await db.prepare(`SELECT conceptos, total, nota, vigente_hasta, zonas
    FROM precios_privados WHERE carrera_id = ?1`).bind(carreraId)
    .first<{ conceptos: string; total: string; nota: string | null; vigente_hasta: string; zonas: string | null }>();
  if (!fila) return null;
  const base = {
    conceptos: JSON.parse(fila.conceptos) as unknown[],
    total: fila.total,
    nota: fila.nota,
    vigente_hasta: fila.vigente_hasta,
  };
  if (typeof zona !== 'string' || !zona || !fila.zonas) return base;
  try {
    const bolsas = JSON.parse(fila.zonas) as unknown;
    if (!bolsas || typeof bolsas !== 'object' || Array.isArray(bolsas)) return base;
    const elegida = (bolsas as Record<string, unknown>)[zona];
    if (!elegida || typeof elegida !== 'object' || Array.isArray(elegida)) return base;
    const { conceptos, total, nota, vigente_hasta } = elegida as Record<string, unknown>;
    if (!Array.isArray(conceptos) || typeof total !== 'string' || typeof vigente_hasta !== 'string') return base;
    return {
      conceptos,
      total,
      nota: typeof nota === 'string' ? nota : null,
      vigente_hasta,
    };
  } catch {
    return base;
  }
}

// El tercer parámetro procede exclusivamente del reloj de base en la función de
// abajo. Se exporta el SQL para probar fronteras exactas sin reloj del cliente.
// Una única sentencia arbitra la clave; no hay SELECT previo de la reserva.
export const SQL_RESERVA_MAIL = `
  INSERT INTO reservas_mail_precio(email, carrera_id, reservado_at) VALUES (?1, ?2, ?3)
  ON CONFLICT (email, carrera_id) DO UPDATE SET reservado_at = excluded.reservado_at
  WHERE reservas_mail_precio.reservado_at <= strftime('%Y-%m-%dT%H:%M:%fZ', ?3, '-168 hours')
  RETURNING 1 AS reservado`;

export async function reservarMailPrecio(db: D1Database, email: unknown, carreraId: unknown): Promise<boolean> {
  const correo = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (correo.length < 3 || correo.length > 254 || !idValido(carreraId)) return false;
  const ahora = await leerRelojBase(db);
  const fila = await db.prepare(SQL_RESERVA_MAIL).bind(correo, carreraId, ahora).first();
  // No se libera al fallar SMTP: reservar no significa que el proveedor entregó.
  return fila !== null;
}

/**
 * Devuelve la reserva de 168 h cuando se sabe que no se llamó al proveedor
 * (`sin-configurar`). Nunca se libera al fallar el envío: ahí no se sabe si el
 * proveedor aceptó, y la ventana protege de duplicar el mail.
 */
export async function liberarReservaMailPrecio(db: D1Database, email: unknown, carreraId: unknown): Promise<void> {
  const correo = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!correo || !idValido(carreraId)) return;
  await db.prepare('DELETE FROM reservas_mail_precio WHERE email = ?1 AND carrera_id = ?2')
    .bind(correo, carreraId).run();
}
