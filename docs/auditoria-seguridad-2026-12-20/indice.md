# Auditoría de seguridad de las páginas indexadas del sitemap — 20/12/2026

**Alcance:** 115 de las 126 URLs del sitemap de `www.siglo21sur.com`, las que
Search Console devolvió `PASS` (indexadas) el 20/12/2026 (`npm run seo`,
estado en `herramientas/vigilancia-logs/seo-estado.json`). Las otras 11 dieron
`NEUTRAL` y quedaron fuera.

**Método:** diez sesiones `deepseek_flash` (DeepSeek V4.1 Flash, OpenCode Go)
en paralelo, cada una con 11-12 URLs y su informe propio. Sólo `GET` a
producción y lectura de código; sin POST, sin escrituras en D1, sin cambios de
código. La verificación global y la consolidación las hizo el coordinador.

## Informes y sesiones

| Parte | URLs | Sesión hija | Informe |
| --- | --- | --- | --- |
| 1 | 12 | `ses_d6d808b50ffeSrC0zem8He19Gi` | [parte-01.md](parte-01.md) |
| 2 | 12 | `ses_d6d808b39ffeBO97TaovHP4wx0` | [parte-02.md](parte-02.md) |
| 3 | 12 | `ses_d6d808b07ffeI46GOU6EfZWX30` | [parte-03.md](parte-03.md) |
| 4 | 12 | `ses_d6d808b04ffeVzzFBX5KH4zkAc` | [parte-04.md](parte-04.md) |
| 5 | 12 | `ses_d6d808af5ffeQ4nxfdR0hvi37D` | [parte-05.md](parte-05.md) |
| 6 | 11 | `ses_d6d808af2ffeEM0SIH4hSXDV3x` | [parte-06.md](parte-06.md) |
| 7 | 11 | `ses_d6d8084baffeAxf6isPKExVux1` | [parte-07.md](parte-07.md) |
| 8 | 11 | `ses_d6d8082ffffeSReGWYvN2XrS9Z` | [parte-08.md](parte-08.md) |
| 9 | 11 | `ses_d6d8082fcffe3kzkSzYXnPJ5RS` | [parte-09.md](parte-09.md) |
| 10 | 11 | `ses_d6d808272ffeDgTmXIVFnBQjBo` | [parte-10.md](parte-10.md) |

Cada informe lista sus URLs en tabla; el coordinador comprobó que las 115
aparecen exactamente una vez entre las diez partes, todas con HTTP 200.

## Hallazgos nuevos (consolidado)

Sin críticos, altos ni medios.

### Bajo

> **Estado al 20/12/2026:** corregidos en el mismo día (ver `docs/seguridad.md`).
> El 1 se cerró rechazando cross-site y cuerpo no JSON antes de la cuota; el 2
> queda como decisión documentada (rechazar la cabecera ausente rompería curl
> y pruebas).

1. **`/api/formularios` no rechaza pedidos cross-site y gasta cuota antes de
   Turnstile** (parte 06, H-01; aplica a FAQ y fichas de carrera). No valida
   `Sec-Fetch-Site` ni `Content-Type`, y `comprobarEntradaFormulario` consume
   la cuota de 5 intentos/10 min por IP y tipo en paralelo aunque el captcha
   falle. Permite a un tercero agotar la cuota de un visitante desde su
   navegador; no escribe filas sin token válido. Evidencia:
   `cloudflare/src/api/formularios.ts:320-405`,
   `cloudflare/src/api/cuerpo.ts:13-20`,
   `cloudflare/src/datos/control.ts:44-63`.
2. **Los endpoints de medición aceptan pedidos sin `Sec-Fetch-Site`** (parte
   07, H-01; aplica a todo el sitio). `esPedidoCrossSite` sólo rechaza el
   valor literal `cross-site`; `/api/track-click`, `/api/track-direct-open` y
   `/api/alertas-analytics` aceptan la ausencia de la cabecera. Permite inflar
   contadores agregados y avisos dentro de la cuota. Evidencia:
   `cloudflare/src/api/origen.ts:8-10`, `tracking.ts:39`,
   `alertas-analytics.ts:146`.

### Informativo

- **Script inline de Cloudflare fuera de la CSP por hashes** (varias partes,
  p. ej. 07 H-02 y 10 H1). El borde inyecta `challenge-platform` (~1097 B) en
  todas las páginas; su hash no está en la CSP. No es explotable; el navegador
  bloquea ese script. Evidencia: `cloudflare/src/entrega/cabeceras.ts:117-125`,
  `cloudflare/astro.config.mjs:72-99`.
- **Comentarios de CSP desactualizados** (parte 07, H-03): `cabeceras.ts` y
  `astro.config.mjs` hablaban de un `<meta>` de CSP que ninguna página emite.
  Corregidos el 20/12/2026.
- **`sanitizeContent` conserva `target` distinto de `_blank`** (parte 01,
  H-01): `lib/sanitize-content.ts:57-65`. No es XSS y no se observó en el HTML
  actual. Corregido el 20/12/2026: sólo `_blank` sobrevive.
- **Metadatos sociales incompletos** (partes 01, 03, 05, 08): `og:url` y
  `og:title` de portada o ausentes en algunas fichas, `/contacto`,
  `/novedades/2` y artículos; falta `og:type` en fichas y artículos. No es
  seguridad.

## Verificación del conjunto

- Cabeceras de producción en las 115 páginas: CSP, HSTS, nosniff,
  `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` y caché conformes;
  canonical correcto; sin `noindex`.
- `npm run check` (raíz): 369 tests, 0 fallos.
- `node --test tests/security.test.mjs`: 8/8.
- `npm audit --omit=dev` (raíz): 0. En `cloudflare/`: 6 moderadas
  (`css-what`/`svgo`/`astro` y `semver`); el fix de `astro` es cambio mayor.
- No hay cambios de código asociados a esta auditoría.
