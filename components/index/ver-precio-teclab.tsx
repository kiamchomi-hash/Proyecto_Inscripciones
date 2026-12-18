'use client';

// "Ver precio" del modal de Teclab. Es un slide mas del carrusel, el ultimo,
// despues del cierre: el boton «Ver precio» del cierre lleva hasta aca. Muestra
// de entrada los dos caminos: dejar el mail y el celular (el celular sólo en
// Teclab) y ver el precio ahi mismo, o hablar
// por WhatsApp. El precio no viaja en el HTML: lo devuelve `POST /api/formularios`
// (kind `precio`) recien despues de registrar el lead; vencido se muestra sólo como referencia.
//
// Antes era una ventana encima del modal (portal, velo y foco atrapado). Como
// slide no necesita nada de eso: el modal ya cierra con Escape y no pasa de
// slide con las flechas mientras se escribe en un campo.

import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import TurnstileWidget from '@/components/turnstile-widget';
import { CAMPOS, EMAIL_VALIDO, TELEFONO_VALIDO, validarPayloadPrecio, avisoActualizacionPrecio, type CasaId, type LineaPrecio } from '@/components/formularios/casas';
import { COBERTURA_PAGO, coberturaDelPago } from '@/components/formularios/cobertura-pago';
import { rangoSeisCuotas } from '@/components/formularios/financiacion-teclab';
import { NOMBRE_ZONA_TECLAB, zonasAmbiguasTeclab, type ZonaTeclab } from '@/lib/zonas-telefonicas-teclab';
import { useIdempotencia } from '@/components/formularios/idempotencia';

/** Desde cuándo «Verificando…» pasa a pedir unos segundos más. */
const DEMORA_TOKEN_MS = 5000;

/** Lo que el aviso del campo queda en el placeholder antes de volver. */
const AVISO_CAMPO_MS = 6000;


type Vista = 'formulario' | 'precio' | 'vencido' | 'actualizando';

export interface PrecioVigente {
  conceptos: LineaPrecio[];
  total: string;
  nota: string | null;
  vigenteHasta: string;
}

type Respuesta =
  | { ok: true; estado: 'vigente'; precio: PrecioVigente }
  | { ok: true; estado: 'vencido'; vigenteHasta: string; precio: PrecioVigente }
  | { ok: true; estado: 'sin-precio' };

const FOCOABLES = 'button:not([disabled]), a[href], input:not([disabled])';

// El mail y el celular con los que ya se vio un precio quedan en el navegador:
// la próxima carrera arranca con los campos completos y basta con tocar «Ver
// precio». No se pide solo: cada pedido registra un lead y avisa por Telegram,
// y pasar por el slide con «Siguiente» no es pedir el precio.
const CLAVE_MAIL = 'teclab-precio-mail';
const CLAVE_TELEFONO = 'teclab-precio-telefono';

function leerClave(clave: string): string {
  try {
    return localStorage.getItem(clave) ?? '';
  } catch {
    return ''; // Navegación privada o storage bloqueado: se tipea como siempre.
  }
}

function guardarClave(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // Sin storage no se recuerda, y nada más.
  }
}

const mailGuardado = () => leerClave(CLAVE_MAIL);
const telefonoGuardado = () => leerClave(CLAVE_TELEFONO);

/** El mail y el celular con los que se vio el precio, para la preinscripción del modal. */
export const contactoGuardado = () => ({ email: mailGuardado(), telefono: telefonoGuardado() });

/** `AAAA-MM-DD` -> `DD/MM`, sin pasar por `Date` (se correria un dia por UTC). */
function diaMes(fecha: string): string {
  const [, mes, dia] = fecha.split('-');
  return dia && mes ? `${dia}/${mes}` : fecha;
}

interface ErrorPrecio {
  /** Lo que muestra el botón: corto, para que entre en un renglón y nada se corra. */
  corto: string;
  /** El mensaje entero, para el lector de pantalla. */
  largo: string;
}

function mensajeDeError(status: number | null): ErrorPrecio {
  if (status === 429) return { corto: 'Probá en unos minutos', largo: 'Recibimos varias consultas desde tu conexión. Esperá unos minutos o escribinos por WhatsApp.' };
  if (status === 403) return { corto: 'No se verificó, reintentá', largo: 'No pudimos completar la verificación de seguridad. Probá de nuevo.' };
  if (status === 400) return { corto: 'Revisá los datos', largo: 'Revisá los datos e intentá de nuevo.' };
  return { corto: 'No se pudo, reintentá', largo: 'No pudimos mostrar el precio en este momento. Probá de nuevo o escribinos por WhatsApp.' };
}

function IconoWhatsApp() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

function EnlaceWhatsApp({ href, texto, principal = false }: { href: string; texto: string; principal?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener nofollow"
      className={principal ? 'vp-whatsapp vp-whatsapp-lleno' : 'vp-whatsapp'}
    >
      <IconoWhatsApp />
      {texto}
    </a>
  );
}

/**
 * La financiación, resumida en lo que sale cada una de las 6 cuotas con
 * tarjeta (desde el 27/11/2026; antes era un botón a WhatsApp). Reemplaza al
 * botón porque muchos se iban en el precio: el total del cuatrimestre asusta
 * más que la cuota. Sin el CFT a la vista desde el 27/11/2026, por pedido
 * del usuario (`rangoSeisCuotas` lo sigue calculando).
 */
function Financiacion({ total }: { total: string }) {
  const rango = rangoSeisCuotas(total);
  if (!rango) return null;
  return (
    <div className="vp-cuotas">
      {/* Dos columnas: rótulo y nota a la izquierda; los importes a la
          derecha, centrados en vertical respecto de las dos líneas. */}
      <div className="vp-cuotas-texto">
        <p className="vp-cuotas-rotulo">Hasta 6 cuotas*</p>
        <p className="vp-cuotas-nota">*Según la tarjeta y el banco.</p>
      </div>
      <p className="vp-cuotas-rango">{rango.desde}<span className="vp-cuotas-separador" aria-label="a" />{rango.hasta}</p>
    </div>
  );
}

function AclaracionesPrecio({ precio, vencido = false, casa }: { precio: PrecioVigente; duracion?: string | null; vencido?: boolean; casa: CasaId }) {
  // Qué cubre el pago; si no hay bimestres (curso de pago único), queda la
  // nota de la base.
  const aclaracion = casa === 'siglo21' ? precio.nota : coberturaDelPago(precio.conceptos) ?? precio.nota;
  return <>
    {aclaracion ? <p className="vp-nota">{aclaracion}</p> : null}
    {/* Teclab vencido: la fecha ya va en el aviso de arriba. */}
    {!(vencido && casa === 'teclab') && (
      <p className="vp-vigencia">{vencido ? 'Precios vigentes hasta el' : 'Precio vigente hasta el'} {diaMes(precio.vigenteHasta)}</p>
    )}
  </>;
}

/**
 * Qué cubre el pago, debajo de todo en el slide. En Siglo 21 va siempre: la
 * nota de su base es la de la promoción, que no se muestra. En Teclab, sin
 * bimestres (curso de pago único), queda la nota de la base.
 */
function NotaCobertura({ precio, casa }: { precio: PrecioVigente; casa: CasaId }) {
  const nota = casa === 'siglo21' ? COBERTURA_PAGO : coberturaDelPago(precio.conceptos) ?? precio.nota;
  return nota ? <p className="vp-nota">{nota}</p> : null;
}

/**
 * El precio vigente: conceptos, total, qué cubre el pago y vigencia. Sin
 * acciones: cada lugar que lo muestra pone las suyas («Inscribite ya» acá,
 * «Inscribirme» en el formulario de preinscripción). Con `financiacion`, en
 * Teclab suma el rango de las 6 cuotas con tarjeta.
 * Toma los colores de `--vp-acento`, `--vp-acento-claro` y
 * `--vp-texto-acento`, que define el contenedor.
 */
export function DetallePrecio({ precio, duracion, vencido = false, financiacion = false, aclaraciones = true, casa = 'teclab' }: { casa?: CasaId; precio: PrecioVigente; duracion?: string | null; vencido?: boolean; financiacion?: boolean; aclaraciones?: boolean }) {
  return (
    <>
      {precio.conceptos.length > 0 && (
        <ul className="vp-lineas">
          {/* Tres columnas compartidas por todas las filas: concepto,
              descuento (vacío si no hay) y monto, alineados a la derecha. */}
          {precio.conceptos.map(linea => (
            <li key={linea.concepto} className="vp-linea">
              <span className="vp-concepto">{linea.concepto}</span>
              <span className="vp-celda-descuento">
                {linea.descuento ? <span className="vp-descuento">-{linea.descuento}%</span> : null}
              </span>
              <span className="vp-monto">{linea.monto}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="vp-total">
        <span className="vp-total-rotulo">{vencido ? 'Total de referencia' : 'Total'}</span>
        <span className="vp-total-monto">{precio.total}</span>
      </div>
      {aclaraciones && <AclaracionesPrecio precio={precio} duracion={duracion} vencido={vencido} casa={casa} />}
      {!vencido && financiacion && casa === 'teclab' && <Financiacion total={precio.total} />}
    </>
  );
}

/**
 * El precio dentro del formulario de preinscripción (un paso del carrusel o la
 * confirmación), armado como lo muestra «Ver precio» en cada casa: Siglo 21
 * con la vigencia arriba y qué cubre el pago abajo, sin la nota de la
 * promoción; Teclab con sus aclaraciones y el rango de las 6 cuotas.
 */
export function PrecioEnFormulario({ precio, duracion, casa }: { precio: PrecioVigente; duracion?: string | null; casa: CasaId }) {
  if (casa !== 'siglo21') return <DetallePrecio precio={precio} duracion={duracion} casa={casa} financiacion />;
  return (
    <>
      <p className="vp-vigente">Precio vigente hasta el {diaMes(precio.vigenteHasta)}</p>
      <DetallePrecio precio={precio} duracion={duracion} casa={casa} aclaraciones={false} financiacion={false} />
      <NotaCobertura precio={precio} casa={casa} />
    </>
  );
}

/**
 * Los dos botones del slide de cierre: «Ver precio», que lleva al slide del
 * precio, y WhatsApp a la vista, para quien prefiere preguntar directo sin
 * pasar por el mail.
 */
export function AccesoVerPrecio({
  acento,
  textoAcento,
  waHref,
  onVerPrecio,
}: {
  acento: string;
  /** Color del texto sobre un relleno del acento */
  textoAcento: string;
  waHref: string;
  onVerPrecio: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onVerPrecio}
        className="vp-boton"
        style={{ '--vp-acento': acento, '--vp-texto-acento': textoAcento } as CSSProperties}
      >
        Ver precio
      </button>
      <EnlaceWhatsApp href={waHref} texto="Consultar por WhatsApp" principal />
    </>
  );
}

/**
 * Los dos botones del cierre de una carrera anunciada, que no tiene precio:
 * «Preinscribite», que lleva al formulario de contacto (entra en
 * `consultas` y avisa por Telegram), y WhatsApp a la vista.
 */
export function AccesoAviso({
  acento,
  textoAcento,
  waHref,
  onAvisame,
}: {
  acento: string;
  /** Color del texto sobre un relleno del acento */
  textoAcento: string;
  waHref: string;
  onAvisame: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onAvisame}
        className="vp-boton"
        style={{ '--vp-acento': acento, '--vp-texto-acento': textoAcento } as CSSProperties}
      >
        Preinscribite
      </button>
      <EnlaceWhatsApp href={waHref} texto="Consultar por WhatsApp" principal />
    </>
  );
}

/**
 * Formulario y resultado del precio, para ir dentro de un slide. El slide
 * queda montado mientras el modal esta abierto, asi que lo tipeado y el
 * precio ya mostrado sobreviven a ir y volver entre slides sin registrarse
 * dos veces.
 */
export function PanelVerPrecio({
  carreraId,
  nombreCarrera,
  acento,
  acentoClaro,
  textoAcento,
  waHref,
  waHrefPrecioVisto,
  slug,
  activo,
  duracion,
  pedido = 0,
  casa = 'teclab',
  onInscribirse,
  onPedidoRegistrado,
}: {
  casa?: CasaId;
  carreraId: number;
  nombreCarrera: string;
  /** `carrera.duracion` («2 años»): con ella la aclaración dice cuántos cuatrimestres se pagan. */
  duracion?: string | null;
  /**
   * Slug de la ficha (`carreraToSlug(carrera)`). Con él, el precio vigente
   * ofrece «Inscribite ya», que lleva a la página dedicada de inscripción.
   * Se recibe hecho porque `nombreCarrera` puede ser el nombre corto, y con
   * ese el slug sale otro.
   */
  slug?: string;
  acento: string;
  /** Version aclarada del acento, para rotulos chicos sobre el fondo tinta */
  acentoClaro: string;
  /** Color del texto sobre un relleno del acento */
  textoAcento: string;
  waHref: string;
  /**
   * WhatsApp para despues de mostrar el precio: el mensaje dice que la persona
   * ya lo vio, para reconocerla en el chat. Sin el, va `waHref`.
   */
  waHrefPrecioVisto?: string;
  /** Si el slide esta a la vista. El captcha se monta recien en la primera visita. */
  activo: boolean;
  /**
   * Cuántas veces se tocó «Ver precio» para llegar acá. Cada toque nuevo, con
   * el mail recordado en el campo, pide el precio solo, sin volver a tocar
   * «Ver precio» en el formulario.
   */
  pedido?: number;
  /**
   * Con él, «Inscribite ya» es un botón que lo llama (el modal de Teclab pasa
   * al slide de preinscripción) en vez del enlace a la página de inscripción.
   */
  onInscribirse?: () => void;
  /**
   * Se llama cuando el servidor registró el pedido (el lead ya entró). La ficha
   * lo usa para que su medición no cuente como «se fue» a quien pidió el precio.
   */
  onPedidoRegistrado?: () => void;
}) {
  const idem = useIdempotencia();
  const [vista, setVista] = useState<Vista>('formulario');
  // El panel sólo se monta en el navegador (modal con import dinámico), así
  // que leer el storage al iniciar no desarma la hidratación.
  const [email, setEmail] = useState(mailGuardado);
  const [telefono, setTelefono] = useState(telefonoGuardado);
  const [zona, setZona] = useState<ZonaTeclab | ''>('');
  const [newsletter, setNewsletter] = useState(true);
  const [token, setToken] = useState('');
  // Cambiar la key remonta el widget y pide un token nuevo (son de un solo uso).
  const [captchaKey, setCaptchaKey] = useState(0);
  // Turnstile carga el script de Cloudflare: se monta la primera vez que el
  // slide se ve y no con cada modal que se abre. Queda montado despues, para
  // no pedir otro token cada vez que se vuelve al slide.
  const [visitado, setVisitado] = useState(activo);
  if (activo && !visitado) setVisitado(true);
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  // «Ver precio» tocado antes de que Turnstile entregue el token: el botón gira
  // y el pedido sale solo cuando llega. Sin aviso de error: si Cloudflare pide
  // un desafío, lo muestra su propio widget, arriba del botón.
  const [esperandoToken, setEsperandoToken] = useState(false);
  // Si el token tarda, el aviso también va en el botón: nada aparece abajo.
  const [demorado, setDemorado] = useState(false);
  const [error, setError] = useState<ErrorPrecio | null>(null);
  const [precio, setPrecio] = useState<PrecioVigente | null>(null);
  // El aviso de un dato que falta va en el placeholder por unos segundos, en
  // vez de un texto al lado de la etiqueta: no corre nada de lugar, se ve aun
  // con el campo vacío y, pintado de rojo, se lee como error. El borde rojo lo
  // pone `aria-invalid` mientras el dato siga mal.
  const [aviso, setAviso] = useState<'email' | 'telefono' | 'zona' | null>(null);
  const avisoRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resultadoRef = useRef<HTMLDivElement>(null);
  const tituloId = useId();
  const emailId = useId();
  const telefonoId = useId();
  const zonaId = useId();
  const zonaNombre = useId();
  const errorId = useId();

  useEffect(() => () => {
    if (avisoRef.current) clearTimeout(avisoRef.current);
  }, []);

  /** El aviso del campo que falta, seis segundos y se va. */
  const avisarCampo = (campo: 'email' | 'telefono' | 'zona') => {
    setAviso(campo);
    if (avisoRef.current) clearTimeout(avisoRef.current);
    avisoRef.current = setTimeout(() => setAviso(null), AVISO_CAMPO_MS);
  };

  // Al pasar al resultado, el foco va a su primer boton: el lector de pantalla
  // anuncia el cambio y el teclado no arranca de cero. `preventScroll` para no
  // correr el carrusel.
  useEffect(() => {
    if (vista === 'formulario') return;
    resultadoRef.current?.querySelector<HTMLElement>(FOCOABLES)?.focus({ preventScroll: true });
  }, [vista]);

  // Sólo Teclab pide el celular además del mail; Siglo 21 sigue con el mail.
  const pideCelular = casa === 'teclab';
  const emailValido = EMAIL_VALIDO.test(email.trim());
  const telefonoValido = !pideCelular || TELEFONO_VALIDO.test(telefono.trim());
  // El 11 abarca CABA y el conurbano, que tienen precios distintos: se elige.
  const zonasAmbiguas = pideCelular ? zonasAmbiguasTeclab(telefono) : null;
  const zonaElegida: ZonaTeclab | undefined = zonasAmbiguas && zona !== '' && zonasAmbiguas.includes(zona)
    ? zona
    : undefined;
  const zonaValida = !zonasAmbiguas || zonaElegida !== undefined;

  /**
   * `conNewsletter` es falso en el pedido automático: la casilla ya se
   * decidió la primera vez, y un `true` de entrada volvería a suscribir a quien
   * la destildó.
   */
  const pedirPrecio = async (conNewsletter: boolean) => {
    setIntentado(true);
    setError(null);
    if (!emailValido) { avisarCampo('email'); return; }
    if (pideCelular && !telefonoValido) { avisarCampo('telefono'); return; }
    if (pideCelular && zonasAmbiguas && !zonaValida) { avisarCampo('zona'); return; }
    const payload = validarPayloadPrecio(
      {
        carreraId, email, telefono, newsletter: conNewsletter && newsletter,
        ...(zonaElegida ? { zona: zonaElegida } : {}),
      },
      { telefonoObligatorio: pideCelular },
    );
    if (!payload || enviando) return;
    if (!token) {
      setEsperandoToken(true);
      return;
    }
    setEsperandoToken(false);

    setEnviando(true);
    let status: number | null = null;
    try {
      const respuesta = await fetch('/api/formularios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'precio', token, idempotencia: idem.actual(), payload }),
      });
      status = respuesta.status;
      if (!respuesta.ok) throw new Error('submit_failed');
      idem.limpiar();
      guardarClave(CLAVE_MAIL, payload.email);
      if (pideCelular) guardarClave(CLAVE_TELEFONO, payload.telefono);
      // El lead ya entró: un error de quien escucha no puede mostrarse como
      // un pedido fallido.
      try { onPedidoRegistrado?.(); } catch { /* sin efecto en el panel */ }
      const datos = (await respuesta.json()) as Respuesta;
      if ((datos.estado === 'vigente' || datos.estado === 'vencido') && datos.precio) {
        setPrecio(datos.precio);
        setVista(datos.estado === 'vencido' ? 'vencido' : 'precio');
      } else {
        setVista('actualizando');
      }
    } catch {
      setError(mensajeDeError(status));
      // El token ya se gasto: se pide uno nuevo y lo tipeado queda como estaba.
      setToken('');
      setCaptchaKey(k => k + 1);
    } finally {
      setEnviando(false);
    }
  };

  // Va en un efecto y no en el submit para que el campo ya tenga su
  // aria-invalid y su aviso cuando el lector de pantalla lo anuncie.
  const [pedidoFoco, setPedidoFoco] = useState(0);
  useEffect(() => {
    if (!pedidoFoco) return;
    const campoMal = !emailValido ? emailId
      : (pideCelular && !telefonoValido) ? telefonoId
      : (pideCelular && zonasAmbiguas && !zonaValida) ? zonaId
      : null;
    if (campoMal) {
      const campo = document.getElementById(campoMal);
      const foco = campoMal === zonaId ? campo?.querySelector<HTMLInputElement>('input') : campo;
      foco?.focus({ preventScroll: true });
    }
    // Sólo cuando se pide; el resto se lee del render que lo pidió.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidoFoco]);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    // Con un dato que falta, el foco va a ese campo (efecto de abajo). Sólo en
    // el envío a mano, no en el automático.
    if (!emailValido || !telefonoValido || (pideCelular && zonasAmbiguas && !zonaValida)) setPedidoFoco(n => n + 1);
    void pedirPrecio(true);
  };

  // El pedido automático: un toque nuevo de «Ver precio», los datos recordados
  // todavía en sus campos (mail y, en Teclab, celular) y el token del captcha.
  // Si el token tarda, espera a que llegue. Un toque se atiende una sola vez,
  // salga bien o mal.
  useEffect(() => {
    if (esperandoToken && token) void pedirPrecio(true);
  });

  useEffect(() => {
    if (!esperandoToken) return;
    const plazo = setTimeout(() => setDemorado(true), DEMORA_TOKEN_MS);
    return () => {
      clearTimeout(plazo);
      setDemorado(false);
    };
  }, [esperandoToken]);

  const atendidoRef = useRef(pedido);
  useEffect(() => {
    if (pedido <= atendidoRef.current || enviando) return;
    if (vista !== 'formulario') {
      atendidoRef.current = pedido;
      return;
    }
    if (!email.trim() || email.trim() !== mailGuardado().trim() || !token) return;
    // El celular recordado también tiene que seguir en su campo (sólo Teclab).
    if (pideCelular && (!telefono.trim() || telefono.trim() !== telefonoGuardado().trim())) return;
    if (pideCelular && zonasAmbiguas && !zonaValida) return;
    atendidoRef.current = pedido;
    void pedirPrecio(false);
  });

  const estilos = {
    '--vp-acento': acento,
    '--vp-acento-claro': acentoClaro,
    '--vp-texto-acento': textoAcento,
    // El marcador del widget de Turnstile lee estas variables del catalogo.
    '--catalogo-acento': acento,
    // Sólido, sin transparencias: en Teclab es el 6% de blanco que tenía,
    // resuelto sobre el fondo tinta #071822; en Siglo 21, el de sus filas.
    '--catalogo-form-campo': casa === 'siglo21' ? '#163a31' : '#16262f',
    '--catalogo-etiqueta': acentoClaro,
  } as CSSProperties;

  return (
    <section className="vp-contenido" style={estilos} aria-labelledby={tituloId}>
      {/* Sólo para el lector de pantalla: el panel arranca directo en el formulario. */}
      <h3 id={tituloId} className="sr-only">{casa === 'siglo21' ? 'Precio' : nombreCarrera}</h3>

      {vista === 'formulario' && (
        <form className="vp-cuerpo" onSubmit={enviar} noValidate>
          {/* El aviso del dato que falta va en el placeholder, en rojo: no corre
              nada de lugar y se ve con el campo vacío. */}
          <div className="vp-fila-etiqueta">
            <label htmlFor={emailId} className="vp-etiqueta">{CAMPOS.email.label}</label>
          </div>
          <input
            id={emailId}
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            maxLength={CAMPOS.email.max}
            placeholder={aviso === 'email' ? 'Ingresá el mail' : CAMPOS.email.placeholder}
            onChange={e => {
              setEmail(e.target.value);
              setError(null);
              setAviso(null);
            }}
            aria-invalid={intentado && !emailValido}
            required
            className={aviso === 'email' ? 'vp-campo vp-campo-aviso' : 'vp-campo'}
          />

          {pideCelular && (
            <>
              <div className="vp-fila-etiqueta">
                <label htmlFor={telefonoId} className="vp-etiqueta">Celular</label>
              </div>
              <input
                id={telefonoId}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={telefono}
                maxLength={CAMPOS.telefono.max}
                placeholder={aviso === 'telefono' ? 'Ingresá el número' : CAMPOS.telefono.placeholder}
                onChange={e => {
                  setTelefono(e.target.value);
                  setError(null);
                  setAviso(null);
                }}
                aria-invalid={intentado && !telefonoValido}
                required
                className={aviso === 'telefono' ? 'vp-campo vp-campo-aviso' : 'vp-campo'}
              />
            </>
          )}

          {pideCelular && zonasAmbiguas && (
            <fieldset
              id={zonaId}
              className="vp-zonas"
              tabIndex={-1}
              aria-invalid={intentado && !zonaValida}
            >
              <legend className="vp-etiqueta">Zona</legend>
              {zonasAmbiguas.map(opcion => (
                <label key={opcion} className="vp-check">
                  <input
                    type="radio"
                    name={zonaNombre}
                    value={opcion}
                    checked={zona === opcion}
                    onChange={() => {
                      setZona(opcion);
                      setError(null);
                      if (aviso === 'zona') setAviso(null);
                    }}
                  />
                  <span>{NOMBRE_ZONA_TECLAB[opcion]}</span>
                </label>
              ))}
            </fieldset>
          )}

          <span className="sr-only" role="alert">
            {aviso === 'email' ? 'Ingresá el mail.' : aviso === 'telefono' ? 'Ingresá el número.' : aviso === 'zona' ? 'Elegí la zona.' : ''}
          </span>

          <label className="vp-check">
            <input type="checkbox" checked={newsletter} onChange={e => setNewsletter(e.target.checked)} />
            <span>Quiero recibir novedades de la carrera por mail</span>
          </label>

          {/* Visible a propósito: con el invisible, un desafío fallido dejaba
              sólo un error que la gente no entendía. Así ve la verificación y
              su estado antes de tocar el botón. */}
          {visitado && (
            <TurnstileWidget
              key={captchaKey}
              marca={casa}
              onVerify={nuevo => setToken(nuevo)}
              onExpire={() => setToken('')}
            />
          )}

          {/* El error del servidor también va en el botón, como la espera:
              abajo corría el separador y WhatsApp. El mensaje entero queda
              para el lector de pantalla, en un nodo que siempre está. */}
          <button
            type="submit"
            className={error ? 'vp-primario vp-primario-error' : 'vp-primario'}
            disabled={enviando || esperandoToken}
            aria-busy={enviando || esperandoToken}
            aria-describedby={error ? errorId : undefined}
          >
            {(enviando || esperandoToken) && <span className="vp-rueda" aria-hidden="true" />}
            {enviando
              ? 'Buscando el precio…'
              : esperandoToken
                ? (demorado ? 'Esperá unos segundos…' : 'Verificando…')
                : error
                  ? error.corto
                  : 'Ver precio'}
          </button>
          <p id={errorId} className="sr-only" role="alert">
            {error?.largo}
          </p>

          {/* En Teclab, verde lleno desde el 23/11/2026: con borde se perdía
              sobre el navy del slide. Siglo 21 conserva el contorno. */}
          <EnlaceWhatsApp href={waHref} texto="Escribinos por WhatsApp" principal={casa === 'teclab'} />
        </form>
      )}

      {vista === 'precio' && precio && (
        <div ref={resultadoRef} className="vp-cuerpo" aria-live="polite">
          {/* La vigencia arriba; qué cubre el pago va debajo de los botones:
              así no los empuja fuera de la vista. */}
          {/* Vigencia y tabla en una sola tarjeta: sueltas sobre el fondo no
              se leían como un bloque (23/11/2026). */}
          <div className="vp-tarjeta">
            <p className="vp-vigente">Precio vigente hasta el {diaMes(precio.vigenteHasta)}</p>
            <DetallePrecio precio={precio} duracion={duracion} financiacion casa={casa} aclaraciones={false} />
          </div>
          {onInscribirse ? (
            <>
              <button type="button" onClick={onInscribirse} className="vp-primario">Inscribite ya</button>
              <EnlaceWhatsApp href={waHrefPrecioVisto ?? waHref} texto="Quiero inscribirme" principal />
            </>
          ) : slug ? (
            <>
              <a href={`/carreras/${slug}/inscripcion`} className="vp-primario">Inscribite ya</a>
              {/* Lleno en las dos casas: el verde de WhatsApp se reconoce mejor
                  que el contorno, tanto sobre el tinta como sobre el verde. */}
              <EnlaceWhatsApp href={waHrefPrecioVisto ?? waHref} texto="Quiero inscribirme" principal />
            </>
          ) : <EnlaceWhatsApp href={waHrefPrecioVisto ?? waHref} texto="Quiero inscribirme" principal />}
          {/* En Teclab, sin «Este pago cubre…» desde el 27/11/2026: el lugar
              es para las cuotas, dentro de la tarjeta. */}
          {casa !== 'teclab' && <NotaCobertura precio={precio} casa={casa} />}
        </div>
      )}

      {vista === 'vencido' && precio && (
        <div ref={resultadoRef} className="vp-cuerpo" aria-live="polite">
          <p className="vp-aviso">
            <strong>{`${casa === 'siglo21' ? 'Precio vencido' : 'Promoción vencida'} ${diaMes(precio.vigenteHasta)} - Valores de referencia`}</strong>
          </p>
          <DetallePrecio precio={precio} duracion={duracion} vencido casa={casa} aclaraciones={false} />
          {avisoActualizacionPrecio(new Date()) ? (
            <p className="vp-nota">{avisoActualizacionPrecio(new Date())}</p>
          ) : null}
          {slug && <a href={`/carreras/${slug}/inscripcion`} className="vp-violeta">Quiero inscribirme</a>}
          <EnlaceWhatsApp href={waHref} texto="Consultar por WhatsApp" principal />
          {/* La fecha ya va en el aviso de arriba. */}
          <NotaCobertura precio={precio} casa={casa} />
        </div>
      )}

      {vista === 'actualizando' && (
        <div ref={resultadoRef} className="vp-cuerpo" aria-live="polite">
          <p className="vp-mensaje">
            Estamos actualizando el precio de esta carrera. Escribinos por WhatsApp y te lo pasamos.
          </p>
          <EnlaceWhatsApp href={waHref} texto="Consultar por WhatsApp" principal />
        </div>
      )}
    </section>
  );
}
