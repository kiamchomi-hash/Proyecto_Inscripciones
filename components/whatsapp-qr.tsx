'use client';

// QR de WhatsApp para la computadora (06/12/2026). En escritorio `wa.me` abre
// WhatsApp Web, y quien no tiene la sesión iniciada se queda en la pantalla de
// descarga: el 38% de los clics a WhatsApp del sitio venían de la computadora.
// El clic sigue abriendo WhatsApp Web en otra pestaña, para quien sí tiene la
// sesión, y en esta página queda el QR del mismo enlace: escaneado con el
// celular abre el chat con el mensaje ya escrito.
//
// El generador (`qrcode-generator`, MIT, sin dependencias) se baja recién con
// el primer clic en la computadora: en el celular no viaja nunca.

import { useEffect, useId, useState } from 'react';

import { matrizQr, numeroLegible, trazoQr, type Matriz } from '@/lib/whatsapp-qr';

const MARGEN = 4;

export default function WhatsappQr({ enlace, teclab = false, onCerrar }: { enlace: string; teclab?: boolean; onCerrar: () => void }) {
  const tituloId = useId();
  const [matriz, setMatriz] = useState<Matriz | null>(null);
  const numero = enlace.match(/wa\.me\/(\d+)/)?.[1] ?? '';

  useEffect(() => {
    let vigente = true;
    matrizQr(enlace).then(m => { if (vigente) setMatriz(m); }, () => { if (vigente) onCerrar(); });
    return () => { vigente = false; };
  }, [enlace, onCerrar]);

  // Sin velo ni foco atrapado: la página sigue usable con el QR en la esquina.
  // Esc también lo cierra.
  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent) => { if (evento.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [onCerrar]);

  const lado = matriz ? matriz.length + MARGEN * 2 : 0;

  return (
    // Tarjeta fija abajo a la derecha, no modal (06/12/2026): no tapa la página
    // ni impide hacer clic en otro lado.
    <dialog open className={teclab ? 'wa-qr wa-qr--teclab' : 'wa-qr'} aria-labelledby={tituloId}>
      <div className="wa-qr-caja">
        <button type="button" className="wa-qr-cerrar" aria-label="Cerrar" onClick={onCerrar}>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <p id={tituloId} className="wa-qr-titulo">¿No pudiste escribirnos? Escaneá el código para hablarnos desde el celular.</p>
        <div className="wa-qr-codigo">
          {matriz ? (
            <svg viewBox={`${-MARGEN} ${-MARGEN} ${lado} ${lado}`} role="img" aria-label="Código QR del chat de WhatsApp" shapeRendering="crispEdges">
              <rect x={-MARGEN} y={-MARGEN} width={lado} height={lado} fill="#fff" />
              <path d={trazoQr(matriz)} fill="#0b1f1c" />
            </svg>
          ) : <span className="wa-qr-cargando" aria-hidden="true" />}
        </div>
        {numero && <p className="wa-qr-numero">{numeroLegible(numero)}</p>}
      </div>
    </dialog>
  );
}
