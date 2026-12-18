# App del material de Teclab

App de escritorio para ver todo el material de `contenidos/teclab`: videos, imágenes, audios y
PDF de `aprobados/`, `en-curso/`, `oficial/` y `remotion/` (unos 2.055 archivos). Reemplaza la
página suelta `reels.html`.

El programa está en Rust: un binario de ~1 MB que sirve el material por HTTP en 127.0.0.1 (con
soporte de rangos, así los videos buscan y se adelantan), mueve a la papelera y corre el
sincronizador del dashboard. La **ventana** es el navegador instalado en modo aplicación
(Brave, Chrome o Vivaldi, sin pestañas ni barra de direcciones).

- `./abrir.sh` compila si hace falta y abre la ventana. `./abrir.sh <carpeta>` usa otra carpeta
  base (por defecto busca `contenidos/teclab` subiendo desde el proyecto).
- `./abrir.sh --webview` usa la ventana nativa de WebKitGTK en vez del navegador.
  **Ojo:** el 4/12/2026 esa ventana quedaba gris en esta máquina (el JavaScript corría, pero
  WebKitGTK no pintaba la página, con o sin composición, dmabuf y GL por software). Por eso el
  modo por defecto es el navegador.
- `./abrir.sh --servidor` no abre ventana: imprime la URL y sirve la app por HTTP (para probar la
  API con curl).
- **Papelera:** el tacho de cada tarjeta mueve el archivo a `contenidos/.papelera/<sello>/`
  conservando su ruta y lo anota en `papelera.jsonl`; la pestaña Papelera lo restaura. No borra
  nada de forma definitiva.
- **Sincronizar dashboard:** baja el Dashboard Comercial de Agentes de Teclab (HTML público) y
  actualiza `carreras/teclab/dashboard-comercial.json` con `sincronizar-dashboard.mjs` (bloques
  `DATA`, `GUIAS`, `CONV`, `MATERIAS`…). Desde el 18/12/2026 también guarda el bloque `RSP`
  (`actualizacion`, `huella`, `planes`, `carreras`, `completo`), la guía decodificada en
  `carreras/teclab/rsp-2027-guia.html` y actualiza la cabecera de metadatos de
  `carreras/teclab/rsp-2027.json` sin pisar el resumen curado. La app muestra el resumen de la
  corrida. Es la base que usa la automation semanal de OpenCode para avisar cambios de RSP.
- Dependencias: `wry` + `tao` (sólo para el modo `--webview`; usan webkit2gtk del sistema) y
  `serde_json`. El perfil del navegador queda en `~/.cache/app-teclab`, separado del personal.
