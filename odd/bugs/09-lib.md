# Bugs de `lib/*.ts` (sector 09)

Sector revisado: `lib/*.ts` excepto `vigilancia-esperado.ts`, `vigilancia-precios.ts`,
`recordatorio-planes-siglo21.ts`, `recordatorio-planes-teclab.ts` y `recordatorio-teclab.ts`;
incluye `lib/datos/` y `lib/imagenes/`.

## Hallazgo 1 — REFUTADO por el coordinador (no es bug) — `jsonLdScript` no protege lo que Astro hace con el valor: `unescapeHTML` reintroduce el cierre de `<script>`

> **Corrección (07/12/2026):** la premisa es falsa. En la versión instalada, `unescapeHTML` **no decodifica entidades**: sólo marca el string como HTML. Definición real en el build
> (`cloudflare/dist/server/chunks/vigilancia-esperado_kb_GpXvx.mjs:1504-1518`):
> `function unescapeHTML(str) { … return markHTMLString(str); }`, sin ningún `replace` de `&amp;`/`&lt;`.
> No hay `decodeHTML` en el camino: un valor con `&lt;/script&gt;` atraviesa `jsonLdScript` y el template tal cual,
> y dentro de un `<script>` el navegador no decodifica entidades, así que el bloque no se corta.
> El `&` no necesita escaparse para este caso; agregarlo igual es inocuo, pero no hay XSS que corregir.
> Se conserva el texto original abajo como registro.

### Texto original (no confirmado)
- Ubicación: `lib/json-ld.ts:16-21`; consumido con `set:html={jsonLdScript(...)}` en `cloudflare/src/layouts/Sitio.astro:239`, `cloudflare/src/pages/faq.astro:21`, `cloudflare/src/pages/sobre-nosotros.astro:23`, `cloudflare/src/pages/novedades/articulo/[slug].astro:50-51`, `cloudflare/src/pages/clases-apoyo/[materia].astro:51-52` y `cloudflare/src/pages/clases-apoyo/index.astro:36-37`.
- Qué está mal: `jsonLdScript` escapa sólo el `<` literal (a `\u003c`), U+2028 y U+2029, y su comentario afirma que así "ya no hay forma de escribir un cierre de script". Pero el build de Astro envuelve el valor con `unescapeHTML(...)`. Evidencia en el build instalado: `grep dist/server/chunks/Sitio_*.mjs` devuelve `ld+json">${unescapeHTML(jsonLd)}<\/script>`, y lo mismo en `_materia__*.mjs` y `index_*.mjs` con `jsonLdScript(...)`. `unescapeHTML` decodifica `&amp;`, `&lt;`, `&gt;`, `&quot;` y `&#39;` **después** del escapado, así que el texto de entidad `&lt;/script&gt;` —que `JSON.stringify` copia tal cual, porque no tiene ningún `<` que escapar— sale como `</script>` dentro del bloque.
- Cómo se dispara: un valor de la base que llegue a un campo del schema con `&lt;/script&gt;` (el propio archivo dice que el `titulo` de una FAQ "nace en el formulario publico") rompe el `<script type="application/ld+json">` antes de tiempo: con `&lt;/script&gt;&lt;img src=x onerror=…&gt;` es XSS si el valor entra sin limpiar; en el mejor caso el bloque queda como JSON inválido y Google descarta los datos estructurados.
- Arreglo mínimo propuesto: escapar también el `&` inicial en `jsonLdScript` (`.replace(/&/g, '\\u0026')` antes de los demás reemplazos) para que ninguna secuencia de entidad sobreviva a `unescapeHTML`, y agregar un test que pase un `&lt;/script&gt;` por la composición `unescapeHTML(jsonLdScript(x))`.

## Hallazgo 2 — media — `htmlAMarkdown` pierde y mezcla contenido en listas y tablas

- **Arreglado (07/12/2026).** Listas de adentro hacia afuera (con numeración y sangría) y tablas con el ancho máximo de celdas. Tests nuevos en `tests/markdown.test.mjs`.
- Ubicación: `lib/html-markdown.ts:131-134` (listas) y `lib/html-markdown.ts:69-80` (tablas).
- Qué está mal: el conversor sólo conoce `<li>` → `- ` y resuelve el `</li>` con una regex no codiciosa, así que una lista anidada se corta en el primer cierre y el texto del hijo se pega al del padre; además `<ol>` pierde la numeración y el separador de tabla se arma con el ancho de la cabecera, que `colspan` rompe. Salidas reales: `<ol><li>Uno</li><li>Dos</li></ol>` → `- Uno\n- Dos`; `<ol><li>Paso uno</li><li>Paso dos<ul><li>sub a</li></ul></li></ol>` → `- Paso uno\n- Paso dossub a` (contenido corrompido); `<table><tr><th colspan="2">Titulo</th></tr><tr><td>a</td><td>b</td></tr></table>` → `| Titulo |\n| --- |\n| a | b |` (tabla GFM rota). Lo usan los endpoints `.md` (`cloudflare/src/entrega/markdown-articulo.ts:45`, `markdown-faq.ts:34`, `markdown-materia.ts:24`), que es lo que leen los agentes; `cloudflare/tests/markdown.test.mjs` sólo prueba `<ul>` plano.
- Cómo se dispara: una novedad o FAQ con lista ordenada, con lista anidada o con tabla de `colspan`; la versión markdown publica numeración falsa o texto pegado.
- Arreglo mínimo propuesto: contar el `<ol>` abierto para numerar (`1.`, `2.`), resolver el `li` más interno con un recorrido por anidamiento en vez de una regex no codiciosa, y calcular el separador con el ancho de la fila de más celdas ignorando `colspan`.

## Hallazgo 3 — media — `destinoDesdeCalendario` compara la ruta exacta: con barra final no mide nada

- **Arreglado (07/12/2026).** Se normaliza la barra final. Test en `tests/analytics.test.mjs`.
- Ubicación: `lib/analytics.ts:39`.
- Qué está mal: `if (paginaActual !== '/calendario-academico') return null;` compara el pathname al pie de la letra. Astro (`output: 'server'` en `cloudflare/astro.config.mjs`, `trailingSlash` por defecto `'ignore'`) sirve también `/calendario-academico/` y `window.location.pathname` conserva la barra, así que en esa variante se pierden todas las salidas del calendario y su envío al servidor, sin error visible. El mismo repo ya contempla la barra en `lib/rutas-preinscripcion.ts:2-4`.
- Cómo se dispara: entrar a `https://www.siglo21sur.com/calendario-academico/` (enlace externo, favorito o variante indexada) y tocar cualquier enlace hacia la oferta: `trackSalidaCalendario` no se dispara.
- Arreglo mínimo propuesto: normalizar antes de comparar, por ejemplo `const ruta = paginaActual.replace(/\/+$/, '') || '/';`.

## Hallazgo 4 — baja — `desentidades` lanza `RangeError` con una entidad numérica fuera de rango

- **Arreglado (07/12/2026).** Rango 0..0x10FFFF validado; la entidad inválida se deja como texto.
- Ubicación: `lib/html-markdown.ts:31-38`.
- Qué está mal: `Number.isFinite(numero) ? String.fromCodePoint(numero) : original` no valida el rango Unicode. Verificado con `node -e`: `htmlAMarkdown('<p>Hola&#x110000;mundo</p>')` lanza `RangeError: Invalid code point 1114112`, y `&#99999999999;` lo mismo. Hoy es latente porque todos los llamadores pasan por `sanitizeContent` (que lo normaliza a U+FFFD), pero `htmlAMarkdown` es una función exportada usada por dos paquetes: quien la llame con HTML crudo se lleva un 500.
- Cómo se dispara: `htmlAMarkdown` directo sobre HTML con `&#x110000;` o cualquier código mayor que `0x10FFFF`.
- Arreglo mínimo propuesto: agregar `numero >= 0 && numero <= 0x10ffff` a la condición antes de llamar a `String.fromCodePoint`.

## Hallazgo 5 — baja — dos normalizaciones del teléfono que no coinciden

- **Arreglado (07/12/2026).** `numeroLegible` acepta también la forma con `+`.
- Ubicación: `lib/whatsapp-qr.ts:25-28` contra `lib/sede.ts` (`TELEFONO_E164 = '+5491132973801'`) y `lib/whatsapp.ts` (`NUMERO_CAU = '5491132973801'`).
- Qué está mal: `numeroLegible` espera dígitos sin `+` y, con el E164 —la otra forma del mismo número, que `lib/sede.ts` declara justamente para estos usos—, devuelve `++5491132973801`, tal como admite su propio comentario. Hoy `components/whatsapp-qr.tsx:26` extrae el número con `/wa\.me\/(\d+)/`, así que no se dispara; queda a un paso de que alguien pase `TELEFONO_E164`.
- Cómo se dispara: `numeroLegible(TELEFONO_E164)` → `+54 9…` convertido en `++5491132973801`.
- Arreglo mínimo propuesto: que `numeroLegible` saque un `+` y los espacios iniciales antes del `match`.

## Hallazgo 6 — baja — `apertura-directa.ts` está muerto y divergió de la implementación vigente

- **Arreglado (07/12/2026).** Se eliminó el módulo muerto y sus dos pruebas; la función real ya está cubierta en `tests/produccion-operativa.test.mjs`.
- Ubicación: `lib/apertura-directa.ts:2-14`; única referencia: `tests/avisos.test.mjs:7`, `:187` y `:199`.
- Qué está mal: ningún código de producción importa el archivo (la función real es `construirDigestDirectas` en `cloudflare/src/operativa/digest.ts:66-73`). La copia de `lib/` no escapa Markdown (`_`, `*`, `[`, `]`, `\``) ni valida `fecha` como `YYYY-MM-DD`, y el test le da cobertura como si fuera el mensaje real: si se reusa, publica texto con Markdown roto y `undefined/undefined/undefined` cuando `fecha` no viene con el formato.
- Cómo se dispara: reusar `buildAperturasDirectasDigest` para el aviso de Telegram con una fecha inesperada o un nombre de carrera con guiones bajos.
- Arreglo mínimo propuesto: borrar el archivo y su test, o reescribir el test para importar `construirDigestDirectas`.

## Hallazgo 7 — baja — `plan-pdf.ts`: encabezado de año sin chequeo de página y texto sin ancho

- **Arreglado (completado 17/12/2026).** `checkPage` antes del rótulo y el título se parte con `splitTextToSize(carreraNombre, contentW)`, avanzando `y` por la cantidad de líneas para no superponer «PLAN DE ESTUDIOS». Prueba nueva en `tests/plan-pdf.test.mjs`.
- Ubicación: `lib/plan-pdf.ts:52-60` (banda del año) y `lib/plan-pdf.ts:40` (título).
- Qué está mal: `renderYear` pinta la banda del año con `doc.rect(...)` y `doc.text(anio.anio…)` sin llamar a `checkPage`, así que cuando la página está casi llena el rótulo del año queda huérfano al pie y las materias arrancan en la página siguiente; y `doc.text(carreraNombre.toUpperCase(), marginL, y)` no pasa `maxWidth`, así que un nombre largo se sale del margen derecho.
- Cómo se dispara: un plan con un año de muchas materias (la página se llena antes del año siguiente) o una carrera de nombre largo al generar el PDF.
- Arreglo mínimo propuesto: `checkPage(20)` al comienzo de `renderYear` y `doc.text(texto, marginL, y, { maxWidth: contentW })` para el título.

## Hallazgo 8 — baja — `PAGINAS` tipada como `Record<string, PaginaFija>` oculta una clave faltante

- **Arreglado (07/12/2026).** La clave es una unión literal; una página nueva sin texto ya no compila.
- Ubicación: `lib/paginas.ts:15`.
- Qué está mal: con `Record<string, PaginaFija>` cualquier clave compila; si alguien escribe `PAGINAS.vocacion` (en vez de `PAGINAS.vocacional`), el typecheck pasa y el render revienta con `Cannot read properties of undefined (reading 'titulo')` en `titulo={PAGINAS.x.titulo}` de `faq.astro`, `contacto.astro`, `teclab/index.astro` o los `.md.ts`.
- Cómo se dispara: un nombre de clave mal escrito al consumir `PAGINAS`; hoy las siete claves usadas existen, así que es una trampa latente, no un fallo activo.
- Arreglo mínimo propuesto: tipar con la unión literal de claves usadas (`Record<'faq' | 'contacto' | 'home' | 'teclab' | 'clases' | 'vocacional' | 'novedades', PaginaFija>`) y dejar que el error aparezca al compilar.

---

**Recuento:** 0 críticas (el hallazgo 1 quedó refutado contra el build instalado; ver la corrección), 2 medias, 5 bajas.

## Verificado sin hallazgo
- **`lib/sanitize-content.ts`**: probé 12 payloads de bypass y todos salieron limpios — `javascript:` con espacio inicial, con NUL, con tab y CR codificados, con `&#106;`/`&#x6a;`, con `&colon;`, en mayúsculas; `data:` y `javascript:` en `img` (`src` y `srcset`); `<svg onload>`; `<iframe src="javascript:…">`; `<IMG SRC=x OnErRoR=…>`; `<noscript>` y los `mXSS` de `<math><mtext><table><mglyph><style>`; `<details ontoggle>`; `style` con `url(javascript:)`. El wildcard `art-*` deja pasar sólo las clases con ese prefijo y el atributo `span.class` (las utilidades de Tailwind) es intencional.
- **`lib/json-ld.ts`**: el escapado del `<` literal, de U+2028 y de U+2029 funciona, y `unescapeHTML` no decodifica entidades (ver la corrección del Hallazgo 1).
- **`lib/teclab-embudo.ts`**: `PASOS_TECLAB`, `EVENTOS_TECLAB` y `SECCIONES_FICHA_TECLAB` coinciden con los `CHECK` de `cloudflare/migrations/0016_teclab_embudo.sql` y `0018_teclab_embudo_preinscripcion.sql`; `slugValido`/`pasoValido`/`eventoValido` cierran sobre los catálogos del Worker.
- **`lib/imagenes/`**: `derivadas.ts` no tiene entradas duplicadas ni anchos que superen el original, y `responsivas.ts` busca por la ruta cruda igual que las claves del manifiesto (coincide con cómo lo llama `components/imagenes/imagen-responsiva.tsx`).
- **`lib/duracion-iso.ts`**: los tres formatos documentados (`2.5 años`, `4 años y medio`, `Título previo + 2 años`, `… + 1 año (5 años)`) salen en ISO correcto; lo que no encaja devuelve `null` por política.
- **`lib/ventas-estado.ts`**: `promocionVencida` y `estadoActualizacion2027` calculan el día con `Intl` en `America/Argentina/Buenos_Aires` y comparan bien el cruce de medianoche (`2026-10-15T02:59:00Z` sigue siendo 14/10); `normalizarActualizacion2027` descarta lo inválido.
- **`lib/turnstile.ts`**: `normalizeHostname` equipara apex y `www`, y la verificación de `hostname` y `success` es correcta.
- **`lib/indexnow.ts`**: la clave de `INDEXNOW_KEY` coincide con `public/797fb61c1ace165de4ba56d8d37ad9c5.txt`, `urlsParaIndexNow` filtra patrones y `/api/`, y `avisarIndexNow` no lanza.
