import type { APIRoute } from 'astro';
import { cotizarFicha } from '../../api/cotizacion-teclab.ts';
import { bindingDb } from '../../api/runtime.ts';

export const prerender = false;
export const POST: APIRoute = ({ request }) => cotizarFicha(request, bindingDb());
export const ALL: APIRoute = () => new Response(null, { status: 405, headers: { Allow: 'POST' } });
