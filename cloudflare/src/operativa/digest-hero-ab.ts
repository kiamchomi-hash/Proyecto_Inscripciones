import type { HeroAbCasa, HeroAbMomento, HeroAbVariante } from '../../../lib/hero-ab.ts';

/**
 * A/B del formulario en el hero del día, para el resumen diario de Telegram.
 *
 * Es lo mismo que la sección «A/B del formulario en el hero» de `npm run leads`,
 * en corto para leer en el celular: vistas y envíos por casa y variante. Sin
 * actividad no hay mensaje.
 */

export interface FilaHeroAbDia {
  casa: HeroAbCasa;
  variante: HeroAbVariante;
  momento: HeroAbMomento;
  veces: number;
}

export async function leerHeroAbDia(db: D1Database, fecha: string): Promise<FilaHeroAbDia[]> {
  return (await db.prepare(
    'SELECT casa, variante, momento, veces FROM hero_ab WHERE fecha = ?1',
  ).bind(fecha).all<FilaHeroAbDia>()).results;
}

const largo = (fecha: string): string => {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
};

const CASAS = [
  { clave: 'teclab', titulo: 'Teclab' },
  { clave: 'siglo21', titulo: 'Siglo 21' },
] as const;

const VARIANTES = ['a', 'b'] as const;

const porcentaje = (parte: number, total: number): string =>
  total > 0 ? `${((parte / total) * 100).toFixed(1).replace('.', ',')}%` : 'n/d';

const contar = (n: number, singular: string, plural: string): string =>
  `${n} ${n === 1 ? singular : plural}`;

/** `null` si ese día no hubo ninguna vista ni envío medido. */
export function construirDigestHeroAb(fecha: string, filas: FilaHeroAbDia[]): string | null {
  const bloques: string[] = [];
  for (const casa of CASAS) {
    const propias = filas.filter(f => f.casa === casa.clave);
    const suma = (variante: HeroAbVariante, momento: HeroAbMomento) => propias
      .filter(f => f.variante === variante && f.momento === momento)
      .reduce((total, f) => total + f.veces, 0);
    const lineas = VARIANTES.map(variante => {
      const vistas = suma(variante, 'visto');
      const envios = suma(variante, 'envio');
      return `${variante.toUpperCase()}: ${contar(vistas, 'vista', 'vistas')} · `
        + `${contar(envios, 'envío', 'envíos')} (${porcentaje(envios, vistas)})`;
    });
    const hayActividad = VARIANTES.some(variante =>
      suma(variante, 'visto') + suma(variante, 'envio') > 0);
    if (!hayActividad) continue;
    bloques.push([`*${casa.titulo}*`, ...lineas].join('\n'));
  }
  if (bloques.length === 0) return null;
  return `🧪 *A/B del formulario en el hero del ${largo(fecha)}*\n\n${bloques.join('\n\n')}`;
}
