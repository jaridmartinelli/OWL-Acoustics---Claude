#!/usr/bin/env bash
# Reads each debug APK's package, version and permissions, and fails if the Capture Lab asks for network access (U-14)
# or either app asks for the microphone (brief: silent capture).
set -u
AAPT=$(ls "$ANDROID_HOME"/build-tools/*/aapt2 2>/dev/null | sort -V | tail -1)
echo "## APKs"
bad=0
for apk in app/build/outputs/apk/debug/*.apk lab/build/outputs/apk/debug/*.apk; do
  [ -f "$apk" ] || { echo "- missing: $apk"; bad=1; continue; }
  info=$("$AAPT" dump badging "$apk" 2>/dev/null)
  pkg=$(echo "$info" | sed -n "s/^package: name='\([^']*\)'.*versionName='\([^']*\)'.*/\1 \2/p")
  perms=$(echo "$info" | sed -n "s/^uses-permission: name='\([^']*\)'.*/\1/p" | sed 's/android.permission.//' | tr '\n' ' ')
  size=$(( $(stat -c %s "$apk") / 1048576 ))
  echo "- $pkg · ${size} MB · permissions: ${perms:-none} · SHA-256 $(sha256sum "$apk" | cut -c1-16)…"
  case "$perms" in *RECORD_AUDIO*) echo "  - **FAIL**: microphone permission present"; bad=1;; esac
  if [[ "$pkg" == com.owlacoustics.capturelab* ]]; then
    case "$perms" in *INTERNET*|*ACCESS_NETWORK_STATE*) echo "  - **FAIL**: Capture Lab must have no network permission (U-14)"; bad=1;; esac
  fi
done
exit $bad
