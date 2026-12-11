# Aprendizajes del reel de Desarrollo de Videojuegos (Teclab, 28-30/11/2026)

Proyecto: `contenidos/teclab/remotion/teclab-carreras/src/reel-videojuegos/`.
Historial completo: `HISTORIAL-DESCARTES.md` de ese proyecto.

## Cómo se trabajó con el usuario

- Evalúa con **hojas de pósteres** para lo quieto y con el **video completo con
  audio** para el resto; no quiere mp4 por cada ajuste chico.
- Elige entre **3 variantes** en una hoja, con una recomendada. Si le gustan
  dos, una va y la otra **se guarda como recurso** (export con nombre, anotado
  en el historial): pasó con el mapa de niveles, las cartas en abanico y los
  íconos de IA.
- Las respuestas son cortas («B», «2», «horrible»): ante una ambigüedad (dos
  archivos «toma 2») se pregunta cuál, abriendo los dos.

## Diseño

- **Fondo general**: un resplandor violeta (UIverse `resplandor-inferior-albumpalette`)
  como una sola capa; encima, una atmósfera por bloque: esferas con trama,
  destellos, polvo de estrellas, confeti, píxeles en los bordes. La malla de
  cuadrícula y el pliegue de luz se descartaron.
- **Tarjetas de dato**: color pleno (turquesa, lila, lima), ícono en círculo
  oscuro **fijo a la izquierda** y texto **centrado en una sola línea**.
- **Listas**: filas completas y centradas; las tarjetas de media fila «se ven
  raras».
- **Títulos**: «Para trabajar en» suelto no funcionó con ningún contenedor
  (etiqueta, carpeta, ventana, flechas): se sacó el título.
- **Gancho**: afirmación, no pregunta («Ya sabés jugarlos / Aprendé a
  crearlos»), centrado, con subrayado continuo de un color y resaltador de otro.
  Los puntos sueltos como subrayado se rechazaron.
- **Cierre**: carpeta turquesa rellena con el pedido, botón de WhatsApp, «o
  escribí INFO», logo de Teclab grande y centrado, escudos del Ministerio. **Sin
  logo del CAU** en los reels de Teclab.

## Dónde quedó el resto

Lo del texto (resaltador, palabra por palabra) está en `video-texto`; los
objetos 3D, en `video-objetos`; el ritmo y los objetos que viajan entre
bloques, en `video-movimiento`; la técnica de render, en `video-entrega`.

## Ritmo y audio

- «Todo pasa demasiado rápido»: entradas de 18 cuadros, resortes suaves
  (damping 13, mass 0,7, stiffness 110), salidas de 12 cuadros, gancho de 5 s.
- Música propia (`pista-musical`): bombo corto, ondas limitadas en banda,
  melodía en grados del acorde, arpegio de fondo suave, final que resuelve.
- Locución: skill `locucion`.

## Reel de Seguros (12/2026): código

- **Nunca un `//` en medio de una línea** de declaraciones, de un objeto de estilo o de JSX: se come el resto de la
  línea. Es un error recurrente: en ese reel dejó la moto sin sus materiales, un estilo sin propiedades y un bundle
  sin compilar. Al final de la línea o con `/* */`.
- **Al cambiar cuántas partes tiene un bloque, buscar los números fijos.** `pos(item, 3)` suponía cuatro partes:
  con dos, el auto se iba a la fila mientras se aseguraba. Lo mismo con listas `[0, 1, 2, 3]` y con `PARTES[2]`.
- **Un mismo cálculo, una sola función.** El mapa se mueve en el 3D y los marcadores 2D lo siguen: la cuenta del
  movimiento (`moverMapa`) la usan los dos, no se copia.