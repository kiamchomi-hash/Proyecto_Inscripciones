-- Medición agregada del A/B 50/50 del CTA de precio y financiación Teclab.
-- No guarda visitantes, IP, datos del formulario ni de pago.
CREATE TABLE precio_teclab_ab (
  fecha TEXT NOT NULL CHECK (length(fecha) = 10 AND fecha IS date(fecha, '+0 days')),
  carrera TEXT NOT NULL CHECK (length(carrera) BETWEEN 1 AND 120),
  variante TEXT NOT NULL CHECK (variante IN ('control', 'destacado')),
  evento TEXT NOT NULL CHECK (evento IN ('asignado', 'precio-visto', 'precio-clic', 'precio-solicitado', 'abandono')),
  movil INTEGER NOT NULL CHECK (movil IN (0, 1)),
  veces INTEGER NOT NULL DEFAULT 0 CHECK (veces BETWEEN 0 AND 2147483647),
  PRIMARY KEY (fecha, carrera, variante, evento, movil)
) STRICT;
