-- Clics de salida del test vocacional hacia otras páginas.
--
-- `vocacional_embudo` cuenta hasta dónde llega cada intento, pero no qué hace
-- después: la CTA de cada resultado (`vocacional-cta`) sólo quedaba en memoria
-- del navegador. Esta tabla suma por día, test, destino y etapa; no guarda
-- respuestas, carrera recomendada, identificadores ni filas por visita.
--
-- `fecha` es el día en Argentina, igual que `vocacional_embudo` y
-- `calendario_salidas`. Los destinos y etapas son los que declara
-- `lib/vocacional-analytics.ts`; la lista cerrada acá es la misma.
CREATE TABLE vocacional_ctas (
  fecha TEXT NOT NULL CHECK (length(fecha) = 10 AND fecha IS date(fecha, '+0 days')),
  test TEXT NOT NULL CHECK (test IN ('general', 'teclab')),
  destino TEXT NOT NULL CHECK (destino IN ('carrera', 'inscripcion', 'whatsapp', 'oferta', 'inicio')),
  etapa TEXT NOT NULL CHECK (etapa IN ('preguntas', 'resultado')),
  veces INTEGER NOT NULL DEFAULT 0 CHECK (veces BETWEEN 0 AND 2147483647),
  PRIMARY KEY (fecha, test, destino, etapa)
) STRICT;
