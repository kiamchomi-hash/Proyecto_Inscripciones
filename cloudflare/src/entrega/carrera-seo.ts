import type { Carrera } from '@/components/index/types';
import { carreraFullName, carreraToSlug } from '@/components/index/types';
import { articulaConSiglo21, esCursoTeclab, esTeclab, getFamiliaTeclab, getFichaTeclab, parseEnfoqueTeclab } from '@/components/index/teclab';
import { tienePlanDeEstudios } from '@/components/carreras/career-content';
import ogTeclab from '@/components/carreras/og-teclab.json';

// Port de los contratos SEO de app/carreras/[slug]/page.tsx. El presupuesto se
// prueba por nombre y luego por sufijo: no sacrificar el prefijo académico antes.
const ESPECIFICOS: Record<string, { title?: string; description?: string }> = {
  'Tecnicatura Superior en Gestión de Inteligencia Artificial y Transformación Digital': {
    title: 'Gestión de IA y Transformación Digital | Teclab',
    description: 'Estudiá Gestión de Inteligencia Artificial y Transformación Digital en Teclab. Conocé el plan de estudios de la tecnicatura online de 2 años.',
  },
  'Tecnicatura en Diseño y Desarrollo de Videojuegos': {
    title: 'Tecnicatura en Diseño y Desarrollo de Videojuegos | Siglo 21',
    description: 'Aprendé programación, animación 2D y 3D, inteligencia artificial y motores de videojuegos. Conocé el plan de la tecnicatura a distancia de Siglo 21.',
  },
  'Licenciatura en Finanzas': {
    title: 'Licenciatura en Finanzas a Distancia | Siglo 21',
    description: 'Estudiá mercados, inversiones, riesgo y tecnología financiera. Conocé el plan de estudios y cómo inscribirte en la Licenciatura en Finanzas a distancia.',
  },
  // Es la ficha de marketing que vende: la de Siglo 21 lleva noindex desde el
  // 21/11/2026. El título conserva «Superior» (docs/plans/2026-11-21-titulo-
  // marketing-digital-teclab-design.md); la descripción abre con «tecnicatura
  // en marketing digital», que estaba en posición 10,5 en noviembre de 2026.
  'Tecnicatura Superior en Marketing Digital': {
    title: 'Tecnicatura Superior en Marketing Digital | Teclab · Siglo 21',
    description: 'Tecnicatura en marketing digital cocreada con Google: recibite de Técnico Superior en Marketing Digital en 2 años, 100% online. Publicidad, contenidos y e-commerce.',
  },
  'Tecnicatura Superior en Diseño de Producto Digital': {
    // 25/12/2026: vuelve «Superior» al título. Al sacarlo el 14/12 la ficha
    // bajó de 3,9 a 9,2 en Argentina y «diseño de productos digitales» de p6,0
    // a p33,2; la descripción conserva el plural que sí pedía el análisis.
    title: 'Tecnicatura Superior en Diseño de Producto Digital | Teclab',
    description: 'Aprendé a diseñar productos digitales, priorizar necesidades de usuarios y planificar mejoras. Tecnicatura 100% online de 2 años en Teclab.',
  },
  'Tecnicatura Superior en Gestión Ambiental': {
    title: 'Tecnicatura en Gestión Ambiental a distancia | Teclab',
    description: 'Estudiá gestión de residuos, economía circular y evaluación de impacto ambiental. Tecnicatura de 2 años, 100% online, con certificado intermedio.',
  },
  'Tecnicatura Superior en Relaciones Laborales': {
    title: 'Tecnicatura Superior en Relaciones Laborales | Teclab · Siglo 21',
    description: 'Estudiá normativa laboral y gestión de personal en Teclab. En 2 años obtenés el título de Técnico Superior en Relaciones Laborales, con cursada online.',
  },
  'Tecnicatura Superior en Data Science': {
    title: 'Tecnicatura en Data Science (Ciencia de Datos) | Teclab · Siglo 21',
    description: 'Aprendé a programar en Python, analizar datos y evaluar modelos de machine learning. Tecnicatura online de 2 años de Teclab en alianza con AWS Academy.',
  },
  // 13/12/2026: posición 9 para «tecnico en cloud administration» sin clics
  // (Search Console, 13/11 al 10/12). El título y la descripción nombran la
  // alianza con AWS Academy, que es lo que la distingue y ya dice la ficha.
  'Tecnicatura Superior en Cloud Administration': {
    title: 'Técnico en Cloud Administration con AWS online | Teclab · Siglo 21',
    description: 'Tecnicatura en Cloud Administration creada con AWS Academy: prepara para certificaciones de AWS, con Azure y Google Cloud. 2 años, 100% online, título oficial.',
  },
  // 13/12/2026: posición 4,3 para «tecnicatura superior en seguros» con 0 clics
  // en 65 impresiones. Se suma la matrícula de PAS sin examen ante la SSN, que
  // ya explican la intro y la FAQ de la ficha.
  'Tecnicatura Superior en Seguros': {
    // Sin «Siglo 21»: es una carrera de Teclab (corrección del usuario, 17/12/2026).
    title: 'Tecnicatura Superior en Seguros y matrícula PAS | Teclab',
    description: 'Tecnicatura en Seguros 100% online en 2 años. Al recibirte podés pedir la matrícula de Productor Asesor de Seguros ante la SSN sin rendir el examen. Título oficial.',
  },
  // Sin «Siglo 21» en el título (06/12/2026): la ficha aparecía en posición 6-7
  // para «administración de empresas siglo 21» y sus variantes —gente que busca
  // la licenciatura de la universidad— y no las clickeaba (4 clics en 288
  // impresiones en 90 días). La descripción sigue siendo la de plantilla.
  'Tecnicatura Superior en Administración de Empresas': {
    title: 'Tecnicatura Superior en Administración de Empresas | Teclab',
  },
  'Tecnicatura Superior en Gestión Contable': {
    title: 'Tecnicatura en Gestión Contable Online | Teclab · Siglo 21',
    description: 'Título oficial en 2 años, 100% online, con certificación intermedia de Auxiliar Contable. Estudiá contabilidad, impuestos y estados contables en Teclab.',
  },
  'Tecnicatura Superior en Logística': {
    title: 'Tecnicatura Superior en Logística a distancia | Teclab',
    description: 'Recibite de Técnico Superior en Logística en 2 años, 100% online. Aprendé a controlar inventarios, planificar rutas y coordinar la distribución de mercadería.',
  },
  'Tecnicatura Superior en Gestión Hotelera': {
    title: 'Tecnicatura Superior en Gestión Hotelera | Teclab · Siglo 21',
    description: 'Estudiá hotelería y gestión hotelera a distancia: reservas, recepción, eventos y administración de alojamientos. Título oficial de Teclab en 2 años, online.',
  },
  'Tecnicatura en Marketing y Publicidad Digital': {
    title: 'Tecnicatura en Marketing y Publicidad Digital | Siglo 21',
    description: 'Marketing digital en Universidad Siglo 21: SEO/SEM, redes sociales y email marketing. Tecnicatura a distancia de 2 años. Consultá el plan de estudios.',
  },
  'Tecnicatura en Hidrocarburos y Geociencias': {
    title: 'Tecnicatura en Hidrocarburos y Geociencias | Siglo 21',
    description: 'Estudiá Hidrocarburos y Geociencias en 2 años y medio. Conocé el plan, la cursada a distancia y cómo se monitorean las operaciones de petróleo y gas.',
  },
  'Licenciatura en Hidrocarburos y Geociencias': {
    title: 'Licenciatura en Hidrocarburos y Geociencias | Siglo 21',
    description: 'Estudiá geología, reservorios y evaluación de impacto ambiental en la industria del petróleo y el gas. Licenciatura de 4 años en modalidad Distribuida Home.',
  },
  'Martillero, Corredor Público y Corredor Inmobiliario': {
    description: 'Estudiá Martillero y Corredor Público en Siglo 21. Conocé la formación en subastas y corretaje inmobiliario, el plan de estudios y la modalidad a distancia.',
  },
  'Licenciatura en Criminología y Seguridad': {
    description: 'Estudiá Criminología y Seguridad en Siglo 21. Conocé el plan de 4 años y cómo se trabaja el análisis del delito y la investigación criminal desde el inicio.',
  },
  'Licenciatura en Terapia Ocupacional y Desarrollo Humano': {
    description: 'Estudiá Terapia Ocupacional y Desarrollo Humano en Siglo 21. Son 4 años de formación con prácticas presenciales en instituciones de salud.',
  },
  Procurador: {
    title: 'Procurador a Distancia | Universidad Siglo 21',
    description: 'Estudiá Procurador a distancia: formación en derecho procesal, trámites y representación jurídica. Conocé el plan de estudios y cómo inscribirte.',
  },
  // Fichas de Teclab que sólo necesitan su propia description: sin `title` se
  // sigue usando el de plantilla, que ya mide bien.
  'Tecnicatura Superior en Desarrollo de Videojuegos': {
    description: 'Estudiá Desarrollo de Videojuegos en Teclab: aprendé programación y motores para crear y optimizar videojuegos, con formación 100% online.',
  },
  'Tecnicatura Superior en Comercio Electrónico (e-commerce)': {
    description: 'Estudiá Comercio Electrónico en Teclab y aprendé marketing y medios de pago para gestionar negocios digitales y canales de venta online.',
  },
};

// Por slug y no por nombre: el slug sale del sitemap publicado, así que se puede
// verificar sin leer la base. 17/12/2026, comparando las fichas con lo que se
// busca en Google (Search Console y OpenSEO, noviembre y diciembre de 2026):
// - descripciones de las cinco fichas de Siglo 21 con más impresiones, que
//   abrían con la lista de materias en vez de con la carrera;
// - títulos que la plantilla cortaba al nombre corto y perdían «Licenciatura»,
//   «Tecnicatura» o, en el Profesorado, la marca.
// Martillero y Terapia Ocupacional quedan como se decidió el 14/12.
const POR_SLUG: Record<string, { title?: string; description?: string }> = {
  escribania: {
    description: 'Estudiá Escribanía a distancia en Universidad Siglo 21. Si ya sos abogado/a, te recibís de Escribano/a Público/a en 1 año. Conocé la carrera y cómo inscribirte.',
  },
  'contador-publico': {
    description: 'Estudiá Contador Público a distancia en Universidad Siglo 21: 4 años y medio de contabilidad, impuestos, auditoría y finanzas. Conocé la carrera y cómo inscribirte.',
  },
  abogacia: {
    // 25/12/2026: 21.edu.ar publica «Duración: 4 años y medio» (9 cuatrimestres,
    // 40 materias; última modificación 22/12/2026). La D1 decía 5 años y el
    // resumen de IA de Google ya señalaba la diferencia entre ambas fuentes.
    description: 'Estudiá Abogacía a distancia en Universidad Siglo 21: en 4 años y medio te recibís de Abogado/a, con derecho civil, penal y comercial. Conocé cómo inscribirte.',
  },
  'licenciatura-en-administracion': {
    description: 'Estudiá la Licenciatura en Administración a distancia en Universidad Siglo 21: 4 años de estrategia, liderazgo y planificación. Conocé la carrera y cómo inscribirte.',
  },
  'tecnicatura-en-estadistica-aplicada-y-analisis-avanzado': {
    description: 'Estudiá la Tecnicatura en Estadística Aplicada y Análisis Avanzado a distancia en Universidad Siglo 21, en 2 años y medio. Conocé la carrera y cómo inscribirte.',
  },
  'profesorado-universitario-para-nivel-secundario-y-superior-ccc': {
    title: 'Profesorado Universitario Nivel Secundario y Superior | Siglo 21',
  },
  'licenciatura-en-higiene-seguridad-y-medio-ambiente-del-trabajo': {
    title: 'Lic. en Higiene, Seguridad y Medio Ambiente del Trabajo | Siglo 21',
  },
  'tecnicatura-en-investigacion-de-la-escena-del-crimen': {
    title: 'Tecnicatura en Investigación de la Escena del Crimen | Siglo 21',
  },
  'licenciatura-en-relaciones-publicas-e-institucionales': {
    title: 'Licenciatura en Relaciones Públicas e Institucionales | Siglo 21',
  },
  'licenciatura-en-administracion-de-servicios-de-salud-ccc': {
    title: 'Lic. en Administración de Servicios de Salud | Siglo 21',
  },
  'licenciatura-en-desarrollo-de-negocios-inmobiliarios-ccc': {
    title: 'Lic. en Desarrollo de Negocios Inmobiliarios | Siglo 21',
  },
  'licenciatura-en-administracion-de-infraestructura-tecnologica': {
    title: 'Lic. en Administración de Infraestructura Tecnológica | Siglo 21',
  },
};

export function tituloCarrera(carrera: Carrera) {
  const completo = carreraFullName(carrera);
  const teclab = esTeclab(carrera) || esCursoTeclab(carrera);
  // «Siglo 21» queda sólo en las tecnicaturas de Teclab que articulan con una
  // licenciatura de la universidad; las demás y los cursos terminan en «| Teclab»
  // (pedido del usuario, 18/12/2026). Las que pierden la marca conservan el
  // presupuesto que tenían con ella, así cada ficha muestra el mismo nombre.
  const articula = teclab && articulaConSiglo21(carrera);
  const sufijos = !teclab ? [' a Distancia | Siglo 21', ' | Siglo 21']
    : articula ? [' | Teclab · Siglo 21'] : [' | Teclab'];
  const presupuesto = teclab && !articula ? 61 - ' · Siglo 21'.length : 61;
  const minimo = teclab ? ' | Teclab' : sufijos.at(-1)!;
  const tecnico = teclab && completo.startsWith('Tecnicatura Superior en ')
    ? completo.replace('Tecnicatura Superior en ', 'Tecnicatura en ') : null;
  const nombres = [completo, tecnico, carrera.nombre_corto]
    .filter((n): n is string => Boolean(n)).filter((n, i, arr) => arr.indexOf(n) === i);
  for (const nombre of nombres) for (const sufijo of sufijos) {
    if (nombre.length + sufijo.length <= presupuesto) return `${nombre}${sufijo}`;
  }
  const corto = `${nombres.at(-1)}${minimo}`;
  return corto.length <= 66 ? corto : completo;
}

function juntar(partes: (string | false | null | undefined)[]) {
  const vivas = partes.filter((p): p is string => Boolean(p));
  while (vivas.length > 1 && vivas.join(' ').length > 165) vivas.pop();
  return vivas.join(' ');
}

export function descripcionCarrera(c: Carrera): string {
  const nombre = carreraFullName(c);
  const cierre = c.proximamente ? 'Todavía no abrió la inscripción: dejanos tus datos y te avisamos.'
    : tienePlanDeEstudios(c) ? 'Consultá el plan de estudios y cómo inscribirte.' : 'Consultá la modalidad y cómo inscribirte.';
  if ((esTeclab(c) || esCursoTeclab(c)) && c.proximamente) {
    return juntar([`${c.nombre_corto || nombre}: ${esCursoTeclab(c) ? 'nuevo curso' : 'nueva carrera'} de Teclab, a distancia.`, cierre]);
  }
  if (esCursoTeclab(c)) {
    const { modalidad } = parseEnfoqueTeclab(c.enfoque);
    return juntar([`${c.nombre_corto || nombre}: curso de Teclab de ${c.duracion}, ${(modalidad || 'a distancia').toLowerCase()}.`, 'Certificado oficial. Consultá la modalidad y cómo inscribirte.']);
  }
  if (esTeclab(c)) {
    // Abre con la carrera y no con la marca: Google corta el final, y «Carrera
    // de Teclab.» era lo mismo en las 27 fichas. «Tecnicatura en X» y «Técnico
    // Superior en X» son las dos formas en que se la busca (Search Console,
    // noviembre de 2026). Lo que se cae primero si no entra es el cierre.
    const { titulo, modalidad, certificado } = parseEnfoqueTeclab(c.enfoque);
    const grado = (titulo || nombre).replace(/\s*\([^)]*\)/g, '').replace(/\.$/, '');
    const carrera = nombre.replace(/^Tecnicatura Superior en /, 'Tecnicatura en ').replace(/\s*\([^)]*\)/g, '');
    const partner = getFichaTeclab(c)?.partner?.nombre;
    const intermedio = certificado.replace(/\s*\([^)]*\)/g, '').replace(/\.$/, '');
    const forma = (modalidad || 'a distancia').toLowerCase();
    // Con los nombres largos la apertura completa no deja lugar para nada más:
    // se nombra la carrera una sola vez.
    const completa = `${carrera} ${forma}: recibite de ${grado} en ${c.duracion}.`;
    const apertura = completa.length <= 135 ? completa : `${carrera} ${forma}, en ${c.duracion}.`;
    // A diferencia de `juntar`, una parte que no entra se saltea y se prueba la
    // siguiente: el cierre suele entrar aunque el certificado intermedio no.
    let texto = apertura;
    for (const parte of [partner && `Cocreada con ${partner}.`, 'Título oficial de Teclab.',
      intermedio && `Certificado intermedio de ${intermedio}.`, cierre]) {
      if (parte && texto.length + 1 + parte.length <= 165) texto = `${texto} ${parte}`;
    }
    return texto;
  }
  return juntar([`${c.enfoque.trim().replace(/\.$/, '')}.`, 'A distancia con Universidad Siglo 21.', cierre, `Duración: ${c.duracion}.`]);
}

export function seoCarrera(c: Carrera) {
  const nombre = carreraFullName(c);
  const slug = carreraToSlug(c);
  const titulo = ESPECIFICOS[nombre]?.title ?? POR_SLUG[slug]?.title ?? tituloCarrera(c);
  const descripcion = ESPECIFICOS[nombre]?.description ?? POR_SLUG[slug]?.description ?? descripcionCarrera(c);
  const familia = getFamiliaTeclab(c);
  const imagen = ogTeclab.slugs.includes(slug) ? `/imagenes/og/teclab/${slug}.jpg`
    : familia ? `/imagenes/og/default-teclab-${familia}.jpg` : '/imagenes/og/default.jpg';
  const palabrasClave = esTeclab(c) || esCursoTeclab(c)
      ? [nombre, c.nombre, 'teclab', 'instituto tecnico superior teclab', 'universidad siglo 21', c.nivel, 'estudiar online']
      : [nombre, c.nombre, 'universidad siglo 21', 'villa lugano', c.nivel, 'estudiar a distancia', 'CABA'];
  return { titulo, descripcion, imagen, palabrasClave };
}
