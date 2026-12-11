-- Corrige los `updated_at` de `carreras` que quedaron en formato SQLite
-- ("YYYY-MM-DD HH:MM:SS") por el script de planes del 09/11/2026, que usaba
-- `datetime('now')`. El resto del esquema guarda ISO con `T` y `Z`, y ese valor
-- alimenta el `lastModified` del sitemap y la huella de IndexNow.
--
-- Idempotente: sólo toca las filas que no están en ISO.
UPDATE carreras
   SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', updated_at)
 WHERE updated_at NOT LIKE '____-__-__T__:__:__.___Z';