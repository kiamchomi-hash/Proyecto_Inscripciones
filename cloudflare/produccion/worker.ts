import aplicacion from '../dist/server/entry.mjs';
import { manejarColaProduccion, manejarProgramado } from '../src/operativa/produccion.ts';
import { resolverDb } from '../src/datos/binding.ts';
import { enviarTelegramSeguro, idsDeTemas } from '../src/operativa/telegram.ts';
import { crearTransportes, type CorreoBinding } from '../src/operativa/transportes.ts';
import { usuariosActivos } from '../src/operativa/analytics.ts';
import {
  CANONICO, claveDeCache, copiaParaGuardar, normalizarParaCache, servirDesdeCopia,
} from '../src/entrega/cache-borde.ts';
import { servirAssetR2, versionarRespuestaHtml } from '../src/entrega/assets-r2.ts';
import { RETIRADAS, destinoRetirada } from '../../lib/vigilancia-esperado.ts';

/**
 * Entry de producción.
 *
 * No lleva ninguna capa de ensayo: ni Basic auth, ni `noindex` global, ni robots
 * cerrado, ni lista blanca de destinatarios. Los secretos y la base llegan por
 * bindings del Worker, nunca por el paquete.
 *
 * La única excepción es la dirección temporal `*.workers.dev`: ahí se agrega
 * `X-Robots-Tag: noindex` y un `robots.txt` cerrado para que esa copia no compita
 * con el sitio publicado. En el dominio real no se toca nada.
 *
 * Deliberadamente no declara `queue` ni `scheduled`: los ejecutores reales del
 * outbox y los programados son otra etapa y todavía no están autorizados.
 * Mientras no existan, las intenciones quedan pendientes en el outbox.
 */

const esDireccionTemporal = (url: URL) => url.hostname.endsWith('.workers.dev');

/** La raíz redirige a `www`, igual que hoy: una sola URL canónica. */
const RAIZ = 'siglo21sur.com';

/**
 * Copia de borde del HTML público. La normalización de cabeceras y la clave
 * viven en `src/entrega/cache-borde.ts`, que sí se puede probar: el entry
 * arrastra el build de Astro. Acá queda sólo el cableado con la Cache API.
 */
const cacheDeBorde = (globalThis as unknown as { caches?: { default: Cache } }).caches?.default;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Las fichas de la Academia se resuelven antes que cualquier caché: una
    // copia vieja guardada en el borde las volvía a servir desde el CAU. Va
    // primero para que el 301 no dependa de la versión ni de la copia.
    if (RETIRADAS.includes(url.pathname.replace(/\.md$/, ''))) {
      return new Response(null, {
        status: 301,
        headers: { Location: destinoRetirada(url.pathname), 'Cache-Control': 'no-store' },
      });
    }
    const asset = await servirAssetR2(request, env.ASSETS_HISTORICOS, caches?.default, ctx);
    if (asset) return asset;
    const version = env.CF_VERSION_METADATA?.id;
    // El dominio ápice no sirve contenido: manda a `www` con 308 y conserva la
    // ruta y la query.
    if (url.hostname === RAIZ) {
      const destino = new URL(request.url);
      destino.hostname = CANONICO;
      destino.protocol = 'https:';
      return new Response(null, {
        status: 308,
        headers: {
          Location: destino.toString(),
          'Cache-Control': 'public, max-age=3600',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      });
    }
    const claveBase = cacheDeBorde ? claveDeCache(request, url) : null;
    // La versión se suma sobre la clave ya normalizada, no sobre la URL pedida:
    // si no, los parámetros de campaña volverían a separar las copias.
    let clave = claveBase;
    if (claveBase && version) {
      const urlCache = new URL(claveBase.url);
      urlCache.searchParams.append('__worker_version', version);
      clave = new Request(urlCache, { method: 'GET' });
    }
    if (clave) {
      const copia = await cacheDeBorde!.match(clave);
      if (copia) return servirDesdeCopia(copia);
    }

    let renderizada: Response;
    try {
      renderizada = await aplicacion.fetch(request, env, ctx);
    } catch (error) {
      // Sin esto, una falla del render devuelve el 500 pelado del runtime, sin
      // página ni cabeceras de no-store/noindex.
      console.error('[worker] falló el render', { code: error instanceof Error ? error.name : 'desconocido' });
      return new Response(
        '<!doctype html><html lang="es"><head><meta charset="utf-8">'
        + '<meta name="viewport" content="width=device-width, initial-scale=1">'
        + '<meta name="robots" content="noindex"><title>Error | Siglo 21</title></head>'
        + '<body style="font-family:system-ui;padding:2rem"><h1>No pudimos cargar la página</h1>'
        + '<p>Probá de nuevo en un momento o escribinos por WhatsApp.</p></body></html>',
        {
          status: 500,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
          },
        },
      );
    }
    const versionada = version ? versionarRespuestaHtml(renderizada, version, request.url) : renderizada;
    const { respuesta, publica } = normalizarParaCache(versionada, request, url);

    if (clave && publica) {
      ctx.waitUntil(cacheDeBorde!.put(clave, copiaParaGuardar(respuesta)));
    }

    if (!esDireccionTemporal(url)) return respuesta;

    if (url.pathname === '/robots.txt') {
      return new Response('User-agent: *\nDisallow: /\n', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    const salida = new Response(respuesta.body, respuesta);
    salida.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return salida;
  },

  async queue(lote, crudo) {
    await manejarColaProduccion(lote, crudo as unknown as Parameters<typeof manejarColaProduccion>[1]);
  },

  async scheduled(evento, crudo) {
    // `env` del handler, no el del módulo: en el contexto programado el binding
    // del módulo no está disponible y la base llegaba nula.
    const entorno = crudo as unknown as {
      DB?: D1Database; APP_STAGE?: string; DB_STAGE?: string; DB_NAME?: string;
      CRON_SECRET?: string; TELEGRAM_BOT_TOKEN?: string; TELEGRAM_CHAT_ID?: string; TELEGRAM_TEMAS?: unknown;
      EMAIL?: CorreoBinding;
      CF_ANALYTICS_TOKEN?: string; CF_ACCOUNT_TAG?: string; CF_RUM_SITE_TAG?: string;
    };
    const db = resolverDb(entorno);
    const buscar = (url: string, init: RequestInit) => fetch(url, init);
    const telegramConfig = entorno.TELEGRAM_BOT_TOKEN && entorno.TELEGRAM_CHAT_ID
      ? { token: entorno.TELEGRAM_BOT_TOKEN, chatId: entorno.TELEGRAM_CHAT_ID, temas: idsDeTemas(entorno.TELEGRAM_TEMAS) }
      : undefined;
    // El correo sale por el binding; no hay clave que custodiar ni rotar.
    await manejarProgramado(evento.cron, {
      db,
      secretoCron: entorno.CRON_SECRET,
      origen: 'https://www.siglo21sur.com',
      buscar,
      telegramConfig,
      correo: entorno.EMAIL,
      telegram: (texto, timeoutMs, tema, parseMode) => enviarTelegramSeguro(telegramConfig, buscar, texto, timeoutMs, tema, parseMode),
      mail: entorno.EMAIL
        ? crearTransportes({ email: entorno.EMAIL }, buscar, db!).mail
        : undefined,
      usuariosActivos: (fecha) => usuariosActivos(fecha, {
        token: entorno.CF_ANALYTICS_TOKEN,
        cuenta: entorno.CF_ACCOUNT_TAG,
        siteTag: entorno.CF_RUM_SITE_TAG,
      }),
    });
  },
} satisfies ExportedHandler<Env>;
