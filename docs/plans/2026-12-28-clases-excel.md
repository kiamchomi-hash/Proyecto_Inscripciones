# Clases de Excel en Villa Lugano

**Objetivo:** ofrecer apoyo presencial para finales, trabajos prácticos y práctica de Excel. La consulta se hace por WhatsApp, sin calendario ni formulario. Sólo se identifica al Centro Educativo Villa Lugano.

**Diseño aprobado:** página de Astro en `/clases-apoyo/computacion/excel`, con el enlace a Computación a la izquierda y el logo blanco del centro a la derecha. Mosaico con título en Noto Serif Display, contacto antes de la foto y temario en filas. No ofrecer el verificador. La portada enlaza a la página entre las materias disponibles y Computación desde la ficha de Excel. No se crea otra materia ni se modifica la agenda.

## Implementación y control

1. Agregar a `cloudflare/tests/entrega.test.mjs` el contrato de marca, enlaces, contacto y descubrimiento. Comprobar que falla con el build anterior.
2. Definir ruta y contenidos en `lib/clases-excel.ts`. Reutilizar `cloudflare/src/layouts/Sitio.astro` sin la navegación ni los metadatos universitarios para esta página. Servir HTML y Markdown desde `cloudflare/src/pages/clases-apoyo/computacion/`.
3. Enlazar desde `components/clases-apoyo/clases-apoyo-landing.tsx` y `components/clases-apoyo/computacion/herramientas.tsx`. Actualizar catálogo, sitemap, cabeceras y `llms.txt`.
4. Ejecutar `npm run check`, `npm --prefix cloudflare run build` y `npm --prefix cloudflare run test:entrega`. Probar las tres páginas en navegador con datos de prueba y verificar el destino de los enlaces sin enviar mensajes.
5. Revisar los archivos propios y los secretos, publicar y verificar en producción las tres rutas y los metadatos.
