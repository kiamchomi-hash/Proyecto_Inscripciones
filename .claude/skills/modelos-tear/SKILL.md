---
name: modelos-tear
description: Buscar carreras, envíos duplicados y estados imposibles en el Worker del CAU con modelos de Tear (cloudflare/tests/tear/*.tear.ts) sobre una D1 en memoria. Usar al tocar el outbox, las colas, los crons, los formularios o cualquier código que lee y después escribe en D1 con un await en el medio; al leer el informe diario de Tear o un aviso «modelos de Tear» en Telegram; al reproducir un token tpbt1_; o cuando se pida «romper», estresar o buscar bugs de concurrencia. No sirve para validaciones de un solo caso: eso va en los node:test de siempre.
---

# Modelos de Tear del CAU

Tear (`@anomaly/tear`, devDependency de `cloudflare/`) ejecuta acciones sobre el código real en miles de órdenes, superpone dos a la vez y comprueba invariantes después de cada paso. Si una falla, la reduce a los pasos mínimos y da un token que la reproduce exacta. La guía general de la herramienta es la skill `tear`; esta dice cómo se usa acá.

## Lo que ya hay

| Pieza | Dónde |
| --- | --- |
| Modelos | `cloudflare/tests/tear/*.tear.ts` (hoy: `outbox.tear.ts`) |
| D1 de prueba | `cloudflare/tests/tear/d1-sqlite.ts`: `bun:sqlite` con todas las migraciones; cada sentencia cede el turno como un round-trip real |
| Corredor | `herramientas/tear.mjs`: por modelo corre el código real (`--fixed`) y el mutante (`--plant-bug`) |
| Comandos | `npm run tear` (diario: 1000 trials, informe, aviso), `npm run tear:rapido` o `cd cloudflare && npm run test:tear` (200 trials, sin aviso) |
| Automatización | `cau-tear.timer` de systemd, 10:30 todos los días; unidades en `herramientas/sistema/` |
| Informe | `herramientas/vigilancia-logs/tear/<fecha>/informe.json` (fuera de Git) |
| Agente | `cazador-tear`: lee el informe, reproduce y explica; escribe modelos nuevos sólo si se lo piden |

Tear necesita Bun en el PATH (está en el bin de nvm). No entra en `npm run check` ni en GitHub Actions: corre en la máquina de casa.

## Leer el resultado

- `ok`: el código real pasó y el mutante del modelo cayó. Es el único verde que vale.
- `bug` (salida 1): el código real violó una invariante. **Primero se descarta que el modelo esté mal** (la invariante pide algo que el código no promete): ya pasó una vez con `reintentar`, que devuelve un `error` a `pendiente`. Recién después se trata como bug real.
- `mutante-vivo` / `no-corrio` (salida 2): el modelo ya no prueba nada o no arrancó (falta Bun, cambió una migración, cambió una firma). Se arregla el modelo, no el código. Es lo esperable después de reescribir el SQL del outbox: el mutante `reclamo-sin-exclusion` reemplaza texto exacto, y si ese texto ya no existe, no muta nada. Es una alarma de mantenimiento, no un bug.

Reproducir: el informe trae la línea `replay` lista para pegar (`cd cloudflare && npx tear test … --replay tpbt1_…`). Con `--twice` confirma que se repite igual; con `--record dir` y `npx tear view dir` se recorre paso a paso.

## Escribir un modelo nuevo

Seguir la skill `tear` en pasadas: uno chico primero.

1. **Elegir un blanco con lectura y escritura separadas por un `await`**: es donde vive la carrera. Candidatos que todavía no tienen modelo: alta y baja del newsletter (`src/datos/newsletter.ts`), reserva del mail de precio (`src/datos/repositorio.ts`), barrido de IndexNow y crons que se pisan, alta de formularios con efectos (`src/api/formularios.ts`).
2. **Host local con `crearD1Sqlite()`**: abre una base nueva por trial. Las filas de prueba son sintéticas (`@example.invalid`), nunca datos reales.
3. **Los transportes externos son dobles que anotan**: Telegram, SMTP y HubSpot nunca se llaman de verdad. La acción decide qué responde el doble.
4. **`concurrency: 2`** y la acción que compite ofrecida más de una vez en `choices`.
5. **Invariantes con nombre** sobre lo que se ve (filas, llamadas anotadas), sin reimplementar la lógica.
6. **Mutante obligatorio**: `bug: "<nombre>"` en el `test`, y el host lo arma cuando `ctx.bug` coincide. Si el archivo bajo prueba tiene cambios de otro sin commitear, no se toca: se muta el SQL con el parámetro `mutar` de `crearD1Sqlite` (así se hizo `reclamo-sin-exclusion`).
7. **Verificar los tres estados**: `--fixed` pasa, `--plant-bug` falla con la invariante esperada, el token se repite con `--twice`. Después `npm run tear:rapido`.

## Reglas

- Un bug real que encuentre Tear **no se arregla dentro del modelo** ni se tapa con `knownBug` sin avisar: se informa al usuario con el replay, y el arreglo va en `src/` con su prueba de `node:test` que lo fije.
- No conectar los modelos a la D1 de producción, a `wrangler dev` remoto ni a ningún servicio externo.
- Lo que no hace falta aleatorizar no va al modelo: un caso fijo es un `node:test`.