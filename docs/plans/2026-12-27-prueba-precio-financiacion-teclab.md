# Prueba de acceso a precio y financiación de Teclab

> **Para Claude:** usar la skill `writing-plans` y ejecutar las tareas en orden.

**Objetivo:** medir en las fichas de Teclab un control y una variante con el CTA de precio destacado, asignados 50/50, junto con la llegada al bloque y los abandonos; mostrar confirmación animada después del formulario rápido.

**Arquitectura:** mantener independiente el A/B del formulario en el hero. Una cookie propia, de 30 días, fija control o destacado; el cambio visual se limita al CTA superior de Teclab. Los eventos se guardan agregados por día, ficha, variante, evento y dispositivo, sin IP ni datos personales.

**Tecnologías:** Astro, React, TypeScript, Cloudflare Worker, D1 y Playwright.

---

### Tarea 1: contrato y persistencia de medición

**Archivos:** `lib/precio-teclab-ab.ts`, `cloudflare/src/datos/precio-teclab-ab.ts`, nueva migración `cloudflare/migrations/0028_precio_teclab_ab.sql`.

1. Definir variantes `control` y `destacado`, eventos cerrados `asignado`, `precio-visto`, `precio-clic` y `abandono`; probar rechazo de valores inválidos.
2. Crear la tabla de agregados diarios con esos CHECKs y `movil`, sin claves de visitante ni IP.
3. Implementar UPSERT condicionado por los validadores y el límite por IP hasheada ya usado en el embudo Teclab.
4. Probar el contrato de TypeScript contra el SQL de la migración y los agregados de cada variante.

### Tarea 2: API

**Archivos:** `cloudflare/src/api/alertas-analytics.ts`, `cloudflare/src/pages/api/alertas-analytics.ts`, pruebas API.

1. Añadir el evento `precio-teclab-ab` al handler sin pasarlo por alertas de Telegram.
2. Validar con el contrato cerrado y registrar sólo si D1 está disponible.
3. Probar payload válido, variante/evento inválidos, petición cross-site y fallo no bloqueante de analytics.

### Tarea 3: asignación y exposición visual

**Archivos:** `cloudflare/src/layouts/Sitio.astro`, `cloudflare/src/pages/carreras/[slug].astro`, `components/carreras/career-detail.tsx`, estilos de ficha Teclab.

1. Añadir cookie independiente `cau_precio_teclab_ab` con 50/50 persistente 30 días, sin tocar `cau_hero_ab`.
2. Activarla sólo en fichas Teclab con precio; publicar la variante en un atributo del documento antes del primer pintado.
3. Resaltar el CTA superior «Ver precio» sólo en `destacado`; conservar texto, destino y estilo del control.
4. Probar asignación persistente, aislamiento del A/B del hero y alcance limitado a Teclab.

### Tarea 4: eventos del recorrido

**Archivos:** `lib/analytics.ts`, `components/carreras/embudo-ficha-teclab.tsx`, pruebas del embudo.

1. Registrar `asignado` una vez por visita con variante y dispositivo.
2. Registrar `precio-visto` al sostener el bloque en pantalla, con la permanencia ya usada por el embudo.
3. Registrar `precio-clic` al activar el CTA superior.
4. Registrar `abandono` al salir sin tocar ese CTA, conservando control/destacado y sin identificar a la persona.
5. Probar que eventos no duplican por scroll, no cuentan doble en `pagehide` y no interfieren con navegación/formularios.

### Tarea 5: confirmación del formulario rápido

**Archivos:** `components/carreras/formulario-rapido.tsx`, estilos de ficha Teclab, pruebas del formulario.

1. En Teclab, reemplazar el texto genérico de éxito por «Un asesor se comunicará a la brevedad.»
2. Animar el check y el texto respetando `prefers-reduced-motion`; no cambiar el éxito ni el envío de otras casas.
3. Probar que sólo se muestra después de la respuesta exitosa y que no se reenvía ni se pierden accesibilidad/estado.

### Tarea 6: verificación y publicación

1. Ejecutar pruebas dirigidas, `npm run check`, `cloudflare` build y `cloudflare` check completo.
2. Confirmar la migración de D1 antes del código que la usa; aplicar sólo la migración nueva a la D1 de producción con el flujo documentado.
3. Correr `npm run secretos`, commitear sólo los archivos propios y pushear a `main`.
4. Esperar Verificaciones, comprobar la ficha de Programación en producción en escritorio y celular, y enviar capturas al usuario.
