// Los textos de los avisos de Telegram, sin nada de Deno ni de red adentro para
// que `tests/avisos.test.mjs` los pueda correr con Node.
//
// El aviso de consulta NO lleva una lista fija de campos: recorre lo que trajo
// la fila. Una lista acá sería una copia de las columnas envejeciendo en
// paralelo, y una columna nueva quedaría fuera del aviso sin que nadie se entere.

type Fila = Record<string, unknown>;

/**
 * Telegram recibe estos avisos con `parse_mode: 'Markdown'` (legacy). Un valor
 * del lead con `*`, `_`, `` ` `` o `[` rompe el parseo o fabrica un enlace; los
 * saltos de línea permiten forjar renglones. Se escapan sólo los valores: las
 * etiquetas del aviso siguen en Markdown. Un control se colapsa a un espacio
 * para que tampoco pueda mover la terminal de quien lee el aviso.
 */
export function limpiarValorTelegram(valor: string): string {
  return valor
    .replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ')
    .trim()
    .replace(/[\\_*`\[]/g, '\\$&');
}

/** Copia la fila con los textos ya escapados antes de armar el aviso. */
export function prepararFilaTelegram(fila: Fila): Fila {
  const salida: Fila = {};
  for (const [clave, valor] of Object.entries(fila)) {
    salida[clave] = typeof valor === 'string'
      ? limpiarValorTelegram(valor)
      : Array.isArray(valor)
        ? valor.map(item => typeof item === 'string' ? limpiarValorTelegram(item) : item)
        : valor;
  }
  return salida;
}

const CASAS: Record<string, string> = {
  siglo21: 'Siglo 21',
  teclab: 'Teclab',
  identidad: 'Identidad Argentina',
};

/** Lo que ya sale en la cabecera del aviso, más lo interno de la tabla. */
const EN_CABECERA = new Set([
  'id', 'created_at', 'casa', 'tipo_formulario',
  'nombre', 'apellido', 'carrera', 'tipo', 'email', 'telefono', 'localidad',
  'equivalencias', 'modalidad',
]);

/** Rótulos de los datos del legajo. Una columna sin rótulo igual se muestra. */
const ETIQUETAS: Record<string, string> = {
  tipo_documento: '🪪 *Tipo de doc.:*',
  dni: '🪪 *Documento:*',
  sexo: '⚧ *Sexo:*',
  fecha_nacimiento: '🎂 *Nacimiento:*',
  localidad_nacimiento: '🌎 *Lugar de nacimiento:*',
  nacionalidad: '🏳 *Nacionalidad:*',
  pais_residencia: '🌍 *País de residencia:*',
  estado_civil: '💍 *Estado civil:*',
  tipo_domicilio: '🏠 *Tipo de domicilio:*',
  direccion: '🏠 *Calle:*',
  direccion_numero: '🔢 *Número:*',
  direccion_piso: '🔢 *Piso:*',
  direccion_departamento: '🚪 *Depto:*',
  torre: '🏢 *Torre:*',
  barrio: '📍 *Barrio:*',
  codigo_postal: '📮 *Código postal:*',
  provincia: '🗺 *Provincia:*',
  localidad: '📍 *Localidad:*',
  nivel_estudios: '🎓 *Nivel de estudios secundarios:*',
  colegio: '🏫 *Colegio secundario:*',
  colegio_localidad: '🏫 *Localidad del colegio secundario:*',
  anio_egreso: '📅 *Año de egreso del secundario:*',
};

const ORDEN_LEGAJO_PREINSCRIPCION = [
  'fecha_nacimiento', 'localidad_nacimiento', 'nacionalidad', 'pais_residencia',
  'tipo_documento', 'dni', 'sexo', 'estado_civil', 'tipo_domicilio',
  'direccion', 'direccion_numero', 'direccion_piso', 'direccion_departamento',
  'torre', 'barrio', 'codigo_postal', 'provincia', 'localidad',
  'nivel_estudios', 'colegio_localidad', 'colegio', 'anio_egreso',
];
const ORDEN_LEGAJO_PREINSCRIPCION_INDICE = new Map(
  ORDEN_LEGAJO_PREINSCRIPCION.map((columna, indice) => [columna, indice]),
);
const CAMPOS_DOMICILIO = new Set([
  'tipo_domicilio', 'direccion', 'direccion_numero', 'direccion_piso',
  'direccion_departamento', 'torre', 'barrio', 'codigo_postal', 'provincia', 'localidad',
]);
const CAMPOS_ESTUDIOS = new Set(['nivel_estudios', 'colegio_localidad', 'colegio', 'anio_egreso']);

function fechaNacimientoLegible(valor: unknown): unknown {
  if (typeof valor !== 'string') return valor;
  const fecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  return fecha ? `${fecha[3]}/${fecha[2]}/${fecha[1]}` : valor;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/**
 * La cabecera dice de una qué llegó y de qué casa. Las filas anteriores al
 * 23/08/2026 no tienen `casa` ni `tipo_formulario`: ahí se mantiene el título
 * viejo en vez de inventar un origen que no sabemos.
 */
function cabecera(fila: Fila): string {
  const casa = typeof fila.casa === 'string' ? CASAS[fila.casa] : null;
  if (fila.tipo_formulario === 'preinscripcion') {
    return `📝 *PREINSCRIPCIÓN${casa ? ` — ${casa}` : ''}*`;
  }
  // «Generar usuario» de Teclab: el legajo completo, desde el 27/11/2026.
  if (fila.tipo_formulario === 'usuario') {
    return `🪪 *GENERAR USUARIO${casa ? ` — ${casa}` : ''}*`;
  }
  // Ni «Ver precio» ni la autoinscripción son una pregunta: el título dice qué
  // hizo la persona. `autoinscripcion` ya no se produce desde la baja del
  // 27/10/2026, pero las filas viejas de `consultas` lo conservan y se rotulan.
  if (fila.tipo_formulario === 'autoinscripcion') {
    return `✅ *AUTOINSCRIPCIÓN${casa ? ` — ${casa}` : ''}*`;
  }
  if (fila.tipo_formulario === 'precio') {
    return `👀 *Vio el precio${casa ? ` — ${casa}` : ''}*`;
  }
  if (casa) return `💬 *Consulta — ${casa}*`;
  return '📚 *Nueva consulta de carrera*';
}

/** El «Ver precio» anterior del mismo mail, si lo hubo. El Worker todavía no lo
 * busca: `transportes.ts` arma el aviso sin esta marca. */
export interface PrecioVistoAviso {
  carrera: string | null;
  created_at: string;
}

export function buildConsultaMessage(cruda: Fila, { precioVisto = null, inscripcionRapida = false }: { precioVisto?: PrecioVistoAviso | null; inscripcionRapida?: boolean } = {}): string {
  const fila = prepararFilaTelegram(cruda);
  const fecha = fila.created_at ? formatDate(fila.created_at as string) : '—';
  const nombre = `${fila.nombre || '—'} ${fila.apellido || ''}`.trim();

  // Sólo lo que el lead completó: un contacto suelto llega con casi todo vacío
  // y llenar el aviso de guiones lo vuelve ilegible.
  // La preinscripción y el legajo para el usuario se arman igual, por bloques.
  const esPreinscripcion = fila.tipo_formulario === 'preinscripcion' || fila.tipo_formulario === 'usuario';
  const datosLegajo = Object.entries(fila)
    .filter(([columna, valor]) =>
      (!EN_CABECERA.has(columna) || (esPreinscripcion && columna === 'localidad'))
      && valor !== null && valor !== undefined && valor !== '')
    .sort(([a], [b]) => esPreinscripcion
      ? (ORDEN_LEGAJO_PREINSCRIPCION_INDICE.get(a) ?? Number.MAX_SAFE_INTEGER)
        - (ORDEN_LEGAJO_PREINSCRIPCION_INDICE.get(b) ?? Number.MAX_SAFE_INTEGER)
      : 0)
    .map(([columna, valor]) => ({
      columna,
      linea: `${ETIQUETAS[columna] || `• *${columna}:*`} ${columna === 'fecha_nacimiento' ? fechaNacimientoLegible(valor) : valor}`,
    }));
  const legajo = datosLegajo.map(({ linea }) => linea);

  // Quien escribe después de ver cuánto sale ya pasó ese filtro: la marca va
  // arriba de todo para atenderlo primero. Sin precio visto, el aviso es el de
  // siempre, renglón por renglón.
  const marca = precioVisto
    ? [
      `🔥 *YA VIO EL PRECIO*`,
      cabecera(fila),
      `👀 *Vio el precio:* ${limpiarValorTelegram(precioVisto.carrera ?? '') || 'carrera no especificada'} el ${formatDate(precioVisto.created_at)}`,
    ]
    : [inscripcionRapida
      ? `📝 *Inscripción rápida — ${typeof fila.casa === 'string' && CASAS[fila.casa] ? CASAS[fila.casa] : 'Teclab'}*`
      : cabecera(fila)];

  return [
    ...marca,
    ``,
    ...(esPreinscripcion ? [
      `📝 *Datos del postulante*`,
      `👤 *Nombre:* ${fila.nombre || '—'}`,
      `👤 *Apellido:* ${fila.apellido || '—'}`,
      ...datosLegajo.filter(({ columna }) => !CAMPOS_DOMICILIO.has(columna) && !CAMPOS_ESTUDIOS.has(columna))
        .map(({ linea }) => linea),
      `📧 *Email:* ${fila.email || '—'}`,
      `📱 *Teléfono:* ${fila.telefono || '—'}`,
      `🎓 *Carrera:* ${fila.carrera || 'No especificada'}`,
      ...datosLegajo.filter(({ columna }) => CAMPOS_DOMICILIO.has(columna)).length
        ? [``, `🏠 *Domicilio*`, ...datosLegajo.filter(({ columna }) => CAMPOS_DOMICILIO.has(columna))
          .map(({ linea }) => linea)]
        : [],
      ...datosLegajo.filter(({ columna }) => CAMPOS_ESTUDIOS.has(columna)).length
        ? [``, `🎓 *Estudios secundarios*`, ...datosLegajo.filter(({ columna }) => CAMPOS_ESTUDIOS.has(columna))
          .map(({ linea }) => linea)]
        : [],
    ] : [
      `👤 *Nombre:* ${nombre}`,
      `🎓 *Carrera:* ${fila.carrera || 'No especificada'}`,
      ...(!inscripcionRapida ? [`📋 *Tipo:* ${fila.tipo || '—'}`] : []),
      `📧 *Email:* ${fila.email || '—'}`,
      `📱 *Teléfono:* ${fila.telefono || '—'}`,
      ...(!inscripcionRapida ? [
        `📍 *Localidad:* ${fila.localidad || '—'}`,
        `🔄 *Equivalencias:* ${fila.equivalencias ? 'Sí' : 'No'}`,
      ] : []),
      ...(legajo.length ? [``, `📝 *Datos del legajo*`, ...legajo] : []),
    ]),
    ``,
    `🕐 *Fecha:* ${fecha}`,
  ].join('\n');
}

/**
 * `dias` y `horarios` son columnas JSON: D1 las entrega como texto, no como
 * array. Se parsea el valor crudo (antes de escapar) porque el escapado de
 * `prepararFilaTelegram` rompe el JSON, y después se limpia cada elemento.
 */
function listaDeTelegram(valor: unknown): string {
  let lista: unknown = valor;
  if (typeof valor === 'string') {
    try { lista = JSON.parse(valor); } catch { lista = null; }
  }
  if (!Array.isArray(lista) || lista.length === 0) return '—';
  return lista
    .map(item => (typeof item === 'string' ? limpiarValorTelegram(item) : String(item)))
    .join(', ');
}

export function buildSolicitudClaseMessage(cruda: Fila): string {
  const fila = prepararFilaTelegram(cruda);
  const fecha = fila.created_at ? formatDate(fila.created_at as string) : '—';
  const dias = listaDeTelegram(cruda.dias);
  const horarios = listaDeTelegram(cruda.horarios);
  return [
    `📖 *Nueva solicitud de clase de apoyo*`,
    ``,
    `👤 *Nombre:* ${fila.nombre || '—'}`,
    `📱 *Teléfono:* ${fila.telefono || '—'}`,
    `📅 *Días:* ${dias}`,
    `⏰ *Horarios:* ${horarios}`,
    `🔁 *Reserva semanal:* ${fila.bloqueo_semanal ? '✅ Sí — Reserva semanal fija' : '❌ No'}`,
    `🕐 *Fecha:* ${fecha}`,
  ].join('\n');
}

export function buildFaqMessage(cruda: Fila): string {
  const fila = prepararFilaTelegram(cruda);
  const fecha = fila.created_at ? formatDate(fila.created_at as string) : '—';

  return [
    `❓ *Nueva pregunta en FAQ*`,
    ``,
    `📝 *Título:* ${fila.titulo || '—'}`,
    `💬 *Descripción:* ${fila.descripcion || '—'}`,
    `🔒 *Modo:* ${fila.modo || '—'}`,
    `📧 *Contacto:* ${fila.contacto || '—'}`,
    fila.nombre_contacto ? `👤 *Nombre:* ${fila.nombre_contacto}` : null,
    `🕐 *Fecha:* ${fecha}`,
  ].filter(Boolean).join('\n');
}
