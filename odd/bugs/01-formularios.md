# Bugs — API de formularios (sector 01)

Revisión de sólo lectura sobre `cloudflare/src/api/formularios.ts`, `filas.ts`, `cuerpo.ts`, `turnstile.ts`, `origen.ts`, `ip.ts`, `demo.ts`, `cloudflare/src/pages/api/formularios.ts`, `cloudflare/src/entrega/turnstile.ts`, `turnstile-contexto.ts` y `components/formularios/casas.ts`.

## Hallazgo 1 — media — El alta de newsletter de «Ver precio» pierde la carrera

- **Arreglado (07/12/2026).** El efecto `newsletter-alta` de `registrarPrecio` y `efectoNewsletter` incluye `detalle: { carreraId }`; la suscripción conserva la carrera.

- Ubicación: cloudflare/src/api/formularios.ts:~243 (efectos de `registrarPrecio`); consumidores.ts:~190 (rama `newsletter-alta`)
- Qué está mal: en `kind: 'precio'` el efecto `newsletter-alta` se encola sin `detalle` (`{ tipo: 'newsletter-alta' }`), a diferencia de `registrarConsulta`, que sí manda `{ detalle: { carreraId } }`. El consumidor lee `detalle.carreraId` y, al faltar, guarda la suscripción como general (`carrera_id = NULL`). La carrera ya existe en el payload validado (`datos.carreraId`) y en la fila (`carrera.nombre`), así que el dato se descarta al encolar. Además, cuando el mismo pedido lleva `newsletter: true`, el efecto `mail-precio` sí suscribe con la carrera (Teclab) vía `detalle.newsletter`, con lo que la misma persona puede quedar con una fila general y otra por carrera.
- Cómo se dispara: POST `{"kind":"precio","token":"...","payload":{"carreraId":1,"email":"a@b.co","telefono":"11 5555 5555","newsletter":true}}` sobre una carrera Teclab con precio vigente. Se crean dos suscripciones: la general (efecto `newsletter-alta`) y la de la carrera (efecto `mail-precio` con `newsletter: true`).
- Arreglo mínimo propuesto: al encolar el efecto en `registrarPrecio`, incluir `detalle: { carreraId: carrera.id }`, igual que `efectoNewsletter` en la consulta; opcionalmente, evitar el doble alta cuando el `mail-precio` ya la hace.

## Hallazgo 2 — media — No hay idempotencia: un reintento del mismo envío duplica el lead y el aviso

- **Arreglado (18/12/2026).** Migración `0024_formularios_idempotencia.sql` aplicada en D1 y clave `idempotencia` (UUID por intento) enviada por todos los formularios que usan `/api/formularios`; `manejarFormulario` devuelve el resultado guardado sin crear fila ni efectos si la clave se repite, y el batch inserta la clave en la misma transacción para cerrar la carrera. Pruebas en `tests/formularios.test.mjs` (consulta, FAQ y clase).

- Ubicación: cloudflare/src/api/formularios.ts:~288 (`manejarFormulario`); components/formularios/formulario-lead.tsx:~1098 (guarda de `enviando`); components/carreras/formulario-rapido.tsx:~54
- Qué está mal: el cliente sólo bloquea el doble clic con el estado `enviando`; el servidor no recibe ni comprueba ninguna clave de idempotencia, ni deduplica por contacto, y el cupo (5 cada 10 min por kind e IP) no frena un segundo POST idéntico. Cada POST crea una fila nueva en `consultas` y sus propios efectos con clave `consulta:<id>` distinta, así que el `UNIQUE(tipo, clave)` del outbox no los colapsa. Si el navegador corta la conexión antes de leer la respuesta (red móvil, timeout), el usuario reintenta y quedan dos leads y dos avisos de Telegram, con dos reservas de 168 h no aplicables al aviso.
- Cómo se dispara: dos POST consecutivos con el mismo cuerpo, por ejemplo `{"kind":"consulta","token":"t","payload":{"casa":"teclab","tipoFormulario":"contacto","email":"x@y.z","telefono":"11 1234-5678"}}`; resultan dos filas en `consultas` y dos `aviso-lead` pendientes. Se reproduce también con el reintento que hace el propio formulario después de un error de red.
- Arreglo mínimo propuesto: aceptar una clave de idempotencia del cliente (o derivarla de kind + contacto + carrera + minuto) y usarla como clave del outbox o como UNIQUE en `consultas`, respondiendo 201 con el resultado ya confirmado si el pedido se repite.

## Hallazgo 3 — media — `materia_id` no se valida como UUID: un valor con formato raro devuelve 500

- **Arreglado (07/12/2026).** Forma exacta de UUID en `filasClase`; un formato inválido es 400, no un error de base. Verificado en `tests/formularios.test.mjs`.

- Ubicación: cloudflare/src/api/filas.ts:~190 (`filasClase`); cloudflare/src/api/formularios.ts:~278 (`registrarClase`)
- Qué está mal: la validación es `/^[0-9a-f-]{36}$/i`, que sólo mide largo y acepta cualquier combinación de hexadecimales y guiones. Acepta 36 guiones, o un UUID con guiones fuera de posición, o un UUID con formato correcto que no exista en `materias`. Como `solicitudes_clase.materia_id` tiene FK a `materias`, el INSERT falla; el error de D1 no es `TypeError`, `conBase` lo convierte en `ErrorBaseDatos` y el endpoint responde 500 «No se pudo guardar la solicitud» ante una entrada inválida del cliente, en vez del 400 «Solicitud inválida» que corresponde.
- Cómo se dispara: POST `{"kind":"clase","token":"t","payload":{"rows":[{"materia_id":"------------------------------------","telefono":"11 1234-5678","dias":["lunes"],"horarios":["18:00-20:00"]}]}}` (36 guiones), o el mismo cuerpo con un UUID válido en formato pero inexistente.
- Arreglo mínimo propuesto: validar con el patrón UUID completo (`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`) y, si se quiere distinguir «no existe», verificar contra `materias` antes del batch para devolver 400.

## Hallazgo 4 — baja — Días, horarios, fecha de nacimiento y año de egreso se guardan sin validar contenido

- **Arreglado (17/12/2026).** `filasClase` valida horarios con horas 0-23, minutos 0-59 y fin posterior al inicio, y días contra nombres de la semana o día del mes `01`..`31` (el calendario manda el día del mes con dos dígitos). En consultas, `fechaNacimiento` exige `YYYY-MM-DD` real y no futura, y `anioEgreso` cuatro dígitos en rango; si no, se guardan en null. Pruebas nuevas en `tests/formularios.test.mjs`.

- Ubicación: cloudflare/src/api/filas.ts:~28 (`SLOT`), ~205 (`dias`/`horarios`); components/formularios/casas.ts:~165 (`fechaNacimiento`), ~196 (`anioEgreso`)
- Qué está mal: `SLOT = /^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/` sólo comprueba la forma, así que `99:99-99:99` o `00:60-00:60` pasan. `dias` sólo se recorta y filtra por no vacío: `"no-existe"` entra tal cual al JSON. `fechaNacimiento` es `tipo: 'fecha'` y `max: 20`, pero el endpoint guarda el texto sin comprobar que sea una fecha real, y `anioEgreso` (`max: 4`, `numerico`) acepta `"abcd"`. La base sólo valida que `dias`/`horarios` sean JSON array, no su contenido.
- Cómo se dispara: POST `{"kind":"clase",...,"horarios":["99:99-99:99"],"dias":["no-existe"]}` y POST de consulta con `{"fechaNacimiento":"9999-99-99","anioEgreso":"abcd"}`: ambos responden 201 y la fila queda con esos valores.
- Arreglo mínimo propuesto: validar horas con un rango real (0-23 y 0-59) y los días contra la lista de días de la semana; para `fechaNacimiento`, aceptar sólo `YYYY-MM-DD` que parsee a una fecha existente y razonable; para `anioEgreso`, exigir cuatro dígitos dentro de un rango.

## Hallazgo 5 — baja — Un teléfono mal escrito rebota el envío aunque el mail sea válido

- **No aplicado (decisión del usuario, 17/12/2026).** En el contacto de Siglo 21 el celular es obligatorio (válido) y el mail opcional; el teléfono mal escrito sigue rebotando el envío, también en ese formulario. No se relaja la validación.

- Ubicación: cloudflare/src/api/filas.ts:~120 (`filaConsulta`)
- Qué está mal: la condición es `(!email && !telefono) || (email && !EMAIL.test(email)) || (telefono && !PHONE.test(telefono))`. La tercera rama rechaza el lead entero cuando llega un teléfono con cualquier carácter fuera de `[\d\s()+-]` (por ejemplo «int. 2», «#», letras) aunque el email sea correcto. El propio módulo declara el criterio tolerante («un DNI corto o una opción rara se guardan en null… rechazar el envío entero sería perder el lead»), pero el contacto no lo aplica.
- Cómo se dispara: POST `{"kind":"consulta","payload":{"casa":"teclab","tipoFormulario":"contacto","email":"ok@example.invalid","telefono":"11 1234-5678 int 2"}}` → 400 «Datos de contacto inválidos», sin fila ni aviso.
- Arreglo mínimo propuesto: si hay email válido, guardar el teléfono inválido como `null` en vez de rechazar; reservar el 400 para el caso en que no quede ningún contacto válido.

## Hallazgo 6 — baja — El respaldo por marca de agua puede publicar efectos de otro pedido

- **Refutado.** Publicar un id de más no duplica nada: el consumidor reclama la fila y respeta su estado. El riesgo real sería perder ids, y la marca de agua no los pierde.

- Ubicación: cloudflare/src/api/formularios.ts:~155-180 (`guardarConEfectos`)
- Qué está mal: se lee `MAX(id)` del outbox antes del batch; si el batch no devuelve los `id` del `RETURNING`, se publican todas las filas `WHERE id > marca AND estado = 'pendiente'`. Entre la lectura de la marca y el batch puede entrar el outbox de otro pedido concurrente, y esas filas ajenas se mandan a la cola desde este pedido. El código lo reconoce en el comentario («Publicar un efecto ajeno de más no duplica nada»), pero la consecuencia es que un efecto recién creado por otro alta se consume antes de tiempo y, si ese otro pedido todavía está en curso, se pierde la garantía de publicar «sólo estas referencias».
- Cómo se dispara: dos altas simultáneas en el mismo segundo con un D1 cuyo batch no devuelve `results` (el caso que cubre la prueba «si el lote no devuelve los ids del outbox…»): el segundo pedido publica también los efectos del primero.
- Arreglo mínimo propuesto: filtrar además por la clave del alta (por ejemplo `consulta:<id>` del id recién insertado) o, mejor, hacer que el INSERT de `consultas` devuelva su id en el batch y anclar el outbox a ese id, sin marca de agua.

## Hallazgo 7 — baja (a confirmar) — `conBase` deja escapar `TypeError` de la base como 400 con el mensaje interno

- **Arreglado (17/12/2026).** Se agregó `ErrorValidacion` en `filas.ts`; las validaciones la lanzan y `conBase` envuelve cualquier error de base (incluido `TypeError`) en `ErrorBaseDatos` → 500 «No se pudo guardar la solicitud». Prueba nueva en `tests/formularios.test.mjs` simula un `TypeError` de `db.batch`.

- Ubicación: cloudflare/src/api/formularios.ts:~90 (`conBase`); ~318 (catch de `manejarFormulario`)
- Qué está mal: `conBase` relanza `TypeError` sin envolverlo y el catch general responde `400 { error: error.message }` para cualquier `TypeError`. Si D1 llegara a lanzar un `TypeError` (por ejemplo por un valor no soportado en `bind` o un error de uso de la API), una falla de servidor se devolvería como 400 con texto interno, en vez de 500. No se pudo confirmar que D1 produzca `TypeError` en algún camino alcanzable desde estos payloads; los errores de SQL observados en las pruebas llegan como `Error` y sí dan 500.
- Cómo se dispara: no reproducido. Requiere que una operación de base lance `TypeError` con un payload válido.
- Arreglo mínimo propuesto: en `conBase`, no relanzar `TypeError` de la operación de base; limitar el 400 a los `TypeError` de validación lanzados explícitamente en `filas.ts`/`casas.ts` (por ejemplo, con una clase propia `ErrorValidacion`).

## Hallazgo 8 — baja — Turnstile: sin `remoteip` válido y sin validar `action`

- **Arreglado (17/12/2026).** `remoteip` ya no se manda como `'unknown'`. En producción/local el layout emite `<meta name="turnstile-action" content="formularios">` (constante `ACCION_FORMULARIOS`), el widget la envía y `entornoFormularios` pasa `accionEsperada: ACCION_FORMULARIOS` a `verificarTurnstile`; staging conserva su acción propia (`staging_contacto`). Pruebas en `tests/turnstile.test.mjs`.

- Ubicación: cloudflare/src/api/turnstile.ts:~50 (cuerpo de `siteverify`) y ~85 (chequeo de `hostname`/`action`); cloudflare/src/api/runtime.ts:~135 (`entornoFormularios`)
- Qué está mal: `if (ip) cuerpo.set('remoteip', ip)` envía `remoteip=unknown` cuando falta `cf-connecting-ip` (`ipConfiable` devuelve `'unknown'`), y Cloudflare rechaza ese valor, con lo que un entorno sin el borde (harness, proxy propio, acceso directo) falla cerrado con 403 en vez de 503. Además, `verificarTurnstile` acepta `accionEsperada`, pero `entornoFormularios` no se lo pasa nunca y el widget tampoco fija `action` de forma obligatoria: un token obtenido en cualquier otro widget/acción del mismo sitio y sitekey sirve para este endpoint.
- Cómo se dispara: POST sin cabecera `cf-connecting-ip` con un secreto configurado → `remoteip=unknown` → `success !== true` → 403; y un token emitido para otra acción del sitio se acepta en `/api/formularios`.
- Arreglo mínimo propuesto: pasar `remoteip` sólo si el valor es una IP parseable (o omitirlo con `unknown`), y declarar una `action` fija para el formulario, enviándola desde el widget y pasando `accionEsperada` desde `entornoFormularios`.

## Hallazgo 9 — baja (a confirmar) — Un remontaje del widget con el script ya cargado deja la promesa colgada

- **Arreglado (17/12/2026).** El script creado se marca con `data-estado` (`cargando`/`cargado`/`error`). Si el existente sigue `cargando` se espera su `load`/`error`; si ya terminó o no tiene marca y la API no está, se quita y se crea uno nuevo, que rechaza al cargar si Turnstile sigue ausente. Pruebas nuevas en `tests/turnstile-navegador.test.mjs`.

- Ubicación: cloudflare/src/entrega/turnstile.ts:~120 (`cargarScriptTurnstile`)
- Qué está mal: si el `<script>` ya está en el documento pero `window.turnstile` no existe (por ejemplo, la primera carga falló y el tag quedó, o alguien lo retiró), se agregan oyentes `load`/`error` a un script cuyo evento ya ocurrió. Ninguno de los dos vuelve a dispararse: la promesa no se resuelve ni se rechaza y el formulario queda en «cargando» para siempre, sin pasar a `error`. El modo demo y la site key no se ven afectados.
- Cómo se dispara: no reproducido en navegador. Requiere un documento donde `#cloudflare-turnstile-script` exista terminado y `window.turnstile` esté ausente, seguido de un remontaje del componente.
- Arreglo mínimo propuesto: si el script existe y `document.readyState`/un atributo marcan que ya terminó, rechazar de inmediato (fallo cerrado visible) en vez de esperar un `load` que no va a llegar; o quitar y volver a crear el tag al reintentar.

---

## Recuento

- Críticas: 0
- Altas: 0
- Medias: 3 (hallazgos 1, 2 y 3)
- Bajas: 6 (hallazgos 4, 5, 6, 7, 8 y 9)

## Cobertura

- Sin confirmar por ejecución: hallazgos 2 (doble envío), 3 (`materia_id` con 36 guiones → 500), 4 (días/horarios/fechas basura) y 7 (TypeError de D1 como 400). Los cuatro se relevaron por lectura del código y de las migraciones.
- Confirmado por ejecución: `node --test tests/formularios.test.mjs tests/cuerpo.test.mjs` en `cloudflare/` pasó 23/23.
- No se modificó código, tests, configuración ni datos; no hubo commits, deploys ni acceso a red o producción.
