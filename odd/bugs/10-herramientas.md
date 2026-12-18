# Bugs — herramientas y scripts de control (sector 10)

Revisión de sólo lectura de `herramientas/*.mjs`, `cloudflare/scripts/*.mjs` (incluidos `publicar.mjs` y `canary.mjs`) y, de forma superficial, `scripts/*.mjs`.
Códigos pactados: 0 = todo bien, 1 = encontró un problema, 2 = faltó una fuente / no se pudo verificar.

## Hallazgo 1 — alta — unos chequeos no verificados salen con código 0

- **Estado: arreglado (07/12/2026).** `indeterminado` sale con 2; sólo una falla real sale con 1.

- Ubicación: `herramientas/vigilancia.mjs:403` (ver también `interpretarCalidad` en `:180-208` e `interpretarAudit` en `:113-147`)
- Qué está mal: el cierre de `main()` es `process.exit(veredicto.estado === 'problema' ? 1 : 0)`. Cualquier veredicto `indeterminado` —calidad sin ninguna revisión informada, o sólo revisiones `no-verificado`, o `npm audit` que no devolvió JSON— termina en código 0. El comentario de `interpretarCalidad` dice explícitamente que «no es una falla, pero tampoco un aprobado», y el pacto pide 2 para eso.
- Cómo se dispara: se corre `npm run vigilancia calidad` con la máquina sin las referencias visuales o con un motor de navegador caído; `calidad.mjs` imprime sólo líneas `no-verificado`, `interpretarCalidad` devuelve `estado: 'indeterminado'` y el proceso sale 0. Igual con `npm audit` sin red (`interpretarAudit` devuelve `indeterminado`). El cron y cualquier envoltorio lo leen como verde.
- Arreglo mínimo propuesto: distinguir los tres estados al salir: `process.exit(veredicto.estado === 'problema' ? 1 : veredicto.estado === 'indeterminado' ? 2 : 0)`, y ajustar `interpretarCalidad` para que `sinVerificar.length > 0` sin fallas reales sea `indeterminado` (ya lo es) y no se pierda en el código de salida. (texto, no lo apliques)

## Hallazgo 2 — alta — el freno de UPDATE/DELETE sin WHERE se desactiva con un WHERE en otra sentencia

- **Estado: arreglado (07/12/2026).** La guarda evalúa sentencia por sentencia e ignora el contenido de los literales (un `;` o un `where` dentro de un texto no cuenta). Probado con seis casos, incluido `UPDATE t SET a='x;y' WHERE id=1` (no bloquea) y `UPDATE t SET nota='where falaz'` (bloquea).

- Ubicación: `herramientas/d1.mjs:44`
- Qué está mal: la guarda es `/\b(update|delete)\b(?![\s\S]*\bwhere\b)/i` aplicada al script entero (`sinComentarios`). El lookahead mira todo el texto que sigue: si existe **cualquier** `where` más adelante —en otra sentencia del mismo archivo, en otro `UPDATE` que sí lleva `WHERE`, o incluso antes del `DELETE` en un script de varias líneas— el freno no dispara para la sentencia desnuda.
- Cómo se dispara: `npm run db:d1 -- --archivo sql/limpieza.sql --escribir` con `UPDATE carreras SET activa = 0; SELECT 1 WHERE 0;` (o con dos `UPDATE`, el segundo con `WHERE`): el primer `UPDATE` toca la tabla entera y `d1.mjs` no lo frena aunque `--sin-red` no se haya pasado.
- Arreglo mínimo propuesto: partir `sinComentarios` por `;` y evaluar la guarda sentencia por sentencia, anclada al inicio (`/^\s*(update|delete)\b(?![\s\S]*\bwhere\b)/i` sobre cada trozo), rechazando si alguna sentencia sin `WHERE` aparece y no se pasó `--sin-red`. (texto, no lo apliques)

## Hallazgo 3 — alta — una tabla ilegible en la auditoría de contenido se reporta como «Sin problemas»

- **Estado: arreglado (07/12/2026).** Las lecturas fallidas van a una sección `SIN FUENTE` y el script sale con 2 cuando no hubo problemas pero faltó una fuente.

- Ubicación: `herramientas/auditar-contenido.mjs:150-160` (materias) y `:168-176` (novedades); cierre en `:252-259`
- Qué está mal: las lecturas de `materias` y `novedades` están en `try/catch` y el fallo se convierte en `aviso(...)`. Los avisos no bloquean: al final `if (problemas.length === 0) { console.log('\nSin problemas.'); process.exit(0); }`. Una consulta que falla (tabla ausente, credencial vencida, wrangler caído) se presenta como auditoría limpia y con código 0, cuando en realidad no se verificó nada de ese bloque.
- Cómo se dispara: `npm run auditar` con la sesión de wrangler vencida a mitad de corrida o con la tabla `novedades` renombrada; la fila de cabecera imprime `Materias activas: ? — Novedades publicadas: ?` y el script sale 0.
- Arreglo mínimo propuesto: acumular las fuentes no leídas (`sinFuente.push('materias')`) y, si hay alguna, salir con `process.exit(2)` después del informe, sin depender de que además haya problemas. (texto, no lo apliques)

## Hallazgo 4 — alta — el informe SEO cierra en verde cuando no pudo leer el sitemap o no pudo inspeccionar ninguna URL

- **Estado: arreglado (07/12/2026).** `urlsDelSitemap` devuelve `null` si falla, la corrida marca `fuenteIncompleta` y sale con 2 (o 1 si además hay diferencias reales). También se agregó timeout a esas dos llamadas.

- Ubicación: `herramientas/seo-semanal.mjs:164` (`urlsDelSitemap`), `:92` (`inspeccionar`), `:512-548` (bloque de indexación) y `:573` (`process.exit`)
- Qué está mal: si `/sitemap.xml` responde distinto de 200 se agrega una línea a `contexto` y se devuelve `[]`; el bloque `if (urls.length)` no corre y no se genera ningún problema. Si las inspecciones corren pero **todas** fallan (`i.error`, por 429 o 5xx de la API), cada una sólo deja una línea de contexto y `problemas` sigue vacío. En ambos casos el cierre es `process.exit(problemas.length ? 1 : 0)` → 0 con el informe diciendo que no se pudo verificar.
- Cómo se dispara: `npm run seo` con el sitio caído (sitemap 503) o con la cuota de `urlInspection` agotada; el informe sale con `Indexacion: 0 de 115 URLs` (o sin bloque) y código 0, y el cron de vigilancia lo registra como ok.
- Arreglo mínimo propuesto: tratar la falta de fuente como resultado: si el sitemap no se leyó o si `inspecciones.every(i => i.error)`, salir con `process.exitCode = 2` y una línea explícita en el informe; reservar 1 para diferencias reales. (texto, no lo apliques)

## Hallazgo 5 — alta — los pedidos a Google no tienen timeout y pueden colgar el cron

- **Estado: arreglado (07/12/2026).** Los tres `fetch` de `gsc.mjs` llevan `AbortSignal.timeout` (30 s; 45 s para `searchAnalytics`).

- Ubicación: `herramientas/gsc.mjs:44` (token), `:64` (sitemaps), `:78` (searchAnalytics); consumidos por `herramientas/seo-semanal.mjs` (cron `npm run seo`) y `herramientas/leads.mjs:190`
- Qué está mal: los tres `fetch` van sin `signal`. Si Google acepta la conexión y no responde, el proceso espera indefinidamente. El resto del sector sí lo hace (`leads.mjs:210` usa `AbortSignal.timeout(45000)`; `seo-paginas.mjs` usa 30 s), así que la omisión es real y no una convención distinta.
- Cómo se dispara: una corrida del chequeo SEO con la red degradada queda colgada hasta que alguien mata el proceso; en el cron de la máquina de casa la corrida anterior nunca termina y el log no se escribe.
- Arreglo mínimo propuesto: agregar `signal: AbortSignal.timeout(30000)` a los tres `fetch` de `gsc.mjs` (y `45000` para `searchAnalytics` con `rowLimit: 5000`, como ya hace `leads.mjs`). (texto, no lo apliques)

## Hallazgo 6 — media — rutas con espacios o caracteres especiales rompen la ubicación de wrangler

- **Arreglado (07/12/2026).** `fileURLToPath` en los tres scripts.

- Ubicación: `herramientas/d1-consulta.mjs:10`, `herramientas/d1-wrangler.mjs:20`, `herramientas/respaldo-d1.mjs:13`
- Qué está mal: los tres calculan la raíz con `path.resolve(new URL('..', import.meta.url).pathname)`. `URL.pathname` viene percent-encoded: con un espacio en la ruta del repo devuelve `%20`, con `#` devuelve `%23`. La ruta a `cloudflare/node_modules/wrangler/bin/wrangler.js` queda inválida. El resto del sector usa `fileURLToPath` o `import.meta.dirname`, así que es una inconsistencia concreta, no una hipótesis.
- Cómo se dispara: clonar el repo en `~/Escritorio/mi copia/proyecto-cau` (o mover la carpeta a una ruta con acento codificado). `npm run auditar`/ `db:d1`/ `db:respaldo` fallan con `ENOENT` o, en `d1.mjs`, con «No está Wrangler en cloudflare/node_modules». Hoy no se dispara porque la ruta actual no tiene espacios.
- Arreglo mínimo propuesto: reemplazar por `fileURLToPath(new URL('..', import.meta.url))` en los tres archivos. (texto, no lo apliques)

## Hallazgo 7 — media — el borrado de la skill sincronizada usa un nombre que viene del repositorio

- **Arreglado (07/12/2026).** El `name` tiene que ser un único segmento válido antes de borrar.

- Ubicación: `herramientas/sincronizar-skills.mjs:42-48` (`nombreDeclarado`) y `:70-72` (`rmSync`)
- Qué está mal: `nombreDeclarado()` devuelve el `name:` del frontmatter sin sanear y el borrado es `rmSync(path.join(DESTINO, nombre), { recursive: true, force: true })`, con `DESTINO = ~/.codex/skills`. Un `name: ../../.ssh` o un valor absoluto hace que se borre una carpeta fuera del destino, de forma recursiva.
- Cómo se dispara: un error de tipeo o una edición maliciosa en el `SKILL.md` de una de las seis skills listadas; al correr `node herramientas/sincronizar-skills.mjs` se borra la carpeta apuntada antes de copiar. La verificación de frontmatter valida que exista, no qué contiene.
- Arreglo mínimo propuesto: rechazar el nombre salvo que cumpla `/^[a-z0-9][a-z0-9._-]*$/` (sin barras, sin `..`) y, antes del `rmSync`, comprobar que `path.resolve(DESTINO, nombre)` empieza con `DESTINO + path.sep`. (texto, no lo apliques)

## Hallazgo 8 — media — las referencias visuales se regeneran incompletas y el script sale en verde

- **Arreglado (07/12/2026).** Las capturas faltantes cuentan y el script sale con 1.

- Ubicación: `cloudflare/scripts/actualizar-referencias-visuales.mjs:31-33` y `:51`
- Qué está mal: cuando falta una captura, el `if (!existsSync(origen))` imprime `Falta la captura …` y hace `continue` sin contarla; el cierre informa `${nombres.length} referencias`, que es el total esperado y no el efectivamente escrito. Código de salida siempre 0 (no hay `process.exitCode`). Las referencias que quedan viejas no se notan hasta que el test de paridad falla o, peor, pasa comparando contra una foto vieja.
- Cómo se dispara: correrlo después de un e2e que falló en una ruta (el e2e deja capturas parciales): las demás referencias se sobrescriben y la faltante queda con el contenido anterior, con el resumen diciendo que se actualizaron todas.
- Arreglo mínimo propuesto: contar las escritas y las faltantes, imprimir `${escritas} referencias · ${faltantes} faltantes` y terminar con `process.exitCode = faltantes ? 1 : 0`. (texto, no lo apliques)

## Hallazgo 9 — baja (a confirmar) — pedidos manuales sin timeout en IndexNow y en la publicación de informes

- **Arreglado (07/12/2026).** `AbortSignal.timeout` en las dos herramientas.

- Ubicación: `herramientas/indexnow.mjs:26` y `:33`; `herramientas/publicar-informe.mjs:58`
- Qué está mal: los tres `fetch` van sin `signal`. En `indexnow` además el aviso se lee al arrancar (top-level await) antes de cualquier validación, así que un cuelgue deja el proceso sin mensaje. Son herramientas manuales, no del cron, por eso queda como baja. **A confirmar**: no verifiqué cuánto tarda el borde de Cloudflare en cortar una conexión colgada; con un corte del sistema operativo el impacto es menor.
- Cómo se dispara: `npm run indexnow` con la red a medias; el proceso queda esperando sin salida hasta Ctrl+C.
- Arreglo mínimo propuesto: agregar `AbortSignal.timeout(30000)` en los tres pedidos y atrapar el `AbortError` para reportar «no se pudo verificar» con código 2. (texto, no lo apliques)

## Hallazgo 10 — baja — una validación de `copia-local.mjs` nunca puede dispararse

- **Arreglado (07/12/2026).** Ahora valida que el `node_modules` de origen exista antes de enlazarlo.

- Ubicación: `herramientas/copia-local.mjs:346`
- Qué está mal: dentro del bucle `for (const modulo of ['node_modules', 'cloudflare/node_modules'])` la guarda es `if (!fs.existsSync(path.dirname(enlace))) throw new Error(…'no contiene el Worker'…)`, y `path.dirname(worktree/node_modules)` es el propio worktree, que siempre existe. La comprobación real («versión incompatible con el Worker») se hace después con `existsSync(path.join(paquete,'scripts/local.mjs'))`, así que la primera es código muerto que aparenta validar algo.
- Cómo se dispara: no rompe nada hoy; se dispara sólo como falsa sensación de seguridad si alguien lee esa línea como la guarda del worktree.
- Arreglo mínimo propuesto: borrar la guarda muerta o cambiarla por la comprobación real (`existsSync(path.join(worktree, modulo, 'package.json'))`) antes de crear el enlace. (texto, no lo apliques)

## Hallazgo 11 — baja (a confirmar) — el publicador no arranca si se lo invoca por un enlace

- **Arreglado (07/12/2026).** La comparación es por URL, no por texto.

- Ubicación: `cloudflare/scripts/publicar.mjs:311`
- Qué está mal: la guarda de ejecución es `fileURLToPath(import.meta.url) === process.argv[1]`, comparación de texto exacta. `import.meta.url` viene resuelto (sin enlaces) y `process.argv[1]` no, así que invocado a través de un symlink la comparación falla, `main()` no corre y el proceso termina con código 0 sin imprimir nada. `cloudflare/scripts/local.mjs` ya usa la forma correcta (`pathToFileURL(process.argv[1]).href === import.meta.url`). **A confirmar**: no probé el caso; depende de cómo se invoque en cada máquina (por `npm run` el camino es absoluto y funciona).
- Cómo se dispara: `node /ruta/con/symlink/publicar.mjs --publicar`: sale 0 sin plan, sin build y sin deploy; un envoltorio lo lee como publicación exitosa.
- Arreglo mínimo propuesto: usar `if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)`, como en `local.mjs`. (texto, no lo apliques)

## Hallazgo 12 — baja (a confirmar) — el ID de versión del canary depende del texto en inglés de wrangler

- **Arreglado (17/12/2026).** Se conserva el regex actual y, si el texto no se reconoce, se consulta `wrangler versions list --json` y se toma la versión cuyo `workers/message` coincide con `sha=… riesgo=…` (se verificó que `versions upload` de wrangler 4.158 no acepta `--json`). Pruebas nuevas en `tests/canary.test.mjs`.

- Ubicación: `cloudflare/scripts/canary.mjs:36`
- Qué está mal: `versionIdDeUpload()` extrae el ID con `/Worker Version ID:\s*([0-9a-f-]{36})/i` de la salida de `wrangler versions upload`. Si wrangler cambia ese mensaje o lo migra a `--json`, todos los deploys fallan en «Wrangler no devolvió un Worker Version ID válido» (falla cerrada, no verde, pero bloquea la publicación entera). **A confirmar** por versión: verifiqué el literal en wrangler 4.158.0 (`node_modules/wrangler/wrangler-dist/cli.js:183479`) y hoy existe.
- Cómo se dispara: subir `wrangler` en `cloudflare/package.json` a una versión que cambie el formato de log; el canary aborta en el primer paso posterior al upload.
- Arreglo mínimo propuesto: preferir `wrangler versions upload --json` y parsear el JSON, dejando el regex como respaldo; o al menos tolerar el mensaje «Uploaded … version …» además del actual. (texto, no lo apliques)

## Recuento por severidad

- Crítica: 0
- Alta: 5 (hallazgos 1-5)
- Media: 3 (hallazgos 6-8)
- Baja / a confirmar: 4 (hallazgos 9-12)
- Total: 12

## Qué no se revisó

Los `scripts/*.mjs` de folletos (`generar-folleto-*.mjs`, `generar-fondo-folleto-computacion.mjs`, `generar-folletos-whatsapp.mjs`) y `scripts/descargar-assets-teclab.mjs`: sólo se les hizo una lectura superficial de escrituras y borrados; no son scripts de control ni los corre ningún cron.
