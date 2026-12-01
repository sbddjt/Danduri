#!/usr/bin/env bash
set -eu
# Rebuild on Linux using the official Android SDK, Java 17+ and bundletool.
: "${ANDROID_SDK_ROOT:?Set ANDROID_SDK_ROOT to the Android SDK}"
: "${BUNDLETOOL_JAR:?Set BUNDLETOOL_JAR to the official bundletool-all jar}"
project_dir=$(cd "$(dirname "$0")/.." && pwd)
output_dir=${1:-"$project_dir/out"}
mkdir -p "$output_dir"
output_dir=$(cd "$output_dir" && pwd)
work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT
bt="$ANDROID_SDK_ROOT/build-tools/36.0.0"
sdk="$ANDROID_SDK_ROOT/platforms/android-36/android.jar"
main="$project_dir/android/app/src/main"
mkdir -p "$work_dir/classes" "$work_dir/dex" "$work_dir/module/manifest" "$work_dir/module/dex"
python3 - "$main/AndroidManifest.xml" "$work_dir/AndroidManifest.xml" <<'PY'
import sys,xml.etree.ElementTree as E
ns='http://schemas.android.com/apk/res/android'
E.register_namespace('android',ns);r=E.parse(sys.argv[1]).getroot()
r.set('package','kr.ohucollect.day');r.set('{'+ns+'}versionCode','5');r.set('{'+ns+'}versionName','0.5.0')
r.insert(0,E.Element('uses-sdk',{'{'+ns+'}minSdkVersion':'26','{'+ns+'}targetSdkVersion':'36'}));E.ElementTree(r).write(sys.argv[2],encoding='utf-8',xml_declaration=True)
PY
"$bt/aapt2" compile --dir "$main/res" -o "$work_dir/resources.zip"
for format in apk proto; do
    args=()
    if [ "$format" = proto ]; then args+=(--proto-format); fi
    if [ "$format" = apk ]; then args+=(--rename-manifest-package kr.ohucollect.day.beta); fi
  "$bt/aapt2" link "${args[@]}" -I "$sdk" --manifest "$work_dir/AndroidManifest.xml" -A "$project_dir/shared" "$work_dir/resources.zip" -o "$work_dir/$format.zip"
done
java -m jdk.compiler/com.sun.tools.javac.Main -source 17 -target 17 -encoding UTF-8 -classpath "$sdk" -d "$work_dir/classes" "$main/java/kr/ohucollect/day/"*.java
(cd "$work_dir/classes" && zip -qr "$work_dir/classes.jar" .)
java -cp "$bt/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib "$sdk" --output "$work_dir/dex" "$work_dir/classes.jar"
cp "$work_dir/apk.zip" "$work_dir/unsigned.apk"
(cd "$work_dir/dex" && zip -q "$work_dir/unsigned.apk" classes.dex)
"$bt/zipalign" -f -p 4 "$work_dir/unsigned.apk" "$work_dir/aligned.apk"
# Keep the private debug identity outside the source tree so existing beta installations can update.
beta_key="${TTARAROK_BETA_KEYSTORE:-${XDG_DATA_HOME:-$HOME/.local/share}/ttar-arok/beta.jks}"
if [ ! -f "$beta_key" ]; then
  echo "Updating an existing Danduri beta requires its original signing keystore. Set TTARAROK_BETA_KEYSTORE." >&2
  exit 1
fi
java -jar "$bt/lib/apksigner.jar" sign --ks "$beta_key" --ks-pass pass:android --key-pass pass:android --out "$work_dir/verified.apk" "$work_dir/aligned.apk"
java -jar "$bt/lib/apksigner.jar" verify --verbose --print-certs "$work_dir/verified.apk" > "$work_dir/certificates.txt"
if ! grep -Fq 'Signer #1 certificate SHA-256 digest: 2b6d97681959cd9a91ee1458f728dd0d22c70ee5d02d64a050153f02a6ef16e2' "$work_dir/certificates.txt"; then
  echo "The signing identity does not match the distributed 0.3/0.4 beta APK." >&2
  exit 1
fi
cat "$work_dir/certificates.txt"
cp "$work_dir/verified.apk" "$output_dir/Danduri-Android-beta.apk"
if [ -f "$work_dir/verified.apk.idsig" ]; then cp "$work_dir/verified.apk.idsig" "$output_dir/Danduri-Android-beta.apk.idsig"; fi
unzip -q "$work_dir/proto.zip" -d "$work_dir/module"
mv "$work_dir/module/AndroidManifest.xml" "$work_dir/module/manifest/"
cp "$work_dir/dex/classes.dex" "$work_dir/module/dex/"
(cd "$work_dir/module" && zip -qr "$work_dir/base.zip" .)
java -jar "$BUNDLETOOL_JAR" build-bundle --modules="$work_dir/base.zip" --output="$output_dir/Danduri-Android-release-unsigned.aab" --overwrite
java -jar "$BUNDLETOOL_JAR" validate --bundle="$output_dir/Danduri-Android-release-unsigned.aab"
