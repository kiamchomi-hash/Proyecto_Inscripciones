# SEO de Gestión Hotelera de Teclab

**Objetivo:** destacar la cursada online en el título e incluir «administración hotelera» en la descripción como área de formación, sin cambiar el nombre de la carrera.

**Alcance:** sólo la entrada de Gestión Hotelera en `ESPECIFICOS` de `cloudflare/src/entrega/carrera-seo.ts`. La articulación académica de la ficha y las reglas generales de otras carreras se conservan.

1. Actualizar el título esperado en `cloudflare/tests/importacion.test.mjs` y comprobar que la prueba de excepciones SEO detecta el cambio pendiente.
2. Aplicar el título y la descripción. Verificar `seoCarrera` y los casos de control, compilar el Worker y correr `npm run check` en la raíz.
3. Verificar en producción la URL canónica y ambos metadatos. A los 28 días del nuevo rastreo, comparar los clics de Argentina en búsquedas genéricas de gestión y administración hotelera con los 28 días previos al cambio.

[Fuentes](../../referencias/2026-12-27-seo-gestion-hotelera.md)
