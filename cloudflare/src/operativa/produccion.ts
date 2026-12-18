import { barridoDeEfectos, manejarLote, type LoteCola, type ProductorCola } from './colas.ts';
import { crearTransportes, type Buscar, type ConfigEnvios, type CorreoBinding } from './transportes.ts';
import type { Transportes } from './consumidores.ts';
import { manejarNewsletter, type EntornoNewsletter } from '../api/newsletter.ts';
import { manejarRecordatorio } from '../api/recordatorio-teclab.ts';
import { lectorDePrecios, manejarVigilancia } from '../api/vigilancia.ts';
import { manejarIndexNow } from '../api/indexnow.ts';
import { avisarIndexNow } from '../../../lib/indexnow.ts';
import { enviarDigest } from './digest.ts';
import { limpiarAnalitica } from './limpieza.ts';
import { manejarRecordatorioPlanesTeclab } from '../api/recordatorio-planes-teclab.ts';
import { manejarRecordatorioPlanesSiglo21 } from '../api/recordatorio-planes-siglo21.ts';
import { idsDeTemas, type ConfigTelegram, type TemaTelegram } from './telegram.ts';

/**
 * Operativa de producción: consumo de la cola y barrido del outbox.
 *
 * Sólo se cablea con `APP_STAGE === 'produccion'`. Cada transporte se arma con lo
 * que exista en el entorno: un canal sin credencial devuelve `sin-transfigurar`
 * en el transporte y la intención queda **pendiente** en el outbox, que es
 * recuperable. Nunca se inventa un destino ni se manda a un buzón por defecto.
 */

export interface EntornoProduccion {
  APP_STAGE?: string;
  DB?: D1Database;
  EFECTOS?: ProductorCola;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  /** Hilo de cada tema del grupo de avisos (variable pública). */
  TELEGRAM_TEMAS?: unknown;
  /** Binding `send_email` de Cloudflare. Si está, manda por acá y no hay clave. */
  EMAIL?: CorreoBinding;
  HUBSPOT_HABILITADO?: string;
}

export const COLA_EFECTOS = 'cau-efectos';

/** Sólo la configuración de los canales que realmente están cargados. */
export function configEnvios(entorno: EntornoProduccion): ConfigEnvios {
  const config: ConfigEnvios = {};
  if (entorno.TELEGRAM_BOT_TOKEN && entorno.TELEGRAM_CHAT_ID) {
    const temas = idsDeTemas(entorno.TELEGRAM_TEMAS);
    config.telegram = {
      token: entorno.TELEGRAM_BOT_TOKEN,
      chatId: entorno.TELEGRAM_CHAT_ID,
      ...(Object.keys(temas).length > 0 ? { temas } : {}),
    };
  }
  if (entorno.EMAIL) config.email = entorno.EMAIL;
  if (entorno.HUBSPOT_HABILITADO === 'si') config.hubspot = { habilitado: true };
  return config;
}

export function transportesProduccion(
  entorno: EntornoProduccion,
  db: D1Database,
  buscar: Buscar = (url, init) => fetch(url, init),
): Transportes {
  const config = configEnvios(entorno);
  if (Object.keys(config).length === 0) return {};
  return crearTransportes(config, buscar, db);
}

function exigirProduccion(entorno: EntornoProduccion): D1Database {
  if (entorno.APP_STAGE !== 'produccion' || !entorno.DB) {
    throw new Error('Operativa de producción sin configurar');
  }
  return entorno.DB;
}

/** Consume un lote. La cola se compara por nombre: otra cola no se procesa. */
export async function manejarColaProduccion(
  lote: LoteCola & { queue: string },
  entorno: EntornoProduccion,
  buscar?: Buscar,
): Promise<unknown> {
  const db = exigirProduccion(entorno);
  if (lote.queue !== COLA_EFECTOS) throw new Error('Cola no autorizada');
  return manejarLote(lote, db, transportesProduccion(entorno, db, buscar));
}

/** Barrido del cron: lo que nunca llegó a la cola o quedó sin transporte. */
export async function manejarProgramadoProduccion(
  entorno: EntornoProduccion,
  buscar?: Buscar,
): Promise<unknown> {
  const db = exigirProduccion(entorno);
  return barridoDeEfectos(db, transportesProduccion(entorno, db, buscar));
}

/**
 * Programados de producción y el cron exacto de cada uno.
 *
 * Se despacha por la expresión del `triggers.crons`, nunca por hora del reloj, y
 * una expresión desconocida falla. Todos los handlers exigen el mismo
 * `CRON_SECRET` que protege las rutas del Worker: si falta, responden 401 y no
 * hacen nada, en vez de correr sin autenticación.
 */
export const CRONES = {
  /** Barrido del outbox: recupera lo que no llegó a la cola. */
  efectos: '*/5 * * * *',
  vigilancia: '0 */6 * * *',
  /** Aviso a IndexNow de las URLs nuevas o cambiadas del sitemap. */
  indexnow: '15 */6 * * *',
  newsletter: '0 13 * * *',
  recordatorio: '0 12 * * 1',
  digest: '0 12 * * *',
  /** 17:00 de Buenos Aires (UTC−3), el 1/3 y el 1/8. */
  recordatorioPlanesMarzoAgosto: '0 20 1 3,8 *',
  /** 17:00 de Buenos Aires (UTC−3), el 15/12. */
  recordatorioPlanesDiciembre: '0 20 15 12 *',
} as const;

export type NombreCron = keyof typeof CRONES;

/** El tema del grupo de Telegram donde avisa cada programado. */
const TEMA_DEL_CRON: Record<NombreCron, TemaTelegram> = {
  // El barrido no avisa por acá: cada lead elige su tema en `transportes.ts`.
  efectos: 'sistema',
  vigilancia: 'sistema',
  indexnow: 'sistema',
  newsletter: 'sistema',
  recordatorio: 'recordatorios',
  digest: 'resumen',
  recordatorioPlanesMarzoAgosto: 'recordatorios',
  recordatorioPlanesDiciembre: 'recordatorios',
};

export interface ContextoProgramado {
  db: D1Database | null;
  secretoCron?: string;
  origen: string;
  buscar: Buscar;
  telegram?: (texto: string, timeoutMs?: number, tema?: TemaTelegram, parseMode?: 'Markdown') => Promise<string>;
  mail?: EntornoNewsletter['mail'];
  usuariosActivos?: (fecha: string) => Promise<number>;
  telegramConfig?: ConfigTelegram;
  /** Binding de correo; si viene, el barrido manda por acá. */
  correo?: CorreoBinding;
}

const tareaDe = (expresion: string): NombreCron | null =>
  (Object.entries(CRONES) as [NombreCron, string][]).find(([, cron]) => cron === expresion)?.[0] ?? null;

export async function manejarProgramado(
  expresion: string,
  contexto: ContextoProgramado,
): Promise<{ tarea: NombreCron; status: number; cuerpo: unknown }> {
  const tarea = tareaDe(expresion);
  if (!tarea) throw new Error('Cron no autorizado');
  // Los handlers no saben de temas: el aviso de cada tarea sale en el suyo.
  const avisar = contexto.telegram;
  const telegram = avisar
    ? (texto: string, timeoutMs?: number, parseMode?: 'Markdown') => avisar(texto, timeoutMs, TEMA_DEL_CRON[tarea], parseMode)
    : undefined;

  // Cada aviso institucional se atiende en su propia ruta: el `Request` que
  // reciben los handlers lleva la misma credencial, nunca otra.
  const pedido = (ruta: string) => new Request(`${contexto.origen}/api/${ruta}`, {
    headers: contexto.secretoCron ? { Authorization: `Bearer ${contexto.secretoCron}` } : {},
  });
  const request = pedido(tarea === 'recordatorio' ? 'recordatorio-teclab' : tarea);

  if (tarea === 'efectos') {
    if (!contexto.db) throw new Error('Barrido sin base');
    const canales: ConfigEnvios = {
      ...(contexto.telegramConfig ? { telegram: contexto.telegramConfig } : {}),
      ...(contexto.mail && contexto.correo ? { email: contexto.correo } : {}),
    };
    const resumen = await barridoDeEfectos(
      contexto.db,
      Object.keys(canales).length > 0 ? crearTransportes(canales, contexto.buscar, contexto.db) : {},
    );
    return { tarea, status: 200, cuerpo: resumen };
  }

  if (tarea === 'indexnow') {
    if (!contexto.db) throw new Error('IndexNow sin base');
    const resumen = await manejarIndexNow(contexto.db, {
      avisar: urls => avisarIndexNow(urls, contexto.buscar),
    });
    return { tarea, status: 200, cuerpo: resumen };
  }

  if (tarea === 'digest') {
    if (!contexto.db) throw new Error('Digest sin base');
    if (!telegram) throw new Error('Digest sin canal');
    // La retención no puede tumbar el resumen: si falla, se registra y sigue.
    try {
      await limpiarAnalitica(contexto.db);
    } catch (error) {
      console.error('[digest] No se pudo limpiar la analítica', {
        code: error instanceof Error ? error.name : 'desconocido',
      });
    }
    const resultado = await enviarDigest({
      db: contexto.db,
      telegram: (texto) => telegram!(texto, undefined, 'Markdown'),
      usuariosActivos: contexto.usuariosActivos,
    });
    return { tarea, status: resultado.completo ? 200 : 503, cuerpo: resultado };
  }

  if (tarea.startsWith('recordatorioPlanes')) {
    const recordatorios = [
      ['Teclab', 'recordatorio-planes-teclab', manejarRecordatorioPlanesTeclab],
      ['Siglo 21', 'recordatorio-planes-siglo21', manejarRecordatorioPlanesSiglo21],
    ] as const;
    // En serie: los dos avisos van al mismo chat y Telegram limita el ritmo;
    // en paralelo el segundo podía volver 429 y perderse sin reintento.
    const avisos = [];
    for (const [institucion, ruta, manejar] of recordatorios) {
      try {
        const respuesta = await manejar(pedido(ruta), {
          secretoCron: contexto.secretoCron,
          telegram,
        });
        avisos.push({ institucion, status: respuesta.status, cuerpo: await respuesta.json().catch(() => null) });
      } catch {
        avisos.push({ institucion, status: 502, cuerpo: { aviso: 'error interno' } });
      }
    }
    return {
      tarea,
      status: avisos.every(aviso => aviso.status === 200) ? 200 : 502,
      cuerpo: { avisos },
    };
  }

  const respuesta = tarea === 'vigilancia'
    ? await manejarVigilancia(request, {
      secretoCron: contexto.secretoCron,
      buscar: contexto.buscar,
      telegram,
      // Sin el lector, la corrida del cron informaría «sin lector» cada 6 horas
      // en vez de revisar los precios.
      ...(contexto.db ? { precios: lectorDePrecios(contexto.db) } : {}),
    })
    : tarea === 'newsletter'
      ? await manejarNewsletter(request, contexto.db, {
        secretoCron: contexto.secretoCron,
        mail: contexto.mail,
        ...(telegram ? { avisar: (texto: string) => telegram(texto) } : {}),
      })
      : await manejarRecordatorio(request, contexto.db, { secretoCron: contexto.secretoCron, telegram });

  const cuerpo = await respuesta.json().catch(() => null);
  return { tarea, status: respuesta.status, cuerpo };
}
