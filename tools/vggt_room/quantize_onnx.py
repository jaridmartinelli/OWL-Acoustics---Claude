#!/usr/bin/env python3
"""Step 3 (docs/VGGT_MOBILE_PLAN.md): real 8-bit ONNX file from the checked full-precision export.

First version: ONNX Runtime dynamic quantisation of the aggregator's frame and global blocks only (the same layers
QuantVGGT quantises): INT8 weights per output channel, activations quantised on the fly per tensor. DINOv2 image
encoder, attention products and heads stay float32. No rotation or smoothing yet; if accuracy is not good enough,
the next version exports the smoothed model first.

Then runs the 8-bit file on the same photos as the float32 check and compares with the saved PyTorch reference.

Usage
  python quantize_onnx.py --fp32 ~/vggt-work/onnx2/vggt_fp32.onnx --out ~/vggt-work/onnx-int8/vggt_w8.onnx \
      --images kitchen/images
"""
import argparse
import json
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fp32", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--images", required=True, help="same folder used for the float32 check")
    ap.add_argument("--frames", type=int, default=8)
    ap.add_argument("--height", type=int, default=518)
    ap.add_argument("--width", type=int, default=392)
    ap.add_argument("--check-only", action="store_true")
    a = ap.parse_args()
    t0 = time.time()
    log = lambda *x: print(f"[{time.time() - t0:6.0f}s]", *x, flush=True)

    import onnx
    import onnxruntime as ort
    from onnxruntime.quantization import QuantType, quantize_dynamic

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    if not a.check_only:
        g = onnx.load(a.fp32, load_external_data=False).graph
        nodes = [n.name for n in g.node if n.op_type == "MatMul"
                 and ("/aggregator/frame_blocks." in n.name or "/aggregator/global_blocks." in n.name)
                 and ("/attn/qkv/" in n.name or "/attn/proj/" in n.name or "/mlp/fc1/" in n.name or "/mlp/fc2/" in n.name)]
        log(f"{len(nodes)} MatMul nodes to quantise (expect 192 = 48 blocks x 4)")
        if len(nodes) != 192:
            sys.exit("unexpected node count; stopping instead of quantising the wrong layers")
        del g
        quantize_dynamic(a.fp32, a.out, weight_type=QuantType.QInt8, per_channel=True, nodes_to_quantize=nodes,
                         use_external_data_format=True, extra_options={"MatMulConstBOnly": True})
        log("quantised", a.out)

    from export_onnx import load_fixed, quat_angle_deg
    import glob
    files = sorted(f for f in glob.glob(os.path.join(a.images, "*")) if f.lower().endswith((".jpg", ".jpeg", ".png")))
    step = len(files) / a.frames
    images = load_fixed([files[int(i * step)] for i in range(a.frames)], a.height, a.width).numpy()
    z = np.load(a.fp32 + ".reference.npz")
    pe_r, d_r, c_r = z["pose_enc"], z["depth"], z["depth_conf"]

    so = ort.SessionOptions()
    so.intra_op_num_threads = os.cpu_count() or 4
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_DISABLE_ALL
    so.enable_cpu_mem_arena = False
    so.enable_mem_pattern = False
    sess = ort.InferenceSession(a.out, so, providers=["CPUExecutionProvider"])
    t1 = time.time()
    pe_o, d_o, c_o = sess.run(None, {"images": images})
    run_s = time.time() - t1
    log(f"8-bit run: {run_s:.0f}s")

    mask = c_r > np.quantile(c_r, 0.45)
    drel = (np.abs(d_o - d_r)[..., 0] / np.maximum(d_r[..., 0], 1e-6))[mask]
    rot = quat_angle_deg(pe_r[0, :, 3:7], pe_o[0, :, 3:7])
    # translation relative to the first frame's distance spread (VGGT puts frame 0 at the origin)
    t_r, t_o = pe_r[0, :, :3], pe_o[0, :, :3]
    tspread = np.linalg.norm(t_r - t_r.mean(0), axis=1).mean() + 1e-9
    tdiff = np.linalg.norm(t_o - t_r, axis=1) / tspread
    d = os.path.dirname(os.path.abspath(a.out))
    size = sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d) if not f.endswith((".json", ".npz")))
    rep = {
        "file": a.out, "bytes_total": size, "method": "ORT dynamic, INT8 per-channel weights, per-tensor activations",
        "quantised": "aggregator frame + global blocks: qkv, proj, fc1, fc2 (192 MatMul)",
        "ort_cpu_seconds": round(run_s, 1),
        "depth_rel_diff_median": float(np.median(drel)), "depth_rel_diff_p90": float(np.quantile(drel, 0.9)),
        "camera_rotation_diff_deg_median": float(np.median(rot[1:])), "camera_rotation_diff_deg_max": float(rot.max()),
        "camera_translation_diff_rel_median": float(np.median(tdiff[1:])),
        "compared_with": "PyTorch float32 on the same 8 photos (not a tape measure)",
    }
    with open(a.out + ".check.json", "w") as f:
        json.dump(rep, f, indent=2)
    print(json.dumps(rep, indent=2))


if __name__ == "__main__":
    main()
