#!/usr/bin/env bash
# Installs the lab, walks to method 11, and checks each step for a crash. The emulator has no ARCore camera, so
# method 11 is expected to stop at the ARCore check; the real camera journey needs the phone.
set -u
mkdir -p smoke
S=smoke/summary.md
echo "## Methods 11-14 on the emulator" > $S
PKG=com.owlacoustics.capturelab.dev.live
APK=$(ls apk/*.apk | head -1)
failed=0
step=0

texts() { adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; adb pull /sdcard/ui.xml smoke/ui.xml > /dev/null 2>&1
  python3 - <<'PY'
import re
s=open("smoke/ui.xml").read()
print(" | ".join(t for t in re.findall(r'text="([^"]+)"', s) if t.strip())[:1500])
PY
}
tap_text() { # $1 text to find (exact), $2 optional text whose row to match (tap the $1 node nearest to it vertically)
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; adb pull /sdcard/ui.xml smoke/ui.xml > /dev/null 2>&1
  python3 - "$1" "${2:-}" <<'PY'
import re, sys, subprocess
want, near = sys.argv[1], sys.argv[2]
s = open("smoke/ui.xml").read()
nodes = [(m[0], tuple(map(int, m[1:]))) for m in re.findall(r'text="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', s)]
c = [(t, b) for t, b in nodes if (t.startswith(want[:-1]) if want.endswith("*") else t == want)]
if not c: print("NOT FOUND: " + want); sys.exit(1)
if near:
    r = [b for t, b in nodes if t.startswith(near)]
    if r:
        y = (r[0][1] + r[0][3]) / 2
        c.sort(key=lambda tb: abs((tb[1][1] + tb[1][3]) / 2 - y))
b = c[0][1]
x, y = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
subprocess.run(["adb", "shell", "input", "tap", str(x), str(y)])
print(f"tapped {want} at {x},{y}")
PY
}
show_row() { # $1 row title: from the top of the home screen, swipe until the row is fully on screen
  local wh; wh=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); local W=${wh%x*}; local H=${wh#*x}
  local X=$((W / 2)) Y1=$((H * 3 / 10)) Y2=$((H * 8 / 10))
  for k in 1 2 3; do adb shell input swipe $X $Y1 $X $Y2 200; done; sleep 1
  for k in 1 2 3 4 5 6; do
    adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; adb pull /sdcard/ui.xml smoke/ui.xml > /dev/null 2>&1
    if python3 - "$1" <<'PY'
import re, sys, subprocess
s = open("smoke/ui.xml").read()
m = re.search(r'text="' + re.escape(sys.argv[1]) + r'"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', s)
h = int(re.findall(r"(\d+)", subprocess.run(["adb", "shell", "wm", "size"], capture_output=True, text=True).stdout)[-1])
sys.exit(0 if m and int(m.group(4)) < h * 0.9 and int(m.group(2)) > h * 0.05 else 1)
PY
    then return 0; fi
    adb shell input swipe $X $Y2 $X $((H * 5 / 10)) 400; sleep 1
  done
  echo "row not shown: $1"; return 1
}
check() { # $1 label
  step=$((step + 1))
  sleep 4
  adb exec-out screencap -p > "smoke/$step-$1.png"
  adb logcat -d > "smoke/logcat-$step.txt"
  local t; t=$(texts)
  echo "step $step $1: $t"
  if grep -E "FATAL EXCEPTION|ANR in $PKG" -A4 "smoke/logcat-$step.txt" | grep -q "$PKG"; then
    echo "- **$1**: FAIL crash or ANR" >> $S; failed=1; return 1
  fi
  if [ -z "$(adb shell pidof $PKG | tr -d '\r')" ]; then sleep 3; fi
  if [ -z "$(adb shell pidof $PKG | tr -d '\r')" ]; then echo "- **$1**: FAIL app not running (top: $(adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' | tr -s ' '))" >> $S; failed=1; return 1; fi
  echo "- **$1**: ok. Screen text: ${t:0:300}" >> $S
}

adb install -r -g "$APK" > smoke/install.txt 2>&1 || { echo "- install FAILED: $(tail -1 smoke/install.txt)" >> $S; cat $S; exit 1; }
# Google's ARCore build for emulators (x86), so method 11's screen itself opens; the virtual camera does not move
# here, so ARCore does not start tracking and no room is found: that part needs the phone.
AUTH=(); [ -n "${GH_TOKEN:-}" ] && AUTH=(-H "Authorization: Bearer $GH_TOKEN")   # unauthenticated API calls get rate-limited on shared runners
ARC_URL=""
for try in 1 2 3; do ARC_URL=$(curl -s "${AUTH[@]}" https://api.github.com/repos/google-ar/arcore-android-sdk/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(next((a['browser_download_url'] for a in d.get('assets',[]) if 'x86_for_emulator' in a['name']), ''))" 2>/dev/null)
  [ -n "$ARC_URL" ] && break; sleep 10; done
if [ -n "$ARC_URL" ] && curl -sL -o smoke/arcore.apk "$ARC_URL" && adb install -r smoke/arcore.apk > smoke/arcore-install.txt 2>&1; then
  echo "- **ARCore for emulators**: installed ($(basename "$ARC_URL"))" >> $S
else
  echo "- **ARCore for emulators**: not installed ($(tail -1 smoke/arcore-install.txt 2>/dev/null)); method 11 will stop at the ARCore check" >> $S
fi
adb logcat -c
adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 > /dev/null
sleep 15
check launch
# phone test Dec 26: the home title drew under the status bar (Android 15+ draws apps edge to edge)
python3 - <<'PY' >> $S
import re, subprocess
s = open("smoke/ui.xml").read()
m = re.search(r'text="OWL Capture Lab"[^>]*?bounds="\[(\d+),(\d+)\]', s)
dens = subprocess.run(["adb", "shell", "wm", "density"], capture_output=True, text=True).stdout
d = int(re.findall(r"(\d+)", dens)[-1]) / 160
if not m: print("- **home title clear of the status bar**: FAIL title not found")
else:
    top = int(m.group(2)) / d
    print(f"- **home title clear of the status bar**: {'ok' if top >= 24 else 'FAIL'} (title top {top:.0f} dp, status bar 24 dp)")
PY
grep -q "status bar\*\*: FAIL" $S && failed=1
echo "home rows: $(texts | grep -o '11 · Live shape')"
show_row "11 · Live shape"; tap_text "Scan" "11 · Live shape"; check open-method-11
echo "ARCore log lines:"; grep -iE "arcore|FatalException|UnsatisfiedLink|ar\.core|native_session" smoke/logcat-$step.txt | grep -v "^--" | head -40
# expected: the ARCore check (no ARCore on this emulator image) or the screen itself
t=$(texts)
if echo "$t" | grep -q "Hold shape\|isn't available on this phone\|Google Play Services for AR\|Checking ARCore\|ARCore could not start"; then echo "- **method 11 reached**: ok" >> $S; else echo "- **method 11 reached**: FAIL ($t)" >> $S; failed=1; fi
if echo "$t" | grep -q "Hold shape"; then
  echo "- **live screen**: opened. $(echo "$t" | grep -o 'Move the phone slowly[^|]*\|Point the phone[^|]*' | head -1)" >> $S
  tap_text "Test"; check test-switches
  tap_text "AI depth + floor only"; check pick-ai-only
  tap_text "Done"; check switches-closed
  tap_text "Test"; tap_text "Share log"; check share-log
  adb shell dumpsys window | grep -q "ChooserActivity\|ResolverActivity" && { adb shell input keyevent 4; sleep 1; } || true
  tap_text "Restart"; check restart-asks
  tap_text "Keep it"; check restart-kept
  tap_text "3D" && check 3d-disabled-before-a-room || true
  tap_text "Hold shape"; check hold
  tap_text "Resume"; check resume
  adb shell input keyevent KEYCODE_HOME; sleep 3; adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 > /dev/null; check back-from-home-screen
fi
# leave it the way the screen offers
tap_text "Back" || tap_text "Close" || true; check back-home
show_row "11 · Live shape"; tap_text "Scan" "11 · Live shape"; check open-again
tap_text "Back" || tap_text "Close" || true; check back-again
# methods 12-14 (0.5.5): each opens, its settings and dialogs work, and it closes back to the home screen.
# ARCore does not track on the emulator, so the screens stay at their first step; tracing and the box need the phone.
for m in "12 · Floor trace" "13 · Ceiling trace" "14 · 3D box"; do
  n=${m%% *}
  show_row "$m"; tap_text "Scan" "$m"; check "open-$n"
  echo "$(texts)" | grep -q "$m" && echo "- **method $n is the screen opened**: ok" >> $S || { echo "- **method $n is the screen opened**: FAIL" >> $S; failed=1; }
  t=$(texts)
  if echo "$t" | grep -q "Settings\|isn't available on this phone\|Google Play Services for AR\|Checking ARCore"; then echo "- **method $n reached**: ok" >> $S; else echo "- **method $n reached**: FAIL ($t)" >> $S; failed=1; fi
  if echo "$t" | grep -q "Settings"; then
    echo "$t" | grep -q "Done\|Place box" && echo "- **method $n main button shown**: ok" >> $S || { echo "- **method $n main button shown**: FAIL" >> $S; failed=1; }
    tap_text "Settings"; check "settings-$n"
    tap_text "Strong"; check "sticky-strong-$n"
    if [ "$n" != "14" ]; then tap_text "Ghost corner only"; check "hidden-ghost-$n"; fi
    adb shell input keyevent 4; sleep 1; check "settings-closed-$n"
    if [ "$n" != "14" ]; then
      tap_text "Done"; check "done-before-tracking-$n"
      # the height button shares a row with 3D; uiautomator may not list text holding a " mark, so tap its place if needed
      tap_text "Height*" || python3 - <<'PY'
import re, subprocess
s = open("smoke/ui.xml").read()
m = re.search(r'text="3D"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', s)
w = int(re.findall(r"(\d+)x", subprocess.run(["adb", "shell", "wm", "size"], capture_output=True, text=True).stdout)[-1])
if m:
    x = w - (int(m.group(1)) + int(m.group(3))) // 2; y = (int(m.group(2)) + int(m.group(4))) // 2
    subprocess.run(["adb", "shell", "input", "tap", str(x), str(y)]); print(f"tapped the height button's place at {x},{y}")
print("height-ish nodes: " + " ; ".join(re.findall(r'text="[^"]*(?:Height|Walls)[^>]{0,160}', s))[:600])
PY
      check "height-box-$n"
      echo "$(texts)" | grep -q "Wall height" && echo "- **method $n height box opens**: ok" >> $S || { echo "- **method $n height box opens**: FAIL" >> $S; failed=1; }
      tap_text "Cancel"; check "height-box-closed-$n"
    fi
    tap_text "Restart"; check "restart-asks-$n"
    tap_text "Keep it"; check "restart-kept-$n"
    adb shell input keyevent KEYCODE_HOME; sleep 3; adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 > /dev/null; check "back-from-home-screen-$n"
  fi
  tap_text "Close" || tap_text "Back" || true; check "closed-$n"
  echo "$(texts)" | grep -q "OWL Capture Lab" && echo "- **method $n back home**: ok" >> $S || { echo "- **method $n back home**: FAIL" >> $S; failed=1; }
done
adb logcat -c
adb shell monkey -p $PKG -s 1111 --throttle 150 --pct-syskeys 0 --pct-appswitch 0 --pct-anyevent 0 -v 300 > smoke/monkey.txt 2>&1
echo "monkey: $(grep -E 'Events injected|aborted|CRASH|NOT RESPONDING' smoke/monkey.txt | tr '\n' ' ')"
check after-300-random-taps
cat $S
exit $failed
