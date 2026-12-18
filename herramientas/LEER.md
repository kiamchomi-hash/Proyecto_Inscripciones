# Herramientas

Verificaciones que no cubre `npm run check`. Nada de esto llega al sitio
publicado: producción es el Worker de Cloudflare y estos archivos no entran en el
bundle, así que se pueden correr y editar sin miedo a romper producción.

**Doble clic en el `.sh`** (o `bash "herramientas/1 - Auditar contenido.sh"`) y listo.
La ventana queda abierta al terminar.

Cada envoltorio es sólo eso: el `.mjs` que hace el trabajo es uno solo, así que un
cambio de fondo se toca una sola vez.

| Archivo | Qué hace | Cuándo |
|---|---|---|
| `1 - Auditar contenido.sh` | Lee la base publicada y lista lo que falta cargar | Después de tocar carreras o novedades |
| `2 - Smoke de produccion.sh` | Revisa el sitio publicado de punta a punta | Después de cada deploy |
| `3 - Capturas del sitio.sh` | PNG desktop + mobile de 6 páginas | Para revisar un cambio visual |
| `5 - Subir cambios (deploy).sh` | Commit + push a main | Cuando el cambio está listo |
| `6 - Informe SEO.sh` | Baja Search Console y deja el informe de la semana | Una vez por semana (ya corre solo los lunes) |
| `8 - De donde vienen los leads.sh` | Clics a WhatsApp, consultas y tráfico, juntos | Cuando parece que no está entrando nada |
| `publicar-informe.mjs` | Sube el informe a un repo privado, para leerlo desde el celular | Lo llama solo el informe SEO |

Las tres primeras salen con código 1 si encontraron algo, así que también sirven
desde una terminal: `npm run auditar`, `npm run smoke`, `npm run capturas`. La
sexta va por `npm run seo` y la octava por `npm run leads`.

## Detalles de cada una

### 1 — Auditar contenido

Busca el desfasaje entre la base y las fuentes reales, que es lo que nadie avisa:
carreras visibles sin plan de estudios, carreras sin slides (esas abren una ficha
vacía), slugs duplicados, niveles desconocidos y novedades publicadas sin imagen,
que salen con el `og:image` vacío al compartirlas.

Correrla es la única forma de enterarse: antes había además un aviso por Telegram
cada vez que alguien abría una ficha vacía, y se eliminó el 01/08/2026.

Las carreras marcadas `proximamente` bajan a aviso: todavía no tienen temario
publicado, no es un error.

Lee la D1 de producción con el mismo wrangler que publica el Worker, así que no
necesita una credencial aparte.

### 2 — Smoke de producción

Rutas principales en 200, las cinco cabeceras de seguridad, `noindex` donde
corresponde, los cinco redirects, las ~119 URLs del sitemap y el peso real
comprimido de la home.

El peso se mide pidiendo a producción, no comprimiendo el HTML local: el borde
comprime al vuelo con otra calidad y el número local no sirve para comparar.

Desde una terminal admite opciones:

```
npm run smoke -- --rapido                  # saltea el barrido del sitemap
npm run smoke -- --base=http://localhost:3000
```

### 3 — Capturas del sitio

Sale a `screenshots/<AAAAMMDD-HHMM>/`, que ya está fuera de git. Al terminar
abre la carpeta sola.

Usa el perfil `iPhone 13` de Playwright. Importa: `chrome --headless
--window-size=390,...` **no** da un viewport CSS de 390 px (la página se maqueta
a ~504 y la imagen recorta), o sea que inventa recortes en móvil que en un
teléfono real no existen. Ya hizo reportar un bug inexistente una vez.

Opciones desde una terminal:

```
npm run capturas -- --rutas=/faq,/contacto
npm run capturas -- --solo=mobile --viewport
npm run capturas -- --base=http://localhost:3000
```

Desde Git Bash las rutas con `/` inicial se manguean a rutas de Windows; usar
PowerShell, o escribirlas sin la barra: `--rutas=faq,contacto`.

Lo que depende de timing (restauración de scroll, carga de imágenes) hay que
mirarlo contra producción: en `npm run dev` da falso verde.

### 4 — Verificar avisos (retirado)

El envoltorio y `verificar-avisos.sql` se retiraron el 27/10/2026: probaban los
triggers de `pg_net` en el Supabase que se dio de baja. Los avisos de formulario
salen ahora del outbox del Worker (`cloudflare/src/operativa/outbox.ts`) y
`npm run leads` compara las consultas con los avisos que quedaron ahí.

### 5 — Subir cambios

Commit y push a `main`. **El push publica:** dispara `Verificaciones`, y si pasan los dos trabajos de control, el mismo workflow despliega ese commit con el publicador y corre el smoke rápido. Un push nuevo espera su propia verificación; un commit que dejó de ser la punta de `main` no se publica. El workflow manual `Publicar el Worker` sigue disponible para ensayo o producción explícita y, desde local, con `cd cloudflare && npm run publicar:produccion`. Los envoltorios llaman a
`deploy.mjs`: selecciona archivos propios, no agrega todo el working tree.

1. Exige `main` y la referencia local `origin/main`. Si falta, ejecutar
   `git fetch origin` antes de reintentar; no supone cero commits pendientes.
2. Si hay staged previo, frena **sin modificarlo**. Revisarlo con
   `git diff --cached` y resolverlo por separado, o retirarlo con
   `git restore --staged -- "ruta"` (no borra el cambio del archivo).
3. Numera los archivos modificados, nuevos y borrados. Se escriben únicamente
   los números propios separados por espacios, por ejemplo `2 5`. Vacío cancela;
   no admite seleccionar todo con un comodín. Un renombre se presenta como baja
   y alta: seleccionar ambas. Se seleccionan archivos completos, no fragmentos.
4. Pide un mensaje convencional de una línea, por ejemplo
   `fix: corregir formulario`. Admite tildes, comillas y metacaracteres sin
   interpretarlos como comandos.
5. Prepara **sólo esa selección**, muestra el resumen y el diff staged completos,
   y pide confirmar con `S`. También lista los commits locales anteriores que el
   push publicaría; revisarlos antes de confirmar.
6. Materializa los bytes del árbol staged en una carpeta temporal, instala las
   dependencias de su propio lock con `npm ci --ignore-scripts --no-audit --no-fund
   --include=dev` y corre allí `npm run check --ignore-scripts`. No usa los cambios
   excluidos ni el `node_modules` local. Si falla, **no commitea ni sube**. Comprueba que rama,
   HEAD e index sigan siendo los revisados antes del commit. Si un hook altera
   el árbol del commit, lo deja local y no hace push.
7. Commit y `git push origin main:main`. El smoke se corre después de publicar
   el Worker, no después del push. Vacía los tokens heredados `GH_TOKEN` y `GITHUB_TOKEN` sólo en los
   procesos hijos para usar las credenciales guardadas.

Si se cancela o falla el check después de preparar la selección, queda staged
para inspección: el publicador no hace resets ni borra archivos. Revisar
`git diff --cached` y retirar cada ruta con `git restore --staged -- "ruta"`
antes de reintentar. Si falla el push, el commit queda local.

`check` examina exactamente el árbol seleccionado, incluidos los archivos sin
cambios de HEAD. La instalación aislada puede tardar varios minutos y requiere
conexión a npm; si los tests de secretos están presentes, prepara también su
Gitleaks fijado. No hereda `.env.local`, credenciales, hooks ni configuración
privada de Git/npm. Los hooks npm de instalación y pre/postcheck están desactivados.
Sólo permite caches de `node_modules`, `.next` y `tsconfig.tsbuildinfo`; si check
cambia, agrega o borra código versionable, cancela. El temporal se elimina tanto
al pasar como al fallar. Enlaces, submódulos y dependencias locales del lock no
están soportados: fallan cerrado, sin publicar. No editar ni preparar archivos en
paralelo durante la publicación: la comprobación detecta cambios entre etapas,
pero no es un bloqueo global para otros procesos Git. `origin/main` refleja el
último fetch, y un remoto adelantado puede rechazar el push sin perder el commit.

### 6 — Informe SEO

Baja los datos de Search Console con la service account de
`~/.gsc/service_account.json` (la misma del MCP `gsc`) y deja
`herramientas/vigilancia-logs/seo-ultimo.md` con lo que se puede medir:

- páginas cuyo CTR está por debajo de lo esperable **para su posición**, que es
  distinto de "las de CTR más bajo" (esas serían siempre las peor posicionadas y
  no habría nada que hacer al respecto);
- consultas entre la posición 4 y la 15, con la página que las recibe al lado;
- páginas que perdieron posición contra el período anterior;
- las URLs del sitemap que no están indexadas.

Las carreras que salieron de la oferta **quedan fuera del informe**: siguen
recibiendo tráfico y redirigen a la home, y está bien que así sea, pero si no se
filtran copan la lista (hoy la página con más clics del sitio es una de esas).
Para saber cuáles son lee la oferta vigente de la D1 de producción, así que
sigue sola los cambios de catálogo.

La ventana termina tres días antes de hoy a propósito: Search Console consolida
con dos o tres días de atraso y, si la ventana llegara hasta hoy, la comparación
contra el período anterior exageraría cualquier caída.

Opciones desde una terminal:

```
npm run seo -- --rapido     # saltea la inspección URL por URL (la parte lenta)
npm run seo -- --dias=7
```

El informe **no propone nada**: sólo mide. Las sugerencias las arma el agente
`estratega-seo` de Claude Code, que lo lee cuando se lo invoca. Es la misma
separación de siempre — bajar y contar sale gratis, interpretar es lo que cuesta.

### 8 — De dónde vienen los leads

Contesta una sola pregunta, la que aparece cuando el teléfono está callado: **¿no
está entrando nadie, o está entrando y se pierde en el camino?** Junta en una
pantalla las tres cosas que hoy viven en tres paneles distintos:

- **clics a WhatsApp** día por día, con el desglose por dispositivo, desde qué
  páginas se toca y **desde qué canal** —Google, Bing, ChatGPT, Gemini, otras
  IA, redes, directo o sin dato— (D1, tabla `whatsapp_clicks`);
- **las consultas que entraron de verdad** al formulario (D1, tabla `consultas`);
- **el tráfico que llega desde Google**, contra el período anterior (Search
  Console);
- **de dónde llegan las visitas** según Cloudflare Web Analytics: Google, Bing,
  IA, otros buscadores, redes y directo. Cloudflare redondea los orígenes con
  pocas visitas.

Y abajo el embudo: cuántas personas entraron, cuántas tocaron WhatsApp, cuántas
de ésas desde el móvil y cuántas dejaron el formulario.

**El número que se parece a un lead es el del móvil, no el total.** En una
computadora `wa.me` abre WhatsApp Web y quien no tenga la sesión iniciada se
queda en la pantalla de descarga: la mitad de los clics son de escritorio y de
ahí llegan pocos mensajes. Por eso el desglose por dispositivo está arriba y no
como un detalle al final.

Dos cosas que el informe avisa solo:

- **Los clics a WhatsApp se miden desde el 17/08/2026**, que es cuando se deployó
  la medición. Si la ventana empieza antes, los días anteriores figuran en cero
  y eso es ausencia de medición, no ausencia de gente.
- **Compara los envíos medidos contra las filas de la tabla.** El evento se
  dispara sólo cuando el POST respondió ok, así que si sobran eventos hubo
  envíos que el visitante dio por buenos y no se guardaron — que es lo que pasó
  el 23/08/2026 con las nueve columnas inexistentes. Antes de asustarse: una
  fila de prueba borrada a mano y un envío justo en el borde de la ventana dan
  la misma diferencia, y el aviso lo dice.

Las tres fuentes usan credenciales que ya están en la máquina: el acceso a la D1 por
wrangler, `CF_ANALYTICS_TOKEN` y la service account
de Search Console. **Si falta alguna, esa sección sale como no disponible y el
resto se muestra igual**; sólo sale con código 1 si no se pudo leer ninguna.

```
npm run leads              # últimos 14 días
npm run leads -- --dias=30
```

El tope son 62 días.

## Vigilancia automática (sin doble clic)

Los numerados son para usar a mano: abren una ventana y esperan una tecla
al terminar. Aparte de esos está `vigilancia.sh`, que es lo contrario — corre solo,
sin ventana, y devuelve el código de salida de verdad. Es el que usan las tareas
programadas:

| Tarea programada | Cuándo | Qué corre |
|---|---|---|
| `CAU - Vigilancia dependencias` | lunes 9:00 | `npm audit` |
| `CAU - Vigilancia produccion` | todos los días 9:15 | el smoke completo contra producción |
| `CAU - Vigilancia contenido` | lunes 9:30 | `npm run auditar` |
| `CAU - Vigilancia seo` | lunes 9:45 | `npm run seo` |

**Esto no gasta créditos de Claude.** Los cuatro chequeos son programas de Node
que no llaman a ningún modelo; corren gratis las veces que haga falta. Los agentes
de revisión entran después, a mano, y sólo cuando hay algo que interpretar.

El de SEO es el único que **deja algo aunque esté todo bien**: el informe de la
semana queda en `vigilancia-logs/seo-ultimo.md` para leerlo cuando haya ganas.
Sólo enciende el aviso del escritorio ante algo roto de verdad (una página que se
cayó del índice, una canónica que Google cambió, una caída fuerte de tráfico). Si
avisara por cada sugerencia, el aviso estaría prendido siempre y dejaría de
significar algo.

Cómo avisa: si un chequeo encuentra algo, aparece **`REVISAR-SITIO.txt` en el
escritorio** con el resumen, la ruta al log completo y qué agente pedirle a Claude
Code. El archivo se reconstruye entero en cada corrida a partir del estado de los
tres chequeos, así que **desaparece solo** cuando todos vuelven a dar limpio — no
hay que acordarse de borrarlo. Si no hay nada que reportar, no aparece nada.

Los logs quedan en `herramientas/vigilancia-logs/` (fuera de git) junto con
`estado.json`, que es lo que sostiene el borrado automático del aviso.

Dos decisiones que conviene conocer:

- **Sin internet no avisa, saltea.** Las tres tareas consultan la red, y una
  notebook arranca fuera de línea seguido. Antes de correr, resuelve un host
  neutral (`github.com`, no el dominio propio — si preguntara por el propio, una
  caída del sitio se confundiría con una caída de la conexión). Sin conexión deja
  constancia en el log y sale con 0.
- **`npm audit` se lee, no se obedece.** El código de salida es 1 ante cualquier
  vulnerabilidad, incluso una moderada en una devDependency, así que el aviso
  parsea el JSON y lista paquete, severidad y de qué se trata. La decisión de qué
  actualizar es del agente `auditor-dependencias`, que sabe que `npm audit fix`
  a veces propone downgrades peligrosos.

Para cambiar horarios o desactivarlas, buscar `CAU - Vigilancia` en el
Programador de tareas de Windows.

En Linux lo mismo va por cron (`crontab -e`), con la ruta absoluta del proyecto:

```cron
0  9 * * 1 cd /ruta/al/proyecto && herramientas/vigilancia.sh deps
15 9 * * * cd /ruta/al/proyecto && herramientas/vigilancia.sh smoke
30 9 * * 1 cd /ruta/al/proyecto && herramientas/vigilancia.sh contenido
45 9 * * 1 cd /ruta/al/proyecto && herramientas/vigilancia.sh seo
```

Cuidado con el `PATH` de cron, que es mínimo: si node está instalado con nvm o
fnm no lo va a encontrar y las tres tareas fallan sin decir por qué. La forma
más simple de zanjarlo es una línea `PATH=...` arriba del crontab, con el
resultado de `dirname $(which node)` incluido.

El aviso sale al escritorio en los dos sistemas: `vigilancia.mjs` resuelve la
carpeta real (`Desktop`, `Escritorio` o lo que declare XDG), no la hardcodea.

## Codex: las mismas skills

El proyecto se trabaja también desde Codex, que lee sus skills de
`~/.codex/skills` y no del repo. Para que no conteste distinto que Claude Code,
las seis de dominio se copian con:

```bash
node herramientas/sincronizar-skills.mjs            # copia
node herramientas/sincronizar-skills.mjs --listar   # sólo muestra a dónde iría
```

Son `bot_respuestas`, `cargar_carrera`, `cau_brand`, `cau_design_patterns`,
`piezas-para-el-publico` y `remotion` (el video institucional es trabajo del
CAU, aunque el proyecto de Remotion viva fuera del repo). Las generales (Next,
React, copywriting) no se copian: Codex trae las suyas. **Hay que volver a correrlo cada vez que se toca una de
esas seis**, o Codex sigue con la versión vieja.

La carpeta destino se llama como el `name` del frontmatter, no como la carpeta
de origen (`bot_respuestas` → `bot-respuestas`): Codex espera que coincidan, y
el script falla avisando si a una skill le falta `name` o `description`.

## Los MCP: los de Claude tienen que estar en Codex

Van en `~/.claude.json` (Claude, scope user) y en `~/.codex/config.toml`
(Codex), los dos fuera del repo y por máquina. Claude usa dos, **`gsc`** y
**`playwright`**, y los dos tienen que existir del lado de Codex; Codex además
trae los suyos (github, render, cloudflare, chrome-devtools, brave-search), que
no molestan.

Dos cosas que ya costaron un rato:

- **La credencial de Search Console es `~/.gsc/service_account.json`**, la del
  CAU. Es la única que ve `sc-domain:siglo21sur.com` (como Owner, que es lo que
  pide la URL Inspection API); de paso también ve `topykly.com`. Codex apuntaba
  a la service account de topykly, que no ve el sitio.
- **`searchconsole-mcp` no reemplaza a `gsc`.** El primero tiene 5 tools; el
  segundo ~25, entre ellas `batch_url_inspection` y `check_indexing_issues`, que
  son las que usa la campaña de indexación. Conviven porque los nombres de las
  tools no chocan.

## Mudarse a otra máquina

`git clone` trae el código, `CLAUDE.md`, las instrucciones de los agentes
(`~/.config/opencode/agents/`, fuera del repo) y las skills de `.claude/skills/`.
Lo que **no** trae es lo que está gitignoreado a propósito: las credenciales, la
memoria de Claude Code y las preferencias.

Para eso está `entorno.mjs`. En la máquina que ya funciona:

```bash
node herramientas/entorno.mjs exportar
```

Deja `entorno-cau.tar.gz` en el home — fuera del repo, porque adentro van las
credenciales del Worker y de la D1 y la service account de Search Console. **No subirlo a
ningún lado.** Del otro lado, con el repo ya clonado:

```bash
node herramientas/entorno.mjs importar --desde=~/entorno-cau.tar.gz
```

No pisa nada que ya exista salvo que se le pase `--forzar`. Lo importante que
resuelve solo: la memoria de Claude Code vive en una carpeta cuyo nombre sale de
la ruta del proyecto (`~/.claude/projects/<ruta con guiones>/memory`), así que la
de Windows no le sirve a Linux; el script la recalcula.

Lo que no se puede empaquetar porque es un login, lo lista al terminar:
`gh auth login` y el alta del MCP de Search
Console.

Tampoco viajan las skills de Codex: en la máquina nueva se reponen con
`node herramientas/sincronizar-skills.mjs`.

Lo que **tampoco** viaja, y hoy no tiene solución automática, es el material
comercial: `carreras/`, `ventas/` y `herramientas/ventas/`. Están gitignoradas
—el repo es público y ahí hay precios— y desde la reorganización del 08/08/2026
ya no son un repo aparte que se clone. Son ~600 MB (los videos de Teclab pesan
casi todo), así que hay que copiarlas a mano entre máquinas. La historia vieja
quedó archivada en `~/Desktop/historico-repo-ventas.git`.

Para prevenir la publicación de datos privados, antes de usar el publicador por
primera vez ejecutar `npm run secretos:instalar`. El control se realiza antes
del diff y también incluye commits pendientes. Ver
[publicación sin secretos](../docs/publicacion-sin-secretos.md).
