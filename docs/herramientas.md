# Las verificaciones de `herramientas/` y la vigilancia de producción

## Aviso de actualizaciones del entorno

`node herramientas/actualizaciones.mjs` consulta sin instalar: npm de la raíz,
`cloudflare/` y el prefijo global del Node que ejecuta el script; OpenCode CLI
contra `@opencode/cli`; CodeGraph contra `@colbymchenry/codegraph`; y el
`SKILL.md` de Modern Web Guidance contra su fuente oficial. Enumera skills de
`~/.agents/skills` y `.claude/skills`, pero no presume que todas tengan fuente
identificable. Consulta además APT con su índice local y las actualizaciones de
los remotos Flatpak configurados. No ejecuta `apt update`, instalaciones ni
actualizaciones. No cubre automáticamente otros Node de nvm, otros gestores,
OpenCode Desktop, otras rutas de skills ni todos los archivos de una skill.

El informe completo queda en `~/.local/state/cau-actualizaciones/informe.json`
(o `$XDG_STATE_HOME/cau-actualizaciones/informe.json`). Las fuentes fallidas
aparecen como `error` y producen salida 2, no como «al día». Una notificación de
escritorio avisa cambios en los resultados o errores; si no se puede entregar,
se reintenta. Necesita una sesión gráfica disponible. El timer de usuario
`cau-actualizaciones.timer` revisa diariamente cuando la máquina está activa;
`Persistent=true` recupera una ejecución perdida al volver a iniciar la sesión.
Para inspeccionarlo: `systemctl --user status cau-actualizaciones.timer`; para
pausarlo: `systemctl --user disable --now cau-actualizaciones.timer`.

### Copia local para comparar versiones

`herramientas/7 - Copia local del sitio.sh` captura las páginas de `origin/main`,
las ramas compatibles con el Worker y, si hay cambios pendientes, el trabajo
actual. `origin/main` no significa que ese commit esté publicado. Las ramas
anteriores al Worker se informan y omiten.

Requiere Node, dependencias de la raíz y de `cloudflare/`, Chromium de Playwright,
conexión y acceso de lectura a D1 de producción mediante Wrangler. Consulta sólo
contenido público, compara dos lecturas y lo carga en una D1 local efímera; no
copia consultas ni otras tablas privadas. Los formularios y componentes
interactivos no funcionan en la captura.

La salida es `Escritorio/CAU-copia` (o `Desktop/CAU-copia` si no existe la
primera). **Nunca se sobrescribe:** mover la copia anterior o indicar una carpeta
nueva con `node herramientas/copia-local.mjs --salida=/ruta/nueva`. Para limitar
las páginas, agregar `--rutas=/,/teclab`. Un fallo interrumpe la generación y no
toca la copia anterior; recursos externos pueden no estar disponibles offline.

Sale de `CLAUDE.md`, que sólo deja el puntero. Acá está el detalle de cada script y de los dos vigilantes.

La auditoría ampliada (`npm run calidad`), sus comandos por área, referencias visuales,
pruebas de navegador, CI y límites están en [controles automáticos](controles-automaticos.md).

`check` sólo mira el código. En `herramientas/` están las que miran los datos y el sitio publicado, cada una con un `.sh` de doble clic al lado (`LEER.md` explica cada una). El envoltorio es uno solo por herramienta y el `.mjs` que hace el trabajo es uno solo: la lógica se toca ahí. Nada de esa carpeta entra al bundle del sitio. Las tres primeras salen con código 1 si encuentran algo:

```bash
npm run auditar      # contenido faltante en la base publicada (lee la D1 de producción)
npm run smoke        # producción: rutas, cabeceras, sondas, redirects, sitemap y peso real del HTML
npm run capturas     # PNG desktop + mobile a screenshots/<AAAAMMDD-HHMM>/
npm run seo          # informe semanal de Search Console (mide; no propone)
npm run leads        # de dónde vienen los leads: WhatsApp, formulario y Google
```

- **`auditar`** (`herramientas/auditar-contenido.mjs`) busca el desfasaje entre la base y las fuentes reales: carreras visibles sin plan de estudios (ni en la columna ni en un slide `plan_estudios`, mismo criterio que el `hasPlan` de `career-detail.tsx`), carreras sin slides —que abren una ficha vacía—, fichas de Teclab con menos de 6 preguntas frecuentes en el slide `faq`, slugs duplicados, niveles desconocidos y novedades publicadas sin `imagen_url` (og:image vacío al compartir). Las carreras `proximamente` bajan a aviso: todavía no tienen temario publicado. Importa `esCarreraVisible()` del módulo real (Node 24 strippea los tipos), así que sigue sola los cambios de taxonomía.
- **`smoke`** (`herramientas/smoke.mjs`) acepta `--base=http://localhost:3000` y `--rapido` (saltea el barrido de las ~119 URLs del sitemap). Los redirects sólo se prueban contra el dominio propio. Mide el peso pidiendo a prod, no comprimiendo local: el borde comprime el HTML al vuelo con otra calidad. Las **sondas de escritura** se declaran en `lib/vigilancia-esperado.ts` y mandan datos que no existen (hoy: la baja del newsletter con un UUID inexistente), así que verifican que el endpoint siga resolviendo su base sin escribir nada.
  Con `--version-worker=<UUID>`, primero confirma la portada de la candidata y su asset en R2. Si el borde devuelve un `200` de otra versión, hace hasta ocho pedidos separados por cuatro segundos, con una URL nueva por intento para no reutilizar HTML cacheado; si nunca ve la candidata, falla con los dos IDs. Un error HTTP, HTML sin versión o asset fallido no se aprueba ni se reintenta como propagación.
- **`capturas`** (`herramientas/capturas.mjs`) acepta `--base=`, `--rutas=/faq,/contacto`, `--solo=mobile|desktop` y `--viewport` (sólo la primera pantalla). Usa `devices['iPhone 13']` de Playwright: `chrome --headless --window-size` **no** da un viewport CSS del ancho pedido e inventa recortes falsos en móvil. Navega con `waitUntil: 'load'` porque `networkidle` nunca llega en las páginas con formulario (Turnstile deja tráfico abierto). Desde Git Bash las rutas con `/` inicial se mangean: usar PowerShell o `--rutas=faq,contacto`.

- **`seo`** (`herramientas/seo-semanal.mjs`) baja Search Console firmando un JWT con la service account de `~/.gsc/service_account.json` (la misma del MCP `gsc`), así que no agrega ninguna dependencia. Deja `herramientas/vigilancia-logs/seo-ultimo.md` con páginas cuyo CTR está por debajo de lo esperable **para su posición y para su mezcla de intención**, consultas cerca de los primeros lugares con la página que las recibe, racimos de consultas genéricas fuera del top 10, caídas de posición y URLs del sitemap sin indexar. **Por defecto mide sólo Argentina (`country=arg`, `--pais=todo` vuelve al mundo entero)**: el sitio vende en el país, el 95% de los clics de `/carreras/` son de AR, y las impresiones de afuera aparecen a posiciones 20-30 y falseaban las caídas. El volumen de otros países queda en una línea de contexto y la inspección de indexación sigue siendo por URL, sin país.

**Separa consultas de marca de consultas genéricas, y eso cambia todo el informe.** Quien escribe "martillero publico siglo 21" quiere 21.edu.ar: nos ve quinto y nos saltea. Medido en agosto de 2026, la marca se lleva el 78% de las impresiones nombradas y clickea a un tercio de lo que predice la curva de CTR. Sin separarlas, el informe encabezaba cada semana con nueve páginas de marca (77% a 96% de sus consultas con "siglo 21" adentro) prometiendo ~190 clics inalcanzables, y tapaba las pocas genéricas con margen. Ahora los dos factores se **miden en cada corrida** contra la curva —no hay ningún número fijo en el código— y el CTR esperado de cada página se corrige por su propia mezcla. Ojo con la muestra: Search Console anonimiza la cola larga, así que las filas nombradas cubren ~27% de las impresiones y el share de marca que sale de ahí es un techo.

Acepta `--rapido` (saltea la inspección URL por URL), `--dias=` y `--sitio=`. La ventana termina tres días antes de hoy porque GSC consolida con atraso. **Las carreras fuera de la oferta quedan afuera del informe**: redirigen a la home y está bien, pero si no se filtran copan la lista — para saber cuáles son lee la oferta vigente de la D1 de producción. Sale con código 1 sólo ante algo roto (página caída del índice, canónica cambiada por Google, caída fuerte de tráfico), no ante una sugerencia. El criterio de qué hacer con los números lo pone el agente `estratega-seo`, que lo lee cuando se lo invoca a mano.

También acepta `--inspeccion=<url>`: imprime el estado de indexación de esa URL (veredicto, cobertura, último rastreo, canónica de Google) y sale sin armar el informe. Es el reemplazo del MCP `gsc`, que costaba ~11 KB de descripciones de herramientas en cada turno:

```bash
npm run seo -- --inspeccion=https://www.siglo21sur.com/calendario-academico
```

Los renombres se resuelven desde los redirects locales exactos de `cloudflare/src/entrega/redirects.ts`, sin duplicar la lista. `seo-rutas.mjs` consolida las dos ventanas y las consultas por destino: suma clics e impresiones, recalcula CTR y pondera posición por impresiones. Las cadenas que terminan en `/` conservan la ruta original para excluir las bajas sin atribuir su tráfico a la home. Las reglas condicionadas por host y las rutas parametrizadas no se usan como alias de contenido.

- **`leads`** (`herramientas/leads.mjs`) junta las tres fuentes que contestan "¿por qué no me llegan mensajes?": los clics a WhatsApp día por día (D1 de producción, tabla `whatsapp_clicks`) con su desglose **por canal** (Google, Bing, ChatGPT, Gemini, otras IA, redes y directo), las consultas que entraron de verdad (D1, tabla `consultas`) y el tráfico desde Google (Search Console). Suma las visitas por origen que ya tiene Cloudflare Web Analytics (Google, Bing, IA, otros buscadores, redes y directo; el muestreo redondea los orígenes con pocas visitas), las salidas del calendario y el embudo del test vocacional (`vocacional_embudo`): iniciados, completados, salidas y cuántos alcanzaron cada pregunta, por test, más sus clics de salida (`vocacional_ctas`: destino y etapa). También el recorrido de Teclab (`teclab_embudo`), separado en modal de la home y ficha `/carreras/...`: por slide o sección, cuántos llegaron, cuántos se fueron sin escribir y desde dónde tocaron WhatsApp, inscribirse, otra carrera o enviaron una consulta; y por carrera qué parte de las entradas termina en WhatsApp o en consulta. Cierra con el embudo: personas que entraron, que tocaron WhatsApp, cuántas desde el móvil y cuántas dejaron el formulario. Acepta `--dias=` (tope 62) y `--sitio=`.

**El total de clics a WhatsApp no es la cantidad de mensajes esperables: el que sirve es el del móvil.** En escritorio `wa.me` abre WhatsApp Web y quien no tenga la sesión iniciada se queda en la pantalla de descarga; medido a fines de agosto de 2026, más de la mitad de los clics eran de escritorio. Por eso el desglose por dispositivo va arriba y no como un detalle.

Dos cosas más que hace solo. **Avisa que los clics se miden desde el 17/08/2026** (commit `3063530`) si la ventana empieza antes: los días anteriores figuran en cero y eso es ausencia de medición, no de gente. Y **compara cada consulta guardada con su aviso en el outbox** — si sobran filas, hubo envíos que el visitante dio por buenos y no se avisaron, que es la firma del incidente del 23/08/2026. Antes de alarmarse: una fila de prueba borrada a mano da la misma diferencia, y el aviso lo dice.

Las tres fuentes usan credenciales que ya están en la máquina —el acceso a la D1 por wrangler, `CF_ANALYTICS_TOKEN` en `.env.local` para las visitas y la service account de Search Console—. **Si falta una, esa sección sale como no disponible y el resto se muestra igual**; sólo sale con código 1 si no se pudo leer ninguna. El acceso a Search Console vive en `herramientas/gsc.mjs`, compartido con `seo-semanal.mjs`: es una sola implementación del JWT.

## Bing e IndexNow

ChatGPT busca sobre el índice de Bing, así que una ficha que Bing no tiene no aparece en sus respuestas aunque esté bien en Google. Desde el 20/10/2026 el sitio le avisa a IndexNow (Bing, Yandex y los demás buscadores del protocolo) cada URL que cambia:

- **Solo, desde el cron del Worker**: el cron `indexnow` (`15 */6 * * *`) arma la lista con la misma función que sirve `/sitemap.xml` —los datos salen de D1— y avisa sólo las URLs nuevas o cuyo `lastmod` cambió; las que salen del sitemap se borran de `indexnow_avisadas` (migración `0015`). Si IndexNow no contesta, no anota nada y reintenta en la corrida siguiente. Código en `cloudflare/src/api/indexnow.ts`. **No lo hace el workflow de publicación**: Cloudflare devuelve 403 al leer `/sitemap.xml` desde las IPs de GitHub (comprobado el 10/11/2026), y el sitemap no existe en el build porque lo genera el Worker.
- **En la máquina de casa, todos los días**: desde el 17/11/2026 IndexNow responde 429 a la salida de Cloudflare Workers (comprobado el 21/12/2026: el mismo pedido da 200 desde la máquina local; el cron del Worker sigue intentando cada 6 h y no anota nada). El timer `cau-indexnow.timer` (`herramientas/sistema/`) corre `herramientas/indexnow.mjs --pendientes` a las 09:00: lee `indexnow_avisadas` en D1, manda sólo lo que falta y lo anota con 200/202.
- **A mano**: `npm run indexnow` (`herramientas/indexnow.mjs`), que manda el sitemap entero, para la primera carga o cuando hay que avisar todo de nuevo. `--pendientes` manda y anota sólo las URLs nuevas o cambiadas; `--probar` lista sin mandar ni tocar la base. Antes de mandar confirma que la clave esté publicada, y sale con código 1 si IndexNow no aceptó.

La clave vive en `lib/indexnow.ts` y en `public/<clave>.txt`, con el mismo contenido. **No es un secreto**: el protocolo la pide pública para comprobar que el aviso viene del dueño del dominio. Cambiarla obliga a renombrar el archivo en el mismo commit; `tests/indexnow.test.mjs` falla si no coinciden.

El alta en Bing Webmaster Tools se hace importando la propiedad desde Search Console, sin verificar nada aparte.

## Publicar los precios de «Ver precio»

`herramientas/ventas/publicar-precios-d1.mjs` escribe los precios privados de **Teclab y Siglo 21** en la tabla `precios_privados` de la D1 de producción (`cloudflare/migrations/0001.sql`), que es de donde los lee «Ver precio». No cotiza: toma lo que el pipeline de precios ya resolvió —`carreras/teclab/carreras-externas.json` para Teclab y los finales verificados de `ventas/precios/2027/precios-lista-1-2027.json` para Siglo 21— y lo publica con su vigencia, el último día de la promoción. Vive en `herramientas/ventas/`, que está gitignorada como el resto del material comercial.

```bash
node herramientas/ventas/publicar-precios-d1.mjs                          # dry-run de las dos casas
node herramientas/ventas/publicar-precios-d1.mjs --casa teclab            # dry-run de una
node herramientas/ventas/publicar-precios-d1.mjs --casa todo --escribir   # escribe
```

- **Ya está enganchado en la corrida diaria** (`actualizar-todo.mjs`): Teclab publica después de su extracción y de `extraer-externos.mjs`; Siglo 21, al final de su cadena 2027 y sólo si la cobertura de finales verificados está completa. `--sin-publicar` omite las dos.
- **Correrlo a mano después de cada actualización de precios.** Si no, la API muestra los anteriores hasta que vencen y después ofrece WhatsApp. Avisa cuántas carreras ya llegan vencidas: no se escriben y la API no las muestra.
- Teclab: emparejamiento conservador con `carreras` por `nombres-carreras.mjs` contra los tres niveles de Teclab, más dos sinónimos fijos (`QA`, `Gestión de la Empresa Agraria`). Una carrera sin candidato, con dos candidatos o con el precio incompleto (sin total, sin conceptos o sin `promoHasta` válido) **no se publica** y se lista al final; en ese caso sale con código 1.
- Siglo 21: sólo finales verificados vigentes. La identidad pública manda por la ficha local cuando coincide con el catálogo; si esa ficha ya no está en el catálogo, la carrera se informa como `sin cotizar` y no frena a las demás. Dos candidatos por nombre sí son error.
- Escribe con Wrangler contra la base remota, con el `D1_PRODUCCION` (por defecto `cau-produccion`), y **verifica la lectura de vuelta**: si lo escrito no vuelve igual, sale con código 1.
- **Reintenta los 401 de la sesión de wrangler.** Cuando wrangler renueva el token OAuth, la primera llamada a la API puede volver `401 Unauthorized` («Authentication error [code: 10000]») y la siguiente, con el mismo token ya guardado, responde 200: pasó 15 veces entre el 27/10 y el 02/11/2026 y frenó las dos corridas de Siglo 21 del 02/11. `herramientas/d1-wrangler.mjs` reintenta sólo eso y los 5xx y cortes de red, con esperas de 5 s a 4 min (~7 min en total); un SQL inválido o una base inexistente no se reintentan. Lo usan este publicador y `npm run db:d1`.
- `--dry-run` (el modo por defecto) no escribe y consulta D1 para emparejar.
- `publicar-precios.mjs` y `publicar-precios-siglo21.mjs` conservan el parseo y la preparación que usa este script, pero su CLI no escribe en la base.

## Publicar sólo archivos revisados

El botón `5 - Subir cambios (deploy)` usa `herramientas/deploy.mjs`, compartido
por Windows y Linux. Selecciona archivos propios por número, muestra su diff
staged, pide confirmación y corre `npm run check` sobre una copia temporal exacta
del árbol Git, con dependencias instaladas desde su lock, antes del commit y push a
`main`. No incluye staged anterior: si lo encuentra, frena sin modificarlo.
El procedimiento y las salidas ante cancelación, fallos y commits pendientes
están en [Herramientas, sección 5](../herramientas/LEER.md#5--subir-cambios).

## Vigilancia de producción: ya existe, son dos y no se duplican

**Antes de proponer cualquier monitoreo, alerta o "que avise si el sitio se cae", leer esto: está hecho.** Hay dos vigilantes, a propósito, y ninguno reemplaza al otro:

| | `cloudflare/src/api/vigilancia` (cron del Worker) | `herramientas/vigilancia.mjs` (local) |
|---|---|---|
| Cuándo | cada 6 horas, declarado en `cloudflare/produccion/wrangler.json` | cuando lo dispara el Programador de tareas |
| Dónde | en la nube, con la máquina apagada | en la máquina de casa |
| Qué mira | rutas, cabeceras, noindex, sondas de escritura, redirects, el sitemap entero y los precios vencidos hace más de un día | eso mismo vía `smoke`, más `deps`, `contenido` y `seo` |
| Cómo avisa | Telegram | archivo `REVISAR-SITIO.txt` en el escritorio + Telegram |

El del Worker es el que cubre las caídas de verdad, porque no depende de que la PC esté prendida. Se autentica con `CRON_SECRET` y **con `?prueba=1` manda un aviso de prueba sin correr los chequeos**, que es la forma de confirmar que el canal de Telegram sigue vivo sin esperar a que algo se rompa. No mide el peso comprimido del HTML a propósito: eso necesita leer los bytes del socket sin descomprimir y `fetch` descomprime solo, así que ese chequeo vive únicamente en `smoke.mjs`.

Los precios de `precios_privados` vencen a la medianoche y la corrida diaria de la mañana los renueva, así que un vencimiento de unas horas no es un problema. El cron avisa sólo cuando el precio más nuevo de una institución lleva **más de 24 h** vencido, porque eso significa que la corrida falló más de un día seguido (`lib/vigilancia-precios.ts`). Igual que el resto de sus chequeos, repite el aviso en cada corrida mientras siga vencido.

El local avisa por Telegram **sólo en los cambios de estado** (`ok → problema` y `problema → ok`), no en cada corrida: un chequeo diario que falla una semana tiene que ser un mensaje, no siete. Su chequeo `smoke` lleva `avisaCron: true` y queda fuera del aviso, porque el cron ya manda ese mensaje — sin eso, una caída llegaría dos veces. Necesita `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` en `.env.local`; si faltan, el aviso queda sólo en el escritorio y el chequeo no se rompe.

Lo que se espera de producción lo declara **un solo archivo, `lib/vigilancia-esperado.ts`**, que leen los dos (`smoke.mjs` lo carga con Node pelado, que strippea los tipos). Rutas, cabeceras, HSTS, noindex, sondas y redirects se tocan ahí y nada más: duplicar esa lista deja a uno de los dos viejo sin que nadie se entere.

La lista de chequeos era sólo de GET, y por eso el 30/10/2026 nadie vio que la baja del newsletter respondía 503 en producción: el endpoint existía, la página se veía bien y el enlace del mail moría. Las **sondas** (`SONDAS`) cubren ese hueco con POST sobre datos inexistentes; sumar una es declararla ahí, con su etiqueta y su frase para el aviso.

Los redirects llevan un tercer campo opcional con el **código exacto**, en vez de aceptar cualquier 3xx. Se usa donde el código lo decide algo que no vive en el repo. Hoy es el apex: el borde lo resuelve antes que la app, así que el código queda fijado acá para que no cambie en silencio. En Cloudflare el apex lo redirige el Worker desde `cloudflare/src/entrega/redirects.ts`.

Para los avisos de formulario (Telegram) está el outbox del Worker
(`cloudflare/src/operativa/outbox.ts`): `npm run leads` compara las consultas con
los avisos que quedaron registrados ahí.

También en `herramientas/`, sin script npm: `generar-og.mjs` produce por cada novedad dos derivados de 1200×630 desde las fotos de `public/` — la foto limpia (`public/imagenes/novedades/<slug>.jpg`, para `imagen_url`) y la versión con el título compuesto encima (`public/imagenes/og/<slug>.jpg`, para el og:image). Depende de `sharp` (declarado como devDependency).

`npm run og:teclab` (`herramientas/generar-og-teclab.mjs`) arma la imagen para compartir de cada carrera y curso de Teclab, con su foto y su nombre: `public/imagenes/og/teclab/<slug>.jpg` y la lista `components/carreras/og-teclab.json`, que lee la ficha. Lee la base con la anon key. Una carrera fuera de la lista sigue con la portada de su familia; hay que volver a correrlo al dar de alta o renombrar una carrera de Teclab.

`generar-favicon.mjs`, también sin script npm, rehace `public/favicon.ico` (16/32/48), `public/icon.png` (48), `public/icon-192.png`, `public/icon-512.png` y `public/apple-touch-icon.png` (180) recortando el isologo del vector `public/imagenes/imagenes_cau/siglo21-marca.svg` — el panel del "21" es un cuadrado exacto de 268 unidades ahí adentro, y el favicon es ese cuadrado con los colores invertidos. **No copiar a mano el favicon de 21.edu.ar**: el que publican es un JPEG de 48×48 con el "1" cortado y no hay versión más grande (`?width=` de HubSpot no agranda, y no tienen `apple-touch-icon` ni manifest).

### Derivados de las fotos

`npm run imagenes:derivar` (`herramientas/derivar-imagenes.mjs`) genera las versiones chicas de las fotos de `public/imagenes/` para que el navegador no baje una foto de 3000 px en un celular. Sale de la mano de `imageService: 'passthrough'` del adaptador de Cloudflare: ahí `next/image` es un `<img>` sin optimizador, así que hasta el 27/10/2026 las fotos de los modales se servían enteras —la peor pesaba 3,7 MB—.

- **Salida:** `public/derivados/<hash>-<ancho>.webp`, con el hash del original en el nombre. Está fuera de Git: se genera al compilar y al levantar el servidor (integración `derivadas-imagenes` de `cloudflare/astro.config.mjs`, más `predev`/`prebuild` de la raíz).
- **Manifiesto:** `lib/imagenes/derivadas.ts`, generado y **sí versionado**. Dice qué anchos existen para cada ruta; sin entrada, el componente sirve el original como siempre. `tests/imagenes-derivadas.test.mjs` falla si el manifiesto quedó viejo o si falta un archivo, así que cambiar una foto sin correr el generador no llega a producción.
- **Uso:** `components/imagenes/imagen-responsiva.tsx` arma `<picture>` con `srcset`; `lib/imagenes/responsivas.ts` resuelve la URL de un derivado para el prefetch del catálogo. Se aplica a las fotos que se ven: slides del carrusel, hero de la ficha, cierre del modal de Teclab, mosaico de `/teclab`, portada de artículos, collage de `/contacto`, entrada de clases de apoyo y navegación entre materias. Los `<Image>` que quedan son logos y SVG, donde no hay nada que ahorrar.
- **Caché:** `/derivados/*` sale `immutable` porque el nombre cambia con el contenido (`cloudflare/src/entrega/cabeceras.ts`). `/imagenes/*` sigue con un día, que es lo correcto para una ruta estable que se puede reemplazar en el lugar.
- **Detalle de las fotos:** se ofrecen 480, 960 y 1440 px, nunca se agranda, y se saltean las que pesan menos de 40 KB. Una foto chica en píxeles pero pesada (PNG de más de 120 KB) igual se convierte a webp a su ancho original.

El generador usa el `sharp` de la raíz, así que compilar `cloudflare/` requiere las dependencias de la raíz instaladas: es la misma dependencia cruzada que ya tienen Tailwind y PostCSS en ese paquete.

## Respaldo de la base

`npm run db:respaldo` (`herramientas/respaldo-d1.mjs`) exporta la D1 de producción a `cloudflare/.local/respaldos/` (fuera de Git, permisos 0700), verifica que el archivo tenga filas y borra los de más de 30 días. Usa la sesión de wrangler del perfil, así que no necesita variables de entorno.

Desde el 29/10/2026, después de validar el archivo también lo sube al bucket privado R2 `cau-respaldos-d1`, bajo `d1/`. Si la subida falla, conserva la copia local y el servicio termina con error. R2 elimina esas copias a los 365 días mediante una regla de ciclo de vida; la copia local sigue conservándose 30 días. El timer depende de que la computadora esté encendida o que vuelva a encenderse: no es un respaldo independiente de la máquina para su ejecución. R2 y D1 pertenecen a la misma cuenta Cloudflare.

Para recuperar una copia de R2, descargarla con `wrangler r2 object get cau-respaldos-d1/d1/<nombre>.sql --remote --file <archivo>` y ensayar su importación en una base aislada antes de cualquier restauración de producción. La exportación contiene datos privados: proteger y borrar el archivo temporal después del ensayo.

Lo corre un timer de systemd de usuario todos los días a las 08:30 de Argentina, con `Persistent=true` para que se recupere si la PC estaba apagada. Las unidades están en `herramientas/sistema/` y no se instalan solas: el comando está en el encabezado del `.timer`. Comprobar con `systemctl --user list-timers cau-respaldo-d1.timer` y `systemctl --user status cau-respaldo-d1.service`; probar una corrida con `systemctl --user start cau-respaldo-d1.service`.

Time Travel de D1 conserva hasta 30 días en Workers Paid (7 en Free); no reemplaza la copia local: vive en la misma cuenta. Restaurarlo sobrescribe la base de producción.

## Respaldo del conocimiento local en Google Drive

`npm run respaldo:nube` (`herramientas/respaldo-nube.mjs`) sube a Google Drive lo que no viaja por git y que no se puede reconstruir desde el repo: `ventas/` (corpus del bot, fuentes y precios), `carreras/`, `conocimiento/`, `notas-locales/`, `herramientas/ventas/`, el código de las tres apps de HubSpot, el historial SQLite y la planilla ODS de Revisión de pagos, `uiverse/`, las skills de Claude Code y los agentes de OpenCode.

- **Destino:** `gdrive:CAU-Backup/`, con `conocimiento/`, `apps/`, `uiverse/` y `contenidos/`. Se puede cambiar con `CAU_RESPALDO_REMOTO=otro:ruta`.
- **Qué no sube:** `node_modules/`, `target/` (builds), `temp/`, los perfiles de navegador logueados y todo lo que ya está versionado en el repo público.
- **Contenidos:** `--solo=contenidos` sube los 11,6 GiB de material gráfico y video (sin `node_modules`). Por defecto el comando sube todo; en una cuenta gratuita de 15 GB conviene correr las dos partes por separado y mirar el espacio libre.
- **Ensayar:** `--ensayo` hace `--dry-run` y no sube nada; `--listar` sólo muestra las piezas.
- **Espejo, no historial:** usa `rclone sync`, así que lo que se borra en local se borra en Drive (va a la papelera de Drive, que ocupa cuota hasta vaciarla). No reemplaza al respaldo de D1: son datos distintos.

**Preparación, una vez por máquina:**

```bash
sudo apt install rclone
rclone config create gdrive drive scope=drive config_is_local=true
```

Autorizar en el navegador con la cuenta de Google que tenga el espacio. Comprobar con `rclone about gdrive:` (tiene que mostrar el total y lo libre) y probar `npm run respaldo:nube -- --listar`.

**Restaurar:** `rclone copy gdrive:CAU-Backup/conocimiento/ventas ./ventas` (o la pieza que haga falta). El SQLite se restaura con la app cerrada.


## Control preventivo de secretos y archivos privados

Antes del diff, commit y push, el publicador revisa la selección Git y los
commits pendientes con Gitleaks fijado y verificado. Preparar una vez con
`npm run secretos:instalar`; revisión manual: `npm run secretos`. GitHub Actions
usa el mismo control. Alcance, bloqueos, excepciones y límites en
[Publicar sin secretos](publicacion-sin-secretos.md).

### Actualización diaria desde Linux

El flujo comercial `herramientas/ventas/actualizar-todo.mjs --auto` actualiza
Siglo 21, Teclab e Identidad. Publica los precios privados de Teclab y de Siglo 21
sólo tras una extracción y regeneración exitosas de cada casa, aunque falle otra
institución. `--sin-publicar` omite esas publicaciones.

`herramientas/ventas/programar-precios-linux.mjs --instalar` genera unidades
systemd de usuario sin activar la tarea ni guardar secretos. Se activa con
`systemctl --user enable --now cau-precios@teclab.timer cau-precios@siglo21.timer`:
Teclab e Identidad a las 09:00 de Argentina, Siglo 21 a las 10:00 (a las 09 su
planilla puede traer todavía la promoción vencida), reintento en cada consulta
del timer (cada 15 minutos) hasta que la corrida sale bien, y
recuperación de una corrida pendiente al iniciar sesión (`Persistent=true`). Un
fallo se avisa una sola vez por día y no en cada reintento. Cada
corrida termina con un aviso de escritorio (`notify-send`).
No ejecuta con la máquina apagada ni sin sesión; no habilita linger. La prueba
real explícita es `systemctl --user start cau-precios@siglo21.service`; diagnóstico con
`journalctl --user -u cau-precios@siglo21.service --since today`. El instalador rechaza
unidades distintas en vez de sobrescribirlas. Detalles en el LEER local de ventas.

### Relevamiento mensual de la financiación de Teclab

`herramientas/ventas/relevar-financiacion-teclab.mjs` entra al Simulador de
Precios del Portal Administrativo de Teclab, elige una carrera de referencia y
lee lo que ofrece hoy: formas de pago, tarjetas, bancos, cuotas con su CFT y las
opciones de la suscripción. No recorre una lista fija y nunca toca los botones
que crean o envían algo. Toma las credenciales del portal de `.env.local` y no
las escribe en ningún lado.

Compara lo leído con la fuente privada de financiación y decide:

| Resultado | Qué hace | Salida |
|---|---|---|
| Sin diferencias | no toca nada; avisa por Telegram en una línea que sigue igual | 0 |
| Cambio conocido (tasas, CFT, bancos que cambian de grupo, aparecen o desaparecen, totales) | reescribe la fuente, regenera bot y buscador, y avisa con el resumen | 0 |
| Estructura nueva (forma de pago, tarjeta, cuotas fuera de 1, 3, 6 o 7, opciones de suscripción) o lectura incompleta | no escribe ni publica; deja lo leído en un archivo de revisión privado y avisa con los motivos | 2 |
| Error | igual que el anterior, con el error | 1 |

Si cambiaron tasas o bancos, el aviso recuerda que el modal «Ver precio»
(`components/formularios/financiacion-teclab.ts`) repite esos datos y necesita
su propio commit y deploy: el script no toca el sitio.

```bash
node herramientas/ventas/relevar-financiacion-teclab.mjs --sin-publicar   # releva y compara, sin escribir, publicar ni avisar
node herramientas/ventas/relevar-financiacion-teclab.mjs --visible        # con ventana, para depurar
node herramientas/ventas/relevar-financiacion-teclab.mjs --carrera <nombre>
```

Lo corre una vez por mes un timer de systemd de usuario (día 1, 10:00 de
Argentina, `Persistent=true`). Las unidades viven junto al script en
`herramientas/ventas/systemd/` y no se instalan solas: el comando de
instalación está en el encabezado del `.timer`. Las funciones de lectura,
armado y comparación están cubiertas por
`herramientas/ventas/tests/relevar-financiacion-teclab.test.mjs`.

### Lectura de la placa «Opciones de financiación» (.pptx)

`herramientas/ventas/extraer-financiacion-pptx.py` lee la placa que manda
Negocio cada bimestre y la devuelve como datos: período, vigencia, cada grupo de
bancos con interés y CFT a 3 y 6 cuotas, las opciones sin interés, las billeteras
(Go Cuotas, WiBond) y las aclaraciones al pie. Sin dependencias (zip + XML de la
biblioteca estándar) y sin rutas propias: recibe el archivo por argv y escribe
JSON por stdout.

```bash
python3 herramientas/ventas/extraer-financiacion-pptx.py <placa.pptx>
python3 herramientas/ventas/extraer-financiacion-pptx.py <placa.pptx> \
  --comparar carreras/teclab/financiacion-teclab-simulador.json
```

Con `--comparar` cruza la placa con el relevamiento del Simulador del portal e
informa por stderr las tasas y los CFT que no coinciden, los bancos que la placa
mueve de franja y los medios de pago que el portal no lista. La placa manda como
fuente comercial, pero el portal es el que cobra: una diferencia se revisa antes
de publicar.

## Videos pendientes

`herramientas/videos-pendientes.mjs` (doble clic: `videos-pendientes.sh`) arma una
página con todos los videos que hay en `contenidos/<casa>/en-curso/` —lo que
todavía no se aprobó—, del más nuevo al más viejo, y la abre en el navegador;
cada video se reproduce ahí mismo. No escribe en el repo: la página va a la
carpeta temporal del sistema. No acepta banderas. Se usa para revisar las
ojeadas de Remotion sin buscar cada archivo; el acceso del escritorio llama a
este mismo script.

## App del material de Teclab

`herramientas/app-teclab` es una app de escritorio en Rust (binario de ~1 MB; la ventana es el
navegador instalado en modo aplicación, porque WebKitGTK no pinta la página en esta máquina) que muestra **todo** el material de `contenidos/teclab`: los 2.055
videos, imágenes, audios y PDF de `aprobados/`, `en-curso/`, `oficial/` y `remotion/`, con
buscador, pestañas por tipo y filtro por carpeta. Reemplaza la página HTML suelta que se usaba
para mirar los reels.

- Se abre con `6 - Material de Teclab (app).sh` (o `app-teclab/abrir.sh`), que compila la primera
  vez y cuando cambia el código.
- **Tacho en cada tarjeta** → mueve el archivo a `contenidos/.papelera/<sello>/` conservando su
  ruta y lo anota en `papelera.jsonl`; la pestaña Papelera lo restaura. No borra nada de forma
  definitiva.
- **Sincronizar dashboard** → baja el Dashboard Comercial de Agentes de Teclab (HTML público) y
  actualiza `carreras/teclab/dashboard-comercial.json` con `sincronizar-dashboard.mjs`; la app
  muestra el resumen (bloques actualizados y cantidad de carreras). Desde el 18/12/2026 también
  guarda el bloque `RSP` (fecha, huella, planes y carreras), la guía `rsp-2027-guia.html` y los
  metadatos de `carreras/teclab/rsp-2027.json`, el resumen curado que leen el agente y los
  marcadores del bot. La automation semanal de OpenCode `Teclab · novedades RSP 2027` (lunes
  9:00, Argentina) revisa la huella y avisa cambios en la sesión.
- Servidor local sólo en `127.0.0.1`, puerto al azar, con soporte de rangos para que los videos
  busquen. `--servidor` lo corre sin ventana e imprime la URL.
- Detalle y decisiones: `herramientas/app-teclab/LEER.md`.

## Modelos de Tear: carreras y estados imposibles en el Worker

Desde el 10/12/2026, `@anomaly/tear` (devDependency de `cloudflare/`, fijado en 0.3.0) ejecuta modelos contra el código real del Worker sobre una D1 en memoria (`cloudflare/tests/tear/d1-sqlite.ts`, `bun:sqlite` con todas las migraciones). Cada modelo ofrece acciones, las superpone de a dos y comprueba invariantes después de cada paso; si una falla, la reduce a los pasos mínimos y da un token `tpbt1_…` que la reproduce exacta. No toca producción ni llama a servicios externos.

- **Modelo actual**: `outbox.tear.ts`. La cola y el barrido del cron consumen los mismos avisos a la vez, con cualquier respuesta del proveedor, y se reintentan los errores. Se comprueba que no haya envío duplicado después de un `enviado` o un `ambiguo`, que `intentos` cuente cada llamada, que el estado cuente el último evento (llamada o `reintentar` aceptado) y que no quede ningún reclamo colgado. Su mutante (`reclamo-sin-exclusion`) se detecta en un paso: dos consumidores mandan el mismo aviso.
- **`npm run tear`** (`herramientas/tear.mjs`): por modelo corre el código real (`--fixed`) y el mutante (`--plant-bug`), con 1000 trials y la fecha como semilla. Escribe `herramientas/vigilancia-logs/tear/<fecha>/informe.json` y, si algo falla, avisa por Telegram en el tema `sistema` (sólo lee las dos variables `TELEGRAM_*` de `.env.local`). Sale con 0 si todo está bien, 1 si encontró una falla en el código real y 2 si un mutante no cayó por una invariante, un modelo no corrió o no hay modelos. Al proceso de Tear no le pasa ninguna variable del entorno salvo `PATH` y `HOME`. Acepta `--seed`, `--runs` y `--sin-aviso`.
- **`npm run tear:rapido`** o **`cd cloudflare && npm run test:tear`**: 200 trials, sin informe ni aviso. Conviene correrlo al tocar el outbox, las colas o los crons. No entra en `npm run check` ni en GitHub Actions porque necesita Bun.
- **Automatización**: `cau-tear.timer` de systemd de usuario, todos los días a las 10:30 (Argentina), con `Persistent=true`. Tarda menos de un minuto. Las unidades y el comando de instalación están en `herramientas/sistema/cau-tear.*`. La unidad fija la ruta de Node de nvm (`v24.22.1`): al actualizar Node hay que corregir el `.service` y volver a copiarlo, o el timer falla sin aviso. El aviso por Telegram lo manda el corredor, así que si systemd lo mata antes (no debería: cada corrida tiene un tope de 10 minutos y el total, de 40) sólo queda `systemctl --user --failed`.
- **Para revisar un aviso**: el agente `cazador-tear` de OpenCode (`~/.config/opencode/agents/`) lee el informe, reproduce y explica la falla; sólo escribe en `cloudflare/tests/tear/`. Cómo se escribe un modelo nuevo está en la skill `modelos-tear`; la guía general de la herramienta, en la skill `tear` (`~/.config/opencode/skills/tear/`, copia fijada a un commit del repo oficial).
