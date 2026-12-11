---
name: video-entrega
description: Mostrar, revisar y entregar un video de Remotion - stills, hojas de pósteres y de contactos, ojeadas en baja calidad y render final, la app «Videos pendientes», el paso 7 (cohesión y entrega) y el pase a aprobados. Usar cada vez que se renderiza algo para el usuario, cuando pregunta por la calidad («está en HD?»), cuando un render falla o queda viejo, y al cerrar un video. Es una subskill de remotion.
---

# Mostrar y entregar un video

Subskill de `remotion`: el proceso de pasos está ahí. Acá va cómo se mira lo
que se hizo y cómo se entrega.

## Cómo se muestra cada paso

**Mirado de verdad, no imaginado.** Un ajuste que no se vio renderizado no está
hecho: el Studio y el render no siempre coinciden.

**Todo render sale en baja calidad**, con los flags de ojeada (`--scale=0.5
--crf=30 --image-format=jpeg --jpeg-quality=72`), incluido el del paso 7. La
calidad completa se renderiza **sólo si el usuario la pide** explícitamente.

**Las variantes de movimiento se muestran en video, una por archivo y con la
pieza completa.** El movimiento no se juzga en una hoja de cuadros, y seis
variantes pegadas en un solo mp4 tampoco se pueden comparar: el 26/09/2026 el
usuario lo dijo con todas las letras («si no me mostrás todas las versiones en
video no voy a poder evaluarlo»). Van seis mp4 de ojeada, cada uno con la parte
entera y no sólo el tramo del principio. Se renderizan en segundo plano, en un
solo lazo, y **antes de mandar cada uno se revisa también su final**: los
bloques del cierre son los que nadie miró mientras se armaba la variante.

**Antes de un render, la hoja.** Ningún mp4 que se entrega se renderiza sin
haberle mandado antes al usuario la hoja de lo que va a salir (los cuadros de
póster, o la hoja de contactos si hay movimiento) y tener su sí. Vale también
para un ajuste puntual y para una versión de algo ya aprobado: un render tarda
minutos, y descubrir un error ahí es tirarlos. La ojeada que se saca para armar
la hoja de contactos no necesita permiso: es parte de mostrar el paso.

| Paso | Qué miro yo | Qué se le manda |
|---|---|---|
| 1 a 4 | una hoja con el cuadro de póster de cada bloque (`renderStill` por bloque, o una composición de hoja con `<Freeze>`), abierta con Read | esa hoja, con `SendUserFile` (`display: "render"`) |
| 5 | la hoja de contactos de cada escena tocada, y una hoja del corte por cada transición o transformación | las hojas y un mp4 de ojeada por variante, con la pieza completa |
| 6 | la duración del audio contra la composición | el mp4 de ojeada con sonido |
| 7 | un still por bloque contra lo aprobado | el mp4 final |

Los comandos de still, ojeada y hoja de contactos, y el truco de empaquetar una
sola vez para sacar diez stills: [references/render.md](references/render.md).

### Dónde lo ve el usuario: el navegador de la derecha (OpenCode Desktop)

El usuario mira en el panel de la derecha de la app, que es angosto (~480 px).
Aprendido el 03/12/2026 con el megáfono 3D de Marketing Digital:

- **Un video se abre como página, no como archivo.** `tools.browser.tabs.open({ url, focus: true })`
  con una URL `http://127.0.0.1:<puerto>/...` abre una pestaña real del navegador.
  Con `path` se abre el panel de archivos: un `.glb` sale como «Archivo binario»
  y un mp4 no siempre se puede ver ahí. `tools.rune.browser_*` está rechazado en
  estas sesiones.
- **Cómo se sirve:** copiar los videos a una carpeta temporal propia
  (`mktemp -d /tmp/opencode/visor-XXXX`), escribir ahí un `index.html` con un
  `<video autoplay muted loop playsinline controls>` por pieza y su rótulo, y
  levantar un servidor estático **sólo en 127.0.0.1**
  (`python3 -m http.server --bind 127.0.0.1 0 -d <carpeta>`). Nunca servir la
  carpeta del proyecto. Se comprueba con `browser.evaluate` que cada video tenga
  `videoWidth > 0` y `paused === false`.
- **Una pieza por video, grande y apilada**, no dos lado a lado: en 480 px un
  video de 896×448 con dos objetos se achica a la mitad y los detalles finos
  (líneas de sonido, trazos de 6 px) desaparecen. Para comparar versiones, una
  debajo de la otra en la misma página.
- **Un `.glb` nunca se entrega solo:** va siempre con su mp4 o webm de muestra.

## El paso 7: cohesión y entrega

No entra nada nuevo. Se mira el video entero para que se lea como una sola
cosa, y se hace la revisión que va siempre antes de entregar:

- Un solo radio, una escala tipográfica, espaciados en múltiplos del mismo
  valor, colores sólo de los tokens.
- **Ningún `.rotulo-guia` ni nota de trabajo renderizada**, y los datos de la
  sede contrastados con `cau_brand`.
- **Contraste real** del texto chico sobre foto y sobre color de acento.
- **En vertical, nada en la zona que la app se come**: ~250 px de abajo, ~130 de
  la derecha y ~120 de arriba.
- Un still de cada bloque, comparado contra lo aprobado.
- **La hoja del video entero al usuario, y con su sí, recién el render**, en
  baja calidad salvo que pida la completa, y en segundo plano. El mp4 va con
  `SendUserFile`.
- **Si el usuario lo da por aprobado**, se pregunta si va a
  `contenidos/<casa>/aprobados/` y, con su sí, se copia en
  `AAAA-MM-DD-<pieza>/` con el mp4, un póster, `ficha.md` (qué es, casa,
  formato, de qué salió cada decisión, qué se probó y no quedó), `codigo/` y
  `proceso.md` (qué proyecto, qué composición, qué comando lo renderiza). Nunca
  se agrega un video ahí sin ese sí. **Después se borra su carpeta de
  `en-curso/`.** El ciclo completo está en `contenidos/LEER.md`.


## Lo que se aprendió entregando

- **Ojeada no es HD**: sale a 540x960 y comprimida. Si el usuario juzga la
  calidad («pierde calidad»), se le dice y se ofrece el render en 1080x1920.
- **Un render empaqueta el código al arrancar**: lo que se edita después no
  entra. Si se cambió algo mientras corría, se avisa y se lanza otro al
  terminar; nunca dos renders a la vez sobre los mismos archivos.
- **Que el usuario no tenga que pedir ver**: cada ojeada queda en
  `contenidos/<casa>/en-curso/...` y aparece en la app «Videos pendientes»
  (`herramientas/videos-pendientes.mjs` y `herramientas/pendientes-app`).
- **Revisar con la hoja de cuadros del video entero antes de mandarlo**: los
  huecos entre bloques, lo que tapa a otra cosa y los cambios que no se
  aplicaron se ven ahí.

## Técnica de render

- Una composición de hoja con `<Freeze>` necesita `durationInFrames` mayor que
  el cuadro congelado, o renderiza vacío.
- Three.js en stills y renders: `--gl=angle`.
- Los renders largos se tiran en segundo plano; uno nuevo no se lanza hasta que
  termine el anterior que usa los mismos archivos.

## Cómo se muestra en OpenCode Desktop (12/2026)

- **El visor de la app de escritorio no reproduce video** (ni mp4 ni webm). Cada vista previa que se pasa en el
  chat sale también como WebP animado, que sí se ve, y se pasan los dos enlaces (el mp4 es para el celular):
  `ffmpeg -i X.mp4 -vf fps=15,scale=360:-2 -c:v libwebp_anim -q:v 55 -compression_level 4 -loop 0 -an X.webp`
  (~4 MB para 50 s).
- **No se abre mpv, la app «Videos pendientes» ni ninguna otra ventana** en la máquina del usuario: no quiere que
  se prenda la pantalla (5/12/2026). Esto manda sobre «cada video terminado se abre solo» de `remotion`.
- **Primero el cuadro, después el video.** Cada cambio se muestra con un still o un recorte del momento tocado; el
  render completo va después. En reels con 3D y varias capas, el render completo con `--timeout=120000` (con el de
  33 s por defecto falló un cuadro).
- **Las variantes de `remotion`**, cuando son de un elemento dentro de una escena armada, se eligen con una
  variable de entorno sobre la misma composición (`REMOTION_<ELEMENTO>=A..F`; en Seguros, `REMOTION_ESCUDO`) y se
  muestran en una hoja. Cuando el usuario elige, la variable queda con la elegida por defecto.
- **Para frenar un render en curso** sin matar la propia shell: `pkill -f "[n]ombre-del-render.mp4"`. Con el patrón
  literal, `pkill -f` encuentra también el comando que lo lanza; el corchete lo evita.