-- Precios por zona de Teclab en la misma fila que el precio por defecto.
--
-- El simulador de Teclab cotiza según la localidad del lead: siete zonas con
-- importes distintos. `precios_privados` conserva la fila base (la de la zona
-- por defecto) para no romper a los lectores que no informan zona; `zonas`
-- guarda el objeto { zona: { conceptos, total, nota, vigente_hasta } }.
ALTER TABLE precios_privados ADD COLUMN zonas TEXT
  CHECK (zonas IS NULL OR (json_valid(zonas) AND json_type(zonas) = 'object'));
