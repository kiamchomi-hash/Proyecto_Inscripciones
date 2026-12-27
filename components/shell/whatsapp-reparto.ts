// Escucha los clics a WhatsApp sin React: mide siempre y, si algún día hay más
// de un asesor, reparte el número. Antes era la isla `WhatsappReparto`
// (client:load en todas las páginas); este módulo conserva el listener
// delegado en captura y la tarjeta QR de escritorio (generador bajo demanda).
//
// * Medir es siempre: WhatsApp se abre en otra pestaña y sin esto el lead no
//   queda registrado.
// * Repartir es condicional: hoy hay un solo asesor y el sorteo devuelve el
//   mismo número que ya está en el HTML. El código queda para cuando se agregue
//   otro (basta descomentar una línea en lib/whatsapp.ts).
// * El sorteo se guarda una vez por visitante en `localStorage` (`cau-asesor`).

import { esDispositivoMovil, referenteDeEntrada, trackWhatsapp } from '@/lib/analytics';
import { ASESORES, NUMERO_CAU } from '@/lib/whatsapp';
import { matrizQr, numeroLegible, trazoQr } from '@/lib/whatsapp-qr';

const CLAVE = 'cau-asesor';
const QR_TECLAB_VISTO = 'cau-qr-teclab-visto';
const ESCRITORIO = '(min-width: 1024px) and (min-height: 480px) and (pointer: fine)';
const SUPERFICIES_TECLAB = '.teclab-page, .ficha-teclab, .tvt-page, .teclab-slide';
const MARGEN = 4;
const ID_TITULO = 'wa-qr-titulo';
const SVG_NS = 'http://www.w3.org/2000/svg';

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
    // Navegación privada o almacenamiento bloqueado: el enlace queda como está.
    return 0;
  }
}

function crear<T extends keyof HTMLElementTagNameMap>(etiqueta: T, clase?: string): HTMLElementTagNameMap[T] {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  return elemento;
}

function crearSvg(tag: string, attrs: Record<string, string>): SVGElement {
  const elemento = document.createElementNS(SVG_NS, tag);
  for (const [nombre, valor] of Object.entries(attrs)) elemento.setAttribute(nombre, valor);
  return elemento;
}

let cerrarQrActual: (() => void) | null = null;

function cerrarQr(): void {
  const cerrar = cerrarQrActual;
  cerrarQrActual = null;
  if (cerrar) cerrar();
}

function mostrarQr(enlace: string, teclab: boolean, automatico = false): void {
  cerrarQr();

  let vigente = true;
  const dialog = crear('dialog');
  dialog.setAttribute('open', '');
  dialog.className = teclab ? 'wa-qr wa-qr--teclab' : 'wa-qr';
  if (automatico) dialog.classList.add('wa-qr--automatico');
  dialog.setAttribute('aria-labelledby', ID_TITULO);

  const caja = crear('div', 'wa-qr-caja');
  const botonCerrar = crear('button', 'wa-qr-cerrar');
  botonCerrar.type = 'button';
  botonCerrar.setAttribute('aria-label', 'Cerrar');
  const iconoCerrar = crearSvg('svg', { 'aria-hidden': 'true', viewBox: '0 0 24 24' });
  const trazoCerrar = crearSvg('path', { d: 'M6 6l12 12M18 6L6 18' });
  iconoCerrar.appendChild(trazoCerrar);
  botonCerrar.appendChild(iconoCerrar);

  const titulo = crear('p', 'wa-qr-titulo');
  titulo.id = ID_TITULO;
  titulo.textContent = automatico ? 'WhatsApp' : '¿No pudiste escribirnos? Escaneá el código para hablarnos desde el celular.';

  const codigo = crear('div', 'wa-qr-codigo');
  const cargando = crear('span', 'wa-qr-cargando');
  cargando.setAttribute('aria-hidden', 'true');
  codigo.appendChild(cargando);

  caja.append(botonCerrar, titulo, codigo);

  const numero = enlace.match(/wa\.me\/(\d+)/)?.[1] ?? '';
  if (numero && !automatico) {
    const textoNumero = crear('p', 'wa-qr-numero');
    textoNumero.textContent = numeroLegible(numero);
    caja.appendChild(textoNumero);
  }
  dialog.appendChild(caja);

  function alTeclear(evento: KeyboardEvent) {
    if (evento.key === 'Escape') cerrar();
  }

  // No dejar la tarjeta por encima de un control al navegar con teclado.
  function alEnfocar(evento: FocusEvent) {
    if (evento.target instanceof Element && !dialog.contains(evento.target)) cerrar();
  }

  const escritorio = automatico ? window.matchMedia(ESCRITORIO) : null;
  function cerrar() {
    if (!vigente) return;
    vigente = false;
    document.removeEventListener('keydown', alTeclear);
    document.removeEventListener('focusin', alEnfocar);
    escritorio?.removeEventListener('change', cerrar);
    dialog.remove();
    if (cerrarQrActual === cerrar) cerrarQrActual = null;
  }

  cerrarQrActual = cerrar;
  botonCerrar.addEventListener('click', cerrar);
  document.addEventListener('keydown', alTeclear);
  if (automatico) {
    document.addEventListener('focusin', alEnfocar);
    escritorio?.addEventListener('change', cerrar);
  }
  document.body.appendChild(dialog);

  matrizQr(enlace).then(
    (matriz) => {
      if (!vigente) return;
      const lado = matriz.length + MARGEN * 2;
      const svg = crearSvg('svg', {
        viewBox: `${-MARGEN} ${-MARGEN} ${lado} ${lado}`,
        role: 'img',
        'aria-label': 'Código QR del chat de WhatsApp',
        'shape-rendering': 'crispEdges',
      });
      // Los enlaces con carrera son más largos: escalar a un ancho fijo
      // redondea los módulos de forma desigual y dificulta el escaneo.
      if (automatico) {
        svg.setAttribute('width', String(lado * 3));
        svg.setAttribute('height', String(lado * 3));
      }
      const fondo = crearSvg('rect', { x: String(-MARGEN), y: String(-MARGEN), width: String(lado), height: String(lado), fill: '#fff' });
      const trazo = crearSvg('path', { d: trazoQr(matriz), fill: '#0b1f1c' });
      svg.append(fondo, trazo);
      codigo.replaceChildren(svg);
    },
    () => {
      if (vigente) cerrar();
    },
  );
}

// Sólo para la portada y las fichas. No simular un clic: ni pestaña nueva,
// ni evento de WhatsApp, ni aviso de contacto por mostrar el código.
function programarQrTeclab(numero: string): number | undefined {
  const pagina = document.querySelector('main.ficha-teclab, main.teclab-page');
  if (!pagina || esDispositivoMovil()) return;
  const escritorio = window.matchMedia(ESCRITORIO);
  if (!escritorio.matches) return;

  return window.setTimeout(() => {
    if (!escritorio.matches || document.hidden || cerrarQrActual ||
      document.querySelector('dialog[open], [aria-modal="true"], form:focus-within')) return;
    // El enlace de la ficha ya lleva el nombre de la carrera en el mensaje.
    const selector = pagina.matches('.ficha-teclab') ? 'a.career-button--whatsapp' : 'a';
    const enlace = pagina.querySelector<HTMLAnchorElement>(`${selector}[href^="https://wa.me/${NUMERO_CAU}?"]`);
    if (!enlace) return;
    try {
      if (sessionStorage.getItem(QR_TECLAB_VISTO)) return;
      sessionStorage.setItem(QR_TECLAB_VISTO, '1');
    } catch {
      // Si no podemos recordar el cierre, mantener sólo el QR manual.
      return;
    }
    mostrarQr(enlace.href.replace(`wa.me/${NUMERO_CAU}`, `wa.me/${numero}`), true, true);
  }, 10_000);
}

export function iniciarWhatsappReparto(): void {
  const asesor = ASESORES[asesorDelVisitante()];
  const reparte = asesor.numero !== NUMERO_CAU;
  // Se captura al cargar la página, no al hacer clic: si la persona llegó a la
  // home y después abrió una ficha, el referrer de la ficha ya es el sitio.
  const referente = referenteDeEntrada();
  const qrPendiente = programarQrTeclab(asesor.numero);

  const alHacerClic = (evento: MouseEvent) => {
    // Algo más arriba ya canceló el clic: WhatsApp no se va a abrir.
    if (evento.defaultPrevented) return;

    const objetivo = evento.target;
    if (!(objetivo instanceof Element)) return;
    const enlace = objetivo.closest('a[href]') as HTMLAnchorElement | null;
    if (!enlace) return;

    // Sólo el número del CAU. El de "compartir por WhatsApp" de las novedades
    // no lleva número, y el de clases de apoyo lleva el del profesor.
    const href = enlace.getAttribute('href') ?? '';
    if (!href.includes(`wa.me/${NUMERO_CAU}`)) return;

    if (qrPendiente !== undefined) window.clearTimeout(qrPendiente);
    trackWhatsapp(window.location.pathname, referente);

    // Ctrl/Cmd/rueda abren en otra pestaña por su cuenta: medirlos sí, interceptarlos no.
    if (evento.button !== 0 || evento.metaKey || evento.ctrlKey
      || evento.shiftKey || evento.altKey) return;

    const destino = reparte ? href.replace(`wa.me/${NUMERO_CAU}`, `wa.me/${asesor.numero}`) : href;

    // En la computadora, WhatsApp Web se abre en otra pestaña y esta página
    // muestra el QR del mismo chat (para quien no tiene la sesión iniciada).
    if (!esDispositivoMovil()) {
      evento.preventDefault();
      window.open(destino, '_blank', 'noopener,noreferrer');
      mostrarQr(
        destino,
        Boolean(enlace.closest(SUPERFICIES_TECLAB) || document.querySelector('.teclab-page, .ficha-teclab, .tvt-page')),
      );
      return;
    }

    if (!reparte) return;
    evento.preventDefault();
    if (enlace.target === '_blank') {
      window.open(destino, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = destino;
    }
  };

  // En captura, no en burbuja: es la única fase que ve todos los clics (el
  // botón de WhatsApp de la FAQ llama a stopPropagation) y preventDefault no
  // corta la propagación.
  document.addEventListener('click', alHacerClic, true);
}
