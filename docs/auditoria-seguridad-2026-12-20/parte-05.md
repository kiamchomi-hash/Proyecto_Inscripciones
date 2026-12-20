# Auditoría de seguridad de páginas publicadas — parte 5 de 10

**Fecha:** 2026-12-20
**Alcance:** 12 URLs públicas asignadas (indexadas en Search Console), verificadas con GET HTTPS real contra `https://www.siglo21sur.com` y revisión estática del código que las sirve y de los endpoints asociados. Auditoría pasiva/read-only: sin POST, sin envío de formularios, sin fuzzing, sin escrituras en D1 ni cambios de configuración.
**Referencias de contraste:** `lib/vigilancia-esperado.ts` (cabeceras esperadas), `cloudflare/src/entrega/cabeceras.ts` (CSP y cabeceras globales), `docs/seguridad.md` y `docs/auditoria-2026-09-05.md` (hallazgos previos).

## Cabeceras observadas (idénticas en las 12 URLs)

Todas las URLs respondieron **HTTP 200** con `content-type: text/html`, `cache-control: public, max-age=0, must-revalidate` y `cloudflare-cdn-cache-control: public, max-age=300, stale-while-revalidate=3600`. Presentes y conformes con `lib/vigilancia-esperado.ts` y `cloudflare/src/entrega/cabeceras.ts`:

- `Content-Security-Policy`: `default-src 'self'`, `script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com` + hashes SHA-256 (sin `unsafe-inline` para scripts), `style-src 'self'` + hash, `style-src-attr 'unsafe-inline'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`, `frame-src` restringido a Turnstile, Google y YouTube-nocookie.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- `X-Frame-Options: DENY` (además de `frame-ancestors 'none'`)
- `Link: <ruta.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"`

No se esperaba `X-Robots-Tag` en estas rutas (sólo 404, `/api/*`, `/imagenes`, inscripciones; ver `robotsDeRuta` en `cloudflare/src/entrega/cabeceras.ts:98-104`) y efectivamente no está presente: todas son indexables, con canonical correcto.

## Tabla por URL

| URL | HTTP | Cabeceras OK / faltantes | Hallazgos | Evidencia | Estado |
|---|---|---|---|---|---|
| https://www.siglo21sur.com/contacto | 200 | Todas las esperadas OK; faltantes: ninguna | Informativo: `og:url`/`og:title` de portada difieren del canonical; script inline de Cloudflare sin hash en CSP (global a las 12) | `01.hdr`; HTML: `<link rel="canonical" href=".../contacto">` vs `<meta property="og:url" content="https://www.siglo21sur.com">`; formulario sin `action`/`method` ni campos ocultos, Turnstile `0x4AAAAAAFncCnVXxSdGTsIO` | con hallazgos (informativos) |
| https://www.siglo21sur.com/carreras/actuario | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | `02.hdr`; canonical y `og:url` coinciden; JSON-LD Course + BreadcrumbList válidos y escapados | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/licenciatura-en-bioinformatica | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | `03.hdr`; canonical correcto; JSON-LD válido | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/licenciatura-en-ciencia-politica-y-gobierno | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | `04.hdr`; canonical correcto; JSON-LD válido | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/licenciatura-en-antropologia-organizacional | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | `05.hdr`; canonical correcto; JSON-LD válido | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/tecnicatura-en-administracion-y-gestion-tributaria | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | `06.hdr`; canonical correcto; JSON-LD válido | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/tecnicatura-en-gestion-del-clima-laboral-de-la-organizacion | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | `07.hdr`; canonical correcto; JSON-LD válido | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-cloud-administration | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | `08.hdr`; formulario sin `action`/campos ocultos, Turnstile presente; enlace externo `tusestudiosprevios.21.edu.ar` con `rel="noopener nofollow"`; JSON-LD válido | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-periodismo-y-nuevas-tecnologias | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | `09.hdr`; formulario con Turnstile, sin campos ocultos; JSON-LD válido | con hallazgos (informativo) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-diseno-de-producto-digital | 200 | Todas OK; faltantes: ninguna | Informativo: script inline de Cloudflare sin hash en CSP (global) | `10.hdr`; formulario con Turnstile, sin campos ocultos; JSON-LD válido | con hallazgos (informativo) |
| https://www.siglo21sur.com/novedades/2 | 200 | Todas OK; faltantes: ninguna | Informativo: `og:url`/`og:title` de portada difieren del canonical; script inline de Cloudflare sin hash en CSP (global) | `11.hdr`; canonical `.../novedades/2` vs `og:url` home; listado renderiza títulos/extractos como texto (React) sin `dangerouslySetInnerHTML` | con hallazgos (informativos) |
| https://www.siglo21sur.com/novedades/articulo/que-hace-tecnico-redes-informaticas | 200 | Todas OK; faltantes: ninguna | Informativo: falta `og:url` en metadatos sociales; script inline de Cloudflare sin hash en CSP (global) | `12.hdr`; canonical correcto; cuerpo desde D1 ya sanitizado por `sanitizeContent` (`cloudflare/src/pages/novedades/articulo/[slug].astro:56`), JSON-LD BlogPosting/BreadcrumbList válidos con `jsonLdScript` | con hallazgos (informativos) |

## Hallazgos

No se encontraron hallazgos de severidad **crítica, alta, media ni baja** en estas 12 URLs.

### 1. Script inline inyectado por Cloudflare sin hash en la CSP — informativo, nuevo

- **URL(s):** las 12 URLs auditadas (aparece en todas las respuestas HTML).
- **Evidencia:** al final del `<body>`, el borde inserta un `<script>` inline con `(function(){function c(){...window.__CF$cv$params=...;var u='/cdn-cgi/challenge-platform/scripts/jsd/main.js?ray=...'...` (`01.html`, misma firma en los demás). La cabecera `Content-Security-Policy` de esas páginas enumera hashes `'sha256-...'` de los scripts de Astro, pero no incluye el hash de este script. Es inyectado por Cloudflare (no está en el código del repo; `cloudflare/src/entrega/cabeceras.ts:14-31` sí documenta que la CSP de HTML la genera Astro con hashes).
- **Causa probable:** función de detección de bots/JS challenge del proxy de Cloudflare que agrega un script inline en el HTML sin coordinar con la CSP por hashes generada por Astro.
- **Impacto:** no es una vulnerabilidad explotable; el script no tiene hash ni `'unsafe-inline'`, por lo que el navegador debería bloquearlo (no se ejecutó en navegador en esta auditoría). Del lado funcional, la detección de Cloudflare podría no estar ejecutándose; del lado de seguridad, la CSP sigue siendo restrictiva.
- **Arreglo mínimo sugerido:** si se requiere esa función de Cloudflare, desactivar la inyección de scripts (p. ej. Bot Fight Mode / JS Detections) o habilitar nonce/CSP compatible desde Cloudflare; no relajar `script-src` con `'unsafe-inline'`. Si no se necesita, dejarlo bloqueado es aceptable y conviene verificarlo en navegador para confirmar que no genera errores de consola solo.

### 2. Metadatos sociales (`og:url` / `og:title`) con valores de portada o ausentes — informativo, nuevo

- **URL(s):** `/contacto` (`01.html`), `/novedades/2` (`11.html`) y `/novedades/articulo/que-hace-tecnico-redes-informaticas` (`12.html`).
- **Evidencia:** en `/contacto` y `/novedades/2`, `<link rel="canonical">` apunta a la URL propia, pero `og:url` es `https://www.siglo21sur.com` y `og:title` es `Universidad Siglo 21 | CAU Online` (portada). En el artículo, no hay `<meta property="og:url">` (sí `og:title` correcto). Causa: `cloudflare/src/pages/contacto.astro:14-20` y `cloudflare/src/pages/novedades/[page].astro:18-23` no pasan `og` a `<Sitio>`; `novedades/articulo/[slug].astro:80-83` pasa `og` sin `url` y el layout no la completa.
- **Impacto:** inconsistencia de metadatos para compartir en redes; no es un riesgo de seguridad ni afecta canonical/robots (ambos correctos).
- **Arreglo mínimo sugerido:** pasar `og` con la URL y título propios en `/contacto`, `/novedades/[page]` y en el artículo (o que el layout use `canonical` como `og:url` por defecto).
- **Estado:** informativo, nuevo; fuera del alcance estricto de seguridad.

## Controles revisados sin hallazgo

- **Formularios (`/contacto` y fichas de carrera):** los formularios no tienen `action`/`method` ni campos ocultos; envían JSON por `fetch('/api/formularios', {method:'POST'})` con `kind`, `token` de Turnstile e idempotencia (`components/contacto/contacto-page.tsx:113-135`, `components/formularios/formulario-lead.tsx:1139-1153`). El HTML expone sólo la site key pública de Turnstile y su acción; no hay campos sensibles ni tokens. Validación de cliente y servidor; el servidor valida sobre con `kind` permitido, tope de cuerpo 64 KB, JSON malformado → 400, Turnstile (`siteverify` con hostname/acción esperada), cuota por IP 5/10 min por tipo y hash de IP, error de base → 500 genérico, sin filtrar stack traces (`cloudflare/src/api/formularios.ts:320-405`, `cloudflare/src/datos/control.ts`). `TURNSTILE_SECRET_KEY` no se expone; sin secreto responde 503.
- **Endpoints asociados:** `/api/carreras-detalle` (GET, 502 genérico), `/api/track-click` y `/api/track-direct-open` (POST, cheques cross-site, cuerpo acotado 4 KB, IP confiable `cf-connecting-ip`, cuota, errores genéricos) revisados en `cloudflare/src/api/carreras-detalle.ts`, `cloudflare/src/api/tracking.ts`, `cloudflare/src/api/cuerpo.ts`, `cloudflare/src/api/ip.ts`.
- **HTML servido:** sin `on*` handlers, sin `javascript:`, sin recursos `http://`, sin `target="_blank"` sin `noopener`/`noreferrer` (0 de 16-20 por página), sin source maps ni stack traces en respuestas, sin secretos (ni `sk-`, `eyJ`, `sbp_`, `AIza`, `service_role`, etc.); sólo aparecen el token público del beacon de Cloudflare Web Analytics y la site key pública de Turnstile.
- **JSON-LD:** bloques válidos en todas las fichas y el artículo; generados con `jsonLdScript` que escapa `<`, U+2028 y U+2029 (`lib/json-ld.ts`); no contienen secuencias de cierre de script.
- **Novedades desde D1:** el listado usa renderizado React de texto (títulos/extractos escapados) y el artículo sanitiza `contenido` con `sanitizeContent` (lista blanca de tags/atributos, esquemas `http/https/mailto/tel` y `rel="noopener noreferrer"` forzado en enlaces, `lib/sanitize-content.ts`); la página no pasa HTML crudo al payload de hidratación (`cloudflare/src/pages/novedades/articulo/[slug].astro:72`).
- **Canonical y robots:** las 12 páginas son indexables sin `noindex` indebido; canonical coincide con la URL final en todas (salvo los metadatos sociales del hallazgo 2, que no son canonical).
- **Caché:** HTML público con `Cache-Control: public, max-age=0, must-revalidate` y CDN 300 s; no hay contenido personalizado ni cookies de sesión en estas páginas.

## Hallazgos previos contrastados ("ya conocido")

- JSON inválido en `/api/formularios` que devolvía 503 → corregido a 400 (`cloudflare/src/api/formularios.ts:326-333`); ya documentado en `docs/seguridad.md:79-81` y `docs/auditoria-2026-09-05.md:60`.
- Modo `rate-limit-only` sin acotar a producción → corregido; en `cloudflare/src/api/runtime.ts` exige `APP_STAGE === 'local'` y `FORMULARIOS_PRUEBA_LOCAL === '1'`; ya documentado en `docs/seguridad.md:77,81`.
- Falta de `X-Frame-Options` no es hallazgo: lo cubre `frame-ancestors 'none'` (`docs/seguridad.md:34`); además hoy se envía `X-Frame-Options: DENY`.
- Sanitizador y CSP ya revisados en la bitácora; sin cambios adversos observados en estas páginas.

## Limitaciones y URLs no verificadas

- Sólo se hicieron GET/HEAD pasivos; no se enviaron formularios, no se probaron credenciales, no se interactuó con Turnstile ni se ejecutó JavaScript en navegador. El bloqueo del script inline de Cloudflare por CSP se deduce del contenido del HTML y de la cabecera, no se observó en consola de navegador.
- No se consultó D1 ni se verificaron permisos/roles; no se ejecutó `npm run check`, `npm audit`, `smoke` ni `build` (lo hace el coordinador).
- No se auditaron las versiones `.md`, `/api/*` en vivo (se revisó su código), ni rutas fuera de las 12 asignadas.
- No se verificó la entrega de notificaciones (outbox/colas) ni la configuración real de Cloudflare (WAF, Bot Fight Mode, secrets); la observación del script de `challenge-platform` sugiere una función de detección activa en el borde.
- Todas las URLs asignadas respondieron 200; no hubo URLs no verificadas por bloqueo. La URL de novedades artículo se verificó con su slug exacto proporcionado.
