---
name: remotion
description: Trabajar video programático con Remotion (React que se renderiza a mp4) - armar o ajustar una composición, animar una escena, resolver tiempos y transiciones, sacar stills para revisar un cuadro, montar música o locución, sacar la versión vertical para redes, renderizar, y diagnosticar parpadeos, cuadros en blanco o renders que fallan. Un video nuevo se arma en siete pasos, y cada uno se muestra y espera la aprobación del usuario antes de seguir - guion y montaje, fondo, imágenes y elementos, tipografía, movimiento, audio, cohesión y entrega. Es la entrada: lo específico está en las subskills video-objetos, video-texto, video-movimiento, video-entrega, locucion y pista-musical. Usar ante cualquier pedido que mencione Remotion, una composición, una escena o "parte" de un video, un guion de video, un render, o cuando se pida ver cómo quedó una animación. Incluye la regla de buscar la documentación y referencias visuales reales en internet en vez de resolver de memoria.
---

# Remotion

Video como función del tiempo: cada cuadro es un render de React con
`useCurrentFrame()`. Todo lo que se anima es una interpolación de ese número.

Todo lo de acá sale de una sola idea, la misma que en los folletos
(`lienzo-de-diseno`): **el video se construye por capas que el usuario aprueba
de a una, y cada decisión estética sale de algo real, no de la memoria.**

Y una advertencia sobre esta skill misma: **fija el piso, no el techo.** Que
algo no esté escrito acá no autoriza a entregarlo sin eso. Un video que cumple
todos los puntos y aun así no tiene nada para mirar, o llena el cuadro con texto,
está mal entregado.

## Qué tipo de pedido es

| Pedido | Cómo se trabaja |
|---|---|
| Un video o una pieza nueva, o rehacer una escena desde cero | Los siete pasos, uno por vez (abajo) |
| Un ajuste puntual en una escena que ya existe («subí el titular», «que dure menos») | Directo: still o hoja de contactos de lo tocado, se manda y se espera el sí antes del render final. Sin pasos |
| Un render o una versión de algo ya aprobado | Directo, pero con la hoja primero (ver `video-entrega`): [render.md](../video-entrega/references/render.md) |
| Algo se rompe (parpadeo, cuadro en blanco, timeout) | Directo: el diagnóstico de [render.md](../video-entrega/references/render.md#diagnostico) |
| «Tengo un video hecho en render» | Es una referencia estética para otra pieza, no un mp4 para embeber: se miran sus stills y su CSS |

Qué proyectos existen, dónde están y sus comandos:
[references/proyectos.md](references/proyectos.md). **Sin git no hay cómo volver
atrás**: antes de una reescritura grande, copiar el archivo a `respaldo/`.

## Subskills: qué cargar según lo que se toca

Esta skill es la entrada: el proceso, la marca y las reglas que valen siempre.
Lo específico vive en subskills chicas, que se cargan cuando se toca su tema:

| Si se toca... | Subskill |
|---|---|
| Fotos, objetos, 3D, dispositivos (celular, notebook), íconos, logos | [video-objetos](../video-objetos/SKILL.md) |
| Títulos, tipografía, resaltadores, palabras clave, centrado del texto | `video-texto` |
| Entradas, transiciones, ritmo, giros, un objeto que viaja entre bloques | `video-movimiento` |
| Guion para voz, ElevenLabs, pronunciación | `locucion` |
| Música propia | [pista-musical](../pista-musical/SKILL.md) |
| Stills, hojas, ojeadas, render final, entrega, app «Videos pendientes» | `video-entrega` |
| Zonas seguras de Instagram, render final en HD, portada, texto del posteo, subtítulos | `publicar-reel` |
| Reels verticales de una casa (gancho, carreras, CTA) | `reels` |

## Siete pasos, uno por vez

| Paso | Qué se agrega | Qué todavía no entra |
|---|---|---|
| 1. Guion y montaje | la lista de bloques con su duración, y en cada uno las cajas de lo que va a ir, con su rótulo («Titular», «Foto de la sede») | fondo final, imágenes, texto real, movimiento |
| 2. Fondo | la base de color y la atmósfera encima (líneas, halos, trama, grilla), **una sola vez para todo el bloque** | imágenes, texto, logo |
| 3. Imágenes y elementos | fotos, video, ilustraciones, SVG con volumen, piezas de UIverse, gráfica de los márgenes, logo | texto real |
| 4. Tipografía | el texto real, con su escala, su jerarquía y el cuerpo calculado | elementos nuevos |
| 5. Movimiento | entradas, escalonado, recorridos de cámara y transiciones | audio |
| 6. Audio | música, locución, mezcla y cortes contra el audio | elementos nuevos |
| 7. Cohesión y entrega | nada nuevo: se ajusta lo que hay, se revisa y se renderiza | — |

**Del 1 al 4 todo se juzga quieto**, en el cuadro de póster de cada bloque (el
instante en que ya entró todo lo de la escena). El movimiento recién entra en el
5: animar una escena cuyo fondo todavía no está aprobado es animar dos veces.

Cómo se avanza:

- **Un paso por mensaje, y ahí se frena.** Se arma el paso, se mira (ver «Cómo
  se muestra cada paso»), se manda y se espera. No se adelanta el siguiente
  «para ganar tiempo» ni se muestran dos pasos juntos.
- **Sólo un sí explícito aprueba** («dale», «va», «aprobado», «seguí»). Un
  comentario o una pregunta no es aprobación: se responde, se corrige si hace
  falta, se vuelve a mostrar y se sigue en el mismo paso.
- **Si lo desaprueba, se rehace el mismo paso** con lo que dijo. Si no queda
  claro qué no le gusta, una pregunta concreta, no un cuestionario.
- **Cada paso arranca con seis variantes, nunca con una sola.** Van realmente
  distintas en una misma hoja, para que elija viendo. Una vez que elige, se
  itera sobre la elegida; un rechazo se corrige sobre esa, no vuelve a abrir
  las seis salvo que lo pida.
- **Las seis variantes.** Tres armadas con el método de la skill y tres más,
  cada una con su rótulo en la hoja:
  1. **Fuera de UIverse**: no usa ninguna pieza, color ni efecto de la
     biblioteca local de UIverse. Sale de referencias reales externas.
  2. **Creativa**: un camino propio, sin partir de referencias ni de UIverse;
     lo que Claude haría si la decisión fuera suya.
  3. **Marketing**: pensada sólo para convertir. El mensaje y la acción
     principal llegan en los primeros segundos, el beneficio antes que la
     descripción, y se entiende sin sonido. Respeta los pisos de
     `piezas-para-el-publico`.

  La regla de «los colores salen de las piezas de UIverse» no aplica a la 1 ni
  a la 2.
- **Todo lo rechazado va al `HISTORIAL-DESCARTES.md` del proyecto** en el
  momento (ver «Lo descartado no se vuelve a proponer»).
- **Lo aprobado queda congelado.** Si un paso posterior necesita tocar una capa
  ya aprobada —el titular no entra en su caja, la locución pide más tiempo—, se
  dice y se pregunta antes de cambiarla.
- **El mensaje de cada paso es corto**: la imagen, qué se hizo en dos o tres
  líneas y de dónde salió (qué pieza de UIverse, qué foto, qué referencia). Sin
  resumen de lo anterior ni adelanto de lo que viene.
- **Si hay versión horizontal y vertical**, cada paso se hace en las dos a la
  vez y se muestran juntas: la vertical no es la horizontal reescalada
  ([references/oficio.md](references/oficio.md#vertical-y-redes)).
- **El código vive en el proyecto** (`contenidos/<casa>/remotion/<proyecto>/`);
  **las capturas, hojas y variantes de cada paso, en
  `contenidos/<casa>/en-curso/AAAA-MM-DD-<pieza>/`**, que se crea antes del
  paso 1, numeradas (`paso-1-montaje.png`, `paso-2-fondo.png`…) para poder volver
  a mirar lo aprobado. Es la misma composición la que crece, no una nueva por
  paso.

## Antes del paso 1: el encargo

Esto no se muestra ni se aprueba. Se reúne, y si falta algo se pregunta ahora,
que es el único momento en que se pregunta antes de mostrar:

- **Casa** (Siglo 21, Teclab, Identidad Argentina, o el CAU si es general),
  **formato** (1920x1080, 1080x1920, los dos) y **dónde se va a ver**: una
  pantalla de sala a tres metros y un celular a 30 cm sin sonido no comparten
  ni un cuerpo tipográfico ([references/oficio.md](references/oficio.md#legibilidad)).
- **Qué tiene que decir y a quién**, con los datos reales, y **cuánto dura**.
  **Los datos salen de las fuentes** —el sitio, la base (`npm run db`),
  `cau_brand`— o del usuario, **nunca de un video anterior**: uno de agosto
  puede tener un horario que ya cambió. Si una fuente y el usuario no coinciden,
  se pregunta.
- **Si hay locución, el archivo existe antes del paso 1**: la duración la manda
  el audio, y se mide antes de escribir los bloques.
- **Piezas anteriores, ninguna salvo que el usuario lo pida** (ni las
  aprobadas); sí **el `HISTORIAL-DESCARTES.md`** del proyecto si lo hay (ver
  «Piezas anteriores»).
- Si es del CAU, leer `cau_brand`, `cau_design_patterns` y
  `piezas-para-el-publico`.
- **Sacar la lista de UIverse una sola vez** (ver «De dónde sale cada
  decisión»). Cada paso la filtra después por sus propias etiquetas.
- **Listar qué material visual pide el caso** (paso 3) y buscarlo ya: si falta
  una foto o un video, conviene saberlo antes de armar el montaje.

## Paso 1: guion y montaje

La columna vertebral del video: cuántos bloques, cuánto dura cada uno, en qué
orden, y dentro de cada uno dónde cae cada cosa. Es el plano de obra y se juzga
como tal.

- **La lista de bloques se escribe en un solo archivo de guion** (id,
  componente, duración, transición de salida), con los tiempos en segundos por
  `fps`. Cómo se estructura: [references/proyectos.md](references/proyectos.md#cómo-se-estructura-un-proyecto-que-crece).
- **Cuánto dura un bloque**: si hay locución, lo que dura su frase; si no, el
  tiempo de leer la placa en voz alta, más aire
  ([references/oficio.md](references/oficio.md#tiempos)).
- **Cada bloque, sobre un fondo neutro, con sus cajas rotuladas** («Titular»,
  «Dato», «Foto de la sede», «Logo»): el rótulo chico y en gris, con la clase
  `.rotulo-guia`, para que no se confunda con texto del video. En el paso 3 se
  van los de las cajas que reciben imagen, y en el 4 los que quedan.
- **Las cajas se miden para el contenido real**: un titular de tres palabras no
  necesita medio cuadro, y cinco carreras no entran en una caja pensada para
  tres.
- **Las alturas se anclan, no se centran**, para que entre bloque y bloque los
  elementos no salten ([references/oficio.md](references/oficio.md#composicion)).
- **Los primeros dos segundos**, en redes, arrancan por lo que se ve, no por el
  sello.
- **La marca es una decisión del video, no un casillero fijo.** Se decide acá,
  mirando el caso, y se dice en el mensaje con el motivo, en una línea: si va el
  logo, en qué bloques y con cuánto peso. En piezas de otra casa, la sede se
  marca con el logo del CAU en blanco y no con el texto «CAU Villa Lugano».
  **Excepción: los reels de carreras de Teclab van sin logo del CAU** (pedido
  del usuario, 29/11/2026); el contacto es el WhatsApp.
- **Se muestra**: la lista de bloques con su duración y una hoja con el cuadro de
  póster de cada uno.

## Paso 2: el fondo

Todo lo que está detrás del contenido, en dos capas: la **base** (color o
degradado de la paleta) y la **atmósfera** encima —líneas, halos, grilla, trama,
ruido, gráfica anclada a los bordes—, para que ningún bloque quede plano.

- Sale de la paleta de la casa (ver «La marca»); no se inventa un color.
- **Se monta una vez para todo el tramo**, no adentro de cada placa: si entra con
  cada una, parpadea en cada corte.
- **La atmósfera se arma sabiendo dónde cae el contenido** (el paso 1 ya lo
  dice): más presente en los bordes y en lo que queda libre, más suave donde van
  el titular o la foto.
- **Texto sobre foto no se sostiene apagando la foto entera**: eso vuelve a todas
  las escenas la misma textura. Se sostiene con un velo con forma, y se prepara
  acá.
- Blancos y negros puros no: cremas y negros teñidos hacia la paleta.
- Etiquetas para filtrar la lista de UIverse: `fondo`, `aurora`, `líneas`,
  `halo`, `patrón`, `textura`, `trama`, `grilla`, `ruido`, `degradado`.
  Para video se suman las `loaders` del catálogo abierto, que casi nunca son
  loaders: son el movimiento de fondo de una escena
  ([elementos.md](../video-objetos/references/elementos.md)).

## Paso 3: imágenes y elementos

Adentro de las cajas aprobadas entra todo lo que se mira y no se lee: fotos,
video, ilustraciones, objetos, dispositivos, íconos y logo. Todavía sin texto
real. **El detalle está en la subskill `video-objetos`**: de dónde sale cada
elemento, 3D de licencia libre, dispositivos creados y pantallas que se usan
solas.

## Paso 4: la tipografía

Recién acá entra el texto, escrito de verdad y con los datos reales. **El
detalle está en la subskill `video-texto`**: escala, títulos palabra por
palabra, resaltador que barre y centrado.

## Paso 5: el movimiento

Todo lo que estaba quieto empieza a moverse. **El detalle está en la subskill
`video-movimiento`**: entradas, transiciones, ritmo, objetos que siguen vivos
entre bloques y cómo evitar los huecos. Se muestra con la hoja de contactos y
un mp4 de ojeada (`video-entrega`).

## Paso 6: el audio

Música, locución y efectos, montados con `<Audio>` y medidos con su duración
real ([references/api.md](references/api.md)).

- **Si hay locución, ya mandó en el paso 1.** Acá se ajusta la mezcla: la música
  baja debajo de la voz y los cortes caen donde el audio respira.
- **Lo que se dice también tiene que estar escrito** si el video va a redes, que
  se mira sin sonido.
- La composición no puede durar menos que el audio, o se corta antes del final.
- **Se muestra con el mp4 de ojeada con sonido**, que es lo único que sirve acá.
- **La voz**: guion, elección de voz, cómo escribir cada palabra y cómo cortar
  y montar, en la skill `locucion`. **La música propia**, en `pista-musical`.
- **El final no se apaga**: nada de fundido a negro ni de música que se corta.
  La música resuelve en la tónica sobre un tiempo fuerte y se deja sonar, y la
  última pantalla dura lo suficiente (10 s en el reel de Videojuegos).

## Paso 7: cohesión y entrega

No entra nada nuevo: se mira el video entero, se revisa y se renderiza. **El
detalle, y cómo se muestra cada paso (stills, hojas, ojeadas, render final y
la app «Videos pendientes»), está en la subskill `video-entrega`.** Lo
central: mirado de verdad, no imaginado; todo render en baja calidad salvo que
se pida; antes de un render, la hoja.

## Cómo se trabaja adentro de un paso

Un paso no es una entrega: son varias vueltas cortas con el usuario.

- **Medir, no mirar.** Dónde corta cada línea, si una cifra se pasa de su caja,
  cuánto dura de verdad el audio. La imagen muestra que algo está corrido; la
  medición dice cuánto. `@remotion/layout-utils` mide texto de verdad.
- **Mostrar el recorte de lo que se tocó**, no el cuadro entero, cuando el
  cambio es un detalle.
- **Las variantes se registran como composiciones aparte**, con otras props, y
  se comparan en una hoja con las seis al lado. La escena no se toca hasta
  que el usuario elige, y la variante que pierde se borra en el momento.
- **Los colores y los efectos salen de las piezas, no del ojo.** Si el usuario
  rechaza dos elegidos a criterio propio, el tercero se busca en sus piezas de
  UIverse y se dice de cuál sale.
- **Cada arreglo se cuenta con su motivo, en una línea.** «Lo bajé a 1,15 s
  porque a 0,6 el destello se leía como un error de render» vale; «quedó mejor»
  no.

Si el usuario pide un detalle de un paso posterior, se hace y se sigue en el paso
en curso. No reemplaza la revisión del paso 7, que se hace igual, completa.

## Lo que vale en todos los pasos

### Reglas técnicas que no se negocian

- **Todo cuadro es una función pura del frame.** Remotion renderiza cuadros en
  paralelo en pestañas que no comparten estado: `Math.random()`, `Date.now()` o
  cualquier estado que avance solo producen parpadeo. Para azar va `random(seed)`
  de Remotion, que es determinista.
- **Adentro de una `<Sequence>` el frame vuelve a cero.** Es la causa número uno
  de «la animación se reinicia en cada corte». Cuando algo tiene que seguir el
  reloj del video entero, se le pasa el segundo absoluto por prop.
- **Los tiempos se escriben en segundos y se multiplican por `fps`**, nunca en
  frames a mano. Un número de frame copiado queda viejo al primer reajuste.
- **Nada de assets que Remotion no sepa esperar**: van `<Img>`, `<Video>`,
  `<OffthreadVideo>`, `<Audio>` y `staticFile()`, no `<img>` pelado ni
  `background-image`. Datos o fuentes externas, con `delayRender()` /
  `continueRender()`.
- **Nunca una API de Remotion de memoria**: cambia entre versiones. `npm ls
  remotion` y la doc ([references/api.md](references/api.md),
  [references/buscar.md](references/buscar.md#duda-tecnica)).

### Lo descartado no se vuelve a proponer

Cada proyecto lleva un `HISTORIAL-DESCARTES.md` en su raíz: qué se probó, qué se
rechazó, por qué, y cuál es la decisión vigente. **Se lee antes de proponer
nada**, y lo que está ahí no se vuelve a ofrecer salvo que el usuario lo pida.

Se escribe **en el momento del rechazo**, no al final: una línea por prueba con
el motivo que dio el usuario («se percibieron infantiles»), y si algo gustó pero
no era para ese lugar, se anota como recurso reutilizable con dónde quedó la
prueba. Si el proyecto no tiene el archivo, se crea con el primer descarte.

### De dónde sale cada decisión

De memoria siempre sale lo mismo: un degradado violeta, un texto que entra con
fade y escala, una cortina de persianas. Eso es el promedio de todo, que es
exactamente lo que no queremos. Cada paso se apoya en algo real, y el mensaje
dice en qué.

**Se empieza por lo propio y no se saltea.** Si el video es de Siglo 21 o de
Teclab, lo propio son las piezas que el usuario marcó para esa casa en la
galería (clave `usos` de `biblioteca/estado.json`), no toda la biblioteca. Cómo
se saca la lista: `diseno-uiverse`, sección «Si la pieza es de Siglo 21 o de
Teclab». **Se busca por etiquetas, no por el nombre de la carpeta.**

Después, las fuentes de afuera y los paquetes de Remotion:
[elementos.md](../video-objetos/references/elementos.md) y
[references/buscar.md](references/buscar.md). Lo que se trae es **material, no
una plantilla**: de una referencia se toma el mecanismo —y en video el mecanismo
es temporal: «el título entra después del fondo y por eso se lee»—, no la forma.
Los cuerpos y los tiempos de una referencia no se copian nunca.

Decí de dónde salió cada decisión. «El barrido de luz de <link>, más corto y sin
rebote» es una elección; «una transición dinámica» es una corazonada.

### Piezas anteriores

**Ninguna pieza anterior se toma como referencia hasta que el usuario lo
pida**, ni siquiera las aprobadas: ni videos ni folletos. Una pieza nueva no
tiene que parecerse a la anterior por ser de la misma casa o del mismo tema.
El 25/09/2026 el fondo del video de clases de apoyo salió calcado del folleto
aprobado de Computación y el usuario lo rechazó: no lo había pedido. Del
proyecto sólo se lee el `HISTORIAL-DESCARTES.md`, que dice qué no volver a
proponer. **La regla es para piezas ya hechas, no para el UIverse local**, que
sigue siendo la primera fuente de cada paso (ver «De dónde sale cada decisión»).

Cuando el usuario sí pide mirar piezas anteriores, **las únicas que se miran
están en `contenidos/<casa>/aprobados/`**: los de su casa si es de una sola,
los de las cuatro (`cau`, `siglo21`, `teclab`, `identidad`) si es general o del
CAU como sede. Un video general es del CAU y se guarda en `cau/`. Las
composiciones que hay en un proyecto y nadie aprobó —los shorts sueltos, las
variantes, lo de `out/`— son borradores y no se toman como referencia de nada.
De una pieza aprobada se toma el mecanismo, no la forma.

### La marca

- **Paleta**: la de la casa, sin mezclar. Siglo 21 en el verde del sitio,
  Teclab cian `#2ee7d7` en Tecnología y violeta `#8e2cf2` en Gestión, Identidad
  Argentina azul `#0090C1` con amarillo `#F1CF1C`. El CAU, `cau_brand`.
- **Tipografía**: la de las piezas, que ya está resuelta — titulares en Inter
  900 con tracking cerrado (-0.03 a -0.045em) y texto en Inter 400/600, vía
  `@remotion/google-fonts`. **Unbounded está vetada**, aunque el sitio la
  cargue. Si un titular va en caja alta, el tracking va apenas positivo: en
  caja alta el negativo pega las letras. Una display distinta se propone en el
  paso 4 antes de aplicarla.
- La marca cierra paleta y tipografía, **no la búsqueda**: composición,
  movimiento y recursos siguen saliendo de las piezas marcadas para esa casa.

### Lo que se ve en pantalla

Sólo lo que le sirve a quien mira (skill `piezas-para-el-publico`). El
pendiente, el criterio de armado, la fuente del dato y cualquier nota de trabajo
van en un comentario del código o en el mensaje al usuario, **nunca en los datos
que se renderizan**.

### Cerrar el trabajo deja los enlaces

Un trabajo que consultó algo deja `referencias/AAAA-MM-DD-<tema>.md` en el
proyecto de video con **los links que se usaron**, uno por línea, incluidos los
mirados y descartados. Es para que el usuario los abra y se guarde en su UIverse
lo que le guste. Se agrega al archivo del día si ya existe, y un ajuste puntual
sin consultas no crea archivo. Formato:
[references/buscar.md](references/buscar.md#el-archivo-de-fuentes).

## Criterios que salieron del reel de Videojuegos (28-30/11/2026)

Lo aprendido iterando con el usuario, con el detalle y los porqués en
[references/aprendizajes.md](references/aprendizajes.md). Lo más importante:

- **Que el usuario no tenga que pedir ver**: cada video terminado se le pasa en el
  chat (mp4 y WebP animado, que es lo que se ve en OpenCode Desktop), **sin abrir
  ventanas** ni la app «Videos pendientes» (pedido del 5/12/2026; detalle en
  `video-entrega`).
- **No cambiar lo que no se pidió.** Sacar un elemento por interpretar un pedido
  ambiguo («más sin forma» no era «sacá los círculos») cuesta más que preguntar.
- **Después de tres rechazos seguidos del mismo elemento, se frena** y se
  pregunta qué busca, con opciones concretas, en vez de probar un cuarto.
- **Un eje central para todo el video**: títulos, tarjetas y logos centrados.
- **Cada bloque con su atmósfera**, distinta de la del bloque vecino.
- **Nada de vidrio translúcido (glassmorphism)** ni de títulos sueltos en una caja.
- **Objetos 3D de licencia libre, nunca modelados desde cero** (excepción expositiva: [video-objetos](../video-objetos/SKILL.md)); decorativos,
  sueltos en los bordes, inclinados y **completos dentro de la pantalla**.
- **Resaltador que barre**: dos capas de texto, la oscura recortada con el mismo `clipPath` que el fondo; la regla y el código, en `video-texto`.

## Referencias

- [references/proyectos.md](references/proyectos.md): qué proyectos hay, el mapa del institucional y cómo se estructura uno que crece.
- [references/oficio.md](references/oficio.md): legibilidad, tiempos, composición, vertical, movimiento y zonas vacías.
- [references/buscar.md](references/buscar.md): cómo se usa una referencia, cómo se experimenta y el archivo de fuentes.
- [references/api.md](references/api.md): la API, lo que cambia entre versiones y el audio.
- [references/aprendizajes.md](references/aprendizajes.md): los criterios del reel de Videojuegos, con medidas y lo descartado.
