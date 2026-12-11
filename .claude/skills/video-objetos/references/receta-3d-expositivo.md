# Receta: elementos 3D que explican

Para un bloque en el que el 3D **muestra qué se hace** (probar, automatizar, reportar, medir, armar). Salió del reel
de QA (12/2026). Se reutiliza el método y los valores; **no** su paleta, composición, modelos ni textos, salvo que el
usuario lo pida. Ningún video anterior es una entrada (ver «Piezas anteriores» en `remotion`).

## Entradas

- Qué tiene que entender quien mira, en una frase, y el texto real del usuario (no se inventa copy).
- Tamaño, fps y segundos del bloque, del archivo de guion.
- Paleta de la casa y el fondo ya aprobado.
- La aprobación del paso en curso: un modelo propio **se propone como tal** antes de armarlo.

## 1. ¿Expositivo o decorativo?

Prueba: si se saca el objeto, ¿se pierde información? Si no se pierde, es decorativo: sale de un modelo de licencia
libre, se propone y puede no ir. Si se pierde, es expositivo y tiene que tener **estados que se lean**:

| Idea | Qué se ve | Qué cambia en el tiempo |
|---|---|---|
| Diseñar pruebas | una entrada, una decisión y dos salidas distintas por forma | se enciende un camino y después el otro |
| Automatizar | computadora y celular con los mismos pasos, y un botón de ejecutar | se aprieta y los pasos se marcan en las dos pantallas |
| Reportar un error | un informe con la captura y la zona rota marcada | se marca el defecto |
| Gancho: «algo falla» | celular con una lista; un ítem falla; insignia con el bicho | los ítems se resuelven de a uno; la insignia entra con la falla |

Para otro rubro se mantiene la estructura (entrada → acción → resultado) y se cambian las piezas.

## 2. De dónde sale la geometría

1. Modelo de licencia libre que ya explique la idea ([elementos.md](elementos.md#objetos-3d-e-isométricos)).
2. Si la idea es un **diagrama, interfaz, dispositivo o insignia**, geometría propia de placas biseladas, discos y
   tubos, con el sí del usuario. Un símbolo tomado de una librería (Lucide, ISC) conserva su licencia y se anota.
3. Un objeto reconocible del mundo (joystick, casco, auto) **no** se arma así: se vuelve al punto 1 o se deja el
   boceto de líneas.

## 3. Armar

Punto de partida probado: [escena-expositiva.jsx](escena-expositiva.jsx). Es el gancho de la tabla de arriba.
Dependencias: `remotion`, `@remotion/three` (la misma versión que `remotion`), `three`, `@react-three/fiber`.
Comprobar con `npm ls remotion @remotion/three three @react-three/fiber`; instalar algo es otra decisión.

| Qué | Valor probado | Por qué |
|---|---|---|
| Cámara | perspectiva, `fov` 24, distancia 17 | lente larga: el celular no se deforma |
| Dispositivo | 2,3 × 4,1 × 0,3, radio 0,38, bisel 0,07, giro Y 0,33 rad | el canto tiene que verse |
| Grafito | color `#575b64`, `metalness` 0,75, `roughness` 0,3, entorno `RoomEnvironment` 0,5 | sin entorno el metal sale negro |
| Capas del frente | marco, vidrio negro y pantalla, cada uno más chico y más adelante | evita una lámina plana |
| Luz principal | direccional 1,8 desde arriba a la izquierda, con sombra 2048 | una sola dirección para todo el video |
| Contraluz | direccional 1,4, azulada | separa del fondo oscuro |
| Ambiente | 0,2 | más alto aplana y lava los colores |
| Sombra | plano con `shadowMaterial` (0,45) detrás | sombra real, no un `box-shadow` |
| Bordes | `gl={{ antialias: true }}` (MSAA, normalmente 4×) y `dpr={2}` | sin escalones en cantos y patas |
| Insignia | disco de 0,24 de grueso, aro, bicho extruido 0,11 y patas en tubo | volumen visible de costado |
| Ítems | arrancan en 0,9 s, uno cada 0,32 s, 0,15 s cada uno | se leen de a uno |
| Falla | color, **signo X** e insignia en el mismo cuadro | no depende sólo del color |
| Flotación | ±0,04, ciclo 2,6 s | vivo sin balanceo |

**El movimiento sale de las mismas constantes que el estado** (`T_FALLA` en el ejemplo). No se anima la insignia con
un número aparte. Sin sonidos atados a cada objeto salvo que el usuario los pida (`pista-musical`).

## 4. Mirar

En la carpeta del proyecto de video, con el ejemplo copiado en `src/`; las salidas van a la carpeta de la pieza
(`contenidos/<casa>/en-curso/AAAA-MM-DD-<pieza>/`). Cuadros del ejemplo: antes de la falla (40), en la falla (52) y
asentado (96).

```bash
npx remotion still src/escena-expositiva.jsx expositivo salida/f040.png --frame=40 --gl=angle --scale=0.5
npx remotion still src/escena-expositiva.jsx expositivo salida/f052.png --frame=52 --gl=angle --scale=0.5
npx remotion still src/escena-expositiva.jsx expositivo salida/f096.png --frame=96 --gl=angle --scale=0.5
ffmpeg -n -v error -i salida/f096.png -vf scale=360:-1 salida/f096-movil.png
```

El still que se manda es **en contexto**: con el fondo, el título y las zonas seguras de la pieza, no el objeto solo
sobre gris. Se abre la imagen y se revisa; que el comando termine no prueba nada.

## Checklist a 360 px de ancho

- [ ] Se entiende qué pasa sin leer la bajada.
- [ ] La falla se distingue por forma además de color.
- [ ] La insignia **no tapa** el ítem que falla ni otro dato.
- [ ] Se ve el canto del dispositivo y la sombra.
- [ ] El bicho se reconoce; patas y antenas no desaparecen.
- [ ] Nada queda cortado por el borde ni atraviesa otra pieza (mirar también el cuadro intermedio).
- [ ] La falla, la insignia y el cambio de color ocurren en el mismo momento.

## Si falla

| Síntoma | Qué hacer |
|---|---|
| Cuadro vacío o error de WebGL | agregar `--gl=angle`; un solo `<ThreeCanvas>` por cuadro |
| Metal negro | falta `scene.environment`, o subir su intensidad de a 0,1 |
| Colores lavados | bajar ambiente y luz principal antes de cambiar la paleta |
| Sombra con rayas | ajustar `shadow-bias` / `shadow-normalBias`; no sacar la sombra |
| Sombra cortada | agrandar los límites de la cámara de sombra |
| Bordes dentados | `dpr={3}`; revisar en el render final, no en una ojeada estirada |
| Parece plano | más giro en Y, bisel mayor o contraluz; no un degradado dibujado encima |
| No se entiende en el celular | menos ítems y signos más grandes; no más detalle |
| El render tarda demasiado | `dpr={2}` o sombra 1024, y volver a mirar |

## Ejemplo local, si existe

Sólo en la máquina del usuario y sólo para consultar cuando lo pida:
`contenidos/teclab/en-curso/2026-12-03-reels-restantes/`, con `objetos-qa/` (tres GLB propios y su verificador) y
`qa-v2/previa-gancho-3d/` (el gancho, hecho en Python con supermuestreo 4×). Si no está, la receta alcanza.
