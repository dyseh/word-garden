#!/bin/bash
# Build a locally signed, sideloadable APK with JDK 17 and Android SDK 35.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK directory}"
: "${JAVA_HOME:?Set JAVA_HOME to JDK 17}"
tools="$ANDROID_HOME/build-tools/35.0.0"
jdk="$JAVA_HOME/bin"
out=android/out
mkdir -p "$out"
work=$(mktemp -d "$out/build.XXXXXXXX")

node_modules/.bin/tsc --noEmit
node scripts/prepare-ocr.mjs
node_modules/.bin/vite build
"${GRADLE_BIN:-gradle}" -p android assembleRelease

# Keep the local signing identity between builds; never include it in the APK.
umask 077
mkdir -p android/local
key=android/local/garden.p12
pass=android/local/password
if [[ ! -e "$key" && ! -e "$pass" ]]; then
    node -e 'require("node:fs").writeFileSync(process.argv[1], require("node:crypto").randomBytes(32).toString("hex"), {flag:"wx",mode:0o600})' "$pass"
    "$jdk/keytool" -genkeypair -keystore "$key" -storepass:file "$pass" \
        -alias garden -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Word Garden Local"
fi
signer=("$jdk/java" -jar "$tools/lib/apksigner.jar")
"${signer[@]}" sign --ks "$key" --ks-pass "file:$pass" --v4-signing-enabled false \
    --out "$work/WordGarden.apk" android/build/outputs/apk/release/WordGarden-release-unsigned.apk
"${signer[@]}" verify --verbose "$work/WordGarden.apk"
"$tools/zipalign" -c 4 "$work/WordGarden.apk"
node -e 'const fs=require("node:fs"); const apk=process.argv[1]; if(!fs.existsSync("android/build/webAssets/index.html")) throw Error("Missing web build"); const names=new Set(require("node:child_process").execFileSync("unzip",["-Z1",apk],{encoding:"utf8"}).split("\n")); for(const file of fs.readdirSync("android/build/webAssets",{recursive:true})) if(fs.statSync("android/build/webAssets/"+file).isFile() && !names.has("assets/"+file)) throw Error("Missing asset: "+file)' "$work/WordGarden.apk"
mv "$work/WordGarden.apk" "$out/WordGarden.apk"
rmdir "$work"
echo "Signed APK: $out/WordGarden.apk"
