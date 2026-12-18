-- Cursor rotativo del barrido del newsletter.
--
-- Sin cursor, las mismas primeras 50 suscripciones (correo inválido, reclamo
-- ambiguo, etc.) se salteaban en cada corrida y las siguientes nunca se
-- visitaban. El cursor guarda la última clave (ultimo_envio_at, id) entregada
-- por la consulta; cuando no quedan filas después de esa clave, la corrida
-- vuelve al principio.
CREATE TABLE newsletter_barrido (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  ultimo_envio_at TEXT,
  ultimo_id TEXT CHECK (ultimo_id IS NULL OR length(ultimo_id) = 36),
  actualizado_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

INSERT INTO newsletter_barrido(id, ultimo_envio_at, ultimo_id) VALUES (1, NULL, NULL);
