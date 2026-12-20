/**
 * Test vocacional y calendario del día, para el resumen diario de Telegram.
 *
 * Es lo mismo que las secciones «Test vocacional» y «Calendario académico
 * hacia la oferta» de `npm run leads`, en corto para leer en el celular:
 * iniciados y completados, clics del test a otras páginas, salidas del
 * calendario hacia la oferta y clics a WhatsApp desde esas páginas. Sin
 * actividad no hay mensaje.
 */

export interface FilaEmbudoVocacionalDia {
  test: string;
  evento: string;
  veces: number;
}

export interface FilaCtaVocacionalDia {
  test: string;
  destino: string;
  etapa: string;
  veces: number;
}

export interface FilaSalidaCalendarioDia {
  destino: string;
  salidas: number;
}

export interface FilaWhatsappDia {
  origen: string;
  movil: number;
  clicks: number;
}

export interface DatosVocacionalCalendarioDia {
  embudo: FilaEmbudoVocacionalDia[];
  ctas: FilaCtaVocacionalDia[];
  salidas: FilaSalidaCalendarioDia[];
  whatsapp: FilaWhatsappDia[];
}

const ORIGENES_WHATSAPP = {
  general: ['/test-vocacional', '/test-vocacional/'],
  teclab: ['/teclab/test-vocacional', '/teclab/test-vocacional/'],
  calendario: ['/calendario-academico', '/calendario-academico/'],
} as const;

export async function leerVocacionalCalendarioDia(
  db: D1Database, fecha: string,
): Promise<DatosVocacionalCalendarioDia> {
  const origenes = [
    ...ORIGENES_WHATSAPP.general,
    ...ORIGENES_WHATSAPP.teclab,
    ...ORIGENES_WHATSAPP.calendario,
  ];
  const marcadores = origenes.map((_, i) => `?${i + 2}`).join(', ');
  const [embudo, ctas, salidas, whatsapp] = await Promise.all([
    db.prepare('SELECT test, evento, veces FROM vocacional_embudo WHERE fecha = ?1')
      .bind(fecha).all<FilaEmbudoVocacionalDia>(),
    db.prepare('SELECT test, destino, etapa, veces FROM vocacional_ctas WHERE fecha = ?1')
      .bind(fecha).all<FilaCtaVocacionalDia>(),
    db.prepare('SELECT destino, salidas FROM calendario_salidas WHERE fecha = ?1')
      .bind(fecha).all<FilaSalidaCalendarioDia>(),
    db.prepare(`SELECT origen, movil, clicks FROM whatsapp_clicks
      WHERE fecha = ?1 AND origen IN (${marcadores})`)
      .bind(fecha, ...origenes).all<FilaWhatsappDia>(),
  ]);
  return {
    embudo: embudo.results,
    ctas: ctas.results,
    salidas: salidas.results,
    whatsapp: whatsapp.results,
  };
}

const largo = (fecha: string): string => {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
};

const suma = (valores: number[]) => valores.reduce((total, valor) => total + valor, 0);

const TESTS = [
  { clave: 'general', titulo: 'Test vocacional Siglo 21', origenes: ORIGENES_WHATSAPP.general },
  { clave: 'teclab', titulo: 'Test vocacional Teclab', origenes: ORIGENES_WHATSAPP.teclab },
] as const;

const ROTULO_CTA: Record<string, string> = {
  carrera: 'ficha',
  inscripcion: 'preinscripción',
  oferta: 'oferta',
  inicio: 'inicio',
};

const ORDEN_CTA = ['carrera', 'inscripcion', 'oferta', 'inicio'] as const;

const ROTULO_CALENDARIO: Record<string, string> = {
  oferta: 'oferta',
  teclab: 'Teclab',
  carrera: 'ficha',
  preinscripcion: 'preinscripción',
  contacto: 'contacto',
};

const ORDEN_CALENDARIO = ['oferta', 'teclab', 'carrera', 'preinscripcion', 'contacto'] as const;

const lineaWhatsapp = (filas: FilaWhatsappDia[]): string | null => {
  const total = suma(filas.map(f => f.clicks));
  if (total === 0) return null;
  const movil = suma(filas.filter(f => f.movil === 1).map(f => f.clicks));
  return `WhatsApp: ${total}${movil > 0 ? ` (${movil} desde el celular)` : ''}`;
};

/** `null` si ese día no hubo actividad medida en ninguna de las dos páginas. */
export function construirDigestVocacionalCalendario(
  fecha: string, datos: DatosVocacionalCalendarioDia,
): string | null {
  const bloques: string[] = [];

  for (const test of TESTS) {
    const embudo = datos.embudo.filter(f => f.test === test.clave);
    const ctas = datos.ctas.filter(f => f.test === test.clave);
    const whatsapp = datos.whatsapp.filter(f => (test.origenes as readonly string[]).includes(f.origen));
    const iniciaron = suma(embudo.filter(f => f.evento === 'vocacional-iniciado').map(f => f.veces));
    const completaron = suma(embudo.filter(f => f.evento === 'vocacional-completado').map(f => f.veces));

    const porDestino = new Map<string, number>();
    for (const f of ctas) {
      if (f.destino === 'whatsapp') continue;
      porDestino.set(f.destino, (porDestino.get(f.destino) ?? 0) + f.veces);
    }
    const otras = ORDEN_CTA
      .map(destino => [destino, porDestino.get(destino) ?? 0] as const)
      .filter(([, n]) => n > 0);
    const whatsappLinea = lineaWhatsapp(whatsapp);
    if (!iniciaron && !completaron && otras.length === 0 && !whatsappLinea) continue;

    const lineas = [`*${test.titulo}*`];
    if (iniciaron || completaron) lineas.push(`Iniciaron: ${iniciaron} · Completaron: ${completaron}`);
    if (otras.length > 0) {
      lineas.push(`A otras páginas: ${otras.map(([destino, n]) => `${ROTULO_CTA[destino]} ${n}`).join(', ')}`);
    }
    if (whatsappLinea) lineas.push(whatsappLinea);
    bloques.push(lineas.join('\n'));
  }

  const salidas = new Map<string, number>();
  for (const f of datos.salidas) salidas.set(f.destino, (salidas.get(f.destino) ?? 0) + f.salidas);
  const salidasLista = ORDEN_CALENDARIO
    .map(destino => [destino, salidas.get(destino) ?? 0] as const)
    .filter(([, n]) => n > 0);
  const whatsappCalendario = lineaWhatsapp(
    datos.whatsapp.filter(f => (ORIGENES_WHATSAPP.calendario as readonly string[]).includes(f.origen)),
  );
  if (salidasLista.length > 0 || whatsappCalendario) {
    const lineas = ['*Calendario académico*'];
    if (salidasLista.length > 0) {
      lineas.push(`Salidas: ${salidasLista.map(([destino, n]) => `${ROTULO_CALENDARIO[destino]} ${n}`).join(', ')}`);
    }
    if (whatsappCalendario) lineas.push(whatsappCalendario);
    bloques.push(lineas.join('\n'));
  }

  if (bloques.length === 0) return null;
  return `📅 *Test vocacional y calendario del ${largo(fecha)}*\n\n${bloques.join('\n\n')}`;
}
