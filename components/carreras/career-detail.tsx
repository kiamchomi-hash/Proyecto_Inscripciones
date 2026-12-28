// Detalle de carrera renderizado en el servidor: todo el contenido importante
// permanece en el HTML para que cada URL sea una pagina real e indexable.

import { numeroWhatsAppDe } from '@/lib/whatsapp';
import Image from 'next/image';
import Link from 'next/link';
import ImagenResponsiva from '@/components/imagenes/imagen-responsiva';
import { altPortadaCarrera } from './alt-portadas';
import type { CSSProperties, ReactNode } from 'react';
import type { Carrera, CarreraEnlace } from '@/components/index/types';
import { carreraToSlug, carreraFullName } from '@/components/index/types';
import {
  articulaConSiglo21,
  datoTeclab,
  esCursoTeclab,
  esTeclab,
  getFichaTeclab,
  parseCompetenciasTeclab,
  parseEnfoqueTeclab,
  parsePlanTeclab,
  partirDescripcionTeclab,
} from '@/components/index/teclab';
import { getResolucionesTeclab } from '@/components/index/resoluciones-teclab';
import { getPlanOficialTeclab } from '@/components/index/planes-teclab';
import CareerInfoButton from './career-info-button';
import StickyEnrollmentCta from './sticky-enrollment-cta';
import ResaltarInscripcion from './resaltar-inscripcion';
import DescargarPlan from './descargar-plan';
import FormularioRapido from './formulario-rapido';
import PrecioFichaTeclab, { ANCLA_PRECIO } from './precio-ficha-teclab';
import {
  getCareerPrefix,
  getPortada,
  imagenHeroCarrera,
  getPlanSlide,
  periodosTeclabToAnios,
  planSlideToAnios,
  planSlideToExtras,
  contarMaterias,
  tienePlanDeEstudios,
  mensajeWhatsAppInfo,
  modalidadCorta,
} from './career-content';
import { rutaInscripcion, tieneInscripcionPropia } from './inscripcion-carrera';
import type { Equivalente } from './carrera-equivalente';

interface Props {
  carrera: Carrera;
  relacionadas: CarreraEnlace[];
  /** La ficha de la otra casa con la que Google la confunde (ver carrera-equivalente.ts). */
  equivalente?: Equivalente | null;
}

type CareerStyle = CSSProperties & {
  '--career-accent': string;
  '--career-accent-bright': string;
  '--career-ink': string;
  '--career-soft': string;
  '--career-hero-position': string;
  '--career-hero-position-mobile': string;
  '--career-hero-scale': string;
  '--career-hero-origin': string;
  '--career-hero-origin-mobile': string;
  '--career-palabra': string;
};

const HERO_POSITIONS: Record<string, string> = {
  Abogacía: 'center top',
  'Licenciatura en Administración': 'center top',
  'Licenciatura en Administración Pública': 'center top',
  'Licenciatura en Comercio Internacional': 'center top',
  'Licenciatura en Educación (CCC)': 'center top',
  'Licenciatura en Informática': 'center top',
  'Licenciatura en Psicopedagogía (CCC)': 'center top',
  'Licenciatura en Relaciones Internacionales': 'center top',
  'Licenciatura en Relaciones Públicas e Institucionales': 'center top',
  'Profesorado Universitario para Nivel Secundario y Superior (CCC)': 'center top',
  'Tecnicatura en Administración y Gestión de Políticas Públicas': 'center top',
  'Tecnicatura en Gestión de Empresas Familiares': 'center top',
};

const HERO_SCALES: Record<string, string> = {
  'Tecnicatura en Administración y Gestión Tributaria': '1.15',
};

const HERO_ORIGINS: Record<string, string> = {
  'Tecnicatura en Administración y Gestión Tributaria': 'center center',
};

// En Teclab la foto móvil es una franja de 150 px: centrada, les cortaba la
// cabeza a las personas. Se sube el encuadre para que entre la cara.
const MOBILE_HERO_POSITIONS: Record<string, string> = {
  'Tecnicatura en Administración y Gestión Tributaria': 'center top',
  'Tecnicatura Superior en Data Science': 'center 15%',
  'Tecnicatura Superior en Cloud Administration': 'center 15%',
  'Tecnicatura Superior en Seguridad Informática': 'center 15%',
  'Tecnicatura Superior en Seguros': 'center 15%',
  'Tecnicatura Superior en Gestión Agraria': 'center 15%',
  'Tecnicatura Superior en Gestión Contable': 'center 15%',
  'Tecnicatura Superior en Gestión Hotelera': 'center 15%',
  'Tecnicatura Superior en Marketing Digital': 'center 15%',
  'Tecnicatura Superior en Experiencia del Cliente': 'center 15%',
  'Tecnicatura Superior en Relaciones Laborales': 'center 15%',
  'Tecnicatura Superior en Planificación y Organización de Eventos': 'center 15%',
};

const MOBILE_HERO_ORIGINS: Record<string, string> = {
  'Tecnicatura en Administración y Gestión Tributaria': 'center top',
};

// Sin children queda solo el rotulo: hay secciones donde el titulo grande no
// decia mas que el rotulo de arriba y era una linea de mas.
function SectionHeading({
  eyebrow,
  children,
}: {
  eyebrow: string;
  children?: ReactNode;
}) {
  return (
    <div className="career-section-heading">
      <span>{eyebrow}</span>
      {children && <h2>{children}</h2>}
    </div>
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

/**
 * Salida laboral de Teclab. La frase va entera: partirla por comas cambia el
 * sentido en varias carreras («Data Analyst… en empresas de tecnología, banca…»).
 */
function SalidaLaboral({ texto }: { texto: string }) {
  return (
    <div className="career-salida">
      <span className="career-salida-icono" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" />
        </svg>
      </span>
      <div>
        <h3>Salida laboral</h3>
        <p>{texto}</p>
      </div>
    </div>
  );
}

/** Pie de una tarjeta del plan: lo que se obtiene al cerrar ese año. */
function Hito({ tipo, rotulo, valor }: { tipo: 'certificado' | 'titulo'; rotulo: string; valor: string }) {
  return (
    <div className={`career-year-hito career-year-hito--${tipo}`}>
      <svg aria-hidden="true" viewBox="0 0 48 48">
        {tipo === 'certificado' ? (
          <>
            {/* Diploma con sello y cintas */}
            <path d="M8 8h32v22H8z" />
            <path d="M14 15h20M14 21h12" />
            <circle cx="32" cy="30" r="6" />
            <path d="m29 35-2 8 5-3 5 3-2-8" />
            <path d="m29.5 30 1.7 1.7 3.3-3.4" />
          </>
        ) : (
          <>
            {/* Birrete con borla */}
            <path d="M4 18 24 9l20 9-20 9z" />
            <path d="M12 22v9c0 3 5.4 6 12 6s12-3 12-6v-9" />
            <path d="M44 18v11" />
            <path d="m41.5 33 2.5-4 2.5 4z" />
          </>
        )}
      </svg>
      <p>
        <span>{rotulo}</span>
        {valor}
      </p>
    </div>
  );
}

// La grilla y el ancho del formulario deciden el corte, no el ancho de ventana.
// Medir las filas reales evita repetir los puntos de corte del CSS.
function animarFilasTeclab(grupo: HTMLDivElement | null) {
  if (!grupo || typeof ResizeObserver === 'undefined' || !grupo.animate) return;
  const botones = Array.from(grupo.querySelectorAll<HTMLElement>('.career-button'));
  if (botones.length !== 4) return;

  const movimiento = window.matchMedia('(prefers-reduced-motion: no-preference)');
  const medir = () => botones.map(boton => ({
    x: boton.offsetLeft, y: boton.offsetTop, ancho: boton.getBoundingClientRect().width,
  }));
  let anterior = medir();
  let animaciones: Animation[] = [];
  const cancelar = () => animaciones.forEach(animacion => animacion.cancel());
  const observador = new ResizeObserver(() => {
    const antes = anterior;
    cancelar();
    const ahora = medir();
    anterior = ahora;
    const doble = ahora[2].y !== ahora[0].y;
    if (doble === (antes[2].y !== antes[0].y)) return;
    if (!movimiento.matches || !antes[0].ancho || !ahora[0].ancho) return;

    animaciones = botones.map((boton, indice) => {
      const origen = antes[indice];
      const destino = ahora[indice];
      const dx = origen.x - destino.x;
      const dy = origen.y - destino.y;
      // Separar primero las filas y después ensanchar los botones. En el
      // camino inverso, juntarlas sólo cuando los cuatro vuelvan a entrar.
      // Compensar el ancho con el margen conserva el lugar de cada botón
      // en la fila sin estirar la tipografía ni los iconos con scaleX.
      const caja = (ancho: number) => ({
        minWidth: `${ancho}px`, maxWidth: `${ancho}px`,
        marginRight: `${destino.ancho - ancho - .1}px`, whiteSpace: 'nowrap',
      });
      const inicio = { ...caja(origen.ancho), translate: `${dx}px ${dy}px` };
      const fin = { ...caja(destino.ancho), translate: '0 0' };
      const paso = doble ? { ...inicio, translate: `${dx}px 0` } : { ...fin, translate: `0 ${dy}px` };
      return boton.animate([inicio, { ...paso, offset: doble ? .35 : .65 }, fin], {
        duration: 480, easing: 'cubic-bezier(.4, 0, .2, 1)',
      });
    });
  });
  observador.observe(grupo);
  movimiento.addEventListener('change', cancelar);
  return () => {
    observador.disconnect();
    movimiento.removeEventListener('change', cancelar);
    cancelar();
  };
}

export default function CareerDetail({ carrera, relacionadas, equivalente = null, preinscripcion, contacto }: Props & { preinscripcion?: ReactNode; contacto?: ReactNode }) {
  const isTeclabCourse = esCursoTeclab(carrera);
  // Las carreras de Teclab traen su material de la ficha oficial del instituto:
  // foto de portada, competencias, plan por periodo y el enlace a teclab.edu.ar.
  const isTeclab = esTeclab(carrera);
  // Los cursos traen el mismo material de texto que las tecnicaturas -foto,
  // competencias, perfil-, pero no un plan por cuatrimestre.
  const conMaterialTeclab = isTeclab || isTeclabCourse;
  const ficha = conMaterialTeclab ? getFichaTeclab(carrera) : null;
  // Resoluciones que Teclab publica al pie de su ficha oficial. Los cursos no
  // llevan y las anunciadas «Próximamente» todavía no las tienen.
  const resoluciones = isTeclab ? getResolucionesTeclab(carrera) : null;
  const articula = articulaConSiglo21(carrera);
  // Las tecnicaturas de Teclab con inscripción abierta llevan «Precio y financiación» en la
  // ficha, al final y antes de las relacionadas (ver precio-ficha-teclab.tsx).
  // Las anunciadas todavía no tienen precio.
  const conPrecio = isTeclab && !carrera.proximamente;
  // Teclab (tecnicaturas y cursos) usa la paleta oficial del instituto; el
  // resto del diseno vive en career-detail-teclab.css bajo `career-page--teclab`.
  const accent = conMaterialTeclab ? '#4AE2E7' : '#00c7b1';
  const accentBright = conMaterialTeclab ? '#8DEEF1' : '#70f0dc';
  const ink = conMaterialTeclab ? '#0C1824' : '#071d1b';
  const soft = conMaterialTeclab ? '#A4B1C2' : '#b7d1cd';
  const { prefix, cleanName } = getCareerPrefix(carrera);
  const nombreCompleto = carreraFullName(carrera);
  const portada = getPortada(carrera);
  // La misma foto que la precarga la página de Astro: si se calcularan por
  // separado, la precarga apuntaría a otra imagen.
  const heroImage = imagenHeroCarrera(carrera);
  const heroAlt = altPortadaCarrera(heroImage, nombreCompleto);
  const heroPosition =
    HERO_POSITIONS[nombreCompleto] ||
    portada?.imagen_desktop_position ||
    'center';
  const mobileHeroPosition =
    MOBILE_HERO_POSITIONS[nombreCompleto] ||
    HERO_POSITIONS[nombreCompleto] ||
    heroPosition;
  const titleLengthClass =
    cleanName.length > 45
      ? ' career-page--title-xl'
      : cleanName.length > 28
        ? ' career-page--title-long'
        : '';
  const careerStyle: CareerStyle = {
    '--career-accent': accent,
    '--career-accent-bright': accentBright,
    '--career-ink': ink,
    '--career-soft': soft,
    '--career-hero-position': heroPosition,
    '--career-hero-position-mobile': mobileHeroPosition,
    '--career-hero-scale': HERO_SCALES[nombreCompleto] || '1',
    '--career-hero-origin': HERO_ORIGINS[nombreCompleto] || 'center top',
    '--career-hero-origin-mobile':
      MOBILE_HERO_ORIGINS[nombreCompleto] ||
      HERO_ORIGINS[nombreCompleto] ||
      'center top',
    // Letras de la palabra mas larga del titulo: el CSS movil achica el h1 para
    // que entre entera en vez de cortarse a mitad ("Acompañamient-o").
    '--career-palabra': String(Math.max(...cleanName.split(/\s+/).map(p => p.length))),
  };

  const teclabMeta = isTeclab ? parseEnfoqueTeclab(carrera.enfoque) : null;
  // Sólo el título publicado: una anunciada llega sin él o con «Consultar».
  const tituloTeclab = isTeclab && carrera.titulo && carrera.titulo !== 'Consultar' ? carrera.titulo : null;
  const metaItems = isTeclab
      ? [
          { label: 'Institución', value: 'Teclab · Instituto Técnico Superior' },
          // Las anunciadas (`proximamente`) llegan sin duracion ni titulo:
          // "A confirmar" y no un hueco vacio ni el dato de otra carrera.
          { label: 'Duración', value: datoTeclab(carrera.duracion) },
          { label: 'Título', value: datoTeclab(carrera.titulo) },
          {
            label: 'Certificado intermedio',
            // "Al finalizar el primer año" vale para las 16 con plan publicado;
            // en una anunciada seria inventar el plan.
            value: teclabMeta!.certificado || (carrera.proximamente ? datoTeclab(null) : 'Al finalizar el primer año'),
          },
        ]
      : isTeclabCourse
        ? [
            { label: 'Institución', value: 'Teclab · Instituto Técnico Superior' },
            { label: 'Duración', value: datoTeclab(carrera.duracion) },
            { label: 'Modalidad', value: carrera.modalidad || 'Consultar' },
            // Un curso no entrega titulo: la columna guarda el certificado.
            { label: 'Certificado', value: datoTeclab(carrera.titulo) },
          ]
        : [
          { label: 'Nivel', value: carrera.nivel },
          { label: 'Duración', value: carrera.duracion },
          { label: 'Título', value: carrera.titulo },
          { label: 'Modalidad', value: carrera.modalidad || 'Educación distribuida' },
        ];

  const planSlide = getPlanSlide(carrera);
  const faq = carrera.slides?.find(s => s.type === 'faq');
  const teclabCompetencias = conMaterialTeclab ? parseCompetenciasTeclab(carrera.seccion_modalidad) : [];
  const teclabSalida = conMaterialTeclab ? partirDescripcionTeclab(carrera.descripcion).salida : '';
  // El hero lleva solo la primera oracion del perfil: el perfil entero
  // (350 a 450 caracteres) ocupaba siete lineas en desktop, y lo que sigue ya
  // lo cuentan las competencias de abajo.
  const teclabIntro = conMaterialTeclab
    ? partirDescripcionTeclab(carrera.descripcion).perfil.split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚÑ¿])/)[0]
    : '';
  // En un curso plan_estudios no es el temario sino como se cursa: una lista de
  // vinetas, igual que las competencias.
  const cursada = isTeclabCourse ? parseCompetenciasTeclab(carrera.plan_estudios) : [];
  const anios = isTeclab
    ? periodosTeclabToAnios(parsePlanTeclab(carrera.plan_estudios))
    : planSlide && contarMaterias(planSlide) > 0
      ? planSlideToAnios(planSlide)
      : [];
  const extras = planSlide ? planSlideToExtras(planSlide) : [];
  // Mismo criterio que usa la meta description de /carreras/[slug] para decidir
  // si puede prometer el plan, y que `npm run auditar` para marcar las carreras
  // que no lo tienen. Vive en career-content.ts para que los tres no se separen.
  const hasPlan = tienePlanDeEstudios(carrera);
  // Teclab tiene una pagina aparte que explica el tramite: esta ficha contesta
  // "que es la carrera" y aquella "como me inscribo".
  const inscripcionHref = tieneInscripcionPropia(carrera) ? rutaInscripcion(carrera) : null;

  // Competencias y salida laboral de Teclab: van debajo del formulario, como
  // lectura para quien todavía no se decidió.
  const perfilTeclab = (
    <>
      {teclabCompetencias.length > 0 && (
        <section id="perfil" className="career-section career-reveal" aria-label="Competencias profesionales">
          {/* La tecnicatura va sin rótulo: la lista se explica sola y el
              renglón en mayúsculas sumaba un título vacío. El curso sí lo
              conserva, porque «Qué vas a aprender» dice algo distinto. */}
          {isTeclabCourse && <SectionHeading eyebrow="Qué vas a aprender" />}
          <ul className="career-learning-list">
            {teclabCompetencias.map((competencia, index) => (
              <li key={index}>
                <span><CheckIcon /></span>
                <p>{competencia}</p>
              </li>
            ))}
          </ul>
          {teclabSalida && <SalidaLaboral texto={teclabSalida} />}
        </section>
      )}

      {/* Salida laboral sola: la ultima oracion de la descripcion se pinta
          junto a las competencias, y una carrera anunciada todavia no las
          tiene. Sin esto, el dato se perdia. */}
      {teclabCompetencias.length === 0 && teclabSalida && (
        <section id="perfil" className="career-section career-reveal">
          <SalidaLaboral texto={teclabSalida} />
        </section>
      )}
    </>
  );

  const waMsg = mensajeWhatsAppInfo(carrera);
  const waHref = `https://wa.me/${numeroWhatsAppDe(isTeclab ? 'teclab' : 'siglo21')}?text=${encodeURIComponent(waMsg)}`;

  return (
    <article
      className={`career-page${conMaterialTeclab ? ' career-page--teclab' : ''}${!conMaterialTeclab ? ' career-page--siglo21' : ''}${titleLengthClass}`}
      style={careerStyle}
    >
      <header className="career-hero">
        <>
          <div className="career-hero-media">
              <ImagenResponsiva
                className="career-hero-image"
                ruta={heroImage}
                alt={heroAlt}
                fill
                priority
                sizes="100vw"
                style={{
                  filter: portada?.imagen_brightness
                    ? `brightness(${portada.imagen_brightness})`
                    : undefined,
                }}
              />
            </div>
          <div className="career-hero-shade" />
        </>

        <div className={`career-hero-inner`}>
          <div className="career-hero-nav-row">
            {/* El payload RSC de la home pesa ~75 KB (el catalogo entero con sus
                slides). Precargarlo desde cada carrera roba ancho de banda justo
                cuando se esta pintando el hero. */}
            <Link href="/#carreras" className="career-all-careers" prefetch={false}>
              <ArrowIcon />
              Ver todas las carreras
            </Link>
            {/* La misma carrera en la otra casa (carrera-equivalente.ts): quien
                duda entre las dos pasa de una ficha a la otra sin volver al
                catalogo. */}
            {equivalente && (
              <Link
                href={`/carreras/${carreraToSlug(equivalente.carrera)}`}
                className="career-all-careers career-otra-casa"
                prefetch={false}
              >
                Prefiero esta carrera en {equivalente.casa === 'Teclab' ? 'Teclab' : 'Siglo 21'}
              </Link>
            )}
            {/* Quien dicta el programa. Hasta el 01/08/2026 la unica marca de
                Teclab o de la Academia estaba en la fila de datos y en la franja
                del final: quien llegaba desde Google leia el titulo, el hero y
                los botones creyendo que era una carrera de Siglo 21, y se
                enteraba despues de decidir.

                Va en esta fila y no arriba del kicker porque suelto entre las
                migas y el nombre quedaba aislado, sin nada con que alinearse. Al
                otro extremo de la fila comparte alto con las dos pildoras y se
                lee como parte del encabezado. En movil la fila ya es una columna
                (<=900px), asi que ahi cae igual que antes: debajo de las migas. */}
            {conMaterialTeclab && (
              <div className="career-hero-marca">
                <Image
                  src="/imagenes/teclab/logo-teclab.webp"
                  alt="Teclab"
                  width={296}
                  height={100}
                />
                <span>Instituto Técnico Superior</span>
                {/* La modalidad va en esta fila, que ya existe: como renglón
                    propio bajo el título empujaba todo hacia abajo. */}
                <span className="career-hero-modalidad">{modalidadCorta(carrera)}</span>
              </div>
            )}
            {!conMaterialTeclab && (
              <div className="career-hero-marca career-hero-marca--siglo21">
                <Image
                  src="/imagenes/imagenes_cau/siglo21-marca.svg"
                  alt="Universidad Siglo 21"
                  width={1031}
                  height={373}
                />
                {/* La modalidad va en esta fila, que ya existe: como renglón
                    propio bajo el título empujaba todo hacia abajo. */}
                <span className="career-hero-modalidad">{modalidadCorta(carrera)}</span>
              </div>
            )}
          </div>

          <div className="career-hero-copy">
            {/* En Teclab el prefijo va dentro del H1: "Seguros" a secas no dice
                que es una tecnicatura, y es lo que la gente busca. Se ve igual
                que el kicker de las demas fichas. */}
            {isTeclab && prefix ? (
              <h1>
                <span className="career-kicker">{prefix}</span>{' '}
                {cleanName}
              </h1>
            ) : (
              <>
                {/* En las fichas de Siglo 21 el kicker repetia el nivel («Grado»,
                    «Pregrado») encima del titulo: se saco el 13/12/2026. El dato
                    sigue en la fila de Nivel. */}
                {conMaterialTeclab && (
                  <p className="career-kicker">{prefix || carrera.nivel}</p>
                )}
                <h1>{cleanName}</h1>
              </>
            )}
            <p className="career-hero-intro">
              {teclabIntro ||
                carrera.descripcion ||
                (isTeclab
                  ? `Estudiá ${nombreCompleto} 100% online con Teclab.`
                  : `Estudiá ${nombreCompleto} a distancia con la Universidad Siglo 21.`)}
            </p>
            {/* En Teclab se muestra sólo en escritorio, junto al título.
                Sólo Siglo 21 conserva la prueba de ubicación. */}
            <div className="career-hero-form-panel">
              <FormularioRapido
                casa={conMaterialTeclab ? 'teclab' : 'siglo21'}
                carrera={carrera.nombre}
                carreraId={carrera.id}
                heroAb={!conMaterialTeclab}
              />
            </div>
            <div
              ref={conPrecio ? animarFilasTeclab : undefined}
              className={conPrecio ? 'career-hero-actions career-hero-actions--precio' : 'career-hero-actions'}
            >
              {/* En Teclab, inscripción y precio van antes de WhatsApp y Ver info. */}
              {!conMaterialTeclab && (
                <a href={waHref} target="_blank" rel="noopener nofollow" className="career-button career-button--whatsapp">
                  Consultar por WhatsApp
                </a>
              )}
              {/* Quien viene a inscribirse baja a la preinscripcion, que arma el
                  legajo. La de una carrera que todavia no abrio solo guarda la
                  consulta y avisa por Telegram: sin precio. */}
              <a
                href="#preinscripcion"
                className="career-button career-button--primary"
                data-career-primary-cta
              >
                {carrera.proximamente ? 'Preinscribite' : 'Quiero inscribirme'} <ArrowIcon />
              </a>
              {conPrecio && (
                <a href={`#${ANCLA_PRECIO}`} className="career-button career-button--precio">
                  Precio y financiación
                </a>
              )}
              {conMaterialTeclab && (
                <a href={waHref} target="_blank" rel="noopener nofollow" className="career-button career-button--whatsapp">
                  Consultar por WhatsApp
                </a>
              )}
              <CareerInfoButton carrera={carrera} />
            </div>
            {/* Debajo de los botones: arriba alejaba la preinscripcion del texto. */}
            {carrera.proximamente && (
              <p className="career-proximamente">
                {/* Quien anuncia es quien la dicta: en Teclab (tecnicaturas y
                    cursos) es el instituto, no la universidad. */}
                {conMaterialTeclab
                  ? `Teclab anunció ${isTeclabCourse ? 'este curso' : 'esta carrera'}`
                  : 'Universidad Siglo 21 anunció esta carrera'}
                , pero todavía no abrió la inscripción. Dejanos tus datos y te
                avisamos apenas se habilite.
              </p>
            )}
          </div>
          {/* Descuento vigente de los bimestres (Teclab), a la derecha del
              título. Sólo en escritorio: en celular va antes del formulario. */}
        </div>
      </header>

      {/* Llegada desde el mail: titila el botón de inscripción del encabezado. */}
      <ResaltarInscripcion />

      <StickyEnrollmentCta
        destino="#preinscripcion"
        texto={carrera.proximamente ? 'Preinscribite' : 'Quiero inscribirme'}
      />

      <dl className="career-facts" aria-label={`Información principal ${isTeclabCourse ? 'del curso' : 'de la carrera'}`}>
        {metaItems.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd>
              {conMaterialTeclab && item.label === 'Institución' ? (
                <Image
                  className="career-fact-logo"
                  src="/imagenes/teclab/logo-teclab.webp"
                  alt={item.value}
                  width={296}
                  height={100}
                />
              ) : (
                item.value
              )}
            </dd>
          </div>
        ))}
      </dl>

      <div className="career-layout">
        <div className="career-content">
          {/* Reemplaza al plan de estudios en los cursos: no tienen temario por
              cuatrimestre, pero si hay que contar como es la cursada. */}
          {cursada.length > 0 && (
            <section id="plan" className="career-section career-reveal">
              <SectionHeading eyebrow="La cursada">Cómo se cursa</SectionHeading>
              <ul className="career-learning-list">
                {cursada.map((item, index) => (
                  <li key={index}>
                    <span><CheckIcon /></span>
                    <p>{item}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {hasPlan && (
            <section id="plan" className="career-section career-plan career-reveal">
              <div className="career-plan-head">
                {/* Sin rótulo arriba: el botón de descarga va en la misma línea
                    que el título y un renglón extra lo dejaba descolgado. */}
                <div className="career-section-heading">
                  <h2>Plan de estudios</h2>
                </div>
                {/* El programa oficial si Teclab lo publicó; si no, un PDF
                    armado con los datos de la página (lib/plan-pdf.ts). */}
                {isTeclab && anios.length > 0 && (
                  <DescargarPlan
                    anios={anios}
                    carreraNombre={nombreCompleto}
                    oficial={getPlanOficialTeclab(carrera)}
                  />
                )}
              </div>

              {anios.length > 0 && (
                <div className="career-years">
                  {anios.map((year, index) => (
                    <section key={index}>
                      <div className="career-year-title">
                        {/* En Teclab sin numeral: «Primer año» ya lo dice. */}
                        {!conMaterialTeclab && <span>{String(index + 1).padStart(2, '0')}</span>}
                        <h3>{year.anio}</h3>
                      </div>
                      {year.cuatrimestres.map((term, termIndex) => (
                        <div className="career-term" key={termIndex}>
                          <h4>{term.label}</h4>
                          <ul>
                            {term.materias.map((subject, subjectIndex) => (
                              <li key={subjectIndex}>{subject}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                      {/* El certificado intermedio se entrega al cerrar el primer
                          año (ver «Certificado intermedio» en career-facts): el
                          primer hito queda a la vista antes del segundo año. */}
                      {index === 0 && anios.length > 1 && teclabMeta?.certificado && (
                        <Hito tipo="certificado" rotulo="Certificado intermedio" valor={teclabMeta.certificado} />
                      )}
                      {/* Y el último año, con el título que se recibe. */}
                      {isTeclab && index === anios.length - 1 && tituloTeclab && (
                        <Hito tipo="titulo" rotulo="Título" valor={tituloTeclab} />
                      )}
                    </section>
                  ))}
                </div>
              )}

              {extras.length > 0 && (
                <div className="career-extras">
                  {extras.map((extra, index) => (
                    <div key={index}>
                      <h3>{extra.titulo}</h3>
                      <ul>
                        {extra.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}
                      </ul>
                      {extra.nota && <p>{extra.nota}</p>}
                    </div>
                  ))}
                </div>
              )}

              {anios.length === 0 && carrera.plan_estudios && (
                <p className="career-plain-plan">{carrera.plan_estudios}</p>
              )}
            </section>
          )}

          {/* Resoluciones antes de las competencias: la ficha arranca por el
              plan de estudios, sigue con el respaldo oficial y recién después
              cuenta qué se aprende. Sin encabezado a la vista: los tres datos
              se explican solos y el nombre queda para el lector de pantalla. */}
          {resoluciones && (
            <section className="career-resoluciones" aria-label="Resoluciones y validez nacional">
              <dl>
                {resoluciones.plan && (
                  <div>
                    <dt>Plan de estudios</dt>
                    <dd>Resolución {resoluciones.plan}</dd>
                  </div>
                )}
                {resoluciones.dictamen && (
                  <div>
                    <dt>Aprobación plena</dt>
                    <dd>Dictamen {resoluciones.dictamen}</dd>
                  </div>
                )}
                {resoluciones.validez && (
                  <div>
                    <dt>Validez nacional del título</dt>
                    <dd>Resolución {resoluciones.validez}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          {/* Las listas con tilde van abajo de los formularios (ver el final del
              componente): son lectura de cierre, no parte del recorrido. */}
          {faq && (
            <section id="preguntas-frecuentes" className="career-section career-faq" aria-labelledby="career-faq-heading">
              <div className="career-section-heading">
                <h2 id="career-faq-heading">Preguntas frecuentes</h2>
              </div>
              {faq.items.map((item, indice) => (
                <details key={indice}>
                  <summary>{item.pregunta}</summary>
                  <p>{item.respuesta}</p>
                </details>
              ))}
            </section>
          )}
        </div>

        <aside className="career-aside" aria-label="Navegación y contacto">
          <div className="career-aside-inner">
            {/* Sin índice: «Cómo inscribirte» decía lo mismo que «Quiero
                inscribirme» en la tarjeta de abajo. */}
            {/* En Teclab, «Empezá ahora» y la inscripción rápida son una sola
                tarjeta (05/12/2026): el título arriba, el formulario abajo y
                WhatsApp debajo de «Enviar». El formulario reemplaza al botón
                «Quiero inscribirme» del lateral. */}
            {isTeclab ? (
              <div className="career-aside-cta career-aside-cta--rapido">
                {carrera.proximamente && <span>Próxima apertura</span>}
                <strong>
                  {carrera.proximamente ? (
                    <>Te avisamos <em>cuando abra.</em></>
                  ) : (
                    <>Empezá <em>ahora.</em></>
                  )}
                </strong>
                <FormularioRapido casa="teclab" carrera={carrera.nombre} carreraId={carrera.id} />
                {/* Fuera del formulario: al enviarlo, el formulario se oculta
                    detrás de la confirmación y WhatsApp tiene que seguir a mano.
                    Envuelto para que no lo alcance `.career-aside-cta > a:first-of-type`,
                    el degradé cian del botón principal. */}
                <div className="career-aside-rapido-whatsapp">
                  <a className="career-aside-whatsapp" href={waHref} target="_blank" rel="noopener nofollow">
                    <span>Consultar por WhatsApp</span>
                  </a>
                </div>
              </div>
            ) : (
            <div className="career-aside-cta">
              {carrera.proximamente && <span>Próxima apertura</span>}
              <strong>
                {carrera.proximamente ? (
                  <>Te avisamos <em>cuando abra.</em></>
                ) : (
                  <>Empezá <em>ahora.</em></>
                )}
              </strong>
              <a href="#preinscripcion">
                {carrera.proximamente ? 'Preinscribite' : 'Quiero inscribirme'} <ArrowIcon />
              </a>
              <a
                className="career-aside-whatsapp"
                href={waHref}
                target="_blank"
                rel="noopener nofollow"
              >
                <span>Consultar por WhatsApp</span>
              </a>
            </div>
            )}
          </div>
        </aside>
      </div>

      {preinscripcion}
      {/* Pegado al formulario: hay quien no completa por miedo a que le
          cobren. Mismo texto que la página de inscripción de Teclab. */}
      {preinscripcion && conMaterialTeclab && (
        <p className="career-sin-pago">
          Completar este formulario no realiza ningún pago: sólo registra tu solicitud. El pago lo hacés después, desde el portal del alumno.
        </p>
      )}
      {contacto}

      {/* Competencias, «lo que vas a aprender» y salida laboral: debajo de los
          formularios. Ocupan la columna del artículo (la segunda del grid queda
          vacía) para que las líneas no se estiren a todo el ancho. */}
      <div className="career-layout career-layout--checks">
        <div className="career-content">
          {perfilTeclab}

          {(portada?.bullets.length ?? 0) > 0 && (
            <section id="perfil" className="career-section career-reveal">
              <SectionHeading eyebrow="Tu futuro profesional">
                Lo que vas a aprender
              </SectionHeading>
              <ul className="career-learning-list">
                {portada!.bullets.map((bullet, index) => (
                  <li key={index}>
                    <span><CheckIcon /></span>
                    <p>{bullet}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Las franjas de marca cierran la página: quién emite el título y con
              qué sigue después. Van abajo de las competencias, último bloque
              antes de «Otras carreras». */}
          {/* Franja de marca: el titulo lo emite Teclab y el CAU es el centro
              que acompaña la cursada. Sin enlace al sitio del instituto: el
              contacto se hace por WhatsApp o por el formulario de esta pagina. */}
          {ficha && (
            <section className="career-oficial career-reveal">
              <Image
                src="/imagenes/teclab/logo-teclab-siglo21.webp"
                alt="Teclab, Instituto Técnico Superior — Universidad Siglo 21"
                width={380}
                height={69}
              />
              <p>
                {isTeclabCourse ? 'Curso oficial de Teclab' : 'Carrera oficial de Teclab'}
                {ficha.partner ? `, cocreada con ${ficha.partner.nombre}` : ''}. Te acompañamos en la
                inscripción y durante toda la cursada.
                {inscripcionHref && (
                  <>
                    {' '}Mirá{' '}
                    {/* Enlace de texto dentro del parrafo: `.career-oficial a`
                        lo pintaria como un segundo boton al lado de "Solicitar
                        informacion", que es el que tiene que ganar. */}
                    <Link
                      href="#preinscripcion"
                      prefetch={false}
                      style={{
                        display: 'inline',
                        padding: 0,
                        border: 0,
                        fontSize: 'inherit',
                        textDecoration: 'underline',
                        textUnderlineOffset: '.2em',
                      }}
                    >
                      cómo inscribirte
                    </Link>
                    , paso a paso.
                  </>
                )}
              </p>
              {/* El titulo no es un punto final: es la mitad de una licenciatura
                  ya cursada. Va aca y no en el hero porque se lee despues del
                  plan de estudios, que es cuando la pregunta aparece sola. */}
              {articula && (
                <p className="career-oficial-articulacion">
                  <strong>Después podés seguir en Universidad Siglo 21.</strong>{' '}
                  {carrera.id === 227 ? (
                    <>Podés consultar la articulación con Contador Público. Las equivalencias se evalúan según tu trayectoria académica; no son automáticas. Consultá las opciones en el{' '}</>
                  ) : (
                    <>El título articula con las licenciaturas de la universidad reconociendo todas las materias de la tecnicatura: no repetís ninguna. Mirá cuáles te corresponden en el{' '}</>
                  )}
                  {/* Unico enlace externo de la ficha, y es a un dominio de la
                      propia universidad -- no al sitio del instituto. Ahi se
                      carga el titulo previo y sale la lista de licenciaturas con
                      equivalencia, que es lo que no podemos contestar desde aca:
                      depende de cada plan. */}
                  <a
                    href="https://tusestudiosprevios.21.edu.ar/explorar-equivalencia"
                    target="_blank"
                    rel="noopener nofollow"
                  >
                    simulador de equivalencias de Siglo 21
                  </a>.
                </p>
              )}
              {/* Sin formulario de contacto en la ficha: la franja lleva a la
                  preinscripción, que es el único formulario. */}
              <a href="#preinscripcion">
                {carrera.proximamente ? 'Preinscribite' : 'Quiero inscribirme'}
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </a>
            </section>
          )}

          {/* Sólo en las tecnicaturas de Teclab, al final de la columna y
              antes de las relacionadas: ahí llega quien todavía no se decide.
              Además es el enlace interno que le faltaba al test para que
              Google lo indexe (28/11/2026). Mismos textos que en /teclab.
              Dentro de la columna, para tener su mismo ancho. */}
          {isTeclab && (
            <section className="career-test" aria-labelledby="career-test-titulo">
              <div>
                <h2 id="career-test-titulo">¿Qué carrera elegir?</h2>
                <p>Respondé siete preguntas y conocé las carreras más afines a tus intereses.</p>
              </div>
              <Link href="/teclab/test-vocacional" prefetch={false}>
                Hacer el test vocacional <ArrowIcon />
              </Link>
            </section>
          )}
        </div>
      </div>

      {conPrecio && <PrecioFichaTeclab carrera={carrera} />}

      {/* Las relacionadas van debajo de «Ver precio» (06/12/2026): el precio
          queda primero para quien llega al final, y los enlaces entre fichas
          se conservan. */}
      {(relacionadas.length > 0 || equivalente) && (
        <section className="career-related career-reveal">
          <div className="career-related-heading">
            <div>
              {/* El curso es el unico de su nivel: sus enlaces son las carreras
                  del instituto, no otros cursos. */}
              <h2>{isTeclabCourse ? 'Otras carreras de Teclab' : `Otras carreras de ${carrera.nivel}`}</h2>
            </div>
            <Link href="/#carreras" prefetch={false}>Ver todas <ArrowIcon /></Link>
          </div>
          {/* Antes de la grilla y con la casa en el texto del enlace: es lo que
              separa a esta ficha de su pareja de la otra casa en el buscador. */}
          {equivalente && (
            <p className="career-equivalente">
              {equivalente.casa === 'Teclab' ? '¿Preferís un título de instituto técnico?' : '¿Buscabas la de la universidad?'}{' '}
              Mirá la{' '}
              <Link href={`/carreras/${carreraToSlug(equivalente.carrera)}`} prefetch={false}>
                {carreraFullName(equivalente.carrera)} de {equivalente.casa}
              </Link>.
            </p>
          )}
          {relacionadas.length > 0 && (
          <ul>
            {/* Con inlineCss cada precarga arrastra los 123 KB de CSS de la ruta:
                al llegar scrolleando hasta aca se pedian hasta 8 paginas de golpe. */}
            {relacionadas.map((related) => (
              <li key={related.id}>
                <Link href={`/carreras/${carreraToSlug(related)}`} prefetch={false}>
                  <span>{carreraFullName(related)}</span>
                  <ArrowIcon />
                </Link>
              </li>
            ))}
          </ul>
          )}
        </section>
      )}
    </article>
  );
}
