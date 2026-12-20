# Auditoría de seguridad de páginas publicadas — parte 1/10

**Fecha:** 2026-12-20
**Alcance:** las 12 URLs públicas asignadas (indexadas en Search Console), servidas por el Worker de Cloudflare (`cloudflare/`, Astro + islas de React + D1), con revisión estática de solo lectura de sus plantillas, componentes y endpoints asociados.
**Método:** `GET` HTTPS únicamente con `curl` contra `https://www.siglo21sur.com`; sin POST/PUT/DELETE, sin enviar formularios, sin probar credenciales, sin fuzzing y sin tocar D1, configuración ni secretos. Además de las 12 páginas se hicieron dos `GET` pasivos a `/api/carreras-detalle` (200) y `/api/formularios` (405) para contrastar cabeceras y respuesta de método. Única escritura: este informe.

## Contraste de cabeceras

Las 12 URLs respondieron **HTTP 200** en un solo salto, con `Content-Type: text/html`. Todas trajeron las cabeceras esperadas en `lib/vigilancia-esperado.ts` (`CABECERAS_ESPERADAS`, `HSTS_ESPERADO`) y en `cloudflare/src/entrega/cabeceras.ts` (`CABECERAS_SEGURIDAD`, `aplicarCabeceras`):

- `Content-Security-Policy` (en cabecera HTTP; no hay `<meta http-equiv="Content-Security-Policy">`): `default-src 'self'`, `img-src 'self' data: blob: https://i.ytimg.com https://images.unsplash.com`, `font-src 'self'`, `connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com`, `frame-src https://challenges.cloudflare.com https://www.google.com https://www.youtube-nocookie.com`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`, `script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com` con 8 hashes SHA-256 (sin `'unsafe-inline'`), `style-src 'self'` con 1 hash, `style-src-attr 'unsafe-inline'`.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- `X-Frame-Options: DENY`
- `Link: <ruta>.md; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"`
- `Cache-Control: public, max-age=0, must-revalidate` y `Cloudflare-CDN-Cache-Control: public, max-age=300, stale-while-revalidate=3600`
- `X-Robots-Tag`: ausente en las páginas públicas, lo esperado por `robotsDeRuta` (`cloudflare/src/entrega/cabeceras.ts:98-104`); sin `<meta name="robots" content="noindex">`. No hubo `Set-Cookie`.

**Faltantes de seguridad:** ninguno en las 12 URLs. No se observaron atributos `on*`, enlaces `javascript:`, recursos `http://` activos (los únicos `http://` son `xmlns` de SVG), `<iframe>` ni stack traces. Todos los enlaces `target="_blank"` (15 a 17 por página) llevan `rel` con `noopener`. Los 12 canonical son auto-referenciantes y los bloques JSON-LD son JSON válido (1 en la home, 3 en cada ficha de carrera, 3 en la materia y 3 en el artículo).

## Tabla por URL

| URL | HTTP | Headers OK / faltantes | Hallazgos (severidad) | Evidencia | Estado |
|---|---|---|---|---|---|
| https://www.siglo21sur.com | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | K-01, K-02, K-03 y SH-01 (todos ya conocidos en esta serie) | 3 `<form>` (buscador + contacto + preinscripción), 21 inputs, sin `action`/`method`/`name` ni ocultos; Turnstile: meta site key pública `0x4AAAAAAFncCnVXxSdGTsIO` y acción `formularios`; 16 `target="_blank"` con rel; 1 JSON-LD válido (WebSite/Organización); 3 scripts inline ejecutables (2 con hash de CSP + script de Cloudflare de 1097 B fuera de CSP, K-02); 1 `<style>` inline con hash. | con hallazgos (compartidos) |
| https://www.siglo21sur.com/carreras/escribania | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-02 (informativo); K-01, K-02, K-03 y SH-01 (ya conocidos) | 0 `<form>` en SSR (formularios diferidos por `DeferredEnrollmentForm`); 3 JSON-LD válidos (WebSite/Organización, Course, BreadcrumbList); 4 scripts inline ejecutables (3 con hash + Cloudflare fuera de CSP); 16 `target="_blank"` con rel; canonical correcto; falta `og:type`. | con hallazgos (informativos/compartidos) |
| https://www.siglo21sur.com/carreras/licenciatura-en-ciencias-de-datos | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-02 (informativo); K-01, K-02, K-03 y SH-01 (ya conocidos) | Mismo patrón que la anterior: 0 `<form>` en SSR, 3 JSON-LD válidos, 3 scripts inline propios con hash + Cloudflare fuera de CSP, 16 `target="_blank"` con rel, canonical correcto, falta `og:type`. | con hallazgos (informativos/compartidos) |
| https://www.siglo21sur.com/carreras/licenciatura-en-administracion-hotelera | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-02 (informativo); K-01, K-02, K-03 y SH-01 (ya conocidos) | Mismo patrón: 0 `<form>` en SSR, 3 JSON-LD válidos, scripts propios hasheados + Cloudflare fuera de CSP, 16 `target="_blank"` con rel, canonical correcto, falta `og:type`. | con hallazgos (informativos/compartidos) |
| https://www.siglo21sur.com/carreras/licenciatura-en-relaciones-publicas-e-institucionales | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-02 (informativo); K-01, K-02, K-03 y SH-01 (ya conocidos) | Mismo patrón: 0 `<form>` en SSR, 3 JSON-LD válidos, scripts propios hasheados + Cloudflare fuera de CSP, 16 `target="_blank"` con rel, canonical correcto, falta `og:type`. | con hallazgos (informativos/compartidos) |
| https://www.siglo21sur.com/carreras/profesorado-universitario-para-nivel-secundario-y-superior-ccc | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-02 (informativo); K-01, K-02, K-03 y SH-01 (ya conocidos) | Mismo patrón: 0 `<form>` en SSR, 3 JSON-LD válidos, scripts propios hasheados + Cloudflare fuera de CSP, 16 `target="_blank"` con rel, canonical correcto, falta `og:type`. | con hallazgos (informativos/compartidos) |
| https://www.siglo21sur.com/carreras/tecnicatura-en-hidrocarburos-y-geociencias | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-02 (informativo); K-01, K-02, K-03 y SH-01 (ya conocidos) | Mismo patrón: 0 `<form>` en SSR, 3 JSON-LD válidos, scripts propios hasheados + Cloudflare fuera de CSP, 16 `target="_blank"` con rel, canonical correcto, falta `og:type`. | con hallazgos (informativos/compartidos) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-data-science | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-02 (informativo); K-01, K-02, K-03 y SH-01 (ya conocidos) | 1 `<form noValidate>` de «Inscripción rápida» (Teclab) con 4 inputs (Nombre, Apellido, Mail, Teléfono; `maxLength` 60/60/254/30), sin `action`/`method`/`name` ni ocultos; Turnstile al primer envío con site key pública y acción `formularios`; 3 JSON-LD válidos; scripts propios hasheados + Cloudflare fuera de CSP; 17 `target="_blank"` con rel; canonical correcto; falta `og:type`. | con hallazgos (informativos/compartidos) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-gestion-agraria | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-02 (informativo); K-01, K-02, K-03 y SH-01 (ya conocidos) | Mismo formulario «Inscripción rápida» sin `action`/`method`/`name` ni ocultos; 4 inputs; Turnstile con site key pública y acción `formularios`; 3 JSON-LD válidos; scripts propios hasheados + Cloudflare fuera de CSP; 17 `target="_blank"` con rel; canonical correcto; falta `og:type`. | con hallazgos (informativos/compartidos) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-higiene-y-seguridad-en-el-trabajo | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-02 (informativo); K-01, K-02, K-03 y SH-01 (ya conocidos) | Mismo formulario «Inscripción rápida» sin `action`/`method`/`name` ni ocultos; 4 inputs; Turnstile con site key pública y acción `formularios`; 3 JSON-LD válidos; scripts propios hasheados + Cloudflare fuera de CSP; 16 `target="_blank"` con rel; canonical correcto; falta `og:type`. | con hallazgos (informativos/compartidos) |
| https://www.siglo21sur.com/clases-apoyo/matematica | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-01 (informativo, potencial en D1); H-03 (informativo, ya conocido el patrón); K-01, K-02 y K-03 (ya conocidos) | 0 `<form>` en SSR (ReservaClase es isla); 3 JSON-LD válidos (WebSite/Organización, Service, BreadcrumbList); `descripcion` y `texto_seo` de D1 pasan por `sanitizeContent` en servidor (`cloudflare/src/datos/materias.ts:44-59`); 3 scripts inline ejecutables (2 con hash + Cloudflare fuera de CSP); 1 `<style>` con hash; 15 `target="_blank"` con rel; canonical correcto, pero `og:url` apunta a la home y `og:title`/`og:description`/`og:image` son los de portada (H-03). | con hallazgos (informativos/compartidos) |
| https://www.siglo21sur.com/novedades/articulo/tecnicaturas-pregrado-dos-tres-anos | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H-01 y H-02 (informativos); K-01, K-02 y K-03 (ya conocidos) | Contenido de D1 saneado en servidor (`cloudflare/src/pages/novedades/articulo/[slug].astro:43`) y renderizado con `dangerouslySetInnerHTML` (`cloudflare/src/entrega/PaginaArticulo.tsx:36`); 0 `<form>`; 3 JSON-LD válidos (WebSite/Organización, BlogPosting, BreadcrumbList) escapados con `jsonLdScript`; 3 scripts inline ejecutables (2 con hash + Cloudflare fuera de CSP); 1 `<style>` con hash; 17 `target="_blank"` con rel; canonical correcto; faltan `og:type` y `og:url`, y `og:image` sale duplicado (H-02). | con hallazgos (informativos/compartidos) |

> **Nota de conteo:** H-01, H-02 y H-03 son informativos nuevos o nuevos para estas URLs. K-01, K-02, K-03 y SH-01 son hallazgos compartidos ya reportados en otras partes de esta misma auditoría y **no se cuentan como nuevos** en esta parte.

## Hallazgos

No se encontraron hallazgos de seguridad de severidad **crítica, alta, media ni baja** nuevos en las 12 URLs. Los controles de cabeceras, CSP con hashes, saneamiento de contenido de D1, JSON-LD, validación y manejo de errores de los endpoints e inexistencia de secretos se verificaron conformes en el alcance pasivo. Se registran tres observaciones informativas propias y los hallazgos compartidos ya conocidos.

### H-01 — `sanitizeContent` conserva valores de `target` distintos de `_blank` — informativo — nuevo

- **URL(s):** `https://www.siglo21sur.com/novedades/articulo/tecnicaturas-pregrado-dos-tres-anos` (contenido de D1) y `https://www.siglo21sur.com/clases-apoyo/matematica` (descripciones y `texto_seo` de D1); aplica a cualquier contenido que use `sanitizeContent`.
- **Evidencia concreta:**
  - `lib/sanitize-content.ts:19` permite `target` en `a`, y `lib/sanitize-content.ts:57-65` hace `...attribs` seguido de `...(attribs.target === '_blank' ? { target: '_blank' } : {})`, de modo que el `target` original ya quedó copiado y el condicional no lo restringe.
  - Ejecutando el módulo real con Node: `<a href="https://x.com" target="_top">x</a>` devuelve `<a href="https://x.com" target="_top" rel="noopener noreferrer">x</a>`; en cambio `<a href="javascript:alert(1)">` queda sin `href` y `<script>`/`<iframe>` se eliminan.
  - En el HTML servido de las 12 URLs todos los `target` observados son `_blank` con `rel`; la condición no se manifiesta en el contenido actual, pero el código no cumple la restricción que sugiere su `transformTags`.
- **Causa probable:** el spread de `attribs` conserva `target` antes de la comprobación; `allowedAttributes.a` lo admite.
- **Impacto:** no habilita XSS ni filtra datos; `rel="noopener noreferrer"` se fuerza siempre y `frame-ancestors 'none'` impide embeber el sitio. Solo permitiría otros destinos de navegación (`_top`, `_parent`, nombres de ventana) si el contenido de D1 los incluyera: defensa en profundidad.
- **Arreglo mínimo sugerido:** en `transformTags.a`, separar `const { target, ...resto } = attribs` y devolver `...(target === '_blank' ? { target: '_blank' } : {})`; agregar un caso a los tests del saneador.
- **Estado:** nuevo (no figura en `docs/seguridad.md` ni en `docs/auditoria-2026-09-05.md`; no fue reportado por las partes 02 a 10 de esta serie).

### H-02 — Metadatos sociales incompletos o duplicados en fichas y artículo — informativo (no seguridad) — nuevo para estas URLs / patrón ya reportado en la serie

- **URL(s):** las 9 fichas de carrera de esta parte (filas 2 a 10) no emiten `<meta property="og:type">`; `https://www.siglo21sur.com/novedades/articulo/tecnicaturas-pregrado-dos-tres-anos` no emite `og:type` ni `og:url` y repite dos veces el mismo `og:image`.
- **Evidencia concreta:**
  - HTML servido: en las 9 fichas hay `og:title`, `og:description`, `og:url` (coincide con canonical) y `og:image`, pero ningún `og:type`; en el artículo no hay `og:type` ni `og:url`, y aparecen dos `<meta property="og:image">` idénticas (`.../imagenes/novedades/tecnicaturas-pregrado-dos-tres-anos.jpg`).
  - Código: `cloudflare/src/pages/carreras/[slug].astro:68` pasa `og={{ tipo: '', ... }}`; `cloudflare/src/pages/novedades/articulo/[slug].astro:70-71` pasa `tipo: undefined` y no pasa `url`, además de `imagen` e `imagenes` con la misma URL; `cloudflare/src/layouts/Sitio.astro:89` reemplaza los valores por defecto cuando existe `og`, y las líneas `214-222` omiten valores vacíos y emiten cada `imagenes` como `og:image`.
- **Causa probable:** valores por defecto del layout pisados por un objeto `og` parcial; URL de imagen incluida por los dos campos del artículo.
- **Impacto:** vista previa social incompleta o duplicada (SEO/redes). No es un riesgo de seguridad; canonical, robots, CSP y saneamiento están correctos.
- **Arreglo mínimo sugerido:** completar `tipo: 'website'` en las fichas y `tipo: 'article'` más `url: shareUrl` en el artículo; evitar cargar la misma imagen en `imagen` e `imagenes`; o hacer que `Sitio.astro` complete los valores ausentes.
- **Estado:** nuevo para estas URLs; mismo defecto de `og:type`/`og:url` reportado como H-01 en la parte 08 de esta serie (y patrón de `og` de portada en la parte 03). No se cuenta como nuevo hallazgo de seguridad.

### H-03 — `/clases-apoyo/matematica` publica Open Graph de la portada pese a tener canonical propio — informativo (no seguridad) — patrón ya conocido en la serie

- **URL(s):** `https://www.siglo21sur.com/clases-apoyo/matematica`.
- **Evidencia concreta:** el HTML servido tiene `<link rel="canonical" href="https://www.siglo21sur.com/clases-apoyo/matematica">` correcto, pero `<meta property="og:url" content="https://www.siglo21sur.com">` (portada), `<meta property="og:title" content="Universidad Siglo 21 | CAU Online">`, descripción genérica de portada e imagen `.../imagenes/og/default.jpg`. Código: `cloudflare/src/pages/clases-apoyo/[materia].astro:44-46` no pasa la prop `og` a `<Sitio>`, así que rige el objeto por defecto de `cloudflare/src/layouts/Sitio.astro:89-100`.
- **Causa probable:** la página de materia no declara `og` propio; hereda el fallback de portada.
- **Impacto:** la vista previa al compartir muestra otra URL/título/imagen que el canonical; no es un riesgo de seguridad. Mismo patrón ya reportado en la parte 03 para `/clases-apoyo/arte` y en la parte 05 para `/novedades/2`.
- **Arreglo mínimo sugerido:** pasar `og={{ tipo: 'website', titulo: tituloPagina, descripcion: descripcionPagina, url, imagen: { url: ogMateria } }}` en `clases-apoyo/[materia].astro`.
- **Estado:** ya conocido en la serie (parte 03); se documenta para esta URL.

### SH-01 — `/api/formularios` no rechaza pedidos cross-site y consume cuota antes de validar Turnstile — bajo — ya conocido (parte 06, H-01)

- **URL(s):** las 12 URLs cargan la analítica que permite disparar el endpoint desde el navegador; además envían a `/api/formularios` la home (fila 1), las fichas con «Inscripción rápida» (filas 8 a 10) y las que montan `DeferredEnrollmentForm`/`ReservaClase` (filas 2 a 7 y 11).
- **Evidencia concreta:** `cloudflare/src/api/formularios.ts:320-388` valida JSON, `kind`, token y payload, pero no llama a `esPedidoCrossSite` ni exige `Content-Type: application/json`; `comprobarEntradaFormulario` (`cloudflare/src/api/formularios.ts:362-368`, `cloudflare/src/datos/control.ts:56-63`) corre captcha y cuota 5/600 s por tipo e IP en paralelo, por lo que un token inválido igual consume cuota. Revisado por código, sin POST.
- **Causa probable:** el control cross-site se aplicó sólo a los endpoints de medición (`cloudflare/src/api/tracking.ts:39`, `cloudflare/src/api/alertas-analytics.ts:146`).
- **Impacto:** un tercero podría agotar desde el navegador de un visitante su cuota de 5 envíos por tipo cada 10 minutos y provocar llamadas a `siteverify` con tokens inválidos; no permite leer datos ni escribir filas sin un token Turnstile válido. Bajo.
- **Arreglo mínimo sugerido:** rechazar en `manejarFormulario`, antes de captcha y cuota, `sec-fetch-site: cross-site` reutilizando `esPedidoCrossSite`, y exigir `Content-Type: application/json` para el sobre; validar `Origin` contra el host cuando venga.
- **Estado:** ya conocido (parte 06, H-01 de esta serie); no se cuenta como nuevo ni se reprodujo con POST.

### K-01 — Los endpoints de medición aceptan pedidos sin `Sec-Fetch-Site` — bajo — ya conocido (parte 07, H-01)

- **URL(s):** las 12 (todas cargan la analítica que dispara `POST /api/alertas-analytics`; las fichas de carrera disparan además `POST /api/track-direct-open`).
- **Evidencia concreta:** `cloudflare/src/api/origen.ts:8-10` sólo rechaza `sec-fetch-site === 'cross-site'`; la ausencia de la cabecera se acepta. Se aplica en `cloudflare/src/api/tracking.ts:39` y `cloudflare/src/api/alertas-analytics.ts:146`.
- **Causa probable:** compatibilidad deliberada con clientes o pruebas sin cabeceras `Sec-Fetch-Site`.
- **Impacto:** un sitio de terceros podría hacer POST simples para inflar contadores agregados o disparar avisos, sujeto a cuota por IP; no lee respuestas (sin CORS) ni escribe leads. Bajo.
- **Arreglo mínimo sugerido:** rechazar cuando `Origin` o `Referer` sean de otro origen; aceptar sólo pedidos sin esas cabeceras cuando no haya `Sec-Fetch-Site`, documentándolo.
- **Estado:** ya conocido (parte 07 H-01 y parte 06 K-01); no se recalcula.

### K-02 — Script inline inyectado por el borde de Cloudflare queda fuera de la CSP por hashes — informativo — ya conocido (partes 05, 07, 08, 09 y 10)

- **URL(s):** las 12 URLs HTML.
- **Evidencia concreta:** al final del `<body>` de cada respuesta hay un `<script>` inline de 1097 B inyectado por Cloudflare con `window.__CF$cv$params={r:'<ray>',t:'...'}` que carga `/cdn-cgi/challenge-platform/scripts/jsd/main.js?ray=<ray>`. Su SHA-256 (variable por `r`; por ejemplo `043ibKMhQJb2R5qqcbi1oRawZmeYLs63A480FGqSKv4=` en la home observada) no está entre los 9 hashes de la CSP (8 en `script-src` + 1 en `style-src`). En cambio, todos los scripts inline propios de Astro y de la aplicación (2 a 3 por página, según la página) y el único `<style>` inline de cada página coinciden con los hashes de la CSP. No hay `'unsafe-inline'` en `script-src`.
- **Causa probable:** inyección automática de JavaScript Detections/Challenge de Cloudflare en el borde, posterior a la generación de hashes del build de Astro (`cloudflare/astro.config.mjs:72-99`; `cloudflare/src/entrega/cabeceras.ts:117-126` conserva la CSP de Astro).
- **Impacto:** no es una vulnerabilidad; la CSP bloquea correctamente el script no autorizado. Efecto operativo: la detección JS del proveedor no se ejecuta y queda una violación de CSP en consola; no se observó en navegador real.
- **Arreglo mínimo sugerido:** si se necesita esa función, coordinarla con la CSP (nonce/ajuste del borde) sin agregar `'unsafe-inline'`; si no, desactivar la inyección en la zona o dejar constancia en `docs/seguridad.md`.
- **Estado:** ya conocido (parte 05 y H1/H-02/K-02 de las partes 07 a 10); no se cuenta como nuevo.

### K-03 — Comentarios de CSP describen un `<meta>` que no se emite — informativo — ya conocido (partes 06, 07 y 08)

- **URL(s):** las 12.
- **Evidencia concreta:** no existe `<meta http-equiv="Content-Security-Policy">` en ninguna de las 12 respuestas; la CSP efectiva, con los hashes, viaja en la cabecera HTTP `content-security-policy` conservada por `aplicarCabeceras` (`cloudflare/src/entrega/cabeceras.ts:117-126`). Los comentarios de `cloudflare/src/entrega/cabeceras.ts:16-17` y `cloudflare/astro.config.mjs:72-75` dicen que en HTML rige un `<meta>` de Astro.
- **Causa probable:** comentarios desactualizados tras el cambio del 23/11/2026 que pasó a conservar la CSP de Astro en la cabecera.
- **Impacto:** ninguno hoy (la cabecera cubre HTML y no HTML y contiene los hashes); riesgo de mantenimiento si se confía en el comentario.
- **Arreglo mínimo sugerido:** actualizar ambos comentarios para indicar que la CSP con hashes se entrega en la cabecera HTTP.
- **Estado:** ya conocido (parte 07 H-03, parte 06 K-03 y parte 08 K-03); no se recalcula.

## Otras verificaciones sin hallazgos

- **Formularios (HTML y código):** home con buscador y dos formularios de lead; fichas 8 a 10 con «Inscripción rápida»; resto de fichas sin formulario en SSR porque `DeferredEnrollmentForm` carga el formulario al acercarse el hueco. Los formularios no tienen `action`, `method`, `name` ni campos ocultos; los inputs están limitados con `maxLength`; Turnstile se monta en el cliente con la site key pública en `<meta name="turnstile-site-key">` y acción `formularios`. El envío es por `fetch` JSON a `/api/formularios` (`components/carreras/formulario-rapido.tsx:63-81`, `components/formularios/formulario-lead.tsx:1139-1153`).
- **Endpoint `/api/formularios` (código y GET 405):** cuerpo máximo 64 KB (`cloudflare/src/api/cuerpo.ts`), JSON inválido responde 400, `kind` limitado a `consulta|faq|clase|precio`, token ≤ 4096, idempotencia UUID, Turnstile con `success === true`, `hostname` esperado y acción; cuota 5/10 min por IP (`cf-connecting-ip`, fallo cerrado a `unknown`); errores al cliente genéricos (400/403/413/429/500/503); sin stack traces ni SQL. El único GET observado devolvió 405 con `Allow: POST`, `Cache-Control: no-store` y `X-Robots-Tag: noindex`. Sin `TURNSTILE_SECRET_KEY` responde 503 (código, no verificado contra el secreto real).
- **Otros endpoints asociados (sólo lectura de código):** `/api/carreras-detalle` devuelve sólo campos públicos (`slides`, `plan_estudios`, `seccion_modalidad`, `seccion_duracion`, `descripcion`, `enfoque`; 96 carreras en el GET observado; sin precios ni datos privados), responde 502 genérico si un detalle es inválido y lleva `X-Robots-Tag: noindex`. `/api/track-click` y `/api/track-direct-open` sólo aceptan POST, cuerpo ≤ 4 KB, validación de `carrera` y cuota por IP hasheada; `/api/alertas-analytics` aplica allowlist de eventos y cuota. `/api/newsletter` y `/api/newsletter/baja` comparan `Bearer` en tiempo constante y validan UUID/token; no se llamaron.
- **Contenido de D1 en novedades:** `cloudflare/src/pages/novedades/articulo/[slug].astro:43` sanea con `sanitizeContent` antes de renderizar en `PaginaArticulo.tsx:36`; la proyección `publica` excluye el HTML crudo del payload de hidratación. El saneador elimina `<script>`, `<iframe>`, `<svg>`, `<style>`, `on*` y `javascript:`; los JSON-LD se serializan con `lib/json-ld.ts` (escapa `<`, U+2028 y U+2029).
- **Archivos JS referenciados:** el JS de `Sitio.astro` no tiene `sourceMappingURL` y su `.map` responde 404; no hay stack traces ni `__NEXT_DATA__` en el HTML.
- **Secretos:** no se encontraron `service_role`, `TURNSTILE_SECRET_KEY`, `CRON_SECRET`, `REVALIDATE_SECRET`, PAT `sbp_`, JWT `eyJ...` ni claves privadas. Los valores públicos observados son la site key de Turnstile `0x4AAAAAAFncCnVXxSdGTsIO`, el token de Cloudflare Web Analytics `28aced3641ba4a7d81cb1b8722ebb2f3` y `google-site-verification`, públicos por diseño.

## Limitaciones y URLs no verificadas

- No se ejecutó navegador real (Playwright): la coincidencia de hashes de scripts/estilos y el bloqueo del script de Cloudflare (K-02) se deducen del HTML servido y de la cabecera CSP; no se observó la consola del navegador.
- Sólo se hicieron GET pasivos; no se enviaron POST/PUT/DELETE, no se completaron formularios, no se probó Turnstile contra `siteverify`, no se probaron credenciales ni se hicieron ataques de disponibilidad. El comportamiento de los endpoints se evaluó por lectura de código; SH-01 y K-01 no se reprodujeron contra producción.
- No se ejecutaron `npm run check`, `npm audit`, `npm run build`, `npm run smoke` ni el `check` de `cloudflare/` (corresponde al coordinador). No se abrieron las versiones `.md` alternas ni assets externos.
- No se auditó el WAF ni la configuración de la zona de Cloudflare, los registros del Worker, los valores de secretos/bindings ni filas de D1; el acceso a D1 se limitó a lo servido por las páginas y por `/api/carreras-detalle`.
- El árbol de trabajo ya tenía archivos modificados/sin seguimiento ajenos a esta auditoría (`.claude/skills/*`, `PENDIENTES.md`, `docs/novedades/siglo21-*.html`, `referencias/2026-12-16-*.md`); no se tocaron. La única escritura propia fue este informe.
- **URLs no verificadas:** ninguna. Las 12 URLs asignadas respondieron HTTP 200 y fueron revisadas; no hubo bloqueos ni reintentos.
