/**
 * Experimento independiente del A/B del formulario del hero: el CTA de precio
 * conserva su presentación actual (control) o se destaca, con reparto 50/50.
 */
export const PRECIO_TECLAB_AB_COOKIE = 'cau_precio_teclab_ab';
export const PRECIO_TECLAB_AB_DIAS = 30;
export const PRECIO_TECLAB_AB_UMBRAL = 0.5;
export const PRECIO_TECLAB_AB_EVENTO = 'precio-teclab-ab';
export const PRECIO_TECLAB_AB_VARIANTES = ['control', 'destacado'] as const;
export const PRECIO_TECLAB_AB_EVENTOS = [
  'asignado', 'precio-visto', 'precio-clic', 'precio-solicitado', 'abandono',
] as const;

export type VariantePrecioTeclabAb = (typeof PRECIO_TECLAB_AB_VARIANTES)[number];
export type EventoPrecioTeclabAb = (typeof PRECIO_TECLAB_AB_EVENTOS)[number];

export const esVariantePrecioTeclabAb = (valor: unknown): valor is VariantePrecioTeclabAb =>
  typeof valor === 'string' && (PRECIO_TECLAB_AB_VARIANTES as readonly string[]).includes(valor);

export const esEventoPrecioTeclabAb = (valor: unknown): valor is EventoPrecioTeclabAb =>
  typeof valor === 'string' && (PRECIO_TECLAB_AB_EVENTOS as readonly string[]).includes(valor);

export function variantePrecioTeclabAbAleatoria(aleatorio: number): VariantePrecioTeclabAb {
  if (!Number.isFinite(aleatorio) || aleatorio < 0 || aleatorio >= 1) {
    throw new TypeError('Número aleatorio inválido.');
  }
  return aleatorio < PRECIO_TECLAB_AB_UMBRAL ? 'control' : 'destacado';
}

/** La asignación persistida en el `<head>`; en SSR o si falla el script, null. */
export function variantePrecioTeclabAbActual(): VariantePrecioTeclabAb | null {
  if (typeof document === 'undefined') return null;
  const valor = document.documentElement?.dataset?.precioTeclabAb;
  return esVariantePrecioTeclabAb(valor) ? valor : null;
}

export const EVENTO_PRECIO_TECLAB_SOLICITADO = 'cau:precio-teclab-solicitado';
