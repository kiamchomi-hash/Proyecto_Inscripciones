# Inscripción rápida de Teclab · plan de implementación

**Objetivo:** dejar el formulario en el encabezado de Teclab sin perder el lateral de las tecnicaturas. Sólo Siglo 21 continúa en la prueba de ubicación.

**Diseño y arquitectura:** Astro entrega el encabezado de Teclab sin leer la cookie del experimento ni contar envíos en él. React conserva los dos formularios independientes, el captcha y la confirmación. En escritorio, una grilla reserva lugar para la tarjeta con degradado azul, título centrado sin barra, campos claros y botón turquesa; el lateral sigue al plan. Hasta 900 px no se muestran las dos tarjetas y se mantienen los botones de la portada y la preinscripción de precio.

**Tecnología:** Astro, React, CSS, Node y Playwright.

**Acciones:** «Ver info» en azul Teclab. Con precio, los cuatro botones van en una fila si hay espacio; si no, inscripción y precio arriba, WhatsApp e información abajo. El orden de teclado coincide con el de lectura.

1. En `tests/carreras-faq.test.mjs`, comprobar con `node --test tests/carreras-faq.test.mjs` que sólo Siglo 21 participa del A/B del encabezado y que las tecnicaturas conservan ambas instancias. Confirmar primero el fallo.
2. En `cloudflare/src/pages/carreras/[slug].astro`, `components/carreras/career-detail.tsx` y `components/carreras/formulario-rapido.tsx`, separar la participación en el experimento del formulario en sí. No modificar el A/B de precio.
3. En `estilos/carreras/career-detail.css` y `estilos/carreras/career-detail-teclab.css`, retirar la exclusión del lateral, adaptar la tarjeta de portada y comprobar en navegador el foco, los mensajes y el desplazamiento.
4. Ejecutar `npm run check`, `npm --prefix cloudflare run build` y `npm run secretos`. Probar ambas cookies anteriores, el botón de precio y Siglo 21, publicar y repetir la verificación visual sin crear consultas reales.
