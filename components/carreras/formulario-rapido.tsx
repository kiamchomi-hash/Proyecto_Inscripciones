'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import TurnstileWidget from '@/components/turnstile-widget';
import { EMAIL_VALIDO, TELEFONO_VALIDO, type CasaId } from '@/components/formularios/casas';
import { avisarConsultaEnviada, trackHeroAbEnvio, trackHeroAbVisto } from '@/lib/analytics';
import { useIdempotencia } from '@/components/formularios/idempotencia';

/**
 * Formulario corto del lateral de la ficha: nombre, apellido, mail y teléfono,
 * los cuatro obligatorios.
 *
 * Manda lo mismo que el formulario de contacto de la página —`kind: 'consulta'`
 * al mismo endpoint, con la carrera de esta ficha ya puesta— así que el lead
 * llega con su contexto y pasa por el mismo aviso y el mismo captcha. No manda
 * `newsletter`: sin la casilla a la vista no hay consentimiento.
 *
 * Mail y teléfono van en campos separados y los dos son obligatorios (desde el
 * 05/12/2026; antes era un solo campo para uno u otro). El servidor exige los
 * dos cuando el envío trae `origen: 'inscripcion-rapida'`.
 *
 * El captcha se monta recién al primer «Enviar»: en la tarjeta angosta, el
 * widget visible desarmaba la composición, y en el caso normal (verificación
 * invisible) no hace falta mostrarlo mientras se completa.
 */
export default function FormularioRapido({
  casa,
  carrera,
  carreraId,
  heroAb = false,
  desdePrecio,
}: {
  casa: CasaId;
  carrera: string;
  carreraId: number;
  /** Sólo el encabezado de Siglo 21 sigue en la prueba de ubicación. */
  heroAb?: boolean;
  desdePrecio?: { telefono: string; residencia: string };
}) {
  const idem = useIdempotencia();
  const tituloId = useId();
  const [valores, setValores] = useState({ nombre: '', apellido: '', email: '', telefono: desdePrecio?.telefono ?? '' });
  const [intento, setIntento] = useState(0);
  const [token, setToken] = useState('');
  const [pidiendoToken, setPidiendoToken] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState('');

  const cambiar = (campo: keyof typeof valores) => (evento: React.ChangeEvent<HTMLInputElement>) =>
    setValores(previos => ({ ...previos, [campo]: evento.target.value }));

  // Las dos reglas son las del servidor: así nunca rebota un dato que acá se dio
  // por bueno. Un teléfono de menos de 8 dígitos o un texto suelto no pasan.
  const email = valores.email.trim();
  const telefono = valores.telefono.trim();
  const esMail = EMAIL_VALIDO.test(email);
  const esTelefono = telefono.replace(/\D/g, '').length >= 8 && TELEFONO_VALIDO.test(telefono);
  const completo = valores.nombre.trim() !== '' && valores.apellido.trim() !== ''
    && esMail && esTelefono;

  const enviar = useCallback(async () => {
    if (enviando || listo) return;
    // Un envío, un token: apagar la espera acá evita que el efecto de abajo
    // vuelva a disparar el mismo POST cuando cambia la identidad de `enviar`.
    setPidiendoToken(false);
    setEnviando(true);
    setError('');
    try {
      const respuesta = await fetch('/api/formularios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'consulta',
          token,
          idempotencia: idem.actual(),
          payload: {
            casa,
            tipoFormulario: 'contacto',
            origen: 'inscripcion-rapida',
            carrera,
            carreraId,
            nombre: valores.nombre.trim(),
            apellido: valores.apellido.trim(),
            email: valores.email.trim(),
            telefono: valores.telefono.trim(),
          },
        }),
      });
      if (!respuesta.ok) throw new Error(String(respuesta.status));
      idem.limpiar();
      avisarConsultaEnviada();
      if (heroAb) trackHeroAbEnvio(casa);
      setListo(true);
      setToken('');
      setValores({ nombre: '', apellido: '', email: '', telefono: '' });
    } catch {
      setError('No pudimos enviarlo. Probá de nuevo o escribinos por WhatsApp.');
      setIntento(n => n + 1);
      // El token es de un solo uso: el próximo intento pide uno nuevo.
      setToken('');
      setPidiendoToken(false);
    } finally {
      setEnviando(false);
    }
  }, [casa, carrera, carreraId, enviando, heroAb, idem, listo, token, valores]);

  // Sólo comparar visitas de escritorio. Contar también A (sin formulario)
  // y a quien alcanza el ancho de escritorio después de abrir la ficha.
  useEffect(() => {
    if (!heroAb) return;
    const escritorio = window.matchMedia('(min-width: 901px)');
    const registrar = () => trackHeroAbVisto(casa);
    if (escritorio.matches) registrar();
    else escritorio.addEventListener('change', registrar, { once: true });
    return () => escritorio.removeEventListener('change', registrar);
  }, [casa, heroAb]);

  // Con el token en mano —lo trae el captcha recién montado— sale el envío.
  useEffect(() => {
    if (pidiendoToken && token) void enviar();
  }, [pidiendoToken, token, enviar]);

  function alEnviar(evento: React.FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    if (!completo) {
      setError(!esMail && email !== ''
        ? 'Revisá el mail.'
        : !esTelefono && telefono !== ''
          ? 'Revisá el teléfono: al menos 8 números.'
          : 'Completá nombre, apellido, mail y teléfono.');
      return;
    }
    if (!token) {
      if (desdePrecio) {
        setError('Esperá a que termine la verificación de seguridad.');
        return;
      }
      setPidiendoToken(true);
      return;
    }
    void enviar();
  }

  return (
    <section className="career-form-rapido" aria-labelledby={tituloId}>
      {desdePrecio ? (
        <div className="resumen-rapida" id={tituloId}>
          <strong>{carrera}</strong><span>{desdePrecio.residencia}</span>
        </div>
      ) : (
        <p className="career-form-rapido-titulo" id={tituloId}>
          {casa === 'siglo21' ? 'Preinscripción rápida' : 'Inscripción rápida'}
        </p>
      )}
      <form aria-labelledby={tituloId} onSubmit={alEnviar} noValidate className={listo ? 'career-form-rapido-form--oculto' : undefined} inert={listo} aria-hidden={listo || undefined}>
        <div className="career-form-rapido-fila">
          <label>
            <span>Nombre</span>
            <input
              type="text"
              autoComplete="given-name"
              required
              maxLength={60}
              value={valores.nombre}
              onChange={cambiar('nombre')}
            />
          </label>
          <label>
            <span>Apellido</span>
            <input
              type="text"
              autoComplete="family-name"
              required
              maxLength={60}
              value={valores.apellido}
              onChange={cambiar('apellido')}
            />
          </label>
        </div>
        <label>
          <span>Mail</span>
          <input
            type="email"
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={254}
            value={valores.email}
            onChange={cambiar('email')}
          />
        </label>
        <label>
          <span>Teléfono</span>
          <input
            type="tel"
            autoComplete="tel"
            required
            maxLength={30}
            value={valores.telefono}
            onChange={cambiar('telefono')}
          />
        </label>
        {desdePrecio && !listo ? (
          <div className="captcha-rapida">
            <TurnstileWidget key={intento} marca={casa}
              onVerify={valor => { setToken(valor); setError(''); }}
              onExpire={() => setToken('')} />
          </div>
        ) : pidiendoToken && !token && (
          <div className="career-form-rapido-captcha">
            <TurnstileWidget
              marca={casa}
              invisible
              onVerify={setToken}
              onExpire={() => setToken('')}
            />
          </div>
        )}
        <button type="submit" disabled={enviando}>
          {enviando ? 'Enviando…' : desdePrecio ? 'Preinscribirme' : 'Enviar'}
        </button>
        {error && <p className="career-form-rapido-error" role="alert">{error}</p>}
      </form>
      {listo && (
        <div className="career-form-rapido-confirmacion" role="status">
          <svg className="career-form-rapido-check" aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path className="career-form-rapido-check-trazo" d="M5 12l4 4L19 6" />
          </svg>
          <p className="career-form-rapido-aviso">
            {casa === 'teclab' ? 'Un asesor se comunicará a la brevedad.' : 'Recibimos tus datos.'}
          </p>
        </div>
      )}
    </section>
  );
}
