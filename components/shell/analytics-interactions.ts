// Mide los CTA de formularios y las salidas del calendario hacia la oferta.
// Antes era la isla React `AnalyticsInteractions` (client:load en todas las
// páginas); el listener es el mismo, sin React ni componente visual.

import { destinoDesdeCalendario, trackCtaInscripcion, trackSalidaCalendario } from '@/lib/analytics';

export function iniciarAnalyticsInteractions(): void {
  const alClickear = (evento: MouseEvent) => {
    const objetivo = evento.target;
    if (!(objetivo instanceof Element)) return;
    const enlace = objetivo.closest<HTMLAnchorElement>('a[href]');
    if (!enlace) return;
    const url = new URL(enlace.href, window.location.href);
    const salida = destinoDesdeCalendario(window.location.pathname, url.href, window.location.href);
    if (salida) trackSalidaCalendario(salida);
    if (url.origin !== window.location.origin || !['#formulario', '#preinscripcion'].includes(url.hash)) return;
    trackCtaInscripcion(url.hash.slice(1));
  };
  document.addEventListener('click', alClickear, true);
}
