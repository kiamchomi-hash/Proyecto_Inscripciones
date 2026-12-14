# SEO por casa: plan de implementación

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Mejorar la respuesta a búsquedas de carreras y de orientación, una por vez.

**Architecture:** Excepciones por nombre completo en `cloudflare/src/entrega/carrera-seo.ts`. Los artículos se preparan como fragmentos HTML en `docs/novedades/` para el campo `contenido` del circuito existente de novedades; título, extracto y slug quedan en la ficha editorial. Sin rutas paralelas ni cambios globales.

**Tech Stack:** Astro, TypeScript, node:test, sanitizeContent, Search Console.

---

### 1. Data Science

1. Revisar el sufijo de la plantilla y la ficha académica en `conocimiento/teclab.md`. Distinguir el nombre comercial del título en castellano. No atribuirle consultas de una licenciatura.
2. En `cloudflare/tests/importacion.test.mjs`, fijar la excepción de la tecnicatura. Ejecutar `node --experimental-transform-types --test --test-name-pattern='excepciones SEO' cloudflare/tests/importacion.test.mjs`: debe fallar sin el nuevo título.
3. Agregar a `ESPECIFICOS` sólo la clave `Tecnicatura Superior en Data Science` con el título «Tecnicatura en Data Science (Ciencia de Datos) | Teclab» y la descripción «Aprendé a programar en Python, analizar datos y evaluar modelos de machine learning. Tecnicatura online de 2 años de Teclab en alianza con AWS Academy.». Repetir la prueba: debe pasar.
4. Probar `seoCarrera` con el nombre completo y con una carrera distinta. Comprobar el límite de 61 y 165 caracteres y que la segunda conserve su resultado.
5. Preparar `docs/novedades/data-science-vs-programacion.html`. Verificar que `sanitizeContent` conserve los dos enlaces a fichas, que sus destinos estén indexados en el último informe y que el cuerpo no duplique el H1 de la página.
6. Ejecutar `npm run check` y `npm --prefix cloudflare run build`. Revisar el diff; dejar los archivos locales hasta autorizar publicación. Medir por separado la ficha y la nota.

### 2. Siguientes oportunidades

En el [seguimiento](../../odd/tasks/seo-por-casa.md) se detalla el orden, la evidencia y la pregunta de cada pieza. Para cada carrera repetir los pasos 1 a 4 y 6 con su nombre y sus fuentes. Si la evidencia no alcanza, registrar la consulta a comprobar antes de cambiar metadatos. Para cada artículo repetir 5 y 6 con sus enlaces. Para actualizaciones, partir del contenido publicado y preservar el slug. No dar por terminada la medición al terminar el código.
