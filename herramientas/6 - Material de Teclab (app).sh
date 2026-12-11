#!/usr/bin/env bash
# Abre la app de escritorio con todo el material de Teclab (videos, imágenes, PDF y audios de
# contenidos/teclab), con papelera y sincronización del dashboard comercial.
# La compila la primera vez y cuando cambia el código. Detalle: herramientas/app-teclab/LEER.md
cd "$(dirname "$0")/app-teclab" || exit 1
exec ./abrir.sh "$@"
