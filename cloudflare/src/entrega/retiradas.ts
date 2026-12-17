// Fichas de la Academia que este dominio ya no sirve.
//
// Las ocho diplomaturas de Identidad Argentina se sirven en topykly.com desde
// el 26/11/2026. El nivel quedó fuera de la oferta: no entra al catálogo, ni al
// sitemap, ni al formulario.
//
// Sus URLs viejas no se dejan en 404: responden 301 hacia la ficha nueva en
// topykly, con el mismo slug. La lista y el destino viven en
// `lib/vigilancia-esperado.ts`, que es lo que prueban el smoke del deploy y el
// vigilante de producción.
import { RETIRADAS, destinoRetirada } from '../../../lib/vigilancia-esperado.ts';
import { carreraToSlug } from '../../../components/index/types.ts';
import type { Tables } from '../../../lib/tipos-datos.ts';

export const NIVELES_RETIRADOS = new Set(['Identidad Argentina']);

export function esNivelRetirado(nivel: string): boolean {
  return NIVELES_RETIRADOS.has(nivel);
}

/** Una ficha de la Academia, por slug. */
export function esCarreraRetirada(slug: string): boolean {
  return RETIRADAS.includes(`/carreras/${slug}`);
}

/**
 * Si el slug pertenece a un nivel retirado pero la ficha no está en la lista
 * pública (el caso normal: el nivel ya no es visible), se busca en la base.
 * Sólo corre cuando la ficha no se encontró, así que no agrega una consulta a
 * las páginas que sí existen.
 */
export async function esFichaRetirada(db: D1Database, slug: string): Promise<boolean> {
  const filas = await db.prepare('SELECT nombre, prefix, nivel FROM carreras WHERE activa = 1')
    .all<Pick<Tables<'carreras'>, 'nombre' | 'prefix' | 'nivel'>>();
  return filas.results.some(fila =>
    esNivelRetirado(fila.nivel) && carreraToSlug(fila) === slug);
}

/**
 * Renombres del CAU que aterrizaban en una ficha retirada: la URL vieja va
 * derecho a topykly, sin encadenar dos saltos.
 */
export const DESTINOS_RETIRADOS = new Set([
  'diplomatura-en-prevencion-de-fraude-financiero-y-digital',
  'diplomatura-en-mindfulness-liderazgo-personal-y-gestion-de-vinculos',
]);

export function esDestinoRetirado(destino: string): boolean {
  // Acepta la variante `.md` (el endpoint markdown de una ficha renombrada):
  // el slug se compara sin la extensión y `destinoRetirada` la conserva.
  const slug = /^\/carreras\/([^/]+?)(?:\.md)?$/.exec(destino)?.[1];
  return slug ? DESTINOS_RETIRADOS.has(slug) : false;
}

export { destinoRetirada };
