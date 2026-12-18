import { COLUMNAS_CARRERA_PUBLICA, carreraAPublica } from '../../../lib/datos/carrera-detalle.ts';
import { esCarreraVisible, carreraToSlug, type Carrera } from '../../../components/index/types.ts';
import type { Tables } from '../../../lib/tipos-datos.ts';

type Fila = Omit<Tables<'carreras'>, 'slides' | 'activa' | 'destacada' | 'nueva' | 'proximamente'> & {
  slides: string | null; activa: number; destacada: number; nueva: number; proximamente: number;
};

/** Lo que una ficha necesita de las demás carreras: enlaces, opciones y casa. */
export type CarreraLista = Pick<Carrera, 'id' | 'nombre' | 'nivel' | 'prefix' | 'duracion' | 'proximamente'>;

type FilaLista = Pick<Fila, 'id' | 'nombre' | 'nivel' | 'prefix' | 'duracion' | 'proximamente'>;

const SQL_PUBLICAS = `SELECT ${COLUMNAS_CARRERA_PUBLICA} FROM carreras
  WHERE activa=1 ORDER BY ifnull(orden, 2147483647), id`;
const SQL_LISTA = `SELECT id, nombre, nivel, prefix, duracion, proximamente FROM carreras
  WHERE activa=1 ORDER BY ifnull(orden, 2147483647), id`;

function aPublica(f: Fila): Carrera {
  return carreraAPublica({
    ...f, slides: f.slides === null ? null : JSON.parse(f.slides),
    activa: f.activa === 1, destacada: f.destacada === 1,
    nueva: f.nueva === 1, proximamente: f.proximamente === 1,
  });
}

function aLista(f: FilaLista): CarreraLista {
  return {
    id: f.id, nombre: f.nombre, nivel: f.nivel, prefix: f.prefix,
    duracion: f.duracion ?? '', proximamente: f.proximamente === 1,
  };
}

/** Proyección pública explícita compartida con Next: nunca SELECT * ni precios. */
export async function carrerasPublicas(db: D1Database): Promise<Carrera[]> {
  const filas = await db.prepare(SQL_PUBLICAS).all<Fila>();
  return filas.results.filter(esCarreraVisible).map(aPublica);
}

/**
 * Una ficha completa y el resto del catálogo en versión liviana, con una sola
 * lectura a D1. Sólo se parsean y validan los slides de la carrera pedida:
 * hacerlo con todas costaba ~5 ms de CPU por pedido (39 carreras, medido el
 * 15/12/2026) contra 0,08 ms de una. No se parte en dos consultas porque el
 * viaje extra a D1 cuesta más que lo que se ahorra.
 *
 * Una carrera con slides inválidos rompe sólo su propia ficha, no todas.
 */
export async function fichaPublica(
  db: D1Database, slug: string,
): Promise<{ carrera: Carrera; carreras: CarreraLista[] } | null> {
  const filas = (await db.prepare(SQL_PUBLICAS).all<Fila>()).results.filter(esCarreraVisible);
  const carreras = filas.map(aLista);
  const elegida = carreraPorSlug(carreras, slug);
  if (!elegida) return null;
  // Misma posición en las dos listas: no depende de que el id sea único.
  return { carrera: aPublica(filas[carreras.indexOf(elegida)]), carreras };
}

/** Sin slides ni textos: alcanza para resolver un slug a su carrera y su casa. */
export async function catalogoLiviano(db: D1Database): Promise<CarreraLista[]> {
  const filas = await db.prepare(SQL_LISTA).all<FilaLista>();
  return filas.results.filter(esCarreraVisible).map(aLista);
}

export function carreraPorSlug<T extends Pick<Carrera, 'nombre' | 'prefix'>>(carreras: T[], slug: string): T | undefined {
  return carreras.find(c => carreraToSlug(c) === slug)
    ?? carreras.find(c => carreraToSlug(c) === slug.toLowerCase().replace(/_/g, '-'));
}
