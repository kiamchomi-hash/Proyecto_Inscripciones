---
name: locucion
description: Escribir el guion de una locución para ElevenLabs y llevarla al video — elegir la voz, escribir cada palabra para que la diga bien (voseo, sheísmo rioplatense, énfasis, marcas, siglas), generar, cortar por frase y montar debajo de la música. Usar cuando se pida un guion para voz, una voz en off, una locución con ElevenLabs, o cuando una palabra de la voz "suena rara". Recoge los errores y aciertos del reel de Desarrollo de Videojuegos de Teclab (29-30/11/2026).
---

# Locución: del guion a la voz montada

El texto que se lee en pantalla y el texto que se le manda a la voz **no son el
mismo**: el segundo se escribe para que el modelo lo diga bien. Esta skill fija
cómo se escribe ese segundo texto, cómo se elige la voz y cómo se monta. Va
junto con `remotion` (paso 6) y `pista-musical`.

## El flujo

1. **Guion por bloque**, una frase por bloque del video, escrito con las
   palabras del usuario. Los números en palabras («cien por ciento»).
2. **Elegir la voz** (ver abajo) con la primera frase real, nunca con la
   muestra genérica.
3. **Generar el guion completo en una sola llamada**: la voz queda pareja.
   Si una frase sale mal, se regenera **sólo esa** y se reemplaza.
4. **Cortar por frase** y montar cada una al inicio de su bloque.
5. **Mezclar**: la música baja debajo de la voz.
6. **Mostrar el video completo con sonido** y corregir de a una frase.

## Elegir la voz

- Con el MCP de ElevenLabs: `creative_list_voices` con `languages: ["es"]`,
  `accent: "argentine"` y, si se sabe, `gender`, `age`, `use_cases`. Se
  bajan **todas** las muestras (no gastan créditos) a una carpeta numerada con
  una tabla (`VOCES.md`) y se **igualan de volumen** antes de mostrarlas
  (`loudnorm=I=-14`): sin eso, muchas no se escuchan y se descartan por bajas.
- El usuario elige escuchando; se le **abren los archivos**, no se le pasan
  rutas para buscar.
- Después se prueba la primera frase del guion con 3 a 5 finalistas.
- Plan gratis: 10 000 créditos por mes; cada llamada genera **2 tomas** (~38
  créditos cada una para una frase corta). El contador de la cuenta tarda en
  actualizarse. Una voz puede fallar sin motivo (pasó con Manuel): no se
  reintenta sola.

## Cómo se escribe cada palabra

Lo que funcionó y lo que no, probado con `eleven_v4`:

| Problema | No funcionó | Funcionó |
|---|---|---|
| Suena «latino neutro», no argentino («ya» como «yá») | IPA `/ʃa saˈβes/` (sonaba artificial) | Etiqueta al principio: `[acento rioplatense, argentino]` y el texto normal |
| Voseo perdido («sabes») | — | La tilde escrita («sabés», «aprendé») más la etiqueta de acento |
| Una palabra destacada que «salta» | `INFO` (toda en mayúsculas grita), `ínfo` (tilde exagera) | Mayúsculas sólo en la sílaba tónica: `INfo` |
| IPA entre barras | Con etiquetas, la leyó en voz alta: «barra info barra» | Evitar la IPA; resolver con ortografía, tilde o mayúscula de sílaba |
| Tono | `...` antes de una opción la vuelve dudosa; `¡ !` la vuelve entusiasta; un punto entre «WhatsApp» y «o escribí» suena a agregado de último momento | Una sola oración de corrido y una etiqueta de tono para todo: `[calmo, cercano]` |
| Marcas (Unity, Unreal Engine) | — | Salieron bien escritas normal; si no, escribirlas como suenan |

Reglas:

- **Una etiqueta de tono para toda la frase.** Cambiar de etiqueta a mitad
  (`[calmo] … [seguro] …`) hace que la segunda parte suene a otra persona.
- **No poner en mayúsculas una sigla entera** salvo que se quiera gritar.
- **Las palabras cortas sueltas (la conjunción «o») el modelo las estira.**
  Ningún texto lo corrigió: se corrige editando el audio (abajo).

## Cortar y editar el audio

- **Ubicar cada cosa midiendo**, no a oído:
  `teclab-carreras/musica/envolvente.py <archivo> <desde> <hasta>` imprime cada
  10 ms la energía grave (vocales) y aguda (la «s», la «f», la «ch»).
- **Corte por frase con `silencedetect`** (`noise=-30dB:d=0.12`), y antes de
  cortar **mirar los agudos después del silencio**: una «s» final queda
  justo después y se pierde. Pasó con «Videojuegos», que quedó «Videojuego».
- **Acortar una vocal estirada**: `atrim` del tramo y `atempo=2.5` (no cambia
  la altura). A 1,6× seguía estirada; 2,5× quedó natural.
- **Pausas**: se insertan con `anullsrc` y `concat`. Las que pidió el usuario
  en el cierre: 0,5 s después de «WhatsApp» y **ninguna** antes de la palabra
  destacada (separarla la aísla).
- Cada edición se guarda como archivo nuevo, con un nombre que diga qué cambió,
  y se borran las versiones descartadas cuando el usuario lo pide.

## Montaje en Remotion

- Una `<Sequence>` con `<Audio>` por frase, desde el inicio del bloque más
  ~0,3 s (9 cuadros). Las duraciones de cada frase se miden con `ffprobe` y
  quedan en una constante.
- La música baja a 0,3 mientras habla la voz y vuelve en 6 cuadros
  (`volume={(f) => …}` con `interpolate`).
- Si una frase no entra en su bloque, se pregunta antes de cambiar la duración:
  la pista musical está medida contra esos cortes.

## Errores que ya pasaron y no se repiten

- **Generar todo de una sin mostrar.** El usuario quiere ver cada paso: primero
  la frase de prueba, después la locución, después el montaje.
- **Preguntar «¿cuál toma 2?» sin abrir los archivos.** Se abren en el
  reproductor, uno tras otro, y se dice el orden.
- **Repetir intentos a ciegas.** Después de dos generaciones que no resuelven
  una palabra, se pasa a editar el audio o se propone cambiar el texto.
- **Pantalla y voz no tienen que decir lo mismo palabra por palabra**: en el
  cierre la voz dice «en los comentarios» y la pantalla sólo «o escribí INFO».

## El MCP de ElevenLabs

Servidor alojado `https://api.elevenlabs.io/v1/mcp` (el local está deprecado),
con OAuth. La app de escritorio de OpenCode no muestra el pedido de
autorización: se lanza `opencode-cli mcp auth elevenlabs` (el binario que trae la app de escritorio)
y se le pasa al usuario el link para pegar en su navegador (vence en ~10 min).
Después hay que reiniciar OpenCode. `creative_generate_speech` exige
`model_id` (`eleven_v4`).
