/**
 * Preguntas y puntaje del test vocacional de Teclab (/teclab/test-vocacional).
 *
 * A diferencia del test general, acá no se puntúan las áreas de Siglo 21 sino
 * cada carrera de Teclab: cada opción le suma puntos directo a los perfiles que
 * le corresponden. Las carreras salen de D1; este módulo sólo sabe cómo
 * reconocerlas por el nombre (igual que `getFichaTeclab`), así que una carrera
 * nueva sin perfil no rompe nada: queda fuera del resultado hasta que se le
 * agregue uno.
 *
 * Módulo puro, sin React ni imports de runtime, para que el test lo cargue
 * directo con Node.
 */

export type PerfilId =
  | 'programacion' | 'data-science' | 'quality-assurance' | 'redes' | 'seguridad-informatica'
  | 'cloud' | 'marketing-digital' | 'inbound-marketing'
  | 'experiencia-cliente' | 'contable' | 'seguros' | 'agraria' | 'mineria'
  | 'ambiental' | 'higiene-seguridad' | 'relaciones-laborales' | 'hotelera' | 'eventos' | 'periodismo'
  | 'administracion' | 'finanzas-digitales' | 'logistica' | 'producto-digital'
  | 'videojuegos' | 'comercio-electronico' | 'gestion-inteligencia-artificial' | 'diseno-inteligencia-artificial';

type Puntos = Partial<Record<PerfilId, number>>;
export type Opcion = { texto: string; puntos: Puntos };
export type Pregunta = { eje: string; pregunta: string; opciones: Opcion[] };
type CarreraConNombre = { id: number; nombre: string; nombre_corto?: string | null; orden: number };

/**
 * Cómo se reconoce cada carrera: una palabra distintiva de `nombre` o de
 * `nombre_corto`, sin tildes. Gana el primero que coincide, así que lo más
 * específico va antes (Seguridad Informática antes que Higiene y Seguridad).
 */
export const PERFILES: { id: PerfilId; match: string[] }[] = [
  { id: 'gestion-inteligencia-artificial', match: ['gestion de inteligencia artificial y transformacion digital'] },
  { id: 'diseno-inteligencia-artificial', match: ['diseno y desarrollo de inteligencia artificial'] },
  { id: 'videojuegos', match: ['desarrollo de videojuegos'] },
  { id: 'programacion', match: ['programacion'] },
  { id: 'data-science', match: ['data science'] },
  { id: 'quality-assurance', match: ['quality assurance'] },
  { id: 'redes', match: ['redes informaticas'] },
  { id: 'seguridad-informatica', match: ['seguridad informatica'] },
  { id: 'cloud', match: ['cloud'] },
  { id: 'marketing-digital', match: ['marketing digital'] },
  { id: 'inbound-marketing', match: ['inbound'] },
  { id: 'experiencia-cliente', match: ['experiencia del cliente', 'customer experience'] },
  { id: 'contable', match: ['contable'] },
  { id: 'seguros', match: ['seguros'] },
  { id: 'agraria', match: ['agraria'] },
  { id: 'mineria', match: ['mineros'] },
  { id: 'ambiental', match: ['gestion ambiental'] },
  { id: 'higiene-seguridad', match: ['higiene'] },
  { id: 'relaciones-laborales', match: ['relaciones laborales'] },
  { id: 'hotelera', match: ['hotelera'] },
  { id: 'eventos', match: ['eventos'] },
  { id: 'periodismo', match: ['periodismo'] },
  { id: 'administracion', match: ['administracion de empresas'] },
  { id: 'finanzas-digitales', match: ['negocios digitales financieros'] },
  { id: 'logistica', match: ['logistica'] },
  { id: 'producto-digital', match: ['diseno de producto digital'] },
  { id: 'comercio-electronico', match: ['comercio electronico'] },
];

// Los pesos se ajustaron simulando todas las combinaciones de respuestas.
// El 20/12/2026 se sacaron los siete perfiles de carreras que ya no están en
// la oferta (Energías Renovables, Alimentos, Comercio Exterior, Riesgos,
// Experiencia de Usuario, Agile Coaching y Recursos Humanos), se separó
// Diseño y Desarrollo de Inteligencia Artificial de Gestión de IA y se
// reequilibraron los pesos sobre las 279.936 combinaciones actuales: las 27
// carreras pueden salir primeras solas, el reparto de primeras quedó entre
// 2,8% y 4,7% y 16% de las combinaciones termina en empate en el primer
// puesto (la UI ya no marca «Mayor afinidad» cuando hay empate). Si se toca un
// peso o una opción, la simulación de tests/test-vocacional-teclab.test.mjs
// dice si se desparejó.
export const PREGUNTAS: Pregunta[] = [
  {
    eje: 'Mundo',
    pregunta: '¿Qué mundo te atrae más?',
    opciones: [
      { texto: 'Programas, apps y datos', puntos: { programacion: 5, videojuegos: 5, 'quality-assurance': 4, 'data-science': 4, 'producto-digital': 5, 'gestion-inteligencia-artificial': 3, 'diseno-inteligencia-artificial': 6 } },
      { texto: 'Redes, servidores y ciberseguridad', puntos: { redes: 4, cloud: 5, 'seguridad-informatica': 6 } },
      { texto: 'Marcas, ventas y clientes', puntos: { 'marketing-digital': 7, 'inbound-marketing': 8, 'experiencia-cliente': 4, 'comercio-electronico': 5 } },
      { texto: 'Empresas, números y equipos', puntos: { contable: 7, 'relaciones-laborales': 5, seguros: 4, administracion: 6, 'finanzas-digitales': 4, 'gestion-inteligencia-artificial': 5, 'comercio-electronico': 2 } },
      { texto: 'Campo, industria y energía', puntos: { agraria: 5, mineria: 6, 'higiene-seguridad': 6, logistica: 4 } },
      { texto: 'Turismo, medios y ambiente', puntos: { hotelera: 5, eventos: 3, periodismo: 2, ambiental: 4 } },
    ],
  },
  {
    eje: 'Tarea',
    pregunta: '¿Qué te gustaría hacer en un día de trabajo?',
    opciones: [
      { texto: 'Escribir código y crear aplicaciones', puntos: { programacion: 7, videojuegos: 5, 'diseno-inteligencia-artificial': 5 } },
      { texto: 'Probar sistemas y encontrar errores', puntos: { 'quality-assurance': 7 } },
      { texto: 'Analizar datos para tomar decisiones', puntos: { 'data-science': 8, contable: 5, administracion: 6, 'finanzas-digitales': 4, 'producto-digital': 6, 'comercio-electronico': 3, 'gestion-inteligencia-artificial': 5, 'diseno-inteligencia-artificial': 2 } },
      { texto: 'Configurar redes, servidores y la nube', puntos: { redes: 6, cloud: 5 } },
      { texto: 'Crear contenido y campañas', puntos: { 'marketing-digital': 7, 'inbound-marketing': 7, 'comercio-electronico': 5 } },
      { texto: 'Atender y asesorar personas', puntos: { 'experiencia-cliente': 4, seguros: 4, hotelera: 2, 'relaciones-laborales': 3, 'comercio-electronico': 1 } },
    ],
  },
  {
    eje: 'Lugar',
    pregunta: '¿Dónde te imaginás trabajando?',
    opciones: [
      { texto: 'Desde casa, frente a la compu', puntos: { programacion: 2, 'data-science': 4, 'quality-assurance': 4, cloud: 3, 'inbound-marketing': 5, 'marketing-digital': 2, 'producto-digital': 3, 'finanzas-digitales': 4, 'comercio-electronico': 2, 'diseno-inteligencia-artificial': 4 } },
      { texto: 'En una oficina, con un equipo', puntos: { contable: 4, 'relaciones-laborales': 5, seguros: 5, 'experiencia-cliente': 4, 'seguridad-informatica': 3, redes: 3, administracion: 4, 'gestion-inteligencia-artificial': 3, 'finanzas-digitales': 2, 'comercio-electronico': 2 } },
      { texto: 'Al aire libre, en el campo', puntos: { agraria: 5, ambiental: 2, mineria: 2, logistica: 1 } },
      { texto: 'En una planta, un depósito o una obra', puntos: { 'higiene-seguridad': 7, mineria: 3, logistica: 5, agraria: 1 } },
      { texto: 'En hoteles, salones y eventos', puntos: { hotelera: 7, eventos: 8 } },
      { texto: 'En la calle o en un medio', puntos: { periodismo: 9, eventos: 1 } },
    ],
  },
  {
    eje: 'Logro',
    pregunta: '¿Qué te daría más orgullo lograr?',
    opciones: [
      { texto: 'Que un sistema no se caiga ni lo hackeen', puntos: { 'seguridad-informatica': 5, redes: 5, cloud: 6 } },
      { texto: 'Que una marca venda más', puntos: { 'marketing-digital': 8, 'experiencia-cliente': 4, 'comercio-electronico': 5 } },
      { texto: 'Que la gente trabaje segura y cuidada', puntos: { 'higiene-seguridad': 7, seguros: 5 } },
      { texto: 'Producir más cuidando el planeta', puntos: { ambiental: 8, agraria: 5, mineria: 1, logistica: 1 } },
      { texto: 'Que una experiencia salga perfecta', puntos: { eventos: 7, hotelera: 3, 'experiencia-cliente': 5, 'producto-digital': 5, 'quality-assurance': 2 } },
      { texto: 'Descubrir patrones en los datos', puntos: { 'data-science': 7, 'diseno-inteligencia-artificial': 5 } },
    ],
  },
  {
    eje: 'Material',
    pregunta: '¿Con qué preferís trabajar?',
    opciones: [
      { texto: 'Código, apps y pantallas', puntos: { programacion: 8, videojuegos: 6, 'quality-assurance': 7, 'producto-digital': 4, 'diseno-inteligencia-artificial': 6 } },
      { texto: 'Servidores, redes y la nube', puntos: { cloud: 6, redes: 5 } },
      { texto: 'Números y documentos', puntos: { contable: 8, 'finanzas-digitales': 7, logistica: 6, 'comercio-electronico': 4, seguros: 3, administracion: 2, 'data-science': 3 } },
      { texto: 'Recursos naturales y alimentos', puntos: { mineria: 7, agraria: 5, ambiental: 3, logistica: 2 } },
      { texto: 'Personas y equipos', puntos: { 'relaciones-laborales': 7, 'experiencia-cliente': 6, eventos: 3, administracion: 4, 'gestion-inteligencia-artificial': 4 } },
      { texto: 'Historias y noticias', puntos: { periodismo: 7, 'inbound-marketing': 4 } },
    ],
  },
  {
    eje: 'Tema',
    pregunta: '¿Qué tema te despierta más curiosidad?',
    opciones: [
      { texto: 'Turismo y viajes', puntos: { hotelera: 6, eventos: 2 } },
      { texto: 'Ciberseguridad', puntos: { 'seguridad-informatica': 5, redes: 6 } },
      { texto: 'Producción de alimentos y agro', puntos: { agraria: 4, logistica: 2, ambiental: 1 } },
      { texto: 'Minería y energía', puntos: { mineria: 8, ambiental: 2, 'higiene-seguridad': 2 } },
      { texto: 'Finanzas y seguros', puntos: { seguros: 8, contable: 3, 'finanzas-digitales': 7, 'comercio-electronico': 3 } },
      { texto: 'Cuidado del ambiente', puntos: { ambiental: 7, 'higiene-seguridad': 2 } },
      { texto: 'Desarrollo de videojuegos', puntos: { videojuegos: 8, programacion: 2 } },
    ],
  },
  {
    eje: 'Desafío',
    pregunta: '¿Qué desafío te gustaría resolver?',
    opciones: [
      { texto: 'Que un pedido llegue a tiempo', puntos: { logistica: 7, 'comercio-electronico': 4 } },
      { texto: 'Llevar un negocio a otros países', puntos: { administracion: 7, 'finanzas-digitales': 3, 'comercio-electronico': 4 } },
      { texto: 'Que una app sea fácil de usar', puntos: { 'producto-digital': 6, 'experiencia-cliente': 4, programacion: 2, 'diseno-inteligencia-artificial': 4 } },
      { texto: 'Que un equipo trabaje mejor', puntos: { 'gestion-inteligencia-artificial': 8, administracion: 4, 'relaciones-laborales': 3 } },
      { texto: 'Elegir a la persona justa para un puesto', puntos: { 'relaciones-laborales': 7, 'gestion-inteligencia-artificial': 2 } },
      { texto: 'Prevenir fraudes y riesgos', puntos: { 'seguridad-informatica': 7, 'finanzas-digitales': 6, contable: 3 } },
    ],
  },
];

const sinTildes = (texto: string) =>
  texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** El perfil de una carrera, o `null` si todavía no tiene uno. */
export function perfilDe(carrera: Pick<CarreraConNombre, 'nombre' | 'nombre_corto'>): PerfilId | null {
  const nombre = sinTildes(`${carrera.nombre} ${carrera.nombre_corto ?? ''}`);
  return PERFILES.find(perfil => perfil.match.some(match => nombre.includes(match)))?.id ?? null;
}

/** Puntos por perfil. Una respuesta fuera de rango no suma nada. */
export function puntuar(respuestas: number[]): Puntos {
  const total: Puntos = {};
  respuestas.forEach((indice, paso) => {
    const opcion = PREGUNTAS[paso]?.opciones[indice];
    if (!opcion) return;
    for (const [id, puntos] of Object.entries(opcion.puntos) as [PerfilId, number][]) {
      total[id] = (total[id] ?? 0) + puntos;
    }
  });
  return total;
}

/**
 * Las carreras con más afinidad. El empate se resuelve por `orden` del catálogo
 * y después por `id`, así el mismo juego de respuestas da siempre lo mismo.
 */
export function recomendar<T extends CarreraConNombre>(carreras: T[], respuestas: number[], cantidad = 3) {
  const puntos = puntuar(respuestas);
  return carreras
    .flatMap(carrera => {
      const perfil = perfilDe(carrera);
      return perfil ? [{ carrera, puntos: puntos[perfil] ?? 0 }] : [];
    })
    .sort((a, b) => b.puntos - a.puntos || a.carrera.orden - b.carrera.orden || a.carrera.id - b.carrera.id)
    .slice(0, cantidad);
}

/** El primer puesto comparte puntaje con el segundo: no hay «mayor afinidad». */
export function hayEmpateEnPrimero(resultado: { puntos: number }[]): boolean {
  return resultado.length > 1 && resultado[0].puntos === resultado[1].puntos;
}
