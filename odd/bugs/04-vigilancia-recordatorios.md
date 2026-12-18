# Bugs de vigilancia y recordatorios — sector 04

Revisión de sólo lectura sobre `cloudflare/src/api/`, las rutas de `cloudflare/src/pages/api/`,
`lib/` y `cloudflare/src/operativa/` (programados y limpieza). No se ejecutó nada contra
producción ni se modificó código. Cada hallazgo se verificó leyendo el archivo citado y su
contexto (despachador de crons, configuración de `wrangler.json`, middleware de entrega y las
pruebas existentes).

## Hallazgo 1 — media — El aviso de precios vencidos salta entre 24 y 48 h, no «más de 24 h»

- **Arreglado (07/12/2026).** Se compara el instante de vencimiento (día siguiente, 00:00 ART) contra el reloj: el umbral son 24 h exactas. Test nuevo en `tests/vigilancia-precios.test.mjs`.

- Ubicación: lib/vigilancia-precios.ts:62-66 (con `HORAS_VENCIDO_TOLERADAS` en lib/vigilancia-precios.ts:13 y `fechaArgentina` en lib/vigilancia-precios.ts:22-28)
- Qué está mal: el umbral se calcula en días de calendario y descarta la hora. `ayer = fechaArgentina(ahora − 24 h)` y después `fecha < ayer`: la condición real es que el último día vigente sea anterior al día de «hace 24 h», no que hayan pasado más de 24 h desde el vencimiento. La ventana de disparo queda entre 24 y 48 h después del vencimiento, mientras el comentario (línea 62), el mensaje al usuario y `docs/herramientas.md:139` prometen «más de 24 h».
- Cómo se dispara: un precio con `vigente_hasta = 2026-12-05` vencido el 06/12 a las 00:00 ART, consultado el 07/12 a las 23:00 ART (47 h vencido), da `ayer = 2026-12-05` y `2026-12-05 < 2026-12-05` es falso: no avisa. Recién al día siguiente. Si la corrida diaria de precios falla dos mañanas seguidas, el sitio pasa casi dos días sirviendo precios vencidos sin que suene la alarma.
- Arreglo mínimo propuesto: comparar instantes y no fechas: vencer a las 00:00 ART del día siguiente a `vigente_hasta`, calcular el vencimiento como `Date` con desplazamiento fijo `-03:00` y avisar cuando `ahora.getTime() - vencimiento.getTime() > HORAS_VENCIDO_TOLERADAS * 3_600_000`. Mantener `HORAS_VENCIDO_TOLERADAS = 24` y ajustar la prueba de `tests/vigilancia-precios.test.mjs` para un caso de 25 h y otro de 23 h. (texto, no lo apliques)

## Hallazgo 2 — media — El recordatorio semanal de Teclab informa éxito aunque Telegram no haya enviado nada

- **Arreglado (07/12/2026).** Sin canal o sin confirmación responde 502, como los de planes.

- Ubicación: cloudflare/src/api/recordatorio-teclab.ts:56-63 (contrato en cloudflare/src/pages/api/recordatorio-teclab.ts:9-12 y despacho en cloudflare/src/operativa/produccion.ts:238)
- Qué está mal: `manejarRecordatorio` devuelve `respuesta({ aviso })` sin status, así que siempre es 200: tanto con `'sin configurar'` (sin `telegram`, o con `enviarTelegramSeguro` devolviendo ese texto porque faltan token/chat) como con `'error HTTP 429'`, `'error HTTP 400'` o cualquier fallo de red. El estado del transporte se descarta y el cron no lo mira: no queda registro de fallo más allá de un `console.error` que sólo se emite si `db` es nula. Los dos recordatorios de planes sí devuelven 502 (cloudflare/src/api/recordatorio-planes-siglo21.ts:24-28 y cloudflare/src/api/recordatorio-planes-teclab.ts:24-28), así que el contrato es además inconsistente entre recordatorios.
- Cómo se dispara: lunes 09:00 ART, el token de Telegram está vencido o el tema `recordatorios` fue cerrado (Telegram responde 400 y `postearTelegram` reintenta una vez en el General; si también falla, devuelve la respuesta no-ok). El handler responde 200 `{ aviso: 'error HTTP 400' }`, el cron lo toma como enviado y esa semana nadie recibe el recordatorio ni existe alerta de que no se envió.
- Arreglo mínimo propuesto: replicar el contrato de los recordatorios de planes: si `aviso !== 'enviado'`, registrar en `console.error` y devolver 502 con `{ aviso }`; dejar 200 sólo en el caso confirmado. Agregar una prueba equivalente a «un error del transporte no se informa como un envío exitoso» en `tests/recordatorio-teclab.test.mjs` (hoy sólo se prueba el texto del mensaje). (texto, no lo apliques)

## Hallazgo 3 — media — Los dos recordatorios de planes salen en paralelo al mismo chat de Telegram

- **Arreglado (07/12/2026).** Van en serie; el segundo ya no compite por el límite de ritmo con el primero.

- Ubicación: cloudflare/src/operativa/produccion.ts:205-215 (fuera de la lista de archivos del sector, pero es el único despachador que ejecuta los recordatorios de `cloudflare/src/api/recordatorio-planes-*.ts`; se cita para no dejar el hallazgo sin responsable)
- Qué está mal: las dos instituciones se envían con `Promise.allSettled` sobre el mismo `telegram`, y el despachador fija para ambas el mismo tema (`TEMA_DEL_CRON.recordatorioPlanes* = 'recordatorios'`, cloudflare/src/operativa/produccion.ts:120-130). Son dos `sendMessage` simultáneos al mismo `chat_id` y al mismo `message_thread_id`. Telegram limita los envíos por chat (del orden de un mensaje por segundo) y devuelve 429 con `retry_after`; `postearTelegram` sólo reintenta el 400 de hilo cerrado y `enviarTelegramSeguro` convierte el 429 en `'error HTTP 429'` sin reintento.
- Cómo se dispara: 1/3, 1/8 o 15/12 a las 20:00 UTC. Los dos handlers arrancan en el mismo tick; uno de los dos envíos puede recibir 429. El despachador devuelve 502 y registra el aviso en `console.error`, pero el cron no se reintenta: ese recordatorio del cuatrimestre se pierde hasta la fecha siguiente.
- Arreglo mínimo propuesto: enviar los dos mensajes en serie (un `for` con `await` en lugar de `Promise.allSettled`) o en un solo mensaje con las dos instituciones, y reintentar una vez el 429 respetando `retry_after`. Los handlers pueden seguir siendo independientes para conservar el 502 por institución. (texto, no lo apliques)

## Hallazgo 4 — baja — Si falta la cabecera `Link`, el aviso de Telegram manda a revisar redirects

- **Arreglado (07/12/2026).** Mensaje propio para `link`.

- Ubicación: cloudflare/src/api/vigilancia.ts:79-84 (falla generada en cloudflare/src/api/vigilancia.ts:160-163)
- Qué está mal: el mapeo de fallos a texto castellano enumera `cabeceras de la home`, `content-security-policy`, `x-content-type-options`, `referrer-policy`, `permissions-policy` y `strict-transport-security`, pero no `link`. Como la etiqueta no empieza con `/` ni es una sonda, cae en el último caso: «El redireccionamiento link no funciona como debería. Revisar la configuración de enlaces del sitio».
- Cómo se dispara: una respuesta de la home sin `Link: </llms.txt>; rel="describedby"` (por ejemplo, al desplegar un cambio en `cabeceraLink`): el fallo es correcto, pero el mensaje al teléfono apunta a los redirects de `cloudflare/src/entrega/redirects.ts` en vez de a `cloudflare/src/entrega/cabeceras.ts`. Se pierde tiempo en el lugar equivocado y el aviso no menciona `llms.txt`.
- Arreglo mínimo propuesto: agregar `link` a la condición de cabeceras de la home en cloudflare/src/api/vigilancia.ts:79-82 y devolver un texto propio («La página principal no declara su versión para agentes de IA (`/llms.txt`). Revisar la cabecera Link»). (texto, no lo apliques)

## Hallazgo 5 — baja — La retención de analítica usa el día UTC contra fechas guardadas en día de Argentina

- **Arreglado (07/12/2026).** El corte se calcula con el día de Argentina.

- Ubicación: cloudflare/src/operativa/limpieza.ts:15-24
- Qué está mal: `fecha` en `career_clicks`, `whatsapp_clicks`, `calendario_salidas`, `vocacional_embudo` y `teclab_embudo` es el día en Argentina (lo declaran cloudflare/migrations/0013_calendario_salidas.sql:8-9, cloudflare/migrations/0014_vocacional_embudo.sql:8-9 y cloudflare/migrations/0016_teclab_embudo.sql:9-10), pero el borrado compara con `date('now', '-400 days')`, que es la fecha UTC. Entre las 21:00 y las 23:59 ART el día UTC ya es el siguiente, así que se borra una fila de un día más de antigüedad que la retención declarada. `form_rate_limits` no tiene el problema: ahí `window_started_at` sí es un instante UTC y el formato de `strftime('%Y-%m-%dT%H:%M:%fZ', …)` coincide con el que escribe cloudflare/src/datos/control.ts:4-10.
- Cómo se dispara: el cron del digest corre a las 12:00 UTC (09:00 ART), donde el desfase no se nota, pero cualquier corrida manual o un cambio de horario del cron lo expone. Con 400 días el efecto práctico es perder hasta un día de histórico que `npm run leads` todavía podría querer leer (lee hasta 62 días, así que hoy no rompe nada). Es un desfase silencioso, no una pérdida visible.
- Arreglo mínimo propuesto: usar la misma función de fecha argentina que ya existe en el paquete (la de `cloudflare/src/operativa/digest.ts`, con `Intl.DateTimeFormat` y `timeZone: 'America/Argentina/Buenos_Aires'`) para calcular el corte y pasarlo como parámetro a los cinco `DELETE`, en vez de `date('now', ?1)`. (texto, no lo apliques)

## Hallazgo 6 — baja — a confirmar: el cron de vigilancia no deduplica

- **Cerrado como política documentada (17/12/2026).** No es un error de código: `docs/herramientas.md` declara intencional que el cron repita el aviso cada 6 h mientras el fallo siga (el local avisa sólo en cambios de estado). Se alineó el comentario de `herramientas/vigilancia.mjs` para que no insinúe un único mensaje por caída.

- Ubicación: cloudflare/src/api/vigilancia.ts:121-141 (aviso en cada corrida con fallos), herramientas/vigilancia.mjs:73-76 (`avisaCron: true`) y docs/herramientas.md:143
- Qué está mal: hay una contradicción documental, no un error de código comprobado. El cron no guarda estado: si hay fallos, `manejarVigilancia` manda el mensaje de Telegram en cada corrida, o sea cada 6 h mientras dure el problema. `herramientas/vigilancia.mjs:73-76` justifica no mandar el aviso de `smoke` desde la máquina de casa con el argumento «Duplicarlo aca serian dos mensajes por la misma caida», que describe un solo mensaje por caída, no una ráfaga cada 6 h. `docs/herramientas.md:143` dice a la vez que el local avisa sólo en cambios de estado y que el cron «repite el aviso en cada corrida mientras siga vencido», lo que deja la repetición del cron como decisión sin declarar explícitamente para el resto de los chequeos. Además, como el `smoke` local quedó silenciado, la única vía de Telegram para una caída es justamente la que no deduplica.
- Cómo se dispara: no se puede confirmar sin una corrida real con un fallo sostenido. En lectura, si el sitio está caído a las 00:00, 06:00, 12:00 y 18:00 UTC, el grupo de Telegram recibe cuatro mensajes por la misma caída, mientras el archivo del escritorio de la máquina de casa manda uno solo. Falta definir cuál de las dos conductas es la deseada; hoy conviven tres afirmaciones que no cierran entre sí.
- Arreglo mínimo propuesto: decidir una sola política y dejarla en un lugar. Si la repetición es intencional (como sugiere docs/herramientas.md:143 para precios), decirlo así para todos los chequeos y corregir el comentario de herramientas/vigilancia.mjs:73-76; si no lo es, guardar en D1 o KV el último estado del cron (por fallo, no por corrida) y mandar Telegram sólo en la transición `ok → fallo` y `fallo → ok`, con un recordatorio periódico acotado. (texto, no lo apliques)

## Recuento por severidad

- Crítica: 0
- Alta: 0
- Media: 3 (hallazgos 1, 2 y 3)
- Baja: 3 (hallazgos 4, 5 y 6; el 6 queda «a confirmar»)
- Total: 6

## Verificado sin hallazgo

1. **Comparación de cabeceras case-sensitive.** Los nombres se leen con `Headers.get` (cloudflare/src/api/vigilancia.ts:160, 178, 190), que es insensible a mayúsculas como pide HTTP. Los `RegExp` de `CABECERAS_ESPERADAS` y `HSTS_ESPERADO` (lib/vigilancia-esperado.ts:45-58) se aplican a valores fijos que emite este mismo repositorio, no a valores de terceros.
2. **Normalización de URLs en los redirects.** cloudflare/src/api/vigilancia.ts:196-200 normaliza con la misma regla en los dos extremos (`new URL(location, desde).href` y `hasta`, ambos con `.replace(/\/$/, '')`), resuelve `Location` relativos y acepta cualquier 3xx salvo donde se fija el código exacto. El apex coincide con el 308 de cloudflare/produccion/worker.ts y con `permitir` el host en `HOSTS_PERMITIDOS`.
3. **Fechas de los recordatorios de planes.** `0 20 1 3,8 *` y `0 20 15 12 *` (cloudflare/produccion/wrangler.json:60-61, cloudflare/src/operativa/produccion.ts:110-112) son 17:00 de Argentina (UTC−3, sin horario de verano) del 1/3, 1/8 y 15/12, tal como fija docs/plans/2026-11-20-recordatorio-planes-teclab.md:5-7. Sin fin de mes ni año bisiesto de por medio.
4. **`Number()` de un valor ausente.** La única conversión del sector es `Number(segundos)` en cloudflare/src/api/vigilancia.ts:325, sobre `((Date.now() - arranque) / 1000).toFixed(1)`: nunca es `NaN`. No hay lecturas numéricas de la base ni de cabeceras en estos archivos.
5. **Detección de la intro nueva en Teclab.** `sinIntroNueva` compara con `'Estudiá '` (lib/recordatorio-teclab.ts:11-13) y las intros publicadas abren exactamente así (tests/teclab-bloques-2-y-3.test.mjs:184 exige `/^Estudiá .+ a distancia/`; sql/2026-11-20-altas-teclab-2027.sql:19, 73 y sql/2026-11-02-contenido-fichas-teclab-cierre.sql:21 lo confirman). El filtro SQL del recordatorio (cloudflare/src/api/recordatorio-teclab.ts:44-47) sólo puede ver los tres niveles existentes (`Teclab - Tecnología`, `Teclab - Gestión`, `Teclab - Curso`, en components/index/types.ts:130-131), así que excluir `'Teclab - Curso'` alcanza.
6. **`fetch` sin timeout y estado en KV/D1 sin limpiar.** Todo pedido del vigilante pasa por `pedir` con `AbortSignal.timeout(TIMEOUT_MS)` (cloudflare/src/api/vigilancia.ts:104-115) y el aviso de Telegram lleva su propio `timeoutMs` (cloudflare/src/operativa/telegram.ts:81-92). El sector no guarda estado propio en KV ni en D1: lo único persistente es `form_rate_limits`, que `limpiarAnalitica` purga (cloudflare/src/operativa/limpieza.ts:20-23), así que no queda una tabla de alertas creciendo sin control.