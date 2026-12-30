// Tipos conservados para leer los agregados históricos del experimento cerrado.
// La migración y la tabla se mantienen para no borrar esos datos.
export const HERO_AB_CASAS = ['siglo21', 'teclab'] as const;
export const HERO_AB_VARIANTES = ['a', 'b'] as const;
export const HERO_AB_MOMENTOS = ['visto', 'envio'] as const;

export type HeroAbCasa = (typeof HERO_AB_CASAS)[number];
export type HeroAbVariante = (typeof HERO_AB_VARIANTES)[number];
export type HeroAbMomento = (typeof HERO_AB_MOMENTOS)[number];
