#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Falta el SDK de Android}"
: "${NIDO_KEYSTORE:?Falta el archivo de firma PKCS12}"
: "${NIDO_STORE_PASSWORD:?Falta la contraseña de firma}"
TOOLS=${NIDO_BUILD_TOOLS:-"$ANDROID_HOME/build-tools/35.0.0"}
PLATFORM="$ANDROID_HOME/platforms/android-35/android.jar"
VERSION=${1:-1.0.0}
REPO=${GITHUB_REPOSITORY:-JuanMber/Nido}
[[ $REPO =~ ^[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+$ ]] || exit 2
[[ $VERSION =~ ^([1-9][0-9]{0,2})\.(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]{0,2})$ ]] || exit 2
CODE=$((BASH_REMATCH[1]*1000000+BASH_REMATCH[2]*1000+BASH_REMATCH[3]))
mkdir -p build
bash android/libs.sh
OUT=$(mktemp -d "build/work.XXXXXX")
mkdir -p "$OUT"/{classes,dex,assets}
cp Nido.html "$OUT/assets/"
cat > "$OUT/BuildInfo.java" <<JAVA
package es.nido.hogar;
final class BuildInfo {
    static final String VERSION="$VERSION";
    static final String REPO="$REPO";
}
JAVA
"$TOOLS/aapt2" compile --dir android/res -o "$OUT/resources.zip"
"$TOOLS/aapt2" link -I "$PLATFORM" --manifest android/AndroidManifest.xml --version-code "$CODE" \
    --version-name "$VERSION" -A "$OUT/assets" -o "$OUT/app.apk" "$OUT/resources.zip"
javac --release 8 -encoding UTF-8 -classpath "$PLATFORM:build/lib/*" -d "$OUT/classes" \
    android/java/es/nido/hogar/*.java "$OUT/BuildInfo.java"
jar cf "$OUT/nido.jar" -C "$OUT/classes" .
"$TOOLS/d8" --release --lib "$PLATFORM" --min-api 28 --output "$OUT/dex" "$OUT/nido.jar" build/lib/Java-WebSocket-1.6.0.jar build/lib/slf4j-{api,nop}-2.0.17.jar
(cd "$OUT/dex" && zip -q -0 ../app.apk classes.dex)
"$TOOLS/zipalign" -f -p 4 "$OUT/app.apk" "$OUT/aligned.apk"
"$TOOLS/apksigner" sign --ks "$NIDO_KEYSTORE" --ks-key-alias nido --ks-pass env:NIDO_STORE_PASSWORD \
    --v4-signing-enabled false --out build/Nido.apk "$OUT/aligned.apk"
"$TOOLS/apksigner" verify --verbose --print-certs build/Nido.apk
(cd build && sha256sum Nido.apk > Nido.apk.sha256)
