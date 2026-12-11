/**
 * Convierte el HTML de los artículos a markdown.
 *
 * El contenido de las novedades es HTML guardado en la base: lo que el sitio
 * pinta con `sanitizeContent`. Un agente que lee la versión markdown de un
 * artículo quiere el texto, no las etiquetas, así que esta es la traducción.
 *
 * El HTML es acotado —lo escriben redactores del centro, no usuarios—, así que
 * el conversor conoce las etiquetas que aparecen y deja pasar el resto como
 * texto. Las que no son texto (script, style) se borran con su contenido.
 *
 * No es un parser general: si algún día el contenido trae tablas anidadas o
 * HTML de otra biblioteca, hay que ampliar la lista.
 */

/** Contenido que no es texto: se borra entero, con lo que tiene adentro. */
const SIN_TEXTO = /<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi;

const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', uuml: 'ü',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Uuml: 'Ü',
  ntilde: 'ñ', Ntilde: 'Ñ', iexcl: '¡', iquest: '¿', deg: '°', middot: '·',
  mdash: '—', ndash: '–', laquo: '«', raquo: '»', hellip: '…',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', times: '×', copy: '©',
};

function desentidades(texto: string): string {
  return texto.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (original, codigo: string) => {
    // `fromCodePoint` tira RangeError fuera de 0..0x10FFFF: un texto importado
    // con una entidad rota no puede tumbar la página.
    const valida = (numero: number) =>
      Number.isFinite(numero) && numero >= 0 && numero <= 0x10ffff ? String.fromCodePoint(numero) : original;
    if (codigo.startsWith('#x') || codigo.startsWith('#X')) {
      return valida(Number.parseInt(codigo.slice(2), 16));
    }
    if (codigo.startsWith('#')) {
      return valida(Number.parseInt(codigo.slice(1), 10));
    }
    return ENTIDADES[codigo] ?? original;
  });
}

function atributo(etiqueta: string, nombre: string): string {
  const regex = new RegExp(`${nombre}\\s*=\\s*"([^"]*)"`, 'i');
  return regex.exec(etiqueta)?.[1] ?? '';
}

/** Las celdas de una fila, sin etiquetas y con los espacios colapsados. */
function celdasDe(fila: string): string[] {
  return [...fila.matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map(([, , interior]) => interior.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim());
}

/**
 * Convierte <ul>/<ol> de adentro hacia afuera. Un <ul> anidado se resuelve
 * primero; al volver, el ítem padre ya tiene el texto del hijo y se le agrega
 * la sangría de dos espacios.
 */
function convertirListas(texto: string): string {
  // Sólo listas que no contengan otra: las internas se van resolviendo antes.
  const LISTA = /<(ul|ol)\b[^>]*>((?:(?!<(?:ul|ol)\b)[\s\S])*?)<\/\1>/gi;
  let anterior;
  do {
    anterior = texto;
    texto = texto.replace(LISTA, (_, tipo: string, interior: string) => {
      let numero = 0;
      const marca = () => (tipo.toLowerCase() === 'ol' ? `${++numero}.` : '-');
      const items = [...interior.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]
        .map(([, contenido]) => contenido.trim())
        .filter(contenido => contenido !== '');
      if (!items.length) return '';
      const lineas = items.map(contenido => {
        const [primera, ...resto] = contenido.split('\n');
        return [`${marca()} ${primera.replace(/\s+/g, ' ').trim()}`,
          ...resto.map(linea => (linea.trim() ? `  ${linea.trimEnd()}` : ''))]
          .filter((linea, i) => i === 0 || linea !== '').join('\n');
      });
      return `\n\n${lineas.join('\n')}\n\n`;
    });
  } while (texto !== anterior);
  return texto;
}
export function htmlAMarkdown(html: string): string {
  let texto = html;

  // Lo que no es texto, se va con lo que tiene adentro.
  texto = texto.replace(SIN_TEXTO, '');

  // Tablas: la primera fila es la cabecera y las siguientes son datos.
  texto = texto.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, interior: string) => {
    const filas = [...interior.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
      .map(([, fila]) => celdasDe(fila))
      .filter(celdas => celdas.length > 0);
    if (!filas.length) return '';
    // GFM exige las mismas celdas en todas las filas: un `colspan` en la
    // cabecera no puede dejar la tabla rota.
    const columnas = Math.max(...filas.map(celdas => celdas.length));
    const linea = (celdas: string[]) =>
      `| ${[...celdas, ...Array(columnas - celdas.length).fill('')].join(' | ')} |`;
    const [cabecera, ...datos] = filas;
    const separador = `| ${Array(columnas).fill('---').join(' | ')} |`;
    return `\n\n${[linea(cabecera), separador, ...datos.map(linea)].join('\n')}\n\n`;
  });

  // Imágenes: en su propia línea, con su texto alternativo.
  texto = texto.replace(/<img\b[^>]*>/gi, (etiqueta: string) => {
    const src = atributo(etiqueta, 'src');
    if (!src) return '';
    const alt = atributo(etiqueta, 'alt');
    return `\n\n![${alt}](${src})\n\n`;
  });

  // Enlaces: el texto de adentro es el que se ve.
  texto = texto.replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, interior: string) => {
    // Las etiquetas de adentro se cambian por un espacio: si no, dos textos
    // seguidos en el enlace quedan pegados ("WhatsApp" + "11 3297-3801").
    const visible = interior.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return visible ? `[${visible}](${href})` : '';
  });

  // Negrita y cursiva.
  texto = texto.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
  texto = texto.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*');

  // Encabezados.
  for (const [nivel, marca] of [[1, '#'], [2, '##'], [3, '###'], [4, '####']] as const) {
    texto = texto.replace(new RegExp(`<h${nivel}\\b[^>]*>([\\s\\S]*?)</h${nivel}>`, 'gi'),
      `\n\n${marca} $1\n\n`);
  }

  // Listas: de la más interna a la más externa, para no cortar un <li> en el
  // cierre del hijo. Las ordenadas numeran y la lista anidada queda sangrada.
  texto = convertirListas(texto);

  // Párrafos, bloques, saltos de línea y citas.
  texto = texto.replace(/<\/p>/gi, '\n\n');
  texto = texto.replace(/<\/div>/gi, '\n\n');
  texto = texto.replace(/<\/span>/gi, ' ');
  texto = texto.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, '\n\n> $1\n\n');
  texto = texto.replace(/<br\s*\/?>/gi, '\n');

  // Lo que quede de etiqueta se va: el contenido se conserva.
  texto = texto.replace(/<[^>]*>/g, '');

  texto = desentidades(texto);

  // Limpieza de espacios: una línea por idea, sin líneas en blanco de más.
  texto = texto.replace(/[ \t]+\n/g, '\n');
  texto = texto.replace(/\n{3,}/g, '\n\n');
  // Se recorta la sangría suelta, salvo la de una lista anidada: ahí marca la
  // jerarquía y quitarla deja los ítems al mismo nivel.
  texto = texto.replace(/^[ \t]+(?![ \t]*(?:[-*+]|\d+\.)\s)/gm, '');
  return texto.trim();
}
