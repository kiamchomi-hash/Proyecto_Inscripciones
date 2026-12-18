-- Duración de Martillero, Corredor Público y Corredor Inmobiliario (17/12/2026).
-- La ficha dice «3 años»; 21.edu.ar/carreras-y-programas dice hoy «2 años y medio,
-- distribuidos en cinco cuatrimestres», y el plan de conocimiento/siglo21.md tiene
-- cinco cuatrimestres. Aprobado por el usuario el 18/12/2026; lo carga el usuario.
-- Sólo escribe si la duración sigue siendo la vieja.
UPDATE carreras
SET duracion = '2 años y medio',
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id = 86 AND nombre = 'Martillero, Corredor Público y Corredor Inmobiliario'
  AND duracion = '3 años';
