import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as tipos from '../components/index/types.ts';
import * as teclab from '../components/index/teclab.ts';
import * as adaptadores from '../lib/datos/carrera-detalle.ts';
import * as altPortadas from '../components/carreras/alt-portadas.ts';
import { cargarTypescript } from './helpers/cargar-typescript.mjs';

const vacio = () => null;
const dependencias = {
  '@/components/index/types': tipos,
  '@/components/index/teclab': teclab,
  '@/lib/whatsapp': { numeroWhatsAppDe: () => '5491100000000' },
  'next/image': { default: vacio, __esModule: true },
  'next/link': { default: ({ children, prefetch: _prefetch, ...props }) => React.createElement('a', props, children), __esModule: true },
  '@/components/index/aviso-inicio-teclab': { default: vacio, __esModule: true },
  './career-info-button': {
    default: () => React.createElement('button', { className: 'career-button career-button--info' }, 'Ver info'),
    __esModule: true,
  },
  './alt-portadas': altPortadas,
  './sticky-enrollment-cta': { default: vacio, __esModule: true },
  './resaltar-inscripcion': { default: vacio, __esModule: true },
  '@/components/index/resoluciones-teclab': cargarTypescript('components/index/resoluciones-teclab.ts', {}),
  '@/components/index/planes-teclab': cargarTypescript('components/index/planes-teclab.ts', {}),
  './descargar-plan': { default: vacio, __esModule: true },
  './formulario-rapido': {
    default: ({ casa }) => React.createElement('form', { 'data-rapida': casa }),
    __esModule: true,
  },
  './precio-ficha-teclab': {
    default: () => React.createElement('section', { id: 'precio', className: 'career-precio' }),
    ANCLA_PRECIO: 'precio',
    __esModule: true,
  },
};
dependencias['./career-content'] = cargarTypescript('components/carreras/career-content.ts', dependencias);
dependencias['./inscripcion-carrera'] = cargarTypescript('components/carreras/inscripcion-carrera.tsx', dependencias);
const CareerDetail = cargarTypescript('components/carreras/career-detail.tsx', dependencias).default;
const faq = { type: 'faq', items: [{ pregunta: '¿Qué hace <script>un procurador</script>?', respuesta: 'Gestiona expedientes & documentación.' }] };
const carrera = { id: 87, nombre: 'Procurador', nivel: 'Pregrado', prefix: 'Pregrado', nombre_corto: 'Procurador', duracion: '3 años', titulo: 'Procurador/a', modalidad: 'Distancia', descripcion: 'Gestioná expedientes.', enfoque: '', slides: null, plan_estudios: null, seccion_modalidad: null, seccion_duracion: null };

test('la portada informativa se describe en SSR y la sin descripción nombra la carrera', () => {
  const informativa = { ...carrera, slides: [{ type: 'portada', imagen_desktop: '/imagenes/teclab/carreras/logistica.webp', bullets: [] }] };
  const html = renderToStaticMarkup(React.createElement(CareerDetail, { carrera: informativa, relacionadas: [] }));
  assert.match(html, /class="career-hero-media"><img[^>]+alt="Una persona maneja un montacargas en un depósito"/);
  const sinDescripcion = renderToStaticMarkup(React.createElement(CareerDetail, { carrera, relacionadas: [] }));
  assert.match(sinDescripcion, /class="career-hero-media"><img[^>]+alt="Portada de Procurador"/);
  assert.doesNotMatch(sinDescripcion, /career-hero-media" aria-hidden/);
});

// RED observable antes de implementar: el discriminante FAQ todavía se rechaza.
test('FAQ valida texto obligatorio, proyecta sólo su contrato y no muta la entrada', () => {
  const entrada = [{ ...faq, interno: 'privado', items: [{ ...faq.items[0], nota: 'privada' }] }];
  const copia = structuredClone(entrada);
  assert.deepEqual(adaptadores.validarSlides(entrada, 87), [faq]);
  assert.deepEqual(entrada, copia);
  for (const invalida of [null, [], [{ pregunta: '', respuesta: 'Sí' }], [{ pregunta: '¿Qué?', respuesta: '  ' }], [{ pregunta: 3, respuesta: 'Sí' }]]) {
    assert.throws(() => adaptadores.validarSlides([{ type: 'faq', items: invalida }], 87), adaptadores.ErrorDetalleCarrera);
  }
  assert.throws(() => adaptadores.validarSlides([faq, faq], 87), adaptadores.ErrorDetalleCarrera);
});

test('FAQ se renderiza en HTML SSR, escapada y con controles nativos sin JavaScript', () => {
  const html = renderToStaticMarkup(React.createElement(CareerDetail, { carrera: { ...carrera, slides: [faq] }, relacionadas: [] }));
  assert.match(html, /id="preguntas-frecuentes"/);
  assert.match(html, /<details[^>]*><summary/);
  assert.match(html, /&lt;script&gt;un procurador&lt;\/script&gt;/);
  assert.match(html, /expedientes &amp; documentación/);
  assert.doesNotMatch(html, /<script>un procurador/);
  // El índice del lateral quedó con «Cómo inscribirte» nomás (31/10/2026): la
  // FAQ se alcanza bajando, no por atajo.
  assert.doesNotMatch(html, /href="#preguntas-frecuentes"/);
  assert.doesNotMatch(readFileSync('components/carreras/career-detail.tsx', 'utf8'), /^['"]use client['"]/);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(CareerDetail, { carrera, relacionadas: [] })), /preguntas-frecuentes|<details/);
});

test('FAQ no suma pantallas vacías al carrusel ni cambia el modal Teclab', () => {
  const carousel = cargarTypescript('components/index/carousel-modal.tsx', {
    './types': tipos, '@/lib/sanitize-content': {}, '@/components/carreras/career-content': {},
    './use-compartir': {}, './icono-compartir': {}, '@/components/formularios/elegir-carrera': {},
    './ver-precio-teclab': {}, '@/components/formularios/casas': {},
    './flechas-de-scroll': {}, './modal-shell': {}, './use-foco-modal': {},
    '@/lib/plan-pdf': { descargarPlanPDF: async () => {} },
  });
  const portada = { type: 'portada', bullets: [] };
  assert.deepEqual(carousel.slidesDelCarrusel([portada, faq, { type: 'modalidad' }, { type: 'evaluacion' }]), [portada]);
  const modal = cargarTypescript('components/index/career-info-modal.tsx', {
    './teclab': teclab,
    'next/dynamic': { default: cargador => cargador.toString(), __esModule: true },
  }).default;
  const c = { ...carrera, nivel: 'Teclab - Gestión' };
  assert.equal(modal({ carrera: c, onClose: vacio }).type, modal({ carrera: { ...c, slides: [faq] }, onClose: vacio }).type);
});

test('Gestión Contable informa equivalencias evaluadas sin cambiar otras articulaciones', () => {
  const contable = { ...carrera, id: 227, nombre: 'Tecnicatura Superior en Gestión Contable', nivel: 'Teclab - Gestión' };
  const html = renderToStaticMarkup(React.createElement(CareerDetail, { carrera: contable, relacionadas: [] }));
  assert.match(html, /Las equivalencias se evalúan según tu trayectoria académica/);
  assert.doesNotMatch(html, /no repetís ninguna|reconociendo todas/);
  const otra = { ...contable, id: 226, nombre: 'Tecnicatura Superior en Programación' };
  assert.match(renderToStaticMarkup(React.createElement(CareerDetail, { carrera: otra, relacionadas: [] })), /no repetís ninguna/);
  const seguros = { ...contable, id: 228, nombre: 'Tecnicatura Superior en Seguros' };
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(CareerDetail, { carrera: seguros, relacionadas: [] })), /career-oficial-articulacion/);
});

test('la preinscripción sigue a las preguntas frecuentes y el precio va antes de las relacionadas', () => {
  const teclabCarrera = { ...carrera, nombre: 'Tecnicatura Superior en Programación', nivel: 'Teclab - Tecnología', slides: [faq] };
  const html = renderToStaticMarkup(React.createElement(CareerDetail, {
    carrera: teclabCarrera,
    relacionadas: [{ id: 1, nombre: 'Data Science', prefix: null }],
    preinscripcion: React.createElement('div', { id: 'prueba-preinscripcion' }),
    contacto: React.createElement('div', { id: 'prueba-contacto' }),
  }));
  const posicion = texto => html.indexOf(texto);
  assert.ok(posicion('career-facts') < posicion('career-layout'));
  assert.ok(posicion('preguntas-frecuentes') < posicion('prueba-preinscripcion'));
  assert.ok(posicion('prueba-preinscripcion') < posicion('prueba-contacto'));
  assert.ok(posicion('prueba-contacto') < posicion('career-precio'));
  // El encabezado baja al precio, y las otras carreras quedan debajo.
  assert.match(html, /href="#precio"[^>]*>Precio y financiación</);
  const acciones = html.slice(posicion('career-hero-actions--precio'), posicion('</header>'));
  assert.deepEqual(acciones.match(/career-button--\w+/g), [
    'career-button--primary', 'career-button--precio', 'career-button--whatsapp', 'career-button--info',
  ]);
  assert.ok(posicion('career-precio') < posicion('career-related'));
  assert.match(html, /Data Science/);
});

test('con precio, se conservan el enlace a la pareja de la otra casa y la lista', () => {
  const marketing = { ...carrera, nombre: 'Tecnicatura Superior en Marketing Digital', nivel: 'Teclab - Gestión', slides: [faq] };
  const html = renderToStaticMarkup(React.createElement(CareerDetail, {
    carrera: marketing,
    relacionadas: [{ id: 1, nombre: 'Data Science', prefix: null }],
    equivalente: { carrera: { id: 2, nombre: 'Tecnicatura en Marketing y Publicidad Digital', prefix: null, nivel: 'Pregrado' }, casa: 'Universidad Siglo 21' },
  }));
  assert.match(html, /career-equivalente/);
  assert.match(html, /Universidad Siglo 21<\/a>/);
  // Arriba del titulo, al lado de «Ver todas las carreras».
  assert.match(html, /career-otra-casa[^>]*>Prefiero esta carrera en <!-- -->Siglo 21<\/a>|career-otra-casa[^>]*>Prefiero esta carrera en Siglo 21<\/a>/);
  assert.match(html, /Data Science/);
});

test('la ficha incluye las preguntas pero no expone importes ni datos de contacto en SSR', () => {
  const PrecioFichaTeclab = cargarTypescript('components/carreras/precio-ficha-teclab.tsx', {
    ...dependencias,
    '@/components/formularios/casas': { precioPendiente: () => false },
    '@/components/formularios/financiacion-teclab': {},
    '@/lib/analytics': { avisarConsultaEnviada: () => {} },
  }).default;
  const html = renderToStaticMarkup(React.createElement(PrecioFichaTeclab, { carrera: { ...carrera, nivel: 'Teclab - Gestión' } }));
  assert.match(html, /¿Puedo pagar por mes\?/);
  assert.match(html, /id="precio"/);
  assert.match(html, /career-precio-hueco/);
  assert.doesNotMatch(html, /type="email"|type="tel"|\$[ \u00a0]*\d/);
});

test('una ficha de Siglo 21 y un curso de Teclab no llevan precio y conservan las relacionadas', () => {
  for (const nivel of ['Licenciatura', teclab.NIVEL_CURSO_TECLAB]) {
    const html = renderToStaticMarkup(React.createElement(CareerDetail, {
      carrera: { ...carrera, nivel, slides: [faq] },
      relacionadas: [{ id: 1, nombre: 'Data Science', prefix: null }],
    }));
    assert.doesNotMatch(html, /career-precio|href="#precio"/, nivel);
    assert.match(html, /career-related/, nivel);
  }
});

test('las fichas conservan el formulario rápido sin reparto A/B', () => {
  for (const [nivel, cantidad] of [['Teclab - Gestión', 2], ['Teclab - Tecnología', 2], [teclab.NIVEL_CURSO_TECLAB, 1], ['Grado', 1]]) {
    const html = renderToStaticMarkup(React.createElement(CareerDetail, { carrera: { ...carrera, nivel }, relacionadas: [] }));
    assert.equal(html.match(/data-rapida=/g)?.length, cantidad, nivel);
    assert.equal(html.includes('data-experimento'), false, nivel);
    assert.equal(html.includes('career-hero-copy--siglo21'), nivel === 'Grado', nivel);
    assert.match(html, /class="career-hero-form-panel"><form data-rapida=/);
  }
});

test('en las tecnicaturas, «Empezá ahora» y la inscripción rápida son una sola tarjeta', () => {
  const tecnicatura = { ...carrera, nombre: 'Tecnicatura Superior en Seguros', nivel: 'Teclab - Gestión', slides: [faq] };
  const html = renderToStaticMarkup(React.createElement(CareerDetail, { carrera: tecnicatura, relacionadas: [] }));
  const lateral = html.slice(html.indexOf('career-aside'), html.indexOf('</aside>'));
  assert.match(lateral, /career-aside-cta--rapido/);
  assert.match(lateral, /Empezá <em>ahora\.<\/em>/);
  // El formulario reemplaza al botón; WhatsApp queda en la tarjeta.
  assert.doesNotMatch(lateral, /href="#preinscripcion"/);
  assert.match(lateral, /career-aside-whatsapp/);
  for (const nivel of ['Licenciatura', teclab.NIVEL_CURSO_TECLAB]) {
    const otra = renderToStaticMarkup(React.createElement(CareerDetail, { carrera: { ...carrera, nivel, slides: [faq] }, relacionadas: [] }));
    const suyo = otra.slice(otra.indexOf('career-aside'), otra.indexOf('</aside>'));
    assert.doesNotMatch(suyo, /career-aside-cta--rapido/, nivel);
    assert.match(suyo, /href="#preinscripcion"/, nivel);
  }
});

test('una anunciada de Teclab no tiene precio y conserva las relacionadas', () => {
  const anunciada = { ...carrera, nombre: 'Tecnicatura Superior en Programación', nivel: 'Teclab - Tecnología', slides: [faq], proximamente: true };
  const html = renderToStaticMarkup(React.createElement(CareerDetail, {
    carrera: anunciada,
    relacionadas: [{ id: 1, nombre: 'Data Science', prefix: null }],
  }));
  assert.doesNotMatch(html, /career-precio|href="#precio"|career-hero-actions--precio/);
  assert.match(html, /career-related/);
});

test('el WhatsApp del precio ya mostrado dice que la persona lo vio', () => {
  const contenido = dependencias['./career-content'];
  const enTeclab = { nombre: 'Tecnicatura Superior en Programación', prefix: null, nivel: 'Teclab - Tecnología' };
  const mensaje = contenido.mensajeWhatsAppPrecioVisto(enTeclab);
  assert.equal(mensaje, 'Hola, quiero inscribirme en la carrera *TECNICATURA SUPERIOR EN PROGRAMACIÓN* de *Teclab*');
  // Se distingue del botón de precios de la ficha, que pregunta sin haberlo visto.
  assert.notEqual(mensaje, contenido.mensajeWhatsAppPrecios(enTeclab));
});

test('los mensajes de WhatsApp de Teclab dicen de qué casa son y los de Siglo 21 no', () => {
  const contenido = dependencias['./career-content'];
  const teclab = { nombre: 'Tecnicatura Superior en Quality Assurance', prefix: null, nivel: 'Teclab - Tecnología' };
  const curso = { nombre: 'Curso de Inteligencia Artificial', prefix: null, nivel: 'Teclab - Curso' };
  const siglo21 = { nombre: 'Administración', prefix: 'Licenciatura', nivel: 'Grado' };
  assert.equal(
    contenido.mensajeWhatsAppInfo(teclab),
    'Hola, me gustaría recibir más información sobre la carrera *TECNICATURA SUPERIOR EN QUALITY ASSURANCE* de *Teclab*',
  );
  assert.equal(
    contenido.mensajeWhatsAppPrecios(teclab),
    'Hola, quiero consultar precios y fechas de la carrera *TECNICATURA SUPERIOR EN QUALITY ASSURANCE* de *Teclab*',
  );
  assert.equal(
    contenido.mensajeWhatsAppInfo(curso),
    'Hola, me gustaría recibir más información sobre Curso de Inteligencia Artificial de *Teclab*',
  );
  assert.equal(
    contenido.mensajeWhatsAppInfo(siglo21),
    'Hola, me gustaría recibir más información sobre la carrera *LICENCIATURA EN ADMINISTRACIÓN*',
  );
});
