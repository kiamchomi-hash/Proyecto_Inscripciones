import type { CSSProperties } from 'react';
import { encodeImagePath } from '@/lib/imagenes/rutas';
import { srcSetDe } from '@/lib/imagenes/responsivas';

// Reemplazo de `next/image` sobre el paquete de Cloudflare (`imageService:
// 'passthrough'`): no hay optimizador, así que usa los derivados webp que
// genera `herramientas/derivar-imagenes.mjs` (`lib/imagenes/derivadas.ts`) con
// la misma lógica que `ImagenResponsiva`. Si la ruta no tiene derivados (o es
// externa), sale el `<img>` normal contra el original.
//
// Las imágenes no prioritarias quedan `loading="lazy"` y todas
// `decoding="async"`; `priority`/`loading`/`decoding` explícitos mandan. Los
// props exclusivos de Next se aceptan y se descartan para no bifurcar los
// componentes compartidos.

type Props = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  priority?: boolean;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
  quality?: number;
  sizes?: string;
  className?: string;
  style?: CSSProperties;
  unoptimized?: boolean;
  placeholder?: string;
  blurDataURL?: string;
  fetchPriority?: 'high' | 'low' | 'auto';
  onLoad?: () => void;
  onError?: () => void;
  [clave: string]: unknown;
};

export default function Image({
  src, alt, width, height, fill, priority, loading, decoding, sizes, className, style,
  unoptimized: _unoptimized, quality: _quality, placeholder: _placeholder,
  blurDataURL: _blurDataURL, fetchPriority, ...resto
}: Props) {
  const relleno: CSSProperties | undefined = fill
    ? { position: 'absolute', inset: 0, width: '100%', height: '100%', ...style }
    : style;
  const props: Record<string, unknown> = {};
  if (!fill && width !== undefined && height !== undefined) {
    props.width = width;
    props.height = height;
  }
  for (const clave of ['id', 'role', 'aria-hidden', 'aria-label', 'title']) {
    if (resto[clave] !== undefined) props[clave] = resto[clave];
  }
  const url = encodeImagePath(src);
  const candidatos = srcSetDe(src);
  const respaldo = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      className={className}
      style={relleno}
      sizes={sizes}
      loading={loading ?? (priority ? 'eager' : 'lazy')}
      decoding={decoding ?? 'async'}
      fetchPriority={fetchPriority ?? (priority ? 'high' : undefined)}
      {...props}
    />
  );

  if (!candidatos) return respaldo;

  return (
    <picture>
      <source type="image/webp" srcSet={candidatos} sizes={sizes} />
      {respaldo}
    </picture>
  );
}
