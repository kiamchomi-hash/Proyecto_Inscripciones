# Bugs del código — índice y estado (actualizado 07/12/2026)

Diez sesiones `deepseek_flash` partieron el repo en unidades con superficie exclusiva.
Cada hijo escribió un solo informe; ningún hijo tocó código.
El coordinador cotejó cada hallazgo contra el archivo real, arregló lo que correspondía y lo verificó con las pruebas del área.

## Informes

| # | Sector | Informe | Hallazgos |
| --- | --- | --- | --- |
| 1 | Formularios (escritura a D1) | `01-formularios.md` | 9 |
| 2 | API admin, auth y tracking | `02-api-auth.md` | 6 |
| 3 | Newsletter y bajas | `03-newsletter.md` | 7 |
| 4 | Vigilancia y recordatorios | `04-vigilancia-recordatorios.md` | 6 |
| 5 | Operativa, colas y outbox | `05-operativa.md` | 8 |
| 6 | Datos/D1 y migraciones | `06-datos-d1.md` | 6 |
| 7 | Entrega, routing y páginas | `07-entrega-routing.md` | 7 |
| 8 | Componentes React y `paginas/` | `08-componentes.md` | 9 |
| 9 | `lib/` transversal | `09-lib.md` | 8 |
| 10 | Herramientas y scripts | `10-herramientas.md` | 12 |

**Total: 78 hallazgos.**

## Estado

- **Arreglados: 55.** Cada uno lleva su línea «Estado: arreglado» dentro del informe, con qué cambió y con qué prueba se verificó. Incluye las 10 altas y el hallazgo 4 de `05` (raíz del bucle de transportes).
- **Refutados: 3.** `07#1` (CSP duplicada), `09#1` (`unescapeHTML`) y `01#6` (marca de agua). La evidencia está dentro de cada informe.
- **Parciales: 4.** `01#8` (remoteip sí, `action` no), `02#5` (comentario sí, límite de tasa no), `03#4` (reconciliación documentada en `sql/`, sin automatizar) y `08#9` (timer del hash sí, scroll de la FAQ no).
- **No aplicados: 16**, con el motivo escrito en cada hallazgo. Los tres grupos:
  - **Piden una decisión de producto o de datos:** idempotencia de formularios (`01#2`), teléfono obligatorio (`01#5`), validación de contenido (`01#4`), token de baja por consentimiento (`03#2`), dedupe del digest (`05#5`), aviso cada 6 h (`04#6`).
  - **Piden una migración o un cambio de esquema:** cursor del newsletter (`03#3`), índice del catálogo (`06#6`), idempotencia de un `sql/` histórico (`06#5`), marca durable del digest (`05#5`).
  - **No se pueden cerrar sin verificar afuera:** `07#5` (topykly `index.md`), `07#7` (405 de Astro), `01#9` (remontaje del script), `10#12` (texto de wrangler), `08#3` (componente sin uso), `02#6` (diagnóstico del operador).

## Cómo se verificó

- `npm run check` de la raíz: **358/358**, con skills, lint y typecheck.
- Paquete `cloudflare`: `tsc --noEmit` limpio, `npm run build` completo y **158/158** pruebas en las suites tocadas (`api`, `crons`, `newsletter`, `formularios`, `envios`, `operativa`, `programados`, `novedades`, `markdown`, `indexnow-cron`, `alerta-cloudflare`, `revalidar`, `runtime`, `produccion-operativa`, `limpieza`, `turnstile`, `cuerpo`, `apoyo-faq-baja`, `contadores`, `analitica`), más `recuperacion` con workerd real y `SIGKILL`.
- Pruebas nuevas para lo arreglado: reserva de 168 h, reclamos huérfanos, baja por correo, días/horarios del aviso de clase, listas y tablas del markdown, entidades fuera de rango, teléfono con `+`, calendario con barra final, umbral de 24 h de precios, indexación con más de 100 URLs.
- Sólo lectura contra producción: `curl -I` de la home y de `/calendario-academico/`.
- `git status`: la flota sólo creó archivos en `odd/bugs/`; los arreglos son del coordinador.

## Fallos previos, ajenos a este trabajo

- `cloudflare/tests/publicacion.test.mjs` («sin la credencial R2») falla también con el archivo de `HEAD`: el script lee el `.env.local` real del repo, así que la prueba no puede simular la ausencia de la credencial.
- `cloudflare/tests/vigilancia.test.mjs` («los fallos se explican») espera el mensaje «mapa de páginas del sitio está vacío», que el código ya no emite; falla igual con `HEAD`.