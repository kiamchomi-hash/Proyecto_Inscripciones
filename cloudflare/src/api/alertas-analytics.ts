import { consumirCupoAlerta } from '../datos/control.ts';
import { registrarSalidaCalendario } from '../datos/calendario.ts';
import { registrarEventoVocacional } from '../datos/vocacional-embudo.ts';
import { registrarCtaVocacional } from '../datos/vocacional-ctas.ts';
import { registrarEventoTeclab } from '../datos/teclab-embudo.ts';
import { registrarClickWhatsapp } from '../datos/whatsapp.ts';
import { registrarHeroAb } from '../datos/hero-ab.ts';
import { HERO_AB_EVENTO } from '../../../lib/hero-ab.ts';
import { registrarPrecioTeclabAb } from '../datos/precio-teclab-ab.ts';
import { PRECIO_TECLAB_AB_EVENTO } from '../../../lib/precio-teclab-ab.ts';
import { EVENTO_VOCACIONAL_CTA } from '../../../lib/vocacional-analytics.ts';
import { clasificarCanal, ETIQUETAS_CANAL } from '../../../lib/canal-referente.ts';
import { catalogoLiviano, carreraPorSlug } from '../datos/carreras.ts';
import { esCursoTeclab, esTeclab } from '../../../components/index/teclab.ts';
import { ErrorCuerpoGrande, leerJsonAcotado } from './cuerpo.ts';
import { ipConfiable } from './ip.ts';
import { esPedidoCrossSite } from './origen.ts';

/**
 * Alertas del embudo por Telegram y contadores de navegación.
 *
 * Copia la allowlist del handler vigente (`app/api/alertas-analytics/route.ts`):
 * por evento y por campo, con valores cerrados y textos recortados. Ningún dato
 * fuera de la lista llega al aviso.
 *
 * Dos eventos se cuentan en D1 sin avisar: el clic a WhatsApp de cualquier
 * dispositivo y las salidas del calendario académico hacia la oferta. El clic a
 * WhatsApp avisa por Telegram en cualquier dispositivo (si entró al contador) y
 * los demás casos, sólo los de la allowlist. Los pasos y las CTA del test
 * vocacional también se cuentan en D1, sin aviso.
 *
 * El envío es un puerto: sin configuración responde 502 `{ ok: false }`, un
 * rechazo del proveedor también, y una excepción de red la absorbe el `catch`
 * externo como en Next (200 `{ ok: false }`). La cuota es la misma RPC, con la
 * IP de confianza del borde.
 */

const MAXIMO_CUERPO = 8 * 1024;

const ORIGENES_FORMULARIO = new Set(['home', 'teclab', 'contacto']);
const MODOS_FORMULARIO = new Set(['contacto', 'preinscripcion', 'usuario']);

const esRegistro = (valor: unknown): valor is Record<string, unknown> =>
  valor !== null && typeof valor === 'object' && !Array.isArray(valor);

function textoSeguro(valor: unknown, max = 80): string {
  return typeof valor === 'string'
    ? valor.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max)
    : '';
}

function enteroSeguro(valor: unknown, max = 99): number | null {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0
    ? Math.min(valor, max)
    : null;
}

/** Los clics van a su tema (los de Teclab, aparte) y todo lo de formularios al suyo. */
export type AlertaPreparada = { texto: string; maximo: number; tema: 'clics' | 'clics_teclab' | 'formularios' };

/**
 * ¿El clic salió de una página de Teclab? Las de `/teclab` lo dicen en la ruta;
 * las fichas comparten `/carreras/<slug>` con Siglo 21 y se resuelven contra la
 * base. Los modales de la home reportan `/` y quedan con el resto. Ante
 * cualquier falla de la lectura, el clic va al tema general: el aviso no se
 * pierde por esto.
 */
export async function esPaginaTeclab(db: D1Database, origen: string): Promise<boolean> {
  if (origen === '/teclab' || origen.startsWith('/teclab/')) return true;
  const ficha = /^\/carreras\/([^/?#]+)\/?$/.exec(origen);
  if (!ficha) return false;
  try {
    const carrera = carreraPorSlug(await catalogoLiviano(db), decodeURIComponent(ficha[1]));
    return Boolean(carrera && (esTeclab(carrera) || esCursoTeclab(carrera)));
  } catch {
    return false;
  }
}

/** Devuelve `null` para cualquier combinación que no esté en la allowlist. */
export function prepararAlerta(evento: string, datos: Record<string, unknown>): AlertaPreparada | null {
  const origen = textoSeguro(datos.origen);
  const modo = textoSeguro(datos.modo);

  if (evento === 'whatsapp') {
    if (!origen.startsWith('/')) return null;
    const canal = clasificarCanal(datos.referente);
    return {
      texto: ['Clic a WhatsApp', `Página: ${origen}`, `Canal: ${ETIQUETAS_CANAL[canal]}`].join('\n'),
      maximo: 5, tema: 'clics',
    };
  }
  if (evento === 'clase-whatsapp') {
    const materia = textoSeguro(datos.materia);
    if (!materia) return null;
    return { texto: ['Clic a WhatsApp de clases', `Materia: ${materia}`].join('\n'), maximo: 5, tema: 'clics' };
  }
  if (evento === 'formulario-fallo') {
    const motivo = textoSeguro(datos.motivo);
    if (!ORIGENES_FORMULARIO.has(origen) || !['red', 'servidor'].includes(motivo)) return null;
    return {
      texto: ['Fallo técnico del formulario de contacto', `Origen: ${origen}`, `Tipo: ${motivo}`].join('\n'),
      maximo: 5,
      tema: 'formularios',
    };
  }
  if (evento === 'formulario-intento') {
    const resultado = textoSeguro(datos.resultado);
    if (!ORIGENES_FORMULARIO.has(origen) || !MODOS_FORMULARIO.has(modo)
      || !['captcha', 'validacion'].includes(resultado)) return null;
    return {
      texto: [
        'Intento de envío de formulario', `Origen: ${origen}`, `Modo: ${modo}`, `Resultado: ${resultado}`,
      ].join('\n'),
      maximo: 12,
      tema: 'formularios',
    };
  }
  if (evento === 'formulario-abandonado') {
    const ultimoCampo = textoSeguro(datos.ultimo_campo);
    const motivo = textoSeguro(datos.motivo);
    const completados = enteroSeguro(datos.campos_completados);
    if (!ORIGENES_FORMULARIO.has(origen) || !MODOS_FORMULARIO.has(modo)
      || !ultimoCampo || !['envio-en-curso', 'error-envio', 'captcha', 'validacion', 'abandono'].includes(motivo)
      || completados === null) return null;
    return {
      texto: [
        'Abandono de formulario', `Origen: ${origen}`, `Modo: ${modo}`,
        `Último campo: ${ultimoCampo}`, `Motivo: ${motivo}`, `Campos completados: ${completados}`,
      ].join('\n'),
      maximo: 12,
      tema: 'formularios',
    };
  }
  return null;
}

export interface EntornoAlerta {
  /** Puede lanzar en error de red: el handler lo trata como el `catch` vigente. */
  telegram?: (texto: string, tema: AlertaPreparada['tema']) => Promise<boolean>;
}

const respuesta = (cuerpo: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export async function manejarAlertaAnalytics(
  request: Request, db: D1Database | null, entorno: EntornoAlerta,
): Promise<Response> {
  // Una página de otro sitio no escribe métricas ni dispara avisos.
  if (esPedidoCrossSite(request)) return respuesta({ ok: false }, 403);
  try {
    let cuerpo: unknown;
    try {
      cuerpo = await leerJsonAcotado(request, MAXIMO_CUERPO);
    } catch (error) {
      if (error instanceof ErrorCuerpoGrande) return respuesta({ ok: false }, 413);
      if (!(error instanceof SyntaxError)) throw error;
      return respuesta({ ok: false }, 400);
    }
    if (!esRegistro(cuerpo)) return respuesta({ ok: false }, 400);
    const evento = textoSeguro(cuerpo.evento, 40);
    if (!esRegistro(cuerpo.datos)) return respuesta({ ok: false }, 400);

    // Salidas del calendario: se cuentan siempre, en cualquier dispositivo, y no
    // generan aviso. No pasan por la allowlist de Telegram porque un aviso por
    // cada enlace tocado en una página de 2.900 impresiones al mes es ruido.
    if (evento === 'calendario-salida') {
      if (!db) return respuesta({ ok: false });
      const contado = await registrarSalidaCalendario(db, cuerpo.datos.destino, ipConfiable(request));
      return respuesta({ ok: contado });
    }

    // Clics de salida del test vocacional: se cuentan aparte del embudo y
    // tampoco avisan por Telegram.
    if (evento === EVENTO_VOCACIONAL_CTA) {
      if (!db) return respuesta({ ok: false });
      const contado = await registrarCtaVocacional(db, evento, cuerpo.datos, ipConfiable(request));
      return respuesta({ ok: contado });
    }

    // Embudo del test vocacional: se cuenta siempre y no avisa. Avisar de cada
    // pregunta de cada intento llenaría el chat de Telegram con algo que se lee
    // en el informe, no en el momento.
    if (evento.startsWith('vocacional-')) {
      if (!db) return respuesta({ ok: false });
      const contado = await registrarEventoVocacional(db, evento, cuerpo.datos, ipConfiable(request));
      return respuesta({ ok: contado });
    }

    // Recorrido de Teclab (modal y ficha): igual que el test, se cuenta y no
    // avisa. El clic a WhatsApp ya avisa por su propio evento.
    if (evento === 'teclab-embudo') {
      if (!db) return respuesta({ ok: false });
      const contado = await registrarEventoTeclab(db, cuerpo.datos, ipConfiable(request));
      return respuesta({ ok: contado });
    }

    // A/B del formulario en el hero: dos contadores por ficha y variante, sin
    // aviso. La variante y la casa viajan cerradas y nunca se guarda la visita.
    if (evento === HERO_AB_EVENTO) {
      if (!db) return respuesta({ ok: false });
      const contado = await registrarHeroAb(db, cuerpo.datos, ipConfiable(request));
      return respuesta({ ok: contado });
    }

    // Experimento del CTA de precio de Teclab: sólo agregados por carrera,
    // variante, momento y dispositivo; nunca avisa por Telegram.
    if (evento === PRECIO_TECLAB_AB_EVENTO) {
      if (!db) return respuesta({ ok: false });
      const contado = await registrarPrecioTeclabAb(db, cuerpo.datos, ipConfiable(request));
      return respuesta({ ok: contado });
    }

    const alerta = prepararAlerta(evento, cuerpo.datos);
    if (!alerta) return respuesta({ ok: false }, 400);

    // Sin base no se puede consumir la cuota: el handler vigente también falla
    // dentro del catch y no inventa un envío.
    if (!db) return respuesta({ ok: false });

    const ip = ipConfiable(request);
    const movil = cuerpo.datos.movil === 1 || cuerpo.datos.movil === true;

    // El clic a WhatsApp se cuenta siempre, desde móvil y desde escritorio, y
    // antes de mirar el cupo de los avisos: si el aviso de Telegram se saltea
    // —porque ya se mandaron cinco en diez minutos—, el dato igual queda.
    if (evento === 'whatsapp') {
      const contado = await registrarClickWhatsapp(db, cuerpo.datos.origen, movil, ip, cuerpo.datos.referente);
      // Todo clic que entra al contador avisa, sea del dispositivo que sea: el
      // aviso no depende de la clasificación del dispositivo. Tampoco se avisa
      // de un clic que no entró al contador (cupo agotado): alertar de algo que
      // el informe no va a mostrar descuadra las dos cosas.
      if (!contado) return respuesta({ ok: true });
    }

    const permitido = await consumirCupoAlerta(db, evento, ip);
    if (!permitido) return respuesta({ ok: true, skipped: true });

    if (!entorno.telegram) return respuesta({ ok: false }, 502);
    const tema = evento === 'whatsapp' && await esPaginaTeclab(db, textoSeguro(cuerpo.datos.origen, 200))
      ? 'clics_teclab'
      : alerta.tema;
    const enviado = await entorno.telegram(alerta.texto, tema);
    return respuesta({ ok: enviado }, enviado ? 200 : 502);
  } catch (error) {
    console.error('[alertas-analytics]', {
      code: error instanceof Error ? error.name : 'desconocido',
    });
    return respuesta({ ok: false });
  }
}
