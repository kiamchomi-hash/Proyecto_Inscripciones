import { esIdSuscripcion, esTokenBaja } from '@/components/formularios/mail-precio';
import { darDeBaja } from '../datos/newsletter.ts';

// Paridad del POST Next: el UUID es una capacidad opaca, no se consulta email.
// GET jamás escribe. Query prevalece sobre cuerpo, incluso si está vacía.

/** El formulario de baja manda sólo el UUID: 4 KB sobra. */
const MAXIMO_CUERPO = 4 * 1024;

/** FormData del cuerpo, o 'excedido' si pasa el tope: nunca se lee sin límite. */
async function cuerpoLimitado(request: Request, maximo: number): Promise<FormData | 'excedido' | null> {
  if (!request.body) return null;
  const partes: Uint8Array[] = [];
  let total = 0;
  for await (const trozo of request.body as unknown as AsyncIterable<Uint8Array>) {
    total += trozo.byteLength;
    if (total > maximo) return 'excedido';
    partes.push(trozo);
  }
  const union = new Uint8Array(total);
  let desplazamiento = 0;
  for (const parte of partes) { union.set(parte, desplazamiento); desplazamiento += parte.byteLength; }
  const tipo = request.headers.get('content-type');
  if (!tipo) return null;
  try {
    return await new Request('https://local.invalid/', {
      method: 'POST', headers: { 'Content-Type': tipo }, body: union,
    }).formData();
  } catch {
    return null;
  }
}
export async function manejarBaja(request: Request, db: D1Database | null): Promise<Response> {
  const parametros = new URL(request.url).searchParams;
  const enQuery = parametros.get('id');
  const tokenQuery = parametros.get('token');
  const desdeFormulario = !enQuery;
  let id: unknown = enQuery;
  let token: unknown = tokenQuery ?? undefined;
  if (enQuery === null) {
    const declarado = request.headers.get('content-length');
    if (declarado !== null && Number(declarado) > MAXIMO_CUERPO) {
      return Response.json({ error: 'Solicitud inválida' }, { status: 413 });
    }
    // Sin `content-length` (cuerpo chunked) el tope se aplica leyendo el stream.
    const cuerpo = await cuerpoLimitado(request, MAXIMO_CUERPO);
    if (cuerpo === 'excedido') return Response.json({ error: 'Solicitud inválida' }, { status: 413 });
    try {
      id = cuerpo === null ? null : cuerpo.get('id');
      const tokenCuerpo = cuerpo === null ? null : cuerpo.get('token');
      if (tokenCuerpo !== null) token = tokenCuerpo;
    } catch { id = null; token = undefined; }
  }
  if (!esIdSuscripcion(id)) return Response.json({ error: 'Solicitud inválida' }, { status: 400 });
  if (token !== undefined && !esTokenBaja(token)) {
    return Response.json({ error: 'Solicitud inválida' }, { status: 400 });
  }
  if (!db) return Response.json({ error: 'No se pudo procesar la baja' }, { status: 503 });
  try {
    // Inexistente y repetida son indistinguibles de una baja aplicada.
    await darDeBaja(db, id, token);
  } catch {
    // Ni el token ni el mensaje del driver (que puede incluir SQL/datos) salen.
    console.error('[newsletter] No se pudo dar de baja', { code: 'error-base' });
    return Response.json({ error: 'No se pudo procesar la baja' }, { status: 500 });
  }
  return desdeFormulario
    ? new Response(null, { status: 303, headers: { Location: new URL('/newsletter/baja?listo=1', request.url).href } })
    : Response.json({ ok: true });
}
