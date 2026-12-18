# Entrega y routing — bugs encontrados

Sector revisado: `cloudflare/src/worker.ts`, `cloudflare/src/middleware.ts`, `cloudflare/src/entrega/*`, `cloudflare/src/pages/**` (más el entry real `cloudflare/produccion/worker.ts` y `cloudflare/src/layouts/Sitio.astro` como contexto de lectura).

## Hallazgo 1 — REFUTADO por el coordinador (no es bug) — La CSP fija del middleware se aplica al HTML y se suma a la CSP con hashes de Astro

> **Corrección (07/12/2026):** la premisa es falsa. Astro 7.4 emite su CSP también como **cabecera**
> (`@astrojs/runtime/dist/internal/server/render/page.js` hace `headers.set(...)` con el contenido de
> `renderCspContent`), además del `<meta>`. Como la respuesta ya trae la cabecera, `aplicarCabeceras`
> la saltea y la CSP fija nunca se aplica al HTML.
>
> Evidencia contra producción: `curl -I https://www.siglo21sur.com/` devuelve **una sola** cabecera
> `content-security-policy`, con los hashes del build (`script-src ... 'sha256-DBHjmpHfs7IBQWm6uaIhjr5xOCXIW9Eno/AeJfzOOAo=' ...`)
> y sin el `script-src` de `CABECERAS_SEGURIDAD`; el HTML no lleva `<meta http-equiv="content-security-policy">`.
> El comentario de `cabeceras.ts` sobre el `<meta>` está desactualizado, pero el código no tiene el defecto descripto.
>
> Lo que queda abajo es el razonamiento original, conservado como registro.

### Texto original (no confirmado)
- Ubicación: cloudflare/src/entrega/cabeceras.ts:120-128 (y cloudflare/astro.config.mjs:105+, cloudflare/src/layouts/Sitio.astro:262+)
- Qué está mal: `aplicarCabeceras` sólo saltea la CSP cuando la respuesta ya trae una **cabecera** `Content-Security-Policy`. Astro 7 emite su CSP con hashes como `<meta http-equiv="content-security-policy">`, no como cabecera, así que el middleware agrega igual la CSP fija `script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com` (sin hashes y sin `'unsafe-inline'`). El navegador aplica las dos políticas y la intersección bloquea los scripts inline: el de `Sitio.astro` con `define:vars` (autorizado por el hash `sha256-DBHjmpHfs7IBQWm6uaIhjr5xOCXIW9Eno/AeJfzOOAo=`) y cualquier otro `is:inline`. Contradice el comentario del propio archivo («Esta cabecera cubre assets y respuestas no HTML»).
- Cómo se dispara: cualquier página HTML servida en producción; el navegador rechaza el script inline con un error de CSP en consola. El test `tests/entrega.test.mjs:176-188` no lo detecta porque simula la CSP como cabecera.
- Arreglo mínimo propuesto: no fijar `Content-Security-Policy` en `CABECERAS_SEGURIDAD` para respuestas `text/html` (dejar que rija el `<meta>` de Astro) o agregar al header los mismos hashes que produce el build.
- Validación pendiente: confirmar con una página servida que el `<meta>` y la cabecera efectivamente conviven, antes de tratarlo como confirmado.

## Hallazgo 2 — media — HTML noindex queda cacheado 300 s en el borde como público

- **Arreglado (07/12/2026).** Un HTML con `X-Robots-Tag: noindex` no entra a la copia de borde. Cobertura agregada el 17/12/2026 en `tests/cache-produccion.test.mjs` (`noindex, nofollow`, `noindex, follow` y `NOINDEX`).
- Ubicación: cloudflare/src/entrega/cache-borde.ts:47-62 y cloudflare/produccion/worker.ts:71-78
- Qué está mal: `normalizarParaCache` convierte a público (`Cache-Control: public, max-age=0, must-revalidate` + `Cloudflare-CDN-Cache-Control: public, max-age=300, stale-while-revalidate=3600`) todo 200 `text/html` que haya salido con `no-store`, sin mirar `X-Robots-Tag` ni `<meta name="robots">`. Aplica a `/imagenes`, `/newsletter/baja` (que interpola el `id` de baja en un `<input hidden>`; la clave incluye el query, así que no mezcla ids, pero la página personalizada queda almacenada en el PoP), `/carreras/*/inscripcion`, `/teclab/inscripcion` y fichas noindex.
- Cómo se dispara: una visita cualquiera a esas rutas; la copia queda servible a otros pedidos de la misma URL durante 300 s, y `copiaParaGuardar` reescribe el `Cache-Control` de la copia.
- Arreglo mínimo propuesto: que `publica` exija ausencia de `X-Robots-Tag: noindex` y de cualquier `Cache-Control` propio distinto de `no-store`, además de los filtros actuales.

## Hallazgo 3 — media — El `.md` de un renombre que aterriza en ficha retirada da 404 mientras el HTML da 301

- **Arreglado (07/12/2026).** El renombre se resuelve sin la extensión y se la repone al destino.
- Ubicación: cloudflare/src/entrega/redirects.ts:79-100, cloudflare/src/entrega/redirects-carreras.ts:44-52, cloudflare/src/pages/carreras/[slug].md.ts:15-27
- Qué está mal: el regex `FICHA` acepta `slug.md` como un solo segmento y `redirectCarrera` lo busca tal cual, así que `/carreras/diplomatura-en-fraude-financiero-y-digital.md` no matchea el renombre y llega al endpoint. Ahí `esCarreraRetirada` mira sólo `RETIRADAS` (que contiene el slug **nuevo**) y `esFichaRetirada` consulta `activa = 1`, de modo que responde 404. La versión HTML de la misma URL vieja sí redirige, porque el middleware pasó el destino por `esDestinoRetirado`.
- Cómo se dispara: pedir `/carreras/diplomatura-en-fraude-financiero-y-digital.md` (o el equivalente de Mindfulness), por ejemplo desde un agente que sigue el `Link: rel="alternate"` de la variante vieja.
- Arreglo mínimo propuesto: normalizar `\.md$` antes de aplicar `redirectCarrera` en `buscarRedireccion` (o resolver el renombre dentro del endpoint `.md` y conservar la extensión).

## Hallazgo 4 — baja — El endpoint `.md` de carrera no canonicaliza el slug

- **Arreglado (07/12/2026).** Responde 308 a la forma canónica, como el HTML.
- Ubicación: cloudflare/src/pages/carreras/[slug].md.ts:29-30 (comparar con cloudflare/src/pages/carreras/[slug].astro:47)
- Qué está mal: la página HTML hace `if (Astro.params.slug !== carreraToSlug(carrera)) return Astro.redirect(ruta, 308)`, pero el endpoint markdown sirve 200 para variantes que `carreraPorSlug` acepta (mayúsculas y guiones bajos). Queda una copia indexable del markdown en una URL que no es la canónica que el propio archivo declara en `Página`.
- Cómo se dispara: `/carreras/Abogacia.md` o `/carreras/licenciatura_en_administracion.md`.
- Arreglo mínimo propuesto: repetir en el endpoint la misma comparación contra `carreraToSlug(carrera)` y responder 308 a `<canónico>.md`.

## Hallazgo 5 — baja — `destinoRetirada` pierde el `.md` en el caso Oratoria

- **Refutado (17/12/2026).** Verificado afuera: `https://topykly.com/index.md` responde `301` a `https://topykly.com/`, así que mandar la Oratoria `.md` a la portada es correcto. Se aclaró el comentario en `lib/vigilancia-esperado.ts`.
- Ubicación: lib/vigilancia-esperado.ts:75-80
- Qué está mal: el archivo declara «conservando el `.md` si lo pidieron», pero el caso especial de Oratoria devuelve `https://topykly.com/` sin mirar la extensión; el resto de los slugs sí la conserva. El contrato interno queda inconsistente y el vigilante prueba `<ruta>.md` esperando el mismo destino.
- Cómo se dispara: `/carreras/diplomatura-en-oratoria.md` (vía el 301 del entry de producción o del endpoint).
- Arreglo mínimo propuesto: en el caso especial, devolver `https://topykly.com/` o `https://topykly.com/index.md` según `ruta.endsWith('.md')`, documentando la decisión.

## Hallazgo 6 — baja — Sin captura de errores en el `fetch` del Worker

- **Arreglado (07/12/2026).** Un fallo del render devuelve 500 con página mínima, `no-store` y `noindex`.
- Ubicación: cloudflare/produccion/worker.ts:46-84 y cloudflare/src/worker.ts:8
- Qué está mal: `aplicacion.fetch(...)` se llama sin `try/catch` y no existe `500.astro` (sólo `404.astro`). Una excepción de render o de D1 (por ejemplo `leerArticulo` lanza ante slug ambiguo, datos/novedades.ts) termina en el 500 genérico del runtime, sin página ni `Cache-Control` propio.
- Cómo se dispara: cualquier fallo no capturado durante el render (D1 caída, slug duplicado, error de JSON en `slides`).
- Arreglo mínimo propuesto: envolver la llamada en `try/catch` y devolver un HTML mínimo con `Cache-Control: no-store` y `X-Robots-Tag: noindex`, registrando el error.

## Hallazgo 7 — baja (a confirmar) — Las rutas GET-only no responden 405 explícito
- Ubicación: cloudflare/src/pages/sitemap.xml.ts, cloudflare/src/pages/robots.txt.ts, cloudflare/src/pages/llms.txt.ts y los `*.md.ts` (a confirmar)
- Qué está mal: esos endpoints exportan sólo `GET`; un `POST`/`PUT` no tiene una respuesta 405 declarada. Sólo `cloudflare/src/entrega/assets-r2.ts:150-153` lo maneja bien (405 con `Allow: GET, HEAD`). No se confirmó el comportamiento del matcher de Astro 7 para métodos no exportados sin levantar el servidor.
- Cómo se dispara: `curl -X POST https://www.siglo21sur.com/robots.txt` (o cualquier `.md`).
- Arreglo mínimo propuesto: exportar un `ALL` que devuelva 405 con `Allow: GET, HEAD` en esos endpoints, o verificar y documentar que Astro ya responde 405.
- **Arreglado (17/12/2026).** Las 17 rutas públicas GET-only (`*.md`, `robots.txt`, `sitemap.xml`, `llms.txt`, licencias) exportan `ALL` con 405 y `Allow: GET, HEAD`; prueba de integración en `tests/entrega.test.mjs` y verificado en producción con POST/PUT → 405 y GET → 200.

## Recuento por severidad
- Crítica: 0
- Alta: 0 (el hallazgo 1 quedó refutado contra producción; ver la corrección)
- Media: 2 (hallazgos 2 y 3)
- Baja: 4 (hallazgos 4, 5, 6 y 7; el 7 queda a confirmar)
- Total: 7

## Verificado sin hallazgo
- Path traversal en `assets-r2.ts`: decodifica los segmentos, rechaza vacíos, `.`, `..`, `\\` y caracteres de control, busca la ruta en el manifiesto con `Object.hasOwn` y valida el digest; no se puede escapar del prefijo.
- `Content-Type` de los endpoints `.md`: todos devuelven `text/markdown; charset=utf-8`; los 404 usan `text/plain` también con charset, y `/carreras/[slug].md` conserva el tipo en el 200.
- Sitemap sin rutas noindex: filtra `CARRERAS_NO_INDEXADAS` y las materias con `en_construccion = 0`; no se detectaron URLs duplicadas ni barras finales inconsistentes en la lista construida.
- Sin imports de Node (`node:fs`, `process`, etc.) en `cloudflare/src/entrega` ni en las páginas del runtime.
- Sin XSS: `jsonLdScript` escapa `<` (y U+2028/U+2029) y el artículo pasa por `sanitizeContent` antes de `dangerouslySetInnerHTML`.
- Sin bucles de redirect en la tabla vigente: los renombres cuyo destino es una ficha retirada se desvían directo a topykly en el middleware y el apex no se redirige a sí mismo.
