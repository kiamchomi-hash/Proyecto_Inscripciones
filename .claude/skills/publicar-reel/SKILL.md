---
name: publicar-reel
description: Último tramo de un reel de Instagram ya aprobado, de «terminado» a «publicado» - zonas seguras del cuadro (qué tapa la interfaz de Instagram), render final en HD con su control, portada, texto del posteo con el llamado a la acción y subtítulos. Usar cuando el usuario da el reel por terminado, pide el video final o en HD, pregunta si algo queda tapado en Instagram, o pide la portada o el texto para publicarlo. Va después de video-entrega; el armado del reel está en reels y remotion.
---

# Publicar un reel

Empieza donde termina `video-entrega`: el reel ya está aprobado en sus ojeadas. Lo que falta es lo que ve
Instagram y no se ve en la vista previa: qué parte del cuadro tapa la app, cómo sale el archivo final, con qué
cuadro aparece en el perfil y qué texto lo acompaña.

Esta skill no arma ni cambia el reel. Si al revisar aparece algo que hay que mover (un texto en zona tapada), se
dice, se pregunta y el cambio se hace con `reels` / `remotion`, con su still antes del render.

## 1. Zonas seguras

Meta recomienda dejar libres de texto, logos y elementos importantes **el 14 % de arriba, el 35 % de abajo y el
6 % de cada costado**, para que no los tapen el ícono del perfil o el botón de acción ni queden pegados al borde en
pantallas más altas que 9:16 (Meta Ads Guide, «Instagram Reels», consultada el 6/12/2026; enlace en
`referencias/2026-12-06-publicar-reel.md`). Qué elemento de la app cae en cada franja no está verificado.

En un cuadro de 1080×1920 eso es:

| Zona | Píxeles | Qué va |
|---|---|---|
| Arriba | 0 a 269 | sólo fondo |
| Abajo | 1248 a 1920 | sólo fondo o lo que se puede perder |
| Costados | 0 a 65 y 1015 a 1080 | sólo fondo |
| **Zona segura** | x 65–1015, y 269–1248 | títulos, datos, contacto, logo |

- **La regla de anuncios se usa también para lo orgánico**, como criterio del proyecto: por prudencia y para no
  rehacer el reel si después se pauta.
- **El contacto (WhatsApp, número) siempre adentro.** En el reel de Seguros (12/2026) el botón fijo quedó en y
  1640–1736, dentro del 35 % de abajo: si se pauta, lo tapa el botón de Meta.
- **Cómo se revisa**: se saca un still del final de cada bloque, cuando ya entró todo (`npx remotion still … --frame=N`),
  se le dibujan las franjas en rojo semitransparente (35 % de opacidad) y se miran todos juntos.

```bash
ffmpeg -i still.png -vf "drawbox=x=0:y=0:w=1080:h=269:color=red@0.35:t=fill,\
drawbox=x=0:y=1248:w=1080:h=672:color=red@0.35:t=fill,\
drawbox=x=0:y=0:w=65:h=1920:color=red@0.35:t=fill,\
drawbox=x=1015:y=0:w=65:h=1920:color=red@0.35:t=fill" zonas.png
```

Se manda la hoja con lo que cae en rojo y una línea por cada elemento importante que quede tapado.

## 2. Render final

- **A resolución completa**: 1080×1920, sin `--scale`. Las ojeadas salen a la mitad y comprimidas
  (`video-entrega`); el final no.
- **Formato**: MP4 con H.264, cuadros por segundo fijos (los del proyecto, 30) y audio AAC estéreo de 128 kbps o
  más si hay sonido.
- **Resolución**: Meta lista 1440×2560; la del proyecto es 1080×1920. Si se va a pautar, se pregunta. Para
  1440×2560 se renderiza a escala 4/3 y se comprueba con `ffprobe` que salga exacto; las zonas pasan a ser arriba
  0–359, abajo 1664–2560, costados 0–87 y 1353–1440 (zona segura x 87–1353, y 359–1664).
- **Control antes de entregar**, con `ffprobe`: resolución; duración igual a la de la composición; `codec_name=h264`;
  cuadros por segundo fijos (`r_frame_rate` igual a `avg_frame_rate`); y, si hay sonido, `codec_name=aac`,
  `channels=2` y `bit_rate` de 128 kbps o más. Se miran también el primer y el último cuadro: el primero es lo que
  se ve antes de que arranque.
- **Se entrega en el chat**: el MP4 final y, para mirarlo en la app de escritorio, un WebP animado chico sacado de
  ese mismo final (360 px de ancho, como en `video-entrega`), sin abrir ventanas.
- **Dónde queda**: el pase a `contenidos/<casa>/aprobados/` es el de `video-entrega`.

## 3. Portada

- **Se elige un cuadro**, no se diseña una pieza aparte salvo que el usuario la pida: el que mejor dice de qué
  carrera es y con el texto ya completo (en Seguros, el título con la carpeta de la carrera, no un cuadro de
  transición).
- **Se exporta como still** a 1080×1920, del mismo render final.
- **El recorte de la grilla del perfil no está verificado.** Antes de elegirla se consulta la ayuda de Instagram; si
  no se puede, se dice, y por prudencia lo importante va al centro, lejos de arriba y de abajo.

## 4. Texto del posteo

- **Se propone y el usuario aprueba**; no se publica nada.
- **La primera línea es lo que se ve antes de «más»**: dice la carrera o el trabajo, igual que el gancho del video.
- **El llamado a la acción es el mismo del video**: el WhatsApp con el número y, si el cierre lo dice, «escribí
  INFO». Nunca uno distinto al del video.
- **Los datos salen de las fuentes** (sitio, base, ficha de la carrera), no de memoria ni de un posteo anterior.
  Sin precios ni fechas que no estén confirmadas.
- Reglas de la pieza para el público: `piezas-para-el-publico`. Sin el emoji de bolsa de dinero (AGENTS.md).
- Pocos hashtags y del tema (la carrera, la casa, la modalidad); no listas largas.
- Si se va a pautar, el texto principal del anuncio va en 44 caracteres (Meta Ads Guide); en lo orgánico no rige.

## 5. Subtítulos

- **Si el reel tiene locución, va subtitulado.** Meta recomienda los subtítulos aunque sean opcionales, y el
  proyecto da por hecho que en redes se mira sin sonido (`remotion`, paso 6).
- Lo que se dice tiene que estar escrito en pantalla de alguna forma (`remotion`, paso 6). Si ya está como título,
  no se duplica con un subtítulo.
- Los subtítulos van en la mitad de abajo de la zona segura: y 759–1248, x 65–1015 (en 1080×1920).

## Al cerrar

Un solo mensaje con:

- la cuenta de marketing de `reels`: cuánto dura el reel, en qué segundo aparece el contacto por primera vez y
  cuál es el bloque más largo;
- la hoja de zonas seguras y lo que quede tapado;
- el enlace al MP4 final, al WebP y a la portada;
- el texto del posteo propuesto;
- lo que no se pudo verificar (por ejemplo, el recorte de la grilla).