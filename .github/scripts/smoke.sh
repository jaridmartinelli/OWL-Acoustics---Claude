#!/usr/bin/env bash
# For each debug APK: install, cold start, 400 seeded random taps and swipes, turn to landscape, larger text,
# then background it, kill the process and start again (process death). Fails on any crash, ANR or app not running.
# Screenshots of each step go to smoke/<app>/. Same seed every run, so a failure can be replayed.
set -u
mkdir -p smoke
echo "## Emulator (Android 14, x86_64)" > smoke/summary.md
failed=0

check() { # $1 package, $2 step, $3 out dir
  adb logcat -d > "$3/logcat-$2.txt"
  if grep -E "FATAL EXCEPTION|ANR in $1" -A6 "$3/logcat-$2.txt" | grep -q "$1"; then
    echo "- **$2**: crash or ANR: $(grep -E -A3 'FATAL EXCEPTION|ANR in' "$3/logcat-$2.txt" | grep -m1 -E 'Exception|Error|ANR' | sed 's/^.*: //' | cut -c1-160)" >> smoke/summary.md
    return 1
  fi
  if [ -z "$(adb shell pidof "$1" | tr -d '\r')" ]; then
    echo "- **$2**: app was not running afterwards" >> smoke/summary.md
    return 1
  fi
  local top; top=$(adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' | grep -o "$1/[^ }]*")
  if [ -z "$top" ]; then
    echo "- **$2**: app was running but not on screen" >> smoke/summary.md
    return 1
  fi
  echo "- **$2**: ok (on screen: ${top#*/})" >> smoke/summary.md
}

launch() { adb shell monkey -p "$1" -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1; }
shot() { adb exec-out screencap -p > "$1"; }

smoke() { # $1 name, $2 package, $3 apk
  local out="smoke/$1" ok=0; mkdir -p "$out"
  echo "### $1" >> smoke/summary.md
  if ! adb install -r -g "$3" > "$out/install.txt" 2>&1; then
    echo "- **install**: failed: $(tail -1 "$out/install.txt")" >> smoke/summary.md
    return 1
  fi
  adb logcat -c; launch "$2"; sleep 20; shot "$out/1-launch.png"
  check "$2" "cold start" "$out" || return 1

  adb logcat -c
  adb shell monkey -p "$2" -s 4242 --throttle 150 --pct-syskeys 0 --pct-appswitch 0 --pct-anyevent 0 -v 400 > "$out/monkey.txt" 2>&1
  sleep 3; shot "$out/2-after-taps.png"
  echo "- monkey: $(grep -E 'Events injected|aborted|CRASH|NOT RESPONDING' "$out/monkey.txt" | tr '\n' ' ' | cut -c1-200)" >> smoke/summary.md
  check "$2" "400 random taps" "$out" || ok=1

  adb logcat -c; launch "$2"; sleep 2
  adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 5
  shot "$out/3-landscape.png"; check "$2" "landscape" "$out" || ok=1
  adb shell settings put system user_rotation 0; sleep 3

  adb logcat -c; adb shell settings put system font_scale 1.3; sleep 5
  shot "$out/4-large-text.png"; check "$2" "text at 130%" "$out" || ok=1
  adb shell settings put system font_scale 1.0; sleep 3

  adb logcat -c; adb shell input keyevent KEYCODE_HOME; sleep 2
  adb shell am kill "$2"; sleep 2; launch "$2"; sleep 10
  shot "$out/5-after-process-death.png"; check "$2" "restart after process death" "$out" || ok=1
  adb shell am force-stop "$2"
  return $ok
}

control() { # proves the crash detector works: a forced crash must be reported as a failure
  local out="smoke/control"; mkdir -p "$out"
  echo "### control (forced crash must be caught)" >> smoke/summary.md
  adb logcat -c; launch "$1"; sleep 8; adb shell am crash "$1"; sleep 4
  if check "$1" "forced crash" "$out" >/dev/null; then
    echo "- **FAIL**: a forced crash was not detected, so the results above can't be trusted" >> smoke/summary.md; return 1
  fi
  echo "- detector caught the forced crash, as it should" >> smoke/summary.md
}

for apk in apks/app/build/outputs/apk/debug/*.apk; do smoke app com.owlacoustics.roomplanner.dev "$apk" || failed=1; done
for apk in apks/lab/build/outputs/apk/debug/*.apk; do smoke lab com.owlacoustics.capturelab.dev "$apk" || failed=1; done
control com.owlacoustics.roomplanner.dev || failed=1
cat smoke/summary.md
exit $failed
