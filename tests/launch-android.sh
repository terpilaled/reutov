#!/usr/bin/env bash
set -euo pipefail
app=ru.reutov.reutov_firebase
adb install -r app-release.apk
adb shell am start -W -n "$app/.MainActivity"
for attempt in {1..12}; do
  sleep 4
  adb shell pidof "$app" > /dev/null || { echo "App stopped"; exit 1; }
  adb exec-out screencap -p > "$RUNNER_TEMP/reutov-start.png"
  tesseract "$RUNNER_TEMP/reutov-start.png" stdout -l rus+eng --psm 6 > "$RUNNER_TEMP/readout.txt"
  if grep -Eiq 'Пароль|Войти|Регистраци|Электронная почта' "$RUNNER_TEMP/readout.txt"; then
    echo "Android APK launched and displayed the Firebase login form"
    exit 0
  fi
done
cat "$RUNNER_TEMP/readout.txt"
echo "The login screen did not appear"
exit 1
