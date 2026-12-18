-- El catálogo ordena `orden NULLS LAST, id`; el índice viejo `(orden, id)` no
-- sirve para ese ORDER BY porque SQLite pone los NULL primero. Un índice con la
-- misma expresión que usan las consultas evita el ordenamiento completo.
CREATE INDEX carreras_catalogo_orden_nullslast
  ON carreras(ifnull(orden, 2147483647), id) WHERE activa = 1;
