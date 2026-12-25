#!/usr/bin/env python3
"""Does the phone model give the same answer with the session settings the Android app uses?

The computer checks run ONNX Runtime with graph optimisation off (memory). The app uses ONNX Runtime's default
(all optimisations: constant folding of the float16→float32 casts, operator fusions) with memory patterns off.
This runs the packed phone model with one setting and compares with a raw run written by phone_sim.py.

Reports session creation time, run time, peak memory of this process, and output differences.

Usage
  python ort_options_check.py --model ~/vggt-work/phone/vggt_w8.onnx --images room/images \
      --reference ~/vggt-work/sim/room_w8.bin --level all
"""
import argparse
import glob
import json
import os
import resource
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--images", required=True)
    ap.add_argument("--reference", required=True, help=".bin from phone_sim.py (optimisation off)")
    ap.add_argument("--level", choices=["off", "basic", "extended", "all"], default="all")
    ap.add_argument("--threads", type=int, default=4)
    ap.add_argument("--arena", choices=["on", "off"], default="on", help="CPU memory arena (app default: on)")
    ap.add_argument("--prepack", choices=["on", "off"], default="on", help="weight pre-packing (ORT default: on)")
    ap.add_argument("--torch-ref", help="npz from torch_ref.py: full-precision outputs on the same phone-packed photos")
    a = ap.parse_args()
    import onnxruntime as ort
    from phone_sim import FRAMES, pack_like_phone, read_raw
    from export_onnx import quat_angle_deg

    files = sorted(f for f in glob.glob(os.path.join(a.images, "*")) if f.lower().endswith((".jpg", ".jpeg", ".png")))
    step = len(files) / FRAMES
    images = np.stack([pack_like_phone(files[int(i * step)]) for i in range(FRAMES)])[None]

    so = ort.SessionOptions()
    so.graph_optimization_level = {"off": ort.GraphOptimizationLevel.ORT_DISABLE_ALL,
                                   "basic": ort.GraphOptimizationLevel.ORT_ENABLE_BASIC,
                                   "extended": ort.GraphOptimizationLevel.ORT_ENABLE_EXTENDED,
                                   "all": ort.GraphOptimizationLevel.ORT_ENABLE_ALL}[a.level]
    so.intra_op_num_threads = a.threads
    so.enable_mem_pattern = False          # same as the app (setMemoryPatternOptimization(false))
    so.enable_cpu_mem_arena = a.arena == "on"
    if a.prepack == "off":
        so.add_session_config_entry("session.disable_prepacking", "1")
    t0 = time.time()
    sess = ort.InferenceSession(a.model, so, providers=["CPUExecutionProvider"])
    init_s = time.time() - t0
    session_gb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6
    t1 = time.time()
    pose, depth, conf = sess.run(None, {"images": images})
    run_s = time.time() - t1
    peak_gb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6  # Linux: kilobytes

    s, h, w, pr, dr, cr = read_raw(a.reference)
    d = depth[0, ..., 0]
    mask = cr > np.quantile(cr, 0.45)
    drel = (np.abs(d - dr) / np.maximum(dr, 1e-6))[mask]
    rot = quat_angle_deg(pr[:, 3:7], pose[0, :, 3:7])
    def vs(pose_x, depth_x, pose_r, depth_r, conf_r):
        m = conf_r > np.quantile(conf_r, 0.45)
        dd = (np.abs(depth_x - depth_r) / np.maximum(depth_r, 1e-6))[m]
        return {"depth_rel_diff_median": float(np.median(dd)), "depth_rel_diff_p90": float(np.quantile(dd, 0.9)),
                "camera_rotation_diff_deg_max": float(quat_angle_deg(pose_r[:, 3:7], pose_x[:, 3:7]).max())}
    full = {}
    if a.torch_ref:
        z = np.load(a.torch_ref)
        tp, td, tc = z["pose_enc"][0], z["depth"][0, ..., 0], z["depth_conf"][0]
        full = {"this_setting_vs_full_precision": vs(pose[0], d, tp, td, tc),
                "optimisation_off_vs_full_precision": vs(pr, dr, tp, td, tc)}
    from phone_sim import write_raw
    write_raw(a.reference + f".ort-{a.level}-arena-{a.arena}-prepack-{a.prepack}.bin", pose[0], d, conf[0])
    rep = {"level": a.level, "threads": a.threads, "arena": a.arena, **full, "session_seconds": round(init_s, 1), "run_seconds": round(run_s, 1),
           "peak_rss_gb": round(peak_gb, 2), "rss_after_session_gb": round(session_gb, 2), "prepack": a.prepack,
           "vs_optimisation_off": {"depth_rel_diff_median": float(np.median(drel)), "depth_rel_diff_max": float(drel.max()),
                                   "camera_rotation_diff_deg_max": float(rot.max()),
                                   "pose_abs_diff_max": float(np.abs(pose[0] - pr).max())}}
    out = a.reference + f".ort-{a.level}-arena-{a.arena}-prepack-{a.prepack}.json"
    with open(out, "w") as f:
        json.dump(rep, f, indent=2)
    print(json.dumps(rep, indent=2))


if __name__ == "__main__":
    main()
