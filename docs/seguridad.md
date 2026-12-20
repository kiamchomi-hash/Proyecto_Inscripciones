# Seguridad: controles y revisiones

## Modelo vigente

- Los formularios se validan en `cloudflare/src/api/formularios.ts` y se
  guardan en D1. La verificación de Turnstile y la cuota por IP se aplican
  antes de aceptar el pedido.
- Las cabeceras y la política CSP del Worker están en
  `cloudflare/src/entrega/cabeceras.ts`.
- El HTML de novedades se sanitiza con `lib/sanitize-content.ts`.
- Los avisos se gestionan por outbox y colas; una respuesta exitosa del
  formulario no confirma por sí sola la entrega de la notificación.
- Los secretos se configuran en el Worker, nunca en los archivos públicos.

## Cómo se hace una revisión

1. Revisar las dependencias con `npm audit` y `npm audit --omit=dev`, tanto en
   la raíz como en `cloudflare/`.
2. Ejecutar `npm run check` en la raíz y en `cloudflare/`.
3. Ejecutar `npm run smoke` y verificar las cabeceras definidas en
   `lib/vigilancia-esperado.ts`.
4. Revisar las reglas del WAF de Cloudflare, el manejo de credenciales y los
   avisos de seguridad de los proveedores usados.
5. Registrar el resultado en la bitácora.

## Bitácora

### 29/08/2026, primera revisión formal

Todo verde. Lo medido:

- `npm audit` y `npm audit --omit=dev`: **0 vulnerabilidades**.
- `tests/security.test.mjs`: **8 de 8**.
- Cabeceras de producción: HSTS con `max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` con cámara, micrófono, geolocalización, pagos y USB en vacío, y CSP completa con `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` y `upgrade-insecure-requests`. `frame-ancestors 'none'` es lo que cubre el clickjacking, así que la ausencia de `X-Frame-Options` no es un hueco.
- `/admin` sin sesión: 307 a `/admin/login`, con `X-Robots-Tag: noindex, nofollow`.
- Repo: ningún secreto versionado. Las coincidencias de la búsqueda son todas menciones en documentación o `GRANT ... TO service_role` en los SQL. `.env.local` está ignorado.
- Firewall de Vercel: habilitado, 4 reglas activas, 0 IP bloqueadas, 0 bypasses, mitigaciones de sistema activas, Attack Mode apagado (que es lo correcto fuera de un ataque).

**Los dos incidentes públicos que nos tocan, revisados el mismo día.**

*La brecha de Vercel del 19/04/2026* (`vercel.com/kb/bulletin/vercel-april-2026-security-incident`). Un empleado de Vercel tenía conectada una herramienta de IA de terceros, Context.ai, que fue comprometida con un infostealer; con esas credenciales el atacante entró a su Google Workspace saltando el MFA, de ahí a su cuenta de Vercel y de ahí a sistemas internos, donde **enumeró y descifró las variables de entorno no sensibles** de un subconjunto de clientes. Vercel notificó a los afectados y recomendó rotar todo lo que no estuviera marcado como Sensitive.

**A nosotros no nos alcanza, y la razón es que las que valen están todas marcadas Sensitive.** Verificado con `npx vercel env ls`: las diecisiete entradas con valor secreto (`SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, `CRON_SECRET`, `REVALIDATE_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `BUSCADOR_SECRET`, `TURNSTILE_EXPECTED_HOSTNAME`) figuran como tipo `Secret`, que es lo que el atacante no pudo descifrar. En texto plano quedan sólo `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, que viajan en el bundle del navegador y son públicas por diseño, y `VENTAS_STORAGE_BUCKET`, que es el nombre de un bucket (`lib/ventas-snapshot.ts`), no una credencial. Como efecto secundario: la molestia de que `vercel env pull` no traiga la service role a la máquina local es la misma marca que dejó la credencial afuera de la brecha.

*El security release de Next.js del 25/08/2026* (`nextjs.org/blog/august-2026-security-release`). Dos RCE críticos, y el lock tenía **16.3.0** contra un fix en **16.3.3**:

- **GHSA-2xp9-vwfh-vxw4**, RCE sin autenticar en la API de optimización de imágenes al procesar un AVIF malicioso, por un agujero en `libheif` debajo de `sharp`. El parche desactiva la optimización de AVIF hasta que llegue el arreglo de upstream.
- **CVE-2026-75604**, RCE sin autenticar cuando el servidor de Next corre sobre un filesystem de Windows y la app usa Pages Router y App Router a la vez, sin Cache Components. Linux y macOS no están afectados y no hay workaround.

**Producción no estuvo expuesta a ninguno de los dos.** El de Windows no aplica dos veces: el runtime de Next en Vercel es Linux y acá no hay Pages Router (no existe `pages/`). Y del de AVIF, Vercel desactivó la optimización de AVIF en su servicio administrado apenas se identificó, así que sirve los AVIF sin procesarlos (`vercel.com/changelog/nextjs-august-2026-security-release`). Los avisos de julio de 2026 ya venían incluidos en 16.3.0 estable, así que ese release no dejó nada suelto. Actualizar a 16.3.3 igual, por higiene y porque el `next dev` local no tiene la mitigación de infraestructura.

**Hecho el mismo día: Next 16.3.3**, con `@next/third-parties` y `eslint-config-next` a la par. `npm run check` en verde (49 tests), build de producción completo, y deployado y verificado con `npm run smoke`: rutas, cabeceras, noindex, los cinco redirects, las 111 URLs del sitemap y 62,2 KB en el cable. `sharp` se dejó en 0.35.3: la 0.35.4 sube libvips pero no declara el arreglo de libheif, y acá `sharp` es devDependency de `generar-og.mjs`, que procesa fotos propias del disco, así que no hay entrada de un atacante por ese lado.

Queda abierto, nada urgente:

- **Los PAT y las credenciales OAuth de Supabase, revisado el 29/08/2026.** En el Credential Manager de Windows hay tres entradas: el PAT del CLI (`sbp_56f8…`, escrito el 29/07/2026, en uso) y dos blobs `Codex MCP Credentials` de abril de 2026, con el access token de OAuth ya vencido pero el refresh token presente. **Las dos de Codex son huérfanas**: ni `~/.codex/config.toml` ni `~/.claude.json` tienen hoy un MCP de Supabase configurado. Una apunta a `project_ref=drzrskozqoeoxamftico`, que **no es un proyecto de esta cuenta** (`npx supabase projects list` devuelve uno solo, `yuwfkdehaowkselkhtck`), así que es de otra cuenta de Supabase. Y el PAT del CLI **no coincide con ninguno de los dos que anotaba el inventario de julio** (`codex-release` y `mercadolibrebot`), así que hay al menos un tercero o alguno se recreó.

  Un PAT alcanza la Management API entera, incluido ejecutar SQL arbitrario, y no vence nunca: es al menos tan potente como la service role. La lista real vive sólo en `supabase.com/dashboard/account/tokens`; el que está en uso se reconoce por su *last used*.

  **Cómo quedó, el 29/08/2026.** Un solo PAT vivo, `cli_matia@desktop`, que usan el CLI **y** `.agents/scripts/supabase_release.ps1` (lo lee del Credential Manager con la clave `Supabase CLI:supabase`): ese no se toca. `mercadolibrebot` ya no estaba y `codex-release` se borró — meses sin uso y nada en la máquina que lo consuma. Las dos credenciales OAuth huérfanas se borraron del Credential Manager con `CredDelete`; revocarlas del lado del servidor quedó pendiente porque la cuenta no expone una lista de apps autorizadas, y pesa poco: vencieron en abril, ningún cliente MCP las tiene configuradas y una apunta a `drzrskozqoeoxamftico`, cuyo DNS ya no resuelve.

  **Una alarma que se levantó y se cayó, anotada para no repetirla.** Un `grep sbp_` sobre `~/.codex/sessions/` dio 39 apariciones de cada uno de los dos PAT del inventario y seis prefijos más, y se reportó como PAT en texto plano desde abril. Era falso: los 39 son el prefijo truncado de 8 caracteres con que se anotan en documentación, y los seis sueltos son la secuencia `sbp_` cayendo por casualidad dentro de cadenas base64 largas. Buscar el patrón completo (`sbp_[0-9a-f]{40}`) no devuelve **nada**. **Un `grep` por prefijo de credencial no distingue una credencial de una mención**: antes de reportar una exposición hay que buscar el formato entero.

  **Al inspeccionarlas, un error de parseo de PowerShell volcó los dos tokens de OAuth y sus refresh tokens en texto plano en la terminal.** No salieron de la máquina, pero quedaron en el scrollback y en el transcript de la sesión, así que se revocan por eso además de por estar huérfanas. Lección para la próxima: leer una credencial para clasificarla, aunque sea sólo el prefijo, arriesga volcarla entera si el comando falla — conviene mirar metadatos (nombre, fecha, tamaño) y no el blob.
- **Restos de Resend.** La clave `Onboarding` y la variable `RESEND_API_KEY` de Vercel quedaron sin uso cuando el mail salió del proyecto. La clave se borró el 31/10/2026 y el panel de Resend quedó sin claves. `topykly-dev`, el otro proyecto que compartía la cuenta, ya no existe (confirmado por el usuario el 31/10/2026), así que la cuenta queda sólo para este sitio y no hay nada más que preservar ahí.
- **El ruleset de OWASP CRS en Vercel.** Descartado el 08/08/2026 por costo y bajo valor marginal; ver `docs/criterios.md`. No queda pendiente habilitarlo.
- **La API key muerta de TestSprite** en el `~/.claude.json` de la máquina de Linux. Es higiene: la key se borró en el servicio el 08/08/2026.

### 05/09/2026, auditoría de código y comprobaciones públicas

`npm run check` aprobado, 58 tests. Smoke aprobado sobre las 111 URLs del sitemap; `/api/admin/profesores` sin sesión responde 401 y `/admin` redirige al login. `npm audit` encontró tres paquetes afectados: Browserslist 4.28.6 (desarrollo, alto), fflate 0.8.2 y sanitize-html 2.17.6 (producción, moderados). Hay parches disponibles. No se identificaron en el código las entradas necesarias para explotar los avisos revisados: el sanitizador excluye SVG animado, el PDF se genera sin importar ZIPs del público y Browserslist llega por ESLint/Babel. Next 16.3.3 coincide con el parche de agosto.

Con rol público `anon`, las consultas mínimas de `consultas.id`, `solicitudes_clase.id`, `faq_preguntas.contacto`, `faq_preguntas.titulo` y `profesores.id` devolvieron cero filas con 200; las tablas de infraestructura `form_rate_limits` y `career_clicks` devolvieron 401/42501. No se expusieron valores personales en la salida. Esto no certifica los grants: 200 vacío no distingue tabla vacía de filtrado RLS, y difiere de esperar rechazo por columna revocada. Queda fuera de esta revisión el contraste de policies/grants con una sesión autorizada y los avisos de Telegram.

Sin coincidencias de formatos completos de PAT Supabase, tokens clásicos GitHub o encabezados de claves privadas en archivos textuales versionados. No es un barrido del historial ni de todas las clases de secretos. No se tocaron credenciales, base, firewall ni producción.

Hallazgos adicionales: JSON inválido devuelve 503 en el endpoint de formularios; el modo `rate-limit-only` no está acotado al entorno local; errores de lectura se convierten en contenido vacío. Detalle, prioridades, fuentes y límites en [la auditoría del 05/09](auditoria-2026-09-05.md). En esta primera revisión no se aplicaron correcciones a la aplicación.

### 05/09/2026, correcciones locales posteriores a la auditoría

Actualizados sanitize-html a 2.17.7, fflate a 0.8.3 y Browserslist a 4.28.9: audit total y sin desarrollo en cero. El endpoint devuelve 400 para JSON mal formado y sobres inválidos; producción nunca acepta el modo `rate-limit-only` por falta de secreto. En desarrollo ese modo exige además `NEXT_PUBLIC_FORMULARIOS_PRUEBA_LOCAL=1` y no saltea la cuota ni la credencial de escritura. Lecturas de carreras y sitemap propagan errores para evitar publicar contenido vacío.

`check` aprobado (65 tests), build de producción aprobado y pruebas del navegador/PDF aprobadas. No se publicaron estos cambios ni se alteraron grants, secretos, triggers o firewall. [Resultados y límites](correcciones-auditoria-2026-09-05.md).

### 14/09/2026, controles automáticos de producción

`npm audit` sin vulnerabilidades, `npm run check` aprobado (72 tests), build y GitHub Actions aprobados. El smoke verificó cabeceras, rutas, redirects y las 111 URLs del sitemap. El barrido SEO detectó y permitió corregir un artículo que había quedado cacheado con título de error y sin canónica: metadata y página ahora comparten una lectura con reintentos. Axe detectó botones vacíos en el calendario de clases; los espacios del mes dejaron de ser controles interactivos. Chromium, Firefox y WebKit aprobaron los recorridos posteriores.

El digest diario registró un timeout de pg_net a los 5 s. El job existente se reprogramó, sin duplicarlo, con 15 s y quedó activo en el mismo horario. No se disparó un digest de prueba para evitar un aviso real; la siguiente ejecución diaria es la comprobación de punta a punta.

### 30/09/2026, prevención antes de publicar

El publicador guiado bloquea archivos privados y patrones de credenciales
antes de mostrar el diff, commitear o pushear. Gitleaks 8.30.1, instalado desde
la release oficial con SHA256 fijo, inspecciona el árbol del index y los commits
pendientes, incluidos secretos agregados y borrados entre commits. Los informes
se redactan y eliminan; sólo se muestran ruta, línea y regla. CI usa el mismo
scanner y política. Los JWT detectados no tienen excepciones automáticas por
proveedor. En esa revisión no se instalaron hooks, no se cambiaron permisos
remotos ni se auditó toda la historia publicada.
[Procedimiento y límites](publicacion-sin-secretos.md).

### 02/10/2026, autorización junto a escrituras de profesores

PATCH y DELETE de `/api/admin/profesores` verifican también dentro del handler
la sesión, el estado aprobado y el rol admin, con `lib/auth/exigir-admin.ts`.
La verificación usa anon con sesión y ocurre antes de crear el cliente service
role. Un error de auth/perfil impide escribir; no se cachean permisos globales
ni se alteraron las escrituras anon del profesor. PATCH devuelve 400 para JSON
malformado o cuerpos inválidos, incluido null.

`check` aprobado con 161 tests y build aprobado. Las pruebas invocan handlers
sin proxy, cubren denegaciones sin crear cliente privilegiado y operaciones de
admin; usan mocks y no sustituyen la integración RLS/cookies real. Cambios
locales, sin escrituras reales ni publicación.
[Detalle](auditoria-tecnica-2026-10-02.md) y
[referencia](../referencias/2026-10-02-autorizacion-admin.md).

### 27/10/2026, baja de la autoinscripción de Teclab

Se retiró el flujo completo: `kind: 'autoinscripcion'`, el pase firmado del
04/10, el enlace `/inscripcion/<código>`, la tabla de enlaces, la cola del robot
(`robot_autoinscripciones`, `ROBOT_SECRET`, `/api/robot/autoinscripciones`) y su
despacho a GitHub. Para la seguridad es una reducción de superficie: desaparecen
un endpoint autenticado por secreto propio, un secreto que había que rotar, una
tabla privada que guardaba el legajo completo de Teclab y una página pública que
leía la base con la service role a partir de un código. `POST /api/formularios`
acepta ahora cuatro `kind` (`consulta`, `faq`, `clase`, `precio`); el resto
devuelve 400 antes de captcha, cuota o base. El rate limit queda en 5 por tipo
cada 10 minutos entre cuatro. La migración `0011` borra las dos tablas, que
estaban vacías. [Tarea](../odd/tasks/autoinscripcion-teclab.md).

### 04/10/2026, pase firmado para la autoinscripción

La autoinscripción de la entrada normal de Teclab (`kind: 'autoinscripcion'`)
acepta, en lugar de un segundo token de Turnstile, un pase que emite la
preinscripción que acaba de resolver el captcha (`lib/pase-autoinscripcion.ts`).
Es HMAC-SHA256 con clave derivada de `TURNSTILE_SECRET_KEY` por separación de
dominio, vence a los 10 minutos y está atado al hash del mail normalizado y al
`carreraId`; la carrera se valida contra la base al emitir. Se compara en
tiempo constante; vencido, adulterado o ajeno responde 403 como un captcha
inválido, sin caer a Turnstile. El rate limit sigue corriendo y se rechaza el
reuso si ya entró una autoinscripción del mismo mail y carrera desde la
emisión (no atómico: dos envíos simultáneos pueden pasar, dentro de la cuota).
Sin secreto no se emite ni se acepta ningún pase. Sin variable ni tabla nueva.
Tests con mocks; sin escrituras reales ni publicación.
[Detalle](formularios-por-casa.md).

### 21/10/2026, dependencias, Node y una pasada por la base

**Dependencias.** `sanitize-html` 2.17.7 → **2.18.1** (los tres avisos del
registry: SMIL, `noscript` y `meta refresh`). El whitelist de
`lib/sanitize-content.ts` no deja pasar esos tags, así que no había XSS posible;
el parche es de higiene. `npm audit` queda en **5 altos**, todos el mismo
advisory de `braces` por `eslint-config-next` → `fast-glob` → `micromatch`, que
sólo entra en desarrollo y sigue esperando un arreglo publicado (ver
`PENDIENTES.md`). `npm audit --omit=dev`: **0**.

**Next 16.3.8 → 16.4.2.** El release del 14/10 (`nextjs-security-update-october-14-2026`)
no tuvo backport a la línea 16.3, así que la versión que teníamos quedó afuera.
Ninguna de las tres aplicaba al código, pero se subió igual porque `npm audit`
no ve estos avisos:

- **GHSA-673q-mjm6-r5xr**, RCE crítico en `use cache` con Cache Components: el
  proyecto no habilita `cacheComponents` ni tiene un solo `'use cache'`.
- **CVE-2026-96889**, RCE crítico en la optimización de imágenes con SVG sobre
  Linux glibc. Mitigado por el workaround oficial (`sharp >= 0.35.5`): el
  `overrides` del `package.json` ya lo fijaba.
- **GHSA-p3m5-59mp-jv5r**, DoS alto con Server Actions: no hay ningún
  `'use server'` en `app/`, `lib/` ni `components/`.

`npm run check` en verde (527 tests) y build de producción completo con la
versión nueva.

**Node.** La máquina pasó de 24.14.1 a **24.22.1**, el release de seguridad del
21/10 (`CVE-2026-111497`, RCE por out-of-bounds write en el decoder de Brotli,
más tres bypass de validación de certificados TLS). A producción no la toca: el
runtime lo parchea Vercel y el CI instala la última 24.x. La copia vieja queda en
`~/.nvm`; una sesión de opencode abierta antes del cambio sigue viendo la vieja
en su `PATH` hasta reiniciarse.

**Los Advisors de Supabase, revisados sin PAT.** En Linux no hay credencial de
Management API, así que la corrida oficial del panel quedó pendiente y se
replicaron sus chequeos contra la base con el rol `cau_editor` más la anon key.
Resultado: RLS encendido en todas las tablas de `public`, ninguna sin policies
por accidente (las cinco que no tienen son de service role a propósito), ninguna
función `SECURITY DEFINER` sin `search_path`, ninguna vista que saltee RLS,
ninguna extensión en `public`, ninguna FK sin índice, ni índices duplicados, ni
tablas sin PK. Con la anon key: `consultas`, `faq_preguntas`, `solicitudes_clase`,
`profesores` y `plantillas_mensajes` devuelven 200 con **cero filas**, y las siete
que no tienen grants para `anon` devuelven 401. El único hallazgo accionable fue
de storage.

**Un agujero real, en Storage.** `disable_signup: false` en Auth: cualquiera se
crea una cuenta con un mail descartable y la confirma. Las policies del bucket
`novedades` sólo miraban `bucket_id`, sin rol ni estado, así que esa cuenta podía
**subir y borrar las imágenes de las novedades** (desfigurar el sitio y consumir
storage). Las de `clases-apoyo` sí exigían admin. Se preparó
[`sql/2026-10-21_endurecer_storage_y_policies.sql`](../sql/2026-10-21_endurecer_storage_y_policies.sql),
que además alinea las policies de precios a `private.current_user_is_admin()`
(las viejas sólo miraban `rol` y no `estado = 'aprobado'`), revoca el EXECUTE de
las tres funciones de trigger y borra tres policies de INSERT para `anon` que
quedaron muertas cuando se revocaron los grants en julio. En esta primera pasada
quedó pendiente de correr en el SQL Editor: `cau_editor` no alcanza `storage` ni
`auth`. La aplicación autorizada posterior se registra más abajo.

`descuentos` es legible por `anon` y se revisó el contenido: son tres porcentajes
(10% sede, 5% universidad, uno promocional sin valor), no datos comerciales
sensibles. Se deja como está.

En esta primera pasada quedaron fuera de alcance por falta de credencial la
protección de contraseñas filtradas, el vencimiento de OTP y el MFA; la revisión
posterior del dashboard se registra más abajo. Los índices sin uso (`idx_faq_destacada`,
`idx_profesores_materia_id`, `idx_solicitudes_clase_materia_id`) se dejan: con
este volumen no cuestan.


### 21/10/2026, prueba aislada del endurecimiento de permisos

El SQL preparado ahora elimina también sus dos policies nuevas antes de
recrearlas. Se reprodujo el fallo de reaplicación `42710` en Supabase local y se
corrigió sin aplicar nada remoto. El harness aplica el archivo real dos veces,
usa sólo el helper privado real de julio y verifica anon, cuenta sin perfil,
profesor aprobado y admin pendiente, rechazado y aprobado.

Storage se verifica por SQL/RLS contra una tabla sintética marcada, con la API
HTTP deshabilitada: no certifica uploads ni borrados por esa API. Precios se
prueba por PostgREST; las ACL de funciones se consultan y se comprueba tanto el
rechazo de invocaciones públicas como la ejecución de triggers sintéticos.
Los prerrequisitos no reproducen datos reales, notificaciones ni toda la base.
Se actualizaron las dependencias copiadas al servidor HTTP temporal porque el
endpoint actual ya importa helpers que el harness anterior no incluía.

Al cerrar esta prueba local todavía no se había aplicado el SQL en producción
ni revisado Auth. La autorización y ejecución posteriores se registran a
continuación. La API HTTP de Storage no se probó. Resultados de las corridas y
revisión independiente en [el seguimiento](../odd/tasks/permisos-supabase-2026-10-21.md).

### 21/10/2026, permisos aplicados en producción y Auth revisado

**Aplicado y comprobado por catálogo**, con autorización explícita del usuario y
su sesión del dashboard. Antes de escribir se confirmó el proyecto de producción
contra la URL pública configurada y las notas operativas; se leyeron las policies
anteriores y el helper `private.current_user_is_admin()`, que exige admin aprobado.
El SQL exacto del archivo del 21/10 se ejecutó dentro de `BEGIN`/`COMMIT` en el SQL
Editor, con resultado «Success. No rows returned». La consulta posterior devolvió:

- `policies_admin = 5`: las cinco policies objetivo usan el helper privado.
- `policies_antiguas_restantes = 0`.
- `execute_trigger_anon_o_authenticated = 0`.
- `insert_directo_formularios = 0`.

No se leyeron filas personales ni se escribieron leads, cuentas o archivos de
prueba. Esta comprobación de catálogo no reemplaza una prueba HTTP de Storage,
que no se hizo. Las policies de `clases-apoyo` requieren rol admin, pero no estado
aprobado; se observó la diferencia y **no se modificó**, por estar fuera del parche.

**Auth revisado sin modificar ajustes.** Estado observado en el dashboard:

| Área | Estado observado |
|---|---|
| Attack Protection | Captcha desactivado. Protección de contraseñas filtradas desactivada; la interfaz la ofrece sólo desde Pro, y el proyecto está en Free. |
| Proveedor Email | Activado. Cambio seguro de email activado; cambio seguro de contraseña y exigencia de contraseña actual desactivados. |
| OTP por email | Vencimiento de 3600 segundos, longitud 8. |
| Registro | Altas y confirmación de email activadas; acceso anónimo desactivado. |
| MFA | TOTP activado, máximo 10 factores. Límite de duración AAL1 activado: la interfaz indica verificar el factor registrado dentro de 15 minutos. SMS desactivado, ofrecido sólo desde Pro. |

Que TOTP esté habilitado **no acredita** factores registrados por los usuarios ni
que la aplicación exija MFA. La revisión queda cerrada; no se autorizó ningún
cambio de configuración. Cambiar el OTP requiere autorización aparte y comprobar
compatibilidad; no se establece una actualización de plan como requisito.
Enlaces consultados.

### 24/10/2026, eliminación del panel de administración

Se eliminaron del repositorio `/admin`, `/api/admin`, `proxy.ts`, los componentes y
helpers exclusivos del panel (`lib/supabase-auth.ts`, `lib/supabase-server.ts`,
`lib/auth/exigir-admin.ts`), el buscador de precios (`/admin/buscador`,
`/api/admin/buscador`, `lib/ventas-snapshot.ts`, `public/buscador-sw.js`,
`public/buscador-icon.svg`) y la publicación automática desde
`herramientas/ventas/`. Se actualizaron `next.config.ts`, `app/robots.ts`,
`lib/vigilancia-esperado.ts`, `components/google-analytics.tsx`,
`herramientas/integraciones.mjs`, `tests/security.test.mjs` y la documentación
vigente. Se agregó un test de regresión que falla si vuelven rutas o helpers del
panel.

No se borraron tablas, cuentas, el bucket `ventas-privadas` ni secretos remotos de
Supabase/Vercel: el código simplemente deja de usarlos. Los datos y RLS permanecen
intactos. `npm run check` y `npm run build` quedaron en verde.

### 23/11/2026, barrido histórico de secretos

El workflow programado `Verificaciones` falló porque, sin `github.event.before`,
escanea toda la historia y encontró `.agents/skills` versionado el 16/02/2026
(commit `4c78cb4`) como enlace a una ruta local de otra máquina. El enlace ya
estaba retirado y los controles de cada push no lo veían: comparan sólo desde
`origin/main`.

Se agregó en `herramientas/secretos.mjs` una excepción **nominal** para ese par
commit/ruta en `ELIMINADOS_HISTORICOS`. No aplica al árbol seleccionado ni a
otros commits; cualquier otra aparición de una ruta privada sigue bloqueando.
No se reescribió historia ni se tocó el sitio publicado. El barrido completo
vuelve a pasar y la excepción quedó documentada en
[`publicacion-sin-secretos.md`](publicacion-sin-secretos.md).

Apareció un segundo hallazgo del barrido: un `analytics.js` de una ficha de
Siglo 21 descargada en 2021 contenía una clave pública de Google AMP. El
archivo se borró en `1728dda`. Se agregó en `.gitleaks.toml` una excepción
acotada a **ese archivo y ese valor exactos**, con `condition = "AND"`: sin
ella, Gitleaks combina los criterios con OR y la clave quedaría permitida en
cualquier archivo. Hay una prueba que verifica los dos casos.

### 23/11/2026, cinco puntos flojos

Revisión pedida por el usuario. Se corrigieron:

- **`workers.dev` de producción**: `cloudflare/produccion/wrangler.json` pasa a
  `workers_dev: false` (y `preview_urls` ya era `false`). La API confirmó que el
  subdominio estaba habilitado. Hay una prueba de contrato en
  `cloudflare/tests/publicacion.test.mjs`.
- **CSP con `unsafe-inline`**: Astro ya genera la cabecera CSP con hashes por
  página en SSR (`security.csp` en `astro.config.mjs`); el middleware la pisaba
  con una cabecera fija. Ahora `aplicarCabeceras` conserva la cabecera de Astro y
  sólo aplica la propia si la respuesta no trae una. Para HTML agrega
  `X-Frame-Options: DENY`, porque `frame-ancestors` no se puede poner en `<meta>`.
- **IP de formularios**: `ipDeCliente` usa `ipConfiable`, que falla cerrado con
  `unknown` en vez de aceptar `x-forwarded-for` o `x-real-ip` falsificables.
- **Dos factores en Cloudflare**: la API confirmó que el único miembro de la
  cuenta tiene 2FA activo. El flag de cuenta `enforce_twofactor` sigue en
  `false` y no se tocó: no hay una herramienta de edición expuesta para ese
  ajuste y, con un solo miembro que ya lo tiene, no cambia la exposición real.
- **Publicación**: el environment `produccion` de GitHub tiene un
  revisor requerido y un temporizador de 30 minutos. Es configuración remota,
  no del repositorio.
- **Publicación, 24/11/2026**: se sacaron ese revisor y ese temporizador a
  pedido del usuario, para que un push a `main` publique apenas pasan los
  controles. Queda el mismo secreto y la comprobación de que el SHA sea la
  punta de `main` antes de desplegar.

La revisión no encontró secretos nuevos ni vulnerabilidades en dependencias de
producción (`npm audit --omit=dev` en cero en los dos paquetes).

### 20/12/2026, auditoría de las 115 páginas indexadas

Flota de diez sesiones `deepseek_flash` sobre las 115 URLs del sitemap que
Search Console devolvía indexadas (de 126); informes en
`docs/auditoria-seguridad-2026-12-20/`. Sin hallazgos críticos, altos ni
medios; dos bajos y varios informativos.

Corregidos y publicados:

- **`/api/formularios`**: rechaza `Sec-Fetch-Site: cross-site` (403) y exige
  `Content-Type: application/json` (400) antes de leer el cuerpo y de consumir
  la cuota. Con pruebas en `cloudflare/tests/formularios.test.mjs`.
- **`sanitizeContent`**: los enlaces conservan `target` sólo si es `_blank`;
  cualquier otro valor se descarta (`lib/sanitize-content.ts`).
- **Comentarios de CSP** en `cabeceras.ts` y `astro.config.mjs`, para describir
  la cabecera con hashes que emite Astro en lugar de un `<meta>` inexistente.

Quedan como decisión o fuera del repo:

- **Endpoints de medición** (`/api/track-click`, `/api/track-direct-open`,
  `/api/alertas-analytics`): `esPedidoCrossSite` sólo rechaza
  `Sec-Fetch-Site: cross-site` cuando viene; aceptar su ausencia es deliberado
  para curl, pruebas y clientes viejos.
- **Script inline de Cloudflare** (`challenge-platform`) inyectado por el borde:
  su hash no está en la CSP por hashes y el navegador lo bloquea. Se arregla en
  la configuración de la zona, no en el repositorio.
- **Cuota en paralelo con Turnstile**: el intento concedido persiste aunque el
  captcha falle; es comportamiento documentado del handler.

Verificado: `npm run check` raíz 369/369, `test:api` de `cloudflare/` 52/52,
`test:materias` 6/6, build de `cloudflare/` OK, `tests/security.test.mjs` 8/8.
`npm audit --omit=dev` raíz 0; `cloudflare/` conserva 6 moderadas
(`css-what`/`svgo`/`astro` y `semver`; el parche de Astro es cambio mayor).
