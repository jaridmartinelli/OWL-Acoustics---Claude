#!/usr/bin/env python3
"""Accuracy of the whole phone pipeline against exact ground truth (Hypersim, Apple, CC BY-SA 3.0).

For each (scene, camera): 8 frames evenly spread over the frames that have all files, prepared exactly as the phone
prepares photos (centre crop to portrait 392 x 518), run once through the packed 8-bit phone model with the app's
ONNX Runtime settings. The model output is turned into 3D points two ways:
  - "predicted lens": VGGT's own focal length guess (what the app did up to 0.4.4)
  - "true lens": the camera's real focal length and centre (what a phone can read from its camera; app 0.4.5+)
then the room finder runs and real size comes from the TRUE ceiling height (as if the user typed the measured height).

Ground truth from the same frames and the same crop: Hypersim's per-pixel world positions and NYU40 labels
(wall 1, floor 2, ceiling 22). True ceiling height = median ceiling z minus median floor z. True wall lengths = the
same room finder run on the true points (one method on both sides, so the difference is the model's error).
Without the scene's metadata (meters per asset unit) only percentages are reported (units cancel).

Data: Hugging Face mirror meihualuomanxueshan/Hypersim_processed (only some scenes are complete there).

Usage
  python hypersim_eval.py --model ~/vggt-work/phone/vggt_w8.onnx --cache ~/vggt-work/hypersim --out ~/vggt-work/hypersim_eval
"""
import argparse
import csv
import json
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
REPO = "meihualuomanxueshan/Hypersim_processed"
CASES = ["ai_007_002:cam_00", "ai_023_001:cam_00", "ai_023_001:cam_01", "ai_043_008:cam_00", "ai_043_008:cam_01",
         "ai_034_005:cam_00", "ai_034_005:cam_01", "ai_011_005:cam_01", "ai_009_004:cam_00"]
FT = 0.3048
W_IN, H_IN = 392, 518


def fetch(rel, cache):
    from huggingface_hub import hf_hub_download
    return hf_hub_download(REPO, rel, repo_type="dataset", local_dir=cache)


def crop_box(w0, h0, W=W_IN, H=H_IN):
    r = W / H
    cw, ch = w0, h0
    if cw / ch > r:
        cw = int(ch * r)
    else:
        ch = int(cw / r)
    return int((w0 - cw) / 2.0), int((h0 - ch) / 2.0), cw, ch


def available_frames(names, scene, cam):
    def idx(suffix, folder):
        pre = f"scenes/{scene}/images/scene_{cam}_{folder}/frame."
        return {int(n[len(pre):len(pre) + 4]) for n in names if n.startswith(pre) and n.endswith(suffix)}
    return sorted(idx(".tonemap.jpg", "final_preview") & idx(".position.hdf5", "geometry_hdf5") & idx(".semantic.hdf5", "geometry_hdf5"))


def true_lens(P, Rgl, T):
    """Focal length and centre (pixels, original image) fitted from true positions; OpenGL camera (looks along -z)."""
    H, W = P.shape[:2]
    pc = (P - T) @ Rgl
    ok = np.isfinite(pc).all(-1) & (pc[..., 2] < -1e-6)
    vv, uu = np.mgrid[0:H, 0:W]
    u = uu[ok] + 0.5; v = vv[ok] + 0.5
    xn = pc[..., 0][ok] / -pc[..., 2][ok]; yn = pc[..., 1][ok] / -pc[..., 2][ok]
    fx, cx = np.linalg.lstsq(np.stack([xn, np.ones_like(xn)], 1), u, rcond=None)[0]
    fy, cy = np.linalg.lstsq(np.stack([-yn, np.ones_like(yn)], 1), v, rcond=None)[0]
    return float(fx), float(fy), float(cx), float(cy)


def ground_truth(scene, cam, frames, cache, rng):
    import h5py
    from vggt_room import room_from_points
    m = None
    try:
        with open(fetch(f"scenes/{scene}/_detail/metadata_scene.csv", cache)) as f:
            for row in csv.reader(f):
                if row[0] == "meters_per_asset_unit":
                    m = float(row[1])
    except Exception:
        m = None
    unit = m if m else 1.0
    with h5py.File(fetch(f"scenes/{scene}/_detail/{cam}/camera_keyframe_orientations.hdf5", cache)) as f:
        Rgl = f["dataset"][:]
    with h5py.File(fetch(f"scenes/{scene}/_detail/{cam}/camera_keyframe_positions.hdf5", cache)) as f:
        T = f["dataset"][:] * unit
    pts, sems, full, lens = [], [], [], None
    for i in frames:
        with h5py.File(fetch(f"scenes/{scene}/images/scene_{cam}_geometry_hdf5/frame.{i:04d}.position.hdf5", cache)) as f:
            p = f["dataset"][:].astype(np.float64) * unit
        with h5py.File(fetch(f"scenes/{scene}/images/scene_{cam}_geometry_hdf5/frame.{i:04d}.semantic.hdf5", cache)) as f:
            s = f["dataset"][:]
        if lens is None:
            lens = true_lens(p, Rgl[i], T[i])
        h0, w0 = s.shape
        x0, y0, cw, ch = crop_box(w0, h0)
        pts.append(p[y0:y0 + ch:2, x0:x0 + cw:2]); sems.append(s[y0:y0 + ch:2, x0:x0 + cw:2])
        full.append((p, (x0, y0, cw, ch)))
    P = np.stack(pts); S = np.stack(sems)
    ok = np.isfinite(P).all(-1)
    z = P[..., 2]
    floor_z = np.median(z[ok & (S == 2)]) if (ok & (S == 2)).sum() > 500 else None
    ceil_z = np.median(z[ok & (S == 22)]) if (ok & (S == 22)).sum() > 500 else None
    extr = []
    for i in frames:
        Rcv = Rgl[i] @ np.diag([1.0, -1.0, -1.0])
        extr.append(np.concatenate([Rcv.T, (-Rcv.T @ T[i])[:, None]], 1))
    extr = np.stack(extr)
    conf = rng.uniform(1, 2, size=P.shape[:3]).astype(np.float32)
    conf[~ok] = 0
    res, _ = room_from_points(np.nan_to_num(P, nan=0.0).astype(np.float32), conf, np.zeros_like(P, dtype=np.float32), extr)
    cam_z = np.median(T[frames][:, 2])
    x0, y0, cw, ch = full[0][1]
    fx, fy, cx, cy = lens
    return {
        "meters_per_asset_unit": m,
        "ceiling_height": (ceil_z - floor_z) if (ceil_z is not None and floor_z is not None) else None,
        "camera_height": (cam_z - floor_z) if floor_z is not None else None,
        "room_finder": {k: res.get(k) for k in ("length_x", "length_y", "ceiling_minus_floor", "error")},
        "lens_original_px": {"fx": fx, "fy": fy, "cx": cx, "cy": cy},
        "lens_model_px": {"fx": fx * W_IN / cw, "fy": fy * H_IN / ch, "cx": (cx - x0) * W_IN / cw, "cy": (cy - y0) * H_IN / ch},
        "pixels_labelled": {"wall": int((ok & (S == 1)).sum()), "floor": int((ok & (S == 2)).sum()), "ceiling": int((ok & (S == 22)).sum())},
        "_full": full, "_floor_z": floor_z,
    }


def geometry_check(pts, conf, gt_full, rng, H_true=None, Hm=None, W=W_IN, H=H_IN):
    """Model points vs true points at the same pixels. Similarity fit (Umeyama) gives the model's best scale; then
    horizontal and vertical distances are compared separately (stretch check); and the ceiling-based scale is
    compared with the best scale."""
    mp, tp = [], []
    for f, (P, (x0, y0, cw, ch)) in enumerate(gt_full):
        c = conf[f]; thr = np.quantile(c, 0.45)
        vv, uu = np.mgrid[0:H:4, 0:W:4]
        sx = np.clip(np.rint(x0 + (uu + 0.5) * cw / W - 0.5).astype(int), 0, P.shape[1] - 1)
        sy = np.clip(np.rint(y0 + (vv + 0.5) * ch / H - 0.5).astype(int), 0, P.shape[0] - 1)
        g = P[sy, sx]; m = pts[f][vv, uu]; ok = np.isfinite(g).all(-1) & (c[vv, uu] > thr)
        mp.append(m[ok]); tp.append(g[ok])
    A = np.concatenate(mp).astype(np.float64); B = np.concatenate(tp).astype(np.float64)
    ma, mb = A.mean(0), B.mean(0); A0, B0 = A - ma, B - mb
    U, S, Vt = np.linalg.svd(B0.T @ A0 / len(A))
    D = np.eye(3); D[2, 2] = np.sign(np.linalg.det(U @ Vt))
    R = U @ D @ Vt
    s_best = (S * np.diag(D)).sum() / (A0 ** 2).sum() * len(A)
    Aal = (s_best * (R @ A0.T)).T + mb
    res = np.linalg.norm(Aal - B, axis=1)
    scene_size = float(np.median(np.linalg.norm(B0, axis=1)))
    i = rng.integers(0, len(B), 20000); j = rng.integers(0, len(B), 20000)
    dh_t = np.linalg.norm((B[i] - B[j])[:, :2], axis=1); dh_m = np.linalg.norm((Aal[i] - Aal[j])[:, :2], axis=1)
    dz_t = np.abs((B[i] - B[j])[:, 2]); dz_m = np.abs((Aal[i] - Aal[j])[:, 2])
    keep_h = dh_t > 0.2 * scene_size; keep_z = dz_t > 0.2 * scene_size
    out = {"pairs": int(len(A)), "residual_median_rel": float(np.median(res) / scene_size),
           "horizontal_distance_ratio": float(np.median(dh_m[keep_h] / dh_t[keep_h])),
           "vertical_distance_ratio": float(np.median(dz_m[keep_z] / dz_t[keep_z])) if keep_z.sum() > 100 else None}
    if H_true and Hm:
        out["ceiling_scale_vs_best_scale"] = float((H_true / Hm) / s_best)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--cache", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--cases", nargs="*", default=CASES, help="scene:camera")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    import onnxruntime as ort
    import torch
    from huggingface_hub import HfApi
    from phone_sim import pack_like_phone, write_raw
    from vggt.utils.pose_enc import pose_encoding_to_extri_intri
    from vggt.utils.geometry import unproject_depth_map_to_point_map
    from vggt_room import room_from_points

    names = {f.rfilename for f in HfApi().dataset_info(REPO).siblings}
    so = ort.SessionOptions()
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL   # the app's settings
    so.intra_op_num_threads = 4
    so.enable_mem_pattern = False
    so.enable_cpu_mem_arena = False
    so.add_session_config_entry("session.disable_prepacking", "1")
    sess = ort.InferenceSession(a.model, so, providers=["CPUExecutionProvider"])
    rng = np.random.default_rng(0)
    summary = []
    for case in a.cases:
        scene, cam = case.split(":")
        t0 = time.time()
        rec = {"case": case}
        try:
            avail = available_frames(names, scene, cam)
            if len(avail) < 8:
                raise RuntimeError(f"only {len(avail)} complete frames")
            frames = [avail[int(round(x))] for x in np.linspace(0, len(avail) - 1, 8)]
            rec["frames"] = frames
            gt = ground_truth(scene, cam, frames, a.cache, rng)
            full = gt.pop("_full"); gt.pop("_floor_z")
            rec["truth"] = gt
            imgs = [fetch(f"scenes/{scene}/images/scene_{cam}_final_preview/frame.{i:04d}.tonemap.jpg", a.cache) for i in frames]
            images = np.stack([pack_like_phone(p) for p in imgs])[None]
            pose, depth, conf = sess.run(None, {"images": images})
            write_raw(os.path.join(a.out, f"{scene}_{cam}.bin"), pose[0], depth[0, ..., 0], conf[0])
            extr, intr = pose_encoding_to_extri_intri(torch.from_numpy(pose), (H_IN, W_IN))
            extr, intr = extr[0].numpy(), intr[0].numpy()
            rec["lens_predicted_px_median"] = {"fx": float(np.median(intr[:, 0, 0])), "fy": float(np.median(intr[:, 1, 1]))}
            Kt = intr.copy(); L = gt["lens_model_px"]
            Kt[:, 0, 0] = L["fx"]; Kt[:, 1, 1] = L["fy"]; Kt[:, 0, 2] = L["cx"]; Kt[:, 1, 2] = L["cy"]
            H_true = gt["ceiling_height"]
            gl = [gt["room_finder"].get("length_x"), gt["room_finder"].get("length_y")]
            for label, K in (("predicted_lens", intr), ("true_lens", Kt)):
                pts = unproject_depth_map_to_point_map(depth[0], extr, K)
                res, _ = room_from_points(pts, conf[0], np.zeros_like(pts), extr)
                r = {"model": {k: res.get(k) for k in ("floor_found", "ceiling_found", "ceiling_minus_floor", "camera_above_floor",
                                                       "length_x", "length_y", "error")}}
                r["geometry_check"] = geometry_check(pts, conf[0], full, rng, H_true, res.get("ceiling_minus_floor"))
                Hm = res.get("ceiling_minus_floor")
                ml = [res.get("length_x"), res.get("length_y")]
                if H_true and Hm and None not in ml and None not in gl:
                    k = H_true / Hm
                    mm = sorted(v * k for v in ml); gg = sorted(gl)
                    r["walls_true"] = gg; r["walls_model"] = mm
                    r["error_pct"] = [100 * (x - y) / y for x, y in zip(mm, gg)]
                    if gt["meters_per_asset_unit"]:
                        r["error_in"] = [(x - y) / 0.0254 for x, y in zip(mm, gg)]
                    if gt["camera_height"]:
                        r["phone_height_error_pct"] = 100 * (res["camera_above_floor"] * k - gt["camera_height"]) / gt["camera_height"]
                else:
                    r["not_compared"] = ("true ceiling not in view" if not H_true else "model found no ceiling" if not Hm
                                         else "walls not found on both sides")
                rec[label] = r
        except Exception as e:
            rec["error"] = f"{type(e).__name__}: {e}"
        rec["seconds"] = round(time.time() - t0)
        summary.append(rec)
        with open(os.path.join(a.out, f"{case.replace(':', '_')}.json"), "w") as f:
            json.dump(rec, f, indent=2, default=float)
        brief = {"case": case, "error": rec.get("error")}
        for label in ("predicted_lens", "true_lens"):
            r = rec.get(label) or {}
            brief[label] = {"err_pct": [round(x, 1) for x in r.get("error_pct", [])], "not": r.get("not_compared"),
                            "v/h": [round((r.get("geometry_check") or {}).get(k) or 0, 3) for k in ("vertical_distance_ratio", "horizontal_distance_ratio")]}
        print(json.dumps(brief), flush=True)
    with open(os.path.join(a.out, "summary.json"), "w") as f:
        json.dump(summary, f, indent=2, default=float)


if __name__ == "__main__":
    main()
