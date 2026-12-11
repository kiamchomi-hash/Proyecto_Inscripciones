---
name: video-texto
description: Texto en video con Remotion - tipografía, escala y jerarquía, títulos que entran palabra por palabra, resaltador que barre una palabra, subrayados, píldoras y etiquetas, centrado y alineación entre bloques. Usar en el paso 4 de un video (tipografía) y siempre que se toque un título, un resaltado, una palabra clave o texto que «queda raro», «no se lee», «no está centrado» o «cambia de color antes de tiempo». Es una subskill de remotion.
---

# Texto en video

Subskill de `remotion`: el proceso de pasos, la marca y las reglas técnicas
están ahí. Acá va todo lo del texto en pantalla. Lo que se dice también se
escribe (el reel se mira sin sonido) y lo que se escribe sigue
`piezas-para-el-publico`.

## El paso 4: la tipografía

Recién acá entra el texto, **escrito de verdad y con los datos reales**, con las
reglas de `piezas-para-el-publico` desde la primera línea.

- La familia ya está decidida (ver «La marca»). Lo que se resuelve es la
  **escala**, el tracking y el interlineado, declarados en un solo lugar.
- **El cuerpo del titular se calcula por ancho, no se fija**, y se juzga en el
  still reducido a un cuarto: lo que no se lee en la miniatura no se lee de lejos
  ([references/oficio.md](../remotion/references/oficio.md#legibilidad)).
- **Dos datos por placa.** Lo que es igual en todas se dice una vez, al final.
- **Rótulos de sección, casi siempre ninguno**, y nunca la instrucción del
  pedido convertida en copy («Una fuerte de cada área»).
- **Si falta un dato**, el elemento va sólo con lo que sí es cierto y el
  pendiente va en el mensaje. Nada de «PENDIENTE» en pantalla ni de un número
  inventado.
- **Si el texto no entra en su caja, se ajusta el texto**, no se achica hasta que
  no se lea. Si la caja tiene que cambiar, eso es tocar el paso 1: se pregunta.
- Códigos internos, números de resolución y nomenclaturas no van.


## Títulos de reel: palabra por palabra y una sola palabra clave

Lo aprobado en los reels de Teclab (Videojuegos y Programación, 11/2026):

- **La frase entra palabra por palabra** (una cada 5 cuadros, cada una sube y
  escala con un rebote corto). Todo junto y a tamaño medio «no tiene impacto
  de reel».
- **Una sola parte clave por título**, grande y en bold, con el resaltador. Dos
  resaltados compiten: en el gancho se dejó sólo «podés crearlas».
- **El remate tiene que retomar lo anterior**: «Puede ser vos.» se rechazó
  porque «no tiene coherencia con el texto»; quedó «Cada app que usás la
  programó alguien. Vos también podés crearlas.».
- **Título y elementos que lo acompañan, en un bloque**: las tecnologías van
  pegadas debajo del título, no abajo de todo («demasiada separación»).
- **Títulos de bloques hermanos a la misma altura** («alinearía en Y»): si se
  pasa de uno a otro, el texto no salta.
- **Contenedores al tamaño del texto**: píldoras de ancho fijo «se ven
  horribles»; cada una mide lo que su nombre, en una fila centrada.
- **El texto dentro de una carpeta o caja, centrado en el alto también**: un
  nombre de una línea en una carpeta pensada para dos queda pegado arriba.

## Centrado: el espacio después de la última palabra

Cuando cada palabra es un `<span>` aparte, el espacio duro (`&nbsp;`) va
**sólo entre palabras**. Si cada palabra lo lleva detrás, la línea entera queda
corrida a la izquierda y el título «no está centrado» aunque tenga
`text-align: center`.

```jsx
{texto.split(" ").map((w, i, a) => (
  <Palabra key={i} desde={r(i)}>{w}{i < a.length - 1 ? "\u00a0" : ""}</Palabra>
))}
```

## Resaltador que barre

Falló en varios videos (Videojuegos y Programación, 30/11 y 1/12/2026) de dos
formas opuestas, las dos por atar el color del texto a un umbral y no al
barrido:

- **La letra se oscurece antes de que llegue el fondo**: con
  `color: barre > 0.5 ? oscuro : turquesa`, a mitad del barrido toda la
  palabra pasa a oscuro y la parte sin fondo queda oscura sobre oscuro.
- **La letra no se oscurece cuando el fondo ya pasó**: el texto queda turquesa
  sobre el resaltador turquesa y desaparece («[ ]antalla»).

Lo que funciona (`reel-programacion/previa-celular.jsx`, `TituloReel`):

```jsx
<span style={{ position: "relative", display: "inline-block", padding: "0 16px", color: TURQUESA }}>
  {/* fondo: baja más que la caja del texto para cubrir p, g, q */}
  <span style={{ position: "absolute", top: -fs * 0.02, bottom: -fs * 0.12, left: 0, right: 0,
    background: TURQUESA, borderRadius: 12, clipPath: `inset(0 ${(1 - barre) * 100}% 0 0)` }} />
  <span style={{ position: "relative" }}>{palabra}</span>
  {/* la misma palabra en oscuro, recortada con EL MISMO clipPath */}
  <span style={{ position: "absolute", inset: 0, padding: "inherit", color: OSCURO,
    clipPath: `inset(0 ${(1 - barre) * 100}% 0 0)` }}>{palabra}</span>
</span>
```

El recorte de la capa oscura no puede ser `inset(0 …)` arriba y abajo: el
`clipPath` corta en el borde de la caja y se lleva la cola de la g y la p
(«la g de lógica quedó cortada», 2/12/2026). Va con margen:
`inset(-20% ${(1 - barre) * 100}% -35% 0)`.

Cada letra cambia de color exactamente donde está el borde del resaltador, sin
medir letras. Se verifica con un still **a mitad del barrido**, no sólo con el
cuadro final: el cuadro final de las dos versiones rotas se ve bien.

### Colores del resaltado en Teclab

Medidos el 5/12/2026 en los videos oficiales (`contenidos/teclab/oficial/`,
`VIDEOS TACTICOS DE CARRERA/data.mp4` y `Videos Generales/teclab porque
estudiar 2025.mp4`). Teclab resalta con una **píldora redondeada detrás de la
palabra**, no con un subrayado. Usa tres:

| Píldora | Texto encima | En lo oficial |
|---|---|---|
| Azul Teclab `#0C54EC` (≈ `#0055F0`) | blanco, bold | la más usada: «análisis de datos», «Data Science», «empresas líderes» |
| Casi negro azulado `#141C24` | blanco, bold | «constante cambio», sobre fondos claros o azules |
| Turquesa claro `#7CE4DC` | oscuro | «100% online». La que usan los reels de Videojuegos, Programación y Seguros |

- El barrido de arriba sirve igual con las tres: cambian el fondo y la capa de
  texto recortada (blanca en las dos primeras, oscura en la turquesa).
- **Una sola por reel**, y la misma en toda la serie: si un reel de la serie
  cambia de color, deja de ser parejo con los demás.
- Sobre fondo oscuro, la azul se separa mejor de una carpeta turquesa en el
  bloque siguiente; la casi negra necesita fondo claro o azul para verse.
- Los videos largos de carrera oficiales no resaltan: destacan con bold sobre
  carpetas turquesa o violeta.


## Antes de dar el texto por bueno

- Un still **a mitad de cada animación de texto**, no sólo el cuadro final.
- La miniatura a un cuarto: lo que no se lee ahí no se lee en el celular.
- Las letras con trazos que bajan (p, g, q, j) dentro de su resaltado o caja.
- Legibilidad, cuerpos y texto en pantalla: `remotion`,
  [references/oficio.md](../remotion/references/oficio.md#legibilidad).

## Alineación (reel de Seguros, 12/2026)

- **Todo dentro de los márgenes de 88 px** (cuadro de 1080×1920), también lo que acompaña a un objeto 3D: una
  columna que se pasa del borde se ve «antiestética» aunque esté bien en sí.
- **Una columna se alinea con su vecino, no con el cuadro:** en Seguros la columna de notificaciones arranca a la
  altura del borde superior del mapa y termina a la del inferior.
- **Lo que va a entrar ya ocupa su lugar** (invisible hasta que entra): si la columna se centra con lo que hay en
  cada cuadro, se corre cada vez que llega algo.
- **En una fila de círculos superpuestos**, el desplazamiento entre círculos supera el ancho del ícono más su
  margen, para que se vea entero el ícono de cada uno.