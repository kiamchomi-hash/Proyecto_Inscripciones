---
name: folletos-carrera-teclab
description: Armar o corregir los folletos A5 doble faz por carrera de Teclab (las tecnicaturas activas, para imprenta y WhatsApp). Junta en un solo lugar las referencias elegidas con el usuario, las reglas que salieron de ellas y las skills que se combinan (piezas_teclab, piezas_teclab2, lienzo-de-diseno, piezas-para-el-publico, diseno-uiverse, calcar-imagenes). Usar ante cualquier pedido de folleto, flyer o ficha impresa de una carrera de Teclab, o al sumar referencias nuevas a esa serie.
---

# Folletos por carrera de Teclab

Un folleto A5 doble faz por cada tecnicatura activa de Teclab. Esta skill no
reemplaza a las otras: dice **cuáles se usan, qué manda cuando chocan y dónde
están las referencias**. Lo de marca sale de `piezas_teclab`, el texto de
`piezas-para-el-publico`, el armado y la salida a imprenta de `lienzo-de-diseno`.

## Dónde está todo

| Qué | Dónde (desde la raíz del repo) |
|---|---|
| Carpeta de trabajo | `contenidos/teclab/en-curso/2026-12-18-folletos-carreras/` |
| **Página de referencias** (abrirla primero) | `…/referencias/index.html` |
| Textos oficiales y recursos de cada pieza | `…/referencias/LEER.md` |
| Descartes | `…/referencias/descartes-uiverse.txt`, `…/referencias/descartes-referencias.txt` |
| Base técnica (estilos, exportador, render 3D, datos) | `…/base/` |
| Datos por carrera, bajados de la D1 | `…/base/datos/<slug>.json` y `_indice.json` |
| Material del Dashboard Comercial (18/12/2026) | `contenidos/teclab/oficial/dashboard-2026-12-18/` |
| Folletos Canva nuevos por carrera (referencia principal) | `carreras/teclab/pdfs/` (gitignorado) |

El detalle de cada sección de la página está en
[references/referencias.md](references/referencias.md).

## Skills que se combinan

| Skill | Qué aporta acá |
|---|---|
| `piezas_teclab` | Paleta, Poppins, logo original, aval y composición A (placa de carrera). La D es el folleto con toda la oferta: no aplica a uno por carrera. |
| `piezas_teclab2` | Panel azul, papel gris, píldora de contorno: aparece en varias piezas oficiales nuevas. Se toma la composición, no el B/N obligatorio. |
| `lienzo-de-diseno` | Las seis capas (fondo, disposición, imágenes, tipografía, cohesión, detalles) como **orden de construcción**, medidas de impresión y control de salida. |
| `piezas-para-el-publico` | Sólo texto para quien lee; pisos de contraste, CTA sólido, verde de WhatsApp, cifras con peso. |
| `diseno-uiverse` | Sólo las piezas marcadas para Teclab, sin los descartes. |
| `calcar-imagenes` | Logo de Teclab, escudos y logos de cocreadoras se calcan del original, nunca se redibujan. |

## Qué manda cuando chocan

- **Sin aprobación por paso.** El usuario pidió los folletos terminados de punta
  a punta y criticarlos al final. Las seis capas de `lienzo-de-diseno` se
  respetan como orden, pero no se frena en cada una ni se muestran tres o seis
  opciones. Tampoco se muestran direcciones antes de empezar (`diseno-uiverse`).
- **No se diseña hasta que el usuario cierre las referencias.** Si suma
  referencias nuevas, se guardan y se muestran; recién con su ok se arranca.
- **Piezas de terceros: sólo la ubicación.** Las fotos de las piezas oficiales
  que pasó el usuario son de IA y están mal resueltas: se toma dónde va cada
  elemento, nunca la imagen ni su estilo.
- **Datos de la fuente, no de piezas.** Plan, duración, título y salidas salen
  de la D1 (`node herramientas/d1.mjs "<SQL>"`, sólo lectura) y de los PDF
  oficiales del dashboard. `carreras/teclab/planes-teclab.json` está
  desactualizado.
- **Tipografía:** manda `piezas_teclab` (Poppins), no la Inter 900 de
  `lienzo-de-diseno`; el nombre de la carrera y el gancho van en Bebas Neue
  (OFL, `base/recursos/fuentes/`): la condensada más cercana a la de las piezas
  oficiales nuevas y la que ya usa la biblioteca UIverse del usuario
  (`mias/recortes-papel-inclinados-emilylonetto`).
- **Referencias: manda la lista elegida con el usuario** (`referencias/index.html`),
  aunque incluya piezas en curso: sobre la regla de `lienzo-de-diseno` de mirar
  sólo `aprobados/`. Los datos igual salen de la fuente, nunca de una pieza.
- **Colores del fondo: los que usan las piezas de esa lista** (navy o negro con
  barrido de luz azul, pleno azul, papel gris), sobre la base por familia de
  `piezas_teclab/references/fondos.md`. De `fondos.md` sigue valiendo no repetir
  el fondo de otra pieza y que el fondo no ilustre el tema.

## Reglas de esta serie

- Paleta: azul `#0055F0`, navy `#0C1824`, cian `#4AE2E7`, papel `#F0F0F6`.
  Nada de violeta ni del cian del sitio.
- Recursos oficiales nuevos que se pueden usar: corchetes azules en el titular,
  arco azul o cian translúcido detrás de la persona, sello de lacre «Título
  oficial», píldora «Nueva carrera», cinta «EN SINCRO CON VOS», remate
  «Educación ▶ en sincro con este mundo», preguntas entre comillas con la
  respuesta en cian, áreas de trabajo en círculos con rótulo en píldora navy.
- Escudos del Ministerio en blanco y afuera de cualquier tarjeta, con «Título
  oficial» pegado a ellos, no en otra caja (`piezas_teclab`). Logo de
  cocreadora sólo en las cocreaciones reales (Programación–Avenga,
  Cloud y Data–AWS Academy, Customer Experience–Zendesk, Inbound–HubSpot,
  Marketing Digital–Google, QA–Microsoft, Redes–Cisco). «Mercado IT» o
  «Sector productivo» no son cocreadoras.
- Cifras de pauta («9 de cada 10 empleadores consultados…», «Convenios con más
  de 2.400 empresas») sólo citadas igual que en la pieza oficial.
- Recorrido acelerado 2027 (Reconocimiento de Saberes Previos): sólo en las
  carreras que tienen plan «Ingreso 1A 2027» y siempre con su condición
  («hasta 4 materias, sujeto a evaluación y aprobación»). La duración regular
  sigue siendo 2 años. Si va o no en el folleto lo decide el usuario.
- 3D y persona: ver «Decisiones de cada folleto». Nunca se rellena un espacio reservado con una
  imagen ya usada en otra pieza ni con fotos de banco.
- Contacto del CAU: WhatsApp con su botón verde y la dirección de la sede según
  `cau_brand`.
- Nunca usar las fotos de WhatsApp del 21/11 de Descargas (son de un local del
  usuario) ni la pieza «institucional CAU 1». De la oferta académica del CAU
  sirven sólo las páginas 1, 2, 3 y 6.

## Decisiones de cada folleto

La composición es libre en cada carrera: fondo, disposición, tamaños y qué
recursos oficiales se combinan. Programación es un ejemplo, no un molde. Lo
determinista es **qué se decide, entre qué opciones y que quede declarado**:
nada se omite en silencio.

| Decisión | Opciones | Cómo se declara |
|---|---|---|
| Persona | Va o no va, en cualquier carrera. Si va, **la genera el usuario después**: el espacio queda reservado. Manda sobre `piezas_teclab` (pauta e `imagenes_personas/` no se usan acá). | «Persona: sí/no, por…» y el prompt. |
| Objeto 3D | Va o no va, en cualquier carrera. Sólo 3D que ya existan: los 324 modelos (variante `-teal` con `base/foto-3d.mjs`), los propios de la carrera en `2026-12-13-3d/<slug>/` o el que pase el usuario. Uno nuevo se pide aparte con `recursos-3d-teclab`. No tomar el primero que haya: evaluar si cuenta la carrera en esta pieza. | «3D: sí/no, cuál, por…», y si convendría encargar uno nuevo y cuál, para que decida el usuario. |
| Fondo y recursos | Los de «Reglas de esta serie», combinados como pida la pieza. | Qué recursos y de qué referencia salen. |
| Gancho | Texto de una pieza oficial de la carrera, textual y sin alternativas. Si la carrera no tiene pieza oficial, tres alternativas con su motivo (`copywriting`) y elige el usuario. | Qué pieza, o las tres alternativas. |
| Datos | D1 + PDF Canva oficial, textuales. | Qué se dejó afuera por espacio. |
| Logo | Si va, dónde y con qué peso; no arriba por reflejo (`lienzo-de-diseno`). | «Logo: dónde, por…». |
| Lo que decide el usuario | Recorrido acelerado 2027, cifras de pauta. | Se pregunta, no se pone por defecto. |

Nunca: fotos de banco, imágenes o fondos ya usados en otra pieza.

## Cómo se trabaja

En este orden; ninguno se saltea. Entre paréntesis, la skill de donde sale.

**Antes de empezar**
1. Abrir `referencias/index.html`, leer `LEER.md` y **mirar todas las hojas
   del índice, una por una**, incluidas las de fotos y pauta: de ellas sale la
   composición aunque la imagen no se use. Si se decide saltear alguna, se le
   avisa al usuario antes de diseñar, no al entregar.
2. Escribir, sin mostrar, a quién va dirigido y qué dice, y listar el material
   visual que hace falta; lo que exista se busca ya (`lienzo-de-diseno`,
   `piezas-para-el-publico`).
3. Mirar al menos tres piezas oficiales de la carrera o de su familia
   (`piezas_teclab`, `piezas_teclab2`).
4. Leer `piezas_teclab/references/fondos.md` para no repetir el fondo de otra
   pieza (`piezas_teclab`); los colores salen de la lista de referencias.

**Durante**
5. Anotar las decisiones de la tabla y, para cada una, de qué pieza oficial sale
   (`piezas_teclab`).
6. Construir en el orden de las seis capas, con una captura numerada por capa en
   `<slug>/capturas/` y el recorte ampliado de lo que se tocó
   (`lienzo-de-diseno`).
7. Gancho y 3D según la tabla: sin alternativas si hay pieza oficial, y sólo 3D
   existentes.
8. Varias carreras van en paralelo (`/flota-opus`), una por hijo con su carpeta;
   `base/` no la toca ningún hijo.

**Antes de entregar**
9. `node .claude/skills/piezas-para-el-publico/scripts/verificar-textos.mjs <slug>/`
   y leer el listado completo (`piezas-para-el-publico`).
10. Comparar lado a lado con la pieza oficial más parecida: paleta, peso del
    titular, lugar del logo y pie (`piezas_teclab`).
11. Exportar con `base/exportar.mjs` y hacer el control de salida: medidas
    reales con `node .claude/skills/lienzo-de-diseno/scripts/medidas-impresion.mjs
    --formato=A5 --orientacion=vertical --png=<archivo>`, zona segura de 6 mm
    (≈24 px del artboard), resolución efectiva de cada imagen y el QR leído con
    `zbarimg` del archivo final (`lienzo-de-diseno`).
12. Comparar cada logo con su original al mismo tamaño (`calcar-imagenes`).
13. Comparar con 2-3 folletos de institutos del rubro, locales e internacionales
    (`diseno-uiverse`).

**Al entregar**
14. Una línea por decisión con la pieza oficial de la que sale, los espacios
    reservados con su prompt y lo que quedó pendiente (`piezas_teclab`).
15. Si el usuario aprueba, preguntar si pasa a `contenidos/teclab/aprobados/`
    con su `ficha.md`; con su sí se copia y se borra de `en-curso/`
    (`lienzo-de-diseno`).

## Si algo no cierra

| Problema | Qué hacer |
|---|---|
| Las imágenes adjuntas en el chat no quedan como archivo | Pedir que las deje en `referencias/de-terceros/` o que las reenvíe. |
| El dato de la D1 y el PDF oficial no coinciden | Preguntar cuál vale; no elegir solo. |
| Falta persona o 3D | Dejar el espacio reservado y avisar: prompt para la persona, modelo propuesto para el 3D. |
| El texto no entra en su caja | Ajustar el texto, no achicarlo hasta que no se lea. |
| `foto-3d.mjs` con tiempo > 0 devuelve el cuadro inicial | Sacar el cuadro del `.webm` con alfa del modelo: `ffmpeg -c:v libvpx-vp9 -sseof -0.2 -i <modelo>.webm -frames:v 1 -pix_fmt rgba <salida>.png` y recortar al contenido. |
| Sello de lacre «Título oficial» | Es la foto de un lacre, no un dibujo: usar `base/recursos/sello-titulo-oficial.png` (204 × 208 px, recortado de `de-terceros/parte5-07.jpg`; alcanza hasta ~70 px del artboard a 300 ppp), pegado a los escudos. Nunca redibujarlo. Si hace falta más grande, pedir el original al usuario. |
| Cinta o texto contra el borde | El texto va dentro de la zona segura de 6 mm (≈24 px del artboard); la banda puede ir a sangre, el texto no. |
| Referencia nueva | Guardarla, anotarla en `LEER.md`, regenerar la hoja con `hoja-carpeta.py` y sumarla a `index.html`. |
