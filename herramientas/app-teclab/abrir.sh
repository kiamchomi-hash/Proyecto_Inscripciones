#!/usr/bin/env bash
# Abre la app del material de Teclab. La compila la primera vez (o si cambió el código).
cd "$(dirname "$0")"
if [ ! -x target/release/app-teclab ] || [ src/main.rs -nt target/release/app-teclab ] || [ ui/index.html -nt target/release/app-teclab ]; then
  echo "Compilando…"
  cargo build --release || exit 1
fi
exec ./target/release/app-teclab "$@"
