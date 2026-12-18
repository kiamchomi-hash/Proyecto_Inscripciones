# Bugs — API de autenticación y rutas de borde (`cloudflare/src/api` y `cloudflare/src/pages/api`)

Sector revisado: `cloudflare/src/api/{auth,seguro,runtime,revalidar,indexnow,correo-prueba,alerta-cloudflare,alertas-analytics,tracking,carreras-detalle}.ts` y `cloudflare/src/pages/api/*.ts` (sin `formularios.ts`, `newsletter*.ts`, `vigilancia.ts` ni `recordatorio-*.ts`).

## Hallazgo 1 — media — `olvidarAvisadas` revienta la corrida del cron de IndexNow con más de 100 URLs

- **Arreglado (07/12/2026).** Borrado en tandas de 90 parámetros. Verificado con 120 URLs en `tests/indexnow-cron.test.mjs`.

- Ubicación: `cloudflare/src/api/indexnow.ts:55-56` (`olvidarAvisadas`); se llama desde `manejarIndexNow` en `cloudflare/src/api/indexnow.ts:87`.
- Qué está mal: el borrado arma un marcador por cada URL (`urls.map((_, i) => \`?\${i + 1}\`)`) y las liga todas en una sola sentencia: `DELETE FROM indexnow_avisadas WHERE url IN (?, ?, …)`. D1 impone un tope de 100 parámetros ligados por consulta, así que en cuanto `quitadas.length > 100` la sentencia falla y `manejarIndexNow` lanza. Como la limpieza es lo último que hace la corrida y las filas viejas quedan en la tabla, la corrida siguiente vuelve a calcular el mismo `quitadas > 100` y vuelve a fallar: el cron queda roto de forma permanente, cada 6 horas, hasta que alguien limpie la tabla a mano.
- Cómo se dispara: reproducido con el harness real del repo (`cloudflare/tests/helpers/d1.mjs`, que levanta workerd con D1 local y aplica las migraciones). Se sembraron 150 filas en `indexnow_avisadas` con URLs que ya no están en el sitemap y se llamó `manejarIndexNow(db, { avisar: async () => 200 })`. Resultado: `D1_ERROR: variable number must be between ?1 and ?100 at offset 436: SQLITE_ERROR`. Con exactamente 100 parámetros la misma sentencia pasa sin error, lo que confirma que el límite es de 100 y no del SQL. En producción basta que salgan del sitemap más de 100 URLs de una vez o acumuladas (borrar artículos en lote, ampliar `CARRERAS_NO_INDEXADAS`, cambiar `ITEMS_PER_PAGE` de `cloudflare/src/entrega/sitemap.ts` —que renumera las páginas de `/novedades/N`— o cambiar el host/base del sitemap).
- Arreglo mínimo propuesto: borrar en lotes de como máximo 100 URLs por sentencia (partir `quitadas` en trozos y emitir un `DELETE` por trozo, o un `db.batch` de sentencias con ≤100 marcadores cada una), y dejar la limpieza de modo que un trozo fallido no impida anotar los avisos ya confirmados. (Texto, no aplicado.)

## Hallazgo 2 — media — El catch de la alerta de Cloudflare responde 200 y la alerta se pierde sin reintento

- **Arreglado (07/12/2026).** El catch externo responde 500 para que Cloudflare reintente.

- Ubicación: `cloudflare/src/api/alerta-cloudflare.ts:85-92` (el `catch` externo que devuelve `respuesta({ ok: false })`, es decir status 200).
- Qué está mal: cualquier error no previsto dentro del handler —base D1 caída al consumir el cupo, excepción del transporte, un fallo al leer el cuerpo que no sea `SyntaxError`— cae en el `catch` externo y se responde **200** `{ ok: false }`. Cloudflare Notifications interpreta un 2xx como «entregado» y no reintenta, así que la alerta no llega a Telegram y tampoco se recupera después. Es el mismo patrón que los endpoints de telemetría, donde el 200 es deliberado para no romper la navegación del visitante; acá el objetivo es justamente que el aviso no se pierda y el efecto es el contrario.
- Cómo se dispara: con D1 no disponible, `consumirCupoAlerta` lanza dentro del `try`; el `catch` responde 200 y el webhook queda marcado como entregado. Igual si `entorno.telegram` lanza una excepción que no sea un `false` controlado. El camino conocido y probado (Telegram responde error → 502) sí está bien resuelto en `alerta-cloudflare.ts:83`.
- Arreglo mínimo propuesto: en el `catch` externo devolver `respuesta({ ok: false }, 500)` para que Cloudflare reintente, dejando el 502 para el rechazo del transporte y el 200 sólo para el caso salteado por cupo. (Texto, no aplicado.)

## Hallazgo 3 — baja — La comparación del secreto de Cloudflare filtra la longitud y no usa el patrón de `auth.ts`

- **Arreglado (07/12/2026).** Se comparan hashes SHA-256 con `igualdadTiempoConstante`.

- Ubicación: `cloudflare/src/api/alerta-cloudflare.ts:40-47` (función `iguales`), usada en `alerta-cloudflare.ts:64`.
- Qué está mal: la comparación devuelve en el acto cuando las longitudes difieren (`if (a.length !== b.length) return false`) y después recorre carácter por carácter. El retorno temprano permite medir si el intento tiene la longitud correcta antes de acertar un solo carácter, y además compara texto plano en vez de digests, a diferencia de `auth.ts:19-23`, que hashea con SHA-256 los dos lados (32 bytes siempre) y recién después usa `igualdadTiempoConstante`. La intención declarada en el comentario («Comparación de longitud constante») no se cumple.
- Cómo se dispara: con un atacante que mida la diferencia de tiempo/estabilidad de la respuesta 401 para distintos largos de `cf-webhook-auth`. Requiere acceso al endpoint público y muchas mediciones; por eso queda en baja.
- Arreglo mínimo propuesto: hashear ambos valores con `huellaSha256` de `./seguro.ts` y comparar los dos `Uint8Array` con `igualdadTiempoConstante`, como ya hace `rechazoBearer` en `auth.ts`. (Texto, no aplicado.)

## Hallazgo 4 — baja — Cuerpo JSON `null` en `/api/revalidar` devuelve 500 en vez de 400

- **Arreglado (07/12/2026).** Un `null` es cuerpo inválido: 400. Prueba de contrato actualizada el 17/12/2026 (`tests/telemetria.test.mjs`): `null` y escalares dan 400 `{ error: 'body invalido' }`.

- Ubicación: `cloudflare/src/api/revalidar.ts:101-105`.
- Qué está mal: un cuerpo que parsea a `null` es un error de validación del cliente y se responde **500** `{ error: 'Error interno' }`. El comentario reconoce que imita un 500 del handler vigente, pero el código de estado es incorrecto: mezcla el fallo del cliente con una falla del servidor y ensucia los registros y las alertas.
- Cómo se dispara: `POST /api/revalidar` con el `Bearer` correcto y cuerpo literal `null`.
- Arreglo mínimo propuesto: responder `respuesta({ error: 'body invalido' }, 400)` para `aviso === null`, como ya se hace con el JSON que no parsea. (Texto, no aplicado.)

## Hallazgo 5 — baja — `/api/correo-prueba` dice que no toca D1 pero escribe en `suscripciones_newsletter`, y no tiene límite de tasa

- **Arreglado (17/12/2026).** El comentario ya dice que escribe la fila de baja. Se agregó límite de tasa por `comprobarCupo` (5 por hora, clave `correo-prueba`): la página pasa `db` al handler, que devuelve 429 «Demasiadas solicitudes» al superarlo y no consume cupo con bearer inválido. Prueba nueva en `tests/envios.test.mjs`.

- Ubicación: `cloudflare/src/api/correo-prueba.ts:10-13` (el comentario «no toca D1 ni el outbox») y `cloudflare/src/pages/api/correo-prueba.ts:25` (`idBaja: db ? email => idParaBaja(db, email) : undefined`); `idParaBaja` está en `cloudflare/src/datos/newsletter.ts:62-73`.
- Qué está mal: `idParaBaja` hace un `INSERT ... ON CONFLICT ... RETURNING id` sobre `suscripciones_newsletter` con `activo = 0`. Cada ejecución de la prueba escribe (o reutiliza) una fila real de la lista de correo, así que el contrato documentado es falso y la prueba tiene un efecto lateral sobre datos de producción. Además el handler no tiene ningún tope de tasa propio: el secreto es la única barrera, y con el secreto filtrado se pueden mandar correos ilimitados al destino fijo y crear consultas sin techo.
- Cómo se dispara: `POST /api/correo-prueba` con el `Bearer` de `CORREO_PRUEBA_SECRETO` cada vez que `CORREO_PRUEBA_DESTINO` y el binding `EMAIL` están configurados. En producción la fila no crece (el `ON CONFLICT` reutiliza el id), pero la escritura ocurre igual y la documentación induce a error sobre un endpoint de prueba.
- Arreglo mínimo propuesto: o documentar de verdad que la prueba escribe la fila de baja (y de paso consumir un cupo con `consumirCupoAlerta` o `comprobarCupo` antes de enviar), o generar el id de baja sin insertar (por ejemplo derivarlo del email con un HMAC) para que la ruta sea inocua como dice el comentario. (Texto, no aplicado.)

## Hallazgo 6 — baja — El estado de configuración de la alerta se revela por código de estado

- **No aplicado.** El 503 «sin configurar» es diagnóstico para el operador y el endpoint exige secreto; se prefiere conservarlo.

- Ubicación: `cloudflare/src/api/alerta-cloudflare.ts:58-61` (503 `sin-configurar`) frente a `alerta-cloudflare.ts:63-65` (401 sin cuerpo), y su lectura en `cloudflare/src/api/runtime.ts:35` (`secretoAlertaCloudflare`).
- Qué está mal: un pedido sin secreto a una instalación configurada devuelve 401; si `ALERTA_CLOUDFLARE_SECRETO` falta, devuelve 503 con el mensaje `sin-configurar`. La diferencia es una huella de configuración: dice si la variable está puesta sin necesidad de acertar el secreto. Es el mismo criterio que usan los otros endpoints con `rechazoBearer` (que también distingue 503 de 401 por contrato), pero acá el endpoint es público y sin autenticación previa de ningún tipo.
- Cómo se dispara: `GET`/`POST` a `/api/alerta-cloudflare` sin `cf-webhook-auth` y observación del código y del cuerpo.
- Arreglo mínimo propuesto: devolver 401 con el mismo cuerpo para los dos casos (o, si se quiere conservar el 503 para operación, no incluir la palabra `sin-configurar` en el cuerpo y dejar sólo el código, que igual se filtra; lo correcto es unificar en 401). (Texto, no aplicado.)

---

## Recuento

| Severidad | Cantidad |
| --- | --- |
| Crítica | 0 |
| Alta | 0 |
| Media | 2 |
| Baja | 4 |
| **Total** | **6** |

## Verificado sin hallazgo

- **`cloudflare/src/api/auth.ts`** — la comparación del `Bearer` hashea los dos lados con SHA-256 (siempre 32 bytes) y usa `igualdadTiempoConstante`; no hay comparación con `===` ni retorno temprano por longitud. Sin secreto devuelve 503 y con secreto incorrecto 401, como declara el contrato. Correcto.
- **`cloudflare/src/api/seguro.ts`** — `igualdadTiempoConstante` recorre todos los bytes sin cortocircuito (la única salida temprana es por longitud, y en `auth.ts` las dos entradas son digests del mismo tamaño); `deBase64Url` valida el alfabeto y atrapa `atob`; `derivarClaveHmac`/`firmarHmac` no exponen material de clave. Correcto.
- **Métodos HTTP en `cloudflare/src/pages/api/`** — todos los endpoints del sector exportan el método del contrato y un `ALL` que responde 405 con `Allow`, así que un `GET` no ejecuta el `POST` (y viceversa). La única excepción es `pages/api/estado.ts`, que no exporta `ALL` y devuelve el 404 de Astro para otros métodos: cosmético, sin efecto de seguridad, y la ruta responde 503 fuera de `APP_STAGE=local`.
- **`cloudflare/src/api/tracking.ts`** — tope de cuerpo de 4 KB con `leerJsonAcotado`, carrera validada por tipo, largo y no vacía antes de la base, cuota por IP vía `registrarApertura` (60/20 cada 10 min) y error interno en 200 para no romper la navegación, tal como declara el comentario. La IP sale de `cf-connecting-ip` (`cloudflare/src/api/ip.ts`), no de `x-forwarded-for`. Correcto.
- **`cloudflare/src/api/alertas-analytics.ts`** — allowlist cerrada por evento y por campo en `prepararAlerta`, textos saneados sin caracteres de control (no hay inyección en Telegram, que además va sin `parse_mode`), `vocacional-*` y `teclab-embudo` validados dentro de sus módulos de datos, `calendario-salida` contra lista cerrada, y cuota de Telegram por evento e IP antes de enviar. El 200 en error de base es deliberado y está documentado. Correcto.
- **`cloudflare/src/api/carreras-detalle.ts`** — sin binding responde 503, cualquier falla de lectura o de JSON responde 502 sin datos de la fila ni mensaje del runtime, y el 200 arma el cuerpo con las columnas públicas de `COLUMNAS_FICHA_DETALLE` (sin precios ni descuentos). Sin fuga de stack, SQL ni variables de entorno. Correcto.
