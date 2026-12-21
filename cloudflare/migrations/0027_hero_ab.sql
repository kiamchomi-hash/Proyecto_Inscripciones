-- A/B del formulario en el hero de las fichas de carrera.
--
-- Cada ficha asigna una variante (`a`: hero actual; `b`: hero con formulario)
-- con la cookie `cau_hero_ab`, y el navegador reporta dos momentos: `visto`
-- (la ficha se vio con esa variante) y `envio` (el formulario del hero se
-- envió). Se suma por día de Argentina, casa, variante y momento; no guarda
-- visitantes, IP, carrera ni datos del lead.
--
-- Las listas cerradas son las de `lib/hero-ab.ts`; las pruebas comparan las dos.
CREATE TABLE hero_ab (
  fecha TEXT NOT NULL CHECK (length(fecha) = 10 AND fecha IS date(fecha, '+0 days')),
  casa TEXT NOT NULL CHECK (casa IN ('siglo21', 'teclab')),
  variante TEXT NOT NULL CHECK (variante IN ('a', 'b')),
  momento TEXT NOT NULL CHECK (momento IN ('visto', 'envio')),
  veces INTEGER NOT NULL DEFAULT 0 CHECK (veces BETWEEN 0 AND 2147483647),
  PRIMARY KEY (fecha, casa, variante, momento)
) STRICT;
