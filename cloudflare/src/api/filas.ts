import {
  CAMPOS, CASAS, EMAIL_VALIDO, TELEFONO_VALIDO,
  camposDe, columnaDe,
  type CampoId, type CasaId, type Modo,
} from '../../../components/formularios/casas.ts';

// Armado de filas de la API: mismas reglas que `app/api/formularios/route.ts`.
// Acá tampoco hay nombres de columna escritos a mano: todos salen de `CAMPOS`.

export type JsonRecord = Record<string, unknown>;

export const esRegistro = (valor: unknown): valor is JsonRecord =>
  valor !== null && typeof valor === 'object' && !Array.isArray(valor);

export const text = (valor: unknown, max: number) =>
  typeof valor === 'string' ? valor.trim().slice(0, max) : '';

export const nullableText = (valor: unknown, max: number) => text(valor, max) || null;

export const EMAIL = EMAIL_VALIDO;
export const PHONE = TELEFONO_VALIDO;
const SLOT = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/;
const DIAS_SEMANA = new Set([
  'lunes', 'martes', 'miércoles', 'miercoles', 'jueves', 'viernes', 'sábado', 'sabado', 'domingo',
]);

function tramoHorarioValido(valor: string): boolean {
  const partes = SLOT.exec(valor);
  if (!partes) return false;
  const horas = [Number(partes[1]), Number(partes[2]), Number(partes[3]), Number(partes[4])];
  const [h1, m1, h2, m2] = horas;
  if (h1 > 23 || h2 > 23 || m1 > 59 || m2 > 59) return false;
  return h2 * 60 + m2 > h1 * 60 + m1;
}

function diaValido(valor: string): boolean {
  if (DIAS_SEMANA.has(valor.toLowerCase())) return true;
  // El calendario de reservas manda el día del mes con dos dígitos ("05".."31").
  return /^(0?[1-9]|[12]\d|3[01])$/.test(valor);
}

function fechaNacimientoValida(valor: unknown, max: number): string | null {
  const fecha = nullableText(valor, max);
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const [anio, mes, dia] = fecha.split('-').map(Number);
  if (anio < 1900) return null;
  const fechaUtc = new Date(Date.UTC(anio, mes - 1, dia));
  if (fechaUtc.getUTCFullYear() !== anio || fechaUtc.getUTCMonth() !== mes - 1 || fechaUtc.getUTCDate() !== dia) {
    return null;
  }
  const hoy = new Date();
  if (fechaUtc.getTime() > Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate())) return null;
  return fecha;
}

function anioEgresoValido(valor: unknown, max: number): string | null {
  const anio = nullableText(valor, max);
  if (!anio || !/^\d{4}$/.test(anio)) return null;
  const numero = Number(anio);
  const actual = new Date().getFullYear();
  if (numero < 1950 || numero > actual + 5) return null;
  return anio;
}

/** Error de validación del cliente: el handler lo responde como 400. */
export class ErrorValidacion extends Error {}

// Tolerantes a propósito: un DNI corto o una opción rara se guardan en null y la
// consulta entra igual. Rechazar el envío entero sería perder el lead.
const unaOpcionDe = (valor: unknown, opciones: readonly string[]) => {
  const elegida = text(valor, 40);
  return opciones.includes(elegida) ? elegida : null;
};

const soloDni = (valor: unknown) => {
  const digitos = text(valor, 20).replace(/\D/g, '');
  return digitos.length >= 7 && digitos.length <= 9 ? digitos : null;
};

const MODOS: Modo[] = ['contacto', 'preinscripcion', 'usuario'];

export const esCasa = (valor: unknown): valor is CasaId =>
  typeof valor === 'string' && Object.hasOwn(CASAS, valor);

export const esModo = (valor: unknown): valor is Modo => MODOS.includes(valor as Modo);

/** Fila de `consultas` con las columnas declaradas en `casas.ts`. */
export type FilaConsulta = Record<string, string | number | boolean | null>;

/**
 * Con casa y modo conocidos, los campos que esa casa declara; sin ellos —un
 * cliente viejo que manda el sobre plano—, la unión de todo lo declarado.
 */
export function camposAceptados(casa: CasaId | null, modo: Modo | null): CampoId[] {
  if (casa && modo) return camposDe(casa, modo);
  const todos = (Object.keys(CASAS) as CasaId[])
    .flatMap(id => [...CASAS[id].contacto, ...CASAS[id].preinscripcion, ...(CASAS[id].usuario ?? [])]);
  return [...new Set(todos)];
}

function asignarCampo(fila: FilaConsulta, campo: CampoId, payload: JsonRecord) {
  const definicion = CAMPOS[campo];
  const columna = columnaDe(definicion);
  if (definicion.tipo === 'checkbox') {
    fila[columna] = payload[campo] === true;
  } else {
    const valor = definicion.opciones
      ? unaOpcionDe(payload[campo], definicion.opciones)
      : campo === 'dni' ? soloDni(payload[campo])
        : campo === 'fechaNacimiento' ? fechaNacimientoValida(payload[campo], definicion.max)
          : campo === 'anioEgreso' ? anioEgresoValido(payload[campo], definicion.max)
            : nullableText(payload[campo], definicion.max);
    // `provincia` y `provinciaTeclab` escriben la misma columna: con el sobre
    // plano se aceptan las dos y gana la primera con valor, que es la de
    // Teclab, validada contra su lista.
    if (fila[columna] == null) fila[columna] = valor;
  }
}

/** Los booleanos van siempre: omitir una columna NOT NULL rompe el INSERT entero. */
export function completarBooleanos(fila: FilaConsulta, aceptados: readonly CampoId[]) {
  for (const campo of Object.keys(CAMPOS) as CampoId[]) {
    const definicion = CAMPOS[campo];
    if (definicion.tipo === 'checkbox' && !aceptados.includes(campo)) {
      fila[columnaDe(definicion)] = false;
    }
  }
}

/** Los informes locales imprimen `carrera` y `tipo`: un control mueve la terminal. */
const sinControl = (valor: string | null) =>
  valor === null ? null : valor.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').trim() || null;

/** La consulta validada. Un contacto inválido lanza `ErrorValidacion` (400). */
export function filaConsulta(payload: JsonRecord): FilaConsulta {
  const email = text(payload.email, 254);
  const telefono = text(payload.telefono, 30);
  // Un discriminador mal formado no rebota el envío: se guarda en null.
  const casa = esCasa(payload.casa) ? payload.casa : null;
  // `usuario` sólo existe en la casa que lo declara (Teclab): con otra casa se
  // guarda sin modo, igual que un discriminador mal formado.
  const modo = esModo(payload.tipoFormulario)
    && (payload.tipoFormulario !== 'usuario' || (casa !== null && camposDe(casa, 'usuario').length > 0))
    ? payload.tipoFormulario : null;
  if ((!email && !telefono) || (email && !EMAIL.test(email)) || (telefono && !PHONE.test(telefono))) {
    throw new ErrorValidacion('Datos de contacto inválidos');
  }
  // La inscripción rápida de la ficha pide los dos datos desde el 05/12/2026.
  if (payload.origen === 'inscripcion-rapida' && (!email || !telefono)) {
    throw new ErrorValidacion('Datos de contacto inválidos');
  }
  // El contacto de Siglo 21 exige el celular desde el 10/12/2026: su asesora
  // necesita un número para llamar. El de Teclab sigue aceptando mail o
  // teléfono. Sin casa en el sobre no se puede deducir, y ahí manda el cliente.
  if (modo === 'contacto' && casa === 'siglo21' && !telefono) {
    throw new ErrorValidacion('Datos de contacto inválidos');
  }
  const fila: FilaConsulta = {
    carrera: sinControl(nullableText(payload.carrera, 160)),
    tipo: sinControl(nullableText(payload.tipo, 80)),
    casa,
    tipo_formulario: modo,
  };
  const aceptados = camposAceptados(casa, modo);
  for (const campo of aceptados) asignarCampo(fila, campo, payload);
  completarBooleanos(fila, aceptados);
  return fila;
}

/** La pregunta validada; inválida lanza `ErrorValidacion`. */
export function filaFaq(payload: JsonRecord) {
  const titulo = text(payload.titulo, 120);
  const contacto = text(payload.contacto, 200);
  const modo = payload.modo === 'privada' ? 'privada' : 'publica';
  if (titulo.length < 5 || !contacto) throw new ErrorValidacion('Pregunta inválida');
  return {
    titulo,
    descripcion: nullableText(payload.descripcion, 500),
    modo,
    contacto,
    nombre_contacto: modo === 'privada' ? nullableText(payload.nombre_contacto, 80) : null,
  };
}

/** Las filas de la solicitud de clase, validadas; inválidas lanzan `ErrorValidacion`. */
export function filasClase(payload: JsonRecord) {
  if (!Array.isArray(payload.rows) || payload.rows.length < 1 || payload.rows.length > 7) {
    throw new ErrorValidacion('Solicitud inválida');
  }
  return payload.rows.map(raw => {
    if (!esRegistro(raw)) throw new ErrorValidacion('Solicitud inválida');
    const materiaId = text(raw.materia_id, 36);
    const telefono = text(raw.telefono, 30);
    const dias = Array.isArray(raw.dias)
      ? raw.dias.map(dia => text(dia, 30)).filter(dia => diaValido(dia)).slice(0, 7)
      : [];
    const horarios = Array.isArray(raw.horarios)
      ? raw.horarios.map(hora => text(hora, 20)).filter(hora => tramoHorarioValido(hora)).slice(0, 14)
      : [];
    // Forma exacta de UUID: `[0-9a-f-]{36}` aceptaba 36 guiones y terminaba en
    // un error de base (500) en vez de una validación (400).
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID.test(materiaId) || !PHONE.test(telefono) || !dias.length || !horarios.length) {
      throw new ErrorValidacion('Solicitud inválida');
    }
    return {
      materia_id: materiaId,
      dias,
      horarios,
      nombre: nullableText(raw.nombre, 100),
      telefono,
      bloqueo_semanal: raw.bloqueo_semanal === true,
    };
  });
}

/** La consulta guardada vuelta payload completo (todas las columnas declaradas). */
export function payloadCompletoDesdeConsulta(consulta: JsonRecord): JsonRecord {
  const payload: JsonRecord = {};
  for (const campo of Object.keys(CAMPOS) as CampoId[]) {
    const valor = consulta[columnaDe(campo)];
    payload[campo] = CAMPOS[campo].tipo === 'checkbox' ? valor === 1 || valor === true : (valor ?? '');
  }
  return payload;
}

/** INSERT parametrizado de `consultas`, con las columnas tomadas de la fila. */
export function sentenciaInsertConsulta(db: D1Database, fila: FilaConsulta, devolverId = true) {
  const columnas = Object.keys(fila);
  if (columnas.length === 0) throw new ErrorValidacion('Fila vacía.');
  return db.prepare(`INSERT INTO consultas(${columnas.join(',')})
    VALUES (${columnas.map((_, i) => `?${i + 1}`).join(',')})${devolverId ? ' RETURNING id' : ''}`)
    .bind(...columnas.map(columna => fila[columna] ?? null));
}

/** La pregunta, con las columnas de la tabla; `estado` y `destacada` quedan en su default. */
export function sentenciaInsertFaq(db: D1Database, fila: Record<string, string | null>) {
  const columnas = Object.keys(fila);
  if (columnas.length === 0) throw new ErrorValidacion('Fila vacía.');
  return db.prepare(`INSERT INTO faq_preguntas(${columnas.join(',')})
    VALUES (${columnas.map((_, i) => `?${i + 1}`).join(',')}) RETURNING id`)
    .bind(...columnas.map(columna => fila[columna]));
}

/**
 * Una sola sentencia para todas las filas de una solicitud de clases: o entran
 * las N o no entra ninguna, y el outbox se ancla en los ids ya generados.
 * En Postgres `dias` y `horarios` son `text[]`; acá van como JSON, con la misma
 * forma y validados por el CHECK de la tabla.
 */
export function sentenciaInsertClases(
  db: D1Database,
  filas: readonly Record<string, string | boolean | string[] | null>[],
  ids: readonly string[],
) {
  if (filas.length === 0) throw new ErrorValidacion('Solicitud vacía.');
  if (filas.length !== ids.length) throw new ErrorValidacion('Ids desalineados.');
  const columnas = ['id', ...Object.keys(filas[0]!)];
  const grupos: string[] = [];
  const valores: unknown[] = [];
  for (const [indice, fila] of filas.entries()) {
    grupos.push(`(${columnas.map(() => '?').join(',')})`);
    valores.push(ids[indice], ...Object.keys(filas[0]!).map(columna => {
      const valor = fila[columna];
      if (Array.isArray(valor)) return JSON.stringify(valor);
      if (typeof valor === 'boolean') return valor ? 1 : 0;
      return valor ?? null;
    }));
  }
  return db.prepare(`INSERT INTO solicitudes_clase(${columnas.join(',')}) VALUES ${grupos.join(',')}`)
    .bind(...valores);
}

/** Día argentino de un instante UTC: la vigencia de precios es una fecha civil. */
export function diaArgentino(ahora: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(ahora));
}
