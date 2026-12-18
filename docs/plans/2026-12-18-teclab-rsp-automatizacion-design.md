# Automatización de RSP y Exámenes Libres de Teclab

Aprobado el 18/12/2026. El objetivo no es una pantalla para el usuario: es que el dato de RSP/Exámenes Libres 2027 del Dashboard Comercial de Teclab esté siempre disponible cuando el usuario pregunte por un lead o carrera de Teclab, que el bot de WhatsApp lo pueda responder en el corpus de Teclab, y que una automation semanal de OpenCode detecte cambios en el dashboard y avise en la sesión.

## Alcance

- Ampliar `herramientas/app-teclab/sincronizar-dashboard.mjs` para extraer del dashboard público la guía embebida «Teclab | RSP y Exámenes Libres 2027», los planes `Ingreso 1A 2027`, las carreras alcanzadas con sus materias y la fecha de actualización; calcular una huella del bloque RSP y guardar el resultado en el JSON local del dashboard.
- Mantener un resumen curado local en `carreras/teclab/rsp-2027.json` con el beneficio, carreras, proceso (RSP o Exámenes Libres), materias, requisitos, validación, examen, circuito y links a los planes. Es la fuente que consulta el agente y de la que salen los marcadores del bot.
- Agregar una regla en `AGENTS.md` para que, ante una consulta por un lead o una carrera de Teclab, el agente lea ese resumen y recuerde el beneficio y las condiciones aplicables; si la carrera no está entre las siete del piloto 1A 2027, lo diga.
- Sumar al corpus del bot de Teclab (`ventas/corpus/teclab.json`) una intención de RSP/Exámenes Libres con respuestas para consulta general, carrera alcanzada y carrera no alcanzada. Los marcadores de carrera se generan en `herramientas/ventas/contexto-carreras.mjs` desde el resumen curado. Regenerar `ventas/entrenar-bot.html` y `ventas/buscador-carreras.html`.
- Crear una automation nativa de OpenCode llamada `Teclab · novedades RSP 2027`, semanal los lunes a las 9:00 (America/Argentina/Buenos_Aires): acción Code Mode que ejecuta la sincronización, compara la huella y, si cambió, envía un mensaje a la sesión de creación con el delta para actualizar el resumen curado y el corpus y avisar; si no cambió, queda callada. Si la descarga falla o faltan los bloques esperados, no pisa datos y avisa una sola vez hasta recuperarse.

## Decisiones

- No se modifica la interfaz de la app de Teclab: el usuario no la va a mirar; el foco es el agente, el bot y la automation.
- La automation no toca el sitio ni la base de datos. Los archivos de trabajo y el corpus están gitignorados; los cambios versionados de código/documentación se revisan y commitean aparte.
- La automatización semanal corre mientras la PC y el servicio de OpenCode estén encendidos. Si se necesita que corra con la app cerrada, se puede pasar a systemd más adelante.
- Las respuestas del bot salen sólo de la guía oficial del dashboard y no prometen más de lo que ésta publica: validación documental previa, 4 materias + Práctica Profesional, 1 año de cursada + trabajo final, 2 años de experiencia, 15 preguntas por materia, mínimo 5/10 y hasta dos intentos.
- El aviso de cambios se entrega en esta sesión de OpenCode, como pidió el usuario; no se usa Telegram.

## Verificación

- Correr la sincronización dos veces: la segunda no debe marcar cambio de huella.
- Verificar que el resumen curado y el JSON del dashboard contengan las siete carreras, los planes, materias y la fecha de actualización.
- Probar la intención nueva del bot en contexto general, en una carrera alcanzada y en una no alcanzada; correr `node --test herramientas/ventas/tests/*.test.mjs`, `node herramientas/ventas/auditar-instituciones.mjs` y regenerar entrenador y buscador.
- Correr `npm run check` antes de commitear y confirmar con `automation.list` que la automation quedó activa y con el próximo vencimiento correcto.
