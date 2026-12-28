'use client';

// «Ver precio» en la ficha de una tecnicatura de Teclab: el mismo panel que el
// último slide del modal (`PanelVerPrecio`), con el mismo pedido a
// `/api/formularios` (kind `precio`), el mismo mail de precio y el mismo
// aviso por Telegram. Va al final de la ficha, en el lugar que ocupaban las
// carreras relacionadas (05/12/2026): en 28 días el precio del modal trajo
// unas 34 de las ~50 consultas de Teclab, y de 111 visitas que llegaban a las
// relacionadas sólo 2 tocaban otra carrera.
//
// El panel se monta recién cuando la sección está por aparecer: lee el mail
// recordado de `localStorage` al iniciar (en el servidor no existe y la
// hidratación no coincidiría). Turnstile espera más: se carga cuando la
// persona toca o enfoca algo de la sección, o llega con «Ver precio», igual
// que en el modal, donde se carga al abrir el slide. Así no viaja un tercero a
// cada lectura que sólo pasa por el final.

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { PanelVerPrecio } from '@/components/index/ver-precio-teclab';
import { numeroWhatsAppDe } from '@/lib/whatsapp';
import { avisarConsultaEnviada, trackSolicitudPrecioTeclabAb } from '@/lib/analytics';
import { carreraToSlug, type Carrera } from '@/components/index/types';
import { mensajeWhatsAppPrecioVisto, mensajeWhatsAppPrecios } from './career-content';
import { tieneInscripcionPropia } from './inscripcion-carrera';

// Los tokens de la ficha de Teclab (`career-detail.tsx`): cian, cian claro y navy.
const ACENTO = '#4AE2E7';
const ACENTO_CLARO = '#8DEEF1';
const TEXTO_ACENTO = '#0C1824';

/** El ancla de la sección: el botón «Ver precio» del encabezado baja hasta acá. */
export const ANCLA_PRECIO = 'precio';

export default function PrecioFichaTeclab({ carrera }: { carrera: Carrera }) {
  const seccionRef = useRef<HTMLElement>(null);
  const [montado, setMontado] = useState(false);
  const [activo, setActivo] = useState(false);

  useEffect(() => {
    if (montado) return;
    const seccion = seccionRef.current;
    if (!seccion) return;
    const montar = () => setMontado(true);
    // Un toque en «Ver precio» del encabezado monta el panel antes de llegar.
    const alTocar = (evento: MouseEvent) => {
      if ((evento.target as Element | null)?.closest?.(`a[href="#${ANCLA_PRECIO}"]`)) {
        montar();
        setActivo(true);
      }
    };
    document.addEventListener('click', alTocar, true);
    if (window.location.hash === `#${ANCLA_PRECIO}` || !('IntersectionObserver' in window)) {
      montar();
      if (window.location.hash === `#${ANCLA_PRECIO}`) setActivo(true);
      return () => document.removeEventListener('click', alTocar, true);
    }
    const observador = new IntersectionObserver(entradas => {
      if (entradas.some(entrada => entrada.isIntersecting)) montar();
    }, { rootMargin: '600px 0px' });
    observador.observe(seccion);
    return () => {
      observador.disconnect();
      document.removeEventListener('click', alTocar, true);
    };
  }, [montado]);

  const whatsapp = (texto: string) => `https://wa.me/${numeroWhatsAppDe('teclab')}?text=${encodeURIComponent(texto)}`;

  return (
    // tabIndex -1: al seguir el ancla, el lector de pantalla anuncia la sección.
    <section
      id={ANCLA_PRECIO}
      ref={seccionRef}
      tabIndex={-1}
      className="career-precio"
      aria-labelledby="career-precio-titulo"
      onPointerDown={() => setActivo(true)}
      onFocus={() => setActivo(true)}
    >
      {/* Misma tarjeta que «Empezá ahora» del lateral: título partido con la
          segunda palabra en el acento, y el panel del modal a la derecha. */}
      <div className="career-precio-tarjeta">
        <div className="career-precio-encabezado">
          <h2 id="career-precio-titulo">Ver <em>precio.</em></h2>
          {/* El lockup del cierre del modal: la carrera es de Teclab y
              articula con la Siglo 21. */}
          <Image
            src="/imagenes/teclab/logo-teclab-siglo21.webp"
            alt="Teclab, Instituto Técnico Superior — Universidad Siglo 21"
            width={380}
            height={69}
            className="career-precio-marca"
          />
        </div>
        <div className="career-precio-panel">
      {montado ? (
        <PanelVerPrecio
          carreraId={carrera.id}
          slug={tieneInscripcionPropia(carrera) ? carreraToSlug(carrera) : undefined}
          nombreCarrera={carrera.nombre_corto || carrera.nombre}
          duracion={carrera.duracion}
          acento={ACENTO}
          acentoClaro={ACENTO_CLARO}
          textoAcento={TEXTO_ACENTO}
          waHref={whatsapp(mensajeWhatsAppPrecios(carrera))}
          waHrefPrecioVisto={whatsapp(mensajeWhatsAppPrecioVisto(carrera))}
          activo={activo}
          onPedidoRegistrado={() => {
            avisarConsultaEnviada();
            trackSolicitudPrecioTeclabAb(carreraToSlug(carrera));
          }}
        />
      ) : (
        // Reserva el alto del formulario para que su llegada no empuje el pie.
        <div className="career-precio-hueco" aria-hidden="true" />
      )}
        </div>
      </div>
    </section>
  );
}
