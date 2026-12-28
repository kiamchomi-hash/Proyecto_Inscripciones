// Financiación de Teclab: lo que muestra el Simulador de Precios del Portal
// Administrativo, vuelto datos. Es la única fuente del sitio y la usa «Ver
// precio» (las opciones generales). La autoinscripción ya no pregunta banco ni
// tarjeta: el portal del alumno los toma solo.
//
// Fuente: Simulador de Precios del Portal Administrativo, relevado el
// 19/12/2026. Visa y Mastercard de Galicia, Nación, Santander, BBVA y Macro, y
// American Express de Galicia y Santander dan 3, 6 y 7 cuotas sin interés;
// Naranja X, 6 cuotas sin interés y Plan Z, y Visa de Naranja X, 3 y 6 sin
// interés. El resto de las tarjetas mantiene 3 cuotas con 7,41% de interés
// (CFT 53,95%) y 6 cuotas con 12,99% (CFT 52,96%), y Sucrédito sólo 3 cuotas.
// La suscripción en efectivo es en 6 cuotas con un gasto administrativo
// (total 25% mayor). Los mismos datos alimentan al bot y al buscador desde
// ventas/fuentes/teclab/conocimiento-hermes/financiacion_teclab.json. Si
// cambia cualquiera de las dos fuentes, se actualizan los dos lados.
//
// Autocontenido a propósito: sin imports, para que lo puedan importar los
// componentes del navegador sin arrastrar nada más.

const RESTO = { tres: { interes: 7.41, cft: 53.95 }, seis: { interes: 12.99, cft: 52.96 } };
const CUOTAS_SIN_INTERES_MAX = 7;

const porcentaje = (valor: number) =>
  `${valor.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

const condicionTasa = (tasa: { interes: number; cft: number }) =>
  `${porcentaje(tasa.interes)} de interés, CFT ${porcentaje(tasa.cft)}`;

/** "$ 1.007.500,00" → 1007500. null si no es un importe. */
function importe(texto: string): number | null {
  // Sólo el formato con que la base guarda los totales: "$ 1.234,56". Un
  // texto con números sueltos ("a confirmar 2026") o un negativo no es un total.
  const partes = /^\s*\$\s?(\d{1,3}(?:\.\d{3})*)(?:,(\d{1,2}))?\s*$/.exec(texto);
  if (!partes) return null;
  const valor = Number(`${partes[1].replace(/\./g, '')}.${partes[2] ?? '0'}`);
  return valor > 0 ? valor : null;
}

const pesos = (valor: number) => `$ ${Math.round(valor).toLocaleString('es-AR')}`;

export interface RangoCuotas {
  desde: string;
  hasta: string;
  /** El CFT más alto de las 6 cuotas: la normativa lo pide visible. */
  cftMaximo: string;
}

/**
 * Lo que sale cada cuota con tarjeta, de la más barata a la más cara. La más
 * barata son las 7 cuotas sin interés de Visa/Mastercard de Galicia, Nación,
 * Santander, BBVA y Macro o de American Express de Galicia y Santander
 * (total / 7); la más cara, las 6 cuotas del resto de los bancos con el interés
 * del 12,99% sobre el total. Contra el simulador del portal:
 * 616.586,78 × 1,1299 = 696.681,40, igual a su total financiado.
 */
export function rangoCuotas(total: string): RangoCuotas | null {
  const valor = importe(total);
  if (valor === null) return null;
  return {
    desde: pesos(valor / CUOTAS_SIN_INTERES_MAX),
    hasta: pesos((valor * (1 + RESTO.seis.interes / 100)) / 6),
    cftMaximo: porcentaje(RESTO.seis.cft),
  };
}

export interface LineaFinanciacion {
  medio: string;
  detalle: string;
}

export type ConceptoFicha = { centavos: number; descuento: number | null };
export type CotizacionFicha = { conceptos: ConceptoFicha[]; vigenteHasta: string };

type Plan = {
  etiqueta: string;
  cuotas: number;
  total: number;
  cft?: number;
  cargo?: number;
};

/** El importe ya incluye los descuentos de la zona. Todos los totales se
 * mantienen en centavos; se redondea sólo al presentar cada cuota. */
export function mediosFicha(total: number, completo: boolean, carrera: string, zona: string, vigenteHasta: string) {
  const medios: { nombre: string; planes: Plan[] }[] = [];
  // Los planes no se renuevan con el arancel. Cada relevamiento debe validar
  // carrera, vigencia, zona y alcance antes de habilitar sus opciones.
  if (carrera !== 'tecnicatura-superior-en-programacion' || vigenteHasta !== '2026-12-27') return medios;
  const sinInteres = (cuotas: number): Plan => ({
    etiqueta: cuotas === 1 ? '1 pago' : `${cuotas} cuotas`, cuotas, total, cft: 0,
  });
  const conInteres = (cuotas: 3 | 6): Plan => {
    const tasa = cuotas === 3 ? RESTO.tres : RESTO.seis;
    return { etiqueta: `${cuotas} cuotas`, cuotas, total: Math.round(total * (1 + tasa.interes / 100)), cft: tasa.cft };
  };
  for (const tarjeta of ['Visa', 'Mastercard']) {
    medios.push({ nombre: `${tarjeta} · Banco Galicia`, planes: (completo ? [1, 3, 6, 7] : [1, 3]).map(sinInteres) });
  }
  medios.push({ nombre: 'American Express · Banco Galicia', planes: [sinInteres(1)] });
  const naranja = completo ? [1, 6, 8] : [1];
  medios.push({ nombre: 'Naranja X', planes: [...naranja.map(sinInteres), { etiqueta: 'Plan Z', cuotas: 0, total }] });
  medios.push({ nombre: 'Visa · Otro banco', planes: [sinInteres(1), conInteres(3), ...(completo ? [conInteres(6)] : [])] });
  // Las dos modalidades de suscripción se verificaron sólo en esta franja.
  if (zona === 'conurbano') {
    const cuotas = completo ? 6 : 3;
    const cargo = Math.round(total / 4);
    medios.push({ nombre: 'Suscripción', planes: [
      { etiqueta: 'Cargo aparte', cuotas, total: total + cargo, cargo },
      { etiqueta: 'Cargo incluido', cuotas, total: total + cargo, cargo: 0 },
    ] });
  }
  return medios;
}

/**
 * Las opciones generales, una línea por medio. El CFT va siempre al lado del
 * interés: la normativa de publicidad de financiación lo exige visible cuando
 * se anuncian cuotas con interés.
 */
export function financiacionGeneral(): LineaFinanciacion[] {
  return [
    { medio: 'Cualquier tarjeta', detalle: '1 pago sin recargo' },
    { medio: 'Naranja X', detalle: '6 cuotas sin interés o Plan Z' },
    { medio: 'Visa y Mastercard', detalle: 'Galicia, Nación, Santander, BBVA y Macro. 3, 6 y 7 cuotas sin interés; Visa de Naranja X, 3 y 6 cuotas sin interés' },
    { medio: 'American Express', detalle: 'Galicia y Santander. 3, 6 y 7 cuotas sin interés' },
    { medio: 'Otros bancos', detalle: `Visa, Mastercard, American Express, Cabal, Diners y Argencard. 3 cuotas: ${condicionTasa(RESTO.tres)}; 6 cuotas: ${condicionTasa(RESTO.seis)}` },
    { medio: 'Sucrédito', detalle: `3 cuotas: ${condicionTasa(RESTO.tres)}` },
    { medio: 'Sólo 1 pago', detalle: 'American Express de Patagonia, Macro o Reba' },
  ];
}
