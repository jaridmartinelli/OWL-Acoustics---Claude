#!/usr/bin/env python3
"""Run the phone model on a computer exactly as Capture Lab method 9 does, and write the same raw file.

  - photo preparation: centre crop to 392:518, bilinear resize (same arithmetic as VggtRunner.pack)
  - model: the packed phone files (vggt_w8.onnx + .data) through ONNX Runtime CPU
  - output: the app's raw format (big-endian, Java DataOutputStream): int frames, int H, int W, then for pose,
    depth, confidence: int count followed by that many float32.

Then runs the Python room finder on the same output so the Kotlin RoomFinder can be compared with it
(RawRunParityTest in the domain module reads the .bin file).

Usage
  python phone_sim.py --model ~/vggt-work/phone/vggt_w8.onnx --images room/images --out run.bin [--ceiling "8 0"]
"""
import argparse
import glob
import json
import os
import struct
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
FRAMES, H, W = 8, 518, 392


def pack_like_phone(path):
    """Same as VggtRunner.pack: centre crop to W:H, bilinear sample at pixel centres, RGB / 255."""
    from PIL import Image
    im = np.asarray(Image.open(path).convert("RGB"), dtype=np.float64)
    fh, fw = im.shape[:2]
    r = W / H
    cw, ch = fw, fh
    if cw / ch > r:
        cw = int(ch * r)
    else:
        ch = int(cw / r)
    x0, y0 = (fw - cw) / 2.0, (fh - ch) / 2.0
    u = np.arange(W); v = np.arange(H)
    sx = np.clip(x0 + (u + 0.5) * cw / W - 0.5, 0, fw - 1)
    sy = np.clip(y0 + (v + 0.5) * ch / H - 0.5, 0, fh - 1)
    xa = sx.astype(int); ya = sy.astype(int)
    xb = np.minimum(xa + 1, fw - 1); yb = np.minimum(ya + 1, fh - 1)
    fx = (sx - xa)[None, :, None]; fy = (sy - ya)[:, None, None]
    a = im[ya][:, xa] * (1 - fx) + im[ya][:, xb] * fx
    b = im[yb][:, xa] * (1 - fx) + im[yb][:, xb] * fx
    return ((a * (1 - fy) + b * fy) / 255.0).astype(np.float32).transpose(2, 0, 1)


def write_raw(path, pose, depth, conf):
    with open(path, "wb") as f:
        f.write(struct.pack(">iii", FRAMES, H, W))
        for arr in (pose, depth, conf):
            a = np.ascontiguousarray(arr, dtype=">f4").reshape(-1)
            f.write(struct.pack(">i", a.size)); f.write(a.tobytes())


def read_raw(path, with_focal=False):
    """Reads the app's raw run. From app 0.4.5 an optional last block holds the phone's focal length per frame
    (model pixels); with_focal=True also returns it (None for older runs)."""
    with open(path, "rb") as f:
        s, h, w = struct.unpack(">iii", f.read(12))
        out = []
        for _ in range(3):
            (n,) = struct.unpack(">i", f.read(4))
            out.append(np.frombuffer(f.read(4 * n), dtype=">f4").astype(np.float32))
        focal = None
        head = f.read(4)
        if len(head) == 4:
            (n,) = struct.unpack(">i", head)
            if n == s:
                focal = np.frombuffer(f.read(4 * n), dtype=">f4").astype(np.float64)
    pose, depth, conf = out
    res = (s, h, w, pose.reshape(s, 9), depth.reshape(s, h, w), conf.reshape(s, h, w))
    return res + (focal,) if with_focal else res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model")
    ap.add_argument("--images")
    ap.add_argument("--out", required=True, help=".bin raw run (written, or read with --from-raw)")
    ap.add_argument("--from-raw", action="store_true", help="skip the model; analyse an existing .bin (e.g. from the phone)")
    ap.add_argument("--ceiling", default="8 0", help="typed ceiling height, feet and inches")
    a = ap.parse_args()
    t0 = time.time()
    if not a.from_raw:
        files = sorted(f for f in glob.glob(os.path.join(a.images, "*")) if f.lower().endswith((".jpg", ".jpeg", ".png")))
        if len(files) < FRAMES:
            sys.exit(f"need {FRAMES} photos")
        step = len(files) / FRAMES
        images = np.stack([pack_like_phone(files[int(i * step)]) for i in range(FRAMES)])[None]
        import onnxruntime as ort
        so = ort.SessionOptions()
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_DISABLE_ALL
        so.enable_cpu_mem_arena = False; so.enable_mem_pattern = False
        sess = ort.InferenceSession(a.model, so, providers=["CPUExecutionProvider"])
        t1 = time.time()
        pose, depth, conf = sess.run(None, {"images": images})
        print(f"model {time.time() - t1:.0f}s", flush=True)
        write_raw(a.out, pose[0], depth[0, ..., 0], conf[0])
    s, h, w, pose, depth, conf, focal = read_raw(a.out, with_focal=True)

    # Python room finder on the same numbers (uses VGGT's own pose decoding and unprojection)
    import torch
    from vggt.utils.pose_enc import pose_encoding_to_extri_intri
    from vggt.utils.geometry import unproject_depth_map_to_point_map
    from vggt_room import room_from_points, parse_feet
    extr, intr = pose_encoding_to_extri_intri(torch.from_numpy(pose)[None], (h, w))
    extr, intr = extr[0].numpy(), intr[0].numpy()
    if focal is not None:   # the phone's own lens (app 0.4.5+), as the app does
        intr[:, 0, 0] = focal; intr[:, 1, 1] = focal; intr[:, 0, 2] = w / 2.0; intr[:, 1, 2] = h / 2.0
    pts = unproject_depth_map_to_point_map(depth[..., None], extr, intr)
    cols = np.zeros_like(pts)
    res, _ = room_from_points(pts, conf, cols, extr)
    ceil_m = parse_feet(a.ceiling)
    H_ = res.get("ceiling_minus_floor")
    k = ceil_m / H_ if H_ else None
    rep = {"raw": a.out, "python_room": {kk: res.get(kk) for kk in ("floor_found", "ceiling_found", "ceiling_minus_floor",
                                                                     "camera_above_floor", "length_x", "length_y", "error")},
           "typed_ceiling_m": ceil_m,
           "python_size_m": [res["length_x"] * k, res["length_y"] * k] if k and res.get("length_x") and res.get("length_y") else None,
           "seconds": round(time.time() - t0)}
    with open(a.out + ".python.json", "w") as f:
        json.dump(rep, f, indent=2, default=float)
    print(json.dumps(rep, indent=2, default=float))


if __name__ == "__main__":
    main()
