'use client';

import { useState } from 'react';
import TurnstileWidget from './TurnstileWidget';
import { ContextoTurnstile, type ConfigTurnstile } from './turnstile-contexto';
import { useIdempotencia } from '@/components/formularios/idempotencia';

const WHATSAPP = 'https://wa.me/5491132973801';

function telefonoValido(valor: string) {
  const t = valor.trim();
  return /^[\d\s()+-]+$/.test(t) && t.replace(/\D/g, '').length >= 8 && t.length <= 30;
}

function emailValido(valor: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim());
}

export default function FormularioProvincia({ provincia, turnstile }: {
  provincia: string;
  turnstile: ConfigTurnstile;
}) {
  const idem = useIdempotencia();
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [captchaKey, setCaptchaKey] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [intentado, setIntentado] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState('');

  const nombreOk = nombre.trim().length > 0;
  const telefonoOk = telefonoValido(telefono);
  const emailOk = emailValido(email);
  const valido = nombreOk && telefonoOk && emailOk;

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    setIntentado(true);
    setError('');
    if (!valido) return;
    if (!token) {
      setError('No se pudo completar la verificación de seguridad. Recargá la página e intentá de nuevo.');
      return;
    }
    setEnviando(true);
    try {
      const respuesta = await fetch('/api/formularios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'consulta',
          token,
          idempotencia: idem.actual(),
          payload: {
            casa: 'siglo21',
            tipoFormulario: 'contacto',
            nombre: nombre.trim(),
            telefono: telefono.trim(),
            email: email.trim(),
            tipo: 'Guía provincial ' + provincia,
            carrera: null,
            carreraId: null,
            newsletter: false,
          },
        }),
      });
      if (!respuesta.ok) {
        const detalle = await respuesta.json().catch(() => null) as { error?: string } | null;
        throw new Error(detalle?.error || 'submit_failed');
      }
      idem.limpiar();
      setListo(true);
    } catch (fallo) {
      const motivo = fallo instanceof Error ? fallo.message : '';
      setError(motivo === 'Demasiadas solicitudes'
        ? 'Recibimos varias consultas desde tu conexión. Esperá unos minutos o escribinos por WhatsApp.'
        : 'Hubo un error al enviar. Intentá de nuevo o escribinos por WhatsApp.');
      setToken('');
      setCaptchaKey(k => k + 1);
    } finally {
      setEnviando(false);
    }
  }

  if (listo) {
    return (
      <div className="prov-form prov-form--ok" role="status" aria-live="polite">
        <p className="prov-form-ok-title">Consulta enviada</p>
        <p className="prov-form-ok-text">Nos comunicamos a la brevedad.</p>
      </div>
    );
  }

  return (
    <ContextoTurnstile.Provider value={turnstile}>
      <form className="prov-form" onSubmit={enviar} noValidate>
        <p className="prov-form-title">Hacé tu consulta</p>
        <div className="prov-form-field">
          <label htmlFor="prov-form-nombre">Nombre</label>
          <input
            id="prov-form-nombre"
            name="nombre"
            type="text"
            autoComplete="name"
            maxLength={100}
            placeholder="Tu nombre"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            aria-invalid={intentado && !nombreOk}
          />
          {intentado && !nombreOk && <span className="prov-form-error">Ingresá tu nombre.</span>}
        </div>
        <div className="prov-form-pair">
        <div className="prov-form-field">
          <label htmlFor="prov-form-telefono">WhatsApp</label>
          <input
            id="prov-form-telefono"
            name="telefono"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={30}
            placeholder="11 1234-5678"
            value={telefono}
            onChange={e => setTelefono(e.target.value)}
            aria-invalid={intentado && !telefonoOk}
          />
          {intentado && !telefonoOk && <span className="prov-form-error">Ingresá un número válido, con al menos 8 dígitos.</span>}
        </div>
        <div className="prov-form-field">
          <label htmlFor="prov-form-email">Email</label>
          <input
            id="prov-form-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            maxLength={254}
            placeholder="tu@correo.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            aria-invalid={intentado && !emailOk}
          />
          {intentado && !emailOk && (
            <span className="prov-form-error">{email.trim() ? 'Revisá el formato del email.' : 'Ingresá tu email.'}</span>
          )}
        </div>
        </div>
        <TurnstileWidget key={captchaKey} invisible onVerify={setToken} onExpire={() => setToken('')} />
        {error && <p className="prov-form-error" role="alert">{error}</p>}
        <button className="prov-btn prov-btn--primary prov-form-submit" type="submit" disabled={enviando}>
          {enviando ? 'Enviando…' : 'Enviar consulta'}
        </button>
        <a className="prov-form-wa" href={WHATSAPP} target="_blank" rel="noopener nofollow">Escribinos por WhatsApp</a>
      </form>
    </ContextoTurnstile.Provider>
  );
}
