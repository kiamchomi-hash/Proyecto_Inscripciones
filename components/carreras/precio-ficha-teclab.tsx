'use client';

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { carreraToSlug, type Carrera } from '@/components/index/types';
import { precioPendiente } from '@/components/formularios/casas';
import { mediosFicha, type CotizacionFicha } from '@/components/formularios/financiacion-teclab';
import { trackSolicitudPrecioTeclabAb } from '@/lib/analytics';
import { numeroWhatsAppDe } from '@/lib/whatsapp';
import type { ZonaTeclab } from '@/lib/zonas-telefonicas-teclab';
import { mensajeWhatsAppPrecios, mensajeWhatsAppPrecioVisto } from './career-content';
import FormularioRapido from './formulario-rapido';

export const ANCLA_PRECIO = 'precio';
const Localidad = lazy(() => import('./localidad-precio-teclab'));
type Eleccion = { zona: ZonaTeclab; residencia: string; telefono: string };
type Resultado = CotizacionFicha & Eleccion;
const dinero = (centavos: number) => '$ ' + (centavos / 100).toLocaleString('es-AR', {
  minimumFractionDigits: centavos % 100 ? 2 : 0, maximumFractionDigits: 2,
});

const preguntas = [
  ['¿Cómo pago para empezar a cursar?', 'El pago mínimo incluye la matrícula y el primer bimestre. Con eso ya podés empezar a cursar. El segundo bimestre lo pagás después.'],
  ['¿Puedo pagar por mes?', 'No hay una mensualidad fija. Pagás por tickets de matrícula y de cursada. Con algunos medios de pago podés financiar esos tickets en cuotas mensuales.'],
  ['¿Qué incluye el pago del cuatrimestre?', 'El cuatrimestre incluye la matrícula y los dos bimestres que se vayan a cursar.'],
  ['¿Cuándo vuelvo a pagar la matrícula?', 'Al comenzar el próximo cuatrimestre, pagás la matrícula y los bimestres que vayas a cursar.'],
];

function Acciones({ whatsapp, abrir, referencia }: {
  whatsapp: string; abrir: () => void; referencia?: React.Ref<HTMLDivElement>;
}) {
  return (
    <div id="acciones" ref={referencia}>
      <a id="consultar-wa" href={whatsapp} target="_blank" rel="noopener noreferrer nofollow">Consultar por WhatsApp</a>
      <button type="button" onClick={abrir}>Preinscribirme</button>
    </div>
  );
}

function Desglose({ precio, carrera, cambiar, whatsapp, abrir, inscripcion }: {
  precio: Resultado; carrera: Carrera; cambiar: () => void; whatsapp: string;
  abrir: () => void; inscripcion: boolean;
}) {
  const [columna, elegir] = useState<0 | 1 | null>(null);
  const [medio, seleccionar] = useState('');
  const [opcion, marcar] = useState<number | null>(null);
  const acciones = useRef<HTMLDivElement>(null);
  const bloque = useRef<HTMLDivElement>(null);
  const completo = columna === 1;
  const total = precio.conceptos.slice(0, completo ? 3 : 2).reduce((s, c) => s + c.centavos, 0);
  const medios = mediosFicha(total, completo, carreraToSlug(carrera), precio.zona, precio.vigenteHasta);
  const planes = medios.find(m => m.nombre === medio)?.planes ?? [];
  const indice = opcion ?? planes.reduce((mejor, p, i) => p.cuotas > planes[mejor].cuotas ? i : mejor, 0);
  const plan = planes[indice];

  useEffect(() => {
    const elemento = bloque.current;
    if (!elemento || inscripcion) return;
    elemento.focus({ preventScroll: true });
    elemento.closest('#panel')?.scrollIntoView({ block: 'start' });
  }, [inscripcion]);

  useEffect(() => {
    if (columna === null || inscripcion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const reloj = window.setTimeout(() => {
      const botonera = acciones.current;
      const caja = bloque.current?.getBoundingClientRect();
      if (document.hidden || !botonera || !caja || caja.bottom < 70 || caja.top > innerHeight) return;
      const rect = botonera.getBoundingClientRect();
      if (rect.bottom > innerHeight - 20) botonera.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 5000);
    const cancelar = () => window.clearTimeout(reloj);
    const eventos = ['pointerdown', 'keydown', 'wheel', 'touchmove', 'visibilitychange'];
    for (const evento of eventos) document.addEventListener(evento, cancelar, true);
    return () => {
      cancelar();
      for (const evento of eventos) document.removeEventListener(evento, cancelar, true);
    };
  }, [columna, inscripcion, medio, opcion]);

  function cambiarColumna(valor: 0 | 1) {
    if (valor === columna) return;
    elegir(valor);
    marcar(null);
  }

  return (
    <div id="cotizacion" hidden={inscripcion} ref={bloque} tabIndex={-1} role="region" aria-label={`Precio en ${precio.residencia}`}>
      <div className="ubicacion"><span>{precio.residencia}</span><button type="button" id="editar" onClick={cambiar}>Cambiar</button></div>
      <p id="inicio-minimo">Con el <b>pago mínimo</b> ya podés empezar a cursar.</p>
      <h3 id="elegir-pago">Elegí una opción para ver el total</h3>
      <table className="desglose" aria-labelledby="elegir-pago" aria-describedby="inicio-minimo">
        <thead><tr><th scope="col">Concepto</th>
          {([0, 1] as const).map(i => (
            <th scope="col" key={i}><label>
              <input type="radio" name="alcance" value={i} checked={columna === i}
                aria-label={i ? 'Cuatrimestre completo' : 'Pago mínimo'} onChange={() => cambiarColumna(i)} />
              <span>{i ? 'Completo' : 'Mínimo'}</span>
            </label></th>
          ))}
        </tr></thead>
        <tbody>{precio.conceptos.map(({ centavos, descuento }, i) => (
          <tr key={i}>
            <th scope="row">{['Matrícula', '1.er bimestre', '2.º bimestre'][i]}</th>
            {([0, 1] as const).map(col => i === 2 && !col
              ? <td key={col} className="diferido">Se paga después</td>
              : <td key={col} onClick={() => cambiarColumna(col)}>
                <span className="neto">{dinero(centavos)}</span>
                {descuento !== null && descuento > 0 && <span className="rebaja">{descuento}% dto.</span>}
              </td>)}
          </tr>
        ))}</tbody>
      </table>
      <div id="suma" data-columna={columna ?? undefined} aria-live="polite" aria-atomic="true">
        <span>Total</span><strong id="monto">{columna === null ? '–' : dinero(total)}</strong>
      </div>
      <div className="vigencia">Descuentos ya aplicados. Válidos hasta el {precio.vigenteHasta.split('-').reverse().join('/')}.
        {columna === 0 && ' El descuento del segundo bimestre puede cambiar si lo pagás después.'}
      </div>
      {medios.length > 0 ? <>
      <label htmlFor="medio" className="tipo">Medio de pago</label>
      <select id="medio" value={medio} disabled={columna === null} onChange={e => { seleccionar(e.target.value); marcar(null); }}>
        <option value="" disabled>Elegí un medio de pago</option>
        {medios.map(m => <option key={m.nombre}>{m.nombre}</option>)}
      </select>
      {planes.length > 1 && (
        <div className="planes" id="planes" role="group" aria-label="Opciones de pago">
          {planes.map((p, i) => <button type="button" key={p.etiqueta} aria-pressed={i === indice}
            onClick={() => marcar(i)}>{p.etiqueta}</button>)}
        </div>
      )}
      <div id="simulado" aria-live="polite">
        {plan && <div className="cuotas-linea">
          {!plan.cuotas ? 'Naranja X · Plan Z' : <>
            <span>{plan.cuotas === 1 ? '1 pago' : `${plan.cuotas} cuotas`} de {dinero(Math.round((plan.total - (plan.cargo ?? 0)) / plan.cuotas))}</span>
            <div className="condicion">
              {plan.cargo !== undefined
                ? plan.cargo ? `Gasto administrativo aparte: ${dinero(plan.cargo)}` : 'Gasto administrativo incluido en las cuotas'
                : plan.cft ? `Con interés · CFT ${plan.cft.toLocaleString('es-AR')}%`
                  : plan.cuotas === 1 ? 'Sin recargo' : 'Sin interés · CFT 0%'}
            </div>
            {plan.total > total && <div className="financiado">Total financiado: {dinero(plan.total)}</div>}
          </>}
        </div>}
      </div>
      </> : columna !== null && <p className="sin-planes">Consultá los medios de pago y las cuotas por WhatsApp.</p>}
      {columna !== null && <Acciones whatsapp={whatsapp} referencia={acciones} abrir={abrir} />}
    </div>
  );
}

export default function PrecioFichaTeclab({ carrera }: { carrera: Carrera }) {
  const seccion = useRef<HTMLElement>(null);
  const pedido = useRef<AbortController | null>(null);
  const contado = useRef(false);
  const [montado, montar] = useState(false);
  const [precio, mostrar] = useState<Resultado | null>(null);
  const [lugar, guardarLugar] = useState<Eleccion | null>(null);
  const [inscripcion, abrir] = useState(false);
  const [cargando, esperar] = useState(false);
  const [error, avisar] = useState('');
  const pendiente = precioPendiente(carrera);
  const mensaje = precio ? mensajeWhatsAppPrecioVisto(carrera) : mensajeWhatsAppPrecios(carrera);
  const whatsapp = `https://wa.me/${numeroWhatsAppDe('teclab')}?text=${encodeURIComponent(mensaje)}`;

  useEffect(() => {
    if (!seccion.current || pendiente) return;
    if (!('IntersectionObserver' in window) || location.hash === '#precio') {
      montar(true);
      return;
    }
    const observador = new IntersectionObserver(entradas => {
      if (!entradas.some(e => e.isIntersecting)) return;
      montar(true);
      observador.disconnect();
    }, { rootMargin: '600px 0px' });
    observador.observe(seccion.current);
    return () => observador.disconnect();
  }, [pendiente]);

  useEffect(() => () => pedido.current?.abort(), []);

  useEffect(() => {
    const panel = seccion.current?.querySelector('#panel');
    if (!panel || (!inscripcion && !error)) return;
    panel.querySelector<HTMLElement>(inscripcion ? '#rapida input' : '#sin-precio')?.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'start' });
  }, [inscripcion, error]);

  useEffect(() => {
    if (!precio) return;
    // No dejar una simulación abierta después del último día de promoción.
    const fin = Date.parse(`${precio.vigenteHasta}T23:59:59.999-03:00`) + 1;
    const revisar = () => {
      if (Date.now() < fin) return;
      mostrar(null);
      avisar('Los precios están en actualización. Volvé a consultar más tarde.');
    };
    const reloj = window.setInterval(revisar, 30000);
    document.addEventListener('visibilitychange', revisar);
    return () => { clearInterval(reloj); document.removeEventListener('visibilitychange', revisar); };
  }, [precio]);

  async function cotizar(eleccion: Eleccion) {
    pedido.current?.abort();
    const control = new AbortController();
    pedido.current = control;
    guardarLugar(eleccion);
    esperar(true);
    avisar('');
    // Pedir un precio también cuenta cuando el arancel está en actualización.
    if (!contado.current) {
      contado.current = true;
      trackSolicitudPrecioTeclabAb(carreraToSlug(carrera));
    }
    try {
      // El teléfono y el nombre de la localidad nunca salen en la cotización.
      const r = await fetch('/api/cotizacion-teclab', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: control.signal,
        body: JSON.stringify({ carreraId: carrera.id, zona: eleccion.zona }),
      });
      if (control.signal.aborted) return;
      if (r.status === 404) {
        avisar('Los precios están en actualización. Volvé a consultar más tarde.');
        return;
      }
      if (!r.ok) throw new Error();
      const datos: CotizacionFicha = await r.json();
      if (control.signal.aborted) return;
      mostrar({ ...eleccion, ...datos });
    } catch {
      if (!control.signal.aborted) avisar('No pudimos consultar el precio. Probá de nuevo o escribinos por WhatsApp.');
    } finally {
      if (!control.signal.aborted) esperar(false);
    }
  }

  const hueco = <div className="career-precio-hueco" role="status">Cargando localidades…</div>;
  return (
    <section id={ANCLA_PRECIO} ref={seccion} tabIndex={-1} className="career-precio" aria-labelledby="career-precio-titulo">
      <div id="vista"><div className="dos">
        <div className="izq">
          <h2 id="career-precio-titulo">Precio y <span>financiación</span></h2>
          <div className="dudas" role="group" aria-label="Preguntas sobre el pago">
            {preguntas.map(([pregunta, respuesta], i) => <details key={pregunta} name="dudas-pago" open={i === 0}>
              <summary>{pregunta}</summary><p>{respuesta}</p>
            </details>)}
          </div>
        </div>
        <div className="calculadora papel" id="panel">
          {precio ? <Desglose precio={precio} carrera={carrera} whatsapp={whatsapp}
            inscripcion={inscripcion} abrir={() => abrir(true)} cambiar={() => mostrar(null)} />
            : <div hidden={inscripcion}>
              {pendiente ? <p className="pendiente">Precio pendiente</p>
                : error && lugar ? <div id="sin-precio" tabIndex={-1}>
                  <div className="ubicacion"><span>{lugar.residencia}</span><button type="button" id="editar" onClick={() => avisar('')}>Cambiar</button></div>
                  <p role="status">{error}</p>
                </div>
                : montado ? <Suspense fallback={hueco}>
                  <Localidad onElegir={cotizar} cargando={cargando} />
                </Suspense> : hueco}
              {(pendiente || error) && <Acciones whatsapp={whatsapp} abrir={() => abrir(true)} />}
            </div>}
          {inscripcion && (
            <div id="rapida">
              <button type="button" id="regresar" onClick={() => abrir(false)}>← Volver al precio</button>
              <FormularioRapido casa="teclab" carrera={carrera.nombre} carreraId={carrera.id}
                desdePrecio={lugar ?? { residencia: '', telefono: '' }} />
            </div>
          )}
        </div>
      </div></div>
    </section>
  );
}
