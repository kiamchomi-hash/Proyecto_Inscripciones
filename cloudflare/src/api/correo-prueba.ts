import { BASE_PROD } from '../../../lib/vigilancia-esperado.ts';
import { comprobarCupo } from '../datos/control.ts';
import { rechazoBearer } from './auth.ts';
import {
  ErrorAmbiguo, ErrorRechazo, type ResultadoTransporte,
} from '../operativa/consumidores.ts';

/**
 * `POST /api/correo-prueba`: manda un correo fijo a un destino fijo para
 * comprobar que el binding `send_email` del Worker funciona de verdad.
 *
 * Existe por la novela de SMTP2GO: el camino de la API se puede probar con
 * `wrangler email sending send`, pero eso no dice nada del binding dentro del
 * Worker. Sin esta ruta, la única forma de enterarse de que el correo no sale es
 * un lead que espera un precio que nunca llega.
 *
 * Lo que la hace inofensiva: no lee cuerpo ni query, no acepta destinatario ni
 * contenido, no encola nada en el outbox y exige un secreto propio. Sin
 * `CORREO_PRUEBA_SECRETO` o sin `CORREO_PRUEBA_DESTINO` responde 503.
 *
 * Sí escribe una fila en `suscripciones_newsletter`: el enlace de baja del mail
 * necesita un id real (`idParaBaja`). Es una fila general inactiva del destino
 * fijo y no crea consentimiento.
 */

export interface EntornoCorreoPrueba {
  secreto?: string;
  destino?: string;
  /** Base para el límite de tasa; sin ella (pruebas) no se limita. */
  db?: D1Database | null;
  /** Id de baja válido para el destinatario fijo; ningún correo sale sin él. */
  idBaja?: (email: string) => Promise<string>;
  /** Token vigente para ese id (si falta, se arma el enlace legado). */
  tokenBaja?: (id: string) => Promise<string>;
  mail?: (para: string, bajaUrl: string) => Promise<ResultadoTransporte>;
}

const MAXIMO_CORREO_PRUEBA = 5;
const VENTANA_CORREO_PRUEBA_SEGUNDOS = 3600;

const respuesta = (cuerpo: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export async function manejarCorreoPrueba(
  request: Request, entorno: EntornoCorreoPrueba,
): Promise<Response> {
  const negado = await rechazoBearer(request, entorno.secreto, 'CORREO_PRUEBA_SECRETO');
  if (negado) return negado;

  if (!entorno.destino) return respuesta({ error: 'CORREO_PRUEBA_DESTINO sin configurar' }, 503);
  if (!entorno.mail) return respuesta({ error: 'transporte de correo sin configurar' }, 503);

  if (entorno.db) {
    let permitido: boolean;
    try {
      permitido = await comprobarCupo(
        entorno.db, 'correo-prueba', MAXIMO_CORREO_PRUEBA, VENTANA_CORREO_PRUEBA_SEGUNDOS,
      );
    } catch {
      return respuesta({ error: 'Servicio temporalmente no disponible' }, 503);
    }
    if (!permitido) return respuesta({ error: 'Demasiadas solicitudes' }, 429);
  }

  let bajaUrl: string;
  try {
    if (!entorno.idBaja) return respuesta({ error: 'baja sin configurar' }, 503);
    const id = await entorno.idBaja(entorno.destino);
    const token = entorno.tokenBaja ? await entorno.tokenBaja(id) : null;
    bajaUrl = `${BASE_PROD}/newsletter/baja?id=${encodeURIComponent(id)}${token ? `&token=${encodeURIComponent(token)}` : ''}`;
  } catch {
    return respuesta({ error: 'No se pudo preparar la baja del correo' }, 503);
  }

  try {
    const resultado = await entorno.mail(entorno.destino, bajaUrl);
    if (resultado !== 'enviado') return respuesta({ ok: false, resultado }, 503);
  } catch (error) {
    // El código del proveedor sirve para diagnosticar; nunca se devuelve el
    // mensaje del error ni el destino.
    if (error instanceof ErrorRechazo) return respuesta({ error: error.codigo }, 502);
    if (error instanceof ErrorAmbiguo) return respuesta({ error: error.codigo }, 504);
    return respuesta({ error: 'error-desconocido' }, 500);
  }

  return respuesta({ ok: true });
}
