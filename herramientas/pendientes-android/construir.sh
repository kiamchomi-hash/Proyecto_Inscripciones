#!/usr/bin/env bash
# Arma el APK de «Pendientes» sin Gradle, con las build-tools del SDK.
#   bash herramientas/pendientes-android/construir.sh
# Salida: herramientas/pendientes-android/salida/pendientes.apk (fuera de git).
# La firma usa una clave propia guardada fuera del repo, en
# ~/.config/videos-pendientes/android.keystore (se crea la primera vez).
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
BT="$SDK/build-tools/$(ls "$SDK/build-tools" | sort -V | tail -1)"
JAR="$SDK/platforms/$(ls "$SDK/platforms" | sort -V | tail -1)/android.jar"
OBRA="$(mktemp -d)"; trap 'rm -rf "$OBRA"' EXIT
mkdir -p salida "$OBRA/gen" "$OBRA/clases" "$OBRA/dex"

python3 - "$OBRA/res" <<'PY'
import sys, os
from PIL import Image, ImageDraw
base = sys.argv[1]
for carpeta, lado in [("mipmap-mdpi", 48), ("mipmap-hdpi", 72), ("mipmap-xhdpi", 96), ("mipmap-xxhdpi", 144), ("mipmap-xxxhdpi", 192)]:
    os.makedirs(os.path.join(base, carpeta), exist_ok=True)
    k = lado / 96
    im = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, lado - 1, lado - 1], radius=int(22 * k), fill=(1, 55, 41, 255))
    d.polygon([(38 * k, 30 * k), (38 * k, 66 * k), (68 * k, 48 * k)], fill=(0, 199, 177, 255))
    im.save(os.path.join(base, carpeta, "icono.png"))
PY

"$BT/aapt2" compile --dir "$OBRA/res" -o "$OBRA/res.zip"
"$BT/aapt2" link -o "$OBRA/base.apk" -I "$JAR" --manifest AndroidManifest.xml "$OBRA/res.zip" \
  --java "$OBRA/gen" --min-sdk-version 24 --target-sdk-version 35
javac -source 11 -target 11 -nowarn -classpath "$JAR" -d "$OBRA/clases" \
  $(find src "$OBRA/gen" -name '*.java') 2>&1 | grep -v "bootstrap classpath" || true
"$BT/d8" --release --lib "$JAR" --min-api 24 --output "$OBRA/dex" $(find "$OBRA/clases" -name '*.class')
cp "$OBRA/base.apk" "$OBRA/sin-firmar.apk"
(cd "$OBRA/dex" && zip -q -j "$OBRA/sin-firmar.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$OBRA/sin-firmar.apk" "$OBRA/alineado.apk"

KS="$HOME/.config/videos-pendientes/android.keystore"
PASS_FILE="$HOME/.config/videos-pendientes/android.pass"
umask 077 # clave y contraseña sólo para el usuario desde que se crean
mkdir -p "$(dirname "$KS")"
if [ ! -f "$KS" ]; then
  head -c 24 /dev/urandom | base64 | tr -d '/+=' > "$PASS_FILE"
  # :file para que la contraseña no aparezca en la línea de comandos
  keytool -genkeypair -keystore "$KS" -storepass:file "$PASS_FILE" -keypass:file "$PASS_FILE" \
    -alias pendientes -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Pendientes" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass "file:$PASS_FILE" \
  --out salida/pendientes.apk "$OBRA/alineado.apk"
"$BT/apksigner" verify salida/pendientes.apk && echo "listo: $(pwd)/salida/pendientes.apk"
echo "SHA-256 del APK (para comparar con el que bajes al celular):"
sha256sum salida/pendientes.apk | cut -c1-64
