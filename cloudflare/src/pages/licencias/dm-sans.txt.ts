import type { APIRoute } from 'astro';
import licencia from '../../assets/OFL-DMSans.txt?raw';
export const GET = () => new Response(licencia, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
export const ALL: APIRoute = () => new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });

