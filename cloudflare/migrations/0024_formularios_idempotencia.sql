-- Clave de idempotencia por intento de envío de formulario.
-- El cliente reutiliza la misma clave al reintentar un envío que no recibió
-- respuesta; la API devuelve el resultado ya confirmado sin crear otra fila ni
-- otros efectos. No guarda datos personales: sólo una respuesta mínima.
CREATE TABLE formularios_idempotencia (
  clave TEXT NOT NULL PRIMARY KEY CHECK (length(clave) = 36),
  tipo TEXT NOT NULL CHECK (tipo IN ('consulta', 'faq', 'clase', 'precio')),
  respuesta TEXT,
  creado_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;
