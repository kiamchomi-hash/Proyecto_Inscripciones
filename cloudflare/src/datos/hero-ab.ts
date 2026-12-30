import {
  type HeroAbCasa, type HeroAbMomento, type HeroAbVariante,
} from '../../../lib/hero-ab.ts';

/**
 * Lectura de los agregados históricos del A/B del formulario en el hero.
 * No se registran eventos nuevos desde que el experimento se cerró.
 */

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
