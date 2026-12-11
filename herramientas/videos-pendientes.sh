#!/usr/bin/env bash
# Doble clic: abre Videos pendientes. Si la app de escritorio está compilada
# (herramientas/pendientes-app) usa esa; si no, la página en el navegador.
# La lógica de la página está en videos-pendientes.mjs.
cd "$(dirname "$0")/.." || exit 1
APP=herramientas/pendientes-app/target/release/videos-pendientes
if [ -x "$APP" ]; then
  exec "$APP"
fi
node herramientas/videos-pendientes.mjs
