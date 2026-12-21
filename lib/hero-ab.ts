// Contrato compartido del test A/B del formulario en el hero de las fichas de
// carrera. La asignación se hace en la cookie `cau_hero_ab` (30 días) con un
// script inline en el `<head>`; el HTML de la ficha es el mismo para todos
// porque el borde lo cachea, y la variante se elige en el navegador.
//
// El servidor guarda sólo agregados por día, casa, variante y momento; nunca
// la visita, el navegador ni la carrera. La lista de valores vive acá y la
// copia el CHECK de `cloudflare/migrations/0027_hero_ab.sql`.

export const HERO_AB_COOKIE = 'cau_hero_ab';
export const HERO_AB_DIAS = 30;
export const HERO_AB_EVENTO = 'hero-ab';
export const HERO_AB_CASAS = ['siglo21', 'teclab'] as const;
export const HERO_AB_VARIANTES = ['a', 'b'] as const;
export const HERO_AB_MOMENTOS = ['visto', 'envio'] as const;

export type HeroAbCasa = (typeof HERO_AB_CASAS)[number];
export type HeroAbVariante = (typeof HERO_AB_VARIANTES)[number];
export type HeroAbMomento = (typeof HERO_AB_MOMENTOS)[number];

export const esHeroAbCasa = (valor: unknown): valor is HeroAbCasa =>
  typeof valor === 'string' && (HERO_AB_CASAS as readonly string[]).includes(valor);

export const esHeroAbVariante = (valor: unknown): valor is HeroAbVariante =>
  typeof valor === 'string' && (HERO_AB_VARIANTES as readonly string[]).includes(valor);

export const esHeroAbMomento = (valor: unknown): valor is HeroAbMomento =>
  typeof valor === 'string' && (HERO_AB_MOMENTOS as readonly string[]).includes(valor);

/**
 * La variante que el script del `<head>` dejó en `<html data-hero-ab="…">`.
 * Devuelve `null` si el documento todavía no la fijó (por ejemplo, en el
 * servidor o en una prueba): quien llama no manda nada y no inventa `a`.
 */
export function varianteHeroAbActual(): HeroAbVariante | null {
  if (typeof document === 'undefined') return null;
  const valor = document.documentElement?.dataset?.heroAb;
  return esHeroAbVariante(valor) ? valor : null;
}
