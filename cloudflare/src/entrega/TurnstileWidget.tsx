import { useContext, useEffect, useRef, useState } from 'react';
import {
  cargarScriptTurnstile, leerDemo, leerSitio, montarTurnstile,
  TOKEN_DEMO,
  type DocumentoMinimo, type VentanaMinima,
} from './turnstile';
import { ContextoTurnstile } from './turnstile-contexto';

type Props = {
  onVerify: (token: string) => void;
  onExpire?: () => void;
  /**
   * Qué marca lleva el marcador mientras el widget carga. Se declara acá y no
   * se importa de `casas.ts` para que el widget siga sirviendo a la FAQ y a
   * clases de apoyo, que no tienen casa.
   */
  marca?: 'siglo21' | 'teclab';
  /** Modo invisible de Cloudflare: casi nunca pinta nada, sin marcador. */
  invisible?: boolean;
  /**
   * En `false` se pinta el marcador con su hueco pero no se pide el script de
   * Cloudflare: el formulario lo enciende cuando la persona entra a escribir.
   */
  cargar?: boolean;
};

/**
 * Ancho mínimo con el que Cloudflare dibuja la barra horizontal `flexible`.
 * Por debajo se escala entera para que entre sin recortarse ni volver al
 * cuadrado `compact`.
 */
const ANCHO_BARRA = 300;

/** La marca de la casa, para el marcador. */
function Marca({ marca }: { marca: 'siglo21' | 'teclab' }) {
  const src = marca === 'teclab'
    ? '/imagenes/teclab/logo-teclab.webp'
    : '/imagenes/imagenes_cau/siglo21-marca.svg';
  const alt = marca === 'teclab' ? 'Teclab' : 'Universidad Siglo 21';
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="h-6 w-auto opacity-40" />;
}

/**
 * Isla mínima del widget de Turnstile. Reemplaza a
 * `components/turnstile-widget.tsx` sólo en la procedencia de la site key: acá
 * sale del `<meta>` que arma el servidor con la variable de runtime (o del
 * contexto de la isla, para que el HTML renderizado en el servidor ya tenga el
 * hueco), en vez de `process.env` congelado en el build. El contrato hacia el
 * formulario es el mismo: un token de un solo uso y aviso de expiración.
 *
 * Los tres estados son los del sitio: sin site key no se pinta nada y no se
 * puede enviar; con site key se reserva el hueco de 71 px (barra horizontal con
 * el marcador «Verificación de seguridad» hasta que carga el iframe); en demo
 * no se toca Cloudflare y el token sale solo.
 */
export default function TurnstileWidget({ onVerify, onExpire, marca = 'siglo21', invisible = false, cargar = true }: Props) {
  const config = useContext(ContextoTurnstile);
  // En el servidor la configuración viene del contexto; el meta es el respaldo
  // para una página que no lo provea (se lee recién en el cliente).
  const [sitio, setSitio] = useState<string | null>(() => config?.sitio ?? null);
  const [demo, setDemo] = useState<boolean>(() => config?.demo ?? false);
  const contenedor = useRef<HTMLDivElement>(null);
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
    if (invisible || demo || !sitio) return;
    const raiz = raizRef.current;
    if (!raiz) return;
    const medir = () => setAncho(raiz.clientWidth);
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(medir);
    observador.observe(raiz);
    return () => observador.disconnect();
  }, [demo, sitio, invisible]);

  useEffect(() => {
    if (config) return;
    if (typeof document === 'undefined') return;
    setSitio(leerSitio(document as unknown as DocumentoMinimo));
    setDemo(leerDemo(document as unknown as DocumentoMinimo));
  }, [config]);

  // Demo: no se carga Cloudflare aunque haya site key y el token sale solo.
  useEffect(() => {
    if (demo) onVerifyRef.current(TOKEN_DEMO);
  }, [demo]);

  useEffect(() => {
    if (demo || !sitio || !cargar || !contenedor.current) return;
    const documento = document as unknown as DocumentoMinimo;
    const ventana = window as unknown as VentanaMinima;
    let vigente = true;
    const control = montarTurnstile({
      sitio,
      contenedor: contenedor.current,
      documento,
      ventana,
      demo,
      invisible,
      cargar: () => cargarScriptTurnstile(documento, ventana),
      onVerify: token => onVerifyRef.current(token),
      onExpire: () => onExpireRef.current?.(),
      onMontado: () => {
        if (vigente) setMontado(true);
      },
    });

    return () => {
      vigente = false;
      control.desmontar();
    };
  }, [cargar, demo, invisible, sitio]);

  if (demo || !sitio) return null;

  // Invisible: el contenedor queda vacío y sólo crece si Cloudflare tiene que
  // mostrar el desafío.
  if (invisible) return <div ref={contenedor} className="flex w-full justify-center" />;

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
        ref={contenedor}
        style={{
          visibility: montado ? 'visible' : 'hidden',
          opacity: montado ? 1 : 0,
          ...(escala < 1 ? { width: ANCHO_BARRA, zoom: escala } : {}),
        }}
      />
    </div>
  );
}
