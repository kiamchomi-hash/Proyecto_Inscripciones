/**
 * Retención de las tablas de analítica. Las cuotas por IP acotan cuántas
 * escrituras hace una persona; esto acota cuánto queda guardado con el tiempo.
 * Se corre desde el cron diario del digest, sin una programación nueva.
 */
/** `npm run leads` mira como máximo 62 días; 400 deja margen para el histórico. */
export const RETENCION_ANALITICA_DIAS = 400;
export const RETENCION_CUPOS_DIAS = 1;

export interface ResumenLimpieza {
  retencionDias: number;
  cuposDias: number;
}

export async function limpiarAnalitica(db: D1Database): Promise<ResumenLimpieza> {
  const retencion = `-${RETENCION_ANALITICA_DIAS} days`;
  const cupos = `-${RETENCION_CUPOS_DIAS} day`;

  // Las tablas guardan el día de Argentina; `date('now')` es el de UTC y entre
  // las 21:00 y las 23:59 borraría un día de más.
  await db.batch([
    db.prepare("DELETE FROM career_clicks WHERE fecha < date('now', '-3 hours', ?1)").bind(retencion),
    db.prepare("DELETE FROM whatsapp_clicks WHERE fecha < date('now', '-3 hours', ?1)").bind(retencion),
    db.prepare("DELETE FROM calendario_salidas WHERE fecha < date('now', '-3 hours', ?1)").bind(retencion),
    db.prepare("DELETE FROM vocacional_embudo WHERE fecha < date('now', '-3 hours', ?1)").bind(retencion),
    db.prepare("DELETE FROM vocacional_ctas WHERE fecha < date('now', '-3 hours', ?1)").bind(retencion),
    db.prepare("DELETE FROM hero_ab WHERE fecha < date('now', '-3 hours', ?1)").bind(retencion),
    db.prepare("DELETE FROM teclab_embudo WHERE fecha < date('now', '-3 hours', ?1)").bind(retencion),
    db.prepare("DELETE FROM precio_teclab_ab WHERE fecha < date('now', '-3 hours', ?1)").bind(retencion),
    db.prepare("DELETE FROM form_rate_limits WHERE window_started_at < strftime('%Y-%m-%dT%H:%M:%fZ','now', ?1)").bind(cupos),
  ]);

  return { retencionDias: RETENCION_ANALITICA_DIAS, cuposDias: RETENCION_CUPOS_DIAS };
}
