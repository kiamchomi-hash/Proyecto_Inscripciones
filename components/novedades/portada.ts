// Las siluetas deben conservar el límite completo incluso en tarjetas angostas.
export function clasePortada(ruta: string) {
  return ruta === '/imagenes/novedades/siglo21-cordoba.jpg' ||
    ruta === '/imagenes/novedades/siglo21-santa-fe.jpg'
    ? 'object-contain bg-[#092c32]'
    : 'object-cover';
}
