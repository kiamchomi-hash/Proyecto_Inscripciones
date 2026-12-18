-- Preguntas frecuentes de Escribanía (17/12/2026). La ficha no tenía ninguna y
-- «escribanía siglo 21» crece en Search Console (noviembre de 2026).
-- Fuentes: preguntas frecuentes oficiales de 21.edu.ar/carreras-y-programas/escribania
-- y conocimiento/siglo21.md (requisito, duración, título, resolución, modalidades,
-- inicios y plan). Textos aprobados por el usuario el 18/12/2026; lo carga el usuario.
-- Agrega el bloque al final de slides y no escribe si la ficha ya tiene un bloque faq.
UPDATE carreras
SET slides = json_insert(COALESCE(NULLIF(slides, ''), '[]'), '$[#]', json('{"type": "faq", "items": [{"pregunta": "¿Qué necesito para estudiar Escribanía en Siglo 21?", "respuesta": "Necesitás el título de Abogado/a de una institución reconocida, de una carrera de al menos 4 años y 2600 horas. Si tu título está en trámite, podés preinscribirte con la constancia y presentarlo dentro de los 60 días."}, {"pregunta": "¿Cuánto dura la carrera de Escribanía?", "respuesta": "Dura 1 año, en dos cuatrimestres, con 780 horas en total."}, {"pregunta": "¿Qué título obtengo?", "respuesta": "Te recibís de Escribano/a Público/a, con título oficial y validez nacional (Resolución Ministerial 1479/2021)."}, {"pregunta": "¿Cómo se cursa?", "respuesta": "Es a distancia, en Educación Distribuida o en Distribuida Home. En Distribuida Home no tenés día ni horario fijo; los parciales y finales se rinden en el CAU."}, {"pregunta": "¿Cuándo empieza?", "respuesta": "Hay inicios en marzo, mayo, agosto y octubre, según la modalidad que elijas."}, {"pregunta": "¿Qué materias tiene?", "respuesta": "En el primer cuatrimestre: Derecho Administrativo Notarial, Derecho Notarial I, Derecho Registral I y Teoría General del Negocio Jurídico. En el segundo: Derecho Notarial II, Derecho Registral II, Nuevas Manifestaciones de la Propiedad y el Seminario de Práctica Notarial y Registral."}, {"pregunta": "¿En qué puedo trabajar al recibirme?", "respuesta": "Podés asesorar en temas jurídicos, preparar actos jurídicos y hacer estudios de títulos. Para ejercer la función notarial necesitás, además, obtener el registro que corresponda."}]}')),
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id = 3 AND nombre = 'Escribanía'
  AND NOT EXISTS (
    SELECT 1 FROM json_each(COALESCE(NULLIF(carreras.slides, ''), '[]'))
    WHERE json_extract(value, '$.type') = 'faq'
  );
