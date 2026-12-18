# Teclab RSP 2027: sincronización, agente, bot y automation — Plan de implementación

> **Para ejecutar:** usar la skill `executing-plans` (o ejecutar las tareas en orden en la misma sesión).

**Goal:** Mantener siempre disponible el contenido de RSP y Exámenes Libres 2027 del dashboard de Teclab para que el agente lo recuerde al consultar leads/carreras, el bot de WhatsApp sepa responderlo y una automation semanal de OpenCode avise cambios.

**Architecture:** Un extractor en Node amplía `sincronizar-dashboard.mjs` y guarda el bloque RSP (guía decodificada, planes, carreras, fecha y huella) en el JSON local del dashboard y en el resumen curado `carreras/teclab/rsp-2027.json`. El agente consulta ese resumen por regla en `AGENTS.md`; `contexto-carreras.mjs` genera marcadores para el corpus de Teclab. Una automation semanal de OpenCode ejecuta la sincronización y, si cambia la huella, envía un mensaje a la sesión con el delta.

**Tech Stack:** Node ESM (`node:fs`, `node:crypto`, `vm`), JSON de corpus de ventas, OpenCode automations (trigger cron, acción Code Mode).

---

### Task 1: Extraer RSP del dashboard en el sincronizador

**Files:**
- Modify: `herramientas/app-teclab/sincronizar-dashboard.mjs`
- Modify: `herramientas/app-teclab/LEER.md` (documentar el bloque RSP y la guía local)
- Verify output: `carreras/teclab/dashboard-comercial.json`, `carreras/teclab/rsp-2027-guia.html`

**Step 1:** Ampliar `leerLiteral` para aceptar literales string (la guía viaja en `RSP_2027_HTML_B64`, con comillas simples), además de objetos/arrays como hoy.

**Step 2:** Agregar extracción de `RSP_STUDY_PLANS_1A_2027`, `RSP_CAREER_PATHS` (sin las imágenes base64) y `RSP_2027_HTML_B64` decodificado. Guardar la guía decodificada en `carreras/teclab/rsp-2027-guia.html`.

**Step 3:** Calcular `huella` SHA-256 con `node:crypto` sobre el HTML de la guía, los planes y los caminos de carreras. Extraer la fecha de `Actualización DD-MM-YYYY` del pie de la guía.

**Step 4:** Guardar dentro de `dashboard-comercial.json` la clave `RSP` con `{ actualizacion, huella, planes, carreras, guia, completo }`. Si falta alguno de los bloques RSP, no pisar el `RSP` previo, marcar `completo: false` y avisar en la salida sin romper el resto de los bloques. Imprimir además una línea con la huella y si cambió respecto del JSON previo.

**Step 5:** Actualizar `carreras/teclab/rsp-2027.json` si existe: `meta.guiaActualizacion`, `meta.huella`, `meta.sincronizado` y los campos `nombre`, `proceso` y `plan2027` de cada carrera según `planes`; no pisar los textos curados ni las materias.

**Step 6:** Probar con `node herramientas/app-teclab/sincronizar-dashboard.mjs` dos veces. Esperado: la primera actualiza/crea el bloque `RSP`; la segunda informa la misma huella y no marca cambio RSP.

### Task 2: Resumen curado y regla del agente

**Files:**
- Create: `carreras/teclab/rsp-2027.json` (local, gitignorado)
- Modify: `AGENTS.md`
- Modify: `docs/rutinas.md` (dejar registrada la automatización si corresponde)
- Keep updated: `ventas/procesos-teclab.html`

**Step 1:** Crear `carreras/teclab/rsp-2027.json` con estructura `meta`, `beneficio`, `carreras` (siete ids `TEC-...` con nombre, proceso, materias y URL del plan 2027), `requisitos`, `validacion`, `examen`, `circuito`, `links` y `antecedentes`. Tomar los datos de la guía del dashboard y del resumen ya revisado; no incluir precios.

**Step 2:** Agregar en `AGENTS.md` una regla breve que indique consultar `carreras/teclab/rsp-2027.json` cuando se pregunte por un lead o una carrera de Teclab, recordar el beneficio RSP/Exámenes Libres si la carrera está entre las siete y decir que no aplica en las demás. Mencionar que Data Science es RSP y las otras seis son Exámenes Libres.

**Step 3:** Verificar que el JSON parsee (`node -e "JSON.parse(require('fs').readFileSync('carreras/teclab/rsp-2027.json','utf8'))"`) y que no contenga rutas absolutas.

### Task 3: Marcadores de RSP y respuesta del bot

**Files:**
- Modify: `herramientas/ventas/rutas.mjs` (agregar `RSP_TECLAB_2027 = path.join(CARRERAS_TECLAB, 'rsp-2027.json')`)
- Modify: `herramientas/ventas/contexto-carreras.mjs` (leer el resumen y agregar `rspAplica`, `rspProceso`, `rspMaterias` a las carreras de Teclab alcanzadas)
- Modify: `ventas/corpus/teclab.json` (nueva intención `rsp` con preguntas y tres respuestas: general, carrera alcanzada y carrera no alcanzada; las respuestas de carrera usan `{rspProceso}` y `{rspMaterias}` y `requiere`/`ausente` sobre `rspAplica`)
- Modify: `herramientas/ventas/tests/contexto-carreras.test.mjs` (test de marcadores para Data Science, Programación y una no alcanzada)
- Modify/Create test in `herramientas/ventas/tests/` para verificar que la intención `rsp` propone la respuesta correcta en los tres contextos.

**Step 1:** Escribir primero los tests de marcadores y de la intención; correrlos y ver que fallan.

**Step 2:** Implementar la carga del resumen en `contexto-carreras.mjs`. Mapear por nombre de carrera; sólo las siete del piloto reciben `rspAplica: 'si'`, `rspProceso` (`Reconocimiento de Saberes Previos (RSP)` para Data Science; `Exámenes Libres` para las seis) y `rspMaterias` con las cuatro materias unidas en texto legible.

**Step 3:** Agregar la intención `rsp` al corpus de Teclab con textos que salgan de la guía: 4 materias + Práctica Profesional → 1 año de cursada + trabajo final; mínimo 2 años de experiencia y tareas relacionadas; documentación; validación documental previa de 24 hs hábiles; pago habilitado sólo con documentación aprobada; examen de 15 preguntas por materia, mínimo 5/10, hasta dos intentos; si no aprueba el segundo, la materia pasa a cursada regular con costo. En la respuesta de carrera alcanzada incluir proceso y materias; en no alcanzada aclarar que el piloto 1A 2027 aplica a las siete carreras y nombrarlas. En general, explicar el beneficio y pedir carrera/experiencia.

**Step 4:** Correr `node --test herramientas/ventas/tests/contexto-carreras.test.mjs` y el test nuevo de la intención. Esperado: PASS.

### Task 4: Regenerar páginas y correr controles de ventas

**Files:**
- Generated: `ventas/entrenar-bot.html`, `ventas/buscador-carreras.html`

**Step 1:** Correr:
```bash
node --test herramientas/ventas/tests/*.test.mjs
node herramientas/ventas/auditar-instituciones.mjs
node herramientas/ventas/generar-entrenador.mjs --descuento-beneficio 10
node herramientas/ventas/generar-buscador.mjs --descuento-beneficio 10
```
Esperado: tests en PASS, auditoría sin errores nuevos y ambas páginas regeneradas.

**Step 2:** Probar a mano en el bot: consulta general de RSP, consulta con Data Science y Programación (alcanzadas) y con Seguridad Informática o Cloud Administration (no alcanzada). Confirmar que el texto reemplaza `{rspProceso}` y `{rspMaterias}` sin llaves sueltas.

### Task 5: Crear la automation semanal y verificar

**Files:**
- No versionados; automation creada con `tools.automation.create`.

**Step 1:** Crear la automation `Teclab · novedades RSP 2027` con trigger cron `0 9 * * 1`, `tz: "America/Argentina/Buenos_Aires"`, acción `code`. El código debe ejecutar `node herramientas/app-teclab/sincronizar-dashboard.mjs`, leer la huella RSP del JSON local, comparar con `input.state`:
- sin cambio: devolver estado actualizado, sin `send`;
- con cambio: devolver `{ state: {...}, send: { prompt: "Cambió la sección RSP 2027 del dashboard de Teclab... Actualizá el resumen curado y el corpus, corré las pruebas y avisá el delta." } }`;
- con error de descarga o RSP incompleto: no modificar archivos, guardar `error` en el estado y avisar sólo si no se avisó ya.
Verificar que la acción Code Mode tenga autorización para el comando o resolverlo con `fetch`/lectura de archivos si `tools.shell` no está disponible.

**Step 2:** Confirmar con `tools.automation.list` que queda `active`, con `nextDueAt` el próximo lunes 9:00 y sin `expires`.

**Step 3:** Correr `npm run check` en la raíz. Esperado: skills/lint/typecheck/tests en PASS.

**Step 4:** Revisar `git diff --cached` y commitear sólo los archivos propios (`AGENTS.md`, `herramientas/app-teclab/sincronizar-dashboard.mjs`, `herramientas/app-teclab/LEER.md`, `herramientas/ventas/rutas.mjs`, `herramientas/ventas/contexto-carreras.mjs`, `herramientas/ventas/tests/...`, `docs/plans/...`, `docs/rutinas.md` si cambia). Los archivos de `ventas/` y `carreras/` son privados y no se commitean. Push a `main` y verificar el workflow.
