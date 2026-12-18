# Datos y D1 — hallazgos del sector

Sector revisado: `cloudflare/src/datos/*.ts` (21 módulos), `cloudflare/migrations/0001–0018`,
`sql/*.sql` (22 scripts). Cruce de cada proyección y upsert contra la migración real,
sin ejecutar nada contra D1: sólo lectura de archivos.

## Hallazgo 1 — media — Paginación de novedades sin desempate estable

- **Arreglado (07/12/2026).** `ORDER BY fecha DESC, id DESC` en el listado y en la fijada.

- Ubicación: cloudflare/src/datos/novedades.ts:28 (listado) y :27 (destacado)
- Qué está mal: las dos consultas del listado ordenan sólo por `fecha DESC`
  (`ORDER BY fecha DESC LIMIT ? OFFSET ?` y el destacado `ORDER BY fecha DESC LIMIT 1`).
  `novedades.fecha` es TEXT y varias filas comparten el mismo día; sin una columna
  única de desempate (por ejemplo `id`) SQLite no garantiza el mismo orden entre dos
  ejecuciones distintas de la misma consulta, ni entre `COUNT` y el `SELECT`, ni entre
  página y página, porque el planificador puede resolver el orden con un índice y
  empates distintos según el `OFFSET`.
- Cómo se dispara: hay dos o más novedades publicadas con la misma `fecha`. Entrar a
  `/novedades?pagina=1` y después a `pagina=2` puede repetir un artículo en la página 2
  que ya salió en la 1 y saltear otro; además el artículo destacado puede cambiar de
  una carga a la siguiente. El tope de páginas (`totalPaginas`) se calcula con un
  `COUNT` independiente, así que el desfase también puede dejar una página final sin
  filas.
- Arreglo mínimo propuesto: agregar el desempate en las tres consultas
  (`ORDER BY fecha DESC, id DESC` en el listado y en el destacado). No toca el esquema;
  el índice `novedades_listado(publicada, pinned, fecha DESC)` sigue sirviendo y el
  `id` ya es la PK.

## Hallazgo 2 — media — Una novedad `pinned = 1` publicada puede no aparecer nunca

- **Arreglado (07/12/2026).** Se excluye sólo la fijada que va arriba; el resto se lista. Test actualizado en `tests/novedades.test.mjs`.

- Ubicación: cloudflare/src/datos/novedades.ts:22 (conteo), :27 (destacado) y :28 (listado)
- Qué está mal: el total que arma la paginación cuenta sólo `pinned = 0`
  (`novedades.ts:22`) y el listado también excluye `pinned = 1` (`novedades.ts:28`),
  mientras el destacado trae `pinned = 1 ... LIMIT 1` (`novedades.ts:27`). La página
  muestra como máximo **una** novedad fijada. Cualquier otra fila con `pinned = 1` y
  `publicada = 1` no entra en el listado (filtrada), no entra en el conteo (filtrado) y
  no entra en el destacado (el `LIMIT 1` deja una sola).
- Cómo se dispara: queda más de una novedad con `pinned = 1`. Es un estado que la base
  admite sin restricción (`novedades.pinned INTEGER NOT NULL CHECK (pinned IN (0,1))`,
  sin índice único): basta con fijar una segunda nota sin desfijar la anterior. La
  segunda nota queda publicada, indexable y en el sitemap, pero invisible en
  `/novedades`, y su URL sólo es alcanzable con el enlace directo.
- Arreglo mínimo propuesto: elegir una de dos. (a) Sumar las filas fijadas restantes al
  listado en la primera página (traer `pinned = 1 ORDER BY fecha DESC, id DESC LIMIT 2`
  y usar la segunda como primera fila del listado), o (b) no sacarlas del listado cuando
  no son la elegida: dejar el `WHERE/COUNT` sin `pinned` y marcar la fijada en la
  proyección. Con una sola fijada, hoy funciona; el arreglo es la guarda.

## Hallazgo 3 — media — `updated_at` escrito con formato no-ISO en `sql/`

- **Arreglado (07/12/2026).** El script usa `strftime` ISO y se agregó `sql/2026-12-07-corregir-updated-at-no-iso.sql` para las filas ya escritas.

- Ubicación: sql/2026-11-09-planes-quitar-extras.sql:7 (y las catorce sentencias que le siguen en ese archivo: todas escriben `updated_at = datetime('now')`)
- Qué está mal: `datetime('now')` devuelve `YYYY-MM-DD HH:MM:SS`, mientras todo el
  esquema y el resto de los scripts escriben `strftime('%Y-%m-%dT%H:%M:%fZ','now')`
  (`carreras.updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))`,
  cloudflare/migrations/0001.sql:29). `carreras.updated_at` no tiene `CHECK` de formato,
  así que la fila queda con un valor que no es fecha ISO 8601 ni termina en `Z`: no se
  puede comparar lexicográficamente con el resto y no es `lastModified` válido.
- Cómo se dispara: al ejecutar ese script sobre las 15 carreras que lista (ids 86, 89,
  90, 91, 94, 96, 97, 99, 101, 102, 103, 104, 105, 106, 110). `updated_at` alimenta
  `lastModified` del sitemap (`cloudflare/src/datos/sitemap.ts`,
  `SELECT ... updated_at ... FROM carreras`) y por lo tanto la huella de IndexNow
  (`indexnow_avisadas.huella`): las 15 URLs salen con una fecha no-W3C y, en la corrida
  siguiente, con la huella cambiada respecto de lo ya avisado.
- Arreglo mínimo propuesto: corregir el script a
  `updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`; si ya se aplicó, un `UPDATE`
  puntual que normalice esas filas
  (`SET updated_at = replace(updated_at,' ','T')||'Z'` acotado por `id IN (...)` y por
  `length(updated_at) = 19`). No requiere migración.

## Hallazgo 4 — baja — Lecturas de contadores sin desempate

- **Arreglado (07/12/2026).** Se agregó la columna de desempate a las tres lecturas.

- Ubicación: cloudflare/src/datos/control.ts:106 (`leerClicks`), cloudflare/src/datos/whatsapp.ts:77 (`leerClicksWhatsapp`), cloudflare/src/datos/calendario.ts:67 (`leerSalidasCalendario`)
- Qué está mal: las tres lecturas ordenan sólo por `clicks DESC` / `salidas DESC`
  (`ORDER BY fecha, clicks DESC`), sin columna única de desempate. Con empates (habitual:
  dos páginas con el mismo número de clics) el orden de las filas es indeterminado entre
  ejecuciones.
- Cómo se dispara: correr `npm run leads` dos veces sobre el mismo rango de fechas y
  comparar la salida: filas con igual contador pueden aparecer en distinto orden. No
  afecta los datos ni el sitio, sólo el informe (y diffs espurios si alguien compara
  salidas).
- Arreglo mínimo propuesto: agregar la clave del otro eje al `ORDER BY`
  (`ORDER BY fecha, clicks DESC, origen` en whatsapp; `... , destino` en calendario;
  `..., carrera, origen` en `leerClicks`).

## Hallazgo 5 — baja — Alta de Teclab no idempotente en `sql/`

- **Cerrado como histórico documentado (17/12/2026).** Script ya ejecutado el 30/10/2026: se agregó en el encabezado la advertencia de NO re-ejecutar y usar SQL fechado con `WHERE`/`NOT EXISTS` para cambios nuevos. No se reescribieron los `INSERT` multilínea por riesgo mayor que el beneficio.

- Ubicación: sql/2026-10-30-altas-teclab-bloque4.sql:14 y :63
- Qué está mal: los dos `INSERT INTO carreras ... VALUES (...)` van sin `WHERE NOT EXISTS`,
  a diferencia del resto de los altas del sector
  (`sql/2026-10-29-alta-teclab-ambiental-videojuegos.sql`,
  `sql/2026-11-16-alta-teclab-gestion-ia.sql`,
  `sql/2026-11-20-altas-teclab-2027.sql`, que sí lo llevan). `carreras.nombre` no es
  único: nada en la base impide la segunda fila.
- Cómo se dispara: reintentar el script —por un timeout, o porque alguien no sabe si ya
  corrió— duplica «Comercio Electrónico (e-commerce)» y «Diseño de Producto Digital».
  Las dos copias quedan `activa = 1`, así que el catálogo, `/teclab` y el selector de
  inscripción muestran la carrera repetida y el sitemap publica dos fichas con el mismo
  slug (colisión de ruta).
- Arreglo mínimo propuesto: envolver cada `INSERT` como los otros archivos
  (`INSERT ... SELECT ... WHERE NOT EXISTS (SELECT 1 FROM carreras WHERE instr(lower(nombre), '...') > 0)`)
  y, antes del alta, un `SELECT id, nombre FROM carreras WHERE nombre LIKE 'Tecnicatura Superior en %' AND nivel LIKE 'Teclab%'`.

## Hallazgo 6 — baja — Índice del catálogo no usable por `NULLS LAST`

- **Arreglado (17/12/2026).** Migración `0020_indice_catalogo_nullslast.sql` con índice de expresión `carreras(ifnull(orden, 2147483647), id) WHERE activa = 1`, aplicada en D1 producción. Las 7 consultas del catálogo ordenan por la misma expresión; prueba `tests/indice-catalogo.test.mjs` verifica por `EXPLAIN QUERY PLAN` que usa el índice sin `TEMP B-TREE` y que los `NULL` siguen al final.

- Ubicación: cloudflare/migrations/0001.sql:29 (índice) contra cloudflare/src/datos/repositorio.ts:18 y cloudflare/src/datos/carreras.ts:12
- Qué está mal: el índice es `carreras_catalogo_orden ON carreras(orden, id) WHERE activa = 1`
  y las consultas piden `ORDER BY orden NULLS LAST, id`. SQLite ordena los `NULL` primero
  por omisión; al pedir `NULLS LAST` el índice no puede entregar el orden y el planificador
  agrega una ordenación completa (`USE TEMP B-TREE FOR ORDER BY`). `orden` es nullable en
  el esquema (`orden INTEGER`, sin `NOT NULL`), así que el caso no es teórico.
- Cómo se dispara: cada request de la home, `/carreras`, `/teclab`, los selectores de
  inscripción y el test vocacional (`repositorio.ts:18`, `carreras.ts:12`,
  `teclab.ts:34` y `:54`, `vocacional.ts:9` y `:16`) recorre las carreras activas y
  ordena en memoria del motor. Con 88 carreras el costo es bajo, pero es trabajo repetido
  en la ruta más visitada y crece con el catálogo.
- Arreglo mínimo propuesto: alinear el orden con el índice: o bien `ORDER BY orden, id`
  (nulos primero) en el código, o bien un índice `ON carreras(ifnull(orden, 2147483647), id)`
  con el `ORDER BY ifnull(orden, 2147483647), id`. El primero es un cambio de una línea;
  el segundo, una migración nueva.

## Informativo

- Cuota con máximo 0 o negativo y ventana nula. `SQL_CUPO` (cloudflare/src/datos/control.ts:5-13)
  concede una vez con `?2 = 0` o negativo (el `INSERT` inicial no pasa por el `WHERE`) y no
  expira cuando `ventanaSegundos` es `NULL` (`strftime(..., NULL)` devuelve `NULL` y la
  comparación da `NULL`). **No es bug a corregir**: `cloudflare/tests/rate-limit.test.mjs`
  lo fija a propósito como «peculiaridades SQL conservadas» y todos los llamadores pasan
  valores positivos (5, 12, 20, 60, 240 y 600 s).

### Cobertura

Revisado entero: `cloudflare/migrations/0001`–`0018`, los 21 módulos de
`cloudflare/src/datos/` y los 22 scripts de `sql/`, cruzando cada proyección y cada
`ON CONFLICT` contra los índices, `CHECK` y defaults reales.

Sin confirmar (no se alcanzó a leer con la lupa necesaria; revisar antes de firmar):
`sql/2026-11-28-faq-teclab-tanda3.sql` (desde el tercer `UPDATE`), `sql/2026-11-28-faq-teclab-tanda4a.sql`,
`sql/2026-11-28-faq-teclab-tanda4b.sql` y `sql/2026-10-30-planes-teclab-oficiales.sql`.
También quedan sin verificar los `UPDATE ... WHERE id = N` que dependen de ids fijos sin
`nombre` en el `WHERE` (por ejemplo `sql/2026-11-22-faq-teclab-redes-rrll-logistica.sql`),
que en una base con ids distintos escribirían sobre otra carrera en silencio.

## Verificado sin hallazgo

- **`PASOS_TECLAB` coincide con el `CHECK` de `teclab_embudo.paso`.** `lib/teclab-embudo.ts:40-42`
  declara `portada, cursada, plan, cierre, precio, preinscripcion, faq, formulario,
  perfil, oficial, relacionadas`, en ese orden; `cloudflare/migrations/0018_teclab_embudo_preinscripcion.sql:19`
  tiene el mismo `CHECK` con los mismos once valores. `PASOS_MODAL_TECLAB` y
  `PASOS_FICHA_TECLAB` son subconjuntos, y `pasoValido` (`lib/teclab-embudo.ts:88`) rechaza
  antes del `INSERT`, así que el `CHECK` no puede abortar un evento válido.
- **`EVENTOS_VOCACIONAL_MEDIDOS` coincide con el `CHECK` de `vocacional_embudo.evento`.**
  `lib/vocacional-analytics.ts:22-27` lista `vocacional-iniciado, vocacional-pregunta,
  vocacional-completado, vocacional-salida`; `cloudflare/migrations/0014_vocacional_embudo.sql:14-17`
  tiene exactamente esos cuatro. `TOPE_PREGUNTA = 30` (`cloudflare/src/datos/vocacional-embudo.ts:28`)
  coincide con `pregunta BETWEEN 1 AND 30` de la misma migración.
- También coinciden `SUPERFICIES_TECLAB`/`EVENTOS_TECLAB` con sus `CHECK` de 0018 y
  `TOPE_SLUG = 120` con `length(carrera) BETWEEN 1 AND 120`.

## Recuento

| Severidad | Cantidad |
| --- | --- |
| crítica | 0 |
| alta | 0 |
| media | 3 |
| baja | 3 |

Los seis hallazgos son de lectura de datos que ya existe o de un script que se corre a
mano: ninguno rompe el insert de un formulario ni filtra SQL armado con datos de usuario.
