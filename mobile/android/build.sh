#!/usr/bin/env bash
# Packs mobile/dist into an APK with only the Android SDK's own tools: no Gradle, no libraries.
#   npm run mobile:apk     (needs the Android SDK and a JDK; JAVAC=/path/to/javac picks another compiler)
# Signs with KEYSTORE / KEYSTORE_PASSWORD (alias KEY_ALIAS) when set, otherwise with the local debug key.
# Phones accept an update only when it is signed with the same key, so keep one key for releases.
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
newest() { find "$1" -mindepth 1 -maxdepth 1 -type d -name "$2" | sort -V | tail -1; }
tools="$(newest "$sdk/build-tools" '3[5-9]*')"
platform="$(newest "$sdk/platforms" 'android-3[5-9]*')"
[ -n "$tools" ] && [ -n "$platform" ] || { echo "Install build-tools 35+ and platform 35+ with sdkmanager." >&2; exit 1; }
command -v "${JAVAC:-javac}" >/dev/null || { echo "No Java compiler found (a JRE is not enough). Install a JDK, or set JAVAC=/path/to/javac." >&2; exit 1; }
[ -f ../dist/index.html ] || { echo "Run npm run mobile:build first." >&2; exit 1; }
version="$(node -p "require('../../package.json').version")"
IFS=. read -r major minor patch <<< "${version%%-*}"

rm -rf build
mkdir -p build/classes build/assets
cp -r ../dist build/assets/www
rm -f build/assets/www/sw.js build/assets/www/manifest.webmanifest
"$tools/aapt2" compile --dir res -o build/res.zip
debug=(); [ -n "${KEYSTORE:-}" ] || debug=(--debug-mode)
"$tools/aapt2" link -o build/base.apk -I "$platform/android.jar" --manifest AndroidManifest.xml -A build/assets --min-sdk-version 24 --target-sdk-version 35 \
  --version-code $((major * 10000 + minor * 100 + patch)) --version-name "$version" "${debug[@]}" build/res.zip
"${JAVAC:-javac}" -nowarn -Xlint:-options --release 11 -classpath "$platform/android.jar" -d build/classes MainActivity.java
"$tools/d8" --release --min-api 24 --lib "$platform/android.jar" --output build $(find build/classes -name '*.class')
(cd build && zip -q -X base.apk classes.dex)
"$tools/zipalign" -f -p 4 build/base.apk build/aligned.apk

out="build/LazyStack-Pocket-$version.apk"
if [ -n "${KEYSTORE:-}" ]; then
  "$tools/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "${KEY_ALIAS:-lazystack}" --ks-pass env:KEYSTORE_PASSWORD --out "$out" build/aligned.apk
else
  key="$HOME/.android/debug.keystore"
  [ -f "$key" ] || { mkdir -p "$HOME/.android"; keytool -genkeypair -keystore "$key" -alias androiddebugkey -storepass android -keypass android -dname 'CN=Android Debug,O=Android,C=US' -keyalg RSA -keysize 2048 -validity 10950 >/dev/null 2>&1; }
  "$tools/apksigner" sign --ks "$key" --ks-pass pass:android --out "$out" build/aligned.apk
fi
"$tools/apksigner" verify "$out"
echo "$(cd build && pwd)/$(basename "$out") ($(du -k "$out" | cut -f1) KB)"
