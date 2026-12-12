'use client';

import { lazy, Suspense, useCallback, useEffect, useState, type ComponentType } from 'react';
import { esDispositivoMovil, trackWhatsapp } from '@/lib/analytics';
import { ASESORES, NUMERO_CAU, NUMERO_TECLAB } from '@/lib/whatsapp';

/**
 * Escucha los clics a WhatsApp del CAU y de Teclab: los mide siempre y, si hay
 * más de un asesor, los del CAU los reparte entre ellos.
 *
 * Las dos cosas se hacen desde un solo listener delegado en `document` porque
 * los botones se pintan en 21 lugares —varios adentro de modales que se montan
 * y desmontan— y React vuelve a poner el `href` original en cada render: tocar
 * el DOM botón por botón era pelear contra el framework en cada cambio de
 * estado.
 *
 * **Medir** es el trabajo que corre siempre. WhatsApp se abre en otra pestaña,
 * así que sin esto la visita que termina en un lead queda registrada igual que
 * la que se fue sin hacer nada.
 *
 * **Repartir** es condicional: hoy hay un solo asesor (ver `lib/whatsapp.ts`),
 * el sorteo devuelve el número que ya está escrito en el HTML y no hay nada que
 * reescribir. El código queda porque volver a repartir es descomentar una línea
 * allá, no rehacer esto.
 *
 * El sorteo se hace **una vez por visitante**, no por clic, y queda guardado en
 * el navegador: alguien que escribe, cierra y vuelve tiene que caer en el mismo
 * asesor. Sorteando en cada clic, un solo lead terminaba hablando con los dos.
 */

const CLAVE = 'cau-asesor';

// Sólo se baja con el primer clic a WhatsApp desde la computadora. Si el chunk
// no llega (la página quedó abierta desde antes de un deploy y el archivo ya no
// está), el error no puede subir: desmontaría esta isla y con ella el listener,
// y ningún clic a WhatsApp de la página se volvería a medir. Se cierra y nada más.
type PropsQr = { enlace: string; teclab: boolean; onCerrar: () => void };

// Dónde se ve Teclab: sus páginas (el mismo criterio que la barra de navegación
// para sus íconos) y los slides del modal de Teclab de la home.
const SUPERFICIES_TECLAB = '.teclab-page, .ficha-teclab, .tvt-page, .teclab-slide';
const WhatsappQr = lazy((): Promise<{ default: ComponentType<PropsQr> }> => import('./whatsapp-qr').catch(() => ({
  default: function SinQr({ onCerrar }: PropsQr) {
    useEffect(() => { onCerrar(); }, [onCerrar]);
    return null;
  },
})));

function asesorDelVisitante(): number {
  try {
    const guardado = window.localStorage.getItem(CLAVE);
    const indice = Number(guardado);
    if (guardado !== null && Number.isInteger(indice) && indice >= 0 && indice < ASESORES.length) {
      return indice;
    }
    const sorteado = Math.floor(Math.random() * ASESORES.length);
    window.localStorage.setItem(CLAVE, String(sorteado));
    return sorteado;
  } catch {
    // Navegación privada o almacenamiento bloqueado: no se guarda nada y el
    // enlace queda como está escrito, que es un asesor real igual.
    return 0;
  }
}

export default function WhatsappReparto() {
  // El enlace del último clic desde la computadora: con él se muestra el QR.
  const [qr, setQr] = useState<{ enlace: string; teclab: boolean } | null>(null);
  const cerrarQr = useCallback(() => setQr(null), []);

  useEffect(() => {
    const asesor = ASESORES[asesorDelVisitante()];
    const reparte = asesor.numero !== NUMERO_CAU;

    const alHacerClic = (evento: MouseEvent) => {
      // Algo más arriba ya canceló el clic: WhatsApp no se va a abrir, así que
      // no es un lead ni hay a dónde redirigir.
      if (evento.defaultPrevented) return;

      const enlace = (evento.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!enlace) return;

      // Los números del CAU y de Teclab. El de "compartir por WhatsApp" de las
      // novedades no lleva número, y el de clases de apoyo lleva el del profesor.
      const href = enlace.getAttribute('href') ?? '';
      const esCau = href.includes(`wa.me/${NUMERO_CAU}`);
      if (!esCau && !href.includes(`wa.me/${NUMERO_TECLAB}`)) return;

      trackWhatsapp(window.location.pathname);

      // Ctrl/Cmd/rueda abren en otra pestaña por su cuenta: interceptarlos
      // rompería lo que el visitante pidió. Medirlos sí, que arriba ya pasó:
      // abrir WhatsApp en otra pestaña es tan lead como abrirlo en ésta.
      if (evento.button !== 0 || evento.metaKey || evento.ctrlKey
        || evento.shiftKey || evento.altKey) return;

      const destino = esCau && reparte
        ? href.replace(`wa.me/${NUMERO_CAU}`, `wa.me/${asesor.numero}`)
        : href;

      // En la computadora, WhatsApp Web se abre en otra pestaña (para quien
      // tiene la sesión iniciada) y esta página muestra el QR del mismo chat
      // (para quien no). Ver `whatsapp-qr.tsx`.
      if (!esDispositivoMovil()) {
        evento.preventDefault();
        window.open(destino, '_blank', 'noopener,noreferrer');
        setQr({
          enlace: destino,
          teclab: Boolean(enlace.closest(SUPERFICIES_TECLAB) || document.querySelector('.teclab-page, .ficha-teclab, .tvt-page')),
        });
        return;
      }

      if (!esCau || !reparte) return;
      evento.preventDefault();
      if (enlace.target === '_blank') {
        window.open(destino, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = destino;
      }
    };

    // En captura, no en burbuja: es la única fase que ve todos los clics. El
    // botón de WhatsApp del encabezado de cada pregunta de la FAQ llama a
    // `stopPropagation()` para no abrir la tarjeta, así que en burbuja su clic
    // nunca llega a `document` y sería el único lead que no se mide. Cancelar
    // en captura no le quita el clic a nadie: `preventDefault()` anula la
    // navegación por defecto, no la propagación, y el reparto vuelve a abrir el
    // enlace él mismo.
    document.addEventListener('click', alHacerClic, true);
    return () => document.removeEventListener('click', alHacerClic, true);
  }, []);

  if (!qr) return null;
  return (
    <Suspense fallback={null}>
      <WhatsappQr enlace={qr.enlace} teclab={qr.teclab} onCerrar={cerrarQr} />
    </Suspense>
  );
}
