'use client';

import ModalShell from './modal-shell';
import { useFocoModal } from './use-foco-modal';
import { comportamientoScroll } from './movimiento';
// Modal de las tecnicaturas de Teclab. Mismo formato de slides que el resto de
// la oferta, pero con el lenguaje visual del render de Remotion
// (Desktop\Teclab Info\remotion-teclab-carreras): fondo tinta #071822, tarjetas
// blancas con sombra dura de color, tipografia pesada en mayusculas y chips de
// tipo. El acento cambia por familia: cian en tecnologia, violeta en gestion.
//
// El material de marca -logo, fotos de portada, logos de las empresas que
// cocrearon cada carrera- sale de la ficha oficial de teclab.edu.ar (ver FICHAS
// en ./teclab), pero el modal no enlaza al sitio del instituto: el contacto es
// solo por WhatsApp o el formulario del CAU.

import { numeroWhatsAppDe } from '@/lib/whatsapp';
import Image from 'next/image';
import ImagenResponsiva from '@/components/imagenes/imagen-responsiva';
import { useEffect, useCallback, useRef, useState, useMemo } from 'react';
import { type Carrera, carreraToSlug } from './types';
import { mensajeWhatsAppInfo, mensajeWhatsAppPrecioVisto, mensajeWhatsAppPrecios } from '@/components/carreras/career-content';
import { useCompartir, textoCompartir } from './use-compartir';
import AvisoCompartir from './aviso-compartir';
import IconoCompartir from './icono-compartir';
import AvisoInicioTeclab from './aviso-inicio-teclab';
import { AccesoAviso, AccesoVerPrecio, PanelVerPrecio } from './ver-precio-teclab';
import PreinscripcionTeclab from './preinscripcion-teclab';
import { pedirCarreraEnFormulario } from '@/components/formularios/elegir-carrera';
import { precioPendiente } from '@/components/formularios/casas';
import { rutaInscripcion, tieneInscripcionPropia } from '@/components/carreras/inscripcion-carrera';
import { trackEmbudoTeclab } from '@/lib/analytics';
import { crearMedicionTeclab, ctaDelEnlace, pasoValido, type PasoTeclab } from '@/lib/teclab-embudo';
import {
  credencialTeclab,
  datoTeclab,
  esCursoTeclab,
  focoMovilTeclab,
  getDescripcionModalTeclab,
  getFichaTeclab,
  getPortadaTeclab,
  getMarcoTeclab,
  getTipoTeclab,
  parseCompetenciasTeclab,
  parseEnfoqueTeclab,
  parsePlanTeclab,
  partirDescripcionTeclab,
  textoSobreAcentoTeclab,
  type TeclabFicha,
  type TeclabPeriodo,
} from './teclab';

interface Props {
  carrera: Carrera;
  onClose: () => void;
}

// El violeta de marca sobre el fondo tinta apaga los textos chicos, asi que los
// rotulos usan una version aclarada de cada acento.
const CLARO: Record<string, string> = {
  '#2ee7d7': '#8ff5ec',
  '#8e2cf2': '#c9a0ff',
  '#f4aa22': '#ffd48a',
};

/** El mismo tono que .teclab-superficie, para los estilos en linea. */
const SUPERFICIE = 'color-mix(in srgb, #fff 7%, var(--teclab-ink))';

/** Color del borde del plan: el acento apagado, legible sobre la tinta. */
const bordePlan = 'color-mix(in srgb, var(--teclab-accent) 45%, transparent)';

/** Una competencia: numero en el acento y el texto de la ficha */
function TarjetaCompetencia({ texto, numero, acento }: { texto: string; numero: number; acento: string }) {
  const textoAcento = textoSobreAcentoTeclab(acento);
  return (
    // min-h-fit: la tarjeta no baja de lo que mide su texto. Sin eso, en una
    // ventana muy baja las filas de la grilla se aprietan y los renglones se
    // salen de la caja, montandose sobre la tarjeta de abajo.
    <div className="teclab-superficie flex items-start gap-3 rounded p-3 min-h-fit">
      <span
        className="flex-shrink-0 w-6 h-6 rounded flex items-center justify-center text-[0.68rem] font-black"
        style={{ background: acento, color: textoAcento }}
      >
        {numero}
      </span>
      <span className="text-[0.85rem] sm:text-[0.95rem] text-[#c3d8e6] leading-snug">{texto}</span>
    </div>
  );
}

/**
 * Foto de portada de la ficha oficial de Teclab. Decorativa: lo que informa es
 * el texto de al lado.
 */
function FotoFicha({ imagen, acento, className = '' }: { imagen: string; acento: string; className?: string }) {
  return (
    // Marco liso en el acento. La sombra dura desplazada de las tarjetas aca no
    // funciona: con las esquinas redondeadas asoma corrida y, al cambiar de
    // tamaño la foto, se lee como un borde mal alineado.
    // --foco-movil: altura del encuadre en el telefono (FOCO_MOVIL, ./teclab).
    <div
      className={`teclab-foto ${className}`}
      style={{ borderColor: acento, '--foco-movil': focoMovilTeclab(imagen) } as React.CSSProperties}
    >
      <Image
        src={imagen}
        alt=""
        fill
        quality={90}
        sizes="(max-width: 768px) 92vw, 20rem"
        className="object-cover"
      />
    </div>
  );
}

/**
 * "Cocreada con" + el logo blanco que publica la ficha oficial. Comparte la
 * anatomia de BloqueDato -rotulo arriba, dato abajo, mismo ancho- para que en
 * la portada las tres tarjetas se lean como un juego y no como un apunte
 * suelto al costado.
 *
 * El rotulo y el logo van centrados en el ancho del cuadro: el logo del partner
 * cambia mucho de proporcion segun la empresa y, alineado a la izquierda,
 * dejaba un hueco distinto en cada carrera.
 *
 * `solido` es para el cierre, que va sobre una foto: ahi el relleno translucido
 * dejaba ver la imagen a traves del cuadro.
 */
function BloqueCocreacion({
  ficha,
  acento,
  solido,
  className = '',
}: {
  ficha: TeclabFicha;
  acento: string;
  solido?: boolean;
  className?: string;
}) {
  if (!ficha.partner) return null;
  return (
    // En la portada va en el azul de Teclab (.teclab-cocreacion, 22/11/2026);
    // el cierre conserva su relleno opaco con filete.
    <div
      className={`rounded px-2.5 py-1.5 flex flex-col items-center text-center ${solido ? '' : 'teclab-cocreacion'} ${className}`}
      style={
        solido
          ? { background: 'color-mix(in srgb, #fff 6%, var(--teclab-ink))', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)' }
          : undefined
      }
    >
      <span
        className="teclab-dato-rotulo block text-4xs font-black uppercase tracking-etiqueta"
        style={solido ? { color: CLARO[acento] } : undefined}
      >
        Carrera cocreada con
      </span>
      {ficha.partner.logo ? (
        <Image
          src={ficha.partner.logo}
          alt={ficha.partner.nombre}
          width={420}
          height={110}
          className="h-[1.15rem] sm:h-5 w-auto mt-1"
        />
      ) : (
        <span className="block text-[0.78rem] sm:text-sm font-bold text-white leading-tight mt-0.5">{ficha.partner.nombre}</span>
      )}
    </div>
  );
}

/** Rotulo de seccion de un slide */
function Rotulo({ children, acento }: { children: React.ReactNode; acento: string }) {
  return (
    <p
      className="flex-shrink-0 text-3xs font-black uppercase tracking-etiqueta-ancha"
      style={{ color: CLARO[acento] }}
    >
      {children}
    </p>
  );
}

/** Bloque de dato: el principal va lleno con el acento, como en el render */
function BloqueDato({
  label,
  valor,
  acento,
  principal,
  className = '',
}: {
  label: string;
  valor: string;
  acento: string;
  principal?: boolean;
  className?: string;
}) {
  const textoPrincipal = textoSobreAcentoTeclab(acento);
  return (
    <div
      className={`rounded px-2.5 py-1.5 ${principal ? '' : 'teclab-dato-secundario'} ${className}`}
      style={principal ? { background: acento } : undefined}
    >
      <span
        className="teclab-dato-rotulo block text-4xs font-black uppercase tracking-etiqueta"
        style={principal ? { color: `${textoPrincipal}b3` } : undefined}
      >
        {label}
      </span>
      <span
        className="teclab-dato-valor block text-[0.78rem] sm:text-sm font-bold leading-tight mt-0.5"
        style={principal ? { color: textoPrincipal } : undefined}
      >
        {valor}
      </span>
    </div>
  );
}

// ── Slide 1: portada ──
function SlidePortada({
  carrera,
  acento,
  ficha,
}: {
  carrera: Carrera;
  acento: string;
  ficha: TeclabFicha | null;
}) {
  const { modalidad, certificado } = parseEnfoqueTeclab(carrera.enfoque);
  const curso = esCursoTeclab(carrera);
  // Un curso no entrega titulo: el chip y el cuadro hablan de certificado.
  const tipo = curso ? 'Curso' : getTipoTeclab(carrera);
  const nombre = carrera.nombre_corto || carrera.nombre;
  // Desde el 22/11/2026 el slide de competencias no existe: la portada lleva un
  // solo parrafo que resume perfil, competencias y salida, con largo acotado
  // (DESCRIPCIONES_MODAL en ./teclab). Sin version corta, el perfil de la base.
  const descripcion = getDescripcionModalTeclab(carrera) ?? partirDescripcionTeclab(carrera.descripcion).perfil;
  const portada = getPortadaTeclab(carrera);

  return (
    // En desktop es una grilla: el texto a la izquierda y la foto a la derecha,
    // arrancando a la altura del titulo y estirandose hasta los cuadros de
    // datos, asi no queda un hueco muerto abajo cuando la pantalla es alta.
    // En mobile es una columna y la foto entra despues de los chips: ahi toma
    // el alto que sobra (ver modales.css), asi no queda hueco al pie con textos
    // cortos ni empuja el resto fuera de la pantalla con textos largos.
    <div data-scroll-lectura className="teclab-slide teclab-portada h-full flex flex-col gap-2.5 sm:gap-3 p-4 sm:p-7 overflow-y-auto custom-scrollbar">
      {/* Mas grande desde el 22/11/2026, y centrado en el telefono. */}
      <div className="teclab-portada-titulo flex-shrink-0 text-center md:text-left">
        <div className="min-w-0">
          {carrera.prefix && (
            <p
              className="teclab-portada-prefijo text-xs sm:text-sm font-black uppercase tracking-etiqueta-ancha mb-1"
              style={{ color: acento }}
            >
              {carrera.prefix}
            </p>
          )}
          <h2
            className={`teclab-portada-nombre font-black text-white uppercase leading-[1.03] tracking-tight ${
              nombre.length > 38 ? 'is-largo text-xl sm:text-4xl' : 'text-[1.75rem] sm:text-5xl'
            }`}
          >
            {nombre}
          </h2>
        </div>
      </div>

      <div className="teclab-portada-chips flex-shrink-0 flex flex-wrap justify-center md:justify-start gap-1.5">
        {tipo && <span className="teclab-chip teclab-chip-tipo">{tipo}</span>}
        <span className="teclab-chip">{modalidad}</span>
        {/* Una anunciada no tiene duracion: el chip vacio se leia como error. */}
        {carrera.duracion && <span className="teclab-chip">{carrera.duracion}</span>}
        <span className="teclab-chip">{credencialTeclab(carrera)}</span>
      </div>

      {portada && (
        <div className="teclab-portada-foto">
          <FotoFicha imagen={portada} acento={acento} />
        </div>
      )}

      {descripcion && (
        <div className="teclab-portada-perfil flex-shrink-0 flex flex-col gap-1">
          <Rotulo acento={acento}>Perfil profesional</Rotulo>
          <p className="teclab-portada-descripcion">{descripcion}</p>
        </div>
      )}

      {/* En escritorio va al pie de la columna del texto, arriba de los datos y
          al costado de la foto (22/11/2026). */}
      {ficha?.partner && (
        <div className="teclab-portada-coc flex-shrink-0">
          <BloqueCocreacion ficha={ficha} acento={acento} />
        </div>
      )}

      {/* En escritorio los dos cuadros van del mismo ancho y del mismo alto
          (22/11/2026); en el telefono, apilados, cada uno con el suyo. */}
      <div className="teclab-portada-datos flex-shrink-0 grid grid-cols-1 md:grid-cols-2 gap-2 items-start md:items-stretch">
        <BloqueDato label={curso ? 'Certificado' : 'Título'} valor={datoTeclab(carrera.titulo)} acento={acento} principal />
        {certificado && <BloqueDato label="Certificado intermedio" valor={certificado} acento={acento} />}
      </div>
    </div>
  );
}

// ── Slide 2: competencias y salida laboral ──
// Solo las tres competencias principales de la ficha (la seleccion esta en
// DESTACADAS, en ./teclab); la lista completa queda en la pagina de la carrera.
// Normalmente las tres entran de una. Si la ventana es tan baja que no entran,
// la lista se scrollea hacia abajo y la flecha de scroll del armazon
// (FlechasDeScroll) avisa que hay mas; en una pantalla ancha y baja -el
// telefono acostado- van en columnas (.teclab-competencias, en modales.css).
// Todo por CSS: nada se mide con JS, asi que no hay saltos al redimensionar.
//
// El mismo slide sirve para el "como se cursa" de los cursos: es otra lista
// corta con un rotulo distinto y sin destacado arriba.
function SlideCompetencias({
  rotulo,
  competencias,
  salida,
  acento,
}: {
  rotulo: string;
  competencias: string[];
  salida: string;
  acento: string;
}) {
  return (
    <div className="teclab-slide teclab-slide-competencias h-full flex flex-col gap-2.5 sm:gap-3 p-4 sm:p-6 overflow-hidden">
      <div className="flex-shrink-0 h-6 flex items-center">
        <Rotulo acento={acento}>{rotulo}</Rotulo>
      </div>

      {/* La salida laboral va arriba. Sin rotulo: el texto ya dice de que se
          trata y el filo del acento lo separa de la lista. */}
      {salida && (
        <div className="teclab-superficie flex-shrink-0 rounded p-2.5">
          <p className="text-[0.8rem] sm:text-[0.85rem] text-white leading-snug">{salida}</p>
        </div>
      )}

      {/* Filas de minmax(min-content, 1fr): si entran, las tarjetas se reparten
          el alto del marco y no queda media caja vacia abajo; si no, cada fila
          toma el alto de su tarjeta y el marco se scrollea. Con auto-rows-fr
          solo, las filas quedaban parejas por debajo del texto y la tarjeta
          mas larga se salia un par de pixeles: un scroll que no llevaba a nada. */}
      <div
        data-scroll-lectura className="teclab-superficie-honda teclab-competencias flex-1 min-h-0 overflow-y-auto custom-scrollbar rounded-lg p-2 sm:p-2.5 grid grid-cols-1 auto-rows-[minmax(min-content,1fr)] gap-2"
      >
        {competencias.map((texto, i) => (
          <TarjetaCompetencia key={i} texto={texto} numero={i + 1} acento={acento} />
        ))}
      </div>
    </div>
  );
}

// ── Slide 3: plan de estudios ──
// Mismo armado que el plan de las carreras de Siglo 21 (carousel-modal): el
// indice de la izquierda va por año -no por cuatrimestre- con "Plan completo"
// arriba, y a la derecha el año arranca pegado al borde de arriba, con sus
// cuatrimestres en columnas.

/** Un año con los cuatrimestres que la ficha lista debajo */
interface TeclabAño {
  año: string;
  cuatrimestres: TeclabPeriodo[];
}

function agruparPorAño(periodos: TeclabPeriodo[]): TeclabAño[] {
  const años: TeclabAño[] = [];
  for (const periodo of periodos) {
    const ultimo = años[años.length - 1];
    if (ultimo && ultimo.año === periodo.año) ultimo.cuatrimestres.push(periodo);
    else años.push({ año: periodo.año, cuatrimestres: [periodo] });
  }
  return años;
}

function SlidePlan({ carrera, periodos, acento }: { carrera: Carrera; periodos: TeclabPeriodo[]; acento: string }) {
  const años = useMemo(() => agruparPorAño(periodos), [periodos]);
  // -1 = plan completo, >= 0 = un año
  const [activo, setActivo] = useState(-1);
  const visibles = activo === -1 ? años : [años[activo]];
  const titulo = activo === -1 ? 'Plan completo' : años[activo]?.año;
  const textoActivo = textoSobreAcentoTeclab(acento);
  // Planos y opacos, sin filete (22/11/2026): el apagado es la superficie alta.
  const estiloBoton = (encendido: boolean) =>
    encendido
      ? { background: acento, color: textoActivo }
      : { background: SUPERFICIE, color: CLARO[acento] };

  // En mobile no hay indice al costado: el plan va entero y las pastillas de
  // arriba llevan a cada año. La que esta encendida y el boton flotante salen
  // de lo que se esta viendo, como en el plan de las carreras de Siglo 21.
  const marcoRef = useRef<HTMLDivElement>(null);
  const [añoVisible, setAñoVisible] = useState(0);
  const [alFinal, setAlFinal] = useState(false);

  const posicionDe = (el: HTMLElement, marco: HTMLElement) =>
    el.getBoundingClientRect().top - marco.getBoundingClientRect().top + marco.scrollTop;

  useEffect(() => {
    const marco = marcoRef.current;
    if (!marco) return;
    const alScrollear = () => {
      const items = Array.from(marco.querySelectorAll<HTMLElement>('[data-año]'));
      if (!items.length) return;
      // Al fondo del scroll el ultimo año ya no llega a la cabecera, asi que
      // se lo da por visible a mano: si no, la pastilla nunca se enciende.
      const final = marco.scrollHeight - marco.scrollTop - marco.clientHeight < 40;
      setAlFinal(final);
      if (final) {
        setAñoVisible(items.length - 1);
        return;
      }
      let cerca = 0;
      let distancia = Infinity;
      items.forEach((el, i) => {
        const d = Math.abs(posicionDe(el, marco) - marco.scrollTop);
        if (d < distancia) {
          distancia = d;
          cerca = i;
        }
      });
      setAñoVisible(cerca);
    };
    marco.addEventListener('scroll', alScrollear, { passive: true });
    return () => marco.removeEventListener('scroll', alScrollear);
  }, [años.length]);

  const irAlAño = useCallback((i: number) => {
    const marco = marcoRef.current;
    const el = marco?.querySelector<HTMLElement>(`[data-año="${i}"]`);
    if (marco && el) marco.scrollTo({ top: Math.max(0, posicionDe(el, marco) - 10), behavior: comportamientoScroll() });
  }, []);

  const siguienteAño = añoVisible + 1 < años.length ? años[añoVisible + 1] : null;

  return (
    <div className="teclab-slide h-full flex flex-col gap-3 p-4 sm:p-6 overflow-hidden">
      {/* Rotulos a tamaño legible (22/11/2026): a 0,5-0,6 rem no se leian. */}
      <div className="flex-shrink-0 flex items-baseline justify-between gap-3">
        {/* nowrap: a 375 px, con «cuatrimestres», los dos rotulos se partian
            en dos renglones. En el telefono van con menos espaciado. */}
        <p className="whitespace-nowrap text-xs sm:text-sm font-black uppercase tracking-etiqueta sm:tracking-etiqueta-ancha" style={{ color: CLARO[acento] }}>
          Plan de estudios
        </p>
        <span className="whitespace-nowrap text-3xs sm:text-xs font-bold uppercase tracking-wide sm:tracking-etiqueta text-white/65">
          {/* En el telefono sobra el conteo de cuatrimestres: lo que dice el
              rotulo de arriba ya alcanza, y partia el renglon (22/11/2026). */}
          <span className="sm:hidden">{carrera.duracion}</span>
          <span className="hidden sm:inline">{periodos.length} cuatrimestres · {carrera.duracion}</span>
        </span>
      </div>

      {/* Mobile: un solo borde para las pastillas y el contenido, con una
          divisoria entre ambos (22/11/2026). */}
      <div
        className="md:hidden flex-1 min-h-0 flex flex-col overflow-hidden rounded-lg border"
        style={{ borderColor: bordePlan }}
      >
        <div className="flex gap-1.5 overflow-x-auto p-1.5">
          {años.map((a, i) => (
            <button
              key={i}
              onClick={() => irAlAño(i)}
              className="flex-1 min-h-[2.5rem] whitespace-nowrap px-3 py-2 rounded text-xs font-black uppercase tracking-amplio transition-all cursor-pointer"
              style={estiloBoton(añoVisible === i)}
            >
              {a.año}
            </button>
          ))}
        </div>

        {/* El marco va aparte del scroll para que el boton flotante quede quieto
            en la esquina en vez de irse con el contenido. */}
        <div className="relative flex-1 min-h-0 border-t" style={{ borderColor: bordePlan }}>
          <div
            ref={marcoRef}
            className="teclab-superficie-honda h-full overflow-y-auto custom-scrollbar p-2.5 flex flex-col gap-2.5"
          >
          {años.map((a, i) => {
            // El ultimo año ocupa el marco entero -min-h-full- para que su
            // rotulo pueda llegar arriba de todo: si no, "Ver ..." se queda a
            // mitad de camino y el año arranca por la mitad de la pantalla.
            const ultimo = i === años.length - 1 && años.length > 1;
            return (
              <div key={i} data-año={i} className={`flex-shrink-0 flex flex-col gap-2.5 ${ultimo ? 'min-h-full' : ''}`}>
                <p className={`text-[0.95rem] font-black text-white uppercase tracking-wider pb-1 border-b border-white/10 ${i > 0 ? 'mt-2' : ''}`}>
                  {a.año}
                </p>
                {a.cuatrimestres.map((c, j) => (
                  <PeriodoDetalle key={j} periodo={c} acento={acento} />
                ))}
              </div>
            );
          })}
        </div>

        {/* Sin velos con degradé arriba y abajo (22/11/2026): que el contenido
            sigue ya lo avisan el boton flotante y la barra de scroll. */}
        {(siguienteAño || alFinal) && (
          <button
            onClick={() => {
              if (alFinal) marcoRef.current?.scrollTo({ top: 0, behavior: comportamientoScroll() });
              else irAlAño(añoVisible + 1);
            }}
            className="absolute bottom-3 right-3 flex items-center gap-1.5 px-3.5 py-2 rounded-full cursor-pointer transition-all"
            style={{ background: acento, color: textoActivo }}
          >
            {alFinal ? (
              <>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                </svg>
                <span className="text-2xs font-black uppercase tracking-wider whitespace-nowrap">Inicio</span>
              </>
            ) : (
              <>
                <span className="text-2xs font-black uppercase tracking-wider whitespace-nowrap">Ver {siguienteAño?.año}</span>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </>
            )}
          </button>
        )}
        </div>
      </div>

      {/* Desktop: indice a la izquierda y el contenido a la derecha */}
      {/* Marco plano: el indice va en un tono mas hondo y eso alcanza para
          separarlo del contenido, sin filete ni barra de acento (22/11/2026). */}
      <div
        className="teclab-superficie-honda hidden md:flex flex-1 min-h-0 flex-row overflow-hidden rounded-lg border"
        style={{ borderColor: bordePlan }}
      >
        <div
          className="teclab-superficie-baja flex-shrink-0 flex flex-col gap-1 p-1.5 overflow-y-auto w-[11.5rem] border-r custom-scrollbar"
          style={{ borderColor: bordePlan }}
        >
          <button
            onClick={() => setActivo(-1)}
            className="flex-shrink-0 flex items-center gap-1.5 px-2.5 py-2 rounded text-2xs font-black uppercase tracking-amplio text-left transition-all cursor-pointer"
            style={estiloBoton(activo === -1)}
          >
            <svg className="w-3 h-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
            </svg>
            Plan completo
          </button>

          <div className="flex-shrink-0 h-px mx-1 my-0.5 bg-white/10" />

          {años.map((a, i) => (
            <button
              key={i}
              onClick={() => setActivo(i)}
              className="flex-shrink-0 px-2.5 py-2 rounded text-2xs font-black uppercase tracking-amplio text-left transition-all cursor-pointer"
              style={estiloBoton(activo === i)}
            >
              {a.año}
            </button>
          ))}
        </div>

        {/* El rotulo de lo que se esta viendo queda fijo arriba y el contenido
            arranca pegado a el: con el año centrado en el alto, uno de pocas
            materias flotaba en el medio del marco. */}
        <div className="flex-1 min-h-0 flex flex-col">
          <p className="flex-shrink-0 px-4 py-2 text-sm font-black uppercase tracking-[0.12em] text-white border-b border-white/10">
            {titulo}
          </p>
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 py-3 flex flex-col gap-4">
            {visibles.map((a, i) =>
              a ? (
                <div key={i} className="flex-shrink-0 flex flex-col gap-4">
                  {/* Apilados uno abajo del otro, la linea es lo que separa un
                      año del siguiente. */}
                  {i > 0 && <div className="h-px bg-white/10" />}
                  {/* Con un solo año a la vista el rotulo ya esta en la barra de
                      arriba, asi que no se repite. */}
                  <AñoDetalle año={a} acento={acento} conTitulo={activo === -1} />
                </div>
              ) : null,
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Un año del plan: el rotulo arriba y los cuatrimestres en columnas */
function AñoDetalle({ año, acento, conTitulo }: { año: TeclabAño; acento: string; conTitulo?: boolean }) {
  return (
    <div>
      {conTitulo && (
        <p className="text-base font-black text-white uppercase tracking-wider mb-3 pb-1 border-b border-white/10">
          {año.año}
        </p>
      )}
      <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(${año.cuatrimestres.length}, minmax(0,1fr))` }}>
        {año.cuatrimestres.map((c, i) => (
          <div key={i}>
            <p className="text-xs font-black uppercase tracking-etiqueta-ancha" style={{ color: CLARO[acento] }}>
              {c.label}
            </p>
            <ListaMaterias materias={c.materias} acento={acento} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Tarjeta de un cuatrimestre, para el plan en mobile. El año no se repite
 *  adentro: ya esta en el rotulo que encabeza al grupo. */
function PeriodoDetalle({ periodo, acento }: { periodo: TeclabPeriodo; acento: string }) {
  return (
    // Plana y opaca, sin filete ni barra de acento (22/11/2026).
    <div className="teclab-superficie flex-shrink-0 rounded p-3">
      <p className="text-xs font-black uppercase tracking-etiqueta-ancha" style={{ color: CLARO[acento] }}>
        {periodo.label}
      </p>
      <ListaMaterias materias={periodo.materias} acento={acento} />
    </div>
  );
}

function ListaMaterias({ materias, acento }: { materias: string[]; acento: string }) {
  return (
    <ul className="flex flex-col gap-1.5 mt-2 md:mt-3">
      {materias.map((materia, i) => (
        <li key={i} className="flex items-start gap-2 text-[0.78rem] md:text-[0.92rem] text-[#a9c4d6] leading-snug">
          <span className="mt-[0.5em] w-1 h-1 rounded-full flex-shrink-0" style={{ background: acento }} />
          <span>{materia}</span>
        </li>
      ))}
    </ul>
  );
}

// ── Slide 4: cierre ──
function SlideCierre({
  carrera,
  acento,
  ficha,
  sinPrecio,
  onVerPrecio,
  onAvisame,
}: {
  carrera: Carrera;
  acento: string;
  ficha: TeclabFicha | null;
  /** Falta el precio vigente en la casa: se rotula pendiente, sin pedir el mail. */
  sinPrecio: boolean;
  onVerPrecio: () => void;
  onAvisame: () => void;
}) {
  const { modalidad } = parseEnfoqueTeclab(carrera.enfoque);
  // Una anunciada no tiene ficha oficial ni segunda foto: el fondo es su
  // portada de stock, para que el cierre no quede como un cuadro vacío.
  const fondo = ficha?.imagenCierre ?? getPortadaTeclab(carrera);
  // Los datos van como chips, igual que en la portada. Con cuadros rotulados
  // eran cuatro cintas largas que traian scroll; con dos, dos cajitas sueltas
  // en medio de la nada. El titulo y el certificado ya estan en la portada.
  const chips = [modalidad, carrera.duracion, credencialTeclab(carrera), ...(sinPrecio ? ['Precio pendiente'] : [])].filter(Boolean);
  const waHref = `https://wa.me/${numeroWhatsAppDe('teclab')}?text=${encodeURIComponent(mensajeWhatsAppPrecios(carrera))}`;

  return (
    <div data-scroll-lectura className="teclab-slide teclab-cierre h-full flex flex-col gap-3 p-5 sm:p-7 overflow-y-auto custom-scrollbar">
      {/* La segunda foto de la ficha (o la portada de una anunciada), de fondo
          y bajo un velo tinta */}
      {fondo && (
        <div className="teclab-cierre-fondo" aria-hidden="true">
          <ImagenResponsiva ruta={fondo} alt="" fill sizes="(max-width: 768px) 100vw, 64rem" className="object-cover" />
          <div className="teclab-cierre-velo" />
        </div>
      )}

      {/* Todo el contenido es un solo bloque centrado en el alto (el centrado va
          en modales.css, con `safe` para que se apague si no entra). Repartido
          entre las dos puntas quedaba un hueco en el medio. */}
      <div className="flex-shrink-0 flex flex-col gap-2.5">
        {/* Centrado tambien en desktop: alineado a la izquierda, el titulo y los
            chips quedaban desbalanceados contra el logo y la foto de fondo, que
            ya estan al medio. */}
        <h3 className="text-[2.2rem] min-[380px]:text-[2.6rem] sm:text-4xl font-black text-white uppercase leading-[0.95] tracking-tight text-center">
          Educación para
          <span className="block" style={{ color: acento }}>
            cambiarlo todo
          </span>
        </h3>

        <div className="flex flex-wrap justify-center gap-1.5">
          {chips.map(c => (
            <span key={c} className="teclab-chip">
              {c}
            </span>
          ))}
        </div>

        {/* El aviso de inicio va en el cierre, donde sobra lugar y queda junto
            a los botones de contacto. Una anunciada no tiene fecha de inicio. */}
        {!carrera.proximamente && (
          <AvisoInicioTeclab carrera={carrera} acento={acento} className="teclab-aviso-inicio self-center" />
        )}
      </div>

      {/* Bloque de contacto, pegado al titulo. En el telefono los botones van
          mas altos y en una columna: a media pantalla cada uno se leia como un
          boton chico perdido abajo de una foto grande. */}
      <div className="flex-shrink-0 flex flex-col gap-2.5">
        {ficha?.partner && <BloqueCocreacion ficha={ficha} acento={acento} solido />}

        {/* Un solo boton. Al lado habia otro con la direccion de la sede, que
            abria Google Maps: la carrera se cursa 100% online y a un lead que
            vive lejos una direccion le lee como un requisito de asistencia.
            El precio se ve a cambio del mail y el celular en el slide
            siguiente, al que lleva este boton; WhatsApp queda a la vista abajo. */}
        {/* Una anunciada no tiene precio que mostrar: en su lugar, el aviso de
            apertura y WhatsApp, a la vista en el cuerpo y no sólo en el pie. */}
        {carrera.proximamente || sinPrecio ? (
          <AccesoAviso
            acento={acento}
            textoAcento={textoSobreAcentoTeclab(acento)}
            waHref={`https://wa.me/${numeroWhatsAppDe('teclab')}?text=${encodeURIComponent(mensajeWhatsAppInfo(carrera))}`}
            onAvisame={onAvisame}
          />
        ) : (
          <AccesoVerPrecio
            acento={acento}
            textoAcento={textoSobreAcentoTeclab(acento)}
            waHref={waHref}
            onVerPrecio={onVerPrecio}
          />
        )}

        {/* Lockup oficial: la carrera es de Teclab y articula con la Siglo 21 */}
        <Image
          src="/imagenes/teclab/logo-teclab-siglo21.webp"
          alt="Teclab, Instituto Técnico Superior — Universidad Siglo 21"
          width={380}
          height={69}
          className="h-8 w-auto mx-auto opacity-80"
        />
      </div>
    </div>
  );
}

// ── Slide 5: ver precio ──
// Va despues del cierre y se llega con su boton «Ver precio», con «Siguiente»
// o con las flechas, como a cualquier otro slide. Era una ventana encima del
// modal; como slide no tapa nada y se vuelve con «Anterior».
function SlideVerPrecio({
  carrera,
  acento,
  activo,
  pedido,
  ref,
  onInscribirse,
}: {
  carrera: Carrera;
  acento: string;
  activo: boolean;
  /** Toques de «Ver precio» en el cierre (ver `pedidoPrecio`). */
  pedido: number;
  ref: React.Ref<HTMLDivElement>;
  onInscribirse: () => void;
}) {
  const waHref = `https://wa.me/${numeroWhatsAppDe('teclab')}?text=${encodeURIComponent(mensajeWhatsAppPrecios(carrera))}`;
  // Con el precio ya a la vista, el mensaje dice que lo vio (ver `mensajeWhatsAppPrecioVisto`).
  const waHrefPrecioVisto = `https://wa.me/${numeroWhatsAppDe('teclab')}?text=${encodeURIComponent(mensajeWhatsAppPrecioVisto(carrera))}`;

  return (
    // tabIndex -1: el boton «Ver precio» del cierre pasa el foco aca, y no al
    // campo de mail, que en el telefono abriria el teclado y taparia los botones.
    <div
      ref={ref}
      tabIndex={-1}
      data-scroll-lectura className="teclab-slide vp-slide h-full flex flex-col p-4 sm:p-7 overflow-y-auto custom-scrollbar outline-none"
    >
      <PanelVerPrecio
        carreraId={carrera.id}
        slug={tieneInscripcionPropia(carrera) ? carreraToSlug(carrera) : undefined}
        nombreCarrera={carrera.nombre_corto || carrera.nombre}
        duracion={carrera.duracion}
        acento={acento}
        acentoClaro={CLARO[acento] ?? acento}
        textoAcento={textoSobreAcentoTeclab(acento)}
        waHref={waHref}
        waHrefPrecioVisto={waHrefPrecioVisto}
        activo={activo}
        pedido={pedido}
        onInscribirse={onInscribirse}
      />
    </div>
  );
}

// El que sigue al precio: la preinscripción ahí mismo, con el mail y el
// celular que ya dejó (ver `preinscripcion-teclab.tsx`).
function SlidePreinscripcion({
  carrera,
  acento,
  activo,
  onEnviada,
  ref,
}: {
  carrera: Carrera;
  acento: string;
  activo: boolean;
  onEnviada: () => void;
  ref: React.Ref<HTMLDivElement>;
}) {
  const waHref = `https://wa.me/${numeroWhatsAppDe('teclab')}?text=${encodeURIComponent(mensajeWhatsAppPrecioVisto(carrera))}`;
  // La foto de la carrera de fondo: alguien en la profesión, justo cuando se
  // decide. El formulario va encima en una tarjeta sólida.
  const fondo = getPortadaTeclab(carrera);
  return (
    <div ref={ref} tabIndex={-1} data-scroll-lectura className="teclab-slide vp-slide pt-slide h-full flex flex-col p-4 sm:p-7 overflow-y-auto custom-scrollbar outline-none">
      {fondo && (
        <div className="pt-fondo" aria-hidden="true">
          <ImagenResponsiva ruta={fondo} alt="" fill sizes="(max-width: 768px) 100vw, 64rem" className="object-cover" />
          <div className="pt-velo" />
        </div>
      )}
      <PreinscripcionTeclab
        carrera={carrera.nombre}
        carreraId={carrera.id}
        nombreCarrera={carrera.nombre_corto || carrera.nombre}
        activo={activo}
        acento={acento}
        acentoClaro={CLARO[acento] ?? acento}
        textoAcento={textoSobreAcentoTeclab(acento)}
        waHref={waHref}
        onEnviada={onEnviada}
      />
    </div>
  );
}

/** Un campo de texto tiene las flechas para mover el cursor, no para pasar de slide. */
function esCampoEditable(destino: EventTarget | null): boolean {
  if (!(destino instanceof HTMLElement)) return false;
  return destino.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(destino.tagName);
}

// ── Modal ──
export default function TeclabModal({ carrera, onClose }: Props) {
  const curso = esCursoTeclab(carrera);
  const { clase, acento } = getMarcoTeclab(carrera);
  const textoAcento = textoSobreAcentoTeclab(acento);

  const ficha = useMemo(() => getFichaTeclab(carrera), [carrera]);
  // En los cursos plan_estudios no es un temario por cuatrimestre sino como se
  // cursa: una lista de vinetas, del mismo formato que las competencias.
  const periodos = useMemo(
    () => (curso ? [] : parsePlanTeclab(carrera.plan_estudios)),
    [carrera.plan_estudios, curso],
  );
  const cursada = useMemo(
    () => (curso ? parseCompetenciasTeclab(carrera.plan_estudios) : []),
    [carrera.plan_estudios, curso],
  );

  const [idx, setIdx] = useState(0);
  const { dialogRef, closeBtnRef, abierto, cerrar: handleClose } = useFocoModal({ onClose });
  const precioRef = useRef<HTMLDivElement>(null);
  const preinscripcionRef = useRef<HTMLDivElement>(null);

  // Recorrido de esta apertura: a qué slide llega, en cuál se cierra sin hacer
  // nada y desde cuál toca una CTA. Una medición por montaje del modal.
  const [medicion] = useState(() => {
    const slug = carreraToSlug(carrera);
    // En el modal, inscribirse cierra el modal: después ya no hay «cerrado».
    return crearMedicionTeclab(
      (evento, paso) => trackEmbudoTeclab('modal', slug, evento, paso),
      ['whatsapp', 'inscripcion'],
    );
  });
  const pasoRef = useRef<PasoTeclab>('portada');

  // Cuenta los toques de «Ver precio» del cierre. Con el mail y el celular ya
  // recordados, el slide del precio lo pide solo; llegar con «Siguiente» no lo
  // pide.
  const [pedidoPrecio, setPedidoPrecio] = useState(0);
  // Sin precio publicado por la casa no se piden los datos: se rotula pendiente.
  const sinPrecio = carrera.proximamente || precioPendiente(carrera);

  // El slide del precio es una funcion del slide activo (monta el captcha
  // recien cuando se ve); el resto son nodos fijos, asi pasar de slide no los
  // vuelve a renderizar.
  const slides = useMemo(() => {
    const s: { key: string; node: React.ReactNode | ((activo: boolean) => React.ReactNode) }[] = [
      {
        key: 'portada',
        node: (
          <SlidePortada carrera={carrera} acento={acento} ficha={ficha} />
        ),
      },
    ];
    if (cursada.length) {
      s.push({
        key: 'cursada',
        node: <SlideCompetencias rotulo="Cómo se cursa" competencias={cursada} salida="" acento={acento} />,
      });
    }
    if (periodos.length) s.push({ key: 'plan', node: <SlidePlan carrera={carrera} periodos={periodos} acento={acento} /> });
    const indicePrecio = s.length + 1;
    const irAPrecio = () => {
      setPedidoPrecio(n => n + 1);
      setIdx(indicePrecio);
      // Sin `preventScroll` el navegador correria el carrusel para mostrar el
      // slide de golpe, sin la transicion. Un cuadro después: hasta que React
      // aplica el cambio de slide, el del precio sigue `inert` y no toma foco.
      requestAnimationFrame(() => precioRef.current?.focus({ preventScroll: true }));
    };
    // Igual que «Preinscribite» del pie: la carrera viaja elegida al
    // formulario de preinscripción y el modal se cierra.
    const avisar = () => {
      medicion.cta('inscripcion', 'cierre');
      pedirCarreraEnFormulario(carrera.id);
      handleClose();
      setTimeout(() => {
        // En la home ya no hay preinscripción: cae al contacto.
        (document.getElementById('preinscripcion') ?? document.getElementById('formulario'))?.scrollIntoView({ behavior: comportamientoScroll() });
      }, 350);
    };
    s.push({ key: 'cierre', node: <SlideCierre carrera={carrera} acento={acento} ficha={ficha} sinPrecio={sinPrecio} onVerPrecio={irAPrecio} onAvisame={avisar} /> });
    // Sin inscripcion abierta ni precio publicado no hay nada que pedir.
    if (!sinPrecio) {
      const indicePreinscripcion = s.length + 1;
      s.push({
        key: 'precio',
        node: (activo: boolean) => (
          <SlideVerPrecio
            ref={precioRef} carrera={carrera} acento={acento} activo={activo} pedido={pedidoPrecio}
            onInscribirse={() => {
              setIdx(indicePreinscripcion);
              // El botón que se tocó queda inert: el foco pasa al slide nuevo
              // (al contenedor, no a un campo, para no abrir el teclado).
              requestAnimationFrame(() => preinscripcionRef.current?.focus({ preventScroll: true }));
            }}
          />
        ),
      });
      // La preinscripción enviada es la conversión del modal: la inscripción
      // desde este slide (paso propio desde la migración 0018).
      s.push({
        key: 'preinscripcion',
        node: (activo: boolean) => (
          <SlidePreinscripcion
            ref={preinscripcionRef}
            carrera={carrera} acento={acento} activo={activo}
            onEnviada={() => medicion.cta('inscripcion', 'preinscripcion')}
          />
        ),
      });
    }
    return s;
  }, [carrera, acento, cursada, ficha, periodos, pedidoPrecio, handleClose, sinPrecio, medicion]);

  const nombre = carrera.nombre_corto || carrera.nombre;

  const pasoActual = slides[idx]?.key;
  useEffect(() => {
    if (!pasoValido('modal', pasoActual)) return;
    pasoRef.current = pasoActual;
    medicion.alcanzar(pasoActual);
  }, [pasoActual, medicion]);

  // Las CTA son enlaces repartidos por varios slides y el pie: un solo
  // listener en captura las ve todas, antes de que la de inscripción cierre el
  // modal. Cerrar la pestaña con el modal abierto también es irse sin escribir.
  useEffect(() => {
    const dialogo = dialogRef.current;
    const alHacerClic = (evento: MouseEvent) => {
      const enlace = (evento.target as Element | null)?.closest?.('a[href]');
      const destino = enlace ? ctaDelEnlace(enlace.getAttribute('href') ?? '') : null;
      if (destino === 'whatsapp' || destino === 'inscripcion') medicion.cta(destino, pasoRef.current);
    };
    const alSalir = (evento: PageTransitionEvent) => {
      if (!evento.persisted) medicion.cerrar(pasoRef.current);
    };
    dialogo?.addEventListener('click', alHacerClic, true);
    window.addEventListener('pagehide', alSalir);
    return () => {
      dialogo?.removeEventListener('click', alHacerClic, true);
      window.removeEventListener('pagehide', alSalir);
    };
  }, [dialogRef, medicion]);

  const cerrarMidiendo = useCallback(() => {
    medicion.cerrar(pasoRef.current);
    handleClose();
  }, [medicion, handleClose]);

  // Escape y Tab los maneja useFocoModal; las flechas pasan de slide.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && esCampoEditable(e.target)) return;
      if (e.key === 'ArrowRight') {
        setIdx(i => Math.min(slides.length - 1, i + 1));
        return;
      }
      if (e.key === 'ArrowLeft') {
        setIdx(i => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [slides.length]);

  const waHref = `https://wa.me/${numeroWhatsAppDe('teclab')}?text=${encodeURIComponent(mensajeWhatsAppInfo(carrera))}`;
  // Abierta o anunciada, el CTA va a la preinscripción, como en la ficha de
  // /carreras. Una anunciada termina ahí: se guarda y avisa por Telegram, sin
  // precio ni autoinscripción.
  const destinoFormulario = '#preinscripcion';
  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/carreras/${carreraToSlug(carrera)}` : '';
  const { compartir, estado: estadoCompartir } = useCompartir(shareUrl, carrera.nombre);

  return (
    <ModalShell
      dialogRef={dialogRef}
      abierto={abierto}
      onCerrar={cerrarMidiendo}
      aria-label={`Detalles de ${carrera.nombre}`}
      colorVelo="rgba(3,10,16,0.86)"
      className={clase}
      datos={{ 'data-teclab-caja': '' }}
      style={{
        background: '#071822',
        border: `2px solid ${acento}`,
        boxShadow: `0 0 50px ${acento}40`,
      }}
    >
        {/* Encabezado: la marca del instituto vive aca, no en cada slide */}
        <div
          className="teclab-modal-header flex-shrink-0 px-4 py-2.5 sm:px-6 sm:py-3 border-b"
          style={{ background: '#04121a', borderColor: `${acento}59` }}
        >
          <div className="relative flex justify-between items-center gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Logotipo oficial, tal como lo publica teclab.edu.ar */}
              <Image
                src="/imagenes/teclab/logo-teclab.webp"
                alt="Teclab, Instituto Técnico Superior"
                width={296}
                height={100}
                className="h-8 sm:h-10 w-auto flex-shrink-0"
              />
              {idx > 0 && (
                <>
                  <span className="hidden sm:block w-px h-7 flex-shrink-0" style={{ background: 'rgba(255,255,255,0.18)' }} />
                  <h3 className="hidden sm:block text-sm md:text-base font-black text-white uppercase tracking-tight leading-tight truncate min-w-0">
                    {nombre}
                  </h3>
                </>
              )}
            </div>
            <button
              ref={closeBtnRef}
              onClick={cerrarMidiendo}
              className="w-8 h-8 sm:w-10 sm:h-10 flex-shrink-0 flex items-center justify-center rounded-full bg-red-600/20 text-red-500 hover:bg-red-600/40 hover:text-red-400 transition-colors"
              aria-label="Cerrar"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 sm:h-6 sm:w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Slides */}
        <div className="modal-vista-lectura flex-1 min-h-0 overflow-hidden relative" style={{ contain: 'strict' }}>
          <div
            className="flex h-full will-change-transform transition-transform duration-300 ease-[cubic-bezier(.4,0,.2,1)]"
            style={{ transform: `translateX(-${idx * 100}%)` }}
          >
            {slides.map((s, i) => (
              // Los slides fuera de la vista quedan inertes: si no, el tabulador
              // entraba a los campos de un formulario que no se ve.
              <div
                key={s.key}
                inert={idx !== i}
                aria-hidden={idx !== i || undefined}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} de ${slides.length}`}
                className="flex-shrink-0 w-full h-full overflow-hidden"
                style={{ contain: 'layout paint', backfaceVisibility: 'hidden', transform: 'translateZ(0)' }}
              >
                {typeof s.node === 'function' ? s.node(idx === i) : s.node}
              </div>
            ))}
          </div>
        </div>

        {/* Navegacion. En los extremos, Anterior y Siguiente quedan con
            aria-disabled y no con disabled: un boton deshabilitado suelta el
            foco y el teclado volvia a arrancar desde el principio. */}
        <div className="flex-shrink-0 flex justify-between items-center px-2 py-2.5 sm:px-6 sm:py-3 border-t" style={{ background: '#04121a', borderColor: `${acento}40` }}>
          <button
            onClick={() => setIdx(i => Math.max(0, i - 1))}
            aria-disabled={idx === 0}
            aria-label="Slide anterior"
            className="flex items-center gap-1 sm:gap-2 text-3xs sm:text-sm font-bold uppercase tracking-wider px-2 py-1.5 sm:px-4 sm:py-2 rounded transition-all aria-disabled:opacity-30 aria-disabled:cursor-default"
            style={{ color: CLARO[acento], boxShadow: `inset 0 0 0 1px ${acento}73` }}
          >
            <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            <span className="hidden min-[360px]:inline">Anterior</span>
          </button>
          {/* El punto se ve de 8 px, pero el boton mide 24 de alto y de ancho
              minimo: el blanco tactil que pide WCAG 2.5.8. En px y no en rem:
              la raiz baja a 13 px y 1.5rem quedaba en 20. */}
          <div className="flex justify-center items-center">
            {slides.map((s, i) => (
              <button
                key={s.key}
                onClick={() => setIdx(i)}
                className="flex items-center justify-center h-[24px] min-w-[24px] px-[8px] cursor-pointer"
                aria-label={`Ir a slide ${i + 1}`}
                aria-current={idx === i ? 'step' : undefined}
              >
                <span
                  aria-hidden="true"
                  className="block rounded-full transition-all"
                  style={{
                    width: idx === i ? 22 : 8,
                    height: 8,
                    background: idx === i ? acento : 'rgba(255,255,255,0.25)',
                  }}
                />
              </button>
            ))}
          </div>
          {/* Navegar entre slides no compite con inscribirse: el relleno del
              acento queda para "Inscribite ya", el unico CTA del modal. */}
          <button
            onClick={() => setIdx(i => Math.min(slides.length - 1, i + 1))}
            aria-disabled={idx === slides.length - 1}
            aria-label="Slide siguiente"
            className="flex items-center gap-1 sm:gap-2 text-white text-3xs sm:text-sm font-bold uppercase tracking-wider px-2 py-1.5 sm:px-4 sm:py-2 rounded transition-all aria-disabled:opacity-30 aria-disabled:cursor-default hover:bg-white/15 aria-disabled:hover:bg-transparent"
            style={{ background: 'rgba(255,255,255,0.09)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.25)' }}
          >
            <span className="hidden min-[360px]:inline">Siguiente</span>
            <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* Pie */}
        <div className="flex-shrink-0 p-3 border-t flex flex-wrap gap-2 items-center" style={{ background: '#04121a', borderColor: `${acento}59` }}>
          <div className="order-1 sm:order-2 w-full sm:w-auto flex items-center gap-2 justify-end sm:flex-shrink-0">
            <a
              href={waHref}
              target="_blank"
              rel="noopener nofollow"
              className="flex items-center justify-center gap-2 px-4 py-2 bg-[#25D366] text-white font-bold rounded-lg hover:brightness-110 transition-colors text-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              WhatsApp
            </a>
            <a
              href={tieneInscripcionPropia(carrera) ? rutaInscripcion(carrera) : destinoFormulario}
              onClick={e => {
                // Con inscripcion abierta va a la pagina dedicada, que envia
                // la solicitud en un paso; el formulario de abajo queda para
                // las que no la tienen.
                if (tieneInscripcionPropia(carrera)) return;
                e.preventDefault();
                // La carrera viaja con el clic: abajo el formulario la elige
                // sola, en vez de dejar al lead buscando lo que ya eligio.
                pedirCarreraEnFormulario(carrera.id);
                handleClose();
                setTimeout(() => {
                  (document.getElementById(destinoFormulario.slice(1)) ?? document.getElementById('formulario'))?.scrollIntoView({ behavior: comportamientoScroll() });
                }, 350);
              }}
              className="flex-1 sm:flex-none sm:w-36 flex items-center justify-center gap-2 py-2 font-bold rounded-lg hover:brightness-110 transition-colors text-sm whitespace-nowrap"
              style={{ background: acento, color: textoAcento }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {carrera.proximamente ? 'Preinscribite' : 'Inscribite ya'}
            </a>
          </div>

          <div className="order-2 sm:order-1 w-full sm:flex-1 flex items-center gap-1.5 min-w-0">
            <input
              type="text"
              readOnly
              value={shareUrl}
              onClick={e => (e.target as HTMLInputElement).select()}
              className="flex-1 min-w-0 px-3 py-2 rounded-lg text-[11px] font-mono focus:outline-none cursor-text transition-colors truncate"
              style={{ background: '#0d222e', border: `1px solid ${acento}59`, color: '#6b9fc0' }}
            />
            <button
              onClick={compartir}
              title="Compartir enlace"
              className="w-36 flex-shrink-0 flex items-center justify-center gap-1.5 py-2 font-bold rounded-lg hover:brightness-110 transition-colors text-sm"
              style={{ background: 'transparent', border: `1px solid ${acento}`, color: CLARO[acento] }}
            >
              <IconoCompartir estado={estadoCompartir} />
              <span>{textoCompartir(estadoCompartir)}</span>
            </button>
            <AvisoCompartir estado={estadoCompartir} />
          </div>
        </div>
    </ModalShell>
  );
}
