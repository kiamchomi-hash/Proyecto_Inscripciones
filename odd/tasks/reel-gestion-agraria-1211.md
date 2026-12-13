# Reel de Gestión Agraria de Teclab

Objetivo: completar la versión local de la serie con las correcciones de la pieza, sin publicar.

- [ ] GA1 · Montaje y control del reel completo. El MP4 anterior no incluye la apertura larga; el vuelo todavía muestra el brote y el inicio de la música quedó desplazado. Usar el calendario corregido, conservar dron, monedas, sonda y textos. Revisar ritmo, encuadre, legibilidad y mezcla, con respaldo de los originales.

Alcance: sólo la composición de Agraria y sus recursos locales en contenidos/teclab/ (fuera de Git). Sin D1, red, voces nuevas, publicación ni pase a aprobados. No modificar otras carreras.
Ruta: delegada, por la generación 3D y la verificación audiovisual. No hay prueba unitaria representativa del resultado visual: comparar fotogramas, hoja completa y pistas con ffprobe y FFmpeg. Criterio: calendario sin brote, animación y música sin cortes imprevistos, contacto legible, hoja para aprobación previa al render final.
Entrega local: ask-on-risk, una unidad, estimación de 100 líneas propias sin generados; en Git sólo el seguimiento. RDD desactivado. Acumulado: 0.
Avance: montaje corregido, a la espera de aprobación de la hoja. Se eliminó la tinta del brote en el vuelo, se adelantaron la tablet y el celular para evitar cuadros vacíos, se ajustaron el contraste del número, la marca y la música desde el inicio. Duración 38,9 s; WhatsApp desde 6,8 s; cierre 10,2 s.
Evidencia: contenidos/teclab/en-curso/2026-12-07-reels-v2/gestion-agraria/revision-2026-12-11/ (hoja.jpg, cortes.jpg, calendario.webp y mezcla-control.mp3). Verificación independiente: 396 cuadros de vuelo, 13,2 s; mezcla de control 38,9 s. Remotion se interrumpió al exportar la mezcla de control; se reconstruyó con FFmpeg. El render 3D se completó por región. Los controles de raíz se ejecutaron por tramos por interrupción; 20 avisos lint, sin fallos de pruebas observados. Evaluación inicial no disponible por archivo nuevo, revisión independiente realizada.
Próximo paso: tras aprobación, desde contenidos/teclab/remotion/teclab-carreras ejecutar `node src/reels-serie/agraria-local/render.mjs ../../en-curso/2026-12-07-reels-v2/gestion-agraria/revision-2026-12-11 ojeada`. Revisar la mezcla real, la salida de las monedas y los cortes en el MP4 antes de cerrar GA1.
