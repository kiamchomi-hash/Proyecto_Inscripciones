import { env } from 'cloudflare:workers';
import type { APIRoute } from 'astro';
import { carreraToSlug } from '@/components/index/types';
import { carrerasPublicas, carreraPorSlug } from '../../datos/carreras';
import { construirMarkdownCarrera } from '../../entrega/markdown-carrera';
import { esCarreraRetirada, esNivelRetirado } from '../../entrega/retiradas';

// La versión markdown de la ficha: `/carreras/<slug>.md`. La convención
// llmstxt.org la pide para que un agente no tenga que leer el HTML.
//
// Se genera en cada pedido, como el sitemap: un alta o una baja se ven sin
// deploy. Las fichas retiradas siguen la misma regla que su HTML y responden 410.
export const GET: APIRoute = async ({ params }) => {
  const slug = params.slug ?? '';
  const carreras = await carrerasPublicas(env.DB);
  const carrera = carreraPorSlug(carreras, slug);

  if (!carrera) {
    if (esCarreraRetirada(slug)) return new Response(null, { status: 410 });
    return new Response(null, { status: 404 });
  }
  if (esNivelRetirado(carrera.nivel)) return new Response(null, { status: 410 });

  const ruta = `/carreras/${carreraToSlug(carrera)}`;
  const destino = `https://www.siglo21sur.com${ruta}`;
  return new Response(construirMarkdownCarrera(carrera, destino), {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
};
