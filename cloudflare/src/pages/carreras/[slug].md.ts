import { env } from 'cloudflare:workers';
import type { APIRoute } from 'astro';
import { carreraToSlug } from '@/components/index/types';
import { fichaPublica } from '../../datos/carreras';
import { construirMarkdownCarrera } from '../../entrega/markdown-carrera';
import { destinoRetirada, esCarreraRetirada, esFichaRetirada, esNivelRetirado } from '../../entrega/retiradas';

// La versión markdown de la ficha: `/carreras/<slug>.md`. La convención
// llmstxt.org la pide para que un agente no tenga que leer el HTML.
//
// Se genera en cada pedido, como el sitemap: un alta o una baja se ven sin
// deploy. Las fichas retiradas siguen la misma regla que su HTML: 301 a topykly.
export const GET: APIRoute = async ({ params }) => {
  const slug = params.slug ?? '';
  const carrera = (await fichaPublica(env.DB, slug))?.carrera;

  if (!carrera) {
    if (esCarreraRetirada(slug) || await esFichaRetirada(env.DB, slug)) {
      return new Response(null, {
        status: 301,
        headers: { Location: destinoRetirada(`/carreras/${slug}.md`) },
      });
    }
    return new Response(null, { status: 404 });
  }

  const ruta = `/carreras/${carreraToSlug(carrera)}`;
  // Igual que el HTML: una variante del slug (mayúsculas, guiones bajos) va a
  // la canónica, para no dejar una copia indexable en otra URL.
  if (slug !== carreraToSlug(carrera)) {
    return new Response(null, { status: 308, headers: { Location: `${ruta}.md` } });
  }
  if (esNivelRetirado(carrera.nivel)) {
    return new Response(null, {
      status: 301,
      headers: { Location: destinoRetirada(`${ruta}.md`) },
    });
  }
  const destino = `https://www.siglo21sur.com${ruta}`;
  return new Response(construirMarkdownCarrera(carrera, destino), {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
};
export const ALL: APIRoute = () => new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });

