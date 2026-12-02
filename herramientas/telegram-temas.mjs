// Avisos de Telegram de la máquina de casa, cada uno en su tema del grupo.
//
// Los hilos se declaran en un solo lugar, `TELEGRAM_TEMAS` de
// `cloudflare/produccion/wrangler.json`, que también lee el Worker
// (`cloudflare/src/operativa/telegram.ts`). Sin hilo para el tema, o si el tema
// ya no existe (Telegram responde 400), el aviso sale en el tema General: nunca
// se pierde por la configuración.
import { readFileSync } from 'node:fs';

const WRANGLER = new URL('../cloudflare/produccion/wrangler.json', import.meta.url);

export function hiloDelTema(tema, leer = () => readFileSync(WRANGLER, 'utf8')) {
  try {
    const crudo = JSON.parse(leer()).vars?.TELEGRAM_TEMAS;
    const temas = typeof crudo === 'string' ? JSON.parse(crudo) : crudo;
    const id = temas?.[tema];
    return Number.isInteger(id) && id > 1 ? id : undefined;
  } catch {
    return undefined;
  }
}

/**
 * `sendMessage` en texto plano, sin `parse_mode`: los textos traen símbolos que
 * romperían el Markdown. Devuelve la respuesta; las excepciones de red pasan.
 */
export async function mandarAlTema({ token, chat, texto, tema, pedir = fetch, timeoutMs = 15000, leer }) {
  const hilo = hiloDelTema(tema, leer);
  const enviar = extra => pedir(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text: texto, disable_web_page_preview: true, ...extra }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const respuesta = await enviar(hilo ? { message_thread_id: hilo } : {});
  return hilo && respuesta.status === 400 ? enviar({}) : respuesta;
}
