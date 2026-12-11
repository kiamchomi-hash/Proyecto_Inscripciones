# De donde salen los elementos, las animaciones y los bloques

Orden de consulta cuando hace falta un elemento y no hay uno obvio: primero lo
que ya esta en la maquina, despues lo que da Remotion, despues la web. Y en los
tres casos lo que se trae es **material**, no una pieza para pegar: ver
[buscar.md](../../remotion/references/buscar.md#como-se-usa-una-referencia).

## 1. UIverse local (offline, es la primera parada)

La biblioteca de piezas del usuario, en `~/Documentos/uiverse`: HTML + CSS, con sus
favoritas y las suyas propias. **Como se busca ahi lo fija la skill
`diseno-uiverse`**, que es la que manda: orden de consulta, indice, favoritas
primero. No repetir esos comandos aca. Lo que sigue es solo lo que cambia cuando
el destino es video.

**Si el video es de Siglo 21 o de Teclab no se recorre toda la biblioteca**:
solo las piezas que el usuario marco para esa casa en la galeria (clave `usos`
de `biblioteca/estado.json`), unas cien de las 453 de Mias. Las marcadas
«Ninguna» y las sin decidir no se miran. El comando que las lista y que hacer
si ahi no hay nada: `diseno-uiverse`, seccion «Si la pieza es de Siglo 21 o de
Teclab».

Cuando haya que bajar al catalogo abierto, para video sirven casi siempre tres
categorias, y no son las obvias:

- **`loaders`**: son cientos de animaciones puras —pulsos, ondas, orbitas,
  barridos, contadores—. Casi ninguna se usa como loader: se usan como el
  movimiento de fondo de una escena, un halo que respira, una barra que avanza.
- **`Patterns`**: texturas y tramas de fondo, que es lo que le saca a una escena
  el aspecto de degradado plano.
- **`Cards`**: bordes de gradiente, vidrio, halos. De ahi salio la tarjeta de la
  cifra de este proyecto.

**Transiciones y transformaciones:** empezar por las piezas propias de UIverse, categoría `Movimiento`. Hay empuje en profundidad, latigazo con estela, nombre y cifra que se transforman, relevo detrás de un divisor y salida con zoom e iris, guardadas el 26/09/2026 y verificadas el 30/09/2026. Si falta un mecanismo, buscar afuera y registrar cada referencia consultada con su enlace, incluso las descartadas.

### Como se adapta una pieza de UIverse a Remotion

Ninguna entra tal cual. Lo que hay que rehacer siempre:

| En la pieza | En Remotion |
|---|---|
| `@keyframes` + `animation` | el progreso sale del frame: `interpolate(frame, ...)`. Una animacion CSS corre en tiempo de pared y en el render sale congelada o parpadea |
| `:hover`, `:focus`, `:active` | no existen. Ese estado se dispara con el tiempo |
| `transition` | tampoco: no hay eventos, hay cuadros |
| tamanos en `px` pensados para una web | el cuadro es 1920x1080 y se mira de lejos: casi todo hay que multiplicarlo por 3 o 4 |
| colores del original | van a la paleta del proyecto |

Y queda **el credito en un comentario del CSS**, con autor y link, como hace
`.oferta-cifra-marco` en este proyecto: UIverse es MIT, pero la pieza la escribio
alguien.

## 2. Lo que ya trae Remotion

Antes de escribir una utilidad, ver si es un paquete oficial. La lista completa
esta en `remotion.dev/docs/api`; los que mas se usan:

- **`@remotion/transitions`** — `<TransitionSeries>` y presets de timing para
  pasar de una escena a otra.
- **`@remotion/shapes`** — `<Triangle>`, `<Star>`, `<Pie>`, `<Circle>`, tambien
  como funciones que devuelven el path (`makeStar()`).
- **`@remotion/paths`** — utilidades sobre paths SVG: largo, punto en el
  recorrido, recortar. Es lo que hace que un trazo se dibuje solo.
- **`@remotion/motion-blur`** — `<Trail>` y `<CameraMotionBlur>`.
- **`@remotion/google-fonts`** — fuentes sin archivos ni `@font-face`.
- **`@remotion/layout-utils`** — medir texto de verdad (`measureText`, `fitText`)
  en vez de estimar el ancho con una constante.

Tambien hay paquetes para lottie, gif, noise, three y skia: confirmar el nombre
y la API en la doc antes de instalarlos.

## 3. Bloques y ejemplos hechos en Remotion

Cuando lo que falta es un bloque entero (un contador, un mapa, un texto que se
transforma), ya existe hecho:

- **Librerias de componentes**: Remocn (`remocn.dev`), RemotionUI
  (`remotionui.com`), Onda (`onda.video`), snapcn (`snapcn.dev`), Remotion Bits
  (`remotion-bits.dev`), ClippKit (`clippkit.com`).
- **Ejemplos oficiales**, uno por tecnica, en `github.com/remotion-dev`:
  `typewriter`, `morph-text` (texto que se transforma), `3d-text`, `d3-example`,
  `anime-example`, `remotion-gl-transitions`, `mapbox-example`,
  `video-with-jump-cuts`.
- **Plantillas**: audiogram, music-visualization, three, skia.
- **Showcase** (`remotion.dev/showcase`) para ver que se puede hacer, y el
  **Discord** cuando algo no cierra.

## Objetos 3D e isométricos

Un objeto (un joystick, una notebook, un casco) no se modela ni se dibuja desde
cero: se busca uno con licencia libre y se adapta. Regla del 28/11/2026.

- **Poly Pizza** (`poly.pizza/search/<término>`): miles de modelos low poly en
  CC0 y CC-BY, con la licencia en la página de cada uno. El `.glb` se baja de
  `static.poly.pizza/<uuid>.glb` (el uuid está en la miniatura).
- **Kenney** (`kenney.nl`) y **Quaternius** (`quaternius.com`): paquetes CC0,
  con estilo coherente entre piezas.
- **fun-isometric** (`skills.klvn.dev/fun-isometric`, MIT): íconos isométricos
  animados que ya están en el reel de carreras (`public/iso/`). Tiene pocas
  figuras (carpeta, monedas, calendario, auriculares…); no trae joystick.
- **Licencia y crédito**: se propone con su link antes de bajarlo; el autor, la
  licencia y el link van en un comentario del código, y si es CC-BY el crédito
  también va en la publicación. Se evitan los diseños de marca reconocibles
  (controles de Xbox o de GameCube, por ejemplo).

Cómo se adapta, probado en `teclab-carreras/src/comparacion-3d/`:

- **Recolorear por nombre de material**: los modelos de Poly Pizza vienen
  separados por pieza (`Controller`, `Button Colour`…); un mapa nombre → color
  de la casa reemplaza los materiales sin tocar la geometría.
- **Normalizar**: centrar con la caja que lo contiene y escalar a un ancho fijo,
  así todos los objetos de la serie miden lo mismo en cuadro.
- **Orientación**: cada modelo viene con otra; se corrige con un still antes de
  animar.
- **Three.js en Remotion**: `useGLTF(staticFile(...))` dentro de
  `<ThreeCanvas>`. El `SuspenseLoader` de `@remotion/three` ya espera la
  carga. El still sale con `--gl=angle`.
- **Isométrico** sale del mismo modelo: cámara ortográfica en (10, 10, 10) y
  `meshToonMaterial`.
- **Blender** (5.3, instalado aparte): importa el mismo `.glb` por script y
  exporta PNG con alfa, que Remotion lee cuadro a cuadro. Con Cycles por CPU
  tarda unos 25 s por cuadro a 580 px (una hora para 5 s); en Three.js, el
  mismo tramo tarda minutos.

## 4. Fuera de Remotion

- **Codrops** (`tympanus.net/codrops`): demos de efectos con su artículo. Es la
  mejor fuente para entender *como* se hace un efecto, no solo para verlo.
- **CodePen**: buscar por efecto (`text reveal`, `grid distortion`).
- **Animista** (`animista.net`): generador de animaciones CSS. Sirve como
  catalogo de gestos aunque despues se reescriba en frames.
- **easings.net**: las curvas con su formula, para elegir con criterio en vez de
  poner `easeInOut` en todo.
- **LottieFiles**: animaciones vectoriales listas, si el proyecto tiene lottie.

## 5. Y si no aparece nada

Entonces se inventa, que es la parte que vale, pero sólo para gráfica de sistema,
nunca un objeto (ver «Objetos 3D e isométricos»): un elemento propio armado con lo
que ya tiene el proyecto (una regla, un halo, una luz que recorre, un numeral
como marca de agua). Ver [buscar.md](../../remotion/references/buscar.md#experimentar) — la busqueda es
para no arrancar de cero, no para terminar copiando.
