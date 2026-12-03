/**
 * Temas del grupo de avisos. Cada aviso declara el suyo y el número de hilo
 * (`message_thread_id`) sale de la variable pública `TELEGRAM_TEMAS` de
 * `cloudflare/produccion/wrangler.json`, que también leen las herramientas de la
 * máquina de casa (`herramientas/telegram-temas.mjs`). Un tema sin número va
 * al tema General: nunca se pierde un aviso por falta de configuración.
 */
export const TEMAS_TELEGRAM = [
  'leads_siglo21', 'leads_teclab', 'leads_identidad', 'clases',
  'clics', 'clics_teclab', 'formularios', 'resumen', 'sistema', 'recordatorios', 'automatico',
] as const;

export type TemaTelegram = typeof TEMAS_TELEGRAM[number];
export type TemasTelegram = Partial<Record<TemaTelegram, number>>;

export interface ConfigTelegram {
  token: string;
  chatId: string;
  temas?: TemasTelegram;
}

export type Buscar = (url: string, init: RequestInit) => Promise<Response>;

export const TIMEOUT_TELEGRAM_MS = 15_000;
const TIMEOUT_ALERTA_MS = 8_000;

export const configurado = (config: ConfigTelegram | undefined | null): config is ConfigTelegram =>
  Boolean(config?.token && config.chatId);

/**
 * `TELEGRAM_TEMAS` llega como objeto (variable JSON de wrangler) o como texto
 * JSON. Se descarta lo que no sea un tema conocido con un hilo válido: el 1 es
 * el General, que se direcciona omitiendo el hilo.
 */
export function idsDeTemas(crudo: unknown): TemasTelegram {
  let valor = crudo;
  if (typeof valor === 'string') {
    try { valor = JSON.parse(valor); } catch { return {}; }
  }
  if (!valor || typeof valor !== 'object') return {};
  const temas: TemasTelegram = {};
  for (const tema of TEMAS_TELEGRAM) {
    const id = (valor as Record<string, unknown>)[tema];
    if (typeof id === 'number' && Number.isInteger(id) && id > 1) temas[tema] = id;
  }
  return temas;
}

/**
 * `sendMessage` en el tema que corresponda. Si Telegram rechaza el pedido con
 * hilo (400: el tema se borró o se cerró), reintenta una vez en el General para
 * no perder el aviso. Un 400 significa que no se mandó nada: no duplica.
 * Las excepciones de red se dejan pasar; cada llamador las trata a su modo.
 */
export async function postearTelegram(
  config: ConfigTelegram,
  buscar: Buscar,
  cuerpo: Record<string, unknown>,
  timeoutMs: number,
  tema?: TemaTelegram,
): Promise<Response> {
  const hilo = tema ? config.temas?.[tema] : undefined;
  const pedir = (extra: Record<string, unknown>) => buscar(`https://api.telegram.org/bot${config.token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: config.chatId, ...cuerpo, ...extra }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const respuesta = await pedir(hilo ? { message_thread_id: hilo } : {});
  if (hilo && respuesta.status === 400) {
    // Se libera el cuerpo del rechazo antes de reintentar: Workers avisa por
    // respuestas sin leer.
    await respuesta.body?.cancel().catch(() => {});
    return pedir({});
  }
  return respuesta;
}

/**
 * Aviso de los crons: texto plano por defecto, sin `parse_mode`, y sin lanzar.
 * El digest pide Markdown explícitamente. Devuelve el estado legible que
 * consumen los handlers, nunca la clave ni el chat.
 */
export async function enviarTelegramSeguro(
  config: ConfigTelegram | undefined | null,
  buscar: Buscar,
  texto: string,
  timeoutMs = TIMEOUT_TELEGRAM_MS,
  tema?: TemaTelegram,
  parseMode?: 'Markdown',
): Promise<string> {
  if (!configurado(config)) return 'sin configurar';
  try {
    const respuesta = await postearTelegram(
      config, buscar,
      { text: texto, disable_web_page_preview: true, ...(parseMode ? { parse_mode: parseMode } : {}) },
      timeoutMs, tema,
    );
    return respuesta.ok ? 'enviado' : `error HTTP ${respuesta.status}`;
  } catch (error) {
    // Sólo el tipo de error: ni token, ni chat, ni el texto del aviso.
    return `error ${error instanceof Error ? error.message : String(error)}`;
  }
}

/**
 * Aviso de las alertas de analítica: el handler vigente devuelve `false` sin
 * configuración, `true` con un 2xx y deja que una excepción de red la trate el
 * `catch` del endpoint. Se conserva esa forma para no cambiar los códigos.
 */
export async function enviarTelegramDirecto(
  config: ConfigTelegram | undefined | null,
  buscar: Buscar,
  texto: string,
  timeoutMs = TIMEOUT_ALERTA_MS,
  tema?: TemaTelegram,
): Promise<boolean> {
  if (!configurado(config)) return false;
  const respuesta = await postearTelegram(
    config, buscar, { text: texto, disable_web_page_preview: true }, timeoutMs, tema,
  );
  return respuesta.ok;
}
