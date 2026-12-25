#!/usr/bin/env python3
"""Method 10C on Hypersim (Apple, CC BY-SA 3.0): 2-photo VGGT windows joined by PairChain vs the 8-photo model on the
same 8 frames, both against exact ground truth.

For each case: the 8 frames hypersim_eval.py used, packed like the phone at 252 x 336, the packed 2-photo phone model
(vggt_w8_pair.onnx, app ONNX Runtime settings) on windows (0,1) .. (6,7), joined by pair_chain.PairChain (the app's
arithmetic). Hypersim camera paths are not a turn on the spot, so there is no closing window: this is the open chain,
the harder case. Lens: one focal length from the true lens (what a phone reports), centred.
The 8-photo model's saved output (hypersim_eval2/<case>.bin) is analysed the same way for comparison.
Also writes <case>.pairs.bin and <case>.chain.json for the Kotlin parity check (PairRunParityTest).

Usage
  python pair_eval.py --model ~/vggt-work/phone/vggt_w8_pair.onnx --cache ~/vggt-work/hypersim \
      --full ~/vggt-work/hypersim_eval2 --out ~/vggt-work/pair_eval
"""
import argparse
import json
import os
import resource
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
H_P, W_P = 336, 252


def pack(path, W, H):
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
    return ((a * (1 - fy) + b * fy) / 255.0).astype(np.float32).transpose(2, 0, 1), ch


def compare(label, pts, conf, extr, gt, full, rng, W, H):
    from hypersim_eval import geometry_check, crop_box
    from vggt_room import room_from_points
    res, _ = room_from_points(pts, conf, np.zeros_like(pts), extr)
    r = {"model": {k: res.get(k) for k in ("floor_found", "ceiling_found", "ceiling_minus_floor", "camera_above_floor",
                                           "length_x", "length_y", "error")}}
    gfull = [(P, crop_box(P.shape[1], P.shape[0], W, H)) for P, _ in full]
    H_true = gt["ceiling_height"]
    r["geometry_check"] = geometry_check(pts, conf, gfull, rng, H_true, res.get("ceiling_minus_floor"), W=W, H=H)
    Hm = res.get("ceiling_minus_floor")
    gl = [gt["room_finder"].get("length_x"), gt["room_finder"].get("length_y")]
    ml = [res.get("length_x"), res.get("length_y")]
    if H_true and Hm and None not in ml and None not in gl:
        k = H_true / Hm
        mm = sorted(v * k for v in ml); gg = sorted(gl)
        r["walls_true"] = gg; r["walls_model"] = mm
        r["error_pct"] = [100 * (x - y) / y for x, y in zip(mm, gg)]
    else:
        r["not_compared"] = ("true ceiling not in view" if not H_true else "model found no ceiling" if not Hm
                             else "walls not found on both sides")
    return r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--cache", required=True)
    ap.add_argument("--full", required=True, help="folder with the 8-photo model's <scene>_<cam>.bin from hypersim_eval.py")
    ap.add_argument("--out", required=True)
    ap.add_argument("--cases", nargs="*")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    import onnxruntime as ort
    from huggingface_hub import HfApi
    from hypersim_eval import CASES, REPO, available_frames, fetch, ground_truth, crop_box
    from phone_sim import read_raw
    from pair_chain import PairChain, Window, write_pairs, camera

    names = {f.rfilename for f in HfApi().dataset_info(REPO).siblings}
    so = ort.SessionOptions()
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    so.intra_op_num_threads = 4
    so.enable_mem_pattern = False
    so.enable_cpu_mem_arena = False
    so.add_session_config_entry("session.disable_prepacking", "1")
    rss0 = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    t0 = time.time()
    sess = ort.InferenceSession(a.model, so, providers=["CPUExecutionProvider"])
    load_s = time.time() - t0
    rng = np.random.default_rng(0)
    summary = {"model": a.model, "load_s": round(load_s, 1), "cases": []}
    step_times, peak = [], 0.0
    for case in (a.cases or CASES):
        scene, cam = case.split(":")
        rec = {"case": case}
        t1 = time.time()
        try:
            avail = available_frames(names, scene, cam)
            frames = [avail[int(round(x))] for x in np.linspace(0, len(avail) - 1, 8)]
            gt = ground_truth(scene, cam, frames, a.cache, rng)
            full = gt.pop("_full"); gt.pop("_floor_z")
            rec["truth"] = {k: gt[k] for k in ("ceiling_height", "camera_height", "room_finder")}
            L = gt["lens_original_px"]
            imgs = [fetch(f"scenes/{scene}/images/scene_{cam}_final_preview/frame.{i:04d}.tonemap.jpg", a.cache) for i in frames]
            packed = [pack(p, W_P, H_P) for p in imgs]
            focal = 0.5 * (L["fx"] + L["fy"]) * H_P / packed[0][1]
            chain = PairChain(H_P, W_P)
            wins = []
            for k in range(1, 8):
                x = np.stack([packed[k - 1][0], packed[k][0]])[None]
                ts = time.time()
                pose, depth, conf = sess.run(None, {"images": x})
                step_times.append(time.time() - ts)
                peak = max(peak, resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024)
                w = Window(k - 1, k, pose[0], depth[0, ..., 0], conf[0], [focal, focal])
                chain.add(w); wins.append(w)
            write_pairs(os.path.join(a.out, f"{scene}_{cam}.pairs.bin"), H_P, W_P, wins, False)
            pts, cf, extr = chain.points()
            with open(os.path.join(a.out, f"{scene}_{cam}.chain.json"), "w") as f:
                json.dump({"poses": [{"rot": p[0].reshape(-1).tolist(), "centre": p[1].tolist(), "scale": p[2]} for p in chain.poses],
                           "warnings": chain.warnings}, f)
            rec["pairs"] = compare("pairs", pts, cf, extr, gt, full, rng, W_P, H_P)
            rec["pairs"]["warnings"] = chain.warnings
            # the 8-photo model on the same frames, same lens handling
            s, h, w8, pose8, depth8, conf8 = read_raw(os.path.join(a.full, f"{scene}_{cam}.bin"))
            x0, y0, cw, ch = crop_box(full[0][0].shape[1], full[0][0].shape[0], w8, h)
            f8 = 0.5 * (L["fx"] + L["fy"]) * h / ch
            vv, uu = np.mgrid[0:h, 0:w8]
            P8 = np.zeros((s, h, w8, 3), np.float32); E8 = np.zeros((s, 3, 4))
            for i in range(s):
                R, t, fx, fy, cx, cy = camera(pose8[i], h, w8, f8)
                d = depth8[i].astype(np.float64)
                X = np.stack([(uu - cx) / fx * d, (vv - cy) / fy * d, d], -1)
                P8[i] = ((X - t) @ R).astype(np.float32)
                E8[i, :, :3] = R; E8[i, :, 3] = t
            rec["full8"] = compare("full8", P8, conf8, E8, gt, full, rng, w8, h)
        except Exception as e:
            import traceback
            rec["error"] = f"{type(e).__name__}: {e}"
            traceback.print_exc()
        rec["seconds"] = round(time.time() - t1)
        summary["cases"].append(rec)
        brief = {"case": case, "error": rec.get("error")}
        for k in ("pairs", "full8"):
            r = rec.get(k) or {}
            g = r.get("geometry_check") or {}
            brief[k] = {"err_pct": [round(v, 1) for v in r.get("error_pct", [])], "not": r.get("not_compared"),
                        "resid": round(g.get("residual_median_rel") or 0, 4),
                        "v/h": [round(g.get(q) or 0, 3) for q in ("vertical_distance_ratio", "horizontal_distance_ratio")]}
        print(json.dumps(brief), flush=True)
        with open(os.path.join(a.out, "summary.json"), "w") as f:
            json.dump(summary, f, indent=2, default=float)
    summary["window_seconds_median"] = float(np.median(step_times)) if step_times else None
    summary["peak_rss_mb"] = peak
    summary["rss_before_model_mb"] = rss0
    with open(os.path.join(a.out, "summary.json"), "w") as f:
        json.dump(summary, f, indent=2, default=float)
    print(json.dumps({k: summary[k] for k in ("load_s", "window_seconds_median", "peak_rss_mb", "rss_before_model_mb")}))


if __name__ == "__main__":
    main()
