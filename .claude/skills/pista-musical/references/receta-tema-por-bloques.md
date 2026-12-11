# Receta: tema por bloques con instrumentos reales

Para un tema original medido contra un reel, sobre todo con bloques de objetos 3D. Salió del reel de QA (12/2026).
Se reutiliza el método y el script; **la progresión, el motivo y el tempo se componen para cada pieza**. No se toma la
pista de un video anterior sin que el usuario lo pida.

## 0. Qué se pidió

| Pedido | Qué se hace | Qué no se toca |
|---|---|---|
| Tema nuevo | partitura nueva, entera, contra el guion | el video |
| Ajuste («más bajo acá», «sacá ese golpe») | mismo tema, sólo ese cambio, en una carpeta nueva | progresión, instrumentos y el resto de los niveles |
| Comparar | A y B del mismo tramo, a nivel parecido y rotulados | — |

Nunca se pisa la versión anterior: cada vuelta va en `musica-v1/`, `musica-v2/`…

## 1. Entradas

- Los bloques con `inicio` y `fin` en segundos, del archivo de guion o del video vigente.
- **El video visual vigente** (el último aprobado). Anotar su ruta.
- Estilo, y si hay locución.
- Herramientas: `which node fluidsynth ffmpeg ffprobe` y `/usr/share/sounds/sf2/FluidR3_GM.sf2`. Si falta alguna, se
  informa; no se instala ni se reemplaza por otro método sin avisar. Licencias: «Instrumentos reales» en la skill.

## 2. Partitura

Guardar como `tema.json`. Ejemplo probado (28,8 s, 100 bpm; cada bloque dura dos compases):

```json
{
  "bpm": 100,
  "lufs": -18.6,
  "acordes": {
    "Dm9": [50, 57, 60, 64, 65],
    "Fmaj9": [53, 60, 64, 67, 69],
    "Cmaj9": [48, 55, 59, 62, 64],
    "Bbmaj9": [46, 53, 57, 60, 62]
  },
  "bloques": [
    {"id": "gancho", "inicio": 0, "fin": 4.8, "rol": "entrada", "acorde": "Dm9", "motivo": [[0.5, 0, 0.3], [1.5, 1, 0.3], [3.5, 2, 0.6]]},
    {"id": "nombre", "inicio": 4.8, "fin": 9.6, "rol": "base", "acorde": "Fmaj9", "motivo": [[0, 0, 0.4], [4, 1, 0.4]]},
    {"id": "objeto-1", "inicio": 9.6, "fin": 14.4, "rol": "objetos", "acorde": "Dm9", "gananciaDb": 2.25},
    {"id": "objeto-2", "inicio": 14.4, "fin": 19.2, "rol": "objetos", "acorde": "Bbmaj9", "gananciaDb": 1.15},
    {"id": "datos", "inicio": 19.2, "fin": 24, "rol": "base", "acorde": "Cmaj9", "motivo": [[0, 0, 0.4], [4, 2, 0.4]]},
    {"id": "cierre", "inicio": 24, "fin": 28.8, "rol": "cierre", "acorde": "Dm9", "motivo": [[0, 0, 3]]}
  ]
}
```

- `acordes`: primera nota = fundamental del bajo; las demás, las voces (números MIDI, entre 53 y 69 para que haya
  cuerpo en los medios). `motivo`: `[pulso dentro del bloque, grado del acorde, segundos]`.
- El último bloque va en la **tónica**.

| Rol | Suena | Para |
|---|---|---|
| `entrada` | colchón, bajo, bombo y motivo | gancho: presenta la idea |
| `base` | todo, con pulso de guitarra, aro y hi-hat | nombre, datos, contacto |
| `objetos` | colchón, bajo y bombo discreto | bloques 3D: sin ataques brillantes |
| `cierre` | colchón, bajo y la última nota | resuelve y se deja sonar |

Instrumentos del script (General MIDI): guitarra apagada 28 (pulso), bajo 33 (sostén), marimba 12 (motivo), colchón 89
(medios) y batería en el canal 10. Se cambian ahí según el estilo.

**Sin un sonido por cada objeto 3D** (ni pop, ni golpe, ni campanita al aparecer), salvo pedido expreso.

## 3. Generar

Desde la raíz del repo, con salidas en la carpeta de la pieza:

```bash
node .claude/skills/pista-musical/scripts/componer-bloques.mjs "<pieza>/musica-v1/tema.json" "<pieza>/musica-v1"
```

Deja `tema.mid`, `instrumentos.wav` y `pista.wav`, e informa LUFS, pico y nivel por bloque. Si alguno de los tres ya
existe en esa carpeta, se niega a correr sin tocar nada: cada vuelta usa una carpeta nueva.

## 4. Nivel por sección

Al sacar ataques, el bloque se oye más débil. Se compensa con **ganancia gradual** (`gananciaDb`, rampa de 0,38 s), sin
agregar instrumentos, y se conserva lo que suena en los medios (colchón y acordes): subir sólo bajo y bombo no da
presencia.

Medido en el reel de QA, media del tramo contra la versión sin compensar: **+2,25 dB** en el primer bloque 3D,
**+1,15 dB** en el segundo y **+0,35 dB** en el tercero; el resto igual. Son de ese tema: sirven de primera prueba.
En otro, medir el bloque vecino con música completa, acercar el nivel y decidir **de oído**.

## 5. Medir y escuchar son cosas distintas

- Medido: LUFS, pico (que no pase de −1 dBTP en el archivo final; el AAC lo sube) y media por bloque. El ejemplo dio
  −18,5 LUFS y −1,7 dBTP. La entrega de QA quedó en −18,6 LUFS y −0,8 dBTP: ese pico es más alto que lo recomendado.
- Para redes puede quedar bajo: se dice. Para comparar con otra pieza, medir las dos y escucharlas seguidas.
- **Una medición no es una escucha.** Si no se escuchó, el mensaje dice «medido, sin escuchar»; no «suena bien», «sin
  saturación» ni «mejor».

## 6. Montar sin romper el video

La pista se pone sobre el **visual vigente**, copiando la imagen sin recodificar:

```bash
ffmpeg -n -i "<visual-vigente.mp4>" -i "<pieza>/musica-v1/pista.wav" -map 0:v:0 -map 1:a:0 \
  -c:v copy -c:a aac -b:a 256k -movflags +faststart "<pieza>/musica-v1/entrega.mp4"
```

Verificar (`-n` no pisa un archivo que ya existe):

```bash
# Las dos huellas tienen que ser idénticas
ffmpeg -v error -i "<visual-vigente.mp4>" -map 0:v:0 -c copy -f streamhash -hash sha256 -
ffmpeg -v error -i "<entrega.mp4>" -map 0:v:0 -c copy -f streamhash -hash sha256 -
# Duración del video y del audio
ffprobe -v error -show_entries stream=codec_type,duration -of compact "<entrega.mp4>"
# Un cuadro por cada bloque tocado en alguna vuelta (cambiar el segundo y el nombre)
ffmpeg -n -v error -ss 3.2 -i "<entrega.mp4>" -frames:v 1 "<pieza>/musica-v1/gancho.jpg"
# Sonoridad y pico del archivo final
ffmpeg -hide_banner -i "<entrega.mp4>" -vn -af ebur128=peak=true -f null -
```

Mirar los cuadros: el gancho y cada bloque que se haya cambiado hace poco (en QA, el gancho 3D y la placa de los
ministerios) tienen que ser los nuevos.

**Antiejemplo real:** una mezcla de QA montó el audio sobre el primer corte del reel en lugar del visual vigente. La
huella coincidía… con el archivo equivocado, y se habrían perdido los cambios de imagen. La huella sólo sirve si el
origen es el correcto: se comprueba además con los cuadros.

Comparación A/B del mismo tramo (primero A, después B):

```bash
ffmpeg -n -v error -ss 9.6 -t 8 -i A.wav -ss 9.6 -t 8 -i B.wav \
  -filter_complex "[0:a][1:a]concat=n=2:v=0:a=1" comparacion-A-B.wav
```

## Entrega

`entrega.mp4`, la pista suelta en mp3 (`ffmpeg -n -i pista.wav -b:a 192k pista.mp3`), qué cambió en una línea, los
números medidos y si se escuchó. Cómo se muestra: `video-entrega`. Y se espera el sí.

## Si falla

| Síntoma | Qué hacer |
|---|---|
| `fluidsynth falló` o falta el SoundFont | revisar los paquetes; `SF2=/ruta.sf2` si está en otro lado |
| El script marca hueco o solapamiento | cada `inicio` es el `fin` anterior |
| Suena vacío en los bloques 3D | voces más centradas (53–69) y después +0,5 dB por vez |
| Un salto de volumen en el corte | menos diferencia de `gananciaDb` entre vecinos |
| Pico alto | bajar `lufs` de a 1 |
| «Chilla», «satura», «aburre» | las hipótesis de la skill, una por vez y con A/B |
| Las huellas difieren | se recodificó o es otro visual: rehacer con `-c:v copy` |
| El usuario rechaza dos vueltas | preguntar por una referencia de estilo antes de la tercera |

## Checklist

- [ ] Cortes de la música = cortes del video; misma duración.
- [ ] Ningún sonido por objeto 3D que no se haya pedido.
- [ ] Bloques 3D con presencia en los medios y sin saltos.
- [ ] Termina en la tónica, sin corte brusco.
- [ ] Visual vigente, huella idéntica y cuadros revisados.
- [ ] LUFS y pico informados; escucha declarada o no.
- [ ] Versión anterior intacta.

## Ejemplo local, si existe

Sólo en la máquina del usuario y sólo para consultar cuando lo pida:
`contenidos/teclab/en-curso/2026-12-03-reels-restantes/qa-v2/musica-reel-completo-v3/mezcla-equilibrada.mjs`. Su
última línea apunta a sus propios archivos: no se ejecuta para otra pieza.
