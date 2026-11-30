#!/usr/bin/env python3
"""Which part of the model needs the most memory? Runs the phone model once with ONNX Runtime profiling and samples
this process's memory every 0.2 s, then lists the model steps that were running when memory was highest.

Usage
  python memory_timeline.py --model ~/vggt-work/phone/vggt_w8.onnx --images room/images --level all --out timeline.json
"""
import argparse
import glob
import json
import os
import sys
import threading
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def rss_bytes():
    with open("/proc/self/statm") as f:
        return int(f.read().split()[1]) * os.sysconf("SC_PAGE_SIZE")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--images", required=True)
    ap.add_argument("--level", choices=["off", "all"], default="all")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    import onnxruntime as ort
    from phone_sim import FRAMES, pack_like_phone

    files = sorted(f for f in glob.glob(os.path.join(a.images, "*")) if f.lower().endswith((".jpg", ".jpeg", ".png")))
    step = len(files) / FRAMES
    images = np.stack([pack_like_phone(files[int(i * step)]) for i in range(FRAMES)])[None]

    so = ort.SessionOptions()
    so.graph_optimization_level = (ort.GraphOptimizationLevel.ORT_ENABLE_ALL if a.level == "all"
                                   else ort.GraphOptimizationLevel.ORT_DISABLE_ALL)
    so.intra_op_num_threads = 4
    so.enable_mem_pattern = False
    so.enable_cpu_mem_arena = False
    so.add_session_config_entry("session.disable_prepacking", "1")
    so.enable_profiling = True
    so.profile_file_prefix = os.path.splitext(a.out)[0] + "_ort"
    sess = ort.InferenceSession(a.model, so, providers=["CPUExecutionProvider"])

    samples, stop = [], threading.Event()

    def sampler():
        while not stop.is_set():
            samples.append((time.time(), rss_bytes())); time.sleep(0.2)
    th = threading.Thread(target=sampler, daemon=True)
    base_rss = rss_bytes()
    t_run = time.time()
    th.start()
    sess.run(None, {"images": images})
    stop.set(); th.join()
    prof = sess.end_profiling()
    with open(prof) as f:
        events = json.load(f)
    # profiler timestamps are microseconds since profiling start; align with the run start using the first node event
    nodes = [e for e in events if e.get("cat") == "Node" and e.get("name", "").endswith("_kernel_time")]
    t0_us = min(e["ts"] for e in nodes)
    def node_at(t):
        us = (t - t_run) * 1e6 + t0_us
        return [e["name"].replace("_kernel_time", "") for e in nodes if e["ts"] <= us <= e["ts"] + e["dur"]]
    peak_t, peak_b = max(samples, key=lambda s: s[1])
    # memory over the run, in 20 slices, with the node names running at each slice's highest sample
    slices = []
    n = len(samples)
    for i in range(20):
        chunk = samples[i * n // 20:(i + 1) * n // 20]
        if not chunk:
            continue
        t, b = max(chunk, key=lambda s: s[1])
        slices.append({"seconds": round(t - t_run, 1), "rss_gb": round(b / 1e9, 2), "running": node_at(t)[:4]})
    # biggest single-node durations near the peak (±2 s)
    near = sorted({nm for s in samples if abs(s[0] - peak_t) < 2 for nm in node_at(s[0])})
    rep = {"level": a.level, "rss_before_run_gb": round(base_rss / 1e9, 2), "peak_rss_gb": round(peak_b / 1e9, 2),
           "peak_at_seconds": round(peak_t - t_run, 1), "running_near_peak": near[:30], "timeline": slices}
    with open(a.out, "w") as f:
        json.dump(rep, f, indent=2)
    print(json.dumps(rep, indent=2))


if __name__ == "__main__":
    main()
