#!/usr/bin/env bash
# Instala el APK, lo abre y comprueba que sigue vivo y sin errores.
set -euo pipefail
P=$2; D=/tmp/prueba-android; mkdir -p "$D"
adb install -r "$1"; adb logcat -c
adb shell monkey -p "$P" -c android.intent.category.LAUNCHER 1
sleep 30
adb exec-out screencap -p > "$D/pantalla.png"
adb logcat -d > "$D/logcat.txt"
adb shell pidof "$P" >/dev/null || { echo "La app se cerró"; grep -A20 'FATAL EXCEPTION' "$D/logcat.txt" || true; exit 1; }
if grep -E 'FATAL EXCEPTION|Capacitor/Console.*Uncaught' "$D/logcat.txt"; then exit 1; fi
echo "OK Android"
