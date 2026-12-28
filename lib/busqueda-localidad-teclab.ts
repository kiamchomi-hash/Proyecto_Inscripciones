import datos from './localidades-teclab.json' with { type: 'json' };
import type { ZonaTeclab } from './zonas-telefonicas-teclab.ts';

export type LocalidadTeclab = {
  nombre: string;
  provincia: string;
  residencia: string;
  zona: ZonaTeclab;
};

const ordenar = new Intl.Collator('es-AR');
const provincias = new Map(Object.entries(datos.provincias));
const codigos = new Map(Object.entries(datos.codigos));
export const PROVINCIAS_TECLAB = [...provincias].sort((a, b) => ordenar.compare(a[1], b[1]));
export const nombreProvinciaTeclab = (id: string) => provincias.get(id) ?? '';

function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
}

// El generador valida las zonas. El orden base se calcula una sola vez al abrir el buscador.
const localidades = (datos.localidades as [string, string, ZonaTeclab][]).map(([nombre, provincia, zona]) => {
  const residencia = `${nombre}, ${provincia === 'caba' ? 'CABA' : nombreProvinciaTeclab(provincia)}`;
  return { lugar: { nombre, provincia, residencia, zona }, nombre: normalizar(nombre), texto: normalizar(residencia) };
}).sort((a, b) => ordenar.compare(a.lugar.residencia, b.lugar.residencia));
const aliasCaba = new Set(['caba', 'capital federal', 'ciudad autonoma de buenos aires', 'ciudad de buenos aires']);

type BusquedaLocalidades =
  | { tipo: 'provincias' | 'barrios' }
  | { tipo: 'localidades'; localidades: LocalidadTeclab[]; hayMas: boolean };

export function buscarLocalidadesTeclab(consulta: string, provincia = ''): BusquedaLocalidades {
  const q = normalizar(consulta);
  if (!provincia && aliasCaba.has(q)) return { tipo: 'barrios' };
  if (q.length < 2) {
    if (!provincia) return { tipo: 'provincias' };
    return {
      tipo: 'localidades',
      localidades: localidades.filter(x => x.lugar.provincia === provincia).map(x => x.lugar),
      hayMas: false,
    };
  }
  const grupos: LocalidadTeclab[][] = [[], [], [], []];
  for (const x of localidades) {
    if ((provincia && x.lugar.provincia !== provincia) || !x.texto.includes(q)) continue;
    const prioridad = x.nombre === q ? 0 : x.nombre.startsWith(q) ? 1 : x.nombre.includes(q) ? 2 : 3;
    grupos[prioridad].push(x.lugar);
  }
  const resultados = grupos.flat();
  return { tipo: 'localidades', localidades: resultados.slice(0, 6), hayMas: resultados.length > 6 };
}

export function sugerirLocalidadTeclab(codigo: string) {
  const datos = codigos.get(codigo);
  if (!datos) return null;
  const [cabecera, ...ids] = datos;
  const nombre = normalizar(cabecera).replace(/^ciudad de /, '');
  const unica = ids.length === 1
    ? localidades.find(x => x.lugar.provincia === ids[0] && x.nombre === nombre)
    : undefined;
  return { provincias: ids, localidad: unica?.lugar ?? null };
}

const indicativos = new Map(Object.entries(datos.paises));
const paisesPorIndicativo = new Map<string, string[]>();
const nombresPais = new Intl.DisplayNames('es-AR', { type: 'region' });
const formatoRegional = (iso: string) => iso === 'AR' ? '+54 9' : `+${indicativos.get(iso)}`;
const banderaEmoji = (iso: string) => String.fromCodePoint(...[...iso].map(c => c.charCodeAt(0) + 0x1f1a5));

export const PAISES_TECLAB = [...indicativos].map(([iso, codigo]) => {
  const grupo = paisesPorIndicativo.get(codigo);
  if (grupo) grupo.push(iso);
  else paisesPorIndicativo.set(codigo, [iso]);
  return { iso, nombre: nombresPais.of(iso) ?? iso, bandera: banderaEmoji(iso), prefijo: formatoRegional(iso) };
}).sort((a, b) => ordenar.compare(a.nombre, b.nombre));
const paisesPorIso = new Map(PAISES_TECLAB.map(pais => [pais.iso, pais]));

export function paisTelefonoTeclab(pais: string) {
  // Un código puede pertenecer a varios países. Sin una elección, sólo mostramos el código.
  return paisesPorIso.get(pais) ?? { iso: pais, nombre: pais, bandera: '🌐', prefijo: pais };
}

const MARCA_INTERNACIONAL = /^(?:\+|00)/;

function partesTelefono(valor: string) {
  const texto = valor.trim();
  if (!/^\+?[\d\s().-]+$/.test(texto)) return null;
  const digitos = texto.replace(/\D/g, '');
  if (!MARCA_INTERNACIONAL.test(texto)) return { digitos, codigoPais: '' };
  const internacional = texto.startsWith('+') ? digitos : digitos.slice(2);
  const codigoPais = [1, 2, 3].map(largo => internacional.slice(0, largo))
    .find(codigo => paisesPorIndicativo.has(codigo));
  return codigoPais ? { digitos: internacional.slice(codigoPais.length), codigoPais } : null;
}

const codigoAreaDe = (numero: string) => [4, 3, 2].map(largo => numero.slice(0, largo))
  .find(codigo => codigos.has(codigo)) ?? '';

function nacionalArgentino(digitos: string) {
  let nacional = digitos.replace(/^0/, '');
  if (nacional.length === 11) nacional = nacional.replace(/^9/, '');
  if (nacional.length === 12) {
    const codigo = codigoAreaDe(nacional);
    if (codigo && nacional.slice(codigo.length, codigo.length + 2) === '15') {
      nacional = codigo + nacional.slice(codigo.length + 2);
    }
  }
  return /^[1-3]\d{9}$/.test(nacional) ? nacional : '';
}

const extranjeroCompleto = (codigo: string, numero: string) =>
  numero.length > 0 && /^[1-9]\d{7,14}$/.test(codigo + numero);

export function separarTelefonoInternacional(valor: string, paisActual: string) {
  const partes = partesTelefono(valor);
  if (!partes?.codigoPais) return null;
  const { codigoPais, digitos } = partes;
  if (codigoPais === '54') {
    const nacional = nacionalArgentino(digitos);
    return nacional ? { pais: 'AR', nacional } : null;
  }
  if (!extranjeroCompleto(codigoPais, digitos)) return null;
  const candidatos = paisesPorIndicativo.get(codigoPais) ?? [];
  const pais = candidatos.includes(paisActual) ? paisActual
    : candidatos.length === 1 ? candidatos[0] : `+${codigoPais}`;
  return { pais, nacional: digitos };
}

type TelefonoAnalizado = {
  internacional: string;
  argentino: boolean;
  codigoArea: string;
  areaDesconocida?: boolean;
};

export function analizarTelefonoTeclab(valor: string, pais: string): TelefonoAnalizado {
  const partes = partesTelefono(valor);
  const codigoPais = partes?.codigoPais || (pais.startsWith('+') ? pais.slice(1) : indicativos.get(pais)) || '';
  const argentino = partes === null && MARCA_INTERNACIONAL.test(valor.trim()) ? false : codigoPais === '54';
  const vacio = { internacional: '', argentino, codigoArea: '' };
  if (!partes) return vacio;
  const { digitos } = partes;
  if (!argentino) {
    return paisesPorIndicativo.has(codigoPais) && extranjeroCompleto(codigoPais, digitos)
      ? { ...vacio, internacional: `+${codigoPais}${digitos}` }
      : vacio;
  }
  const nacional = nacionalArgentino(!partes.codigoPais && digitos.length >= 12
    ? digitos.replace(/^54/, '')
    : digitos);
  if (!nacional) return vacio;
  const codigoArea = codigoAreaDe(nacional);
  if (!codigoArea) return { ...vacio, areaDesconocida: true };
  return { internacional: `+549${nacional}`, argentino, codigoArea };
}
