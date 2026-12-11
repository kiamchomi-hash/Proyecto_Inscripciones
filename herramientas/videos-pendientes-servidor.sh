#!/usr/bin/env bash
# Envoltorio de doble clic: la lógica está en videos-pendientes-servidor.mjs.
# Usa el node de nvm si está (el del sistema es 18 y no alcanza).
cd "$(dirname "$0")/.." || exit 1
NODO="$(ls -d "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | sort -V | tail -1)"
exec "${NODO:-node}" herramientas/videos-pendientes-servidor.mjs "$@"
