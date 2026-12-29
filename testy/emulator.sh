#!/usr/bin/env bash
# Instaluje APK, sprawdza ekran, sprawdzanie w tle i powiadomienia. Uruchamia go GitHub Actions.
set -euxo pipefail
O=build/emulator; mkdir -p $O
adb install -r build/pogoda.apk
adb shell pm grant pl.pogoda android.permission.POST_NOTIFICATIONS
adb logcat -c
adb shell am start -W -n pl.pogoda/.Glowna
sleep 25
adb exec-out screencap -p > $O/teraz.png
adb shell am start -n pl.pogoda/.Glowna --es widok burze; sleep 8
adb exec-out screencap -p > $O/burze.png
adb shell input keyevent HOME
adb shell cmd jobscheduler run -f pl.pogoda 1
for i in $(seq 36); do adb logcat -d -s StrazBurz:I | grep -q sprawdzone && break; sleep 5; done
adb logcat -d > $O/logcat.txt
grep -q "StrazBurz.*sprawdzone" $O/logcat.txt
! grep -q "FATAL EXCEPTION" $O/logcat.txt
grep -i "chromium.*CONSOLE" $O/logcat.txt || true
adb shell pidof pl.pogoda || true
