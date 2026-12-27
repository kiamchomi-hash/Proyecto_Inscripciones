# SEO de Logística de Teclab

**Objetivo:** destacar la modalidad a distancia y las tareas de un técnico en Logística sin mencionar empresas. No cambiar el contenido visible, la URL ni las demás carreras.

**Implementación:** usar la excepción por nombre de `ESPECIFICOS` en `cloudflare/src/entrega/carrera-seo.ts`. Astro recibe ambos metadatos de `seoCarrera`, sin cambios de plantilla ni de datos.

1. Agregar el título «Tecnicatura Superior en Logística a distancia | Teclab» a `cloudflare/tests/importacion.test.mjs` y comprobar que `npm run test:importacion` en `cloudflare/` detecta su ausencia.
2. Incorporar el título y una descripción con duración, modalidad, inventarios, rutas y distribución. Repetir la prueba, compilar el Worker y ejecutar `npm run check` en la raíz.
3. Verificar ambos metadatos en producción. Comparar en Search Console dos períodos de 28 días tras el nuevo rastreo, por URL y consultas genéricas en Argentina, separando las búsquedas de marca.

[Fuentes](../../referencias/2026-12-27-seo-logistica.md)
