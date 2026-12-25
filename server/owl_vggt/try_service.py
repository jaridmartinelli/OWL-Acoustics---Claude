#!/usr/bin/env python3
"""Sends photos to a running OWL VGGT service the way Capture Lab 10D does: each photo upright and centre-cropped to
392 x 518 (same arithmetic as method 9), one at a time, asking for the live result (every 4th pixel) after each; then
fetches the full result and saves it as a raw-run file (readable by the Capture Lab tools and RawRun.read).

Usage
  python try_service.py --url http://127.0.0.1:8000 --key KEY --photos FOLDER [--count 8] [--jpeg] [--out run.bin]
"""
import argparse
import io
import json
import os
import struct
import time
import urllib.error
import urllib.request

import numpy as np
from PIL import Image

H, W = 518, 392


def pack(path):
    im = np.asarray(Image.open(path).convert("RGB"), dtype=np.float64)
    fh, fw = im.shape[:2]
    r = W / H
    cw, ch = fw, fh
    if cw / ch > r:
        cw = int(ch * r)
    else:
        ch = int(cw / r)
    x0, y0 = (fw - cw) / 2.0, (fh - ch) / 2.0
    sx = np.clip(x0 + (np.arange(W) + 0.5) * cw / W - 0.5, 0, fw - 1)
    sy = np.clip(y0 + (np.arange(H) + 0.5) * ch / H - 0.5, 0, fh - 1)
    xa = sx.astype(int); ya = sy.astype(int)
    xb = np.minimum(xa + 1, fw - 1); yb = np.minimum(ya + 1, fh - 1)
    fx = (sx - xa)[None, :, None]; fy = (sy - ya)[:, None, None]
    a = im[ya][:, xa] * (1 - fx) + im[ya][:, xb] * fx
    b = im[yb][:, xa] * (1 - fx) + im[yb][:, xb] * fx
    return np.clip(np.rint(a * (1 - fy) + b * fy), 0, 255).astype(np.uint8)


def call(method, url, key, body=None, ctype=None):
    req = urllib.request.Request(url, data=body, method=method, headers={"Authorization": f"Bearer {key}"})
    if ctype:
        req.add_header("Content-Type", ctype)
    try:
        with urllib.request.urlopen(req, timeout=3600) as r:
            return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()


def parse_raw(data):
    s, h, w = struct.unpack(">iii", data[:12])
    off, arrs = 12, []
    for _ in range(3):
        (n,) = struct.unpack(">i", data[off:off + 4]); off += 4
        arrs.append(np.frombuffer(data[off:off + 4 * n], dtype=">f4")); off += 4 * n
    return s, h, w, arrs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--key", required=True)
    ap.add_argument("--photos", required=True)
    ap.add_argument("--count", type=int, default=8)
    ap.add_argument("--jpeg", action="store_true", help="send JPEG (quality 92) like the phone; default PNG")
    ap.add_argument("--out", default="run.bin")
    a = ap.parse_args()
    url = a.url.rstrip("/")
    files = sorted(f for f in os.listdir(a.photos) if f.lower().endswith((".png", ".jpg", ".jpeg")))
    files = [files[int(i * len(files) / a.count)] for i in range(min(a.count, len(files)))]
    st, _, body = call("GET", url + "/v1/health", a.key)
    print("health", st, body.decode())
    st, _, body = call("POST", url + "/v1/scans", a.key)
    assert st == 200, body
    sid = json.loads(body)["scan"]
    for k, f in enumerate(files):
        buf = io.BytesIO()
        Image.fromarray(pack(os.path.join(a.photos, f))).save(buf, "JPEG", quality=92) if a.jpeg else \
            Image.fromarray(pack(os.path.join(a.photos, f))).save(buf, "PNG")
        t0 = time.time()
        st, _, body = call("PUT", f"{url}/v1/scans/{sid}/photos/{k}", a.key, buf.getvalue(), "image/jpeg" if a.jpeg else "image/png")
        assert st == 200, body
        t1 = time.time()
        st, hd, body = call("GET", f"{url}/v1/scans/{sid}/run?stride=4", a.key)
        assert st == 200, body
        s, h, w, _ = parse_raw(body)
        print(f"photo {k + 1}: upload {len(buf.getvalue()) // 1024} KB in {t1 - t0:.2f} s; live result {s} x {h} x {w} "
              f"({len(body) // 1024} KB) in {time.time() - t1:.1f} s, model {hd.get('x-owl-model-seconds') or hd.get('X-OWL-Model-Seconds')} s",
              flush=True)
    t0 = time.time()
    st, hd, body = call("GET", f"{url}/v1/scans/{sid}/run?stride=1", a.key)
    assert st == 200, body
    s, h, w, (pose, depth, conf) = parse_raw(body)
    assert pose.size == 9 * s and depth.size == s * h * w and np.isfinite(depth).all() and (depth > 0).all()
    with open(a.out, "wb") as f:
        f.write(body)
    print(f"full result {s} x {h} x {w} ({len(body) // 1024} KB) in {time.time() - t0:.1f} s (cached run) -> {a.out}")
    st, _, _ = call("DELETE", f"{url}/v1/scans/{sid}", a.key)
    print("deleted", st)
    st, _, body = call("GET", f"{url}/v1/scans/{sid}/run?stride=4", a.key)
    print("after delete", st, body.decode())
    st, _, body = call("GET", url + "/v1/health", "wrong-key-wrong-key")
    print("wrong key", st, body.decode())


if __name__ == "__main__":
    main()
