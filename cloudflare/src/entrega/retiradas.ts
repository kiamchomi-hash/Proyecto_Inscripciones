// Carreras que este dominio ya no ofrece.
//
// Las ocho diplomaturas de Identidad Argentina se sirven en topykly.com desde
// el 26/11/2026 y el CAU no las comercializa. El nivel se trata como fuera de
// la oferta: no entra al catálogo, ni al sitemap, ni al formulario. Sus URLs
// viejas responden 410 en vez de 404, que es lo que le dice a Google que la
// página existió y se retiró, y la saca del índice más rápido.
export const NIVELES_RETIRADOS = new Set(['Identidad Argentina']);

export function esNivelRetirado(nivel: string): boolean {
  return NIVELES_RETIRADOS.has(nivel);
}

/** Fichas retiradas que además ya no están activas en la base. */
export const CARRERAS_RETIRADAS = new Set(['diplomatura-en-oratoria']);

export function esCarreraRetirada(slug: string): boolean {
  return CARRERAS_RETIRADAS.has(slug);
}

/**
 * Renombres del CAU que aterrizaban en una ficha retirada: la URL vieja
 * responde 410 en vez de encadenar un salto hacia una página que este dominio
 * ya no sirve.
 */
export const DESTINOS_RETIRADOS = new Set([
  'diplomatura-en-prevencion-de-fraude-financiero-y-digital',
  'diplomatura-en-mindfulness-liderazgo-personal-y-gestion-de-vinculos',
]);

export function esDestinoRetirado(destino: string): boolean {
  const slug = /^\/carreras\/([^/]+)$/.exec(destino)?.[1];
  return slug ? DESTINOS_RETIRADOS.has(slug) : false;
}
