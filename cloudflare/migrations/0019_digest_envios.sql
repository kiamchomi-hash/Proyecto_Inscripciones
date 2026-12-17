-- Bloques del digest diario ya enviados por día argentino.
--
-- El cron del digest corre una vez al día, pero si se dispara de nuevo (o si
-- un bloque falló y otro salió) no puede repetir los mensajes ya entregados.
-- La marca va por fecha y bloque; cada bloque se inserta sólo cuando Telegram
-- confirma 'enviado'.
CREATE TABLE digest_envios (
  fecha TEXT NOT NULL CHECK (length(fecha) = 10 AND fecha IS date(fecha, '+0 days')),
  bloque TEXT NOT NULL CHECK (length(bloque) BETWEEN 1 AND 40),
  enviado_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (fecha, bloque)
) STRICT;
