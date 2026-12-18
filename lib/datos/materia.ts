import type { Json, Tables } from '@/lib/tipos-datos';
import type { MateriaCard } from '@/components/clases-apoyo/clases-apoyo-landing';
import type { MateriaDB } from '@/components/clases-apoyo/tipos';
import type { MateriaOtra } from '@/components/clases-apoyo/navegacion-materia';

export const COLUMNAS_MATERIA_CARD = 'id, slug, label, en_construccion, descripcion' as const;
export const COLUMNAS_MATERIA_NAV = 'id, slug, label, en_construccion, imagenes' as const;
export const COLUMNAS_MATERIA_BASICA = 'id, slug, label, nombre_profesor, whatsapp, telefono_display, descripcion, imagenes, en_construccion, orden, modo_manana, dias_bloqueados, horarios_bloqueados' as const;
export const COLUMNAS_MATERIA_FICHA = `${COLUMNAS_MATERIA_BASICA}, texto_seo` as const;

type FilaCard = Pick<Tables<'materias'>, keyof MateriaCard>;
type FilaNav = Pick<Tables<'materias'>, 'id' | 'slug' | 'label' | 'en_construccion' | 'imagenes'>;
type FilaBasica = Pick<Tables<'materias'>, Exclude<keyof MateriaDB, 'texto_seo'>>;
type FilaFicha = FilaBasica & Pick<Tables<'materias'>, 'texto_seo'>;
export type MateriaFicha = MateriaDB & { texto_seo: string[] | null };

/** Identifica la fila y el campo sin exponer el contenido corrupto. */
export class ErrorDatosMateria extends Error {
  constructor(readonly id: string, readonly ruta: string) {
    super(`Materia inválida ${id}: ${ruta}`);
    this.name = 'ErrorDatosMateria';
  }
}

function textos(valor: Json, id: string, ruta: string): string[] | null {
  if (valor === null) return null;
  if (!Array.isArray(valor)) throw new ErrorDatosMateria(id, ruta);
  return Array.from(valor, (elemento, indice) => {
    if (typeof elemento !== 'string') throw new ErrorDatosMateria(id, `${ruta}[${indice}]`);
    return elemento;
  });
}

// Fotos aprobadas de las clases de apoyo: la base guarda las URLs originales
// de Unsplash y acá se traducen a las copias locales (con derivados webp) para
// que la ficha no dependa de un tercero ni baje originales de 1000 px. El mapa
// es explícito por id de foto: si mañana `materias.imagenes` en D1 se actualiza
// a estas rutas, la traducción simplemente deja de hacer falta.
const FOTOS_CLASES_APOYO: Record<string, string> = {
  'photo-1513364776144-60967b0f800f': '/imagenes/clases-apoyo/arte-1.jpg',
  'photo-1783115259399-3a5a3e0e4592': '/imagenes/clases-apoyo/computacion-1.jpg',
  'photo-1758612898258-398a43e7fd65': '/imagenes/clases-apoyo/computacion-2.jpg',
  'photo-1628863353691-0071c8c1874c': '/imagenes/clases-apoyo/fisica-1.jpg',
  'photo-1456513080510-7bf3a84b82f8': '/imagenes/clases-apoyo/lengua-1.jpg',
  'photo-1455390582262-044cdead277a': '/imagenes/clases-apoyo/lengua-2.jpg',
  'photo-1509228468518-180dd4864904': '/imagenes/clases-apoyo/matematica-1.jpg',
  'photo-1635070041078-e363dbe005cb': '/imagenes/clases-apoyo/matematica-2.jpg',
};

/** Traduce una URL de Unsplash conocida a su copia local; el resto queda igual. */
export function imagenMateriaLocal(url: string): string {
  const coincidencia = /^https:\/\/images\.unsplash\.com\/(photo-[0-9]+-[a-f0-9]+)/i.exec(url);
  return (coincidencia && FOTOS_CLASES_APOYO[coincidencia[1]]) || url;
}

export function materiaACard(fila: FilaCard): MateriaCard {
  return {
    id: fila.id, slug: fila.slug, label: fila.label, en_construccion: fila.en_construccion,
    descripcion: textos(fila.descripcion, fila.id, 'descripcion'),
  };
}

export function materiaANavegacion(fila: FilaNav): MateriaOtra {
  const imagenes = textos(fila.imagenes, fila.id, 'imagenes');
  return {
    id: fila.id, slug: fila.slug, label: fila.label, en_construccion: fila.en_construccion,
    foto: imagenes?.[0] ? imagenMateriaLocal(imagenes[0]) : null,
  };
}

export function materiaAFichaBasica(fila: FilaBasica): MateriaFicha {
  return {
    ...materiaACard(fila),
    nombre_profesor: fila.nombre_profesor,
    whatsapp: fila.whatsapp,
    telefono_display: fila.telefono_display,
    // Los consumidores ya tratan null como una colección sin contenido.
    descripcion: textos(fila.descripcion, fila.id, 'descripcion') ?? [],
    imagenes: (textos(fila.imagenes, fila.id, 'imagenes') ?? []).map(imagenMateriaLocal),
    orden: fila.orden,
    modo_manana: fila.modo_manana,
    dias_bloqueados: textos(fila.dias_bloqueados, fila.id, 'dias_bloqueados') ?? [],
    horarios_bloqueados: textos(fila.horarios_bloqueados, fila.id, 'horarios_bloqueados') ?? [],
    texto_seo: null,
  };
}

export function materiaAFicha(fila: FilaFicha): MateriaFicha {
  return { ...materiaAFichaBasica(fila), texto_seo: textos(fila.texto_seo, fila.id, 'texto_seo') };
}
