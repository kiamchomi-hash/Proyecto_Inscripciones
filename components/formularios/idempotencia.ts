'use client';

import { useCallback, useMemo, useRef } from 'react';

/**
 * Clave estable por intento de envío: se reutiliza si el navegador reintenta
 * (por ejemplo, tras un corte de red) y se renueva al confirmar el alta.
 */
export function useIdempotencia() {
  const ref = useRef<string | null>(null);
  const actual = useCallback(() => (ref.current ??= crypto.randomUUID()), []);
  const limpiar = useCallback(() => { ref.current = null; }, []);
  return useMemo(() => ({ actual, limpiar }), [actual, limpiar]);
}
