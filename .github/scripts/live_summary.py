#!/usr/bin/env python3
"""Prints test totals, method 11's simulated-room results, screen colour checks and the APK's identity to the log
(the log can be read through the GitHub API when artifacts cannot be downloaded)."""
import glob, hashlib, os, re, subprocess, xml.etree.ElementTree as ET

print("## Methods 11-14 build summary\n")
for mod in ["domain", "lab"]:
    t = f = s = 0
    fails = []
    for x in glob.glob(f"{mod}/build/test-results/**/*.xml", recursive=True):
        r = ET.parse(x).getroot()
        t += int(r.get("tests", 0)); s += int(r.get("skipped", 0))
        for tc in r.iter("testcase"):
            if tc.find("failure") is not None or tc.find("error") is not None:
                f += 1; fails.append(tc.get("classname").split(".")[-1] + "." + tc.get("name"))
                el = tc.find("failure") if tc.find("failure") is not None else tc.find("error")
                print("    FAIL " + tc.get("name") + ": " + (el.get("message") or "")[:600].replace("\n", " | "))
    print(f"- **{mod} tests**: {t} run, {f} failed, {s} skipped" + (": " + ", ".join(fails) if fails else ""))
print()
for x in glob.glob("*/build/test-results/**/*LiveShape*.xml", recursive=True) + glob.glob("*/build/test-results/**/*FrameGrab*.xml", recursive=True) + glob.glob("*/build/test-results/**/*SimpleCapture*.xml", recursive=True):
    out = ET.parse(x).getroot().findtext("system-out") or ""
    for line in out.splitlines():
        if re.search(r"corners found|closed=|phone-sized|colour shares|colour counts", line):
            print("    " + line.strip())
print()
for lint in glob.glob("lab/build/reports/lint-results-debug.txt"):
    lines = open(lint).read().strip().splitlines()
    print("- **lint**: " + lines[-1])
    for i, l in enumerate(lines):
        if ": Warning:" in l or ": Error:" in l:
            print("    " + l.split("/lab/")[-1][:220])
for apk in glob.glob("lab/build/outputs/apk/debug/*.apk"):
    b = open(apk, "rb").read()
    print(f"- **APK** {os.path.basename(apk)}: {len(b)} bytes, SHA-256 {hashlib.sha256(b).hexdigest()}")
    bt = sorted(glob.glob(os.path.expandvars("$ANDROID_HOME/build-tools/*")))
    if bt:
        try:
            badging = subprocess.run([bt[-1] + "/aapt2", "dump", "badging", apk], capture_output=True, text=True).stdout
            for line in badging.splitlines():
                if line.startswith(("package:", "application-label:", "uses-permission:", "native-code:", "sdkVersion:")):
                    print("    " + line)
            sig = subprocess.run([bt[-1] + "/apksigner", "verify", "--print-certs", apk], capture_output=True, text=True)
            print("    apksigner: " + ("verified" if sig.returncode == 0 else "FAILED " + sig.stderr.strip()[:200]))
            for line in sig.stdout.splitlines():
                if "SHA-256" in line: print("    " + line.strip())
        except Exception as e:
            print("    (badging not available: %s)" % e)
