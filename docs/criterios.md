# Criterios de trabajo

Lo que se decidió una vez y no hay que volver a discutir, y lo que ya costó
descubrir. Vivía en la memoria de Claude Code, que es por herramienta y por
máquina: no la ve Codex y no cruza a Linux. Acá lo ven los dos y viaja por git.

`CLAUDE.md` y [`AGENTS.md`](../AGENTS.md) explican **cómo funciona el proyecto**;
esto es **cómo se trabaja en él**. [`PENDIENTES.md`](../PENDIENTES.md) es la lista breve de tareas abiertas; enlaza rutinas, detalles, historial y procedimientos por separado.

## Cómo escribir

### El prompt se paga en cada turno

Medido el 30/10/2026: antes de escribir la primera palabra, cada turno cargaba
~61 KB (≈15.400 tokens) de instrucciones fijas. Lo que se hizo:

- `opencode.jsonc` de la raíz niega todas las skills y habilita 27 (las que se
  usan acá). Eran 62: las descripciones costaban 20,3 KB y ahora 6,3 KB. Para
  sumar una, agregarla a las excepciones; para no repetir el error, no instalar
  skills «por si acaso».
  Con OpenCode 2.1.2 las policies van como `integration.use` + `skill:<id>`;
  desde 2.3 son `skill.use` con el id suelto.
- El bloque de Engram de `~/.config/opencode/AGENTS.md` quedó en cuatro líneas:
  el protocolo completo ya lo manda el servidor MCP y estaba duplicado.
- El `system` del agente `general` (en `opencode.jsonc` global) ya no repite la
  tabla de trabajadores: la nombra y manda a `AGENTS.md`, que se carga igual.

Lo que se midió, y con qué se quedó cada servidor:

| Servidor MCP | Costo por turno | Decisión |
| --- | --- | --- |
| Engram | 19 herramientas, 10.270 B ≈ 2.568 tokens | Acotado a **6 herramientas** (guardar, buscar, contexto, resumen, lectura, juez): 6.200 B ≈ 1.550 |
| Search Console | 21 herramientas, 11.225 B ≈ 2.806 tokens | **Desactivado**; la inspección de una URL se hace con `npm run seo -- --inspeccion=<url>` |
| codegraph | 1.377 B de instrucciones + 599 B de su única herramienta = 1.976 B ≈ 494 | **Se queda**: ese es todo su costo, y evita decenas de lecturas y `grep` |
| Cloudflare | servidor remoto con 3.792 endpoints | **Se queda**: usa Code Mode con `search()`/`execute()` y cuesta ~1.000 tokens fijos, no uno por endpoint (doc oficial) |

El costo de un servidor MCP se mide así, sin adivinar: se le manda `initialize`
y `tools/list` por stdio y se suman `instructions` y las descripciones. Con
Engram: `engram mcp --tools=<lista>` elige las herramientas una por una.

Al buscar en memoria, `limit` chico y `response_format: compact` ahorran ~26%
de la respuesta (5,7 KB contra 7,7 KB en una consulta de prueba).

### La memoria no se llena de resúmenes

Decidido el 30/10/2026, después de auditar la base de Engram: había 2306
observaciones y **1210 eran resúmenes de sesión** (1093 con el mismo título),
1022 relaciones pendientes que nadie juzgaba y 15 proyectos de directorios
temporales. La memoria dejó de servir para buscar.

- Un `mem_session_summary` **por sesión**, no por tarea. El cierre de cada tema
  es un `mem_save` de cinco líneas (Qué / Por qué / Dónde / Aprendido).
- Los handoffs largos van a `odd/tasks/` o a `docs/`; en memoria, un puntero.
- Al buscar, `limit` chico y `response_format: compact`: cada resultado arrastra
  el JSON de sus relaciones (~1,5 KB por resultado) que nadie lee.
  `mem_get_observation` sólo cuando hace falta el texto completo.
- Lo durable —cómo se trabaja, qué está decidido— vive en `docs/criterios.md`,
  no en memoria: la memoria es por máquina y por herramienta, y no cruza.

### Si es ambiguo, se pregunta

Decidido el 30/10/2026, textual del usuario: «no vuelvas a inventar cosas, si no
sabes algo, o te parece ambiguo, preguntalo». No se completan huecos con la
suposición más razonable: un dato que falta, una preferencia a medio decir o un
pedido que admite dos lecturas se pregunta antes de tocar nada. Vale para
contenido, fechas, diseño y alcance. Una pregunta corta cuesta menos que un
commit que hay que revertir.

### Todo cambio estético se muestra en el chat

Después de cualquier cambio estético, mostrar cómo quedó con capturas visibles
directamente en el chat, en escritorio y celular. No alcanza con revisarlas
internamente, describir el resultado ni dejar sólo enlaces para abrirlas. No
esperar a que el usuario las pida.

Si el navegador integrado no se conecta o no logra capturar la página, hacer
la verificación con Playwright en modo sin interfaz sobre el build local
(`npm --prefix cloudflare run preview`). Comprobar que cargaron las imágenes
y mostrar las capturas de escritorio y celular en el chat. Si el usuario pidió
abrir la vista interactiva, avisar si sigue pendiente: una captura no la reemplaza.

### Los HTML generados son vistas, no fuentes

Decidido el 17/11/2026, después de leer el artículo de Thariq Shihipar sobre
HTML como reemplazo de markdown (https://claude.dev/blog/using-claude-code-the-unreasonable-effectiveness-of-html).
Los artefactos HTML del agente sirven para informes con datos, comparaciones
lado a lado, diagramas y editores descartables: lo que un `.md` aplana. No
reemplazan a los documentos canónicos (`AGENTS.md`, este archivo,
`PENDIENTES.md`, los `LEER.md`): ésos se grepean, se difieren en git y se citan
por ruta, y el diff de HTML es ruidoso.

Lo que se conserve va en español, en un único archivo autocontenido (sin build
ni dependencias externas), como vista regenerable del texto del que sale. Nada
de precios ni corpus del bot: el repo es público. Todo editor descartable
termina con un botón de exportar a texto para volver a pegarlo en el agente. Se
muestra en el chat con capturas, como cualquier cambio visual. No hace falta un
skill ni una plantilla nueva: se pide en el prompt.

### Las respuestas van cortas

Nada de tablas de estado, resúmenes de lo que quedó hecho ni párrafos
descriptivos. Una o dos líneas: si funcionó o, si no, qué falta. Los detalles van
al archivo —`LEER.md`, un comentario en el código— y no al chat.

Trabaja mientras atiende leads: un mensaje largo lo obliga a buscar adentro el
único dato que importa. Lo que **sí** hay que reportar siempre es lo que falló y
lo que se rompió; eso no es verbosidad.

### Revisar antes de preguntar

Si el dato está en Cloudflare, en el sitio publicado, en git o en la base, se mira.
Las credenciales están puestas justo para eso. El menú de opciones le pide
exactamente lo que no tiene: trabaja solo y muchas veces no se acuerda del
detalle.

Y si no queda rastro, decirlo así: «no está configurado; si fue una acción de una
sola vez, no deja huella» es una respuesta útil. «¿Qué era?» a secas, no.

### Lectura de métricas de Teclab ya autorizada

Desde el 27/12/2026 y hasta que el usuario lo revoque, al pedir un análisis de
Teclab ya está autorizada la lectura de sus métricas agregadas en la D1
`cau-produccion` con la sesión existente de Wrangler de la máquina de trabajo.
No volver a pedir confirmación para esos `SELECT` con `npm run db:d1` (por
ejemplo, `teclab_embudo`).
No incluye datos personales, registros individuales, escrituras, otras bases
ni otras credenciales. No habilita tareas automáticas ni cambia permisos técnicos.

### Se publica sin pedir permiso, salvo que toque dinero o la base

Desde el 30/10/2026: al resolver un pendiente, commitear y pushear a `main` sin
esperar aprobación, y avisar después. La excepción son los cambios que tocan
dinero (precios, aranceles, importes, financiación, medios de pago) y la base D1
(esquema, migraciones, escrituras): en esos dos casos se pide antes.

Al terminar, confirmar el deploy: esperar a que pase `Verificaciones`, comprobar
la ruta afectada en producción y avisar con el SHA y la URL verificada. No esperar
a que el usuario pregunte si ya está publicado.

### No avisar sobre la máquina Windows

Desde el 19/10/2026 trabaja sólo desde Linux. No cerrar respuestas con avisos de
pasar cambios a Windows, de `entorno.mjs` ni de paridad entre máquinas.

### Nada de puntuación decorativa en lo que se copia y pega

En mails a leads y mensajes de WhatsApp: nada de viñeta al medio (`·`), guión
largo, comillas tipográficas ni flechas. Van coma, punto, guión común y saltos de
línea. Su consola reemplaza esos caracteres por `?` al copiar, y el mensaje llega
roto al destinatario.

Las tildes y la `ñ` sí van. Y esto **no** aplica a los archivos del repo, donde el
guión largo es el estilo de la casa.

### Lo que se copia y pega va en un bloque de código

Todo texto que el usuario vaya a copiar (mensaje de WhatsApp, mail, respuesta a
un lead) se entrega dentro de un bloque de código, listo para pegar, con el
formato de destino ya puesto: en WhatsApp, negrita con `*asteriscos simples*`,
cursiva con `_guiones bajos_`. Nunca como cita de Markdown ni con `**doble
asterisco**`, que WhatsApp no interpreta.

### Los mensajes se presentan por la institución

En saludos, presentaciones y respuestas comerciales generales se nombra a
Universidad Siglo 21, Teclab o Academia Identidad Argentina, según corresponda.
No se agrega "CAU Villa Lugano" como firma o coletilla rutinaria. El CAU se
menciona sólo cuando hace falta ubicar la sede o explicar una atención, gestión
o examen presencial concreto.

El motivo: llegan leads de todo el país, y un mensaje firmado por una sede de
Villa Lugano le hace creer a quien vive en otra provincia que la carrera no es para su zona.
Eso vale también para los mensajes masivos y las campañas a leads.

### Las notas de trabajo no van en la pieza

En lo que ve alguien más —video, folleto, placa, landing— no entra nada que sea
una nota de trabajo. Las dos formas en que ya se coló:

- **La instrucción del pedido convertida en copy.** El pedido fue «destacá las
  fuertes de cada área» y en pantalla quedó rotulado *«Una fuerte de cada área»*.
  El que mira no tiene por qué leer el criterio de armado.
- **Marcadores de dato faltante.** Una escena mostrando *«PENDIENTE: profesiones,
  horarios y precio»*.

Si falta un dato, el elemento se muestra **sólo con lo que sí es cierto** y la
bajada se omite: ni frase de relleno ni placeholder. El pendiente se lleva en el
mensaje al usuario. Un marcador interno ahí no se lee como «falta un dato», se lee
como que la pieza está sin terminar.

### El hero va con imágenes, no con un bloque de texto

Kicker + titular + bajada + dos botones es «mucho texto» aunque cada línea sea
corta, y el hero tampoco tiene que ocupar la pantalla entera. Va la marca, **un
solo** titular corto y el CTA; la bajada se reemplaza por prueba visual —fotos
reales, tira de logos, un patrón en CSS—. Alto: alrededor de la mitad del
viewport. El material casi siempre ya existe en `public/imagenes/`: mirar antes de
inventar.

### El banner «Estudiar es un acto de rebeldía» no se usa más

`public/imagenes/gente/Header_1920x450-1.webp` (el banner de Siglo 21 con la
chica de pelo verde, el chico de rulos, texto y logo) quedó prohibido el
17/10/2026: era la foto de reserva de las fichas sin imagen propia y en el hero
se veía recortado, con el texto cortado. No va como portada, ni como reserva,
ni en ninguna pieza. Una carrera sin foto propia lleva una foto nueva en
`public/imagenes/imagenes_carreras/<slug>.webp` (1200 px de ancho, sin texto
encima), sacada de un banco libre como Unsplash o generada con IA (Gemini);
las dos opciones valen. La gente de la foto tiene que parecerse al público
del CAU, que es de Buenos Aires: rasgos locales, sin personas afro como
protagonistas ni de fondo (17/10/2026: se descartaron por eso las primeras fotos de
Antropología, Hotelera e Infraestructura). Un test de `tests/imagenes-prohibidas.test.mjs` falla
si vuelve a aparecer en el código o en un payload nuevo.

### Las zonas vacías se llenan con gráfica, no con más texto

Cuando una escena queda bien de contenido pero «se siente vacía», el pedido no es
agrandar la tipografía ni sumar copy: van elementos anclados a los bordes —rieles,
marca, numeral índice, reglas— del mismo lenguaje óptico que ya usa la pieza, y
montados **una vez para todo el bloque**, no dentro de cada ficha (si entran en
cada corte, parpadean). Que aporten algo que la escena no dice, no adorno suelto.

### El fondo de una pieza no ilustra el tema

El fondo no se disfraza de la carrera: nada de luces desenfocadas, reflectores
de escenario, guirnaldas ni ningún dibujo literal del rubro detrás del
contenido. Se probaron las tres en la placa de Organización de Eventos de
Teclab (02/10/2026) y quedaron «demasiado raras»: descartadas para siempre.
Para que dos placas de la misma casa no se vean iguales, lo que cambia es la
foto, la disposición o la luz abstracta de la paleta, no un decorado temático.

### Unbounded no se usa y los botones no se desplazan

La tipografía `Unbounded` está descartada para todo el sitio, incluidos marca,
títulos y llamados a la acción. Va `Inter`; `DM Sans` queda como alternativa
puntual. Los botones pueden cambiar color, brillo, borde o sombra en hover, pero
no hacen `translate`, no escalan y no se mueven.

### Cada trabajo deja sus enlaces

Al terminar, un archivo con **los links que se usaron** (`referencias/AAAA-MM-DD-<tema>.md`).
No es un resumen de lo hecho: es la lista de links, una línea por cada uno con qué
se tomó de ahí. Lo descartado también va, con el motivo. Los abre para guardarse
lo que le sirve en su UIverse local (`~/Documentos/uiverse`), así que las piezas de
UIverse van con su URL de `uiverse.io`, no con la ruta local.

## Decisiones tomadas: no volver a proponerlas

### Las fichas y los modales de Teclab no se tocan más

Decidido el 28/11/2026. Cerrados los pendientes 4 y 4b: no se hacen más cambios
en los `/slugs` de carreras de Teclab ni en su modal salvo que el usuario los
pida. Ya está hecho el relevamiento de escritorio y celular, las fichas enlazan
al test vocacional (`b9f7e29`), la portada del modal dejó de desbordar al
redimensionar (`5edaace`) y se corrigió la accesibilidad del carrusel y de los
formularios (`d6f32ad`). Lo que quedó anotado del relevamiento —el plan largo en
celular, los dos formularios seguidos y el perfil después de pedir los datos— no
se vuelve a proponer.

Excepción pedida por el usuario el 05/12/2026: las tecnicaturas con inscripción
abierta llevan «Ver precio» (el mismo panel del modal) en el encabezado y al
final. El 06/12/2026 las carreras relacionadas volvieron, debajo del precio.
Fuera de eso, la regla sigue.

### El FAQ sale del navbar y no vuelve

Decidido el 10/12/2026. «FAQ» ya no está en la barra (`components/navbar.tsx`):
es página de soporte, sigue en el pie de todas las páginas y las preguntas
aparecen dentro de cada ficha. «Clases de Apoyo» sigue en la barra porque es la
única entrada a esa sección arriba del pliegue. No reproponer sumar páginas de
soporte a la barra.

### El celular es obligatorio en el contacto de Siglo 21

Decidido el 10/12/2026 a pedido de la asesora de Siglo 21: prefiere que le dejen
un número siempre. En los formularios de contacto de Siglo 21 —la home y
`/contacto`— el celular bloquea el envío y el mail queda opcional. Teclab no
cambia: su contacto y el lateral de la ficha siguen aceptando mail o teléfono.
La casa lo declara en `obligatoriosContacto`
(`components/formularios/casas.ts`) y el endpoint lo valida en
`filaConsulta`. No volver a proponer sacarlo para «bajar la fricción».

### El precio de Siglo 21 no se muestra en los modales

Decidido el 24/11/2026. Los modales de la home ya no ofrecen ver el precio en
Siglo 21: se sacaron el botón «Ver precios» y su panel (`career-modal.tsx`) y el
slide del precio con su botón en el cierre (`carousel-modal.tsx`). El precio
sigue donde estaba: la preinscripción lo devuelve y con eso sale el mail de
precio, y Teclab conserva su «Ver precio». Tampoco se manda a la página de
inscripción: «Inscribite ya» baja al formulario de la misma página y le deja la
carrera elegida. No reproponerlo en los modales.

### No se muestran precios en el formulario de preinscripción

Decidido el 30/10/2026. El precio se muestra en las fichas, en el buscador y en
los mensajes de WhatsApp, pero no dentro de los pasos del formulario de
preinscripción. La tarea que pedía llevarlo ahí queda cerrada en Siglo 21 y
Teclab como están publicadas y no se extiende a Identidad Argentina. No
reproponerla.

### La autoinscripción de Siglo 21 no se hace

Decidido el 30/10/2026. Sólo agrega fricción: el formulario registra la solicitud
y la atención sigue a mano, a cargo del usuario. No es una baja de
implementación como la de la autoinscripción de Teclab del 27/10/2026, que sí
existió y se retiró; acá simplemente no se construye.

### El OWASP Core Ruleset de Vercel no se paga

Decidido el 08/08/2026. Vercel lo cobra por request inspeccionado y el valor
marginal acá es bajo: no se arma SQL a mano en ningún lado, el HTML de novedades
pasa por `lib/sanitize-content.ts`, hay CSP completa en
`cloudflare/src/entrega/cabeceras.ts` y no hay stack PHP/Java contra el que
apunten las firmas de LFI/RFI. El escaneo genérico ya lo corta el firewall de
plataforma, que es gratis. No reproponerlo salvo que cambie el modelo de datos.

Desde el 27/10/2026 el sitio no corre en Vercel: lo de arriba queda como registro
de la decisión que se tomó entonces.

Ojo con el diagnóstico: la API devuelve los grupos `crs` con `active: true`, pero
**eso no significa que estén evaluando** — el ruleset está apagado a nivel
proyecto, y modificarlo responde `401 OWASP Core Ruleset must be enabled`.

### El SPF se queda en `~all`

Decidido el 18/10/2026. Con DMARC en `p=reject`, los servidores que lo aplican ya
rechazan el mail falsificado; `-all` sólo suma en los pocos que miran el SPF e
ignoran el DMARC. A cambio, algunos rechazan apenas el SPF da *hardfail*, antes de
mirar el DKIM: si mañana se agrega un servicio que envíe con el dominio raíz en el
sobre y nadie actualiza el SPF, esos mails se pierden sin aviso. Hoy ningún envío
legítimo usa el raíz (SMTP2GO usa el subdominio `em776964`). No reproponerlo salvo
que se deje de usar DMARC en `reject`.

### Producción en Cloudflare

El sitio pasó a Cloudflare el 27/10/2026: Astro y React sobre Workers, con D1.
El ahorro de la migración no está medido.

**Regla del canary:** antes de evaluar el smoke a 0% o 5%, confirmar que la
portada pedida con el override y una URL nueva por intento referencia la
versión candidata y que su asset se sirve desde R2. Un `200` identificable de la versión anterior sólo
permite esperar con un límite, nunca aprobar ni diagnosticar que faltan
archivos. Si el override no se confirma o el asset falla, no se promueve.

**Publicación, decidida el 29/10/2026:** el usuario trabaja solo y quiere que un
push a `main` publique sin un paso manual. `Verificaciones` publica ese mismo
commit si pasan sus dos controles, comprueba que siga siendo la punta de `main`
y comparte la concurrencia del publicador manual, que queda para ensayo o deploy
explícito. No volver a proponer el deploy sólo a mano.

**Actualizado el 24/11/2026, a pedido del usuario:** se sacó la ventana del
23/11. El environment `produccion` de GitHub ya no pide revisor ni espera 30
minutos, así que un push a `main` publica solo cuando pasan los controles.

**Controles para ajustes visuales, acordado el 29/10/2026:** verificar en
escritorio y celular y compilar el Worker, además del `check` de la raíz antes
del commit. No correr por rutina el `check` completo de `cloudflare/`, que
incluye pruebas extensas ajenas al cambio. Si se modifica lógica de datos o API,
se prueban las áreas afectadas; el control integral queda para cambios amplios.
GitHub verifica el código de la raíz y el contrato del publicador, no el `check`
completo de Cloudflare.

**Cómo interpretar las pruebas:** comprobar el código de salida del comando
completo y el resumen final de la suite. Si falla, identificar el paso y el
caso que fallaron. En `tests/deploy.test.mjs` hay pruebas que provocan errores
como `Missing: is-number@7.0.0 from lock file` en un proyecto temporal para
comprobar que no se publique. Si ese caso pasó, no modificar el lock del sitio
por ese mensaje. Una corrida interrumpida no cuenta como aprobada.

**Publicar sólo el trabajo de la tarea:** revisar `git status`, `git diff`,
`git diff --cached` y los commits locales pendientes de push. Seleccionar
archivos propios por ruta y, si hay ediciones compartidas, sólo los fragmentos
propios. No descartar ni sacar del índice cambios de otra sesión.

Si hay trabajo paralelo, verificar una copia aislada de `HEAD` con la selección
aplicada, sin esperar a que el resto del árbol esté limpio. El publicador guiado
ya verifica esa copia. Si se usa un índice temporal, limitar `GIT_INDEX_FILE`
a los comandos Git que lo necesitan: si llega a `npm run check`, interfiere con
los repositorios temporales de las pruebas. Antes del push, confirmar que el
árbol del commit coincide con el verificado y que no viajan commits ajenos.

### Las piezas gráficas de Siglo 21 van con el material oficial

Decidido el 30/10/2026: Siglo 21 pidió que se use sólo su material oficial. No
se invierte más tiempo en armar folletos ni afiches de esa casa, y las tareas de
pieza que siguen abiertas pasan a ser secundarias. La única excepción es lo que
se manda por WhatsApp, que se sigue armando.

No se rehacen las piezas que ya están en `contenidos/siglo21/` sin un pedido
concreto, ni se proponen nuevas por iniciativa propia.

### Nada de glassmorfismo ni bordes de acento como decoración

Decidido el 30/10/2026, textual del usuario: «ese borde es una señal de
vibecoding, y odio el glassmorfismo». Las piezas nuevas no llevan vidrio
esmerilado (fondos translúcidos, degradés de relleno, desenfoque) ni barra
vertical de acento al costado de un bloque.

Un contenedor sí va cuando el bloque lo necesita: superficie **plana** de la
paleta (`#162f2e` sobre `#013729`), esquinas redondeadas y aire. Lo que no va es
el efecto: ni transparencia, ni degradé, ni borde de color, ni sombra.

Esto **no** reabre las tarjetas que ya existen en todo el sitio
(`.ca-card`, `.news-card`, el panel de beneficios): se tocan sólo si se pide. La
regla es para lo nuevo y para lo que se rediseñe.

Excepción del 28/12/2026: la inscripción rápida del encabezado de Teclab lleva
degradado azul intenso y borde blanco completo de 1 px. El título va centrado,
sin barra vertical. El formulario sólo se muestra en escritorio y tiene el mismo
ancho que la franja de Teclab que va encima.

### Las cifras no van incrustadas en la bajada

Decidido el 30/10/2026, textual del usuario: «la B es horrible, no lo vuelvas a
sugerir». La cifra grande metida dentro de una frase («Más de **32** años en la
zona», con el 32 a 38 pt entre dos textos de 16) rompe la línea de base y no se
vuelve a proponer.

Si un número tiene que tener peso, va solo, en su propia línea o columna, o en
una frase con el mismo cuerpo que el resto.

### Nada de círculos decorativos

Decidido el 30/10/2026, textual del usuario: «no me gusta ese circulo en casi
ningún caso». Se refiere al anillo o círculo de relleno puesto detrás de un
número, de un título o para tapar un hueco de la composición —no al sello del
CAU ni a los íconos redondos de una lista, que son marca o función—.

Nació de la hoja institucional del 30/10/2026: ahí el anillo no venía de ninguna
referencia, se agregó para llenar el aire a la derecha de la franja verde y se
notó. Si una zona queda vacía, se resuelve con tipografía, con aire o con un
dato; no con una figura.

### Identidad Argentina vive en otro sitio

Decidido el 23/08/2026 y ejecutado el 03/12/2026: su oferta no tiene página en
`siglo21sur.com`. **No hacer un `/identidad`** — ya se descartó. Las ocho
diplomaturas se sirven en `topykly.com`; desde el CAU responden 301 hacia la
ficha de la Academia, y su nivel quedó fuera de la taxonomía del catálogo, del
sitemap y del formulario.

El código del segundo sitio salió de este repo el 03/12/2026: queda en la rama
`archivo/identidad-2026-12-03` de GitHub, que es de donde se puede volver a
levantar. El Worker `cau-identidad-20261126` sigue publicado con su última
versión y sus formularios comparten la base y la cola con el CAU, así que la
casa `identidad` sigue en `cloudflare/src/operativa` para enrutar esos avisos
por Telegram, aunque ya no se pueda publicar desde acá.

**Tampoco hace falta un `/siglo21`:** la home ya *es* esa página —su `<title>` y su
canónica lo son— y duplicarla partiría el tráfico de la página más fuerte del
sitio en plena campaña de indexación. La única landing por casa que se justifica
es `/teclab`, porque es otra marca con otra oferta.

### La rama `programas-posgrado` está frenada a propósito

El soporte para publicar las 171 fichas de posgrado está entero y verificado en la
rama local `programas-posgrado` (commit `c4ea1b0`), sin mergear y sin pushear. El
freno es de negocio, no técnico: son 171 páginas nuevas de golpe sobre un sitio de
119 URLs, con una campaña de indexación en curso. **No proponer retomarlo por
iniciativa propia.**

Si el usuario lo retoma, hay que revisar la implementación y preparar el alta
para el sitio actual y D1; la rama antigua no se puede aplicar directamente.

### Dos carreras están apagadas a propósito

No proponer reactivarlas ni completarles el plan de estudios:

| Carrera | Desde | Por qué |
|---|---|---|
| Lic. en Agroinformática | 03/08/2026 | el CAU no la dicta |
| Tec. Sup. en Venta Directa | 07/08/2026 | Teclab dejó de dictarla |
| Curso de IA (Actualización Profesional en Inteligencia Artificial) | 21/10/2026 | el CAU no lo ofrece |

Las tres con `activa = false` en la D1 de producción y un 301 a la home en
`cloudflare/src/entrega/redirects-carreras.ts`.
Traían algo de tráfico, pero es tráfico que no se puede vender: que redirijan a la
home está bien y **no es un problema a reportar** en el informe de Search Console.

Venta Directa además **el corpus del bot la reponía sola**, porque el simulador de
precios de Teclab la sigue cotizando: para eso está la lista `TECLAB_FUERA_DE_OFERTA`
en `herramientas/ventas/extraer-externos.mjs`. Si mañana se da de baja otra, el
lugar es esa lista — sacarla del JSON generado no alcanza.

El curso de IA está en esa misma lista desde el 21/10/2026, y no es un detalle: el
simulador lo sigue cotizando, `publicar-precios.mjs` no lo encontraba entre las
carreras activas de Teclab, salía con código 1 y la corrida diaria daba por fallida
**toda** la carga de Teclab e Identidad (no rearmaba ni publicaba el buscador).

### La landing de HubSpot de la sede se carga a mano

Decidido el 27/10/2026, al dar de baja la autoinscripción de Teclab. El efecto
`lead-sede` queda en el código pero **sin emisor**: ningún alta lo encola. La
persona encargada carga el lead en la landing de la sede con los datos que ya
llegan por Telegram, así que **no hay que volver a proponer encolarlo en
`registrarConsulta`**.

### `/llms.txt` lo genera el Worker desde D1, como el sitemap

Decidido el 10/11/2026. Es el mapa del sitio para los agentes de IA (la
convención de [llmstxt.org](https://llmstxt.org/)): un H1, un bloque `>` de
resumen y secciones `##` con listas de enlaces markdown.

**No es un archivo estático en `public/`**: se arma en cada pedido con la
misma oferta y los mismos filtros que el sitemap, así que un alta o una baja
se ven sin deploy. Vive en `cloudflare/src/pages/llms.txt.ts`, con los datos
en `cloudflare/src/datos/llms-txt.ts` y el markdown en
`cloudflare/src/entrega/llms-txt.ts`.

Tres cosas que no se negocian:

- **No hay precios.** Los aranceles viven en `precios_privados` y sólo se ven
  con «Ver precio» o por WhatsApp; el archivo dice cómo consultarlos.
- **No hay niveles fuera de la oferta.** El filtro es el de la taxonomía
  compartida (`esCarreraVisible`), o sea el mismo que el sitemap: los posgrados
  y los cursos históricos de Siglo 21 no salen.
- **No se inventa copy.** Cada nota sale de la base (`descripcion`, `duracion`,
  `titulo`, `modalidad`) o de la descripción que ya declara la página.

Detalle en [`llms-txt.md`](llms-txt.md).

Las páginas HTML mandan la cabecera `Link: </llms.txt>; rel="describedby"`, que
es la forma de la convención llmstxt.org. Va en la respuesta y no en el
`<head>`: no toca el marcado que las referencias de paridad comparan, y la
pide `aplicarCabeceras`, que ya decide las cabeceras de cada ruta.

Las páginas con contenido en la base tienen además su versión markdown en la
misma URL con `.md` al final (`/carreras/<slug>.md`, `/clases-apoyo/<slug>.md`,
`/novedades/articulo/<slug>.md`, `/novedades/<n>.md`, `/index.md`, `/faq.md`,
`/contacto.md`, `/calendario-academico.md`, `/sobre-nosotros.md` y las de
catálogo), y su cabecera declara la relación `alternate`. El texto sale de la base, de los
módulos de datos de cada página o del mismo JSX que la página pinta: no se
escribe una línea que no esté en el sitio.

## El entorno: lo que ya costó descubrir

### El sitio ya no corre en Vercel

Hasta el 27/10/2026 vivía en un proyecto del team **IUY's projects** (Pro), que se
dio de baja cuando producción pasó al Worker de Cloudflare. Ya no hay crons, WAF,
variables de entorno ni analytics de Vercel que mantener: los crons y las
variables están en `cloudflare/produccion/wrangler.json` y el resto, en el
dashboard de Cloudflare.

### Un `deny` de WAF bloquea el sitio entero

Probado en producción: una regla de rate limit con condición sobre
`/api/formularios` y mitigación `deny` deja a esa IP afuera de **todo** el sitio,
no sólo de la ruta que la disparó. Y el público del CAU entra mucho desde móvil,
donde el CGNAT de las operadoras hace que muchos compartan una IP pública: con
`deny`, un solo bot dejaba afuera a todos.

Para reglas sobre formularios va `challenge` con duración corta (1 m).

### Nunca disparar un evento de analytics contra producción

La analítica del Worker es local y no sale a la red, pero un evento de prueba
igual ensucia lo que después se mide. Los eventos de prueba se emiten en local,
nunca contra producción.

El `track()` se prueba en local (el paquete loguea en consola en vez de mandar) o
contra un preview. Detalle que confunde: el script arranca descartando a
`navigator.webdriver` y a los user agents con `Headless`, así que **desde
Playwright no manda nada y la medición parece rota aunque esté bien**.

### El mail del dominio sale por SMTP2GO

`inscripciones@siglo21sur.com` se contesta desde el Gmail de siempre con el «enviar
como» apuntando al relay SMTP2GO. Cloudflare Email Routing maneja **sólo la
entrada**: los MX no cambiaron.

Con DMARC en `p=reject` y sin DKIM propio, el «enviar como» de Gmail a secas
rebota, y agregar `include:_spf.google.com` al SPF no arregla nada — el SPF se
evalúa sobre el dominio del sobre, no sobre el del `From:`. La alineación la da el
return-path de SMTP2GO. Los tres CNAME en Cloudflare **van con la nube gris**:
proxeados, el return-path devuelve IPs de Cloudflare y el DMARC deja de alinear.
El detalle completo está en [las notas operativas](notas-operativas.md). El correo
del sitio (mail de precio y newsletter) no usa SMTP2GO: sale por el binding
`send_email` de Cloudflare ([detalle](correo-cloudflare.md)).

### Abrir una URL en Windows va por `explorer`

Va `spawn('explorer', [url], { detached: true, stdio: 'ignore' }).unref()`, y no
`start` a través de `cmd /c`: Node escapa los argumentos al armar la línea de
comandos de Windows y el par de comillas que `start` pide como título de ventana
le llega escapado, con lo que `start` parsea mal y **pierde la URL**. El navegador
abre en Google y parece que lo hizo porque sí. Pasó en
`herramientas/ventas/servidor-buscador.mjs`.

De paso, `explorer` reusa el navegador ya abierto en vez de levantar una ventana
nueva. Sale con código distinto de cero aunque haya andado bien, así que no hay
que chequearle el exit code.

### El video institucional está fuera del repo

Es un proyecto Remotion aparte en `contenidos/cau/remotion/cau-villa-lugano/`
(ignorado por git, ver `contenidos/LEER.md`), **sin git propio**: los cambios no se pueden revertir y para eso hay una carpeta `respaldo/`.
`src/guion.jsx` es la fuente de verdad — el array `bloques` define las doce partes
con su duración, y de ahí salen solas la composición completa y una por parte. **No
agregar composiciones a mano en `index.jsx`**: las que había tenían los segundos de
arranque copiados y quedaban viejas al primer reajuste del guion.

Y cuando dice «tengo un video hecho en render», quiere el video como **referencia
estética** para construir píldoras, tarjetas y modales — no embeber el mp4. Así
salieron el amarillo/azul de `ia-modal.tsx` y el cian/violeta de Teclab: se abren
los `out/*.png` y el `src/styles.css` del proyecto de Remotion y se traduce a CSS.
No hace falta correr Remotion.
