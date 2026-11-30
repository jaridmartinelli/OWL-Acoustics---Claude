#!/usr/bin/env python3
"""Full-precision PyTorch VGGT on photos prepared exactly as the phone prepares them (phone_sim.pack_like_phone).
Saves pose_enc [1,S,9], depth [1,S,H,W,1], depth_conf [1,S,H,W] to an npz for ort_options_check.py --torch-ref.

Usage
  python torch_ref.py --weights ~/vggt-work/weights --images room/images --out room_torch_ref.npz
"""
import argparse
import glob
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--weights", required=True)
    ap.add_argument("--images", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    import torch
    from vggt.models.vggt import VGGT
    from export_onnx import make_wrapper
    from phone_sim import FRAMES, pack_like_phone
    torch.set_num_threads(os.cpu_count() or 4)
    files = sorted(f for f in glob.glob(os.path.join(a.images, "*")) if f.lower().endswith((".jpg", ".jpeg", ".png")))
    step = len(files) / FRAMES
    images = torch.from_numpy(np.stack([pack_like_phone(files[int(i * step)]) for i in range(FRAMES)])[None])
    model = VGGT.from_pretrained(a.weights).eval()
    with torch.no_grad():
        pose, depth, conf = (t.numpy() for t in make_wrapper(model)(images))
    np.savez(a.out, pose_enc=pose, depth=depth, depth_conf=conf)
    print("saved", a.out, pose.shape, depth.shape, conf.shape)


if __name__ == "__main__":
    main()
