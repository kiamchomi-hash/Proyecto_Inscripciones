# Fichas según lo que se busca en Google (17/12/2026)

Cambios en `cloudflare/src/entrega/carrera-seo.ts`: descripciones propias de cinco fichas de Siglo 21 (Escribanía, Contador Público,
Abogacía, Licenciatura en Administración, Tecnicatura en Estadística Aplicada) y
siete títulos que la plantilla cortaba al nombre corto. El título de Seguros se volvió a dejar sin «Siglo 21»
el mismo día: es una carrera de Teclab, no de la universidad. Medir a los 28 días
(14/01/2027) contra noviembre de 2026.

## Datos de búsqueda

- Search Console, informes mensuales por mail de agosto a noviembre de 2026:
  páginas y consultas con más clics (Seguros, Escribanía, Calendario).
- OpenSEO, informe semanal del 5 al 11/12/2026: consultas que suben
  («siglo 21 productor de seguros») y páginas que bajan.

## Fuentes de los textos

- https://21.edu.ar/carreras-y-programas/escribania (requisito, duración, título, modalidades)
- https://21.edu.ar/carreras-y-programas (duración vigente de Martillero)
- Fichas publicadas en https://www.siglo21sur.com/carreras/ (duración, título y enfoque de cada carrera)
- https://www.siglo21sur.com/sitemap.xml (slugs)

## 18/12/2026

- Las fichas de Teclab sin articulación con Siglo 21 (y los cursos) dejan de llevar «Siglo 21» en el título; las que articulan lo conservan (`articulaConSiglo21` en `components/index/teclab.ts`). Corrección del usuario del mismo día.
- Quedan en `sql/` para cargar en D1, aprobados por el usuario: `2026-12-17-faq-escribania.sql` (siete preguntas frecuentes) y `2026-12-17-duracion-martillero.sql` (2 años y medio).
- Marketing Digital, Relaciones Laborales, Data Science, Cloud Administration y Gestión Contable (articulan, con título propio) suman « · Siglo 21», a pedido del usuario.
