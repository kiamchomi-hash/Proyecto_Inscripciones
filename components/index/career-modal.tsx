'use client';

import ModalShell from './modal-shell';
import { useFocoModal } from './use-foco-modal';
import { type Carrera, carreraToSlug } from './types';
import { esCursoTeclab } from './teclab';
import { useCompartir, textoCompartir } from './use-compartir';
import AvisoCompartir from './aviso-compartir';
import IconoCompartir from './icono-compartir';
import { pedirCarreraEnFormulario } from '@/components/formularios/elegir-carrera';
import { numeroWhatsAppDe } from '@/lib/whatsapp';
import {
  getCareerPrefix,
  mensajeWhatsAppInfo,
  modalidadCorta,
} from '@/components/carreras/career-content';

interface Props {
  carrera: Carrera;
  onClose: () => void;
  initiallyVisible?: boolean;
}

export default function CareerModal({ carrera, onClose, initiallyVisible = false }: Props) {
  const { dialogRef, closeBtnRef, abierto, cerrar: handleClose } = useFocoModal({ onClose, initiallyVisible });
  const { prefix, cleanName } = getCareerPrefix(carrera);
  const isTeclabCourse = esCursoTeclab(carrera);

  // Paleta: la ámbar del curso de Teclab o la de Siglo 21 para el resto.
  const accent = isTeclabCourse ? '#f4aa22' : '#00c7b1';
  const accentLight = isTeclabCourse ? '#ffc95e' : '#00ffe1';
  const accentBg = isTeclabCourse ? '#33250c' : '#013729';
  const accentBorder = isTeclabCourse
    ? 'rgba(244,170,34,0.35)'
    : 'rgba(0,199,177,0.2)';
  const accentGlow = isTeclabCourse
    ? 'rgba(244,170,34,0.3)'
    : 'rgba(0,199,177,0.3)';
  const panelBg = '#1c2f31';
  const headerBg = isTeclabCourse ? '#1d1608' : '#051a1a';

  // WhatsApp link
  const waMsg = mensajeWhatsAppInfo(carrera);
  const waHref = `https://wa.me/${numeroWhatsAppDe(isTeclabCourse ? 'teclab' : 'siglo21')}?text=${encodeURIComponent(waMsg)}`;

  // Share URL
  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/carreras/${carreraToSlug(carrera)}`
    : '';
  const { compartir, estado: estadoCompartir } = useCompartir(shareUrl, carrera.nombre);

  // Build metadata items depending on type
  let metaItems: { label: string; value: string }[];
  if (isTeclabCourse) {
    metaItems = [
      { label: 'Institución', value: 'Teclab' },
      { label: 'Tipo', value: 'Curso' },
      { label: 'Duración', value: carrera.duracion },
      { label: 'Modalidad', value: carrera.modalidad || modalidadCorta(carrera) },
    ];
  } else {
    metaItems = [
      { label: 'Nivel', value: carrera.nivel },
      { label: 'Duracion', value: carrera.duracion },
      { label: 'Titulo', value: carrera.titulo },
      { label: 'Modalidad', value: modalidadCorta(carrera) },
      { label: 'Foco', value: carrera.enfoque },
    ];
  }

  return (
    <ModalShell
      dialogRef={dialogRef}
      abierto={abierto}
      onCerrar={handleClose}
      aria-labelledby="modal-title"
      colorVelo="rgba(1,26,20,0.8)"
      style={{
        background: panelBg,
        border: `2px solid ${accent}`,
        boxShadow: `0 0 50px ${accentGlow}`,
      }}
    >
        {/* Header */}
        <div
          className="flex-shrink-0 px-5 py-3 sm:px-6 sm:py-4 border-b"
          style={{ background: headerBg, borderColor: accentBorder }}
        >
          <div className="relative flex justify-between items-center gap-3">
            <h3 id="modal-title" className="text-lg sm:text-2xl font-black text-white uppercase tracking-tighter leading-tight truncate min-w-0">
              {prefix && (
                <span
                  className="block text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-0.5 leading-normal"
                  style={{ color: accentLight }}
                >
                  {prefix}
                </span>
              )}
              <span className="block">{cleanName}</span>
            </h3>
            <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
              <button
                ref={closeBtnRef}
                onClick={handleClose}
                className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-full bg-red-600/20 text-red-500 hover:bg-red-600/40 hover:text-red-400 transition-colors"
                aria-label="Cerrar"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 sm:h-6 sm:w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Metadata badges */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mt-3 sm:mt-4">
            {metaItems.map(item => {
              return (
              <div
                key={item.label}
                className="rounded-lg px-2.5 py-1.5 sm:px-3 sm:py-2"
                style={{ background: accentBg }}
              >
                <span
                  className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-widest"
                  style={{ color: accent }}
                >
                  {item.label}
                </span>
                <span
                  className="block text-[0.8rem] sm:text-sm font-semibold mt-0.5 leading-tight"
                  style={{ color: '#fff' }}
                >
                  {item.value}
                </span>
              </div>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div data-scroll-lectura className="p-5 sm:p-8 overflow-y-auto custom-scrollbar flex-1 min-h-0">
            <div className="text-[#b4d3ce] text-base sm:text-lg leading-relaxed whitespace-pre-wrap">
              {carrera.descripcion || 'Informacion no disponible aun para esta carrera.'}
            </div>
        </div>

        {/* Footer */}
        <div
          className="flex-shrink-0 p-4 border-t flex flex-wrap gap-2 items-center"
          style={{ background: headerBg, borderColor: accentBorder }}
        >
          {/* WhatsApp + Form buttons */}
          <div className="order-1 sm:order-2 w-full sm:w-auto flex items-center gap-2 justify-end sm:flex-shrink-0">
            <a
              href={waHref}
              target="_blank"
              rel="noopener nofollow"
              className="flex items-center justify-center gap-2 px-4 py-2 bg-[#25D366] text-white font-bold rounded-lg hover:brightness-110 transition-colors text-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              WhatsApp
            </a>
            <a
              href="#preinscripcion"
              onClick={(e) => {
                e.preventDefault();
                // La carrera viaja con el clic: el formulario de esta misma
                // página la elige sola, en vez de mandar a otra pantalla.
                pedirCarreraEnFormulario(carrera.id);
                handleClose();
                setTimeout(() => {
                  const form = document.getElementById('preinscripcion');
                  if (form) form.scrollIntoView({ behavior: 'smooth' });
                }, 350);
              }}
              className="flex-1 sm:flex-none sm:w-36 flex items-center justify-center gap-2 py-2 text-white font-bold rounded-lg hover:brightness-110 transition-colors text-sm whitespace-nowrap"
              style={{ background: '#6c2381' }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Inscribite ya
            </a>
          </div>

          {/* Share URL */}
          <div className="order-2 sm:order-1 w-full sm:flex-1 flex items-center gap-1.5 min-w-0">
            <input
              type="text"
              readOnly
              value={shareUrl}
              onClick={e => (e.target as HTMLInputElement).select()}
              className="flex-1 min-w-0 px-3 py-2 rounded-lg text-[11px] font-mono focus:outline-none cursor-text transition-colors truncate"
              style={{
                background: accentBg,
                border: `1px solid ${accentBorder}`,
                color: '#7ca19b',
              }}
            />
            <button
              onClick={compartir}
              title="Compartir enlace"
              className="w-36 flex-shrink-0 flex items-center justify-center gap-1.5 py-2 font-bold rounded-lg hover:brightness-110 transition-colors text-sm"
              style={{ background: accent, color: '#013729' }}
            >
              <IconoCompartir estado={estadoCompartir} />
              <span>{textoCompartir(estadoCompartir)}</span>
            </button>
            <AvisoCompartir estado={estadoCompartir} />
          </div>
        </div>
    </ModalShell>
  );
}
