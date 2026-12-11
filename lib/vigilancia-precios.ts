// Chequeo de la vigilancia sobre los precios privados (`precios_privados`).
//
// Que los precios queden vencidos unas horas es lo esperado: vencen a la
// medianoche y la corrida diaria de la mañana los renueva. El problema es que
// la corrida falle más de un día seguido, porque el sitio se queda sin precio
// vigente y nadie se entera. Por eso se avisa recién cuando el precio más nuevo
// de una institución lleva más de 24 h vencido.
//
// Función pura, para poder probarla sin base: la ruta de vigilancia trae las
// filas y esto decide si hay que avisar.

/** Más que esto ya no es la corrida de la mañana que todavía no pasó. */
export const HORAS_VENCIDO_TOLERADAS = 24;

const NOMBRES: Record<string, string> = { siglo21: 'Siglo 21', teclab: 'Teclab' };

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const legible = (fecha: string) => fecha.split('-').reverse().join('/');

/**
 * Instante en que el precio deja de estar vigente: el día siguiente a
 * `vigente_hasta` a las 00:00 de Argentina. El país no cambia de huso, así que
 * el desfase fijo de −03:00 alcanza y evita depender del reloj del proceso.
 */
const expiracion = (fecha: string) => Date.parse(`${fecha}T00:00:00-03:00`) + 24 * 3_600_000;

/**
 * Aviso para Telegram si alguna institución tiene todos sus precios vencidos
 * hace más de `HORAS_VENCIDO_TOLERADAS`: se compara el instante, no el día, así
 * que el umbral son 24 h exactas y no «entre 24 y 48».
 */export function preciosVencidos(
  filas: { institucion: string; vigente_hasta: string }[],
  ahora: Date,
): string | null {
  const ultima = new Map<string, string>();
  for (const { institucion, vigente_hasta } of filas) {
    const fecha = vigente_hasta.slice(0, 10);
    if (!FECHA.test(fecha)) continue;
    const previa = ultima.get(institucion);
    if (!previa || fecha > previa) ultima.set(institucion, fecha);
  }

  const tolerancia = HORAS_VENCIDO_TOLERADAS * 3_600_000;
  const vencidas = [...ultima]
    .filter(([, fecha]) => ahora.getTime() - expiracion(fecha) > tolerancia)
    .map(([institucion, fecha]) => `${NOMBRES[institucion.toLowerCase()] ?? institucion} (vigentes hasta el ${legible(fecha)})`);
  if (vencidas.length === 0) return null;

  return `Los precios de ${vencidas.join(' y ')} llevan más de un día vencidos y el sitio no tiene un precio vigente para mostrar. Revisar la corrida diaria de precios.`;
}
