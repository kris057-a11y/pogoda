#!/usr/bin/env bash
# Buduje pogoda.apk samymi narzędziami Android SDK, bez Gradle i zewnętrznych bibliotek.
# Użycie: ANDROID_HOME=... WERSJA=7 KLUCZ=plik.p12 HASLO=... android/buduj.sh
set -euo pipefail
cd "$(dirname "$0")/.."
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[4-6].* | grep -v rc | sort -V | tail -1)
JAR=$(ls "$ANDROID_HOME"/platforms/android-3[4-6]/android.jar | sort -V | tail -1)
O=build; rm -rf "$O"; mkdir -p "$O"/{gen,klasy,dex}
"$BT/aapt2" compile --dir android/res -o "$O/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest android/AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 34 \
  --version-code "$WERSJA" --version-name "1.$WERSJA" -A www --java "$O/gen" -o "$O/a.apk" "$O/res.zip"
javac -Xlint:-options -encoding UTF-8 --release 11 -cp "$JAR" -d "$O/klasy" android/java/pl/pogoda/*.java "$O"/gen/pl/pogoda/*.java
"$BT/d8" --release --lib "$JAR" --min-api 26 --output "$O/dex" $(find "$O/klasy" -name '*.class')
(cd "$O/dex" && zip -q ../a.apk classes.dex)
"$BT/zipalign" -f 4 "$O/a.apk" "$O/b.apk"
"$BT/apksigner" sign --ks "$KLUCZ" --ks-key-alias pogoda --ks-pass env:HASLO --out "$O/pogoda.apk" "$O/b.apk"
"$BT/apksigner" verify --print-certs "$O/pogoda.apk"
ls -l "$O/pogoda.apk"
