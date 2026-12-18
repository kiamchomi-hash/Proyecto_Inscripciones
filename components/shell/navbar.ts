// Comportamiento del menú móvil del navbar, sin React.
//
// Antes lo resolvía la isla React `NavbarIsla` (client:load) en todas las
// páginas; el SSR ya sabe la ruta y el enlace activo, así que acá sólo queda lo
// que necesita el navegador: abrir/cerrar el menú, encerrar el foco mientras
// está abierto, cerrar con Escape o con un clic afuera y bloquear el scroll.
// Respeta la accesibilidad que tenía la versión React (aria-expanded, foco en
// el primer control, inert sobre el fondo y devolución del foco al botón).

export function iniciarNavbar(): void {
  const nav = document.querySelector<HTMLElement>('.main-navbar');
  if (!nav) return;
  const boton = nav.querySelector<HTMLButtonElement>('.mobile-menu-btn');
  const menu = nav.querySelector<HTMLElement>('#mobile-navigation-menu');
  if (!boton || !menu) return;

  let abierto = false;
  let temporizadorFoco: number | null = null;
  let fondo: Element[] = [];

  const enfocables = () => Array.from(menu.querySelectorAll<HTMLElement>(
    'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
  ));

  const alTeclear = (evento: KeyboardEvent) => {
    if (evento.key === 'Escape') {
      cerrar();
      return;
    }
    if (evento.key !== 'Tab') return;
    const items = enfocables();
    if (!items.length) return;
    const primero = items[0];
    const ultimo = items[items.length - 1];
    if (evento.shiftKey && document.activeElement === primero) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  };

  function cerrar() {
    if (!abierto) return;
    abierto = false;
    menu!.classList.remove('active');
    boton!.setAttribute('aria-expanded', 'false');
    menu!.setAttribute('role', 'navigation');
    menu!.removeAttribute('aria-modal');
    document.removeEventListener('keydown', alTeclear);
    document.removeEventListener('click', alClickDocumento);
    document.body.classList.remove('overflow-hidden');
    document.documentElement.classList.remove('overflow-hidden');
    fondo.forEach((elemento) => elemento.removeAttribute('inert'));
    fondo = [];
    if (temporizadorFoco !== null) {
      window.clearTimeout(temporizadorFoco);
      temporizadorFoco = null;
    }
    boton!.focus();
  }

  function alClickDocumento() {
    cerrar();
  }

  function abrir() {
    if (abierto) return;
    abierto = true;
    menu!.classList.add('active');
    boton!.setAttribute('aria-expanded', 'true');
    menu!.setAttribute('role', 'dialog');
    menu!.setAttribute('aria-modal', 'true');
    fondo = Array.from(document.body.children).filter((elemento) => !elemento.contains(nav));
    fondo.forEach((elemento) => elemento.setAttribute('inert', ''));
    document.addEventListener('keydown', alTeclear);
    document.addEventListener('click', alClickDocumento);
    document.body.classList.add('overflow-hidden');
    document.documentElement.classList.add('overflow-hidden');
    temporizadorFoco = window.setTimeout(() => {
      temporizadorFoco = null;
      enfocables()[0]?.focus();
    }, 50);
  }

  boton.addEventListener('click', (evento) => {
    evento.stopPropagation();
    if (abierto) cerrar();
    else abrir();
  });

  // El clic dentro del menú no es un clic «afuera».
  menu.addEventListener('click', (evento) => evento.stopPropagation());
  menu.querySelector('.menu-close-btn')?.addEventListener('click', () => cerrar());
  menu.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((enlace) => {
    enlace.addEventListener('click', () => cerrar());
  });
}
