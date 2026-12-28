import { precioPendiente } from '../../../components/formularios/casas.ts';
import { esTeclab } from '../../../components/index/teclab.ts';
import { NOMBRE_ZONA_TECLAB } from '../../../lib/zonas-telefonicas-teclab.ts';
import { consumirCupoCotizacion } from '../datos/control.ts';
import { leerJsonAcotado } from './cuerpo.ts';
import { esPedidoCrossSite } from './origen.ts';
import { ipConfiable } from './ip.ts';

const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };
const error = (status: number) => new Response(null, { status, headers });

// Importes de D1 en formato argentino. Se opera en centavos, incluida la
// matrícula bonificada, y se coteja la suma antes de ofrecer el pago mínimo.
function centavos(valor: unknown) {
  const partes = typeof valor === 'string' && /^\$\s*(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{2}))?$/.exec(valor);
  if (!partes) return null;
  const monto = Number(partes[1].replaceAll('.', '') + (partes[2] ?? '00'));
  return Number.isSafeInteger(monto) ? monto : null;
}

function desglosar(texto: string) {
  const precio = JSON.parse(texto);
  if (!Array.isArray(precio?.conceptos) || precio.conceptos.length !== 3) return null;
  const conceptos = [];
  let suma = 0;
  for (const [i, fila] of precio.conceptos.entries()) {
    if (typeof fila?.concepto !== 'string' || !(i === 0 ? /^Matrícula\b/i : /^Bimestre\b/i).test(fila.concepto)) return null;
    const monto = centavos(fila.monto);
    if (monto === null || (i > 0 && monto === 0)) return null;
    const dto = fila.descuento;
    if (dto != null && (!Number.isFinite(dto) || dto < 0 || dto > 100)) return null;
    conceptos.push({ centavos: monto, descuento: dto ?? null });
    suma += monto;
  }
  if (suma !== centavos(precio.total)) return null;
  return { vigenteHasta: precio.vigente_hasta, conceptos };
}

/** Sólo la ficha de Teclab permite cotizar sin lead. No lee el precio base
 * como sustituto de una zona faltante, ni genera consulta, correo o aviso. */
export async function cotizarFicha(request: Request, db: D1Database | null) {
  if (esPedidoCrossSite(request)) return error(403);
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return error(415);
  const datos = await leerJsonAcotado(request, 256).catch(() => null);
  if (!datos || typeof datos !== 'object' || !('carreraId' in datos) || !('zona' in datos)
    || Object.keys(datos).length !== 2 || typeof datos.carreraId !== 'number'
    || !Number.isSafeInteger(datos.carreraId) || datos.carreraId < 1
    || typeof datos.zona !== 'string' || !Object.hasOwn(NOMBRE_ZONA_TECLAB, datos.zona)) return error(400);
  if (!db) return error(503);
  try {
    if (!await consumirCupoCotizacion(db, ipConfiable(request))) return error(429);
    const fila = await db.prepare(`
      SELECT c.nombre, c.nivel, json_extract(p.zonas, ?2) AS precio
      FROM carreras c JOIN precios_privados p ON c.id = p.carrera_id
      WHERE c.id = ?1 AND c.activa = 1 AND c.proximamente = 0 AND p.institucion = 'Teclab'
        AND p.vigente_hasta >= date('now','-3 hours')
        AND json_extract(p.zonas, ?2 || '.vigente_hasta') >= date('now','-3 hours')
        AND json_extract(p.zonas, ?2 || '.vigente_hasta') = p.vigente_hasta`)
      .bind(datos.carreraId, `$.${datos.zona}`).first<{ nombre: string; nivel: string; precio: string }>();
    if (!fila || !esTeclab(fila) || precioPendiente(fila)) return error(404);
    const precio = desglosar(fila.precio);
    return precio ? Response.json(precio, { headers }) : error(404);
  } catch {
    return error(503);
  }
}
