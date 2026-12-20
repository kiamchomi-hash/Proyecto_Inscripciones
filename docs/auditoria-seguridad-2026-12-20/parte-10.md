# Auditoría de seguridad de páginas publicadas — parte 10/10

**Fecha:** 2026-12-20  
**Alcance:** 11 URLs públicas asignadas (fichas de carrera, clases de apoyo y un artículo de novedades). Revisión pasiva/read-only: GET/HEAD contra producción, lectura de HTML servido y del código local. No se enviaron formularios, no se probaron credenciales, no se escribió en D1 ni se modificó configuración.

**Contraste de cabeceras:** todas las URLs HTML cumplen lo esperado en `lib/vigilancia-esperado.ts` (`CABECERAS_ESPERADAS`, `HSTS_ESPERADO`) y lo definido en `cloudflare/src/entrega/cabeceras.ts` (`CABECERAS_SEGURIDAD`, `aplicarCabeceras`):
- `Content-Security-Policy`: `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`, `script-src` con hashes (sin `'unsafe-inline'`), `style-src` con hash + `style-src-attr 'unsafe-inline'`.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- `X-Frame-Options: DENY`
- `Link`: `<ruta>.md; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"`
- `Cache-Control: public, max-age=0, must-revalidate`
- `X-Robots-Tag`: ausente en páginas públicas indexables (correcto según `robotsDeRuta`), sin `<meta name="robots" content="noindex">`.

## Tabla por URL

| URL | HTTP | Headers OK / faltantes | Hallazgos (severidad) | Evidencia | Estado |
|---|---|---|---|---|---|
| https://www.siglo21sur.com/carreras/abogacia | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | HTML con 4 scripts inline; 3 coinciden con hashes de la CSP; 1 (`window.__CF$cv$params`, 1097 B) no coincide. 3 bloques JSON-LD válidos. 0 formularios en HTML (isla diferida). 16 `target="_blank"` todos con `rel=noopener/noreferrer`. Canonical auto-referenciante. | con hallazgos |
| https://www.siglo21sur.com/carreras/licenciatura-en-inteligencia-artificial-y-robotica | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | Mismo patrón de scripts inline/hashes que la anterior; JSON-LD válido; sin `on*`, sin `http://` de recursos, sin `javascript:`, sin secretos; canonical correcto. | con hallazgos |
| https://www.siglo21sur.com/carreras/licenciatura-en-gestion-turistica | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | Igual patrón: 3 scripts inline cubiertos por hash + script de borde fuera de CSP; JSON-LD válido; 0 formularios; enlaces externos solo `https://wa.me`, Facebook e Instagram; canonical correcto. | con hallazgos |
| https://www.siglo21sur.com/carreras/licenciatura-en-publicidad | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | Igual patrón de scripts/hashes; JSON-LD válido; sin campos ocultos ni formularios en HTML inicial; canonical correcto. | con hallazgos |
| https://www.siglo21sur.com/carreras/licenciatura-en-psicopedagogia-ccc | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | Igual patrón de scripts/hashes; JSON-LD válido; contenido de D1 escapado; canonical correcto. | con hallazgos |
| https://www.siglo21sur.com/carreras/tecnicatura-en-recursos-turisticos | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | Igual patrón de scripts/hashes; JSON-LD válido; sin formularios en HTML inicial; canonical correcto. | con hallazgos |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-programacion | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | Igual patrón de scripts/hashes. 1 `<form noValidate>` de «Inscripción rápida» (Teclab): inputs Nombre, Apellido, Mail, Teléfono (maxLength 60/60/254/30), sin `action`/`method`, sin ocultos; envío por JS a `/api/formularios` con token Turnstile invisible (site key pública en `<meta name="turnstile-site-key">`). 17 `target="_blank"` todos con rel. Canonical correcto. | con hallazgos |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-seguros | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | Igual patrón de scripts/hashes; mismo formulario «Inscripción rápida» sin `action`/ocultos; JSON-LD válido; canonical correcto. | con hallazgos |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-gestion-de-proyectos-mineros | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | Igual patrón de scripts/hashes; mismo formulario «Inscripción rápida» sin `action`/ocultos; JSON-LD válido; canonical correcto. | con hallazgos |
| https://www.siglo21sur.com/clases-apoyo/lengua | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | Igual patrón de scripts/hashes. Sin formulario en HTML (isla de reserva). 3 bloques JSON-LD (WebSite/Organization, Service, BreadcrumbList) válidos. `texto_seo` y descripción saneados en servidor (`sanitizeContent`). Únicos `http://` son `xmlns` de SVG. Único `<style>` coincide con hash de CSP. Canonical correcto. | con hallazgos |
| https://www.siglo21sur.com/novedades/articulo/carreras-de-grado-a-distancia | 200 | OK: CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, Link, Cache-Control. Faltantes: ninguno. | H1 (baja) | Igual patrón de scripts/hashes. Contenido de D1 pasa por `sanitizeContent`: tags observados `p,strong,h2,ul,li,div,table,thead,tr,th,tbody,td,mark,a`; atributos solo `class,href,rel,target`; `rel="noopener noreferrer"` forzado; sin `on*`, sin `javascript:`, sin `http://`. JSON-LD BlogPosting/BreadcrumbList válidos y escapados con `jsonLdScript`. Canonical correcto. | con hallazgos |

## Hallazgos

### H1 — Script inline inyectado por el borde de Cloudflare queda fuera de la CSP por hashes — severidad baja (nuevo)

- **URL(s):** las 11 URLs auditadas (todas las respuestas HTML servidas por el Worker a través de Cloudflare).
- **Evidencia concreta:**
  - En el HTML servido aparece, al final del `<body>`, un `<script>` inline de 1097 bytes con `window.__CF$cv$params={r:'…',t:'…'}` y carga de `/cdn-cgi/challenge-platform/scripts/jsd/main.js`. El valor de `r` cambia en cada pedido (por ejemplo `a6cd2e6d7996b41f` y `a6cd2e6e49d6b41f` en dos GET consecutivos), por lo que su `sha256` también cambia.
  - La cabecera CSP de esas páginas trae 9 hashes (`8` en `script-src` + `1` en `style-src`). Se calculó el `sha256` de cada script inline servido: los 3 scripts generados por Astro coinciden con hashes de la CSP; el script de `challenge-platform` no coincide con ninguno (ejemplos observados: `sha256-2pG814GWv59ASUfD32qk40SzW4810qwYfploW8oh9hw=` en `/carreras/abogacia`, `sha256-fbtkGritUdNa+km1jLTi8LUS3cxvUSnOqTKewvcnyBY=` en `/clases-apoyo/lengua`). No hay `nonce` ni `'unsafe-inline'` en `script-src`.
  - Código: `cloudflare/src/entrega/cabeceras.ts:121-125` conserva la CSP que genera Astro (`cloudflare/astro.config.mjs:72-99`, hashes fijados en build); `cloudflare/src/layouts/Sitio.astro:241-301` genera los scripts/hashes propios. El script de Cloudflare se añade después, en el borde, y el hash estático no puede cubrirlo.
- **Causa probable:** inyección de script de detección/desafío de Cloudflare (challenge-platform) posterior a la respuesta del Worker; la CSP por hashes de Astro no contempla scripts inyectados dinámicamente por el proveedor.
- **Impacto:** no es una vulnerabilidad explotable. En el navegador ese script se bloquea por CSP (ruido de violaciones en consola) y la capa de detección JS de Cloudflare no llega a ejecutarse como defensa en profundidad.
- **Arreglo mínimo sugerido:** decidir si se necesita esa inyección: (a) si no, desactivar en Cloudflare la función que la inyecta para este dominio; (b) si sí, coordinar nonce/ajuste de CSP o permitir el script por origen según documentación de Cloudflare, y verificarlo en un navegador real. Como mínimo documentarlo en `docs/seguridad.md`.
- **Estado:** nuevo (no figura en `docs/seguridad.md` ni en `docs/auditoria-2026-09-05.md`).

### Otras verificaciones sin hallazgos

- **Endpoints asociados:**
  - `cloudflare/src/api/formularios.ts` + `cloudflare/src/pages/api/formularios.ts`: valida sobre JSON acotado (64 KB, `leerJsonAcotado`), solo `kind` en `consulta|faq|clase|precio`, rechaza JSON mal formado con 400; aplica Turnstile (`verificarTurnstile` con `success===true`, hostname esperado y acción `formularios`) y cuota 5/10 min por IP hasheada (`comprobarEntradaFormulario`, `consumirCupoFormulario`); IP tomada de `cf-connecting-ip` con fallo cerrado (`ip.ts`); errores al cliente genéricos sin filtrar internos; idempotencia por UUID; GET/devuelve 405 con `X-Robots-Tag: noindex`.
  - `cloudflare/src/api/carreras-detalle.ts` + página API: solo GET (405 para otros), proyección pública sin precios, 502 sin datos de fila si el detalle es inválido, `X-Robots-Tag: noindex` y mismas cabeceras de seguridad.
  - `cloudflare/src/api/tracking.ts` + `track-click`/`track-direct-open`: solo POST, rechazo cross-site por `Sec-Fetch-Site`, cuerpo acotado 4 KB, validación de carrera, cuota y sin registro de IP/carrera en logs.
- **HTML:** sin atributos `on*`, sin `javascript:`, sin `http://` en recursos (solo `xmlns` SVG), sin `target="_blank"` sin `rel`, sin mapas de fuente ni stack traces expuestos (falso positivo del regex inicial: `.map(` y `console.error` de JS de Astro), JSON-LD válidos y escapados con `lib/json-ld.ts`, sin tokens/servicios secretos (la site key de Turnstile y el token RUM de Cloudflare son públicos por diseño). Sin discrepancias canonical/robots.

## Limitaciones y URLs no verificadas

- No se ejecutó navegador real (Playwright) para confirmar en consola que la CSP bloquea el script de Cloudflare; H1 se basa en el HTML servido, la cabecera CSP y el cálculo de hashes.
- No se probaron envíos de formularios ni métodos distintos de GET (por restricción del encargo); la revisión de `/api/formularios` es de código y del GET 405 observado.
- No se llamó a endpoints que escriben ni se inspeccionaron datos en D1; no se verificó el estado de los bindings/secretos del Worker más allá de lo observable en el HTML (presencia de site key y ausencia de modo demo).
- No se auditó `/api/estado` (fuera de las URLs asignadas; un GET devolvió 503 `{"ok":false}`).
- **URLs no verificadas:** ninguna de las 11 asignadas; todas respondieron HTTP 200 y fueron analizadas. Solo se registra H1 como hallazgo abierto.
