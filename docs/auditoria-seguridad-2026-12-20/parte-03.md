# Auditoría de seguridad de páginas publicadas — parte 3 de 10

**Fecha:** 2026-12-20
**Alcance:** 12 URLs públicas asignadas (indexadas en Search Console), verificadas con GET HTTPS real contra `https://www.siglo21sur.com` y revisión estática del código que las sirve y de los endpoints asociados. Auditoría pasiva/read-only: sólo GET, sin POST ni envío de formularios, sin fuzzing, sin escrituras en D1, sin cambios de configuración ni de código.
**Referencias de contraste:** `lib/vigilancia-esperado.ts`, `cloudflare/src/entrega/cabeceras.ts`, `cloudflare/astro.config.mjs`, `docs/seguridad.md` y `docs/auditoria-2026-09-05.md`.

## Cabeceras observadas (idénticas en las 12 URLs)

Todas las respuestas fueron **HTTP 200** con `content-type: text/html`, `cache-control: public, max-age=0, must-revalidate` y `cloudflare-cdn-cache-control: public, max-age=300, stale-while-revalidate=3600`. Presentes y conformes con lo esperado:

- `Content-Security-Policy`: `default-src 'self'`; `script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com` más hashes SHA-256 (sin `'unsafe-inline'` para scripts); `style-src 'self'` más hash; `style-src-attr 'unsafe-inline'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'`; `upgrade-insecure-requests`; `frame-src` restringido a Turnstile, Google y YouTube-nocookie.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- `X-Frame-Options: DENY` (además de `frame-ancestors 'none'`)
- `Link`: `</llms.txt>; rel="describedby"` en las 12; `rel="alternate"; type="text/markdown"` además en las 9 fichas de carrera, `/clases-apoyo/arte` y el artículo de novedades. `/teclab/test-vocacional` no tiene versión markdown declarada en `VERSION_MARKDOWN` (`cloudflare/src/entrega/cabeceras.ts:60-66`), lo que no es un requisito de seguridad.

No se esperaba `X-Robots-Tag` en estas rutas (`robotsDeRuta` sólo lo aplica a 404, `/api/*`, `/imagenes` e inscripciones; `cloudflare/src/entrega/cabeceras.ts:98-104`) y no está presente. Las 12 son indexables, con `robots` meta ausente y canonical correcto. El `Cache-Control` observado no coincide con el fallback `no-store` de `aplicarCabeceras` porque la respuesta ya trae un valor público; se trata de HTML público sin datos personalizados ni cookies, no de un problema de seguridad.

## Tabla por URL

| URL | HTTP | Cabeceras OK / faltantes | Hallazgos (severidad) | Evidencia | Estado |
|---|---|---|---|---|---|
| https://www.siglo21sur.com/teclab/test-vocacional | 200 | Todas las esperadas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global); metadatos sociales `og:url`/`og:title` de portada | `link rel="canonical"` a `/teclab/test-vocacional` vs `<meta property="og:url" content="https://www.siglo21sur.com">` y `og:title` «Universidad Siglo 21 \| CAU Online»; fuentes/activos sólo HTTPS; sin formularios ni `on*`; JSON-LD base escapado | con hallazgos (informativos) |
| https://www.siglo21sur.com/carreras/licenciatura-en-administracion | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | Canonical y `og:url` coinciden; JSON-LD `Course` y `BreadcrumbList` escapados con `jsonLdScript`; formulario diferido no viene en HTML; sin `on*`/`javascript:` | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/licenciatura-en-informatica | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | Canonical y `og:url` coinciden; JSON-LD válido; `referencia` externa con `rel`; sin secretos ni errores | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/licenciatura-en-gestion-deportiva | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | Canonical y `og:url` coinciden; JSON-LD válido; formulario diferido; sin `http://` salvo namespace SVG | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/licenciatura-en-gerontologia-ccc | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | Canonical y `og:url` coinciden; JSON-LD válido; sin formulario en HTML inicial ni campos ocultos | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/procurador | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | Canonical correcto (`.../procurador`); JSON-LD `Course`/`BreadcrumbList`; sin secretos ni stack traces | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/tecnicatura-en-direccion-de-equipos-de-venta | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | Canonical y `og:url` coinciden; JSON-LD válido; `target="_blank"` siempre con `rel="noopener ..."` | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-redes-informaticas | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | Ficha Teclab: `<form noValidate="">` sin `action`/`method` ni inputs ocultos; site key pública Turnstile en `<meta>`; enlace a `tusestudiosprevios.21.edu.ar` con `target="_blank" rel="noopener nofollow"`; JSON-LD `Course` válido | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-gestion-hotelera | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | Ficha Teclab: formulario rápido sin campos ocultos (`nombre`, `apellido`, `email`, `teléfono` con `maxLength`); site key pública Turnstile; JSON-LD válido | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-desarrollo-de-videojuegos | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | Ficha Teclab: formulario rápido sin `action`/`method` ni campos ocultos; Turnstile se monta al enviar (`components/carreras/formulario-rapido.tsx:175-184`); canonical/og:url coinciden | con hallazgos (informativo) |
| https://www.siglo21sur.com/clases-apoyo/arte | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global); metadatos sociales `og:url`/`og:title` de portada | Canonical a `/clases-apoyo/arte` vs `og:url` home y `og:title` por defecto; HTML con HTML de D1 ya saneado en servidor (`cloudflare/src/datos/materias.ts:44-59`), JSON-LD `Service`/`BreadcrumbList` escapado; sin formulario nativo ni campos sensibles | con hallazgos (informativos) |
| https://www.siglo21sur.com/novedades/articulo/que-hace-un-administrador-cloud | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global); falta `og:url` | Canonical correcto; `og:title` correcto pero sin `<meta property="og:url">`; cuerpo de D1 sanitizado con `sanitizeContent` (`cloudflare/src/pages/novedades/articulo/[slug].astro:43`), JSON-LD `BlogPosting`/`BreadcrumbList` escapado; sin enlaces peligrosos ni recursos externos | con hallazgos (informativos) |

## Hallazgos

**Conteo:** crítico 0 · alto 0 · medio 0 · bajo 0 · informativo 2 (ambos nuevos). No se encontraron vulnerabilidades explotables en estas 12 URLs.

### 1. Script inline inyectado por Cloudflare sin hash en la CSP — informativo, nuevo

- **URL(s):** las 12 URLs auditadas (presente en todas las respuestas HTML).
- **Evidencia:** cada HTML incluye al final un `<script>` inline de 1097 bytes con la forma `(function(){function c(){var b=a.contentDocument...d.innerHTML=\"window.__CF$cv$params={r:'...',t:'...'};...` (inyectado por el borde de Cloudflare, no está en el repositorio). La cabecera `Content-Security-Policy` enumera hashes `'sha256-...'` de los scripts de Astro, pero el hash SHA-256 de ese script (varía por petición por `r`/`t`) no está en la lista y `script-src` no incluye `'unsafe-inline'`. La CSP de HTML se genera con hashes en build (`cloudflare/astro.config.mjs:72-108`) y la cabecera conserva la generada (`cloudflare/src/entrega/cabeceras.ts:121-125`).
- **Causa probable:** función de detección de bots/JS challenge de Cloudflare que inserta un script inline en el HTML sin coordinarse con la CSP por hashes.
- **Impacto:** no es una vulnerabilidad; el navegador debería bloquear el script, por lo que la CSP sigue siendo restrictiva. Como efecto funcional, la detección de Cloudflare podría no ejecutarse y dejar un error de CSP en consola. No se observó en navegador en esta auditoría.
- **Arreglo mínimo sugerido:** no relajar `script-src` con `'unsafe-inline'`. Si se necesita esa función de Cloudflare, desactivar la inyección automática o configurar nonce/CSP compatible desde Cloudflare; si no se necesita, dejarla bloqueada y verificarlo en consola de navegador.

### 2. Metadatos sociales `og:url`/`og:title` de portada o ausentes — informativo, nuevo

- **URL(s):** `/teclab/test-vocacional`, `/clases-apoyo/arte`, `/novedades/articulo/que-hace-un-administrador-cloud`.
- **Evidencia:** en `/teclab/test-vocacional` y `/clases-apoyo/arte` el canonical es propio, pero `<meta property="og:url" content="https://www.siglo21sur.com">` y `og:title` es «Universidad Siglo 21 | CAU Online» (valores por defecto de `Sitio.astro:85-106`), porque `teclab/test-vocacional.astro:10-12` y `clases-apoyo/[materia].astro:44-46` no pasan `og`. En el artículo de novedades no existe `<meta property="og:url">`: `novedades/articulo/[slug].astro:68-72` pasa `og` sin `url` y el layout no lo completa con `canonical`.
- **Impacto:** inconsistencia de metadatos para compartir en redes; no es un riesgo de seguridad y no afecta canonical ni robots, que son correctos.
- **Arreglo mínimo sugerido:** pasar `og` con `url`, `titulo` y `descripcion` propios en esas tres páginas, o que `Sitio.astro` use `canonical` como `og:url` por defecto.

## Controles revisados sin hallazgo

- **Formularios de las fichas:** en las páginas Siglo 21 el formulario es diferido (`DeferredEnrollmentForm`, `components/carreras/deferred-enrollment-form.tsx`) y no viaja en el HTML inicial. En las fichas Teclab el formulario rápido renderizado en HTML (`components/carreras/formulario-rapido.tsx`) no tiene `action`/`method` ni `name` en los inputs, no incluye campos ocultos y no expone tokens; envía JSON a `/api/formularios` con `token` de Turnstile e idempotencia. El HTML sólo contiene `<meta name="turnstile-site-key" content="0x4AAAAAAFncCnVXxSdGTsIO">` y `turnstile-action`, que son públicos por diseño (`cloudflare/src/layouts/Sitio.astro:163-169,237-239`).
- **Endpoint `/api/formularios`:** `POST` exclusivo (405 para otros métodos, `cloudflare/src/pages/api/formularios.ts:8-20`); cuerpo acotado a 64 KB (`cloudflare/src/api/cuerpo.ts`), JSON malformado y sobres inválidos → 400, `kind` limitado a `consulta|faq|clase|precio`, captcha Turnstile con hostname/acción esperada (`cloudflare/src/api/turnstile.ts`, `cloudflare/src/api/runtime.ts:101-117`), cuota 5 solicitudes/10 min por tipo e IP confiable `cf-connecting-ip` con hash SHA-256 (`cloudflare/src/api/ip.ts`, `cloudflare/src/datos/control.ts:44-64`), sin secreto responde 503 y el modo demo/prueba local sólo se habilita con `APP_STAGE === 'local'` (`cloudflare/src/api/runtime.ts:101-108`). Error de base → 500 genérico y log sólo del nombre del error; no se filtran stack traces ni SQL (`cloudflare/src/api/formularios.ts:390-405`).
- **Otros endpoints asociados:** `/api/track-direct-open` y `/api/track-click` (`cloudflare/src/api/tracking.ts`) validan método, tamaño 4 KB, origen cross-site, IP confiable, cupo por IP y devuelven errores genéricos; `/api/carreras-detalle` (GET, 502 genérico y sin caché de error); `/api/alertas-analytics` usado por el test vocacional y las islas (`cloudflare/src/api/alertas-analytics.ts`) aplica allowlist por evento/campo, chequeo `sec-fetch-site`, cuerpo máximo 8 KB, cuota por IP y topes propios del embudo vocacional/Teclab (`cloudflare/src/datos/vocacional-embudo.ts`, `teclab-embudo.ts`); sin stack traces.
- **HTML servido:** sin handlers `on*`, sin `href="javascript:"`, sin recursos `http://` reales (la única aparición de `http://` es el namespace `http://www.w3.org/2000/svg`), sin `iframe`/`object`/`embed`, sin `<base>` ni meta refresh; todos los `target="_blank"` tienen `rel="noopener ..."`. No hay source maps ni stack traces en las respuestas. Se buscaron formatos de credenciales (`eyJ...`, `sk_...`, `sbp_...`, `ghp_...`, `BEGIN`, `TURNSTILE_SECRET`, `TELEGRAM_BOT_TOKEN`, `CRON_SECRET`, `REVALIDATE_SECRET`, `SUPABASE_SERVICE`) sin coincidencias; sólo aparecen la site key pública de Turnstile y el token público del beacon de Cloudflare Web Analytics.
- **JSON-LD:** todos los bloques presentes son JSON válido y se generan con `jsonLdScript` (`lib/json-ld.ts`), que escapa `<`, U+2028 y U+2029; no hay cierres de `</script>` en títulos ni descripciones provenientes de D1.
- **Contenido D1:** las novedades leen `publicada = 1` con consultas parametrizadas (`cloudflare/src/datos/novedades.ts:45-50`), el artículo sanea `contenido` con `sanitizeContent` (`lib/sanitize-content.ts`: whitelist de tags/atributos, esquemas `http/https/mailto/tel`, `rel="noopener noreferrer"` forzado en `a`) y pasa sólo campos públicos a la isla; las materias sanean `descripcion` y `texto_seo` en servidor antes de hidratar (`cloudflare/src/datos/materias.ts:23-59`). Las fichas de carrera proyectan columnas públicas explícitas, sin precios ni columnas privadas (`lib/datos/carrera-detalle.ts`, `cloudflare/src/datos/carreras.ts`).
- **Canonical/robots:** canonical coincide con la URL final en las 12; no hay `noindex` meta ni `X-Robots-Tag` en estas rutas públicas; títulos y JSON-LD corresponden a cada ficha/artículo.
- **Caché y sesión:** HTML público con `Cache-Control` y `cloudflare-cdn-cache-control` públicos; sin `Set-Cookie`, sin `Access-Control-Allow-Origin` y sin contenido personalizado en las páginas auditadas.

## Hallazgos previos contrastados ("ya conocido")

- JSON inválido en `/api/formularios` que devolvía 503: corregido a 400 (`cloudflare/src/api/formularios.ts:326-333`), ya documentado en `docs/seguridad.md:79-81` y `docs/auditoria-2026-09-05.md:60`.
- Modo `rate-limit-only` sin acotar a entorno local: corregido; exige `APP_STAGE === 'local'` y `FORMULARIOS_PRUEBA_LOCAL === '1'` (`cloudflare/src/api/runtime.ts:101-108`), ya documentado en `docs/seguridad.md:77,81`.
- Ausencia de `X-Frame-Options`: no es hallazgo porque `frame-ancestors 'none'` lo cubre (`docs/seguridad.md:34`); además hoy se envía `X-Frame-Options: DENY`.
- Sanitización de novedades y endurecimiento de CSP (`unsafe-inline` retirado en scripts) ya revisados en la bitácora (`docs/seguridad.md:321-325`); el comportamiento actual es coherente con lo documentado.
- No se observaron regresiones de los controles de autorización/panel eliminados; no hay rutas de administración en el alcance.

## Limitaciones y URLs no verificadas

- Sólo se hicieron GET pasivos a las 12 URLs asignadas; las 12 respondieron 200, por lo que no hubo URLs no verificadas por bloqueo. No se probaron HEAD/POST ni se enviaron formularios; no se interactuó con Turnstile.
- No se ejecutó JavaScript en navegador: el bloqueo del script inline de Cloudflare por CSP se deduce del HTML y de la cabecera, no se observó en consola ni en red.
- No se consultaron datos en D1 ni se verificaron permisos/roles; no se ejecutaron `npm run check`, `npm audit`, `smoke`, `build` ni pruebas (lo hace el coordinador).
- No se solicitaron en vivo las versiones `.md`, endpoints `/api/*` ni assets JS para inspeccionar source maps; se revisó su código y configuración en el repositorio. No se verificaron WAF, Bot Fight Mode, secretos ni configuración remota de Cloudflare.
- No se modificó código, configuración, D1 ni credenciales. La única escritura fue este informe: `docs/auditoria-seguridad-2026-12-20/parte-03.md`.
