# 08 — Componentes (components/**, paginas/**)

Revisión de bugs reales en el sector de componentes y páginas del sitio. Cada hallazgo está verificado leyendo el código real; lo que no se pudo confirmar queda marcado «a confirmar».

## Hallazgo 1 — alta — Envío duplicado en el formulario rápido de la ficha de Teclab

- **Estado: arreglado (07/12/2026).** `enviar` corta si `listo`, apaga `pidiendoToken` al entrar y limpia el token al éxito, así el efecto no puede reejecutarse. Verificado con `tsc`, `eslint` y el `check` de la raíz (no hay prueba de componente para este archivo).

- Ubicación: components/carreras/formulario-rapido.tsx:96-99 y components/carreras/formulario-rapido.tsx:108-110
- Qué está mal: el efecto `if (pidiendoToken && token) void enviar()` depende de `enviar`, y `enviar` es un `useCallback` que se rearma cuando cambian `valores` y `enviando`. En la rama de éxito se hace `setListo(true)` y `setValores({...})`, pero `pidiendoToken` nunca vuelve a `false`. Al re-renderizar, la identidad de `enviar` cambió, el efecto corre otra vez y la condición sigue siendo verdadera: se dispara un segundo POST con los cuatro campos ya vacíos y el mismo token (que además ya se consumió).
- Cómo se dispara: cualquier envío exitoso. El usuario completa nombre, apellido, mail y teléfono, toca «Enviar», Turnstile entrega el token y, medio segundo después, sale un pedido extra. El segundo pedido lo rechaza el servidor (Token de Turnstile ya usado / payload inválido) y el error queda tapado por el cartel de confirmación, así que nadie se entera. Aun así consume rate limit y suma ruido en /api/formularios.
- Arreglo mínimo propuesto: en `enviar`, apagar la espera apenas se entra (`setPidiendoToken(false)` antes de `setEnviando(true)`) y cortar si ya se envió (`if (listo) return`), o sacar `enviar` de las dependencias del efecto y resolverlo dentro de él.

## Hallazgo 2 — media — `new Date()` en el render del calendario de reserva de clases

- **Arreglado (07/12/2026).** El calendario pinta la fecha recién después de montar, con un marcador del mismo alto: server y cliente coinciden.

- Ubicación: components/clases-apoyo/reserva/reserva-clase.tsx:22-28
- Qué está mal: `MonthlyCalendar` calcula `const now = new Date()` durante el render y de ahí salen `viewYear`, `viewMonth`, `todayStr` y la marca de días pasados. Es un componente de cliente, pero también se renderiza en el servidor (Worker de Cloudflare, zona UTC). A partir de las 21:00 ART el día del servidor ya es el siguiente al del visitante.
- Cómo se dispara: entre las 21:00 y las 24:00 (hora argentina) todos los días. El HTML del servidor y el primer render del cliente difieren al menos en la clase `today` de la celda del día y, el último día del mes, en el mes entero del calendario. React reporta error de hidratación y vuelve a renderizar el árbol. Además, el día resaltado que se ve antes de hidratar es el del servidor, no el del visitante.
- Arreglo mínimo propuesto: inicializar `viewYear`/`viewMonth`/`todayStr` con un valor neutro y fijarlos en un `useEffect` al montar (el calendario se pinta igual, sin marca de «hoy» hasta hidratar), o pasar la fecha desde el servidor como prop.

## Hallazgo 3 — media — Años del calendario de fecha calculados en el módulo (a confirmar)

- **Arreglado (17/12/2026).** Los años se calculan al montar (`useState`/`useEffect` + `useMemo` con `aniosHasta`) y no al importar el módulo; prueba nueva en `tests/calendario-fecha.test.mjs`.

- Ubicación: components/formularios/calendario-fecha.tsx:11-14
- Qué está mal: `ANIOS` se construye una sola vez, al importar el módulo, con `new Date().getFullYear()`. En un componente que puede renderizarse en servidor y cliente, el listado de años depende del reloj del proceso que lo evalúa y del día en que se evalúa. El propio archivo aclara que hoy no se monta en ningún formulario, así que el bug está latente y no se puede confirmar en producción.
- Cómo se dispara: a confirmar, cuando se vuelva a montar el calendario. En una página cacheada (ISR) el HTML traería los años de cuando se generó; el cliente recalcularía con el año actual. El 1 de enero, o al rehabilitar el componente, el `select` de años cambia entre servidor y cliente.
- Arreglo mínimo propuesto: mover el cálculo dentro del componente con `useMemo` sobre un año que llegue por prop o se lea en `useEffect`, en vez de evaluarlo al importar el archivo.

## Hallazgo 4 — media — Rate limit de la FAQ sin protección ante almacenamiento bloqueado o corrupto

- **Arreglado (07/12/2026).** Lectura y escritura de `localStorage` envueltas: si falla, no bloquea el envío.

- Ubicación: components/faq-page.tsx:390-410
- Qué está mal: `checkRateLimit()` y `recordSubmission()` hacen `localStorage.getItem` + `JSON.parse` sin `try/catch`. `submitPub` y `submitPriv` los llaman antes de `setSubmitting(true)`, así que una excepción corta el envío en seco: no hay cartel de error, el botón sigue habilitado y la consulta nunca sale.
- Cómo se dispara: en Safari en navegación privada (o con el almacenamiento del sitio bloqueado), `localStorage.getItem` lanza; o si la clave `faq-submissions` quedó con un valor que no es JSON válido, `JSON.parse` lanza. El visitante toca «Publicar pregunta» y no pasa nada.
- Arreglo mínimo propuesto: envolver las dos funciones en `try`, y ante una excepción devolver `true` en el chequeo (dejar pasar) y no guardar nada al registrar, igual que ya se hace en `useCompartir` y en `lib/whatsapp.ts`.

## Hallazgo 5 — baja — Botón «Volver arriba» invisible pero enfocable

- **Arreglado (07/12/2026).** `tabIndex` y `aria-hidden` según visibilidad.

- Ubicación: components/scroll-to-top.tsx:93-110
- Qué está mal: el botón se renderiza siempre; cuando está oculto se le aplica `opacity-0 translate-y-5 pointer-events-none`, que lo saca del clic pero no del orden de tabulación ni del árbol de accesibilidad. No lleva `tabIndex={-1}`, `aria-hidden` ni `inert`.
- Cómo se dispara: con teclado o lector de pantalla, al tabular por cualquier página con el botón oculto (arriba de todo, sin haber scrolleado). El foco se detiene en un control que no se ve, y el nombre «Volver arriba» se anuncia sin que haya nada en pantalla.
- Arreglo mínimo propuesto: cuando `isVisible` es falso, agregar `tabIndex={-1}` y `aria-hidden="true"` al botón (o no renderizarlo hasta que haya que mostrarlo).

## Hallazgo 6 — baja — Temporizador suelto en el foco por ancla del formulario de lead

- **Arreglado (07/12/2026).** El timer del hash se guarda y se cancela al desmontar.

- Ubicación: components/formularios/formulario-lead.tsx:835-837
- Qué está mal: dentro del efecto del ancla, `alCambiarHash` dispara `window.setTimeout(intentar, 0)` sin guardar el identificador en `temporizador`. El cleanup sólo cancela `temporizador`, que únicamente se asigna en los reintentos de 75 ms. Si el componente se desmonta justo después de un cambio de hash, ese intento corre igual y busca nodos que ya no están.
- Cómo se dispara: cambiar el hash de la URL y, en el mismo tick, navegar o desmontar el formulario (por ejemplo, cerrar un modal que lo contiene). Es un timer de 0 ms: como mucho provoca un trabajo de más, no un error visible.
- Arreglo mínimo propuesto: asignar también ese `setTimeout` a `temporizador`, o usar una bandera `cancelado` que `intentar` consulte antes de tocar el DOM.

## Hallazgo 7 — baja — Animación y cierre del modal sin cleanup

- **Arreglado (07/12/2026).** `requestAnimationFrame` y el timeout de cierre se cancelan; un segundo cierre no duplica el temporizador.

- Ubicación: components/index/use-foco-modal.ts:41-44 y components/index/use-foco-modal.ts:51-54
- Qué está mal: el efecto de montaje pide `requestAnimationFrame(() => setVisible(true))` sin guardar el id ni cancelarlo, y `cerrar()` programa `setTimeout(onClose, DURACION_CIERRE)` sin guardarlo tampoco. Ninguno de los dos se cancela si el componente se desmonta antes.
- Cómo se dispara: cerrar un modal de carrera y, durante los 300 ms de fundido, navegar o desmontar el catálogo. El `onClose` llega a un padre que ya no existe y el `setVisible` se aplica a un componente desmontado.
- Arreglo mínimo propuesto: guardar el id del `requestAnimationFrame` y del `setTimeout` en refs y limpiarlos en el `return` del efecto.

## Hallazgo 8 — media — Dos widgets de Turnstile montados a la vez en el modal de la FAQ

- **Arreglado (07/12/2026).** Cada widget se monta sólo en su slide.

- Ubicación: components/faq-page.tsx:652-658 y components/faq-page.tsx:699-705
- Qué está mal: los slides 1 y 2 del `AskModal` están **siempre montados** (los cuatro slides comparten la celda del `grid` y los inactivos sólo llevan `invisible pointer-events-none`, ver líneas 624 y 664). Cada uno tiene su propio `<TurnstileWidget key={captchaKey} onVerify={setTurnstileToken} onExpire={() => setTurnstileToken('')} />`, así que hay dos iframes de Cloudflare para el mismo sitekey escribiendo sobre el mismo estado `turnstileToken`. El token no distingue de qué widget vino y el último callback gana; con `resetCaptcha()` (línea 472) se remontan los dos.
- Cómo se dispara: al abrir «Hacer una pregunta», los dos widgets se inicializan aunque se vea uno. El botón de cada slide se habilita con `!turnstileToken` (líneas 660 y 707), así que basta con que el widget del slide oculto llame a `onExpire` para vaciar el token que la persona acaba de obtener en el slide visible: el botón vuelve a quedar apagado sin ningún mensaje. Que el widget dentro de un contenedor `visibility: hidden` llegue a expirar o a resolver depende de Cloudflare (a confirmar en navegador), pero la duplicación en sí está en el código.
- Arreglo mínimo propuesto: montar un solo `TurnstileWidget` fuera de los slides (por ejemplo al pie del `<dialog>`, visible en los slides 1 y 2 y oculto en el 0 y el 3), y que los dos botones compartan ese único token.

## Hallazgo 9 — baja — Temporizadores sin cleanup al mostrar el éxito y al saltar a una pregunta

- **Arreglado (17/12/2026).** El timer de contacto (`contacto-page.tsx`) y el del scroll de la FAQ (`faq-page.tsx`) se guardan en refs y se limpian al desmontar; el de la FAQ usa actualización funcional. Pruebas en `tests/contacto-aviso.test.mjs` y `tests/faq-acordeon.test.mjs`.

- Ubicación: components/contacto/contacto-page.tsx:149-155 y components/faq-page.tsx:867-874
- Qué está mal: el formulario de contacto programa un `setTimeout` de 4 s que apaga el cartel de éxito y limpia los campos, y el atajo de la columna de la FAQ programa otro de 300 ms para abrir la pregunta, sin guardar el id ni cancelarlos en un cleanup. Además el de la FAQ lee `openItems` del render en el que se hizo el clic, así que la decisión de abrir se toma con un estado de hace 300 ms.
- Cómo se dispara: enviar la consulta de contacto y navegar antes de los 4 s (el timer escribe estado en un componente desmontado); o tocar un atajo de la columna y cerrar esa misma pregunta en menos de 300 ms, que vuelve a abrirse por la lectura vieja de `openItems`.
- Arreglo mínimo propuesto: guardar los dos ids en una ref y limpiarlos en un `useEffect(() => () => clearTimeout(ref.current), [])`, y en `scrollToItem` usar la forma funcional `setOpenItems(prev => prev.has(index) ? prev : new Set(prev).add(index))` en vez de leer `openItems`.

---

## Observación (no es bug) — Número de WhatsApp hardcodeado en 9 lugares

- Ubicación: components/navbar.tsx:23, components/footer.tsx:33, components/faq-page.tsx:131, components/faq-page.tsx:347, components/faq-page.tsx:1008, components/contacto/contacto-page.tsx:408, components/index/career-modal.tsx:43, components/index/carousel-modal.tsx:749, components/index/carousel-modal.tsx:1138, components/index/carousel-modal.tsx:1144, paginas/calendario-academico/index.tsx:286, paginas/sobre-nosotros/index.tsx:57, paginas/sobre-nosotros/index.tsx:159, paginas/sobre-nosotros/index.tsx:358
- Qué pasa: todos usan `wa.me/5491132973801`, que hoy coincide con `NUMERO_CAU` de lib/whatsapp.ts. No hay inconsistencia actual. El único punto frágil es components/footer.tsx:74, que reemplaza el número por `numeroWhatsAppDe('teclab')` buscando el literal `'5491132973801'`: si cambia la constante del CAU, ese `replace` deja de encontrar el texto y el pie de Teclab se queda con el número viejo, sin ningún error visible.
- Arreglo mínimo propuesto: no aplica por ahora; si se toca el número, cambiar el `replace` por la interpolación directa de `numeroWhatsAppDe('teclab')` en el `href`.

## Recuento por severidad

- Crítica: 0
- Alta: 1
- Media: 4
- Baja: 4
- Observaciones (no bugs): 1

## Archivos revisados en esta pasada

- components/index/carousel-modal.tsx (completo, sin hallazgos propios)
- components/contacto/contacto-page.tsx (completo)
- components/novedades/novedades-page.tsx (completo, sin hallazgos)
- components/faq-page.tsx (completo)
- components/formularios/casas.ts y formulario-lead.tsx (sin hallazgos nuevos)

## Quedó sin revisar en el sector

components/index/teclab-modal.tsx (1226 líneas), components/index/career-modal.tsx, components/index/preinscripcion-teclab.tsx, components/index/hero.tsx, components/index/flechas-de-scroll.tsx, components/index/teclab.ts, components/carreras/career-content.ts, components/test-vocacional/**, components/test-vocacional-teclab/**, components/formularios/mail-precio.ts, paginas/calendario-academico/** y paginas/sobre-nosotros/**.
