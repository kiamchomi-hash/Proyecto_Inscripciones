---
name: pista-musical
description: Componer una pista musical original para un video (reel, institucional, placa animada), de cualquier estilo — 8 bits, institucional, lo-fi, lounge, electrónica, épica — sin licencias ni créditos, sintetizada por código o con instrumentos reales (FluidSynth) y mezclada por código. Usar cuando se pida música propia, una pista "para este video", o cuando las de licencia libre no convencen. Fija cómo se mide contra el guion, cómo se arma la armonía para que no suene desafinada, cómo se evitan los agudos que lastiman y cómo se muestra antes de entregar.
---

# Pista musical propia, medida contra el video

Una pista hecha para un video no es un tema suelto: sus cortes caen donde
cambia el bloque, entra de a capas y termina cuando termina el video. Se arma
con `scripts/sintetizar.mjs` (Node puro, sin dependencias) a partir de un
estilo en JSON. El formato completo está en
[references/estilos.md](references/estilos.md) y hay tres estilos de ejemplo en
`estilos/`.

```bash
node .claude/skills/pista-musical/scripts/sintetizar.mjs estilo.json salida.wav
```

Lo que sale es tuyo: no lleva licencia ni crédito. Si el usuario quiere más
producción que la de un sintetizador, la alternativa es la música de licencia
libre (Openverse con `license=cc0,by`) o un generador con uso comercial;
se ofrece, no se reemplaza solo.

## Qué camino tomar

| Caso | Camino |
|---|---|
| Reel con bloques (sobre todo con 3D), ajuste de una pista ya entregada o comparación A/B | [references/receta-tema-por-bloques.md](references/receta-tema-por-bloques.md): partitura MIDI, FluidSynth, nivel por sección y montaje sin tocar la imagen |
| Pieza que pide timbre de sintetizador (8 bits, electrónica) | `sintetizar.mjs`, lo que sigue |

## Cómo se trabaja

1. **El encargo.** Estilo (con una o dos referencias de cómo tiene que sonar),
   duración y si va a haber locución. Si no hay estilo, se proponen dos o tres
   a partir del video y se pregunta.
2. **Medir contra el guion.** `secciones` tiene un elemento por bloque del
   video, con sus mismos segundos (en Remotion, los del archivo de guion). Así
   los acentos caen justo en los cortes. Si después cambian las duraciones, se
   cambian acá y se regenera.
3. **Capas por sección.** El arranque va liviano (arpegio o pad solo) y la base
   completa entra con el primer bloque de contenido. Los bloques con mucha
   lectura van sin melodía, para no competir con el texto o con la voz.
4. **Generar y verificar.** El script informa la duración, los cortes y las
   **notas fuera del acorde, que tienen que ser 0**. Se mide el pico
   (`ffmpeg -af volumedetect`) y la energía aguda de los tramos con melodía
   (`highpass=f=3000,volumedetect`).
5. **Mostrar con el video.** Se monta con `<Audio>` y se saca una ojeada en
   baja calidad con sonido. Antes de abrirla, comprobar que el volumen del
   equipo no esté en 0 (`wpctl get-volume @DEFAULT_AUDIO_SINK@`).
6. **Con locución,** la música baja debajo de la voz (volumen 0,25 a 0,35 en
   `<Audio>` mientras habla) y se regenera con las duraciones de cada frase.

## Errores que ya pasaron y no se repiten

- **Melodía desafinada.** Una melodía escrita con notas fijas choca con los
  acordes que no son la tónica. La melodía se escribe en **grados del acorde**
  (`0`, `1`, `2` = notas del acorde que suena; `3` = fundamental una
  octava arriba; `null` = silencio). Nunca se transpone una sección sola: la
  saca de la tonalidad.
- **Agudos que lastiman.** La onda cuadrada en la octava alta cansa. La melodía
  va con onda `suave` (triangular con algo de cuadrada) y en la octava media;
  los arpegios, a una octava sobre el acorde, no a dos. `brillo` (0 a 1) apaga
  cada instrumento. Si sigue chillando, el que molesta suele ser el hi-hat:
  se baja `bateria.brillo`.
- **Bombo que desafina.** Un bombo con cola larga suena como una nota grave
  fija (un la, por ejemplo) y choca en cada tiempo con los acordes que no la
  tienen. Va corto: la altura cae en ~25 ms y el golpe dura ~0,12 s.
- **Ondas ingenuas.** La cuadrada, el pulso y la sierra sin limitar en banda
  generan aliasing; el script usa PolyBLEP. No reemplazarlas por la fórmula
  directa.
- **Arpegio de fondo invasivo.** En semicorcheas y al volumen de la melodía
  cansa: va en corcheas, con onda suave y a la mitad de volumen.
- **Música que no acompaña el corte.** Sin `secciones` medidas, los acentos
  caen en cualquier lado. Primero se miden los bloques, después se compone.

- **Pad que suena a piano o guitarra «que vibra raro».** Un pad de sierras
  con ataque corto vuelve a atacar en cada cambio de acorde y suena a tecla o
  cuerda; si además las sierras están desafinadas entre sí, el batido hace que
  vibre. El pad es un colchón continuo: seno y triangular, ataque de 0,5 s o
  más, y cada acorde se funde con el siguiente (la cola se superpone).
- **Todo «vibra, saturado».** El bombeo (sidechain) fuerte en cada tiempo y la
  desafinación entre voces dan un temblor constante. Bombeo de 20 % como
  máximo, y desafinación mínima (±0,1 %).
- **Melodía «descoordinada».** Un motivo que se repite con otro largo que el de
  la progresión cae cada vez en otro lugar del acorde. La melodía se escribe
  **compás por compás**: una figura por acorde, en negras, sólo con notas de
  ese acorde y moviéndose cerca de una nota a la siguiente.
- **Final «que cierra raro».** El acorde final tiene que llegar cuando la
  progresión vuelve a la tónica (después del último acorde de la vuelta, por
  ejemplo D → Em), no en cualquier compás: se calcula el inicio del cierre como
  múltiplo de la vuelta completa. La última nota de la melodía es la tónica y
  suena junto con ese acorde.
- **Sonido de movimiento.** Lo que funcionó para giros y deslizamientos es una
  **ráfaga**: ruido en pasabanda cuyo tono baja mientras pasa (Doppler), que
  cruza el estéreo, lenta (0,9 a 1,3 s, sube en el primer tercio) y baja de
  volumen. Se descartaron: ruido grave largo («soplido»), barrido de tono puro
  («ovni»), swish seco, clics y golpe de madera.
- **Palmas de ruido filtrado que suenan a chapa.** Un ruido corto en pasabanda en 2 y 4 se escucha como un golpe metálico constante: en estos videos va sin palmas, sólo bombo suave.
- **Subidas antes de cada corte.** En un video con muchos cortes «acelera
  innecesariamente»: sin subidas ni platillos en cada cambio de bloque.
- **Sonidos encima del video, no sólo música.** Lo que más pegó en el reel de
  Programación fue atar sonidos a la animación (toque al abrir la app, tecleo
  por línea de código, golpe grave por capa, pop por tarjeta), generados con los
  mismos cuadros clave del video. Ejemplo:
  `contenidos/teclab/remotion/teclab-carreras/musica/pista-programacion.mjs`.
  **No es el valor por defecto:** se decide en cada pieza y se pide. En el reel de
  QA (12/2026) los objetos 3D van sin sonidos propios.

## Instrumentos reales: FluidSynth y mezcla por código (12/2026)

En el reel de Seguros se rechazaron siete pistas sintetizadas con `scripts/sintetizar.mjs` y variantes («me da
sueño», «demasiado agudos», «no tiene ritmo», «golpean una chapa», «no me llama la atención para comprar»). Lo que
funcionó: **el código escribe la partitura y hace la mezcla, y un programa toca instrumentos grabados**. Sugerencia:
si una pista sintetizada no convence después de dos vueltas, pasar a esto en lugar de seguir ajustando ondas.

**El programa.** FluidSynth con el SoundFont FluidR3_GM (paquetes `fluidsynth` y `fluid-soundfont-gm` de Ubuntu;
queda en `/usr/share/sounds/sf2/FluidR3_GM.sf2`). El audio que se genera es propio, sin créditos; el `.sf2` tiene
licencia MIT y no se redistribuye sin su aviso.

**Los pasos** (el ejemplo `pista-seguros.sh` los hace todos; para otro video se copia y se cambia el guion y los
nombres):

1. **Escribir el MIDI.** Un script lee el archivo de guion del video (en Remotion, el `guion.js` del proyecto, con
   los segundos de cada bloque) para saber cuánto dura, y escribe la partitura sin bibliotecas: notas con su tiempo,
   el instrumento General MIDI de cada canal y los controles (volumen CC7, paneo CC10, reverberación CC91). Escribe un
   MIDI completo para escuchar y **uno por instrumento** (`<dir>/<instrumento>.mid`) para la mezcla. La melodía va en
   grados del acorde vigente, como en el resto de la skill.
2. **Tocar cada instrumento por separado:** `fluidsynth -ni -F pista.wav -r 44100 -g 0.3 -R 1 -C 0 FluidR3_GM.sf2
   pista.mid` (`-g 0.3`: ganancia baja, para que ninguna pista sature; `-R 1`: reverberación encendida, que se dosifica
   por pista con CC91; `-C 0`: sin chorus).
3. **Mezclar por código.** Por pista: nivel, paneo y un pasaaltos (cortar los graves de todo lo que no es el bajo,
   para que el medio no se empaste). El bombo lo hace el código, grave y corto (el de la soundfont empastaba). Los
   sonidos atados a la animación entran como una pista más; en Seguros salen de `pista-seguros.mjs` con `METRO=0`,
   que apaga su música y deja sólo esos sonidos. En el bus, compresión suave (2:1, ataque ~15 ms, relajación ~200 ms)
   y techo de pico a −3 dBFS. Al final, ganancia con un limitador rápido que sólo toca los picos
   (`alimiter=limit=0.84:attack=5:release=80:level=disabled`; 0,84 es el techo, ≈ −1,5 dBFS).
4. **Medir** con `ffmpeg -i pista.wav -af ebur128=peak=true -f null -` (sonoridad integrada y pico) y los agudos como
   pide esta skill. En Seguros dio −20,1 LUFS y pico −1,5 dBFS: es bajo para redes, se le dice al usuario por si lo
   quiere más fuerte. Si chilla, lo primero a revisar son el vibráfono, las maracas y el aro.
5. **Mostrar**: el mp3 suelto de la pista y el mp4 del reel con sonido (la app de escritorio no reproduce video; ver
   `video-entrega`).

**Si «suena saturado» pero no hay muestras recortadas**, son hipótesis a probar de a una, en este orden:
- la normalización de sonoridad: `loudnorm` a −16 LUFS apretaba toda la mezcla, y por eso se dejó afuera;
- la reverberación: en Seguros, CC91 arriba de ~40 empastaba;
- notas medias que se pisan: acordes de cuatro notas repetidos y cuerdas en la misma octava.

Recién después se toca el volumen.

**Estilo (un solo caso, el reel de Seguros):** lo que gustó fue lounge o jazz suave «de espera de ascensor
empresarial», a 96 bpm:
- piano eléctrico con acordes de séptima y novena en ritmo de bossa;
- contrabajo con fundamental y quinta;
- aro y maracas muy bajos (son notas de la soundfont, no ruido filtrado: la regla de sin palmas de ruido sigue);
- vibráfono con una frase lenta;
- cuerdas de fondo.

Un pop con piano partido, guitarra acústica y batería «sonaba a puesto de helados». Para otra pieza: probar dos o
tres estilos cortos y mostrarlos antes de armar la pista entera.

**Capas:** el arranque liviano de «Cómo se trabaja» sigue valiendo, y es la única entrada de capas. Una vez que entra
la base completa, no se agregan ni se sacan capas a mitad del video: en Seguros, la frase que entraba en el segundo
19 «subía» y molestaba. En los bloques con mucha lectura se baja el nivel de toda la mezcla, no se quitan capas.
Si el usuario pide sacar acentos en un tramo (QA, bloques 3D), se sacan sólo los ataques brillantes, queda la base en
los medios y se compensa el nivel ([receta](references/receta-tema-por-bloques.md#4-nivel-por-sección)).

Ejemplo local, si existe (es privado; no hace falta para seguir la skill), en
`contenidos/teclab/remotion/teclab-carreras/musica/`:
- `pista-seguros-midi.mjs`: la partitura;
- `mezcla-seguros.mjs`: la mezcla;
- `pista-seguros.sh`: los pasos 1 a 3 juntos;
- `pista-seguros.mjs`: los sonidos de la animación, con `METRO=0`.

## Estilos de partida

| Estilo | Archivo | Para qué |
|---|---|---|
| 8 bits | `estilos/videojuegos-8bits.json` | Carreras de tecnología, gaming, juvenil |
| Institucional | `estilos/institucional.json` | Placas de la sede, presentaciones, mayor y luminoso |
| Lo-fi | `estilos/lofi.json` | Testimonios, estudio, ritmo tranquilo |

Para otro estilo se copia el más parecido y se cambian bpm, modo, progresión,
ondas y batería según [references/estilos.md](references/estilos.md#recetas).

## Dónde queda

El generador y el estilo usado van con el proyecto de video (por ejemplo
`musica/` y `public/<pieza>/audio/pista.wav`), con un comentario que diga
qué estilo y qué duraciones se usaron, para poder regenerarla.
