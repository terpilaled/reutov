#!/usr/bin/env bash
set -euo pipefail
app=ru.reutov.reutov_firebase
url="https://github.com/$GITHUB_REPOSITORY/releases/download/$APK_TAG"
echo "Checking $APK_TAG"
for attempt in {1..18}; do
  if curl -fsSL "$url/app-release.apk.sha256" -o app-release.apk.sha256; then break; fi
  sleep 15
done
curl -fsSL --retry 2 "$url/app-release.apk" -o app-release.apk
sha256sum --check app-release.apk.sha256
adb install -r app-release.apk
adb shell am start -W -n "$app/.MainActivity"
screen="$RUNNER_TEMP/reutov-start.png"
readout="$RUNNER_TEMP/readout.txt"
for attempt in {1..6}; do
  sleep 5
  adb shell pidof "$app" > /dev/null || { echo "App stopped"; exit 1; }
  adb exec-out screencap -p > "$screen"
  tesseract "$screen" stdout -l rus+eng --psm 11 > "$readout"
  tesseract "$screen" stdout -l rus --psm 6 >> "$readout"
  if grep -Eiq 'Пароль|Войти|Регистраци|Электронная почта' "$readout"; then
    cat "$readout"
    echo "Android APK launched and displayed the Firebase login form"
    exit 0
  fi
done
cat "$readout"
adb shell uiautomator dump /sdcard/screen.xml
adb exec-out cat /sdcard/screen.xml > "$RUNNER_TEMP/screen.xml"
if grep -Eiq 'Пароль|Войти|Регистраци|Электронная почта' "$RUNNER_TEMP/screen.xml"; then
  echo "Android login controls confirmed via accessibility"
  exit 0
fi
echo "Could not verify the login controls"
exit 1
