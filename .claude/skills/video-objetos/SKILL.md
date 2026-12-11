---
name: video-objetos
description: Imágenes, objetos y dispositivos en video con Remotion - de dónde sale cada elemento (UIverse local, paquetes de Remotion, modelos 3D de licencia libre), cómo se adapta, cómo se arman un celular o una notebook creíbles con pantallas que se usan solas (toque, apertura de app), íconos y logos, y los problemas de three.js en render. Usar en el paso 3 de un video y siempre que se pida un objeto, un dispositivo, un ícono, un logo o un 3D, o cuando algo «no parece un celular», «está mal hecho» o «no queda bien». Es una subskill de remotion.
---

# Objetos, imágenes y dispositivos en video

Subskill de `remotion`: el proceso, la marca y las reglas técnicas están ahí.

## El paso 3: imágenes y elementos

Adentro de las cajas aprobadas entra todo lo que se mira y no se lee: fotos,
video, ilustraciones, piezas de UIverse, íconos, el logo, y la gráfica de
sistema de los márgenes. Todavía sin texto real.

**El error más caro no es elegir mal una fuente: es un video que no tiene nada
para mirar.** Placas de color con texto encima no son material visual. La
pregunta es «¿qué le muestro a quien mira esto?», y se responde leyendo el caso
aunque el pedido no lo diga.

- **Primero el repo y el proyecto**: `public/imagenes/` del sitio (la sede, las
  carreras, las materias) y el `public/` del proyecto de video.
- **Después UIverse**, la lista del encargo filtrada por lo que pida el caso, y
  los paquetes y bloques de Remotion: [references/elementos.md](references/elementos.md).
  Ninguna pieza de UIverse entra tal cual: sus `@keyframes`, `:hover` y
  `transition` se rehacen en frames.
- **Objetos, 3D e isométricos: nunca desde cero.** Se parte de un modelo o
  ilustración con licencia libre (CC0, CC-BY, MIT) y se modifica sobre eso:
  colores de la casa, encuadre y movimiento. El 28/11/2026 un joystick armado
  con primitivas se rechazó entero («no inventes»). Fuentes y cómo se adapta:
  [references/elementos.md](references/elementos.md#objetos-3d-e-isométricos).
- **Si no está, se dibuja** sólo la gráfica de sistema (reglas, halos, trazas),
  en SVG; un objeto reconocible no se dibuja.
- **De internet, con permiso**: se propone con su link y su licencia antes de
  bajarlo, y el crédito va en un comentario del código.
- **Logos y marcas se calcan, no se dibujan** (skill `calcar-imagenes`), y se
  usa el oficial que ya exista en el proyecto.
- **Las zonas que quedaron vacías se llenan con gráfica**, no esperando al
  texto, anclada a los bordes y nunca sobre la cara del sujeto
  ([references/oficio.md](../remotion/references/oficio.md#zonas-vacias)).
- **Las decoraciones salen del kit de la casa** (`src/kit/` del proyecto):
  cuatro o cinco elementos aprobados una vez y reusados. No se inventa una por
  escena; una nueva entra al kit con el sí del usuario, y tiene que poder decir
  para qué está. Si la casa todavía no tiene kit, armarlo es la primera tarea
  de este paso.
- **Se elige por lo que el video necesita, no por lo que hay**, y las fotos que
  van a tener travelling no pueden tener al sujeto contra el borde de arriba.
- Un solo lenguaje óptico: la misma luz en todos los elementos, el mismo trazo
  en todos los íconos. Íconos en SVG, nunca emojis.


## 3D que explica: receta

Si el 3D tiene que mostrar una acción (probar, automatizar, reportar, una falla en
un celular), no es decoración: seguir
[references/receta-3d-expositivo.md](references/receta-3d-expositivo.md), con su
[ejemplo probado](references/escena-expositiva.jsx). Es la excepción a «nunca desde
cero» para diagramas, interfaces, dispositivos e insignias propias, que se proponen
como tales y esperan el sí.

## Si el objeto 3D todavía no existe: boceto de líneas

Pedido del usuario (reel de Comercio Electrónico, 3/12/2026): **no se frena el video
por un objeto que falta.** En su lugar va un **dibujo provisorio de líneas** («palitos»):
un SVG de trazos finos claros, en el lugar, el tamaño y la inclinación que tendrá el
modelo, con la misma flotación y el mismo apoyo (órbita, pedestal). Así se aprueban
montaje, elementos y movimiento sin esperar el 3D, y después se reemplaza el boceto
por el modelo sin tocar la composición.

- En el paso 1 va dentro de su caja, con el rótulo «3D · <objeto>»; en los pasos
  siguientes, sin caja.
- Los bocetos viven en un solo diccionario (`BOCETOS` en
  `reel-comercio/montaje.jsx`), y el componente que pone el objeto elige modelo o
  boceto según exista (`REALES` en `reel-comercio/elementos.jsx`).
- En el mensaje se dice qué objetos siguen en boceto. Antes de modelar uno, buscar
  si ya existe en `contenidos/teclab/en-curso/2026-12-01-objetos-isotipos/` y en
  `public/*/modelos/`.

## Objetos 3D: lo aprendido

- Fuentes: Poly Pizza (CC-BY, crédito en la publicación), Kenney (CC0),
  la carpeta `isometricos` de la biblioteca local de UIverse (CC0, minutechreview/3d-icons).
- Un modelo low poly se **pule en Blender por script** (`blender/pulir-control.py`):
  subdividir el cuerpo, reemplazar botones por cilindros de 64 lados con bisel,
  la cruceta por una cruz extruida. Reforzar bordes antes de subdividir devolvió
  las facetas: no sirve.
- Al importar con three.js, los nombres de malla cambian («Y-Button.001» →
  «Y-Button001»): comparar sin signos.
- Varios objetos en un cuadro: **igualar su superficie visible** midiéndola en un
  render (`variantes/medir.jsx`), no a ojo.
- Movimiento de un objeto protagonista: **como ítem de videojuego**, sube y
  baja parejo (ciclo de ~2,6 s), sin balanceo.
- **Un 3D rasterizado al tamaño final sale con escalones.** Si el renderer no
  hace antialiasing por sí mismo (OSMesa, un rasterizador propio), se dibuja a
  **4× la resolución del cuadro** y se baja con LANCZOS sobre alfa premultiplicado
  (`convert("RGBa").resize(...).convert("RGBA")`); renderizar a 540×386 y componer
  deja dentados los cantos y las líneas finas. Se revisa con un recorte al 300 %
  y vecino más cercano, no con una ojeada estirada. En QA v2 (7/12/2026) los tres
  GLB de `qa-v2/mesa_3d.py` salían a 1× y el celular de `previa-gancho-3d/` ya
  tenía 4×: al pasar `mesa_3d.py` a 4× (2160×1544 → LANCZOS) se limpiaron los
  bordes. En Three.js el equivalente es `gl={{ antialias: true }}` y `dpr`.

- **Varios lienzos de WebGL en una misma página fallan al azar** (salen en blanco
  o no salen): con más de uno por cuadro, cada objeto se saca a PNG una vez
  (una composición por objeto) y la escena usa el PNG.
- **Los objetos decorativos no siempre suman**: en Programación se sacaron
  todos («dejá sólo el celular»). Se proponen, no se dan por hechos.
- **Nada atraviesa nada** (reel de Data Science, 3/12/2026). Un objeto que se mete
  dentro de otro, o dos que se cruzan, se nota enseguida: es como atravesar una
  pared en un videojuego o un choque entre dos personajes que nadie programó.
  Cómo se evita:
  - **Medir, no estimar.** Las medidas salen de la caja del modelo: el
    `min`/`max` del accesor POSITION del GLB o `Box3` en three.js. Se escriben
    en el código y de ahí salen las posiciones: base del de arriba = tope del de
    abajo, más una holgura chica.
  - **Recorridos que rodean.** Se usan tramos rectos que pasan por fuera de la
    silueta (en L, por encima), nunca una diagonal que cruce el cuerpo. Un objeto
    que «entra» en otro se detiene al tocar la superficie y desaparece ahí, o pasa
    claramente por delante (con más z que la caja) y se achica sobre la cara.
  - **De a uno.** Los objetos que comparten recorrido van con turno (uno por vez
    en el punto de encuentro) y se apilan con un paso mayor que su lado.
  - **Contacto, no cruce.** Si un objeto levanta a otro (la nube al robot), la
    posición del de arriba se calcula del tope del de abajo, no se anima aparte.
  - **Revisar los cuadros del encuentro**, no sólo los de reposo: el choque se ve
    en el cuadro intermedio.
  - **Si algo tiene que entrar en otro objeto, se le hace una entrada.** Que pase
    de costado no le gustó: lo pidió adentro, «pero bien». Así se resuelve:
    - Una abertura visible (ranura oscura con un aro) sobre la superficie. El
      punto y la normal se miden con un rayo sobre la malla (`useSuperficie` en
      `reel-data-science/objetos3d.jsx`).
    - El objeto llega por la normal y se corta con el plano de la abertura
      (`clippingPlanes`, con `gl.localClippingEnabled`): se ve entrar, no
      atravesar.
  - **Un modelo partido necesita tapa.** Si un modelo se corta con
    `clippingPlanes`, por el corte se ve el interior hueco, que es el error de la
    pared sin textura. Para que se vea macizo, se dibujan las dos caras
    (`DoubleSide`) y las traseras van en un color liso (`conTapa`, con
    `!gl_FrontFacing`). Lo que se mete adentro (el robot en la nube partida) se
    corta con los mismos planos que las mitades: así no asoma por la tapa mientras
    se cierran.

## Dispositivos creados: celular y notebook

**Excepción explícita a «un objeto reconocible no se dibuja»:** un dispositivo
cuya pantalla tiene que mostrar contenido propio (apps, código, una web) se
arma en HTML/CSS si no hay un modelo de licencia libre con la pantalla
editable. La regla sigue valiendo para todo lo demás (controles, objetos
decorativos, íconos 3D), y el dispositivo creado se le muestra al usuario como
tal.

Cuando no hay un modelo con la pantalla editable (el celular isométrico trae la
pantalla horneada en la textura), el dispositivo se arma en HTML/CSS. Lo que lo
hace creíble (reel de Programación, 30/11 y 1/12/2026):

- **Cuerpo, no una pantalla suelta** («no tiene forma de celular»): canto con
  grosor real repitiendo la silueta hacia atrás con `translateZ` (unas 24
  capas, más oscuras al alejarse), botones que sobresalen del canto, marco
  metálico fino, borde de vidrio negro, isla de cámara, reflejo diagonal y
  sombra de contacto. La última capa es el dorso con las cámaras, para cuando
  gira.
- **La notebook con el mismo acabado** que el celular: marco, vidrio, base.
- **La pantalla se usa sola, como si hubiera una mano que no se ve** (ni dedo):
  el ícono se oscurece al tocarlo, la ventana de la app crece desde el ícono
  con el color del ícono mientras el inicio se agranda y se desenfoca detrás,
  y las partes de la app cargan en cascada. Un botón tocado se hunde y deja
  una onda. Nada de fundidos entre pantallas.
- **Pantalla de inicio creíble**: cada ícono con su color de relleno y el
  símbolo en negro o blanco según el contraste; widget de hora, nombres,
  puntos de página, búsqueda, dock y barra de inicio.
- **Lo que se programa cambia la otra pantalla**: el código que se escribe en
  la notebook cambia la app del celular línea por línea.
- **Si la carrera no es sólo de celular, no se muestra sólo el celular**:
  Programación es web y mobile, y la notebook tiene el mismo peso.
- **Capas en perspectiva**: nada de sombras duras corridas (se leen como una
  lámina de más); brillo del borde y sombra difusa. Los íconos acostados con la
  placa se deforman: en una capa acostada va contenido plano (una tabla, código,
  una pantalla), no un ícono.

Código: `contenidos/teclab/remotion/teclab-carreras/src/reel-programacion/`
(`elementos.jsx` y `previa-celular.jsx`).

## Logos e íconos

- Logos de tecnologías: Simple Icons (CC0), pintados con máscara en su color de
  marca. Logos de las casas: el oficial del proyecto, calcado (`calcar-imagenes`).
- Íconos en SVG (lucide), nunca emojis.

## Lo que dejó el reel de Seguros (12/2026)

- **Un elemento que se repite sobre objetos distintos se dibuja con un único componente.** Si unos objetos son 3D
  y otro es plano (CSS o SVG), lo que los rodea no se imita en 2D: o se dibuja una sola versión 2D para todos, o se
  renderiza en 3D y se monta encima del plano. En Seguros la esfera y el escudo del celular (CSS) nunca coincidieron
  con los de los bienes 3D; según el usuario, «lo noto por la iluminación». Ejemplos de ese reel:
  `src/reel-seguros-3d/escudo2d.jsx` (escudo 2D que sigue a cada bien) y `esfera-sprite.jsx` (la esfera 3D
  renderizada sola, cuadro por cuadro, en PNG con transparencia).
- **Escena, no objetos sueltos.** Los objetos van apoyados en un suelo 3D que recibe las sombras reales, y el
  entorno sigue fuera del cuadro. Rechazado en Seguros: objetos flotando, una isla de pasto, un cilindro exhibidor,
  un aro como piso.
- **Errores de Three.js que ya pasaron:**
  - Cámara ortográfica: un objeto apoyado cerca de la cámara queda cortado por el plano near y se le ve el
    interior. Se aleja la cámara en su misma dirección; en ortográfica el encuadre no cambia.
  - Orden de giro XYZ: un `rotation.y` sobre una pieza ya girada en X la tuerce fuera de su plano. En los
    guardabarros de la moto, el ángulo dentro del plano iba en Z: `rotation.set(PI/2, 0, a)`.
  - Sombras dentadas con zoom: mapa de sombras de 4096 px y la cámara de sombras centrada en la escena y ajustada
    a su zona.
  - Una pieza hecha a mano se mira de cerca buscando partes sueltas: el manubrio flotaba porque la horquilla
    terminaba antes.