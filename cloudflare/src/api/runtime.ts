import { env } from 'cloudflare:workers';
import { resolverDb } from '../datos/binding.ts';
import type { EntornoFormularios } from './formularios.ts';
import { verificarTurnstile } from './turnstile.ts';
import { ACCION_FORMULARIOS } from '../entrega/turnstile.ts';
import type { ProductorCola } from '../operativa/colas.ts';
import { crearTransporteMail, type Buscar, type CorreoBinding } from '../operativa/transportes.ts';
import {
  enviarTelegramDirecto, enviarTelegramSeguro, idsDeTemas, type ConfigTelegram, type TemaTelegram,
} from '../operativa/telegram.ts';

// Puente con el runtime del Worker. Sólo los adaptadores de `src/pages/api/` lo
// importan: los módulos de `src/api/` se prueban en Node sin `cloudflare:workers`.
// Ninguna función devuelve el objeto de entorno completo: sólo el valor acotado
// que necesita cada contrato.

type EntornoRuntime = {
  DB?: D1Database;
  EFECTOS?: ProductorCola;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_EXPECTED_HOSTNAME?: string;
  APP_STAGE?: string;
  DB_STAGE?: string;
  DB_NAME?: string;
  FORMULARIOS_DEMO?: string;
  FORMULARIOS_PRUEBA_LOCAL?: string;
  CRON_SECRET?: string;
  REVALIDATE_SECRET?: string;
  EMAIL?: CorreoBinding;
  CORREO_PRUEBA_SECRETO?: string;
  CORREO_PRUEBA_DESTINO?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  /** Hilo de cada tema del grupo; variable pública, no secreto. */
  TELEGRAM_TEMAS?: unknown;
  ALERTA_CLOUDFLARE_SECRETO?: string;
};

const runtime = env as unknown as EntornoRuntime;

/** Lectura de staging separada; esto no habilita acceso, captcha ni efectos. */
export const bindingDb = (): D1Database | null =>
  resolverDb(runtime);

// Local y producción encolan; staging nunca. Sin binding no se pierde nada: la
// intención queda en el outbox y la levanta el barrido.
export const bindingCola = (): ProductorCola | undefined =>
  runtime.APP_STAGE === 'local' || runtime.APP_STAGE === 'produccion' ? runtime.EFECTOS : undefined;

export const secretoCron = (): string | undefined => runtime.CRON_SECRET;

/**
 * Secreto del destino webhook de Cloudflare Notifications («Telegram CAU»).
 * Cloudflare lo manda en `cf-webhook-auth` y sin él el endpoint no reenvía
 * nada: es público y cualquiera podría llenar el chat de Telegram.
 */
export const secretoAlertaCloudflare = (): string | undefined => runtime.ALERTA_CLOUDFLARE_SECRETO;

export const secretoRevalidar = (): string | undefined => runtime.REVALIDATE_SECRET;

/** Sólo token, chat y temas; jamás el entorno completo. */
export const configTelegram = (): ConfigTelegram | undefined => {
  const token = runtime.TELEGRAM_BOT_TOKEN;
  const chatId = runtime.TELEGRAM_CHAT_ID;
  return token && chatId ? { token, chatId, temas: idsDeTemas(runtime.TELEGRAM_TEMAS) } : undefined;
};

export const buscarRed: Buscar = (url, init) => fetch(url, init);

/**
 * El transporte de correo, sólo con el binding de Cloudflare. Sin él no hay
 * transporte y la intención queda pendiente en el outbox.
 */
export const transporteMail = () => runtime.EMAIL
  ? crearTransporteMail({ email: runtime.EMAIL }, buscarRed)
  : undefined;

/** El binding crudo, para la prueba de `/api/correo-prueba`. */
export const bindingCorreo = (): CorreoBinding | undefined => runtime.EMAIL;

export const secretoCorreoPrueba = (): string | undefined => runtime.CORREO_PRUEBA_SECRETO;

export const destinoCorreoPrueba = (): string | undefined => runtime.CORREO_PRUEBA_DESTINO;

export const telegramCron = (texto: string, timeoutMs: number | undefined, tema: TemaTelegram) =>
  enviarTelegramSeguro(configTelegram(), buscarRed, texto, timeoutMs, tema);

export const telegramAlerta = (texto: string, tema: TemaTelegram) =>
  enviarTelegramDirecto(configTelegram(), buscarRed, texto, undefined, tema);

/**
 * Configuración de la API de formularios. Falla cerrado: sin
 * `TURNSTILE_SECRET_KEY` no se acepta ningún envío (503) y no se verifica el
 * captcha. La verificación usa `fetch` real sólo acá; las pruebas inyectan un
 * doble y nunca salen a la red.
 *
 * El modo demo y el token de prueba local exigen `APP_STAGE === 'local'`: en un
 * entorno publicado la bandera no habilita nada, igual que `NODE_ENV` en el sitio
 * vigente.
 */
export const entornoFormularios = (): EntornoFormularios => {
  const secreto = runtime.TURNSTILE_SECRET_KEY;
  const local = runtime.APP_STAGE === 'local';
  return {
    cola: bindingCola(),
    captchaConfigurado: Boolean(secreto),
    pruebaLocal: local && runtime.FORMULARIOS_PRUEBA_LOCAL === '1',
    demo: local && runtime.FORMULARIOS_DEMO === '1',
    verificarCaptcha: (token, ip) => secreto
      ? verificarTurnstile(token, ip, {
        secreto,
        hostnamesPermitidos: runtime.TURNSTILE_EXPECTED_HOSTNAME,
        accionEsperada: ACCION_FORMULARIOS,
        buscar: (url, init) => fetch(url, init),
      })
      : Promise.resolve(false),
  };
};
