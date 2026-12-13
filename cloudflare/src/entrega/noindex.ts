export const CARRERAS_NO_INDEXADAS = new Set([
  '/carreras/tecnicatura-en-marketing-y-publicidad-digital',
  '/carreras/tecnicatura-en-relaciones-laborales',
  '/carreras/tecnicatura-en-gestion-contable-e-impositiva',
  '/carreras/tecnicatura-en-redes-informaticas-y-telecomunicaciones',
  // 13/12/2026: las de Siglo 21 que comparten carrera con Teclab. La ficha
  // ofrece la otra casa con «Prefiero esta carrera en…».
  '/carreras/siglo-21-video-juegos',
  '/carreras/tecnicatura-en-higiene-y-seguridad-laboral',
  '/carreras/tecnicatura-en-direccion-de-protocolo-organizacion-de-eventos-y-rrpp',
]);

export function robotsCarrera(ruta: string): string | undefined {
  return CARRERAS_NO_INDEXADAS.has(ruta) ? 'noindex, follow' : undefined;
}
