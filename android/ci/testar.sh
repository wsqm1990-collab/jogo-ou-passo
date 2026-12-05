#!/usr/bin/env bash
# Instala o APK num Android de teste, abre o app e confere se o Jogo ou Passo? carregou.
# Telas e registros vão para a pasta $1.
set -u
OUT="${1:-teste}"
mkdir -p "$OUT"
PKG=io.github.wsqm1990collab.jogooupasso

adb wait-for-device
adb shell getprop ro.build.version.release > "$OUT/android.txt"
adb shell dumpsys package com.google.android.webview | grep -m1 versionName > "$OUT/webview.txt" || true

if ! adb install -r JogoOuPasso.apk > "$OUT/instalar.txt" 2>&1; then cat "$OUT/instalar.txt"; exit 1; fi
adb logcat -c
adb shell am start -W -n "$PKG/.Principal" > "$OUT/abrir.txt" 2>&1
sleep 30
adb exec-out screencap -p > "$OUT/tela-1.png"
adb shell uiautomator dump /sdcard/tela.xml > /dev/null 2>&1 && adb pull /sdcard/tela.xml "$OUT/tela-1.xml" > /dev/null 2>&1 || true

# toca em "Pular" no tutorial (se o texto estiver na árvore da tela) e tira outra foto
if [ -f "$OUT/tela-1.xml" ]; then
  B=$(grep -o 'text="Pular"[^>]*bounds="\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]"' "$OUT/tela-1.xml" | grep -o '\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]' | head -n 1)
  if [ -n "$B" ]; then
    read -r X1 Y1 X2 Y2 <<< "$(echo "$B" | sed 's/\]\[/,/; s/[][]//g' | tr ',' ' ')"
    adb shell input tap $(( (X1 + X2) / 2 )) $(( (Y1 + Y2) / 2 ))
    sleep 4
    adb exec-out screencap -p > "$OUT/tela-2.png"
  fi
fi

adb shell dumpsys activity activities | grep -m3 -E "mResumedActivity|topResumedActivity" > "$OUT/atividade.txt" || true
adb logcat -d > "$OUT/logcat.txt" 2>&1
grep -E " JOP|AndroidRuntime|chromium" "$OUT/logcat.txt" > "$OUT/logcat-app.txt" || true

if grep -q "FATAL EXCEPTION" "$OUT/logcat.txt"; then echo "O app fechou sozinho."; exit 1; fi
if ! grep -q "carregada https://wsqm1990-collab.github.io/jogo-ou-passo/" "$OUT/logcat.txt"; then echo "O app não carregou a página."; exit 1; fi
echo "O app abriu e carregou a página."
