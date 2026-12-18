# Bugs del sector newsletter

Sector revisado: `cloudflare/src/api/newsletter.ts`, `cloudflare/src/api/newsletter-baja.ts`,
`cloudflare/src/datos/newsletter.ts`, `cloudflare/src/datos/newsletter-envios.ts`,
`cloudflare/src/pages/api/newsletter.ts`, `cloudflare/src/pages/api/newsletter/baja.ts`,
`cloudflare/src/pages/newsletter/baja.astro`, las tablas de newsletter de
`cloudflare/migrations/` (`0005.sql`, `0010.sql`) y los llamadores que las usan
(`cloudflare/src/operativa/consumidores.ts`, `cloudflare/src/api/formularios.ts`,
`cloudflare/src/operativa/produccion.ts`).

## Hallazgo 1 — alta — el enlace «Anular suscripción» de los mails de precio no da de baja las novedades

- **Estado: arreglado (07/12/2026).** `darDeBaja` apaga todas las filas del mismo correo (subconsulta por id), no sólo la del enlace. Verificado con `tests/apoyo-faq-baja.test.mjs`: «el id general apaga también la suscripción por carrera del mismo correo».

- Ubicación: `cloudflare/src/datos/newsletter.ts:62-73` (`idParaBaja`) y `cloudflare/src/datos/newsletter.ts:76-83` (`darDeBaja`); disparador en `cloudflare/src/operativa/consumidores.ts:203` y `cloudflare/src/api/formularios.ts:193`.
- Qué está mal: `idParaBaja` crea o devuelve la fila **general** (`carrera_id NULL`, `activo = 0`), que es otra fila distinta de la suscripción por carrera que crea `suscribirNewsletter`. El cron sólo mira filas activas con carrera (`cloudflare/src/api/newsletter.ts:125-127`), así que `darDeBaja` sobre el id general no cambia el flag que decide el envío. El enlace del pie da de baja una fila inerte y la persona sigue recibiendo el newsletter semanal.
  Verificado con `sqlite3 :memory:` aplicando el esquema de `0005.sql` y el SQL real de los dos archivos: con una fila por carrera `activo = 1` para `ana@example.com`, `idParaBaja` devolvió un id nuevo (fila general) y después de `darDeBaja` sobre ese id la fila de carrera seguía en `activo = 1`. La misma corrida mostró que la re-alta por carrera devuelve el id original.
- Cómo se dispara: alguien se suscribe a las novedades de una carrera desde un formulario (o completa la preinscripción con la casilla, tildada de entrada). Ese envío crea la fila por carrera (`newsletter-alta`) y, a la vez, el mail de precio se encola sin `newsletter: true` (`cloudflare/src/api/formularios.ts:193`), o bien la carrera es de Siglo 21 y `consumidores.ts:203` nunca usa el id de la suscripción porque exige `nivel.startsWith('Teclab')`. En cualquiera de los dos casos el pie del mail de precio lleva el id de la fila general: al hacer clic, la página confirma «Listo, no vas a recibir más novedades» (`cloudflare/src/pages/newsletter/baja.astro`) y los mails siguen llegando, sin error ni registro.
- Arreglo mínimo propuesto: que el mail de precio use el id de la suscripción cuando exista una fila activa para ese correo (buscar por `email` y devolver el id de la fila con carrera, no la general), y que `darDeBaja`, cuando reciba un id general, apague también las filas activas de ese mismo correo; si se prefiere una sola fila, que `idParaBaja` garantice que la baja apaga todas las filas del email.

## Hallazgo 2 — media — el id de baja no expira ni cambia al renovar el consentimiento (enlace viejo sigue vigente)

- **Arreglado (18/12/2026).** Migración `0021_baja_token.sql` aplicada en D1: columnas `baja_token` (32 hex), `baja_token_expira_at` y `baja_token_legacy_hasta` (90 días para enlaces viejos). `suscribirNewsletter` rota el token y borra la ventana legada al renovar; `tokenDeBaja` lo renueva si falta o venció; las URLs de baja (mail de precio, newsletter semanal, correo de prueba) llevan `id` + `token`; `manejarBaja`/`darDeBaja` exigen token vigente (o ventana legada sin token). Pruebas en `apoyo-faq-baja.test.mjs`, `newsletter.test.mjs` y `paridad.test.mjs`.

- Ubicación: `cloudflare/src/datos/newsletter.ts:21-28` (`SQL_SUSCRIBIR`) y `cloudflare/src/datos/newsletter.ts:76-83` (`darDeBaja`).
- Qué está mal: el upsert del alta no reemplaza `id` y devuelve el existente (`RETURNING id` sin tocar la columna), y la baja es una capacidad opaca que se valida sólo por ese UUID, sin token por consentimiento ni expiración. Un enlace de un mail viejo sigue dando de baja a quien volvió a suscribirse después. El comportamiento está fijado por el test `cloudflare/tests/apoyo-faq-baja.test.mjs` («alta posterior renueva consentimiento», que espera el mismo `SUSCRIPCION_ID` después de la baja y la re-alta).
- Cómo se dispara: la persona se da de baja, después se suscribe otra vez (o el operador la re-suscribe con un formulario), y más adelante alguien abre o reenvía un mail anterior; el clic en «Anular suscripción» apaga el consentimiento nuevo sin que la persona lo haya pedido.
- Arreglo mínimo propuesto: guardar un token de baja por consentimiento (columna nueva o tabla aparte) que se regenere en cada alta y que `darDeBaja` exija junto con el id; aceptar el id solo como compatibilidad para los mails ya enviados, con vencimiento explícito.

## Hallazgo 3 — media — el `LIMIT 50` sin cursor deja filas trabadas al frente y puede frenar todo el envío

- **Arreglado (18/12/2026).** Migración `0022_newsletter_barrido.sql` (tabla `newsletter_barrido` con cursor clave `(ultimo_envio_at, id)`), aplicada en D1 producción. El barrido pide 50 después del cursor, guarda la última fila procesada y da la vuelta al principio si no quedan más; así las filas trabadas al frente no bloquean a las siguientes. Prueba nueva en `tests/newsletter.test.mjs` con 51 inválidas y una válida al final.

- Ubicación: `cloudflare/src/api/newsletter.ts:121-134` (consulta de candidatas y el `LIMIT` de `POR_CORRIDA`), `cloudflare/src/api/newsletter.ts:184-207` (salteos sin reclamar), `cloudflare/src/api/newsletter.ts:29` (`POR_CORRIDA = 50`).
- Qué está mal: la consulta ordena por `(s.ultimo_envio_at IS NOT NULL), s.ultimo_envio_at ASC` y corta en 50 sin cursor ni rotación. Las filas que se saltean antes de reclamar (correo con forma inválida importado, `:192-193`, o carrera sin entrada en `vigentes`, `:207`) conservan `ultimo_envio_at NULL`, así que vuelven a ocupar las primeras posiciones en cada corrida y nunca salen de la ventana. Con 50 o más de esas, ninguna otra suscripción recibe nada. El proyecto ya resolvió ese problema para el outbox con `outbox_barrido` (`cloudflare/src/operativa/outbox.ts:151`), pero no para el newsletter.
- Cómo se dispara: hay filas viejas con correo roto (el propio código lo contempla en el comentario de `:190-191` y el test `newsletter: una suscripción importada con correo inválido se saltea sin reclamar`) o una carrera que entra en la consulta pero no en `carrerasConPrecioVigente` (por ejemplo, un nombre de `PRECIOS_PENDIENTES` en `components/formularios/casas.ts:416-420` con fila de precio todavía vigente, o un `conceptos` ilegible). Cada corrida diaria suma más salteos fijos y menos cupo real.
- Arreglo mínimo propuesto: rotar la consulta con un cursor durable, como `outbox_barrido`, o excluir esas filas en SQL (validar la forma del correo y la condición de precio en la misma consulta) y contar los salteos por motivo para que se vean.

## Hallazgo 4 — media — un reclamo `en-curso` o `ambiguo` queda trabado para siempre y no hay forma de reconciliarlo

- **Arreglado (17/12/2026).** Al reclamar queda `en-curso`; justo antes de llamar al proveedor pasa a `ambiguo` (`marcarLlamado`), así un `en-curso` sin llamada se puede liberar solo si venció (>15 min) al inicio de cada corrida. Un `ambiguo` nunca se reenvía a ciegas: si lleva >24 h se avisa por Telegram (`entorno.avisar`) y queda para reconciliación manual (SQL documentado). Pruebas nuevas en `tests/newsletter.test.mjs`.

- Ubicación: `cloudflare/src/datos/newsletter-envios.ts:25-46` (`SQL_RECLAMAR`), `cloudflare/src/datos/newsletter-envios.ts:5-11` (comentario del contrato), `cloudflare/src/api/newsletter.ts:196-208`.
- Qué está mal: el upsert del reclamo sólo permite volver a tomarlo en `error`, o en `enviado` cuando ya pasaron los siete días; `en-curso` y `ambiguo` no tienen vencimiento ni reintento. Si el isolate muere después de `reclamarEnvio` y antes de llamar al transporte, la suscripción no vuelve a recibir nunca más, y la corrida sólo lo cuenta como «salteado» (`cloudflare/src/api/newsletter.ts:207`). Busqué en `cloudflare/src`, `herramientas` y `cloudflare/scripts` una ruta o un script que resetee esos estados: no existe; el outbox sí tiene el suyo (`cloudflare/src/operativa/outbox.ts:177`).
- Cómo se dispara: un deploy, un OOM o un corte del runtime entre el reclamo y el envío deja la fila `en-curso`; o el transporte tira un error no clasificado y deja `ambiguo`. No hay alerta, ni comando, ni consulta de control: la persona deja de recibir el newsletter en silencio.
- Arreglo mínimo propuesto: agregar un vencimiento (por ejemplo, `en-curso` libre después de N horas sin confirmación) y una consulta o ruta de reconciliación que liste `en-curso`/`ambiguo` con antigüedad; avisar por Telegram cuando haya filas trabadas más de un día.

## Hallazgo 5 — media — la tabla no impone el correo en minúsculas y la unicidad depende del texto exacto (a confirmar)

- **Arreglado (18/12/2026).** Revisado en D1 producción: 0 filas con `email <> lower(trim(email))` y 0 duplicados por correo normalizado + carrera (153 filas). Migración `0023_normalizar_email_newsletter.sql` aplicada: normaliza existentes, agrega índice único sobre `(lower(trim(email)), ifnull(carrera_id,0))` y triggers que rechazan `email` sin normalizar en INSERT/UPDATE. Prueba nueva en `tests/newsletter.test.mjs`.

- Ubicación: `cloudflare/migrations/0005.sql:47` (CHECK del email) y `cloudflare/migrations/0005.sql:61-62` (índice único sobre `email, ifnull(carrera_id, 0)`); comparar con `cloudflare/migrations/0001.sql:46` (`reservas_mail_precio`, que sí exige `email = lower(trim(email))`).
- Qué está mal: el alta normaliza en código (`correo()`, `cloudflare/src/datos/newsletter.ts:31-39`), pero la base acepta cualquier capitalización. Si hay filas viejas con mayúsculas, el índice único no las une con la fila nueva del mismo correo: quedan dos suscripciones para la misma persona y carrera, el cron manda el mismo mail dos veces y `idParaBaja` no encuentra la fila que el envío usa. **A confirmar**: depende de los datos de producción, que no consulté (requiere autorización de D1); el esquema local y los tests no tienen esos casos.
- Cómo se dispara: una fila importada de la etapa anterior con `Ana@Example.com` convive con `ana@example.com` creada por un formulario para la misma carrera; ambas quedan `activo = 1` y reciben el envío semanal.
- Arreglo mínimo propuesto: agregar a `suscripciones_newsletter` un CHECK `email = lower(trim(email))` (con una migración que primero normalice las filas existentes) y, mientras tanto, buscar y reparar duplicados por `lower(email), ifnull(carrera_id, 0)`.

## Hallazgo 6 — baja — el tope de cuerpo de la baja sólo se aplica si viene `content-length`

- **Arreglado (07/12/2026).** El cuerpo se lee con tope también sin `content-length`; al pasarse responde 413.

- Ubicación: `cloudflare/src/api/newsletter-baja.ts:14-18`.
- Qué está mal: el tope de 4 KB se compara contra la cabecera `content-length` sólo cuando está presente; con un cuerpo chunked, o con una cabecera no numérica (`Number(...)` da `NaN` y la comparación es falsa), se llama `request.formData()` sin tope y recién después se valida el id. El comentario del archivo dice que 4 KB sobran, pero la cota no se cumple.
- Cómo se dispara: un POST a `/api/newsletter/baja` sin `content-length` y con un cuerpo grande hace que el Worker parsee el formulario completo en memoria antes de descartarlo con 400.
- Arreglo mínimo propuesto: leer el cuerpo con un tope explícito (por ejemplo, `request.arrayBuffer()` con verificación de tamaño, o rechazar cuando no haya `content-length` declarado) y parsear el formulario sólo después de esa comprobación.

## Hallazgo 7 — baja — la corrida del newsletter devuelve 200 aunque fallen todos los envíos

- **Arreglado (07/12/2026).** Si no salió ninguno y hubo fallos, responde 503.

- Ubicación: `cloudflare/src/api/newsletter.ts:279-280`, con el despacho en `cloudflare/src/operativa/produccion.ts:238-241`.
- Qué está mal: `manejarNewsletter` responde 200 con el resumen aunque `fallidos` sea igual a `candidatas`; el despacho de `produccion.ts` propaga ese 200 y no avisa por Telegram para la tarea `newsletter` (a diferencia de `digest`, que devuelve 503 cuando no envió, `produccion.ts:202`). Un proveedor caído o un rechazo general pasan como corrida exitosa para el cron y para cualquier monitor que sólo mire el estado HTTP.
- Cómo se dispara: el binding de correo rechaza todo (remitente no verificado, cuota, error del proveedor). Los 50 candidatos fallan, el handler contesta 200 con `fallidos: 50` y nadie se entera salvo quien lea los logs del Worker.
- Arreglo mínimo propuesto: devolver 502/503 cuando `enviados = 0` y `fallidos > 0`, y avisar por Telegram en el tema del cron cuando `fallidos` supere un umbral o haya reclamos trabados.

## Recuento por severidad

- Críticas: 0
- Altas: 1
- Medias: 4
- Bajas: 2

## Verificado sin hallazgo

- `ON CONFLICT(email, ifnull(carrera_id, 0))` con el índice de expresión de `0005.sql`: válido en SQLite y cubierto por los tests sobre workerd; no duplica la suscripción.
- `confirmarEnvio` con `changes() = 1` en la segunda sentencia del `batch`: `newsletter_envios` y `ultimo_envio_at` quedan escritos juntos (lo afirma `cloudflare/tests/newsletter.test.mjs`).
- Doble envío entre dos corridas simultáneas: el reclamo de `newsletter-envios.ts` lo evita (test «dos corridas simultáneas reclaman una sola vez»).
- `rechazoBearer` (`cloudflare/src/api/auth.ts:9-28`): comparación en tiempo constante con SHA-256 y 503 si falta `CRON_SECRET`; sin secreto no lee la base ni manda.
- Id de baja adivinable o enumerable: UUID v4 opaco; no se consulta por email en la baja y un id inexistente responde igual que uno existente (sin filtración de existencia).
- Regla de los siete días y zona horaria: `limite` en ISO UTC compara bien contra `ultimo_envio_at`, y `fechaArgentina` se usa tanto en candidatas como en `resultadoPrecio`; no hay corrimiento de un día.
- Escape del HTML de los mails: `bajaUrl` va escapada en las dos plantillas (`components/formularios/mail-precio.ts`) y el correo se valida contra CRLF en `correo()`.
- Bajas del cron: `s.activo = 1` en la consulta y `darDeBaja` escribiendo `activo = 0` son coherentes para la fila de la suscripción real; el defecto es el hallazgo 1, no este flag.
- Falta de `await`: revisadas las dos consultas de datos, el reclamo, la confirmación y la baja; todas las escrituras y lecturas de D1 están esperadas.
