'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { WhatsAppIcon, FacebookIcon, InstagramIcon } from '@/components/icons';
import ImagenResponsiva from '@/components/imagenes/imagen-responsiva';
import TurnstileWidget from '@/components/turnstile-widget';
import { HORARIO_WHATSAPP, MAPS_URL, MAPS_EMBED_SRC, MAPS_TITLE, TELEFONO_DISPLAY } from '@/lib/sede';
import { avisarFalloFormularioContacto, tipoFalloTecnicoFormulario, trackConsulta, trackInicioFormulario } from '@/lib/analytics';
import { mensajeRechazoEnsayo, type DetalleRechazo } from '@/components/formularios/errores-ensayo';
import { useIdempotencia } from '@/components/formularios/idempotencia';
import './contacto.css';

/**
 * El ensayo de staging inyecta este `<meta>` en `/contacto`; el sitio vigente no.
 * Sirve para mostrar el motivo funcional del rechazo sin cambiar producción.
 */
function detalleEnsayoServido(): boolean {
  return typeof document !== 'undefined' && document.querySelector('meta[name="formularios-detalle"]') !== null;
}

/* ── Publicaciones ────────────────────────────────────── *
 *  Cada post tiene: imagen local, link al post original,  *
 *  y opcionalmente una descripción corta.                 *
 * ──────────────────────────────────────────────────────── */

interface SocialPost {
  image: string;
  alt: string;
  href: string;
  caption?: string;
}

const FB_POSTS: SocialPost[] = [
  {
    image: '/imagenes/facebook_redsocial/472318429_2808601529321785_8299342114654005939_n.jpg',
    alt: 'Evento CAUS - Centro Educativo Villa Lugano',
    href: 'https://www.facebook.com/ceducativovillalugano/posts/1904009456447668',
    caption: 'Evento CAUS Siglo 21',
  },
];

const IG_POSTS: SocialPost[] = [
  {
    image: '/imagenes/instagram_redsocial/Captura desde 2026-03-15 00-47-17.png',
    alt: 'Inscripciones abiertas marzo 2026 - Universidad Siglo 21',
    href: 'https://www.instagram.com/p/DUiieGkDNOt/',
    caption: 'Inscripciones abiertas - Marzo 2026',
  },
];

const ZONAS = ['Villa Lugano', 'Mataderos', 'Liniers', 'Villa Celina', 'Ciudad Madero', 'Zona Sur', 'Comuna 8', 'Villa Soldati'];

/* ── Contact Form ─────────────────────────────────────── */
function ContactForm() {
  const idem = useIdempotencia();
  const inicioMedido = useRef(false);
  // Timer del aviso de éxito: se guarda para limpiarlo al desmontar o al reenviar.
  const timerAviso = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerAviso.current) clearTimeout(timerAviso.current);
    };
  }, []);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [localidad, setLocalidad] = useState('');
  // Tildado de entrada (decisión del 02/10/2026). Va a `suscripciones_newsletter`
  // como suscripción general, y sólo si hay mail.
  const [newsletter, setNewsletter] = useState(true);
  const [turnstileToken, setTurnstileToken] = useState('');
  // Cambiar la key remonta el widget y pide un token nuevo (los tokens son de un solo uso)
  const [captchaKey, setCaptchaKey] = useState(0);
  // El token vence a los 300 s; sin avisar, el botón se apaga sin motivo visible
  const [captchaExpirado, setCaptchaExpirado] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const emailInvalid = email.trim() !== '' && !emailRegex.test(email.trim());

  // Espeja al PHONE de app/api/formularios/route.ts, pero contando dígitos en vez de
  // caracteres: así el server nunca rechaza un teléfono que acá dimos por bueno.
  const telefonoTrim = telefono.trim();
  // Los mensajes van cortos a propósito: el hueco que los aloja mide una línea fija,
  // así aparecen y desaparecen sin mover el resto del formulario.
  const telefonoError =
    telefonoTrim === '' ? ''
    : !/^[\d\s()+-]+$/.test(telefonoTrim) ? 'Solo números, espacios y + - ( ).'
    : telefonoTrim.replace(/\D/g, '').length < 8 ? 'Ingresá al menos 8 dígitos.'
    : telefonoTrim.length > 30 ? 'Teléfono demasiado largo.'
    : '';
  const telefonoInvalid = telefonoError !== '';

  // El celular es obligatorio desde el 10/12/2026 (lo pidió la asesora de
  // Siglo 21: necesita un número para llamar). El mail queda opcional.
  const contactValid = Boolean(telefono.trim()) && !emailInvalid && !telefonoInvalid;
  const isValid = contactValid && !!turnstileToken;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || submitting) return;
    setSubmitting(true);
    setError('');

    let estadoRespuesta: number | null = null;
    let mensajeSeguro: string | null = null;
    try {
      const response = await fetch('/api/formularios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'consulta',
          token: turnstileToken,
          idempotencia: idem.actual(),
          payload: {
            // Sin carrera elegida no hay casa que deducir: va en null y el
            // endpoint la guarda así. El tipo de formulario sí se sabe.
            casa: null,
            tipoFormulario: 'contacto',
            carrera: null,
            tipo: null,
            modalidad: null,
            equivalencias: false,
            nombre,
            apellido,
            email,
            telefono,
            localidad,
            newsletter,
          },
        }),
      });
      estadoRespuesta = response.status;
      if (!response.ok) {
        const detalle = await response.json().catch(() => null) as DetalleRechazo | null;
        // Sólo el ensayo de staging trae este meta; en producción queda null.
        mensajeSeguro = detalleEnsayoServido() ? mensajeRechazoEnsayo(detalle) : null;
        throw new Error(detalle?.error || 'submit_failed');
      }
      idem.limpiar();
    } catch (err) {
      const tipoFallo = tipoFalloTecnicoFormulario(estadoRespuesta);
      if (tipoFallo) avisarFalloFormularioContacto('contacto', tipoFallo);
      const motivo = err instanceof Error ? err.message : '';
      setError(mensajeSeguro ?? (motivo === 'Demasiadas solicitudes'
        ? 'Recibimos varias consultas desde tu conexión. Esperá unos minutos o escribinos por WhatsApp.'
        : 'Hubo un error al enviar. Intentá de nuevo o contactanos por WhatsApp.'));
      setSubmitting(false);
      setTurnstileToken('');
      setCaptchaKey((k) => k + 1);
      setCaptchaExpirado(false);
      return;
    }

    // El form de contacto no pregunta carrera ni tipo: es la consulta generica.
    trackConsulta('contacto', null, null);
    setSubmitting(false);
    setSuccess(true);
    if (timerAviso.current) clearTimeout(timerAviso.current);
    timerAviso.current = setTimeout(() => {
      setSuccess(false);
      setNombre(''); setApellido(''); setEmail(''); setTelefono(''); setLocalidad(''); setNewsletter(true); setTurnstileToken('');
      setCaptchaKey((k) => k + 1);
      setCaptchaExpirado(false);
    }, 4000);
  };

  const inputClass = "w-full bg-[#261820] border border-[#5a2838] rounded-lg px-3 py-1.5 text-xs text-[#e8d0d8] placeholder-white focus:outline-none focus:border-[#8a3050] transition-colors";

  return (
    <div className="ct-channel-card rounded-2xl overflow-hidden relative">
      {/* El cartel de éxito va superpuesto, no en lugar del formulario: si lo
          reemplazara, la tarjeta se achicaría y volvería a crecer a los 4 s.
          La clase `ct-aviso-exito` es la que le da `position: absolute` (ver
          contacto.css): el `absolute` de Tailwind solo no alcanza. */}
      {success && (
        <div className="ct-aviso-exito absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
          <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: '#00c7b1' }}>
            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="text-lg font-black text-white uppercase tracking-tight">Consulta enviada</p>
          <p className="text-sm" style={{ color: '#7ca19b' }}>Nos comunicaremos a la brevedad</p>
        </div>
      )}
      <form onSubmit={handleSubmit} onFocusCapture={() => {
        if (!inicioMedido.current) { inicioMedido.current = true; trackInicioFormulario('contacto', 'contacto'); }
      }} noValidate className={success ? 'invisible' : undefined} aria-hidden={success}>
          {/* Header */}
          <div className="px-5 pt-4 pb-3 flex items-center gap-3" style={{ borderBottom: '1px solid #4a2030' }}>
            <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(138,48,80,0.2)', border: '1px solid #5a2838' }}>
              <svg className="w-5 h-5" fill="none" stroke="#c46080" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold" style={{ color: '#e8d0d8' }}>Formulario de contacto</h2>
              <p className="text-xs text-white">Te respondemos a la brevedad</p>
            </div>
          </div>

          {/* Body */}
          <div className="px-5 py-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs text-[#e8d0d8]">Nombre
                <input type="text" autoComplete="given-name" value={nombre} onChange={e => setNombre(e.target.value)} maxLength={100} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-xs text-[#e8d0d8]">Apellido
                <input type="text" autoComplete="family-name" value={apellido} onChange={e => setApellido(e.target.value)} maxLength={100} className={`${inputClass} mt-1`} />
              </label>
            </div>

            <div className="space-y-1">
              <label htmlFor="contacto-email" className="block text-xs text-[#e8d0d8]">Email (opcional)</label>
              <input
                id="contacto-email"
                type="email"
                autoComplete="email"
                aria-invalid={emailInvalid}
                aria-describedby="contacto-email-error"
                value={email}
                onChange={e => setEmail(e.target.value)}
                maxLength={100}
                className={`${inputClass} ${emailInvalid ? '!border-red-400/60' : ''}`}
              />
              <p id="contacto-email-error" className="text-[11px] leading-4 min-h-4 text-red-400">{emailInvalid ? 'El formato del email no es válido.' : ''}</p>
            </div>

            <div className="space-y-1">
              <label htmlFor="contacto-telefono" className="block text-xs text-[#e8d0d8]">Teléfono</label>
              <input
                id="contacto-telefono"
                type="tel"
                autoComplete="tel"
                aria-invalid={telefonoInvalid}
                aria-describedby="contacto-telefono-error"
                value={telefono}
                onChange={e => setTelefono(e.target.value)}
                maxLength={100}
                className={`${inputClass} ${telefonoInvalid ? '!border-red-400/60' : ''}`}
              />
              <p id="contacto-telefono-error" className="text-[11px] leading-4 min-h-4 text-red-400">{telefonoError}</p>
            </div>

            <label className="block text-xs text-[#e8d0d8]">Localidad
              <input type="text" autoComplete="address-level2" value={localidad} onChange={e => setLocalidad(e.target.value)} maxLength={100} className={`${inputClass} mt-1`} />
            </label>

            <label className="flex items-center gap-2 text-xs text-[#e8d0d8] cursor-pointer">
              <input
                type="checkbox"
                checked={newsletter}
                onChange={e => setNewsletter(e.target.checked)}
                className="h-3.5 w-3.5 flex-shrink-0 cursor-pointer accent-[#8a3050]"
              />
              Quiero recibir novedades por mail
            </label>

            <p className="text-[11px] text-white">
              Necesitamos tu celular para responderte. El resto es opcional.
            </p>
          </div>

          {/* Turnstile + Submit */}
          <div className="px-5 pb-4 space-y-2.5">
            <TurnstileWidget
              key={captchaKey}
              onVerify={(token) => { setTurnstileToken(token); setCaptchaExpirado(false); }}
              onExpire={() => { setTurnstileToken(''); setCaptchaExpirado(true); }}
            />

            <p className="text-[11px] leading-4 min-h-4 text-amber-300">
              {captchaExpirado ? 'El captcha venció. Volvé a tildarlo.' : ''}
            </p>

            {error && <p role="alert" className="text-[11px] text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={!isValid || submitting}
              className="w-full py-2.5 rounded-full font-bold text-xs text-white transition-all hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ background: 'linear-gradient(135deg, #8a3050 0%, #5a1830 100%)' }}
            >
              {submitting ? 'Enviando...' : 'Enviar consulta'}
            </button>
          </div>
        </form>
    </div>
  );
}

/* ── Page ──────────────────────────────────────────────── */

export default function ContactoPageContent() {
  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 pb-20 sm:pb-12">
      <h1 className="sr-only">Contacto con el CAU Villa Lugano</h1>

      {/* Spacer */}
      <div className="pt-2" />

      {/* ─── 3 CANALES ────────────────────────────────────── */}
      <section className="mb-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

          {/* ── WhatsApp ────────────────────────────────────── */}
          <div className="ct-channel-card ct-channel-whatsapp rounded-2xl overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex items-center gap-4 p-6 pb-0">
              <div
                className="ct-icon-ring w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(37,211,102,0.15)', border: '1px solid rgba(37,211,102,0.3)' }}
              >
                <WhatsAppIcon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">WhatsApp</h2>
                <p className="text-xs font-semibold" style={{ color: '#25D366' }}>{TELEFONO_DISPLAY}</p>
              </div>
            </div>

            {/* Description */}
            <div className="px-6 pt-3 pb-2">
              <p className="text-xs leading-relaxed" style={{ color: '#8fada7' }}>
                Consultas sobre <strong className="text-white font-semibold">inscripciones, aranceles y carreras</strong>. Atención humana.
              </p>
            </div>

            {/* Chips */}
            <div className="px-6 pb-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
                style={{ color: '#25D366', background: 'rgba(37,211,102,0.08)', border: '1px solid rgba(37,211,102,0.2)' }}>
                {HORARIO_WHATSAPP}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
                style={{ color: '#25D366', background: 'rgba(37,211,102,0.08)', border: '1px solid rgba(37,211,102,0.2)' }}>
                Respuesta rápida
              </span>
            </div>

            {/* Divider */}
            <div className="mx-6 mb-3" style={{ height: '1px', background: 'linear-gradient(90deg, rgba(37,211,102,0.25), transparent 80%)' }} />

            {/* Mini chat animation */}
            <div className="px-5 pb-3">
              <div className="rounded-xl overflow-hidden" style={{ background: '#0b1a19' }}>
                {/* Chat header */}
                <div className="flex items-center gap-2 px-3 py-2" style={{ background: '#075e54' }}>
                  <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 overflow-hidden"
                    style={{ background: '#ffffff', padding: '1px' }}>
                    <Image src="/imagenes/imagenes_cau/logo_cau-160.webp" alt="Logo CAU" width={24} height={24} />
                  </div>
                  <span className="text-[10px] font-bold text-white/90">CAU Villa Lugano</span>
                  <span className="ml-auto text-[8px] text-white/50">en línea</span>
                </div>
                {/* Messages */}
                <div className="px-3 py-3 flex flex-col gap-2 ct-chat-messages">
                  {/* User message 1 */}
                  <div className="ct-chat-msg ct-chat-msg-1 flex justify-end opacity-0">
                    <div className="rounded-lg px-2.5 py-1.5 max-w-[75%]" style={{ background: '#1f3834' }}>
                      <p className="text-[10px] text-white/90">Hola! 👋</p>
                      <p className="text-[7px] text-right mt-0.5" style={{ color: '#7ca19b' }}>14:02</p>
                    </div>
                  </div>
                  {/* CAU reply 1 */}
                  <div className="ct-chat-msg ct-chat-msg-2 flex justify-start opacity-0">
                    <div className="rounded-lg px-2.5 py-1.5 max-w-[80%]" style={{ background: '#143330' }}>
                      <p className="text-[10px] font-semibold" style={{ color: '#25D366' }}>CAU Villa Lugano</p>
                      <p className="text-[10px] text-white/90">Hola! ¿Cómo estás? ¿En qué puedo ayudarte?</p>
                      <p className="text-[7px] text-right mt-0.5" style={{ color: '#7ca19b' }}>14:02</p>
                    </div>
                  </div>
                  {/* User message 2 */}
                  <div className="ct-chat-msg ct-chat-msg-3 flex justify-end opacity-0">
                    <div className="rounded-lg px-2.5 py-1.5 max-w-[80%]" style={{ background: '#1f3834' }}>
                      <p className="text-[10px] text-white/90">Quiero estudiar una tecnicatura pero no sé por dónde empezar</p>
                      <p className="text-[7px] text-right mt-0.5" style={{ color: '#7ca19b' }}>14:03</p>
                    </div>
                  </div>
                  {/* CAU reply 2 */}
                  <div className="ct-chat-msg ct-chat-msg-4 flex justify-start opacity-0">
                    <div className="rounded-lg px-2.5 py-1.5 max-w-[80%]" style={{ background: '#143330' }}>
                      <p className="text-[10px] font-semibold" style={{ color: '#25D366' }}>CAU Villa Lugano</p>
                      <p className="text-[10px] text-white/90">Te ayudo a elegir. ¿Buscás algo corto o seguir después con una licenciatura?</p>
                      <p className="text-[7px] text-right mt-0.5" style={{ color: '#7ca19b' }}>14:03</p>
                    </div>
                  </div>
                  {/* User message 3 */}
                  <div className="ct-chat-msg ct-chat-msg-5 flex justify-end opacity-0">
                    <div className="rounded-lg px-2.5 py-1.5 max-w-[75%]" style={{ background: '#1f3834' }}>
                      <p className="text-[10px] text-white/90">Algo corto, para empezar a trabajar pronto</p>
                      <p className="text-[7px] text-right mt-0.5" style={{ color: '#7ca19b' }}>14:05</p>
                    </div>
                  </div>
                  {/* CAU reply 3 */}
                  <div className="ct-chat-msg ct-chat-msg-6 flex justify-start opacity-0">
                    <div className="rounded-lg px-2.5 py-1.5 max-w-[80%]" style={{ background: '#143330' }}>
                      <p className="text-[10px] font-semibold" style={{ color: '#25D366' }}>CAU Villa Lugano</p>
                      <p className="text-[10px] text-white/90">Dale! Te paso las opciones y vemos juntos la inscripción 😊</p>
                      <p className="text-[7px] text-right mt-0.5" style={{ color: '#7ca19b' }}>14:05</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Spacer to push CTA to bottom */}
            <div className="flex-1" />

            {/* Divider */}
            <div className="mx-6" style={{ height: '1px', background: 'linear-gradient(90deg, rgba(37,211,102,0.25), transparent 80%)' }} />

            {/* CTA */}
            <div className="p-6 pt-4">
              <a
                href="https://wa.me/5491132973801?text=Hola%2C%20me%20gustar%C3%ADa%20realizar%20una%20consulta"
                target="_blank"
                rel="noopener nofollow"
                className="ct-btn-whatsapp flex items-center justify-center gap-2 w-full py-3 rounded-full font-bold text-white text-sm transition-all hover:brightness-110 "
                style={{ background: 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)' }}
              >
                <WhatsAppIcon className="w-4 h-4" />
                Escribinos
              </a>
            </div>
          </div>

          {/* ── Facebook ────────────────────────────────────── */}
          <div className="ct-channel-card ct-channel-facebook rounded-2xl overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex items-center gap-4 p-6 pb-0">
              <div
                className="ct-icon-ring w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(24,119,242,0.15)', border: '1px solid rgba(24,119,242,0.3)' }}
              >
                <FacebookIcon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Facebook</h2>
                <p className="text-xs font-semibold" style={{ color: '#1877F2' }}>ceducativovillalugano</p>
              </div>
            </div>

            {/* Description */}
            <div className="px-6 pt-3 pb-2">
              <p className="text-xs leading-relaxed" style={{ color: '#8fada7' }}>
                <strong className="text-white font-semibold">Eventos y novedades</strong> del CAU. Talleres, inscripciones y actividades.
              </p>
            </div>

            {/* Tags */}
            <div className="px-6 pb-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
                style={{ color: '#1877F2', background: 'rgba(24,119,242,0.08)', border: '1px solid rgba(24,119,242,0.2)' }}>
                Eventos
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
                style={{ color: '#1877F2', background: 'rgba(24,119,242,0.08)', border: '1px solid rgba(24,119,242,0.2)' }}>
                Noticias
              </span>
            </div>

            {/* Divider */}
            <div className="mx-6 mb-3" style={{ height: '1px', background: 'linear-gradient(90deg, rgba(24,119,242,0.25), transparent 80%)' }} />

            {/* Posts */}
            <div className="px-6 pb-4 flex-1 flex flex-col justify-center gap-3">
              {FB_POSTS.map((post) => (
                <a
                  key={post.href}
                  href={post.href}
                  target="_blank"
                  rel="noopener nofollow"
                  className="ct-post-card ct-post-fb group block rounded-xl overflow-hidden"
                >
                  {/* Header */}
                  <div className="flex items-center gap-2.5 px-3 py-2.5" style={{ background: '#1a1a1a' }}>
                    <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden"
                      style={{ background: '#ffffff', padding: '1px' }}>
                      <Image
                        src="/imagenes/imagenes_cau/logo_cau-160.webp"
                        alt="Logo CAU"
                        width={30}
                        height={30}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white/90 truncate">Centro Educativo Villa Lugano</p>
                      <p className="text-[10px]" style={{ color: '#7ca19b' }}>21 de septiembre de 2021</p>
                    </div>
                  </div>
                  {/* Image */}
                  <div className="relative h-[280px] overflow-hidden" style={{ background: '#111' }}>
                    <ImagenResponsiva
                      ruta={post.image}
                      alt={post.alt}
                      fill
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="object-contain transition-transform duration-500"
                    />
                  </div>
                </a>
              ))}
            </div>

            {/* Divider */}
            <div className="mx-6" style={{ height: '1px', background: 'linear-gradient(90deg, rgba(24,119,242,0.25), transparent 80%)' }} />

            {/* CTA */}
            <div className="p-6 pt-4">
              <a
                href="https://www.facebook.com/ceducativovillalugano/"
                target="_blank"
                rel="noopener nofollow"
                className="ct-btn-facebook flex items-center justify-center gap-2 w-full py-3 rounded-full font-bold text-white text-sm transition-all hover:brightness-110 "
                style={{ background: 'linear-gradient(135deg, #1877F2 0%, #0d5bbf 100%)' }}
              >
                <FacebookIcon className="w-4 h-4" />
                Seguinos
              </a>
            </div>
          </div>

          {/* ── Instagram ───────────────────────────────────── */}
          {/* SVG gradient definition for Instagram icon */}
          <svg width="0" height="0" style={{ position: 'absolute' }}>
            <defs>
              <linearGradient id="ig-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#833AB4" />
                <stop offset="50%" stopColor="#FD1D1D" />
                <stop offset="100%" stopColor="#FCB045" />
              </linearGradient>
            </defs>
          </svg>
          <div className="ct-channel-card ct-channel-instagram rounded-2xl overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex items-center gap-4 p-6 pb-0">
              <div
                className="ct-icon-ring ct-ig-icon-ring w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
              >
                <InstagramIcon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Instagram</h2>
                <p className="ct-ig-gradient-text text-xs font-semibold">@centroeducativovillalugano</p>
              </div>
            </div>

            {/* Description */}
            <div className="px-6 pt-3 pb-2">
              <p className="text-xs leading-relaxed" style={{ color: '#8fada7' }}>
                <strong className="text-white font-semibold">Carreras e inscripciones</strong> en imágenes. Reels y vida en el CAU.
              </p>
            </div>

            {/* Tags */}
            <div className="px-6 pb-3 flex flex-wrap gap-2">
              <span className="ct-ig-tag inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold">
                Carreras
              </span>
              <span className="ct-ig-tag inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold">
                Inscripciones
              </span>
            </div>

            {/* Divider */}
            <div className="mx-6 mb-3" style={{ height: '1px', background: 'linear-gradient(90deg, rgba(214,36,159,0.25), transparent 80%)' }} />

            {/* Posts */}
            <div className="px-6 pb-4 flex-1 flex flex-col justify-center gap-3">
              {IG_POSTS.length > 0 ? IG_POSTS.map((post) => (
                <a
                  key={post.href}
                  href={post.href}
                  target="_blank"
                  rel="noopener nofollow"
                  className="ct-post-card ct-post-ig group block rounded-xl overflow-hidden"
                >
                  {/* Header */}
                  <div className="flex items-center gap-2.5 px-3 py-2.5" style={{ background: '#1a1a1a' }}>
                    <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden"
                      style={{ background: '#ffffff', padding: '1px' }}>
                      <Image
                        src="/imagenes/imagenes_cau/logo_cau-160.webp"
                        alt="Logo CAU"
                        width={30}
                        height={30}
                      />
                    </div>
                    <p className="text-xs font-bold text-white/90 truncate">centroeducativovillalugano</p>
                  </div>
                  {/* Image */}
                  <div className="relative h-[280px] overflow-hidden" style={{ background: '#111' }}>
                    <ImagenResponsiva
                      ruta={post.image}
                      alt={post.alt}
                      fill
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="object-contain transition-transform duration-500"
                    />
                  </div>
                </a>
              )) : (
                <a
                  href="https://www.instagram.com/centroeducativovillalugano/"
                  target="_blank"
                  rel="noopener nofollow"
                  className="ct-post-card ct-post-ig group block rounded-xl overflow-hidden"
                >
                  <div
                    className="relative flex flex-col items-center justify-center py-10 px-6 text-center transition-all group-hover:brightness-110"
                    style={{ background: 'linear-gradient(135deg, rgba(131,58,180,0.15) 0%, rgba(253,29,29,0.1) 50%, rgba(252,176,69,0.08) 100%)' }}
                  >
                    <div className="w-16 h-16 rounded-full flex items-center justify-center mb-3"
                      style={{ background: 'linear-gradient(135deg, #833AB4, #FD1D1D, #FCB045)', padding: '2px' }}>
                      <div className="w-full h-full rounded-full flex items-center justify-center" style={{ background: '#122e2e' }}>
                        <Image src="/imagenes/imagenes_cau/logo_cau-160.webp" alt="Logo CAU" width={36} height={36} className="brightness-0 invert" />
                      </div>
                    </div>
                    <p className="text-sm font-bold text-white">@centroeducativovillalugano</p>
                    <p className="text-xs mt-1" style={{ color: '#8fada7' }}>Mirá nuestras publicaciones</p>
                  </div>
                </a>
              )}
            </div>

            {/* Divider */}
            <div className="mx-6" style={{ height: '1px', background: 'linear-gradient(90deg, rgba(214,36,159,0.25), transparent 80%)' }} />

            {/* CTA */}
            <div className="p-6 pt-4">
              <a
                href="https://www.instagram.com/centroeducativovillalugano/"
                target="_blank"
                rel="noopener nofollow"
                className="ct-btn-instagram flex items-center justify-center gap-2 w-full py-3 rounded-full font-bold text-white text-sm transition-all hover:brightness-110 "
                style={{ background: 'linear-gradient(135deg, #833AB4 0%, #FD1D1D 50%, #FCB045 100%)' }}
              >
                <InstagramIcon className="w-4 h-4" />
                Seguinos
              </a>
            </div>
          </div>

        </div>
      </section>

      {/* ─── SEDE + MAPA ────────────────────────────────────── */}
      <section className="mb-10">
        <div className="ct-visitanos flex flex-col md:flex-row gap-0 rounded-2xl overflow-hidden" style={{ background: 'rgba(0,199,177,0.04)' }}>
          {/* Info */}
          <div className="flex-1 p-5 sm:p-6 flex flex-col items-center justify-center gap-3 text-center">
            <div className="flex flex-col items-center gap-2">
              <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(0,199,177,0.15)', border: '1px solid rgba(0,199,177,0.3)' }}>
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" style={{ color: '#00c7b1' }}>
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z" />
                </svg>
              </div>
              <p className="text-sm font-bold" style={{ color: '#00c7b1' }}>Visitanos presencialmente</p>
              <p className="text-base font-black text-white tracking-tight">Guaminí 4876, Villa Lugano, CABA</p>
            </div>

            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" style={{ color: '#00c7b1' }}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
              <span className="text-xs font-semibold" style={{ color: '#c8dedd' }}>{HORARIO_WHATSAPP}</span>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {ZONAS.map((z) => (
                <span
                  key={z}
                  className="px-3 py-1 rounded-full text-xs font-semibold"
                  style={{ color: '#00c7b1', background: 'rgba(0,199,177,0.08)', border: '1px solid rgba(0,199,177,0.2)' }}
                >
                  {z}
                </span>
              ))}
            </div>

            <a
              href={MAPS_URL}
              target="_blank"
              rel="noopener nofollow"
              className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-full font-bold text-sm text-white transition-all hover:brightness-110 mt-1"
              style={{ background: 'linear-gradient(135deg, #00c7b1 0%, #058c70 100%)' }}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 9m0 8V9m0 0L9 7" />
              </svg>
              Cómo llegar
            </a>
          </div>

          {/* Map — right side */}
          <div className="md:w-[280px] lg:w-[320px] shrink-0">
            <iframe
              src={MAPS_EMBED_SRC}
              width="100%"
              height="100%"
              style={{ border: 0, display: 'block', minHeight: '180px' }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title={MAPS_TITLE}
            />
          </div>
        </div>
      </section>

      {/* ─── FORMULARIO DE CONTACTO ───────────────────────── */}
      <section className="mb-10">
        <div className="flex flex-col md:flex-row gap-0 rounded-2xl overflow-hidden" style={{ background: '#1c1215', border: '1px solid #4a2030' }}>
          <div className="md:w-[320px] lg:w-[360px] shrink-0">
            <ContactForm />
          </div>
          {/* Marca lateral, decorativa. Va como background y no por next/image:
              el logotipo es SVG, que ademas exigiria dangerouslyAllowSVG. A
              tamaño fijo y centrado, para que no se estire ni se recorte. */}
          <div
            className="hidden md:block flex-1"
            aria-hidden="true"
            style={{
              backgroundColor: '#2a1823',
              backgroundImage: "url('/imagenes/imagenes_cau/siglo21-marca.svg')",
              backgroundSize: '52% auto',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            }}
          />
        </div>
      </section>

    </main>
  );
}
