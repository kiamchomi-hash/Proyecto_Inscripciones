---
name: video-movimiento
description: Movimiento en video con Remotion - entradas y salidas, escalonado, transiciones entre bloques, ritmo y duraciones, un objeto que sigue vivo de un bloque a otro (celular, notebook) con giros, arcos y cambios de capa, y cómo evitar los huecos entre bloques. Usar en el paso 5 de un video y siempre que se pida «más lento», «más movimiento», «que gire», «que no atraviese», «va muy rápido», «queda vacío» o una transición. Es una subskill de remotion.
---

# Movimiento en video

Subskill de `remotion`: el proceso, la marca y las reglas técnicas (todo es
función del frame, el frame vuelve a cero dentro de una `<Sequence>`) están
ahí. Las hojas para juzgar el movimiento están en `video-entrega`.

## El paso 5: el movimiento

Todo lo que estaba quieto empieza a moverse: entradas, escalonado, recorridos
sobre las fotos y las transiciones entre bloques. Criterios completos en
[references/oficio.md](../remotion/references/oficio.md#movimiento-y-transiciones).

- **Escalonar**: primero el titular, el dato secundario un segundo después.
- **Transiciones ópticas** (luz, desenfoque, empuje, latigazo, iris), **encima
  del final de la escena que sale**, no entre las dos.
- **Variar el recorrido entre placas hermanas**, elegido por índice y no al
  azar.
- **Transformar no es destruir y crear**: el elemento que se transforma sigue
  vivo de una escena a la otra, fuera de sus `<Sequence>`, con las propiedades
  desfasadas y no todas con el mismo easing
  ([references/oficio.md](../remotion/references/oficio.md#transformar-un-elemento)).
- **Cada transición y cada transformación lleva su hoja del corte**: doce
  cuadros en el segundo que la rodea, al lado de la misma hoja sacada de la
  referencia
  ([references/render.md](../video-entrega/references/render.md#hoja-del-corte-la-transición-se-mira-aparte)).
  En la hoja de la escena entera una transición no se ve.
- **Se muestra con la hoja de contactos**, que es lo que yo puedo leer, y el
  mp4 de ojeada va al usuario, que es quien ve la fluidez
  ([references/render.md](../video-entrega/references/render.md#hoja-de-contactos-la-unica-forma-de-juzgar-el-movimiento)).


## Un objeto que sigue vivo entre bloques

Lo aprendido con el celular y la notebook del reel de Programación (1/12/2026):

- **Se monta fuera de las `<Sequence>` de los bloques**, con el frame absoluto:
  posición, tamaño y giro salen de una tabla de cuadros clave
  (`[cuadro, x, y, ancho]` y `[cuadro, rotX, rotY, rotZ]`) interpolada con
  `Easing.inOut(Easing.cubic)`. Así no se corta en cada bloque.
- **Movimiento continuo encima de los cuadros clave**: flotar y balancearse
  apenas con senos lentos (períodos de 1 a 2,3 s), siempre.
- **Giros**: una vuelta entera (360°) sólo donde suma, como la entrada y la
  vuelta del cierre; en el resto, giros cortos de 40 a 50°. Las vueltas en
  cada cambio cansaron («gira un poco, no tanto»), pero la de entrada sí va.
- **Rodear, no atravesar**: si un objeto pasa detrás de otro, el cambio de capa
  (`zIndex`) se hace **cuando ya no se superponen**. Para eso el recorrido es
  un solo arco (Bézier cúbica) por fuera del borde del otro, y gira mientras
  lo recorre («así no va tan duro»).
- **Detrás de otro objeto, sin desenfoque**: «pierde calidad». Alcanza con
  oscurecerlo un 10 a 15 %.
- **Lo que se transforma se transforma en pantalla**: el celular se acuesta
  hasta el ángulo de las capas antes de abrirse en ellas, no se apaga y aparece
  otra cosa.

## Ritmo

Todo en segundos (la regla de `remotion`: segundos por `fps`); los proyectos
de Teclab van a 30 fps.

- **«Todo pasa demasiado rápido»** fue la queja más repetida: entradas de 0,6
  s, traslados de 1 a 1,3 s, resortes suaves (damping 13, mass 0,7,
  stiffness 110), salidas de 0,4 s, gancho de 5 s.
- **Cada parte tiene que dar tiempo a ver lo que pasa**: en Programación los
  bloques del medio quedaron en 3,5, 4,5 y 5 s. Si el usuario dice que algo
  «pasa muy rápido», se alarga ese bloque, no todo el video.
- **Sin huecos entre bloques**: lo que entra empieza mientras sale lo anterior
  (unos 0,5 s de superposición). Medio segundo de fondo solo se nota. La
  excepción es un objeto entrando con movimiento propio (el celular que gira
  antes del cierre), que el usuario sí quiere.
- **Salida de cada bloque**: corre, se apaga y se desenfoca en 0,4 s
  (la de Videojuegos), salvo el cierre, que no se apaga.

## Lo que dejó el reel de Seguros (12/2026)

- **Zoom de cámara:** se interpolan el punto que se mira y el zoom en escala logarítmica, y el desplazamiento se
  calcula en cada cuadro. Interpolando el desplazamiento, el objeto se corría mientras cambiaba el zoom. De partida:
  viajes de ~0,7 s con curva de entrada y salida, y en cada parada un acercamiento lento (+6 %) para que la cámara
  no quede muerta. Los raycast al suelo se hacen con la cámara sin zoom; el zoom se aplica al final.
- **Salida de una escena 3D con texto:** la escena y el texto salen juntos y con el mismo movimiento, chico (en
  Seguros: un recorte apenas a rectángulo redondeado, se aleja un poco y se apaga cruzando el corte con lo que
  entra). La duración, en `reels`. Descartado ahí: el lienzo apagándose solo (queda una escena fantasma), viajes
  hacia arriba o al costado, desenfoque lateral.
- **Los cuadros del corte se miran uno por uno.** Un `>` donde iba `>=` dejó un cuadro con la casa y el auto
  sueltos sobre la carpeta siguiente; en una hoja cada tres cuadros no se ve.