# Operativa: outbox, colas, transportes y digest

Sector auditado: `cloudflare/src/operativa/{outbox,colas,consumidores,transportes,mensajes,digest,digest-teclab,telegram,analytics,produccion}.ts`.
Sólo lectura: no se ejecutó código, no se tocó la red, D1 ni producción.

## Hallazgo 1 — alta — El aviso de clase de apoyo llega con «Días: —» y «Horarios: —»

- **Estado: arreglado (07/12/2026).** `buildSolicitudClaseMessage` parsea `dias`/`horarios` del valor crudo con `listaDeTelegram` (el escapado previo rompía el JSON). Verificado en `tests/envios.test.mjs`, que ahora exige «Días: lunes» y «Horarios: 18:00» en el texto real.

- Ubicación: `cloudflare/src/operativa/mensajes.ts:213-214` (receptor) · `cloudflare/src/operativa/transportes.ts:96-99` (llamador) · `cloudflare/src/api/filas.ts:209` (escritura) · `cloudflare/migrations/0007.sql` (`dias TEXT NOT NULL CHECK (json_valid(dias) …)`)
- Qué está mal: `buildSolicitudClaseMessage` arma los días con `Array.isArray(fila.dias) ? … : '—'`, pero `textoTelegram` le pasa la fila cruda de D1 (`SELECT * FROM solicitudes_clase`). `dias` y `horarios` son columnas `TEXT` con JSON (serializadas en `sentenciaInsertClases`), así que en el Worker llegan como string, `Array.isArray` da `false` y el aviso sale con `📅 *Días:* —` y `⏰ *Horarios:* —`. El test de `cloudflare/tests/avisos.test.mjs:35-42` pasa un array a mano y `cloudflare/tests/envios.test.mjs:76-84` sólo verifica el nombre, por eso no se detecta: el único camino real está roto.
- Cómo se dispara: cualquier solicitud de clases (formulario `clase`, que inserta `dias`/`horarios` como JSON). El aviso de Telegram sale sin la información que necesita quien organiza la clase.
- Arreglo mínimo propuesto: en `buildSolicitudClaseMessage`, parsear antes de unir (`const lista = (v) => { try { const x = typeof v === 'string' ? JSON.parse(v) : v; return Array.isArray(x) ? x.join(', ') : '—'; } catch { return '—'; } }`) y aplicarlo a `dias`/`horarios`. Agregar al test una fila que venga como string JSON, como la de D1. (texto, no lo apliques)

## Hallazgo 2 — alta — La reserva de 168 h se consume antes de enviar: el mail de precio se pierde y el reintento explícito no sirve

- **Estado: arreglado (completado 17/12/2026).** La reserva se toma después de `marcarIntento`, y se libera cuando el transporte devuelve `sin-configurar`, cuando `marcarAmbiguo` devuelve false o lanza error de D1, y cuando el transporte rechaza con `ErrorRechazo` o `'rechazado'` (nada salió). Verificado en `tests/envios.test.mjs`: «un transporte sin configurar no consume la reserva de 168 h», «un rechazo conocido libera la reserva de 168 h» y «si D1 falla al marcar ambiguo, la reserva tomada se libera».

- Ubicación: `cloudflare/src/operativa/consumidores.ts:327` (reserva) y el bloque que sigue hasta `marcarIntento`/`marcarAmbiguo`/`transporte` (≈ 327-343) · `cloudflare/src/operativa/outbox.ts:214-223` (`reintentar`) · `cloudflare/src/datos/repositorio.ts:49` (`reservarMailPrecio`, ventana de 168 h)
- Qué está mal: `procesarFila` llama `reservarMailPrecio` antes de `marcarIntento` y de `marcarAmbiguo`, y la reserva no se libera nunca por fallo. Entonces: (a) si el transporte devuelve `'sin-configurar'`, `devolverSinTransporte` deja la fila `pendiente` pero la reserva ya quedó consumida; en el barrido siguiente (5 min) `reservarMailPrecio` devuelve `false` y la fila pasa a `omitido` con `reserva-vigente` —terminal—; (b) lo mismo con `reintentar` sobre una fila `error` con `limitar: true`, que es justamente la del formulario «Ver precio» (`cloudflare/src/api/formularios.ts:231`): el reintento manual se marca `omitido` por su propia reserva y no envía nunca. También se dispara con un solo error transitorio de D1 entre la reserva y el envío.
- Cómo se dispara: falta o falla el binding `EMAIL`, o un error de D1 en los dos `UPDATE` previos al envío, sobre una consulta de precio (Teclab) con `limitar: true`. El lead nunca recibe el precio y el estado queda `omitido`, que no se reintenta.
- Arreglo mínimo propuesto: reservar sólo cuando el transporte esté realmente configurado y después de `marcarAmbiguo` (o al menos después de `marcarIntento`), y liberar u omitir la reserva si el resultado es `sin-configurar`; en `reintentar`, si la reserva es de este mismo efecto, renovarla con `reservado_at` de la fila en vez de bloquear. (texto, no lo apliques)

## Hallazgo 3 — alta — El reclamo durable no vence ni se reconcilia: una fila `pendiente` puede quedar bloqueada para siempre

- **Estado: arreglado (completado 17/12/2026).** `liberarReclamosSinIntento` libera al inicio del barrido los reclamos vencidos de filas que siguen `pendiente`, aunque hayan pasado por `marcarIntento` (mientras siga pendiente no cruzó la frontera externa, que cambia a `ambiguo` en `marcarAmbiguo`), y limpia la reserva de 168 h tomada por ese intento. Además `devolverSinTransporte` borra el reclamo y `marcarIntento` exige el token. Verificado en `tests/operativa.test.mjs`, `tests/programados.test.mjs` y `tests/envios.test.mjs`.

- Ubicación: `cloudflare/src/operativa/outbox.ts:160-173` (`reclamarEfecto`/`liberarReclamo`) · `cloudflare/migrations/0008.sql:1-4` («Nunca expira ni se roba automáticamente») · `cloudflare/src/operativa/consumidores.ts` (`consumirEfecto`: el `finally` sólo libera si `completado || !intento.externo`)
- Qué está mal: el reclamo se libera en el `finally`, pero si el isolate muere entre `reclamarEfecto` y `marcarAmbiguo` la fila queda `pendiente` con reclamo, y nada lo borra: ni el cron, ni Queues, ni un vencimiento, ni un aviso. Ahí caen `prepararEfecto` (lecturas), `reservarMailPrecio` y, para `newsletter-alta`, la escritura real de `suscribirNewsletter`. La fila sigue apareciendo como pendiente pero `reclamarEfecto` devuelve `null` para siempre e `intentos` queda en 0, así que tampoco se distingue de «nunca intentado». `cloudflare/tests/recuperacion.test.mjs:136-160` lo documenta como «reconciliación manual», pero no hay endpoint, comando, alerta ni script que la haga: es pérdida silenciosa.
- Cómo se dispara: recarga o reciclado del aislado y cancelación del Worker durante el consumo (el propio repo lo prueba con `SIGKILL` en `cloudflare/tests/recuperacion.test.mjs`). Con la ventana de `prepararEfecto` (varias lecturas y escrituras), es cuestión de tiempo.
- Arreglo mínimo propuesto: agregar un reaper (o un `created_at` con vencimiento) que libere reclamos con la fila en `pendiente` e `intentos = 0` pasado un plazo, y un contador o alerta de «pendientes con reclamo» en la vigilancia; entretanto, un comando documentado de reconciliación. (texto, no lo apliques)

## Hallazgo 4 — media — El barrido cree tener transportes aunque no haya ninguno configurado

- **Estado: arreglado (completado 17/12/2026).** `crearTransportes` devuelve sólo los canales con configuración; un canal apagado ya no marca intentos ni consume la reserva. En `produccion.ts` la rama de efectos ahora sólo agrega `telegram` si `contexto.telegramConfig` existe, sin depender del filtro de `crearTransportes` ni del `!`. Verificado en `tests/envios.test.mjs` y `tests/produccion-operativa.test.mjs`.

- Ubicación: `cloudflare/src/operativa/produccion.ts` (rama `tarea === 'efectos'`: `...(contexto.telegram ? { telegram: contexto.telegramConfig! } : {})`, ≈ 166-176) · `cloudflare/src/operativa/transportes.ts:279-286` (`crearTransportes` siempre devuelve las tres funciones)
- Qué está mal: `cloudflare/produccion/worker.ts` pasa siempre `telegram` (la función se arma aunque no haya token), así que `canales` nunca queda vacío y `config.telegram` puede ser `undefined`. `crearTransportes` devuelve siempre `telegram`, `mail` y `hubspot`, y las tres existen como función aunque su sección no esté configurada. Resultado: `consumirPendientes` nunca ve «sin transporte» en `transportes[clave]`, y para cada pendiente hace `marcarIntento` + `marcarAmbiguo` + llamada + `devolverSinTransporte` cada 5 minutos: `intentos` crece sin tope (≈288 por día), se escribe dos veces por fila por barrido y la fila parpadea por `ambiguo`. Además es lo que habilita el Hallazgo 2 (el `mail` «existe» y consume la reserva).
- Cómo se dispara: falta `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` o el binding `EMAIL` (o cualquier canal) y hay efectos pendientes.
- Arreglo mínimo propuesto: en `crearTransportes`, devolver sólo los canales cuya configuración exista (`config.telegram && …`), y en `manejarProgramado` no agregar la clave si `contexto.telegramConfig` es `undefined`. (texto, no lo apliques)

## Hallazgo 5 — media — El digest diario no registra que ya salió: un segundo disparo repite el mensaje

- **Arreglado (17/12/2026).** Migración `0019_digest_envios.sql` (tabla `digest_envios(fecha,bloque)`), aplicada en D1 producción con `npm run db:d1 -- --archivo … --escribir`. `enviarDigest` marca cada bloque (`modales`, `directas`, `teclab`, `usuarios`) sólo cuando Telegram confirma `enviado`, saltea los ya enviados y devuelve `completo`; `produccion.ts` responde 200 sólo si `completo` (503 si faltó algún bloque). Pruebas nuevas en `tests/produccion-operativa.test.mjs`.

- Ubicación: `cloudflare/src/operativa/digest.ts:71-98` (`enviarDigest`) · `cloudflare/src/operativa/produccion.ts` (rama `digest`, status `enviados > 0 ? 200 : 503`)
- Qué está mal: no hay marca durable de «digest de <fecha> enviado». La fecha por defecto es ayer (`fechaArgentina(-1)`), así que cualquier reejecución del cron (operador que lo dispara a mano, redeploy o reintento tras un 503 parcial) reenvía el resumen completo del mismo día al grupo. Tampoco distingue parcial: si el mensaje de modales falló y el de Teclab salió, `enviados` cuenta 1 y responde 200, tapando el fallo.
- Cómo se dispara: correr el cron de digest dos veces el mismo día, o un fallo parcial seguido de reejecución.
- Arreglo mínimo propuesto: guardar en D1 `(fecha, bloque)` enviado antes o después de cada mensaje (idempotente) y saltar lo ya enviado; devolver 200 sólo si todos los bloques debidos salieron. (texto, no lo apliques)

## Hallazgo 6 — baja — «Usuarios activos» cruza el día argentino con las fechas UTC de Cloudflare RUM

- **Arreglado (17/12/2026).** `usuariosActivos` consulta RUM por la ventana UTC del día argentino (`03:00Z` a `03:00Z` del día siguiente) con `date_geq/date_leq` + `datetime_geq/datetime_leq`, y el rótulo usa `dd/mm/aaaa`. Prueba actualizada en `tests/produccion-operativa.test.mjs`.

- Ubicación: `cloudflare/src/operativa/analytics.ts` (`variables: { … desde: fecha, hasta: fecha }`, ≈ 55-63) · `cloudflare/src/operativa/digest.ts` (`usuariosActivos(dia)` y `Usuarios activos del ${dia}`)
- Qué está mal: el digest le pasa el día civil argentino (`fechaArgentina(-1)`), pero `rumPageloadEventsAdaptiveGroups` filtra por fecha UTC; el número corresponde al día UTC, no al argentino, y la línea igual lo rotula con el día AR. Desfase de hasta 3 h en los bordes del día. La fecha además se imprime como `YYYY-MM-DD` en vez de `dd/mm/aaaa`.
- Cómo se dispara: todos los días, en el digest.
- Arreglo mínimo propuesto: convertir el día AR al rango UTC que le corresponde (o filtrar por `datetime`) y rotular con `largo(dia)`. (texto, no lo apliques)

## Hallazgo 7 — baja — Un error de D1 aborta el barrido entero y deja frenadas a las demás filas

- **Arreglado (completado 17/12/2026).** Cada fila se consume con su `try/catch`; el fallo cuenta como error y el barrido sigue. `listarParaBarrido` ya no desestructura `first()` sin null: si falta la fila de `outbox_barrido` usa cursor 0 y la recrea con upsert al avanzar. Prueba nueva en `tests/programados.test.mjs`.

- Ubicación: `cloudflare/src/operativa/consumidores.ts` (`consumirPendientes`: `const filas = await listarParaBarrido(...)` y el `for` sin `try/catch` por fila, ≈ 249-270) · `cloudflare/src/operativa/outbox.ts:148-159` (`listarParaBarrido` desestructura `(await … .first())!`)
- Qué está mal: a diferencia de `manejarLote`, que aísla cada mensaje, `consumirPendientes` no atrapa el error de una fila: la excepción corta el lote, las restantes esperan 5 minutos y el cron queda en error sin aviso. Y si falta la fila única de `outbox_barrido`, el `!` desestructura `null` y el barrido falla entero, cada 5 minutos, para siempre.
- Cómo se dispara: un fallo de D1 puntual durante un efecto, o una restauración o importación que no reponga `outbox_barrido`.
- Arreglo mínimo propuesto: `try/catch` por fila en `consumirPendientes` (contar en un campo `fallos` del resumen) y validar la fila de cursor con recreación (`INSERT OR IGNORE … VALUES (1,0)`) en vez de desestructurar con `!`. (texto, no lo apliques)

## Hallazgo 8 — baja — El resumen de aperturas directas no tiene tope y puede pasarse del límite de Telegram

- **Arreglado (07/12/2026).** Se listan las primeras 10 y se agrega «y N carreras más».

- Ubicación: `cloudflare/src/operativa/digest.ts:57-64` (`construirDigestDirectas`)
- Qué está mal: `construirDigest` recorta a `TOP_N = 10`, pero `construirDigestDirectas` lista todas las filas de `career_clicks` con `origen='directa'`. Con suficientes carreras distintas el texto supera los 4096 caracteres de `sendMessage`, Telegram responde 400, `enviarTelegramSeguro` devuelve `error HTTP 400` y ese resumen del día se pierde (el 400 no se reintenta).
- Cómo se dispara: un día con muchas carreras distintas por apertura directa (nombres largos incluidos).
- Arreglo mínimo propuesto: aplicar `slice(0, TOP_N)` y el renglón «_y N carreras más_», igual que en `construirDigest`; opcionalmente recortar el texto a ~3900 caracteres antes de enviar. (texto, no lo apliques)

## Recuento

0 críticas · 3 altas (1, 2, 3) · 2 medias (4, 5) · 3 bajas (6, 7, 8).

## Verificado sin hallazgo

- **Aviso duplicado por entrega «al menos una vez»**: el pase a `ambiguo` antes de cruzar la frontera externa más el reclamo CAS en D1 (`outbox_reclamos`) impiden que una entrega repetida de Queues vuelva a llamar al proveedor; una fila terminada se responde `no-pendiente`.
- **Escapes de Markdown de Telegram**: `limpiarValorTelegram`/`prepararFilaTelegram` en `mensajes.ts` cubren los valores de los leads (`\ _ * ` [`), colapsan controles y saltos de línea, y están probados en `cloudflare/tests/avisos.test.mjs`; las etiquetas propias siguen en Markdown.
- **Fechas UTC vs local en los avisos**: `formatDate` recibe ISO con `Z` (reloj de base en `cloudflare/src/datos/reloj.ts`) y convierte explícitamente a `America/Argentina/Buenos_Aires`; `diaArgentino` se usa para la vigencia de precios.
- **Crons vs `triggers.crons`**: las ocho expresiones de `CRONES` en `cloudflare/src/operativa/produccion.ts` coinciden exactamente con las ocho de `cloudflare/produccion/wrangler.json`; una expresión desconocida falla en vez de correr.
- **Dead letter queue**: `cau-efectos-dlq` no descarta nada en silencio porque la tabla sigue siendo la autoridad: la fila queda `pendiente` con error de base y el barrido `*/5` la recupera, como prueba `cloudflare/tests/recuperacion.test.mjs`.