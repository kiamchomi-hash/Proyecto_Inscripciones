# Historial de pendientes cerrados

Reorganizado y depurado el 30/09/2026. Los cierres y reformulaciones indican su evidencia; las demás fechas, cifras y versiones conservan el registro original y no confirman su vigencia. Ante contradicciones, comprobar el estado actual y consultar [los criterios de trabajo](criterios.md).

[Volver a los pendientes](../PENDIENTES.md).

## Teclab, 27/12/2026

- [x] **Confirmar el origen de las 7 cuotas.** El simulador del Portal Administrativo del 19/12 registró 12 combinaciones de tarjeta y banco con 7 cuotas sin interés para Administración de Empresas. El bot y el buscador usan ese relevamiento. El sitio actualizó el rango en `b379e3c` (`tests/financiacion-teclab.test.mjs`). La comprobación no se extiende al pago mínimo de otras carreras.

- [x] **Mostrar el QR de WhatsApp en PC a los 10 segundos.** Publicado en `50fedbc` (Verificaciones, ejecución `52093525513`). En la portada y las fichas de Teclab aparece abajo a la izquierda una vez por sesión de pestaña, sin tapar el formulario lateral. [Alcance y pruebas](plans/2026-12-27-qr-teclab.md).

## Buscador de carreras, 23/12/2026

- [x] **Combinar varias respuestas del buscador, separadas por párrafos (pendiente 15, antigua 16; Teclab 27/11/2026).** El motor y ambos generadores ya estaban implementados y probados; faltaba publicar el HTML. Se publicó el 23/12/2026 con `herramientas/ventas/publicar-buscador-nube.mjs` al Worker privado `https://cau-buscador-privado.kiamchomi.workers.dev` (KV `buscador`): 3.382.097 bytes, SHA-256 `c307e5d6d1cd5843b0f58438c200caeccb341a4e16fa4591d9d57c1f65d2e1f6`; el publicador verificó que el HTML remoto coincide con `ventas/buscador-carreras.html`. La mención a `npm run publicar` del flujo comercial quedó obsoleta: `publicar-buscador.mjs` dejó de publicar el 24/10/2026 y el flujo actual es el Worker privado, que se corre con Node 24 (`/home/lolom/.nvm/versions/node/v24.22.1/bin/node`). Prueba `herramientas/ventas/tests/respuesta-compuesta.test.mjs`: 20/20. No se tocaron precios ni la base D1.

## FAQ de las fichas de Teclab, 28/11/2026

- [x] **Completar la FAQ de las carreras de Teclab (pendiente 3).** El relevamiento del 20/11/2026 sobre las 25 fichas oficiales había dejado 22 carreras con menos de 6 preguntas, 3 ya cumplían y 4 con un techo de 5 en la fuente oficial. Se retomó de a una carrera: keywords de Search Console de la ficha, ficha oficial de `teclab.edu.ar`, plan y datos de D1 y `carreras/teclab/articulaciones-teclab.json`. El usuario aprobó cada texto, `revision_final` revisó el SQL y se escribió en D1 con autorización, comprobando también `titulo` en el `WHERE` para que el `UPDATE` no pise una fila cambiada. Quedaron **las 27 carreras activas con 6 o más preguntas** (20 con 9, 7 entre 6 y 8), por encima del techo de la fuente en las cuatro que no llegaban. Archivos: `sql/2026-11-28-faq-programacion-teclab.sql` y `sql/2026-11-28-faq-teclab-tanda{1,2,3,4a,4b}.sql`, con commits `6eab4eb`, `6e67173`, `850ebb8`, `7a7edfc`, `84e4008` y `451f410`. Los títulos se resuelven por la decisión del usuario: mandan los nombres del sitio de Teclab («Data Science», «Quality Assurance», «Inbound Marketing», «Customer Experience») aunque los contenidos mínimos y el Dashboard Comercial los den en castellano. La ficha oficial de Programación cambió de URL a `/carrera/tecnico-superior-en-programacion/`, y la articulación no permite afirmar que se reconocen «todas» las materias. Para que no vuelva a hacer falta un pendiente de esto, `docs/alta-de-carrera.md` §3 pide la FAQ en cada alta y `npm run auditar` marca las fichas de Teclab con menos de 6 preguntas. Queda como seguimiento abierto, no como tarea pendiente, mirar en Search Console en unas semanas si las fichas ganan consultas genéricas.

## Fichas y modales de Teclab, 28/11/2026

- [x] **Mejorar los modales de Teclab (4) y el frontend de sus `/slugs` (4b).** Cerradas por decisión del usuario del 28/11/2026: no se hacen más cambios en las fichas ni en el modal de Teclab salvo que los pida. Lo entregado es el enlace de las fichas de tecnicaturas al test vocacional (`b9f7e29`), la portada del modal sin desborde al redimensionar la ventana (`5edaace`) y la accesibilidad del carrusel y de los formularios: foco en el primer campo que falta al enviar, `aria-describedby` que apunta al resumen de faltantes, `required`, `autocomplete` de provincia, movimiento reducido, roles de slide, navegación con `aria-disabled` —un botón deshabilitado suelta el foco— y blancos táctiles de 24 px en los puntos (`d6f32ad`). El relevamiento del 28/11 en local (Programación, Seguros y Logística, 1280 px e iPhone 13) midió el embudo del 29/10 al 27/11: 176 visitas, 116 que llegan al plan, 66 a la FAQ, 7 clics a WhatsApp y ninguna consulta. Quedan como registro, no como tarea: el plan en celular ocupa unas 1,5 pantallas (15-16 materias, ~1.000 px) y después del plan siguen sólo 50 de esos 116, pero no es por falta de acción —la barra fija en celular y la columna en escritorio acompañan todo el recorrido— y se descartó agregar otra franja de botones; el botón de descarga del plan es un ícono sin texto en celular; la preinscripción (7 campos) y «Generar usuario» (20 campos, `9958438`) suman unos 1.700 px antes del perfil; y el perfil y las competencias quedan después de pedir los datos, cuando son lo que ayuda a decidir. La FAQ corta de Programación se resolvió en el pendiente 3. **No reproponer** estos cambios sin pedido explícito del usuario.

- [x] **Enlazar las fichas de Teclab con el test vocacional.** Las fichas de tecnicaturas enlazan a `/teclab/test-vocacional` (`b9f7e29`), cerrando el punto del pendiente 4b. El alta de cada carrera ya obliga a cargar el perfil en `PERFILES` y sus pesos en `PREGUNTAS` (`docs/alta-de-carrera.md` §5, con `tests/test-vocacional-teclab.test.mjs`), así que la recurrencia no depende de recordarlo. Falta sólo que el usuario pida la indexación en Search Console.

## Fichas de Teclab — comparación y carga, 21/11/2026

- [x] **Comparar las fichas de Teclab contra `teclab.edu.ar` y `siglo21online.com.ar/teclab`.** Se recorrieron la ficha oficial de Programación y el catálogo de GRUPO BTC; lo revisado el 30/10 ya está en [el repaso anterior](#teclab--repaso-de-las-fichas-oficiales-30102026). El botón de descarga del plan y el bloque de resoluciones se aplicaron el 31/10. En esta última pasada se aplicó el diferimiento del CSS del formulario (`b097904`, `625ec44`): el CSS viaja como texto en el chunk del formulario y las reglas del hueco de 34 rem quedaron en `career-detail.css`. El primer intento con import dinámico de hoja no sirvió porque Astro la subía al `<head>` de la ruta; se comprobó en el manifest del build. Verificado: `npm run check` 328/328, build del Worker, workflow `Verificaciones` exitoso, `npm run smoke` verde y 6 hojas en el `<head>` de la ficha publicada, sin `formulario-lead.css`.

## Preinscripción de Siglo 21 y descartes, 20/11/2026

- [x] **Reducir el formulario de preinscripción de Siglo 21.** Confirmado por el usuario el 20/11/2026. El commit `89d5bc0` recortó la lista de 21 campos copiados del portal a 11 en `components/formularios/casas.ts`: tipoDocumento, dni, apellido, nombre, email, fechaNacimiento, nacionalidad, sexo, estadoCivil, lugarNacimiento y telefono. Se retiraron país de residencia, tipo de domicilio, calle, número, piso, departamento, torre, barrio, código postal y localidad. La propuesta original era el mínimo de contacto (nombre, apellido, DNI, email, teléfono y localidad); el recorte efectivo conserva los datos del legajo que pide el portal. El formulario de contacto no se tocó.
- **Descartado: estudiar la venta exitosa de seguros.** El usuario determinó el 20/11/2026 que no es necesario.
- **Descartado: revisar si Bienestar Integral y Mindfulness siguen dentro del alcance del convenio.** El usuario comunicó el 20/11/2026 que ya no le interesa.

## Embudo del test vocacional, 20/11/2026

- [x] **Revisar el embudo del test vocacional (general y Teclab).** Primera lectura útil desde que se repuso la medición el 06/11/2026 (commit `a7cefa5`). `npm run leads -- --dias=15` y una consulta directa a D1 confirmaron que los cuatro pasos se están registrando todos los días con actividad, del 06/11 al 20/11: el test general tuvo **17 iniciados, 9 completados (52,9%) y 1 salida observable**; el de Teclab, **2 iniciados y 2 completados**, una muestra demasiado chica para sacar conclusiones. Por pregunta, el general alcanzó 17, 15, 14, 12, 11, 11, 10, 10, 9 y 9 en las diez posiciones: la caída es repartida, sin el escalón en las preguntas 1 a 3 que aparecía en la primera lectura (16 al 20/10, en Vercel: 14 visitantes, 6 iniciados y 4 completados). Las dos mediciones no son directamente comparables porque una contaba visitantes y la otra cuenta interacciones. Los eventos diarios del general fueron 1 (06/11), 1 (07/11), 6 con 4 finalizaciones (09/11), 2 con 1 (11/11), 1 (13/11), 1 con 1 (14/11), 2 (15/11), 1 con 1 (16/11), 2 con 2 (19/11) y 1 (20/11); la única salida fue el 15/11. Teclab registró sus dos intentos completos el 07/11. Quedó corregida en `PENDIENTES.md` la afirmación de que faltaba publicar el emisor: los datos demuestran que ya está publicado y acumulando. La salida sigue siendo una medición parcial por diseño (`pagehide` o desmontaje, sin pestañas ocultas), así que iniciados menos completados **no** es una tasa de abandono; ver [cómo leerlo](../docs/medicion-test-vocacional.md). El seguimiento periódico ya está cubierto por [la rutina de leads y canales](../docs/rutinas.md). No se cambió código ni se escribió en la base.

## Planes de estudio, 20/11/2026

- [x] **Verificar los planes de todas las carreras.** Se compararon las 25 tecnicaturas de Teclab contra `teclab.edu.ar` y las 69 carreras de Siglo 21 contra `21.edu.ar`, materia por materia y cuatrimestre por cuatrimestre. En Teclab se encontraron cinco diferencias, corregidas en D1 con autorización y verificadas en las fichas publicadas (`sql/2026-11-20-corregir-planes-teclab.sql`, `referencias/2026-11-20-planes-teclab.md`). En Siglo 21 no hubo cambios: las 21 diferencias que señaló el cotejo automático son líneas partidas o unidas, abreviaturas, títulos intermedios y bloques comerciales de la fuente, revisadas una por una; dos tecnicaturas se compararon por año o semestre porque la fuente no usa cuatrimestres. Un primer pasaje marcó dos carreras de Teclab como incompletas por un filtro que descartaba las materias que empiezan con «Experiencia»: la consulta a D1 mostró que ya las tenían, se corrigió el extractor y no se escribió nada (el `UPDATE` devolvió `changes: 0`). Detalle y fuentes en `referencias/2026-11-20-planes-siglo21.md`.

## Checklist de alta de tres carreras de Teclab, 19/11/2026

- [x] **Completar la revisión del checklist para Proyectos Mineros, Higiene y Seguridad y Gestión Ambiental.** Se contrastaron las fichas oficiales, el catálogo y sitemap publicados, los planes visibles, los materiales locales, los perfiles del test y las pruebas relacionadas; pasaron 35 pruebas locales. Quedaron expresamente sin confirmar D1 y precios vigentes, la carga manual a HubSpot y la indexación real en Google. La discrepancia del folleto (24 frente a 25 tecnicaturas) se abrió como pendiente separado; los seguimientos que no podían darse por aprobados no se presentaron como verificados. [Fuentes y alcance](../referencias/2026-11-19-checklist-teclab-tres-carreras.md).

## WhatsApp de Teclab — vuelta al número de la sede, 14/12/2026

- [x] **Volver el WhatsApp de Teclab al número de la sede.** Recuperado el acceso a la línea de la sede, se revierte 920d2dc: `numeroWhatsAppDe('teclab')` vuelve a 5491132973801, desaparece `NUMERO_TECLAB` y `WhatsappReparto` vuelve a medir sólo el número del CAU. Se revirtieron también las pruebas, el ejemplo de mail y las referencias de paridad.

## WhatsApp de Teclab — desvío al 11 6652-2722, 12/12/2026

- [x] **Atender las consultas de Teclab en el 11 6652-2722.** El CAU no tiene acceso a su línea (5491132973801), así que las superficies de Teclab vuelven al número que ya se usó entre el 16/11 y el 18/11: `numeroWhatsAppDe('teclab')` devuelve `NUMERO_TECLAB` (5491166522722). Cambian navbar, modales, fichas, test vocacional, formularios, el pie (WhatsApp y teléfono visible) y el mail de precio de Teclab; el resto del sitio conserva `NUMERO_CAU`. `WhatsappReparto` vuelve a medir los dos números. Se actualizaron `tests/whatsapp.test.mjs`, `tests/mail-precio.test.mjs`, el ejemplo `docs/mails/mail-inicio-teclab.html` y las referencias de paridad. En verde: `npm run check`. `npm run test:paridad` conserva una diferencia previa en `/imagenes` (la referencia guarda 12 imágenes y el sitio lista 331), ajena a este cambio.
## Test vocacional de Teclab, 19/11/2026

- [x] **Ajustar el test vocacional de Teclab.** Cerrado por decisión del usuario, sin cambiar el test. Se verificó que el test publicado incluye Comercio Electrónico, Diseño de Producto Digital y Gestión de Inteligencia Artificial y Transformación Digital, y que con su catálogo publicado cada una puede quedar primera al aplicar el puntaje del proyecto. La revisión del embudo sigue como tarea separada. Del pedido original, el carrusel ya está hecho y la búsqueda de imágenes y logos de Pago Electrónico quedó fuera de la cola por ahora.

## Precio de Gestión de IA y Transformación Digital, 18/11/2026

- [x] **Cotizar y publicar el precio de la carrera nueva de Teclab.** El 16/11/2026 no figuraba en el simulador del Portal Administrativo ni en el circuito de precios, y la ficha estaba publicada sin precio. El 18/11 aparece en el desplegable con el nombre «Gestión de IA y Transformación Digital»: el extractor puntual y el `--probe` del pipeline dieron matrícula $78.750,00 (75% off), bimestres 1A y 1B de $503.750,00 (35% off) y total $1.086.250,00, período 1A 2027, promoción válida hasta el 18/11/2026. Se crearon las tres guías de la carrera (corto, largo y HTML) con los importes a pagar —no los descuentos—, se corrió el pipeline completo (27 programas, 114 archivos, sin fallas) y `extraer-externos` incorporó la ficha al JSON del bot y del buscador. El publicador no emparejaba el nombre corto con la fila de D1 porque «IA» no se expande a «Inteligencia Artificial»: se agregó el sinónimo y una prueba en `herramientas/ventas/tests/publicar-precios.test.mjs` (11/11). `publicar-precios-d1.mjs --casa teclab --escribir` escribió y verificó 25 filas, sin carreras sin publicar; consulta directa a D1: `carrera_id 250`, total $1.086.250,00, vigente hasta 18/11/2026. El cron diario ya publica esta casa sola, así que la renovación de la promoción entra sola. Queda avisar que el PDF del plan del Dashboard mezcla texto de Marketing Digital y no se ofrece como descarga.

## WhatsApp de Teclab — vuelta al número del CAU, 18/11/2026

- [x] **Volver el WhatsApp de Teclab al número del CAU.** El 16/11/2026 se desvió temporalmente al 11 6652-2722 (`NUMERO_TECLAB`) mientras el usuario no tenía acceso a la línea de Teclab. Recuperado el acceso, se revierte el desvío: `numeroWhatsAppDe('teclab')` vuelve al número del CAU (5491132973801), Teclab deja de tener número propio y la medición de clics vuelve a mirar sólo el del CAU. Se actualizaron `tests/whatsapp.test.mjs`, `tests/mail-precio.test.mjs` y las referencias de paridad (`home.json`, `rutas.json`). En verde: `npm run check` (318 pruebas) y `npm run test:paridad` (31).

## Indexación — Desarrollo de Videojuegos, 15/11/2026

- [x] **Comprobar la indexación de las fichas de Teclab y Siglo 21.** Search Console informa «Enviada e indexada» para ambas URLs, con veredicto `PASS`, rastreo permitido y canónica de Google coincidente con cada URL. Rastreadas el 08/11 (Teclab) y el 15/11 (Siglo 21). Cerrado el pendiente de seguimiento.

## Bajas

- **Recuperación de Supabase, 28/10/2026.** Se descarta la tarea que pedía completar Auth, permisos/RLS, Vault y Storage en Supabase: la base se dio de baja con el corte a Cloudflare y el contenido vive en D1. [`docs/recuperacion-supabase.md`](recuperacion-supabase.md) queda como registro histórico del ensayo del 01/10/2026 y **no es un procedimiento vigente**. El respaldo que sí corre es el de D1: `npm run db:respaldo` todos los días a las 08:30 ([herramientas](herramientas.md#respaldo-de-la-base)).
- **Autoinscripción de Teclab, 27/10/2026.** Se dio de baja el flujo completo: el carrusel «Inscribirme» del formulario, `kind: 'autoinscripcion'`, el pase HMAC, el enlace `/inscripcion/<código>`, la cola `robot_autoinscripciones`, la API `/api/robot/autoinscripciones`, el chequeo de vigilancia de la cola y el repo privado `cau-robot-teclab` en GitHub. El formulario de Teclab vuelve a ser una preinscripción como las otras: se guarda la consulta, avisa por Telegram y ofrece «Ver precio» después de confirmar, con la atención a mano. La migración `0011` borra las dos tablas (estaban vacías). [Tarea](../odd/tasks/autoinscripcion-teclab.md).

## Resend — clave `Onboarding`, 31/10/2026

- [x] **Borrar la clave `Onboarding` en el panel de Resend.** La borró el usuario el 31/10/2026 y `api-keys` quedó vacío («No API keys yet»), sin nada que preservar: `topykly-dev`, el otro proyecto que compartía la cuenta, ya no existe (confirmado el 31/10/2026). No hubo nada que deshacer del lado del proyecto: `RESEND_API_KEY` no aparece en el repo ni en el Worker, el mail sale por SMTP2GO desde `inscripciones@siglo21sur.com` y la variable de Vercel y el secreto de Supabase se habían retirado el 18/10/2026.

## Cierres y descartes del repaso de prioridades, 30/10/2026

Repaso punto por punto de [la lista activa](../PENDIENTES.md) hecho con el usuario. Lo cerrado acá tiene la confirmación del usuario; no hubo commit asociado en los cuatro primeros casos.

- [x] **Flechas raras en los modales de carreras.** Cerrado: ya no aparece la flecha de abajo en las fichas grandes ni el reemplazo de las flechas de bimestre y año en desktop.
- [x] **«Otras carreras» en clases de apoyo.** Cerrado: el bloque quedó bien. Lo que sigue es la carga del apoyo de secundario, que pasó a la lista activa como tarea nueva.
- [x] **Cuotas y cargos de los otros medios de pago de Teclab.** Cerrado: MercadoPago, PagoFácil y Rapipago son **1 pago**, sin cuotas, y ya están en el corpus y en «Formas de pago» del buscador.
- [x] **Logos de `/teclab`.** Cerrado: los que se veían mal quedaron corregidos.
- **Descartado: revisar los plugins de ChatGPT y Claude.** El usuario trabaja full OpenCode y Hermes.
- **Descartado: mostrar el precio dentro del formulario de preinscripción.** Decisión del usuario: no se ponen precios en la preinscripción. Siglo 21 y Teclab quedan como están publicados.
- **Descartado: autoinscripción de Siglo 21.** No es una baja de implementación como la de Teclab del 27/10/2026: el usuario decidió no hacerla porque sólo agrega fricción. El formulario registra la solicitud y la atención sigue a mano.

## Cloudflare — token del deploy, 30/10/2026

- [x] **Renovar el token `CLOUDFLARE_API_TOKEN` del deploy por CI.** No hacía falta renovarlo por vencimiento: los dos tokens `cau-publicar-worker` de la cuenta se crearon **sin vencimiento** («No expiration», *My Profile · API Tokens*, 30/10/2026), así que el 401 de enero no existía. Lo que sí había era un duplicado con permisos distintos: el que estaba cargado en GitHub tenía `D1:Edit` de más y el otro se había quedado sin uso. Al borrar el de `D1` se cortó el deploy (`Invalid access token`, código 9109): el que estaba en el secreto era justamente ése, no el que decía la documentación. No publicó nada, el sitio siguió en la versión anterior y se resolvió rotando el que quedaba y cargando el valor nuevo con `gh secret set` (31/10/2026 00:41). Quedó un solo token, sin `D1` —el `D1:Edit` sólo hizo falta para migrar y las migraciones van aparte— y el deploy manual sobre `e9b6592` pasó entero, con `npm run smoke` en verde: las 127 URLs del sitemap en 200.

## Dependencias — alertas de `braces`, 30/10/2026

- [x] **Cerrar las cinco alertas altas de `braces`.** Cerrado **sin cambios de código**: la alerta GHSA-vfj7-8cjw-p6xm (CVE-2026-93687) se **retiró el 23/10/2026** —«withdrawn because it's not a practically exploitable vulnerability»— y no hubo nunca versión parcheada (`Patched versions: None`; `braces` sigue en 3.0.3, la última publicada, de septiembre de 2024). Verificado el 30/10/2026: `npm audit` da **0 vulnerabilidades** en 459 dependencias (52 de producción, 363 de desarrollo) y la cadena quedó igual: `@next/eslint-plugin-next@16.4.2 → fast-glob@3.3.1 → micromatch@4.0.8 → braces@3.0.3`. Nunca llegó al sitio, y el CI no la miraba: `verificar.yml` corre `npm audit --omit=dev`, que excluye las de desarrollo. Lo que sí se hizo antes quedó: sharp 0.35.5, source-map-js 1.2.2 y el override de `@parcel/watcher` 2.6.0 en Tailwind CLI (`96e2e78`). [Detalle](../odd/tasks/auditoria-dependencias.md).

## Teclab — alcance en México y Chile, 30/10/2026

- **Descartado: darle a Teclab alcance en México y Chile por el SEO.** Pedido el 27/10/2026 con la aclaración de que las condiciones por país las aportaba el usuario; se cerró el 30/10/2026 al buscar esas condiciones en las fuentes y no encontrarlas. Lo único que dicen es que **Teclab es parte de Social Learning y que la red está presente en Argentina, Chile y México** —la base comercial (`carreras/teclab/dashboard-comercial.json`, argumento «Oficinas en México y Chile») y la portada de `teclab.edu.ar`, que lo muestra como «comunidad presente en tres países»—. No hay una sola fuente sobre cómo cursa o cuánto paga un alumno de esos países, ni sobre validez del título allá: al revés, todo lo operativo que hay es argentino (títulos acreditados por la Secretaría de Educación de la Nación, requisitos con DNI y analítico secundario, aranceles sin moneda declarada) y no existen sitios `teclab.mx` ni `teclab.cl`. El sitio queda **en Argentina**: no se tocaron títulos, descripciones ni textos de Teclab.

## Siglo 21 — cantidad de parciales, 30/10/2026

- [x] **Revisar parciales en carreras cuatrimestrales y bimestrales.** Se cierra a favor de lo que ya decía el corpus: son **dos parciales por materia**, tanto en las bimestrales como en las cuatrimestrales, con calendarios distintos. La regla de «un parcial por cuatrimestre» y «un parcial por bimestre» anotada el 20/10/2026 **no tiene respaldo oficial**: la página `/parciales` de La Nube dice «Se rinden dos parciales en cada materia» y el Reglamento 2026 (4.5) habla del primero y el segundo parcial. Lo cuatrimestral es la duración de la materia, no la cantidad de parciales: las de intervención profesional (MIP) son cuatrimestrales en todas las modalidades y las de exploración y aplicación (MEC y MIA) pueden serlo según el plan, así que carreras como Abogacía, Contador Público o Licenciatura en Informática tienen materias de las dos duraciones. Revisado el 21/10/2026 y anotado en el bloque `parciales` de `ventas/corpus/siglo21.json`; no hubo que cambiar ninguna respuesta.

## Teclab — repaso de las fichas oficiales, 30/10/2026

- [x] **Revisar las páginas oficiales de Teclab para ver los cambios de frontend.** Recorridas la portada y las 22 fichas de carreras activas. Lo que cambió del lado oficial: chips de duración, modalidad y título sobre el H1; plan de estudios en acordeones por año con botón «Descargar Programa» al PDF; financiación en tarjetas con Plan Z y tarjeta de crédito; FAQ propia de cada carrera (7 a 9 preguntas, varias enfocadas en IA, título, salida y partner); y, al pie, un bloque de resoluciones que ahora incluye la **Resolución de Validez Nacional** además del dictamen. Se anotó para comparar, no para copiar: el bloque de «altos sueldos», el popup de Naranja X y los logos de acreditación quedaron descartados. Lo que sirve para decidir ya está en [los enlaces consultados](../referencias/2026-10-30-fichas-oficiales-teclab.md); con las piezas gráficas en segundo plano, no se sigue el rediseño oficial.
- [x] **Verificar que los planes de estudio publicados sean los oficiales.** Se bajaron los dos programas que faltaban en `carreras/teclab/pdfs/` (Gestión Ambiental y Desarrollo de Videojuegos, del 09/2026) y se cotejaron las 22 carreras contra los PDF oficiales, materia por materia y cuatrimestre por cuatrimestre. Las resoluciones y valideces coincidían todas. **Los planes no: 17 de 22 publicaban un plan que no era el vigente**, y el patrón se repetía: una sola «Práctica Profesionalizante» donde el programa ya separa «Práctica Profesional I» y «II», y materias que el PDF no trae («Cibercapacidades» y «Gestión de Presupuestos» en Marketing Digital, por ejemplo). Se corrigieron las 17 en D1 con [`sql/2026-10-30-planes-teclab-oficiales.sql`](../sql/2026-10-30-planes-teclab-oficiales.sql), 17 filas escritas, y se verificó después: las 22 coinciden con los PDF y producción muestra el plan nuevo (Programación ya lista «Práctica profesional II», Marketing Digital ya no muestra «Cibercapacidades»). El plan se sacó de los PDF con `pdftotext -bbox-layout` agrupando por la posición de cada materia, no del JSON del bot: `carreras/teclab/planes-teclab.json` se arma agrupando por año y partiendo en dos, así que no sirve para reconstruir cuatrimestres. Seguros es bimestral y repite «Práctica Profesional» en los dos últimos bimestres: se publicó una sola vez.

## Teclab — planes del bot regenerados, 30/10/2026

- [x] **Regenerar el plan de Teclab del bot con los PDF vigentes.** `carreras/teclab/planes-teclab.json` se armó con los PDF de agosto y había quedado viejo en dos carreras: **Seguridad Informática** listaba 18 materias (con «Inserción y Desarrollo Profesional» y «Learning Agility», que el plan vigente no tiene) y **Redes Informáticas** decía «Práctica Profesional» dos veces. Se reemplazaron los 20 PDF de `carreras/teclab/pdfs/` por los oficiales vigentes (respaldo de los viejos en `/tmp/opencode/pdfs-viejos`) y se volvió a correr `herramientas/ventas/extraer-planes-teclab.py` con PyMuPDF en un entorno aparte (`/tmp/opencode/venv-pdf`). Quedó en 20 carreras, 15 o 16 materias cada una, y coincide materia por materia con los PDF. Tres arreglos al extractor, que es local: los planes de 2026 tienen 15 materias y se agregaron sus recuentos a `RECUENTOS_VERIFICADOS` para que la corrida no salga con código 1; el PDF de Logística trae la palabra «Materia» en cada celda de la tabla y salían 31 materias; y Seguros repetía «Práctica Profesional», que ahora se publica una sola vez. El bot resuelve `{contenidos}` al leer el archivo, así que no hubo que rearmar el corpus.

- [x] **Sumar Gestión Ambiental y Desarrollo de Videojuegos al catálogo del bot.** Las dos se publicaron en el sitio el 29/10 y el bot no las conocía. Entraron como carreras sin precio, igual que Higiene y Proyectos Mineros: `TECLAB_SIN_PRECIO` en `herramientas/ventas/extraer-externos.mjs`, con `precioNoCargado` y `sinInicioConfirmado`, y regeneradas las externas (22 carreras de Teclab). El plan salió de sus PDF, que ya estaban en `carreras/teclab/pdfs/`: 15 materias cada una, con certificado intermedio `Asistente en Gestión Ambiental` y `Asistente en Desarrollo de Videojuegos` y familia `gestion` y `tecnologia`, que es lo que las mete en las dos listas de oferta de Teclab. También se sumaron al respaldo de resoluciones (`extraer-resoluciones-teclab.mjs`, Dictamen 3389/26 y 3396/26) y se regeneró el buscador. Falta el precio, que Teclab todavía no pasó.

## Cierres y descartes trasladados de la lista activa, 23/10/2026

### Sitio y comercial

- Completado el 17/10/2026: flecha hacia abajo en lugar de la barra de scroll en los modales (`d1c7d28`, `components/index/flechas-de-scroll`).
- Completado el 20/10/2026: **imagen de la financiación de Teclab** para WhatsApp, en versión clara y oscura, con los datos del simulador (`contenidos/teclab/aprobados/generales/whatsapp/2026-10-20-financiacion-teclab/`). Si el simulador cambia, se rehace.
- Completado el 20/10/2026: **formulario de Teclab**. El código postal deja de bloquear la preinscripción, como en el portal (`CASAS.teclab.opcionales`); el resto de los campos sí los exige.
- Descartado por el usuario el 17/10/2026: **18. Revisar las aperturas de las carreras de 2026**. Ya se está inscribiendo para 2027; la revisión pendiente de 2026 dejó de ser relevante. No implica que las aperturas de 2027 estén verificadas.
- Descartado el 20/10/2026: cierres del robot de Teclab con las cuentas de prueba 99000001 a 99000007 (no se incluyen) y medios de pago del curso de IA de Teclab (para siempre).
- Descartado por el usuario el 17/10/2026: mostrar en el aviso de Telegram si la persona marcó el newsletter. No hace falta ese dato.

### Infraestructura y seguridad

- Completado el 18/10/2026: PAT de Supabase revisados; queda sólo el del CLI de Linux y se borró el de Windows. [Detalle](notas-operativas.md).
- Descartado por el usuario el 18/10/2026: pasar el SPF de `~all` a `-all`. Con DMARC en `reject` no suma y agrega un riesgo silencioso. [Criterio](criterios.md#el-spf-se-queda-en-all).
- Cerrado el 18/10/2026: **factibilidad de Cloudflare**. Es viable, pero no se migra por ahora: ahorra poco y arriesga seguridad y medición. [Criterio](criterios.md#no-se-migra-de-vercel-a-cloudflare-workers-por-ahora).

## Supabase — permisos y revisión de Auth, 21/10/2026

- [x] **Aplicar el SQL de permisos en producción.** Con autorización del usuario y su sesión del dashboard, se confirmó el proyecto y se ejecutó `sql/2026-10-21_endurecer_storage_y_policies.sql` dentro de una transacción. SQL Editor devolvió éxito; el catálogo posterior mostró 5 policies objetivo con `private.current_user_is_admin()`, ninguna policy antigua objetivo, ningún EXECUTE de las funciones de trigger para `anon`/`authenticated` y ningún INSERT directo de formularios. No hubo prueba HTTP de Storage ni datos de prueba.
- [x] **Revisar Auth: protección de contraseñas, OTP y MFA.** Lectura del dashboard sin cambiar ajustes: protección de contraseñas filtradas desactivada y limitada a Pro por la interfaz (proyecto Free), OTP de 3600 segundos y 8 caracteres, proveedor TOTP habilitado. Habilitar el proveedor no demuestra usuarios enrolados ni MFA exigido por la aplicación. La revisión está completa; los posibles cambios de configuración requieren autorización independiente.

[Estado completo y límites](seguridad.md#21102026-permisos-aplicados-en-producción-y-auth-revisado), [seguimiento](../odd/tasks/permisos-supabase-2026-10-21.md), enlaces.

## Tipos — contrato de consultas y detalle de carreras, 18/10/2026

- [x] **Tipar el contrato de consultas y el detalle de carreras (A3).** Consultas (`bc593a0`): las filas de consulta, precio y autoinscripción se arman como `TablesInsert<'consultas'>` desde las columnas que declara `casas.ts`, con expectativas negativas (`@ts-expect-error`) que fallan si un campo apunta a una columna de otro tipo. Detalle (`ad52917`): un adaptador del esquema generado valida en runtime las cinco variantes de slides; datos corruptos dan 502 en la API en vez de publicar un conjunto parcial. La verificación completa había quedado trabada por el sandbox (EPERM al lanzar Gitleaks y los fixtures de npm); fuera de él, `npm run check` 519/519 y `npm run build` 243/243 páginas. [Consultas](../odd/tasks/a3-contrato-consultas.md), [detalle](../odd/tasks/a3-detalle-carreras.md).

## Sitio — cursada online a la vista, 18/10/2026

- [x] **Aclarar que la cursada es online en fichas, modales, formularios y home.** Un solo texto por casa, `modalidadCorta()` en `components/carreras/career-content.ts`: «Cursada online» en Siglo 21 (no «100% online», porque la modalidad distribuida tiene instancias en la sede y los datos estructurados la declaran `blended`), «100% online» en Teclab y, en Identidad, «Online, con clases en vivo» para las híbridas. Ficha: dentro de la fila de la marca, sin renglón propio (se midió que la fila no cambia de alto). Home: una línea bajo «Inscripciones». Modales de Siglo 21: reemplaza «Modalidad: Virtual» y el «Consultar». Formulario de preinscripción: a la derecha de la etiqueta «Carrera». `npm run check` 512/512.

## Formularios — precio en la preinscripción, 18/10/2026

- [ ] **Mostrar el precio dentro de los pasos del formulario de preinscripción** (parcial: Siglo 21 y Teclab; falta Identidad Argentina, sigue abierto en la lista). Siglo 21: con precio vigente, el paso 2 después de enviar es el precio, y «Continuar» lleva al cartel de enviada. Teclab, entrada directa (ficha, mail y `/teclab/inscripcion`): después de enviar va el portal, y «Ver precio» abre el precio en el slide siguiente, con «Volver». La entrada normal de Teclab ya lo tenía. El endpoint devuelve el precio en la preinscripción de Siglo 21 (verificando la casa contra la base) y, si está vigente, en la autoinscripción. Debajo del formulario se agregó, en letra grande, que completarlo no realiza ningún pago. Verificado en local con el modo demo, grabando el cambio de alto de la tarjeta (celular 1227 → 372 px, escritorio 651 → 368 px, sin hueco ni precio fuera de pantalla); `npm run check` 512/512. Commits `36d5823` y `2b9fd55`.

## WhatsApp — volumen tras el reparto, 17/10/2026

- [x] **Verificar el volumen de consultas de WhatsApp tras el cambio de reparto de agosto.** `npm run leads -- --dias=62` (18/08 al 18/10): 190 clics de 154 personas, unos 3 por día y sin semanas en cero; 116 desde el móvil. `lib/whatsapp.ts` tiene un solo asesor (`NUMERO_CAU`), así que todos van al número que atiende. No se puede comparar contra antes del 14/08: el evento `whatsapp` con página de origen existe desde el 17/08 y la API de Vercel da 62 días como máximo. Los mensajes que llegan al teléfono no los ve ninguna herramienta.

## Instagram — referencia del CAU Corrientes, 17/10/2026

- [x] **23. Tomar como referencia al CAU de Corrientes para las publicaciones de Instagram.** Relevada la cuenta, con foco en la Tecnicatura en Estadística Aplicada y Análisis Avanzado: placa con foto temática y el nombre de la carrera como titular, placas de beneficio con un porcentaje por tarjeta, y reels con gente de la sede y un rótulo corto. Las capturas, los enlaces y qué tomar para el CAU están en `notas-locales/referencia-cau-corrientes-instagram/LEER.md`, fuera del repo porque es una sede competidora.

## Fuentes de las casas — acceso revisado, 17/10/2026

- [x] **17. Revisar si todavía tenemos acceso a todas las fuentes de las casas.** Con sesión: la calculadora de CASA (Siglo 21), el portal administrativo de Teclab y la API de Identidad (`/dev/curso`, por POST) actualizaron precios el mismo 17/10/2026, y `estado-precios.mjs` da las tres vigentes. Públicas, responden: `21.edu.ar`, `contenidos.21.edu.ar` (fichas PDF), `teclab.edu.ar` (403 a curl por el filtro de bots, abre en navegador), el Dashboard Comercial de Teclab en `informacion.teclab.edu.ar` y la portada de La Nube 21. HubSpot: la sesión existente se verificó ese día; el login autónomo sigue abierto en «Automatizar HubSpot». Sin confirmar: el ingreso con usuario a La Nube 21; sólo se comprobó que la portada responde.

## Bot — mensajes de seguimiento, 17/10/2026

- [x] **14. Crear más mensajes de seguimiento que complementen al primero.** Teclab pasó de dos a nueve: a Dudas e Inicio de clases se sumaron Financiación, Requisitos, Inscripción, Para cursar, Medios de pago, Después de inscribirte y Duración y título (`retomar-panel-3` a `retomar-panel-9` en `ventas/corpus/teclab.json`). Los eligió el usuario entre quince borradores, y todos salen de datos que ya estaban en el corpus, sin precios, cupos ni reservas. En el buscador, los seguimientos de las tres casas quedaron bajo un solo botón «Seguimiento» con un desplegable. Al tocarlo muestra el mensaje que sigue al último copiado en esa casa, así no se repite siempre el mismo. Evidencia: `herramientas/ventas/tests/seguimientos-teclab.test.mjs` (RED observado y después GREEN), suite comercial 499/499 y buscador regenerado con `--descuento-beneficio 10`. Siglo 21 e Identidad tenían sus dos seguimientos desde el 03/10 y el 07/10/2026. El corpus, el generador y el buscador están en el gitignore: no viajan por git.

## Sitio — estética de las fichas de Siglo 21, 17/10/2026

- [x] **Cambiar la estética de las páginas de carrera.** Sólo las de Siglo 21, sin mover la disposición: DM Sans en los títulos, la píldora cian sólo en los botones, el plan de estudios en tarjetas petróleo con el año en una píldora violeta, y la columna lateral y las otras carreras en la misma paleta. El usuario descartó el mosaico de cuatro colores y después los bloques petróleo y violeta en la franja de datos: la franja quedó como estaba, con el texto centrado. El logo de la universidad va en el hero, en la fila de las migas, el mismo lugar donde Teclab e Identidad muestran el suyo. Teclab e Identidad no cambian. Commit `818443e`, publicado el 17/10/2026 junto con `2e047f2`, que arregló el test de los modales que había frenado el primer deploy; `npm run check` pasó 509 de 509 y producción sirve la ficha con la clase `career-page--siglo21`.

## CSS de la home — tercera copia cerrada, 17/10/2026

- [x] **Cerrar el pendiente 02 (la hoja de estilos viaja tres veces en la home).** Causa: Turbopack le asigna las hojas del layout raíz al `global-error` interno de Next, y con `inlineCss` `getGlobalErrorStyles` las vuelve a meter enteras en el payload RSC (campo `G`). Un `app/global-error.tsx` propio sin CSS recibe las mismas hojas, y Next 16.4.2 tiene el mismo código. Se probó un parche que manda esas hojas como `<link>`: en el build local la home bajó de 689,9 a 568,7 KiB sin comprimir y de 113,9 a 93,5 KiB en gzip, pero producción comprime el HTML con Brotli de calidad baja (68,5 KB medidos, entre q2 y q3) y ahí la diferencia es de 0,1 KB, porque Brotli ya deduplica la copia. Decisión del usuario: revertir el parche y no tocar el framework. La copia extra sólo pesa sin comprimir (parseo y memoria del navegador), no en la transferencia.



- [x] **Corregir las páginas de Computación**. Cerrado por confirmación explícita del usuario. Encabezado reducido a «Computación» con icono, centrado en escritorio y junto al regreso en móvil. «Clases particulares en Villa Lugano» integrado en la barra superior de herramientas; ese título y «Programación» centrados, en tipografía pixel de 14 px y negrita. Typecheck, ESLint focalizado y comprobación de diff aprobados; capturas de escritorio verificadas. La última versión móvil queda sin captura de verificación. Commit `52f07dd`, publicado el 17/10/2026.

## Siglo 21 — aviso de inscripción descartado, 17/10/2026

- **5. Mostrar la fecha de inicio y «Todavía estás a tiempo de inscribirte» en todas las carreras**. Cerrado por descarte explícito del usuario, no por implementación. La fecha de inicio dejó de interesarle y rechazó la maqueta del mensaje junto a «Quiero inscribirme». No se modificó ni publicó el sitio.


## Lógica — validación de materias públicas, 17/10/2026

- [x] **Validar los campos JSON de materias antes de renderizar las páginas públicas**. Adaptadores tipados y rechazo de datos inválidos, sin cambios visuales ni del panel admin. Verificación local: 24/24 pruebas, typecheck y lint aprobados (28 advertencias previas); verificación independiente sin hallazgos. Completado por pedido del usuario. `npm run check` 509/509; commit `2b2c23f`, publicado el 17/10/2026. [Evidencia](../odd/tasks/a3-materias.md).

## Siglo 21 — calendario de pagos, 17/10/2026

- [x] **Imagen de calendario de pagos para mandar a los leads**. Aprobada por el usuario el 17/10/2026, para WhatsApp, en 1350×1080 y en 2x. Responde «¿Qué cubre mi pago?» con los doce meses pintados por bimestre, en siete vistas: anual, primer y segundo cuatrimestre, y una por bimestre de ingreso. No lleva la cantidad de materias de cada período: el usuario definió la pieza sin ese dato. Está en `contenidos/siglo21/aprobados/generales/whatsapp/`, con la fuente y la `ficha.md` en `2026-10-17-calendario-pagos/`; `contenidos/` está fuera de git.

## Siglo 21 — mensaje de aranceles, 17/10/2026

- [x] **3. Mejorar el mensaje de aranceles**. En las 15 respuestas de precio del corpus del bot (`ventas/corpus/siglo21.json`, gitignorado) se reemplazó la advertencia «Ojo: ese total no es el de la carrera completa…» por «Este pago cubre sólo la matrícula y los bimestres detallados arriba. La matrícula se abona cada cuatrimestre, junto con los bimestres que vayas a cursar.», que vale tanto para quien entra al inicio como a mitad de cuatrimestre; en `cuotas`, sin desglose, dice «los bimestres de tu ingreso». `pago-anual` aclara que el año tiene dos cuatrimestres y responde «hay tres cuatrimestres» sin pisar a `ritmo`. Buscador y entrenador regenerados.

## Siglo 21 y Teclab — cabecera de tres fichas, 17/10/2026

- [x] **Pulir el FAQ y revisar la cabecera de Procurador, Gestión Contable y Seguros**. El FAQ ya estaba pulido desde el 07/10/2026 (T7). La cabecera se contrastó con la `descripcion` previa al 05/10/2026 y se corrigieron tres cosas. Seguros prometía la matrícula como automática; ahora dice que se pide ante la SSN sin rendir el examen (Res. SSN 253/2019 y [trámite oficial](https://www.argentina.gob.ar/servicio/obtener-matricula-de-productores-asesores-de-seguros-aspirantes)). Gestión Contable presentaba como título el certificado intermedio. Procurador había perdido «junto a abogados» y «tribunales». En Teclab sólo se reemplazó la primera oración, que es la que muestra el hero, y se conservó la salida laboral. Aplicado con `cau_editor` por el pooler, con precondición sobre el texto anterior; comparación posterior sin otros campos cambiados y hero público verificado en las tres fichas. [Tarea](../odd/tasks/seo-tres-fichas.md).

## Siglo 21 — cinco altas de la home, 17/10/2026

- [x] **Publicar las cinco altas de carreras de la home**: Antropología Organizacional, Administración Hotelera, Ambiente y Energías Renovables, Hidrocarburos y Geociencias y Administración de Infraestructura Tecnológica. Cargadas con `cau_editor` y la redirección vieja de Hotelera retirada (`bb1ecec`); el 17/10/2026 las cinco fichas y sus preinscripciones responden 200 y se revisaron capturas de escritorio y móvil. [Tarea](../odd/tasks/altas-cinco-carreras-home-siglo21.md).

## Teclab — procesos de preinscripción, 17/10/2026

- [x] **Reunir en un archivo local todos los procesos de preinscripción de Teclab**. Armado en `carreras/teclab/procesos-preinscripcion.md` (gitignorado): 15 secciones con fuente por dato, 6 contradicciones entre capacitaciones, bot y portal, y 12 huecos abiertos. Además, modo demo de formularios de sólo desarrollo (`NEXT_PUBLIC_FORMULARIOS_DEMO=1`) para recorrer el frontend de la preinscripción sin captcha y sin escribir (`41c942e`). [Tarea](../odd/tasks/modo-demo-formularios.md).

## Teclab — variables de entorno, 16/10/2026

- [x] **Completar `.env.example` con las variables de mail** (`mail-precio-teclab` T3). Pegadas por el usuario el 16/10/2026: `SMTP2GO_API_KEY` y, de paso, las tres del robot (`ROBOT_SECRET`, `ROBOT_GITHUB_TOKEN`, `ROBOT_GITHUB_REPO`), que faltaban desde T4a. [Tarea](../odd/tasks/mail-precio-teclab.md).

## Comercial — financiación de Teclab, 17/10/2026

- [x] **Corregir la financiación de Teclab publicada y automatizar su relevamiento mensual**. Relevamiento limpio del Simulador de Precios del Portal Administrativo: Naranja X tiene 6 cuotas sin interés y Plan Z; Sucrédito, sólo 3 cuotas; Visa y Mastercard de Galicia, Nación, Santander, BBVA y Macro con la tasa preferencial. Bot, buscador y modal del sitio corregidos; timer mensual instalado (próxima corrida 01/11/2026). [Tarea](../odd/tasks/relevamiento-financiacion-teclab.md).
## Comercial — 16/10/2026

- [x] **Completar la actualización diaria y publicación de aranceles 2027 de Siglo 21**. Resuelto el 16/10/2026: `precios_privados` tiene 67 precios de Siglo 21 cargados por la corrida diaria, vigentes hasta el 16/10/2026. Desde `0688241` la vigilancia avisa por Telegram si los precios de una institución pasan más de un día vencidos. [Avance](../odd/tasks/siglo21-ver-precios-newsletter.md).

## Comercial — mail de Teclab, 16/10/2026

- [x] **Corregir el modal de carreras de Teclab**. Confirmado por el usuario el 16/10/2026 tras los ajustes de «Ver precio» y financiación. El mismo día se quitó «CAU Villa Lugano» del slide de cierre de cinco carreras de Siglo 21 (ids 18, 63, 77, 240 y 241).
- [x] **Financiación por banco y tarjeta en la preinscripción** (`ver-precio-teclab` T9): descartada el 16/10/2026, porque el formulario ya no pide medio de pago desde el 03/10/2026.
- [x] **Revisar la newsletter con el usuario** (16/10/2026): queda la casilla tildada de entrada; la cadencia de 7 días y la baja de un clic ya estaban hechas.
- [x] **25. Ocultar la ubicación en los slides**. Ningún modal muestra la dirección ni el enlace a Maps; verificado el 16/10/2026 en el código y en los slides de la base.
- [x] **Arreglar los precios que se muestran en los modales de carreras de Siglo 21**. Resuelto con los cambios del 16/10/2026 (`404f08a`, `8b17323`, `8bd1c5a`, `fb856ec`, `d18632e`); confirmado por el usuario.
- [x] **Ver que llegue el mail de Teclab**. Precios de Teclab vigentes otra vez tras la corrida de las 9:00 (17 en `precios_privados`, hasta el 16/10). El usuario pidió «Ver precio» con su mail y el correo llegó bien, ya con el límite semanal publicado (`1349acc`).

## Tareas de `odd/tasks/` cerradas con evidencia — 16/10/2026

- [x] **Ver precio de Teclab**: SQL de precios y newsletter corridos (las tablas existen), «Ver precio» como slide y financiación con CFT (`ver-precio-teclab` T1, T5, T7 y T8).
- [x] **Autoinscripción de Teclab**: SQL de enlaces, `notificar` desplegada el 09/10/2026 y página de preinscripción por carrera con el formulario arriba (T6 y T7).
- [x] **SMTP2GO**: clave cargada en Vercel desde el 04/10/2026 (`mail-precio-teclab` T4, `newsletter-teclab` T6).
- [x] **Web de Teclab**: inicio de clases commiteado (`41089c4`) y orden y responsive comprobados en producción a 1280 y 375 (`inicio-teclab` T3, `teclab-responsive-formulario` T2).
- [x] **Precios 2027 de Siglo 21**: corrida real 70/70, carga de 67, buscador regenerado y referencias históricas publicadas (`estado-actualizacion-precios-2027`, `descuentos-precios-2027`, `siglo21-ver-precios-newsletter` S1, S3, S6 y S8). La superficie de revisión de `descuentos-siglo21-2027` T5 se descartó porque RDD está apagado.
- [x] **Suite comercial privada en verde**: 447/447 desde la raíz del proyecto, con las palabras clave de las carreras nuevas de Teclab en el espejo de áreas y el stub del estado 2027 en la prueba del coordinador.

## Sitio y diseño — 16/10/2026

- [x] **Medir en qué punto se abandona el test vocacional** (general y Teclab). Publicado el 16/10/2026 en `e239bc9`; smoke de producción verde. La revisión de datos y las mejoras siguen en la lista. [Tarea](../odd/tasks/medicion-abandono-vocacional.md).
- [x] **Limitar «Ver precio» a un mail por carrera y semana**. SQL aplicado y backend publicado el 16/10/2026 en `1349acc`; tipos regenerados desde el esquema. [Tarea](../odd/tasks/limitar-mails-precio.md). Prueba real del 16/10/2026: el segundo pedido en la misma carrera mostró el precio sin mandar otro mail. También se verificó concurrencia real en dos sesiones y se confirmó la limpieza de la reserva ficticia. [Evidencia](limite-mails-precio.md#pruebas).

- [x] **Corregir la web de Teclab** (15/10/2026). Test vocacional debajo de las carreras, articulación después de los formularios y ajustes responsive. Publicado en `3bb9355` y `0d28969`; [comprobaciones y limitaciones](../odd/tasks/teclab-responsive-formulario.md).
- [x] **Arreglar la estética de los mails de Siglo 21 y de Teclab** (`46cc8fc`). Ver el mail de Teclab en la bandeja quedó como pendiente aparte.

- [x] **Corregir el autoscroll al formulario de preinscripción**. Resuelto el 16/10/2026 (`b6dee87`): el enlace del mail de «ver precio» lleva a la página dedicada `/carreras/<slug>/inscripcion` en lugar de la ficha con `?desde=mail`. Lo cubre `tests/mail-precio.test.mjs`.

- [x] **Mejorar la estética del modal de carreras de Siglo 21**. Resuelto el 16/10/2026 en el slide de precio, aprobado por el usuario: fondo rayado sobre verde muy oscuro, superficies sólidas sin transparencias, total con borde y monto en cian, vigencia arriba en un contenedor, «Quiero inscribirme» en verde de WhatsApp y la aclaración de pago debajo (`404f08a`, `8b17323`, `8bd1c5a`, `fb856ec`, `d18632e`). El último commit llevó al slide de Teclab la misma vigencia, aclaración y superficies sólidas.

## Herramientas — 11/10/2026

- [x] **29. Revisar claude.dev y sus consejos para usar mejor Claude**. Revisado el 11/10/2026 (effort, Opus 5.5 y automatizaciones con agentes). Sin cambios en el repo: la vigilancia y `leads` ya informan las lecturas fallidas, y `digest-clicks` usa el día calendario. Quedan como hábitos al pedir: listar los estilos a evitar en diseño, implementar con effort bajo y verificar con effort alto.

## Teclab — 11/10/2026

- [x] **Crear un test vocacional para Teclab**. Publicado en `/teclab/test-vocacional` (`ceba54b`; el curso de IA quedó afuera en `b9bf017`). Responde 200 en producción el 11/10/2026.
- [x] **Crear una cuenta de Instagram para Teclab Lugano**. Cuenta `teclab.villalugano` creada el 10/10/2026 y enlazada en el pie de `/teclab` (`eed0322`).

## Teclab — 09/10/2026

- [x] **Verificar si se está enviando el mail de Teclab con el acceso al portal del alumno**. Confirmado por el usuario el 09/10/2026.

## Tareas del 02/10/2026 cerradas — 03 y 04/10/2026

- [x] **25. Ocultar preferentemente la ubicación en los slides de carreras**. Resuelto el 04/10/2026: se sacó el botón «Guaminí 4876» de los modales de Siglo 21 (`carousel-modal.tsx`) e Identidad (`ia-modal.tsx`); Teclab ya no lo tenía.
- [x] **31. Arreglar la alineación de las carreras en la sección del test vocacional**. Resuelto el 04/10/2026 (`24ef0cd`): el nombre de la carrera elegida va a la izquierda en un renglón y, si no entra, corre como cinta dentro de su caja.
- [x] **35. Teclab: cambiar la vista previa (OG) del enlace personalizado** (`/inscripcion/<codigo>`) que se ve al compartirlo por WhatsApp. Resuelto el 03/10/2026: título, descripción e imagen propios de Teclab (`public/imagenes/og/default-teclab-inscripcion.jpg`), iguales para todos los códigos.
- [x] **36. Activar el mail con el resumen del precio**. Resuelto el 03/10/2026: clave cargada en Vercel, redeploy hecho y mail recibido en la prueba; sale como «CAU Online». [Detalle](odd/tasks/mail-precio-teclab.md).
- [x] **37. Newsletter: mandar a cada suscripto un mail cada X días desde que se suscribe**. Resuelto el 03/10/2026 para Teclab: cron diario a las 10:00, un mail cada 7 días por suscripción, baja de un clic. Siglo 21, Identidad y las suscripciones generales quedan para más adelante. [Detalle](odd/tasks/newsletter-teclab.md).

<a id="mensajes-siglo21-2026-10-03"></a>

## Mensajes Siglo 21 — 03/10/2026

- **14, alcance Siglo 21:** agregado `retomar-panel-2` al corpus institucional. Complementa el primero con requisitos y pasos de inscripción, sin inventar fechas, cupos ni precios. Las otras casas no se modificaron; el pendiente global sigue abierto.
- **16:** corregida la bienvenida de `textos-whatsapp.md`, limitada a inscripción confirmada. Es un texto manual; no se verificó ni implementó su envío automático.
- **22:** agregado `garantia-adaptacion` a Siglo 21. General lo incorpora desde ese corpus, con la institución explícita; `comun.json`, Teclab e Identidad permanecen intactos. Se conserva la fuente de la variante anterior en `ahora-no-puedo`.

La Nube 21 y Reglamento 14.3.C coinciden: reconocimiento de matrícula y aranceles iniciales para recomenzar grado/pregrado, sin aprobación de materias ni avance del primer semestre; una vez, hasta dos años desde la matrícula inicial. Se pierden las regularidades salvo Universitario 21. No promete devolución de dinero ni aprobación automática. [Fuentes públicas comprobadas](../referencias/2026-10-03-mensajes-siglo21.md).

**Verificación local:** la prueba nueva pasó de RED (exit 1 antes de agregar los mensajes) a GREEN, 9/9. La suite comercial aprobó 321/321; ambas páginas fueron regeneradas con `--descuento-beneficio 10` y contienen los mensajes nuevos. `npm run check` aprobó lint, typecheck y 242 tests del sitio, sin skips. No se actualizó ninguna fuente de precios ni se publicó el buscador.

**Límites:** la auditoría institucional sale con código 1 por dos avisos clasificados como problemas en el corpus inalterado de Teclab (`cuando-empieza` e `inscripcion-abierta`); no hay problemas nuevos de Siglo 21. El buscador conserva sólo 2B porque la planilla local 2A no trae tabla de promociones; informa una carrera sin precio y ocho sin ficha. No se corrigieron datos fuera del alcance. Corpus, tests comerciales y HTML permanecen gitignorados: no se incluyen en el repositorio público ni en `npm run check`.

## Docker y Supabase local — 01/10/2026

- [x] **Validar las pruebas reales de Supabase local desde Linux.** Docker Engine 29.8.2 instalado y operativo en Linux Mint 22.3. Se inició exclusivamente `cau-guardrails-local`, se corrigió la lectura del BOM UTF-8 en los SQL de Windows y `npm run test:integracion` aprobó las 6 pruebas, sin skips: RLS/grants, registro, persistencia HTTP de los tres formularios y rate limit. `npm run check` con Node 24.14.1 aprobó 155 pruebas; lint conservó 27 advertencias y ningún error. El stack se detuvo al terminar. No se conectó a producción. La instalación Windows/WSL sigue sin verificar, pero ya no bloquea la integración local. [Procedimiento](pruebas-supabase-local.md).

Contiene tareas verificadas como terminadas y registros anteriores de tareas reformuladas. Las reproducciones y propuestas anteriores dentro de esos bloques son contexto histórico, no nuevas tareas ni instrucciones para ejecutarlas hoy.

## pendiente-03

- [x] **Actualizar los datos locales desde el nuevo Dashboard Comercial de Teclab.** Verificado y regenerado el 03/09/2026 desde `https://informacion.teclab.edu.ar/hubfs/ADMISION/CALIDAD%20Y%20%20TRAINING/Dashboard_Comercial_Teclab%20(Agentes).html`, sin tocar el corpus. Se actualizaron `carreras/teclab/dashboard-comercial.json`, `carreras/teclab/calendario-teclab.json` y `ventas/teclab-convenios.md`; las pruebas específicas de Teclab pasaron (13/13).

  El extractor de precios intentó actualizarse el 03/09/2026 pero falló antes de escribir y conservó el último lote válido del 02/09/2026. No se reintentó para evitar mezclar precios parciales ni se editó el corpus; queda para una corrida exitosa del script de precios.

## pendiente-12

- [x] **Verificar en producción el sitemap dinámico.** El sitemap dejó de depender de ISR: `app/sitemap.ts` usa `dynamic = 'force-dynamic'` porque Vercel conservaba la metadata route aunque `revalidatePath('/sitemap.xml')` marcara su tag. Verificado el 03/09/2026: el trigger respondió `200` en `net._http_response`, con las rutas de contenido correctas y sin `/sitemap.xml`; el sitemap público respondió `200` con `Age: 0`.

  La prueba anterior del 29/08 queda como historial del defecto; no repetirla esperando una ruta `/sitemap.xml` en la respuesta de `/api/revalidar`, porque ya no forma parte de ese listado.

  Reproducido dos veces el 29/08/2026, la segunda sin ningún deploy de por medio:

  1. `UPDATE carreras SET descripcion = ... WHERE id = 109` (Videojuegos). La ficha mostró el texto nuevo en producción en segundos. El `lastmod` del sitemap siguió en `2026-07-19` hasta que hubo un deploy, que sí lo movió; esto motivó el cambio a generación dinámica.
  2. `UPDATE carreras SET descripcion = ..., enfoque = ... WHERE id = 225` (Customer Experience), sin deploy. Idéntico: la ficha al instante, el `lastmod` clavado en `2026-07-22`.

  O sea que **la revalidación funcionaba para las páginas y no para el sitemap, en la misma llamada del mismo trigger**. El sitemap ya no se delega a esa revalidación.

  Lo que se descartó: en `.next/prerender-manifest.json` la entrada `/sitemap.xml` tiene `routeType: "route"`, `initialRevalidateSeconds: 86400` y entre sus `x-next-cache-tags` está `_N_T_/sitemap.xml`, que es justo la etiqueta que emite `revalidatePath` sin tipo. La etiqueta está bien.

  La pista que queda: las cabeceras del sitemap en producción traen `X-Vercel-Cache: HIT` con el `Age` subiendo y el mismo `Etag`, **pero no traen `X-Nextjs-Prerender: 1`, que una ficha de carrera sí trae**. Da HIT incluso pidiéndolo con query string única.

  **Por qué importa más de lo que parece**: `docs/indexacion.md` da por confirmado que el sitemap se rehace sin deploy, y la estrategia de indexación se apoya en eso (mover `updated_at` para que el `lastmod` le diga a Google que vuelva a mirar una URL). La "confirmación" del 22/08 fue que una URL nueva se indexó el mismo día, pero eso también se explica por el enlace desde `/novedades/1`: el sitemap nunca se midió directo. Corregir esa afirmación y el comentario de `app/sitemap.ts` según lo que resulte.

  `npm run smoke` seguirá comprobando las URLs del sitemap, pero no puede comprobar por sí solo el `lastmod` contra la base.

  **No hace falta esperar a un alta real.** Alcanza con tocar una carrera sin cambiarle nada y pedir el sitemap después del deploy:

  ```sql
  UPDATE public.carreras SET orden = orden WHERE id = 2;   -- Abogacía, no cambia nada
  SELECT id, status_code, content, created FROM net._http_response ORDER BY created DESC LIMIT 3;
  ```

  Esperado: `net._http_response` confirma la revalidación de las páginas, sin `/sitemap.xml` en la lista; y una petición nueva a `https://www.siglo21sur.com/sitemap.xml` muestra el `lastmod` actualizado.

  El secreto no se puede probar desde acá: `REVALIDATE_SECRET` está marcada Sensitive en Vercel, así que un POST directo a `/api/revalidar` no es opción y el disparo tiene que salir de la base.


## pendiente-06

- [x] **Plan y disponibilidad de Estadística Aplicada y Análisis Avanzado.** Resuelto el 07/09/2026, commit 53d55dd. Plan de 18 materias en cinco cuatrimestres y disponibilidad confirmada por el usuario. Evidencia: [SQL](../sql/2026-09-07_estadistica_disponible.sql) y [referencias](../referencias/2026-09-07-estadistica-aplicada.md). La revisión del 30/09/2026 confirmó la fila activa, sin proximamente, y la ficha publicada con inscripción.

## pendiente-15

- [x] **Campos de preinscripción de Teclab e Identidad.** Verificados el 30/09/2026 en ventas/corpus/teclab.json y ventas/corpus/identidad.json, respuestas inscripcion-teclab e inscripcion-identidad, y en ambos HTML generados. Teclab documenta el flujo confirmado el 24/08/2026; Identidad cita su fuente de preinscripción. No hace falta volver a pedir los campos ni regenerar páginas en esta limpieza.

## registro-anterior-pendiente-06

Registro histórico sustituido el 30/09/2026; las afirmaciones y acciones siguientes no son instrucciones vigentes.

- Registro original: **Pedirle a la universidad el plan de la Tecnicatura en Estadística Aplicada y Análisis Avanzado** (id 132). Es la única carrera visible sin temario del que agarrarse: al 29/07 no existe ni el PDF de `contenidos.21.edu.ar` ni la página en `21.edu.ar` ni una entrada en su sitemap; lo único público es un posteo del CAU Corrientes (2 años, inicio en octubre). Quedó marcada `proximamente` mientras tanto.

  **Cuando llegue el temario**, el cambio son dos cosas: cargar el slide de plan como el de Sociología y sacarle el `proximamente` —`update public.carreras set proximamente = false where id = 132;`—, que le devuelve el botón "Quiero inscribirme" y la píldora "Nueva". Ojo: si el CAU empieza a inscribir **antes** de que aparezca el plan, hay que sacar el `proximamente` igual, aunque la ficha se quede sin temario.

  Sale como aviso, no como problema, en `npm run auditar`, y desde el 03/08/2026 es **la única**: Agroinformática estaba en la misma situación —slides pero sin plan— y al apagarse dejó de contar como activa, así que la auditoría ya no la lista.

## registro-anterior-pendiente-09

Registro histórico sustituido el 30/09/2026; las afirmaciones y acciones siguientes no son instrucciones vigentes.

- Registro original: **Cinco carreras sin página pública en 21.edu.ar.** `datos/enlaces-sitio-oficial.json` tiene 61 de 66, cada uno verificado con un pedido real. Faltan Administración Pública, Agroinformática, Responsabilidad y Gestión Social, Estadística Aplicada y Negocios Agroecológicos — tres de ellas ya documentadas más abajo como sin oferta oficial verificable. **Son las mismas que dejan huecos en el KB**: 3 fichas sin resolución y 2 sin perfil profesional, que no se pueden completar porque no hay fuente pública.

  Pedido redactado en `herramientas/pedidos-a-enviar.md`.

  **El slug del sitio no se deriva del nombre del KB.** Las diferencias no siguen ninguna regla: "Desarrollos" contra "Desarrollo", "inteligencia en" contra "inteligencia de", "Venta" contra "Ventas", "Relaciones Públicas" contra "RRPP", con y sin "Universitaria", y algunos conservan las tildes en la URL (`licenciatura-en-administración`, `promoción-comunitaria-en-niñez`). Por eso hay un mapa `EXCEPCIONES` en `extraer-enlaces-sitio.mjs` que se completa a mano cuando aparece una nueva.

  Aparte: **Licenciatura en Administración** figura enlazada en el índice del sitio pero `licenciatura-en-administracion` (sin tilde) devuelve 404. El link está roto del lado de ellos; ya va incluido en el pedido.

## registro-anterior-pendiente-10

Registro histórico sustituido el 30/09/2026; las afirmaciones y acciones siguientes no son instrucciones vigentes.

- Registro original: **El corpus del bot tiene 113 respuestas sin revisar.** De 184 vivas, 71 están aprobadas (Siglo 21 18/53, Teclab 35/20, Identidad 18/40, al 09/08). Aprobar o descartar **lo decide una persona**; desde el 04/08 se hace en la conversación —se lee el mensaje que salió mal, se corrige el JSON de esa casa en `ventas/corpus/` y se regeneran las dos páginas—, no en `entrenar-bot.html`.

  ~~Las 5 de Identidad que corregían una respuesta falsa~~ Aprobadas el 08/08/2026: `validez`, `requisitos`, `equivalencias`, `inscripcion` y `doble-titulacion` ya contestan con el texto propio, y en el mismo pase se le sacaron a Identidad las 7 copias universales que le hablaban al lead como si la diplomatura fuera una carrera de grado.

  **Lo que apareció al revisar el resto (09/08/2026) fue la modalidad escrita a mano**: 13 respuestas afirmaban «100% online», que es cierto en 10 de las 11 diplomaturas y falso en **Gestión de Equipos de Alto Desempeño, que es híbrida**. Corregidas: donde la frase habla de la carrera va `{modalidad}`, y donde habla de la oferta entera, «casi todas 100% online». Se aprovechó para sacar de `extranjero` un «no te piden documentación argentina» sin fuente —la preinscripción pide DNI— y para que `clases-y-examenes` diga la evaluación en vez de ofrecer confirmarla, que ya estaba documentada y la contestaba `validez`.

  Las tres que el cambio de texto había devuelto a `sin revisar` —`duracion-identidad`, `modalidad-identidad` y `doble-titulacion-identidad`— se aprobaron el 09/08 con el texto nuevo a la vista. Queda una decisión abierta: `extranjero-identidad` sigue abriendo con «Sí, podés» y para la híbrida eso es discutible, aunque la misma oración ya dice «es híbrida» y el operador la lee antes de mandarla.

## registro-anterior-pendiente-15

Registro histórico sustituido el 30/09/2026; las afirmaciones y acciones siguientes no son instrucciones vigentes.

- Registro original: **Faltan los campos de preinscripción de Teclab y de Identidad.** El 14/08/2026 se unificaron en el corpus de Siglo 21 las dos intenciones que competían —"cómo me inscribo" contestaba una lista de cuatro datos y "quiero preinscribirme" no existía como pregunta de ejemplo, así que caía en *no entiendo* o contestaba el precio—. Quedó una sola respuesta con los **once campos** que pide el sistema de Siglo 21: nombre y apellido completos, DNI, fecha de nacimiento, localidad de nacimiento, nacionalidad, país de residencia, sexo, estado civil, mail, dirección, y barrio con código postal. Sin teléfono a propósito: el lead está escribiendo por WhatsApp.

  **Las otras dos casas tienen su propio corpus y su propia preinscripción**, y ahí la palabra sigue cayendo en cualquier lado. Hay que pedirle a cada instituto qué campos pide su formulario. Ojo con suponer que son los mismos: las dos listas que circulaban de Siglo 21 coincidían en cinco campos de trece.

  Cuando lleguen, el cambio es una intención `inscripcion` en `ventas/corpus/teclab.json` y otra en `ventas/corpus/identidad.json`, con las mismas preguntas de ejemplo que la de Siglo 21 y el listado de esa casa; después se regeneran las dos páginas (`generar-entrenador.mjs` y `generar-buscador.mjs`, siempre las dos).

## registro-anterior-pendiente-16

Registro histórico sustituido el 30/09/2026; las afirmaciones y acciones siguientes no son instrucciones vigentes.

- Registro original: **El video institucional no se puede publicar mientras muestre Academia Identidad Argentina.** La oferta de la academia todavía no está en `main`: el sitio publicado no la tiene, así que el video mandaría a buscar en siglo21sur.com algo que ahí no existe.

  El video vive **fuera de este repo**, en `~/Escritorio/remotion-cau-villa-lugano` (Remotion, 158,5 s, 1920×1080; el render terminado es `out/cau-institucional.mp4`). La academia aparece en dos de las doce partes, que `npm run partes` lista: **`P02-oferta`**, donde es uno de los tres sellos, y **`P07-identidad`** entera, que son 23,5 s del video propio de la casa más la grilla de las 8 diplomaturas.

  **Cuando las diplomaturas entren al sitio no hay nada que hacer**: el video ya las tiene y se publica como está. Si hubiera que sacarlo antes, son dos cortes: el tercer objeto de `casas` en `src/data.js` (P02 queda con Siglo 21 y Teclab) y el bloque `P07-identidad` del array `bloques` de `src/guion.jsx` (el bloque de al lado se queda con su transición, no hay que reajustar tiempos). El institucional baja a 135 s.
## pendiente-01

- [x] **Incorporar transiciones y transformaciones a UIverse.** Verificado el 30/09/2026: ya estaban guardadas seis transiciones, cinco desde el 26/09; no se agregaron duplicados. En `biblioteca/mias/` de UIverse se comprobaron `transicion-empuje-en-profundidad`, `transicion-latigazo-con-estela` y `transicion-nombre-y-cifra-que-viajan`: visibles en Mías / Más recientes, modo oscuro, escritorio 1280×800 y móvil 390×844 sin desborde horizontal. Con movimiento reducido las tres quedan estáticas. `npm test` de UIverse: 50 pruebas aprobadas, 0 fallidas. Las otras disponibles son ondas retro, relevo detrás del divisor y zoom con iris.

  Son piezas propias provenientes de escenas aprobadas, no nuevas capturas de sitios externos; conservan su contenido y procedencia. Inter usa Google Fonts, con fallback local. Capturas: `<UIverse>/transicion-*-desktop.png` y `<UIverse>/transicion-*-movil.png`. Referencias consultadas en [el registro del día](../referencias/2026-09-30-transiciones-uiverse.md).

## Remedición de CSS de la home, 30/09/2026

- [x] **Realizar la medición del pendiente 02.** HTML público: 634.975 bytes sin compresión, tres apariciones del marcador raíz y las capas (una SSR y dos RSC). La anomalía sigue abierta; no se apagó `inlineCss` ni se actualizó Next. La repetición al actualizarlo pasa a [rutinas](rutinas.md#css-de-la-home-al-actualizar-next). [Evidencia y límites](medicion-css-home-2026-09-30.md).

## Cierre pendiente-04: CTR de las ocho fichas

**30/09/2026: remedición completada, no se demuestra mejora atribuible a las descripciones.** CTR ponderado 0,70% → 0,88%, posición 7,57 → 6,76; resultado mixto y sólo 17 clics de base. Se mantienen los textos actuales sin extender el cambio a las seis restantes. [Medición y límites](medicion-ctr-fichas-2026-09-30.md), [datos](medicion-ctr-fichas-2026-09-30.json). El pendiente 05 sigue abierto.

### Registro original



- Registro: **Remedir el CTR de las 8 fichas reescritas el 10/08/2026.** Se cambió la columna `enfoque` de 8 carreras, que es de donde `descripcionSEO()` saca la primera frase de la meta descripción. Venían escritas como listado de temas ("Prevención de Riesgos, Normativas OHSAS y Ergonomía") en vez de decir qué consigue quien estudia; el informe de `npm run seo` las marcaba con CTR por debajo de lo esperable para su posición. Son los ids **86, 21, 6** (primer pase) y **76, 87, 8, 19, 65** (segundo). Verificadas en producción el mismo día: las 8 meta descriptions salieron bien.

  **Corrió por el SQL Editor, así que no hay rastro en git de este cambio** — de ahí esta entrada.

  Remedir a partir del **24/08/2026**, no antes: Google tiene que rastrear de nuevo y después hay que juntar impresiones. Comparar contra el informe del 10/08 (`herramientas/vigilancia-logs/seo-20260810.md`). Ojo con leer de más: en juego había ~55 clics/mes repartidos entre las 8, así que una diferencia chica es ruido.

  Quedan **6 carreras más con el mismo patrón** sin tocar (las que no llegaban al umbral de impresiones del informe). Si las 8 muestran mejora, van todas.

  **Marketing Digital (#223) no se toca**: su `enfoque` no es prosa sino pares clave-valor (`Modalidad:`, `Título:`, `Cocreación:`) que `parseEnfoqueTeclab()` desarma para el modal de Teclab *y* para la descripción. Reescribirlo como frase rompe las dos cosas. Vale para toda la oferta Teclab.


## Decisiones de alcance, 30/09/2026

- **Descartada por el usuario, no completada: foto frontal (pendiente 07).** Se conserva la imagen vigente; no se reemplazó el OG ni se tomó una foto nueva.
- **Descartada por el usuario, no completada: revisar Linux antiguo (pendiente 14).** Prefiere clonar el repositorio de nuevo y olvidar la instalación anterior. No se borró ni se instaló nada en Linux. Clonar el repo no elimina configuraciones personales del sistema; no se afirma haber limpiado la entrada de TestSprite.

## Cierre pendiente-13: manifest e íconos

30/09/2026: manifest App Router y PNG 192/512/180 preparados y verificados localmente. Enlaces automáticos de Next y metadata Apple sin duplicados; no se añadió service worker ni se prometió funcionamiento offline. [Evidencia y límites](manifest-iconos-2026-09-30.md), [referencias](../referencias/2026-09-30-manifest-iconos.md). Pendiente de publicación; no hubo commit ni deploy.

## pendiente-05

- [x] **Evaluar títulos y enlaces internos del 16/08/2026.** Completado el 30/09/2026: cohorte reconstruida de 25 títulos, CTR 1,20% → 1,37%, clics 32 → 87, posición 8,98 → 8,14. No demuestra causalidad. A posición comparable, CTR 1,00% → 1,07%. Experiencia del Cliente indexada; Videojuegos aún no reconocida. Se conserva implementación y seguimiento habitual; sin cambios de código ni producción. [Informe y evidencia](medicion-titulos-enlaces-2026-09-30.md).

### Registro anterior pendiente-05



- **Evaluar los dos cambios de SEO del 16/08/2026.** Son dos apuestas distintas, con plazos distintos. Las dos se miden contra el informe de ese día, `herramientas/vigilancia-logs/seo-20260816.md` (264 clics, 14.248 impresiones, CTR 1,9%, posición 8,4 en la ventana 17/07 → 13/08), y contra el 108/111 de `docs/indexacion.md`. Se remide con `npm run seo` y lo interpreta el agente `estratega-seo`.

  **Los títulos (`b90ab59`).** Cuando el nombre no entra con el sufijo largo, ahora se suelta "Villa Lugano" antes que "a Distancia". Cambian 25 de las 63 fichas de Siglo 21. La hipótesis salió de Search Console a 28 días: las consultas con "siglo 21" clickean al 0-1% aunque estemos quintos, y las que dicen la carrera sola o con "a distancia" al 10-33%. **Remedir a partir del 07/09/2026**, no antes: Google tiene que rastrear las 25 fichas y después hay que juntar impresiones. Se mira el CTR de esas fichas a posición comparable, no los clics sueltos. Si el CTR no se mueve, se deja; si baja con la posición igual, se revierte, que es un solo bloque de `app/carreras/[slug]/page.tsx`.

  **Los enlaces internos (`aa4a68b`).** Las seis carreras del mismo nivel ahora rotan con el `id` en vez de ser siempre las seis primeras; el reparto de enlaces entrantes pasa de 0-34 a 3-11. **Esto se mira antes, el 30/08/2026, y no por CTR sino por rastreo**: las dos fichas que Google nunca rastreó (Videojuegos y Customer Experience) tenían dos enlaces entrantes cada una y ahora tienen más, así que la prueba es si entran al índice. **No se revierte aunque no se vea nada**: el reparto viejo dejaba 47 de las 88 fichas con tres enlaces o menos, y eso es un defecto por sí mismo.

  **Medido el 29/08, un día antes: dio negativo y ya no hace falta esperar al 30.** Las dos fichas pasaron a **10 enlaces entrantes cada una** (contados sobre las 111 URLs de producción, sólo anclas reales), por encima de Quality Assurance que tiene 9 y está indexada, y **siguen sin rastrear**. El enlazado interno queda descartado como causa. Se deja igual, por la razón de arriba.

  Se superpone con la [remedición de las ocho descripciones, completada el 30/09](medicion-ctr-fichas-2026-09-30.md). Son cambios sobre las mismas páginas: si el 07/09 el CTR de carreras mejoró en bloque, no se puede repartir el mérito entre título y descripción, y tampoco hace falta.


## extranjero-identidad-2026-09-30

- [x] Revisar la respuesta para estudiantes en el extranjero. Confirmación del usuario: no se exige documentación argentina para Academia Identidad Argentina. Se conserva la modalidad por programa y las grabaciones, sin garantizar asistencia libre ni reconocimiento oficial extranjero. Western Union y PayPal se ofrecen sólo si el programa los enumera en DEPC y el resumen está vigente; Ciberseguridad usa la consulta de opciones. Ambas páginas locales regeneradas. [Evidencia](respuesta-identidad-extranjero-2026-09-30.md). Sin publicación.

## responsabilidad-social-2026-09-30

Cerrado: encontrada la página oficial de la Tecnicatura en Responsabilidad y Gestión Social. GET HTTP 200 y canónica coincidente; se agregó el enlace al mapa local y se retiró únicamente esta carrera de `sinEnlace`. El registro anterior permanece como histórico. [Evidencia](enlace-responsabilidad-social-2026-09-30.md). No se modificaron la base, el corpus ni las fichas generadas.

## inicio-ed-edh-2b-2026

- [x] **Verificar inicio de cursado ED/EDH 2B.** Revisado el 01/10/2026: el calendario oficial 2026, página 6, publica comienzo de clases el 05/10 y cierre de inscripción académica a materias el 18/10. La fecha ya está en `INICIO_CLASES` de `herramientas/ventas/contexto-carreras.mjs` y las páginas generadas del bot. No se modificó la lógica ni el mensaje al aspirante.

  Fuente: [calendario oficial ED/EDH](https://contenidos.21.edu.ar/descargas/calendarios-2026/5-calendario-academico-2026-ed-edh-arccnbcod-0030.pdf). Esto cierra sólo la duda de inicio del pendiente 11, no becas, doble carrera, requisitos, cupos ni admisión comercial.

## modalidad-presentaciones-2026-10-02

- [x] **Tarea 27 del pedido del 02/10: modalidad en las presentaciones de carreras.** Todas las variantes de `info-general` de Siglo 21 y Teclab usan `{modalidad}` y exigen ese marcador. El contexto de Siglo 21 explicita «virtual (Educación Distribuida Home)», según la oferta del CAU ya documentada. Teclab conserva el dato por carrera; Identidad ya lo usaba y no se modificó.
- Verificación: 303 tests del material comercial aprobados. Se comprobaron las presentaciones seleccionadas por el motor con los 90 contextos reales del buscador: 65 de Siglo 21, 17 de Teclab y 8 de Identidad. Todas incluyen la modalidad correspondiente y no dejan marcadores sin resolver.
- Regenerados `ventas/buscador-carreras.html` y `ventas/entrenar-bot.html`. Cambio local, sin publicación; el material comercial está ignorado por git.
- Incidencias ajenas al cambio: el auditor institucional marca dos respuestas existentes del curso de IA de Teclab por la palabra «cohorte», clasificada como vocabulario de Identidad. El generador omite 2A porque su planilla no trae una promoción concluyente; generó 2B correctamente. No se alteraron precios ni promociones.
- [Referencias locales](../referencias/2026-10-02-modalidad-presentaciones.md).

## teclab-slides-tandas-2026-10-02

- [x] **Tarea 19 del pedido del 02/10: tandas de la slide 2 de Teclab.** Cuando las competencias no entraban juntas (sobre todo en PC con ventana baja), `repartir()` elegía el reparto más parejo en píxeles y, si la primera competencia era larga, mostraba 1 tarjeta y después 2. Ahora prefiere repartos donde ninguna tanda tenga más tarjetas que la anterior (2+1) y usa lo parejo sólo para desempatar; 1+2 queda únicamente si las dos primeras no caben juntas.
- Verificación: lint y typecheck aprobados; simulación de `repartir()` con altos reales de casos límite (primera larga → 2+1; 2+1 sin lugar → 1+2; todas entran → una tanda). Revisión de confiabilidad aprobada sin bloqueos.
- Pendiente aparte: no hay test unitario de `repartir()`; requiere sacarla del componente.

## teclab-precio-2026-10-03

- [x] **Tarea 32: achicar el último slide del modal de Teclab.** El scroll aparecía con el precio a la vista en teléfonos bajos (375x667: 67 px de más) por el bloque de financiación. Va plegado («Ver financiación»). Commit `a094245`.
- [x] **Tarea 33: dejar claro qué cubre el pago.** «Ver precio» y el enlace personalizado arman la aclaración desde los conceptos: qué meses cubre, cuántos cuatrimestres tiene la carrera y que cada cuatrimestre se paga matrícula y bimestres (Reglamento Institucional de Teclab, 4.1). El robot de precios rotula los bimestres según el período. Commits `1db22d3` y `0676aeb`. [Detalle](../odd/tasks/cobertura-pago-teclab.md).
- [x] **Tarea 34: precio en la autoinscripción.** La preinscripción de Teclab devuelve el precio y el formulario lo muestra como paso propio del carrusel antes de «Inscribirme». Commit `2f3cc9c`. [Detalle](../odd/tasks/precio-en-autoinscripcion-teclab.md).
## aviso-teclab-telegram-2026-10-16

- [x] **Comprobar el enlace de inscripción y la marca de «vio el precio» en Telegram.** Prueba autorizada en producción con las consultas ficticias 155 (precio) y 156 (preinscripción), identificadas como «PRUEBA AVISO IGNORAR». Las respuestas del webhook 439 y 440 devolvieron HTTP 200 y `telegram: true`; se generó el enlace para la consulta 156. El usuario confirmó visualmente ambos elementos en el segundo aviso el 16/10/2026.
- No se enviaron correos ni se ejecutó el robot de inscripción. Los dos registros ficticios permanecen en la base; no se borraron datos.
- Pruebas locales aprobadas: `node --test tests/avisos.test.mjs tests/precio-visto.test.mjs tests/enlace-inscripcion.test.mjs`.

## extractor-teclab-portal-2026-10-23

- [x] **Adaptar el extractor de precios de Teclab al portal actual.** Resuelto el 23/10/2026: navegación del menú contraído, etiquetas duplicadas, inventario virtualizado y selección de financiación corregidos sin alterar la lógica de importes. Verificación independiente final: 15/15 fixtures y sintaxis de ambos extractores correctos; spot check del coordinador correcto. Lectura viva: inventarios 18/18/18, cotización con aritmética y vigencia comprobadas, ocho tarjetas y 121 combinaciones tarjeta/banco.
- No se ejecutó el actualizador completo, no se reemplazaron archivos de precios ni se publicó el buscador. Sin commit ni push de material comercial privado. [Detalle y evidencia](../odd/tasks/teclab-extractor-dashboard.md).
- Las condiciones de cuotas, intereses y cargos de MercadoPago con dinero en cuenta, GoCuotas, WiBond, PagoFácil y Rapipago quedan como pendiente separado; su presencia con el mismo total inicial no acredita financiación sin recargos.

## contacto-formulario-2026-10-30

- [x] **Arreglar el formulario de `/contacto`.** Síntoma reportado: al enviar, el cartel de «Consulta enviada» quedaba pegado arriba de la tarjeta y esta cambiaba de alto. Causa: el aviso usaba sólo el `absolute` de Tailwind, pero `.ct-channel-card > *` de `components/contacto/contacto.css` fuerza `position: relative` en los hijos y, al ser un archivo suelto (fuera de `@layer`), le gana a las utilidades de Tailwind v4. El aviso caía al flujo: aparecía arriba, estiraba la tarjeta 49 px y empujaba el formulario invisible hacia abajo. Se agregó la clase `ct-aviso-exito` con `position: absolute; inset: 0` en el CSS propio, que sí gana por especificidad.
- Verificado en `cloudflare/` local con Chromium 1280x900 y 375x812: antes la tarjeta pasaba de 422 a 471 px y el aviso medía 49 px arriba; después la tarjeta conserva 422 px y el aviso cubre los 422 px centrado. No se envió ningún formulario real (el envío local pide token de Turnstile y `FORMULARIOS_DEMO` está cerrado a propósito): el estado de éxito se reproduce inyectando el mismo nodo que arma el componente.
- Regresión nueva: `tests/contacto-aviso.test.mjs` (la regla existe y el componente usa la clase). `npm run check` en la raíz y `npm run build` en `cloudflare/` aprobados.

## turnstile-marcador-2026-10-30

- [x] **El «turnstile rectangular» de `/contacto`.** Lo que se veía no era el widget sino el marcador de carga. Dos causas: en compacto se estiraba al ancho de la tarjeta (278 px en un celular) y el logo de Siglo 21 se cortaba contra el borde; y sobre todo se quedaba encima 10 segundos, porque Cloudflare deja el iframe del widget dentro de un shadow root y su `load` nunca llegaba, así que solo lo retiraba el tope de respaldo, tapando un captcha ya usable y dejando el botón apagado.
- Solución: el marcador mide lo mismo que el widget (ancho completo por 71 px en flexible; 150 x 146 centrado, candado y rótulo en columna, en compacto) y se retira en cuanto aparece el input oculto `cf-turnstile-response` que Cloudflare inserta al dibujar. El tope de 10 s queda como respaldo si el script está bloqueado.
- **Gotcha que costó una vuelta:** el sitio no usa `components/turnstile-widget.tsx`. `cloudflare/astro.config.mjs` lo reemplaza por `cloudflare/src/entrega/TurnstileWidget.tsx`; el primer arreglo quedó en la copia muerta y no llegó a producción. Las dos copias quedaron iguales.
- Verificado en producción el 30/10/2026 con Chromium a 360 y 1280 px: el marcador desaparece antes del segundo 1 y el widget real ocupa 150 x 146 (compacto) y 328 x 71 (flexible). Pruebas: `cloudflare/tests/turnstile-navegador.test.mjs` 16/16 y `npm run build` de `cloudflare/`. Commits `5e0bb9e`, `dc3181d`, `be32503` y `291b3a6`.
- Queda sin resolver: con un bloqueador que impida cargar el script, el marcador queda fijo y no hay ningún aviso de por qué no se puede enviar.
