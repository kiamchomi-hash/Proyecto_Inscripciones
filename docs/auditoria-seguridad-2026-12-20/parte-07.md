# Auditoría de seguridad de páginas publicadas — parte 7/10

**Fecha:** 2026-12-20
**Alcance:** 11 URLs públicas asignadas de `https://www.siglo21sur.com`, servidas por el Worker de Cloudflare (`cloudflare/`, Astro + islas React + D1), más revisión de solo lectura del código de sus plantillas, componentes y endpoints asociados.
**Método:** `GET` únicamente con `curl` (HTTP/2, sin POST, sin formularios, sin Turnstile, sin D1), lectura del HTML servido y del código en `cloudflare/src/`, `components/` y `lib/`. Sin archivos modificados fuera de este informe.

## Resumen

- Las 11 URLs respondieron **HTTP 200**. Todas traen el juego completo de cabeceras de seguridad de `cloudflare/src/entrega/cabeceras.ts`: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`, `Cache-Control` y `Link`. `X-Robots-Tag` está ausente en todas, lo esperado para páginas públicas indexables según `robotsDeRuta` (`cloudflare/src/entrega/cabeceras.ts:91-99`).
- No hay secretos, tokens, stack traces, mixed content, `on*`, `javascript:`, `target="_blank"` sin `rel`, JSON-LD sin escapar ni HTML de D1 sin sanitizar en lo observado.
- Hallazgos: **1 bajo** (control CSRF de endpoints de medición depende sólo de `Sec-Fetch-Site`) y **2 informativos** (script inline inyectado por Cloudflare bloqueado por CSP; comentarios de CSP desactualizados respecto del `<meta>` que no se emite). Ninguno crítico/alto/medio.

## Tabla por URL

| URL | HTTP | Headers OK / faltantes | Hallazgos (severidad) | Evidencia | Estado |
|---|---|---|---|---|---|
| https://www.siglo21sur.com/test-vocacional | 200 | OK: CSP, HSTS, XCTO, Referrer-Policy, Permissions-Policy, X-Frame-Options, Cache-Control, Link. Falta `X-Robots-Tag` (esperado). | H-01 (bajo), H-02 (informativo), H-03 (informativo) | Canonical = URL; sin meta robots; 0 formularios; 3 scripts inline propios hasheados en CSP (135 B y 4917 B coinciden; 1 de 1208 B no aplica en esta página) + 1 script de Cloudflare de 1097 B bloqueado por CSP (H-02); JSON-LD WebSite/Org con `<` escapado; 10 enlaces `_blank` con `rel`; sin secretos; sin `on*`. | con hallazgos (compartidos, sin hallazgo propio) |
| https://www.siglo21sur.com/carreras/licenciatura-en-comercializacion | 200 | Ídem anterior (todos OK; `X-Robots-Tag` ausente esperado). | H-01 (bajo), H-02/H-03 (informativos) | Canonical = URL; 1 isla `astro-island` con props escapadas; 3 bloques JSON-LD (WebSite/Org, Course, BreadcrumbList) válidos y con `<` escapado; 16 `_blank` con `rel`; `Link` con `.md` alternate y `llms.txt`; sin formulario en HTML inicial (carga diferida). | con hallazgos (compartidos, sin hallazgo propio) |
| https://www.siglo21sur.com/carreras/licenciatura-en-logistica-global | 200 | Ídem. | H-01 (bajo), H-02/H-03 (informativos) | Ídem: canonical = URL; 3 JSON-LD válidos y escapados; sin formulario SSR; 16 `_blank` con `rel`; sin secretos ni http://. | con hallazgos (compartidos, sin hallazgo propio) |
| https://www.siglo21sur.com/carreras/licenciatura-en-relaciones-internacionales | 200 | Ídem. | H-01 (bajo), H-02/H-03 (informativos) | Ídem: canonical = URL; 3 JSON-LD válidos; 16 `_blank` con `rel`; sin formulario SSR; sin secretos. | con hallazgos (compartidos, sin hallazgo propio) |
| https://www.siglo21sur.com/carreras/licenciatura-en-emprendimiento-ccc | 200 | Ídem. | H-01 (bajo), H-02/H-03 (informativos) | Ídem: canonical = URL; 3 JSON-LD válidos; 16 `_blank` con `rel`; sin formulario SSR; sin secretos. | con hallazgos (compartidos, sin hallazgo propio) |
| https://www.siglo21sur.com/carreras/tecnicatura-en-administracion-y-gestion-de-politicas-publicas | 200 | Ídem. | H-01 (bajo), H-02/H-03 (informativos) | Ídem: canonical = URL; 3 JSON-LD válidos; 16 `_blank` con `rel`; sin formulario SSR; sin secretos. | con hallazgos (compartidos, sin hallazgo propio) |
| https://www.siglo21sur.com/carreras/tecnicatura-en-gestion-administrativa-de-servicios-de-salud | 200 | Ídem. | H-01 (bajo), H-02/H-03 (informativos) | Ídem: canonical = URL; 3 JSON-LD válidos; 16 `_blank` con `rel`; sin formulario SSR; sin secretos. | con hallazgos (compartidos, sin hallazgo propio) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-inbound-marketing | 200 | Ídem. | H-01 (bajo), H-02/H-03 (informativos) | Canonical = URL; formulario de inscripción rápida SSR `<form noValidate>` con 4 inputs (nombre, apellido, mail, teléfono), sin `action`/`method`, sin `name`, sin hidden, sin `javascript:`; Turnstile se monta bajo demanda y el endpoint `/api/formularios` valida con Turnstile + cuota; 3 JSON-LD válidos; 17 `_blank` con `rel`; sin secretos. | con hallazgos (compartidos, sin hallazgo propio) |
| https://www.siglo21sur.com/carreras/licenciatura-en-hidrocarburos-y-geociencias | 200 | Ídem. | H-01 (bajo), H-02/H-03 (informativos) | Ídem: canonical = URL; 3 JSON-LD válidos; 16 `_blank` con `rel`; sin formulario SSR; sin secretos. | con hallazgos (compartidos, sin hallazgo propio) |
| https://www.siglo21sur.com/carreras/tecnicatura-superior-en-diseno-y-desarrollo-de-inteligencia-artificial | 200 | Ídem. | H-01 (bajo), H-02/H-03 (informativos) | Canonical = URL; formulario de inscripción rápida SSR igual al anterior (4 inputs, sin action/method/hidden); 3 JSON-LD válidos; 16 `_blank` con `rel`; sin secretos. | con hallazgos (compartidos, sin hallazgo propio) |
| https://www.siglo21sur.com/novedades/articulo/documentacion-legajo-inscripcion | 200 | Ídem. | H-01 (bajo), H-02/H-03 (informativos) | Canonical = URL; contenido de D1 sanitizado (`sanitizeContent`): 5 enlaces con `rel="noopener noreferrer"` (2 con `_blank`, todos `rel`), 0 `<img>` en el cuerpo, sin `on*`/`style`/`script`/`iframe`; JSON-LD BlogPosting y BreadcrumbList escapados; 19 `_blank` con `rel`; sin secretos. | con hallazgos (compartidos, sin hallazgo propio) |

## Hallazgos

### H-01 — Control CSRF de endpoints de medición acepta pedidos sin `Sec-Fetch-Site` — bajo — nuevo

- **URL(s) afectadas:** las 11 (todas disparan `POST /api/alertas-analytics` por clics de WhatsApp/analítica y las fichas 02–10 disparan `POST /api/track-direct-open`). Endpoints involucrados: `/api/track-click`, `/api/track-direct-open`, `/api/alertas-analytics`.
- **Evidencia concreta:** `cloudflare/src/api/origen.ts:8-10`:
  ```ts
  export function esPedidoCrossSite(request: Request): boolean {
    return request.headers.get('sec-fetch-site') === 'cross-site';
  }
  ```
  Se aplica en `cloudflare/src/api/tracking.ts:39` y `cloudflare/src/api/alertas-analytics.ts:146`. Sólo rechaza `cross-site`; cualquier pedido sin la cabecera (clientes no navegador, navegadores viejos o proxies que la quiten) se acepta. El propio comentario de `origen.ts` reconoce que ausente se acepta.
- **Causa probable:** decisión deliberada para compatibilidad con `curl` y pruebas; el navegador moderno manda `Sec-Fetch-Site`, pero no es la única fuente de verdad y no se contrasta `Origin`/`Referer`.
- **Impacto:** un sitio de terceros en un navegador que no envíe `Sec-Fetch-Site` podría realizar POST simples (formulario `text/plain` o `fetch` sin preflight si el navegador no aplica CORS al endpoint) para inflar contadores agregados (clics, embudo) y disparar avisos de Telegram, sujeto a la cuota por IP (5/10 min por evento en `alertas-analytics`; 20/60 por 10 min en tracking) y a la allowlist de `prepararAlerta`. No escribe leads ni datos personales ni permite lectura de respuesta (sin CORS). Impacto bajo.
- **Arreglo mínimo sugerido:** en `esPedidoCrossSite`, si viene `Origin` o `Referer`, rechazar cuando no coincida con el host del pedido; si no viene `Sec-Fetch-Site` pero sí `Origin`/`Referer` de otro origen, rechazar. Mantener la compatibilidad con pruebas/curl aceptando sólo pedidos sin ninguno de los tres encabezados o documentar la excepción para desarrollo.
- **Estado:** nuevo (no figura en `docs/seguridad.md` ni en `docs/auditoria-2026-09-05.md`).

### H-02 — La CSP bloquea el script inline que Cloudflare inyecta en el HTML — informativo — nuevo

- **URL(s) afectadas:** las 11.
- **Evidencia concreta:** al final del `<body>` de cada respuesta HTML hay un `<script>` inline de 1097 bytes inyectado por Cloudflare con `window.__CF$cv$params={r:'<ray>',t:'...'}` que carga `'/cdn-cgi/challenge-platform/scripts/jsd/main.js?ray=<ray>'`. Su SHA-256 (en `body-01`: `dh/EEauRFS9WJBzbEpk7lcR4pzSEleBSFOuop5ynWYs=`) **no** está entre los 8 hashes de `script-src` de la cabecera `content-security-policy`; en cambio, todos los scripts inline propios de Astro y de la aplicación (runtime `astro:load`/`idle`, hidratador `astro-island` y el script `is:inline` de `Sitio.astro` para `sessionStorage`) sí coinciden con su hash. No hay `'unsafe-inline'` en `script-src`, por lo que el navegador bloquearía ese script y registraría una violación de CSP.
- **Causa probable:** inyección automática de JavaScript Detections/Challenge de Cloudflare en el borde, posterior al cálculo de hashes del build; la CSP se comporta como fue diseñada.
- **Impacto:** no es una vulnerabilidad (la CSP bloquea correctamente un script no autorizado de un tercero). Efecto operativo: si la zona depende de ese JSD para detección de bots, no se ejecuta; y aparece un error de CSP en consola en cada visita.
- **Arreglo mínimo sugerido:** decidir en la zona si hace falta la inyección JSD de Cloudflare; si sí, desactivarla y usar una alternativa del borde, o gestionar la autorización en el borde sin agregar `'unsafe-inline'` ni hashes dinámicos. Si no se usa, dejar como está.
- **Estado:** nuevo.

### H-03 — Comentarios de CSP describen un `<meta>` que no se emite — informativo — nuevo

- **URL(s) afectadas:** las 11.
- **Evidencia concreta:** `cloudflare/src/entrega/cabeceras.ts:16-17` y `cloudflare/astro.config.mjs:72-75` afirman que en las páginas HTML rige un `<meta>` generado por Astro y que la cabecera cubre assets/no HTML. En las 11 respuestas **no existe** `<meta http-equiv="Content-Security-Policy">`; la CSP efectiva viaja en la cabecera HTTP `content-security-policy`, que sí incluye los hashes por script (verificado: los scripts propios de cada página coinciden con los hashes de la cabecera).
- **Causa probable:** comentarios desactualizados tras el cambio del 23/11/2026 que pasó a conservar la CSP de Astro en cabecera.
- **Impacto:** ninguno hoy (la cabecera cubre HTML y no HTML y tiene los hashes); riesgo de mantenimiento si alguien confía en el comentario y sirve HTML sin pasar por el middleware o cambia la estrategia de hashes.
- **Arreglo mínimo sugerido:** corregir ambos comentarios para indicar que la CSP con hashes se entrega en la cabecera HTTP; o, si se prefiere el diseño descrito, emitir además el `<meta>` (la cabecera seguiría aportando `frame-ancestors`/`XFO`).
- **Estado:** nuevo (documentación).

## Observaciones que no constituyen hallazgo

- **Cabeceras:** las 11 respuestas incluyen `strict-transport-security: max-age=63072000; includeSubDomains; preload`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, `permissions-policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`, `x-frame-options: DENY`, `content-security-policy` con `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests` y hashes en `script-src`/`style-src`, y `style-src-attr 'unsafe-inline'` (deliberado en `astro.config.mjs` para atributos `style` de React). Coinciden con `cloudflare/src/entrega/cabeceras.ts` y `lib/vigilancia-esperado.ts`.
- **CSP:** la cabecera repite 8 hashes de script en todas las páginas aunque cada página use 2–4 (los demás son scripts fijos de Astro/app de otras páginas, no contenido controlable). Sin `'unsafe-inline'` en `script-src`. `Content-Type: text/html` sin `charset` explícito, pero `<meta charset="utf-8">` es el primer elemento del `<head>`.
- **Cache:** `cache-control: public, max-age=0, must-revalidate` y `cloudflare-cdn-cache-control: public, max-age=300, stale-while-revalidate=3600`; páginas sin personalización ni `Set-Cookie`. Aceptable.
- **Formulario de inscripción rápida (08 y 10):** `<form noValidate>` sin `action`/`method` ni atributos `name`; los datos se envían por `fetch` a `/api/formularios` con JSON, `kind: 'consulta'`, `origen: 'inscripcion-rapida'` y token de Turnstile obtenido al primer intento. El widget usa la site key pública del `<meta name="turnstile-site-key">` (no secreta) y exige la acción `formularios` en el servidor (`cloudflare/src/entrega/turnstile.ts`, `cloudflare/src/api/runtime.ts`).
- **Endpoint `/api/formularios`:** cuerpo máximo 64 KB (`leerJsonAcotado`), validación de `kind` (sólo `consulta|faq|clase|precio`), token no vacío y ≤4096, idempotencia UUID; cuota 5/10 min por `kind` + hash de IP usando `cf-connecting-ip` (`ipConfiable`); Turnstile con hostname permitido y acción; falla cerrado con 503 si falta `TURNSTILE_SECRET_KEY`; `demo`/`pruebaLocal` sólo con `APP_STAGE === 'local'`; errores genéricos (400/413/429/403/500/503) sin stack traces; sin CORS abierto. Revisado por código, no se enviaron POST.
- **Endpoints de medición:** `/api/track-click` y `/api/track-direct-open` validan `carrera` (string, ≤200), cuerpo ≤4 KB, cuota 20/60 por 10 min por IP hasheada; `/api/alertas-analytics` limita cuerpo a 8 KB, allowlist de eventos/campos y cuota por evento/IP (5/10 min para avisos, 240/10 min para embudo vocacional/Teclab). `esPedidoCrossSite` es H-01.
- **Novedades:** el contenido de D1 se sanitiza en servidor (`cloudflare/src/pages/novedades/articulo/[slug].astro:43` con `lib/sanitize-content.ts`: etiquetas/atributos permitidos, esquemas `http/https/mailto/tel`, `rel="noopener noreferrer"` forzado y `target` sólo `_blank`); la versión `.md` también sanitiza (`cloudflare/src/entrega/markdown-articulo.ts`). El payload de hidratación excluye el HTML crudo. JSON-LD escapado con `lib/json-ld.ts`.
- **Datos públicos en HTML:** sólo site key de Turnstile (`0x4AAAAAAFncCnVXxSdGTsIO`), token público del beacon RUM (`28aced3641ba4a7d81cb1b8722ebb2f3`) y `google-site-verification`; ninguno es secreto. Sin `service_role`, `TURNSTILE_SECRET`, `Bearer`, JWT ni claves privadas.
- **Enlaces y recursos:** sin `http://`, sin `javascript:`, sin `on*`; orígenes externos sólo HTTPS (`wa.me`, `static.cloudflareinsights.com`, Facebook, Instagram, `21.edu.ar` en el artículo); todos los `target="_blank"` llevan `rel` con `noopener`.

## Limitaciones y URLs no verificadas

- Sólo se hicieron `GET`; no se enviaron POST, no se completaron formularios, no se verificó Turnstile contra `siteverify`, no se probaron credenciales ni se escribió en D1. El comportamiento de los endpoints se evaluó por lectura de código.
- No se ejecutó `npm run check`, `npm run build`, `npm run smoke` ni `npm audit` (corresponde al coordinador).
- No se usó navegador real: el bloqueo del script de Cloudflare por CSP (H-02) se deduce de comparar el SHA-256 del script inline con los hashes de la cabecera; no se observó la consola del navegador.
- No se auditaron el WAF, la configuración de la zona de Cloudflare ni los registros del Worker; la inyección `/cdn-cgi/challenge-platform/scripts/jsd/main.js` se observó en el HTML servido.
- El árbol de trabajo ya tenía archivos modificados/sin seguimiento ajenos a esta auditoría (`.claude/skills/*`, `PENDIENTES.md`, `docs/novedades/siglo21-*.html`, `referencias/2026-12-16-*.md`); no se tocaron.
- **URLs no verificadas:** ninguna. Las 11 URLs asignadas respondieron 200 y fueron revisadas.
