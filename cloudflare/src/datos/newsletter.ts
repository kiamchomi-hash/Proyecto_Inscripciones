import { EMAIL_VALIDO } from '../../../components/formularios/casas.ts';

/**
 * Alta y renovación de una suscripción al newsletter, con la misma semántica que
 * el upsert del sitio vigente: conflicto por `email,carrera_id`, la repetición
 * renueva (`activo`, `consentimiento_at`) en vez de duplicar, y sin carrera queda
 * una general por mail (en SQLite, `ifnull(carrera_id, 0)` unifica los NULL).
 *
 * No es un efecto externo: se escribe en la misma base. El outbox lo usa como
 * intención durable para que un fallo no pierda el consentimiento.
 */

export interface AltaNewsletter {
  email: string;
  carrera: { id: number; nombre: string } | null;
  /** Instante del consentimiento; por defecto, el reloj de la base. */
  ahora?: string;
}

export const SQL_SUSCRIBIR = `
  INSERT INTO suscripciones_newsletter(id, email, carrera_id, carrera_nombre, activo,
    consentimiento_at, baja_token, baja_token_expira_at, baja_token_legacy_hasta)
  VALUES (?1, ?2, ?3, ?4, 1, COALESCE(?5, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    ?6, strftime('%Y-%m-%dT%H:%M:%fZ', COALESCE(?5, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), '+90 days'), NULL)
  ON CONFLICT(email, ifnull(carrera_id, 0)) DO UPDATE SET
    activo = 1,
    consentimiento_at = excluded.consentimiento_at,
    carrera_nombre = excluded.carrera_nombre,
    updated_at = excluded.consentimiento_at,
    baja_token = excluded.baja_token,
    baja_token_expira_at = excluded.baja_token_expira_at,
    baja_token_legacy_hasta = NULL
  RETURNING id`;

const UUID_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_BAJA = /^[0-9a-f]{32}$/;
const nuevoTokenBaja = () => crypto.randomUUID().replaceAll('-', '');

/** El mail, en minúsculas y sin espacios: así lo guarda y lo busca el cron. */
function correo(valor: unknown): string {
  const email = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
  // Frontera de persistencia: aunque los formularios ya validan, una fila vieja
  // importada o un llamador nuevo no puede llevar CRLF hasta `to`/`List-Unsubscribe`.
  if (email.length < 3 || email.length > 254 || !EMAIL_VALIDO.test(email)) {
    throw new TypeError('Mail inválido.');
  }
  return email;
}

/** Devuelve el `id` de la suscripción (el de la baja del mail). */
export async function suscribirNewsletter(db: D1Database, alta: AltaNewsletter): Promise<string> {
  const email = correo(alta.email);
  const carreraId = alta.carrera === null ? null : alta.carrera.id;
  if (carreraId !== null && (!Number.isSafeInteger(carreraId) || carreraId < 1)) {
    throw new TypeError('Carrera inválida.');
  }
  const id = crypto.randomUUID();
  const fila = await db.prepare(SQL_SUSCRIBIR)
    .bind(id, email, carreraId, alta.carrera?.nombre ?? null, alta.ahora ?? null, nuevoTokenBaja())
    .first<{ id: string }>();
  if (!fila) throw new Error('No se pudo guardar la suscripción.');
  return fila.id;
}

/**
 * Token de baja vigente de una suscripción. Si falta o venció (90 días), se
 * rota antes de armar el enlace; el token anterior deja de servir.
 */
export async function tokenDeBaja(db: D1Database, id: string, ahora?: string): Promise<string> {
  if (typeof id !== 'string' || !UUID_ID.test(id)) throw new TypeError('ID de suscripción inválido.');
  const fila = await db.prepare(`SELECT baja_token, baja_token_expira_at,
    CASE WHEN ?2 IS NOT NULL THEN baja_token_expira_at >= ?2
         ELSE baja_token_expira_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now') END AS vigente
    FROM suscripciones_newsletter WHERE id = ?1`)
    .bind(id.toLowerCase(), ahora ?? null)
    .first<{ baja_token: string | null; vigente: number | null }>();
  if (!fila) throw new Error('No se pudo preparar la baja.');
  if (fila.baja_token && TOKEN_BAJA.test(fila.baja_token) && fila.vigente === 1) return fila.baja_token;
  const token = nuevoTokenBaja();
  await db.prepare(`UPDATE suscripciones_newsletter
    SET baja_token = ?2,
        baja_token_expira_at = strftime('%Y-%m-%dT%H:%M:%fZ', COALESCE(?3, 'now'), '+90 days'),
        baja_token_legacy_hasta = NULL
    WHERE id = ?1`).bind(id.toLowerCase(), token, ahora ?? null).run();
  return token;
}

/**
 * Id de baja para cualquier correo, aunque la persona no se haya suscripto.
 * Crea una fila general inactiva: da un enlace que funciona de verdad sin
 * convertir a quien pidió un precio en suscriptor de novedades. Si ya existe
 * la fila general, devuelve su id sin tocar el `activo`.
 */
export async function idParaBaja(db: D1Database, email: string): Promise<string> {
  const correoNormalizado = correo(email);
  const id = crypto.randomUUID();
  const fila = await db.prepare(`
    INSERT INTO suscripciones_newsletter(id, email, carrera_id, carrera_nombre, activo,
      baja_token, baja_token_expira_at, baja_token_legacy_hasta)
    VALUES (?1, ?2, NULL, NULL, 0, ?3, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+90 days'), NULL)
    ON CONFLICT(email, ifnull(carrera_id, 0)) DO UPDATE SET id = suscripciones_newsletter.id
    RETURNING id`)
    .bind(id, correoNormalizado, nuevoTokenBaja()).first<{ id: string }>();
  if (!fila) throw new Error('No se pudo preparar la baja del correo.');
  return fila.id;
}

/**
 * Baja de un clic: el cron lee `activo`, así que la baja no borra la fila.
 * Apaga todas las filas del correo, no sólo la del id: conviven la general y
 * una por carrera, y la que decide el envío es la de carrera. El enlace del
 * mail puede traer el id de la general, así que mirar sólo ese id dejaba la
 * suscripción viva.
 */
export async function darDeBaja(db: D1Database, id: unknown, token?: unknown): Promise<boolean> {
  if (typeof id !== 'string' || !UUID_ID.test(id)) {
    throw new TypeError('ID de suscripción inválido.');
  }
  if (token !== undefined && (typeof token !== 'string' || !TOKEN_BAJA.test(token))) {
    throw new TypeError('Token de baja inválido.');
  }
  const fila = await db.prepare(`SELECT email FROM suscripciones_newsletter
    WHERE id = ?1 AND (
      (?2 IS NOT NULL AND baja_token = ?2
        AND baja_token_expira_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      OR (?2 IS NULL AND baja_token_legacy_hasta IS NOT NULL
        AND baja_token_legacy_hasta >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    )`).bind(id.toLowerCase(), token ?? null).first<{ email: string }>();
  if (!fila) return false;
  const resultado = await db.prepare(`UPDATE suscripciones_newsletter SET activo = 0,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE email = ?1 RETURNING id`).bind(fila.email).first();
  return resultado !== null;
}
