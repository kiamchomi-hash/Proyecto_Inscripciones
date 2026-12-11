// Lo que el QR de WhatsApp necesita sin React (ver components/whatsapp-qr.tsx).

export type Matriz = boolean[][];

/** Los módulos del QR, fila por fila (`true` es oscuro). */
export async function matrizQr(texto: string): Promise<Matriz> {
  const { default: qrcode } = await import('qrcode-generator');
  const qr = qrcode(0, 'M');
  qr.addData(texto);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, fila) => Array.from({ length: n }, (_, col) => qr.isDark(fila, col)));
}

/** Un solo `path` con un cuadrado por módulo oscuro: nada de innerHTML. */
export function trazoQr(matriz: Matriz): string {
  let d = '';
  matriz.forEach((fila, y) => fila.forEach((oscuro, x) => {
    if (oscuro) d += `M${x} ${y}h1v1h-1z`;
  }));
  return d;
}

/** `5491132973801` -> `+54 9 11 3297-3801`. Otro formato queda con el `+` y nada más. */
export function numeroLegible(numero: string): string {
  // Acepta las dos formas de la casa: `5491132973801` y `+5491132973801`.
  const limpio = numero.trim().replace(/^\+/, '');
  const m = limpio.match(/^549(11|\d{3,4})(\d{3,4})(\d{4})$/);
  return m ? `+54 9 ${m[1]} ${m[2]}-${m[3]}` : `+${limpio}`;
}
