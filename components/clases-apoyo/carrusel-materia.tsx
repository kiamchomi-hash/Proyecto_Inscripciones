'use client';

import { useState, useEffect } from 'react';
import ImagenResponsiva from '@/components/imagenes/imagen-responsiva';

/* ── Carousel ──
   Es la única pieza de la ficha genérica que necesita el navegador; el resto
   de materia-generica.tsx se pinta en el servidor. Las fotos salen locales con
   derivados webp (el loader traduce las URLs conocidas a `/imagenes/clases-apoyo/`),
   así que la primera es liviana y las siguientes quedan lazy. */

// Medidas reales de las fotos aprobadas: dan los atributos width/height
// explícitos para que el navegador reserve el espacio antes de pintarlas.
const DIMENSIONES: Record<string, { width: number; height: number }> = {
  '/imagenes/clases-apoyo/arte-1.jpg': { width: 1000, height: 667 },
  '/imagenes/clases-apoyo/computacion-1.jpg': { width: 1000, height: 750 },
  '/imagenes/clases-apoyo/computacion-2.jpg': { width: 1000, height: 563 },
  '/imagenes/clases-apoyo/fisica-1.jpg': { width: 1000, height: 667 },
  '/imagenes/clases-apoyo/lengua-1.jpg': { width: 1000, height: 751 },
  '/imagenes/clases-apoyo/lengua-2.jpg': { width: 1000, height: 751 },
  '/imagenes/clases-apoyo/matematica-1.jpg': { width: 1000, height: 667 },
  '/imagenes/clases-apoyo/matematica-2.jpg': { width: 1000, height: 667 },
};
const DIMENSION_DEFECTO = { width: 1000, height: 667 };

export default function Carousel({ images }: { images: string[] }) {
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (images.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [images.length]);

  return (
    <div className="relative h-full overflow-hidden bg-black">
      <div
        className="ca-carousel-track"
        style={{ transform: `translateX(-${currentSlide * 100}%)` }}
      >
        {images.map((src, i) => {
          const { width, height } = DIMENSIONES[src] ?? DIMENSION_DEFECTO;
          return (
            <div key={i} className="relative min-w-full h-full">
              <ImagenResponsiva
                ruta={src}
                alt="Apoyo Escolar"
                sizes="(max-width: 768px) 100vw, 50vw"
                width={width}
                height={height}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }}
                loading={i === 0 ? 'eager' : 'lazy'}
                priority={i === 0}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
