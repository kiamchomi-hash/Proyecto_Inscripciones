'use client';

import { useEffect, useRef, useState } from 'react';
import formulariosDemoActivo, { TOKEN_DEMO } from '@/lib/formularios-demo';

type TurnstileWidgetProps = {
  onVerify: (token: string) => void;
  onExpire?: () => void;
  /**
   * Qué marca lleva el marcador mientras el widget carga. Se declara acá y no
   * se importa de `casas.ts` para que el widget siga sirviendo a la FAQ y a
   * clases de apoyo, que no tienen casa.
   */
  marca?: 'siglo21' | 'teclab';
  /**
   * Modo invisible de Cloudflare (`interaction-only`): verifica por detras y
   * solo muestra el desafio si sospecha de un bot. Sin marcador ni lugar
   * reservado, porque casi nunca se ve nada.
   */
  invisible?: boolean;
  /**
   * En `false` se pinta el marcador con su hueco pero no se pide el script de
   * Cloudflare: el formulario lo enciende cuando la persona entra a escribir.
   */
  cargar?: boolean;
};

/** La marca de la casa, para el marcador. */
function Marca({ marca }: { marca: 'siglo21' | 'teclab' }) {
  const src = marca === 'teclab'
    ? '/imagenes/teclab/logo-teclab.webp'
    : '/imagenes/imagenes_cau/siglo21-marca.svg';
  const alt = marca === 'teclab' ? 'Teclab' : 'Universidad Siglo 21';
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="h-6 w-auto opacity-40" />;
}

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      'expired-callback'?: () => void;
      theme: 'dark';
      size: 'flexible';
      appearance?: 'always' | 'execute' | 'interaction-only';
    },
  ) => string;
  remove: (widgetId: string) => void;
};

const SCRIPT_ID = 'cloudflare-turnstile-script';
const SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/**
 * Tope para sacar el marcador si el `load` del iframe nunca llega. Es largo a
 * propósito: es preferible que el marcador se quede de más antes que dejar el
 * hueco vacío que se ve cuando se lo saca antes de tiempo.
 */
const ESPERA_MAXIMA_MS = 10000;

/**
 * Ancho mínimo con el que Cloudflare dibuja la barra horizontal `flexible`.
 * Por debajo se escala entera para que entre sin recortarse ni volver al
 * cuadrado `compact`.
 */
const ANCHO_BARRA = 300;

export default function TurnstileWidget({ onVerify, onExpire, marca = 'siglo21', invisible = false, cargar = true }: TurnstileWidgetProps) {
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  // Modo demo (sólo desarrollo): no se carga Cloudflare aunque haya site key,
  // y el token sale solo. No se pinta nada, así que tampoco hay lugar
  // reservado que después salte.
  const demo = formulariosDemoActivo();
  const containerRef = useRef<HTMLDivElement>(null);
  const raizRef = useRef<HTMLDivElement>(null);
  // Mientras Cloudflare no pintó el iframe, su lugar reservado es un hueco
  // vacío que aleja al botón de los datos. El marcador lo ocupa hasta que el
  // iframe termina de cargar; recién entonces se revela el widget.
  const [montado, setMontado] = useState(false);
  const [ancho, setAncho] = useState<number | null>(null);
  const onVerifyRef = useRef(onVerify);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onVerifyRef.current = onVerify;
    onExpireRef.current = onExpire;
  }, [onExpire, onVerify]);

  // Sólo se mide para escalar la barra cuando la tarjeta es más angosta que
  // los 300 px de Cloudflare. No redibuja el widget ni descarta el token.
  useEffect(() => {
    if (invisible || demo || !sitekey) return;
    const raiz = raizRef.current;
    if (!raiz) return;
    const medir = () => setAncho(raiz.clientWidth);
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(medir);
    observador.observe(raiz);
    return () => observador.disconnect();
  }, [demo, sitekey, invisible]);

  useEffect(() => {
    if (demo) {
      onVerifyRef.current(TOKEN_DEMO);
      return;
    }
    if (!sitekey) {
      if (process.env.NODE_ENV === 'development' &&
          process.env.NEXT_PUBLIC_FORMULARIOS_PRUEBA_LOCAL === '1') {
        onVerifyRef.current('rate-limit-only');
      }
      return;
    }
    if (!cargar) return;

    const container = containerRef.current;
    if (!container) return;

    const turnstileWindow = window as Window & { turnstile?: TurnstileApi };
    let widgetId: string | undefined;
    let cancelled = false;
    let observer: MutationObserver | undefined;
    let tope: ReturnType<typeof setTimeout> | undefined;
    let iframeEsperado: HTMLIFrameElement | null = null;

    const listo = () => {
      if (cancelled) return;
      observer?.disconnect();
      if (tope) clearTimeout(tope);
      iframeEsperado?.removeEventListener('load', listo);
      setMontado(true);
    };

    // `render()` vuelve antes de que el iframe tenga contenido: sacar el
    // marcador ahí deja el hueco vacío justo el rato que tarda en pintarse.
    // Se espera al `load` del iframe, que Cloudflare crea dentro del contenedor
    // un momento después.
    const engancharIframe = () => {
      const iframe = container.querySelector('iframe');
      if (!iframe) return false;
      iframeEsperado = iframe;
      iframe.addEventListener('load', listo, { once: true });
      return true;
    };

    const esperarAlIframe = () => {
      // También cubre el iframe que render() insertó sincrónicamente.
      tope = setTimeout(listo, ESPERA_MAXIMA_MS);
      if (engancharIframe()) return;
      observer = new MutationObserver(() => {
        if (engancharIframe()) observer?.disconnect();
      });
      observer.observe(container, { childList: true, subtree: true });
    };

    const renderWidget = () => {
      if (cancelled || widgetId || !turnstileWindow.turnstile) return;

      widgetId = turnstileWindow.turnstile.render(container, {
        sitekey,
        callback: (token) => onVerifyRef.current(token),
        'expired-callback': () => onExpireRef.current?.(),
        theme: 'dark',
        size: 'flexible',
        ...(invisible ? { appearance: 'interaction-only' as const } : {}),
      });
      esperarAlIframe();
    };

    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;

    if (turnstileWindow.turnstile) {
      renderWidget();
    } else if (script) {
      script.addEventListener('load', renderWidget, { once: true });
    } else {
      script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.addEventListener('load', renderWidget, { once: true });
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (tope) clearTimeout(tope);
      iframeEsperado?.removeEventListener('load', listo);
      script?.removeEventListener('load', renderWidget);
      if (widgetId && turnstileWindow.turnstile) {
        turnstileWindow.turnstile.remove(widgetId);
      }
    };
  }, [demo, sitekey, invisible, cargar]);

  if (demo || !sitekey) return null;

  // Invisible: el contenedor queda vacio y solo crece si Cloudflare tiene que
  // mostrar el desafio.
  if (invisible) return <div ref={containerRef} className="flex justify-center" />;

  const escala = ancho !== null && ancho < ANCHO_BARRA ? ancho / ANCHO_BARRA : 1;

  // El iframe del widget mide 71 px al montar (medido en prod, desktop y
  // mobile) y estira al ancho de la tarjeta; sin reservar ese lugar, todo lo
  // que está debajo salta cuando aparece. Es siempre una barra horizontal: si
  // la tarjeta mide menos de 300 px, la barra se escala entera para entrar sin
  // recortes en vez de usar el cuadrado compacto de 150 x 146.
  return (
    <div ref={raizRef} className="relative min-h-[71px]">
      {!montado && (
        // El marcador ocupa el lugar del widget y mide lo mismo que él: 71 px
        // de alto y el ancho completo de la tarjeta. El texto puede pasar a dos
        // líneas en pantallas angostas y la marca se acomoda si no entra.
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border border-[var(--catalogo-acento)]/25 bg-[var(--catalogo-form-campo)] px-4 py-1.5"
        >
          <span className="flex min-w-0 items-center justify-center gap-2 text-center text-[11px] font-bold uppercase leading-tight tracking-wider text-[var(--catalogo-etiqueta)]">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--catalogo-acento)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
              <rect width="18" height="11" x="3" y="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            Verificación de seguridad
          </span>
          <Marca marca={marca} />
        </div>
      )}
      {/* Ocultar el iframe evita que se vea a través de fondos transparentes. */}
      <div
        ref={containerRef}
        style={{
          visibility: montado ? 'visible' : 'hidden',
          opacity: montado ? 1 : 0,
          ...(escala < 1 ? { width: ANCHO_BARRA, zoom: escala } : {}),
        }}
      />
    </div>
  );
}
