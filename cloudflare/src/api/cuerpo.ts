/**
 * Lectura de JSON con tope. Los handlers públicos no pueden confiar en que el
 * borde corte un cuerpo enorme: se mira `Content-Length` y, si no alcanza, se
 * corta el stream al pasar el máximo. Un cuerpo rechazado no se parsea.
 */
export class ErrorCuerpoGrande extends Error {
  constructor() {
    super('Cuerpo demasiado grande');
    this.name = 'ErrorCuerpoGrande';
  }
}

export async function leerJsonAcotado(request: Request, maximo: number): Promise<unknown> {
  if (!Number.isInteger(maximo) || maximo < 1) throw new TypeError('Tope inválido.');

  const declarado = request.headers.get('content-length');
  if (declarado !== null && Number(declarado) > maximo) throw new ErrorCuerpoGrande();

  const lector = request.body?.getReader();
  if (!lector) throw new SyntaxError('Cuerpo vacío');

  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maximo) {
      await lector.cancel().catch(() => {});
      throw new ErrorCuerpoGrande();
    }
    partes.push(value);
  }

  const bytes = new Uint8Array(total);
  let desplazamiento = 0;
  for (const parte of partes) {
    bytes.set(parte, desplazamiento);
    desplazamiento += parte.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}
