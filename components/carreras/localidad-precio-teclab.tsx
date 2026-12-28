'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  analizarTelefonoTeclab,
  buscarLocalidadesTeclab,
  nombreProvinciaTeclab,
  PAISES_TECLAB,
  paisTelefonoTeclab,
  PROVINCIAS_TECLAB,
  separarTelefonoInternacional,
  sugerirLocalidadTeclab,
  type LocalidadTeclab,
} from '@/lib/busqueda-localidad-teclab';
import type { ZonaTeclab } from '@/lib/zonas-telefonicas-teclab';

type Props = {
  onElegir: (eleccion: { zona: ZonaTeclab; residencia: string; telefono: string }) => void;
  cargando: boolean;
};

export default function LocalidadPrecioTeclab({ onElegir, cargando }: Props) {
  const [consulta, setConsulta] = useState('');
  const [provincia, setProvincia] = useState('');
  const [verTelefono, setVerTelefono] = useState(false);
  const [via, setVia] = useState<'lugar' | 'celular'>('lugar');
  const [pais, setPais] = useState('AR');
  const [telefono, setTelefono] = useState('');
  const [revisarTelefono, setRevisarTelefono] = useState(false);
  const buscar = useRef<HTMLInputElement>(null);
  const celular = useRef<HTMLInputElement>(null);
  const resultados = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (verTelefono) celular.current?.focus({ preventScroll: true });
  }, [verTelefono]);

  const analizado = analizarTelefonoTeclab(telefono, pais);
  const paisVisible = paisTelefonoTeclab(pais);
  const consultandoTelefono = verTelefono && via === 'celular' && Boolean(telefono.trim());
  const sugerencia = consultandoTelefono ? sugerirLocalidadTeclab(analizado.codigoArea) : null;
  const errorTelefono = !cargando && consultandoTelefono && revisarTelefono && !analizado.internacional;
  const mensajeTelefono = analizado.areaDesconocida ? 'No reconocimos el código de área. Buscá tu localidad.'
    : analizado.argentino ? 'Ingresá 10 dígitos con el código de área, sin el 0 ni el 15.'
    : 'Revisá el número y el prefijo telefónico.';

  function filtrarPorProvincia(id: string) {
    setVia('lugar');
    setProvincia(id);
    setConsulta('');
    buscar.current?.focus({ preventScroll: true });
  }

  function cambiarTelefono(valor: string) {
    setVia('celular');
    setRevisarTelefono(false);
    const separado = separarTelefonoInternacional(valor, pais);
    if (separado) setPais(separado.pais);
    setTelefono(separado?.nacional ?? valor);
  }

  function alBuscarConTeclado(evento: KeyboardEvent<HTMLInputElement>, desdeTelefono = false) {
    if (evento.nativeEvent.isComposing) return;
    if (evento.key !== 'ArrowDown' && evento.key !== 'Enter') return;
    evento.preventDefault();
    if (desdeTelefono && evento.key === 'Enter') {
      setRevisarTelefono(true);
      if (telefono.trim() && !analizado.internacional) return;
    }
    resultados.current?.querySelector('button')?.focus();
  }

  function opcionLocalidad(lugar: LocalidadTeclab) {
    return (
      <button
        key={lugar.residencia}
        type="button"
        aria-disabled={cargando || undefined}
        onClick={() => {
          if (!cargando) onElegir({ zona: lugar.zona, residencia: lugar.residencia, telefono: analizado.internacional });
        }}
      >
        {lugar.residencia}<span>Ver precio</span>
      </button>
    );
  }

  function opcionProvincia(id: string, texto = nombreProvinciaTeclab(id)) {
    return <button key={id} type="button" onClick={() => filtrarPorProvincia(id)}>{texto}</button>;
  }

  let aviso = '';
  let opciones;
  if (sugerencia) {
    const { localidad, provincias } = sugerencia;
    if (localidad) {
      aviso = `¿Vivís en ${localidad.nombre}?`;
      opciones = <>
        {opcionLocalidad(localidad)}
        {opcionProvincia(localidad.provincia, `Otra localidad de ${nombreProvinciaTeclab(localidad.provincia)}`)}
      </>;
    } else {
      aviso = `El ${analizado.codigoArea} abarca varias localidades. Elegí dónde vivís.`;
      opciones = provincias.map(id => opcionProvincia(id));
    }
  } else if (!(consultandoTelefono && analizado.argentino && !analizado.internacional)) {
    const busqueda = buscarLocalidadesTeclab(consulta, provincia);
    if (busqueda.tipo === 'localidades') {
      aviso = !busqueda.localidades.length ? 'No encontramos esa localidad. Revisá el nombre o consultá por WhatsApp.'
        : busqueda.hayMas ? 'Escribí un poco más para acotar la búsqueda.' : '';
      opciones = busqueda.localidades.map(opcionLocalidad);
    } else if (busqueda.tipo === 'barrios') {
      aviso = 'Elegí tu barrio para ver el precio.';
      opciones = opcionProvincia('caba');
    } else {
      opciones = <>
        <div className="grupo">Buscar por provincia</div>
        {PROVINCIAS_TECLAB.map(([id, nombre]) => opcionProvincia(id, nombre))}
      </>;
    }
  }
  if (errorTelefono) aviso = mensajeTelefono;

  return (
    <section id="consulta" aria-labelledby="donde">
      <h3 id="donde">Ingresá tu localidad para ver el precio</h3>
      <div id="por-lugar">
        <div id="filtro" hidden={!provincia}>
          <span id="elegida">{nombreProvinciaTeclab(provincia)}</span>
          <button id="todas" type="button" onClick={() => filtrarPorProvincia('')}>Cambiar provincia</button>
        </div>
        <label id="rotulo" htmlFor="buscar">{provincia === 'caba' ? 'Barrio' : provincia ? 'Localidad' : 'Localidad o barrio'}</label>
        <input
          ref={buscar}
          id="buscar"
          type="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={75}
          aria-controls="coincidencias"
          value={consulta}
          onFocus={() => setVia('lugar')}
          onChange={evento => { setConsulta(evento.currentTarget.value); setVia('lugar'); }}
          onKeyDown={evento => alBuscarConTeclado(evento)}
        />
      </div>
      <button
        id="otra-via"
        type="button"
        aria-expanded={verTelefono}
        aria-controls="por-celular"
        onClick={() => {
          setVerTelefono(!verTelefono);
          setVia(verTelefono ? 'lugar' : 'celular');
          setRevisarTelefono(false);
        }}
      >
        {verTelefono ? 'Ocultar celular' : 'Usar mi celular'}
      </button>
      <div id="por-celular" inert={!verTelefono}>
        <div className="campos-tel">
          <label htmlFor="pt">Celular con código de área</label>
          <div className="linea-tel">
            <div className="prefijo">
              <span id="bandera" aria-hidden="true">{paisVisible.bandera}</span>
              <span id="indicativo" aria-hidden="true">{paisVisible.prefijo}</span>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="m3 6 5 5 5-5" />
              </svg>
              <select
                id="pais"
                name="pais"
                aria-label="País y prefijo telefónico"
                value={pais}
                disabled={!verTelefono}
                onChange={evento => {
                  setPais(evento.currentTarget.value);
                  setVia('celular');
                  setRevisarTelefono(false);
                }}
              >
                {pais.startsWith('+') && <option value={pais}>{pais}</option>}
                {PAISES_TECLAB.map(({ iso, nombre, prefijo }) => (
                  <option key={iso} value={iso}>{nombre} ({prefijo})</option>
                ))}
              </select>
            </div>
            <input
              ref={celular}
              id="pt"
              name="celular"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              maxLength={26}
              aria-describedby={errorTelefono ? 'ayuda-tel aviso' : 'ayuda-tel'}
              aria-invalid={errorTelefono || undefined}
              disabled={!verTelefono}
              value={telefono}
              onFocus={() => setVia('celular')}
              onBlur={() => setRevisarTelefono(true)}
              onChange={evento => cambiarTelefono(evento.currentTarget.value)}
              onKeyDown={evento => alBuscarConTeclado(evento, true)}
            />
          </div>
          <div className="aclaracion" id="ayuda-tel" aria-live="polite">
            {pais === 'AR' ? 'Usamos el código de área para sugerirte una ubicación.'
              : 'Con un número de otro país, buscá tu localidad arriba para ver el precio.'}
          </div>
        </div>
      </div>
      <div id="aviso" role="status">
        {cargando ? 'Consultando el precio…' : aviso}
      </div>
      <div id="coincidencias" ref={resultados} aria-busy={cargando || undefined}>{opciones}</div>
    </section>
  );
}
