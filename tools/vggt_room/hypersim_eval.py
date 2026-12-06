#!/usr/bin/env python3
"""Accuracy of the whole phone pipeline against exact ground truth (Hypersim, Apple, CC BY-SA 3.0).

For each scene: 8 frames of camera 0 (evenly spread over its path), prepared exactly as the phone prepares photos
(centre crop to portrait 392 x 518), run through the packed 8-bit phone model with the app's ONNX Runtime settings,
then the room finder. Real size comes from the TRUE ceiling height (as if the user typed the measured height).

Ground truth from the same frames and the same crop: Hypersim's per-pixel world positions (asset units x
meters_per_asset_unit) and NYU40 labels (wall 1, floor 2, ceiling 22). True ceiling height = median ceiling z minus
median floor z. True wall lengths = the same room finder run on the true points (so both sides use one method and the
difference is the model's error, not the method's).

Data: Hugging Face mirror meihualuomanxueshan/Hypersim_processed (14 scenes with full per-frame geometry).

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
SCENES = ["ai_007_002", "ai_009_004", "ai_011_001", "ai_011_005", "ai_016_001", "ai_016_010", "ai_023_001",
          "ai_024_002", "ai_024_008", "ai_031_010"]
FT = 0.3048


def fetch(rel, cache):
    from huggingface_hub import hf_hub_download
    return hf_hub_download(REPO, rel, repo_type="dataset", local_dir=cache)


def crop_box(w0, h0, W=392, H=518):
    r = W / H
    cw, ch = w0, h0
    if cw / ch > r:
        cw = int(ch * r)
    else:
        ch = int(cw / r)
    x0, y0 = int((w0 - cw) / 2.0), int((h0 - ch) / 2.0)
    return x0, y0, cw, ch


def ground_truth(scene, frames, cache, rng):
    import h5py
    from vggt_room import room_from_points
    m = None
    with open(fetch(f"scenes/{scene}/_detail/metadata_scene.csv", cache)) as f:
        for row in csv.reader(f):
            if row[0] == "meters_per_asset_unit":
                m = float(row[1])
    with h5py.File(fetch(f"scenes/{scene}/_detail/cam_00/camera_keyframe_orientations.hdf5", cache)) as f:
        Rgl = f["dataset"][:]
    with h5py.File(fetch(f"scenes/{scene}/_detail/cam_00/camera_keyframe_positions.hdf5", cache)) as f:
        T = f["dataset"][:] * m
    pts, sems, full = [], [], []
    for i in frames:
        with h5py.File(fetch(f"scenes/{scene}/images/scene_cam_00_geometry_hdf5/frame.{i:04d}.position.hdf5", cache)) as f:
            p = f["dataset"][:].astype(np.float64) * m
        with h5py.File(fetch(f"scenes/{scene}/images/scene_cam_00_geometry_hdf5/frame.{i:04d}.semantic.hdf5", cache)) as f:
            s = f["dataset"][:]
        h0, w0 = s.shape
        x0, y0, cw, ch = crop_box(w0, h0)
        pts.append(p[y0:y0 + ch:2, x0:x0 + cw:2]); sems.append(s[y0:y0 + ch:2, x0:x0 + cw:2])
        full.append((p, (x0, y0, cw, ch)))
    P = np.stack(pts); S = np.stack(sems)
    ok = np.isfinite(P).all(-1)
    z = P[..., 2]
    floor_z = np.median(z[ok & (S == 2)]) if (ok & (S == 2)).sum() > 500 else None
    ceil_z = np.median(z[ok & (S == 22)]) if (ok & (S == 22)).sum() > 500 else None
    # cameras in OpenCV form (x right, y down, z forward) for the room finder
    extr = []
    for i in frames:
        Rcv = Rgl[i] @ np.diag([1.0, -1.0, -1.0])
        extr.append(np.concatenate([Rcv.T, (-Rcv.T @ T[i])[:, None]], 1))
    extr = np.stack(extr)
    Pz = np.where(ok[..., None], P, np.nan)
    conf = rng.uniform(1, 2, size=P.shape[:3]).astype(np.float32)
    conf[~ok] = 0
    res, _ = room_from_points(np.nan_to_num(Pz, nan=0.0).astype(np.float32), conf, np.zeros_like(P, dtype=np.float32), extr)
    cam_z = np.median(T[frames][:, 2])
    return {
        "meters_per_asset_unit": m,
        "ceiling_height_m": (ceil_z - floor_z) if (ceil_z is not None and floor_z is not None) else None,
        "camera_height_m": (cam_z - floor_z) if floor_z is not None else None,
        "room_finder": {k: res.get(k) for k in ("length_x", "length_y", "ceiling_minus_floor", "error")},
        "pixels_labelled": {"wall": int((ok & (S == 1)).sum()), "floor": int((ok & (S == 2)).sum()), "ceiling": int((ok & (S == 22)).sum())},
        "_full": full, "_floor_z": floor_z,
    }


def geometry_check(pts, conf, gt_full, floor_z, H_true, Hm, rng, W=392, H=518):
    """Model points vs true points at the same pixels. Similarity fit (Umeyama: one scale, rotation, shift) gives the
    model's best possible scale; then horizontal and vertical distances are compared separately (stretch check).
    Also reports how far the ceiling-based scale is from that best scale."""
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
    i = rng.integers(0, len(B), 20000); j = rng.integers(0, len(B), 20000)
    dh_t = np.linalg.norm((B[i] - B[j])[:, :2], axis=1); dh_m = np.linalg.norm((Aal[i] - Aal[j])[:, :2], axis=1)
    dz_t = np.abs((B[i] - B[j])[:, 2]); dz_m = np.abs((Aal[i] - Aal[j])[:, 2])
    keep_h = dh_t > 0.5; keep_z = dz_t > 0.5
    out = {"pairs": int(len(A)), "residual_median_m": float(np.median(res)), "residual_p90_m": float(np.quantile(res, 0.9)),
           "horizontal_distance_ratio_median": float(np.median(dh_m[keep_h] / dh_t[keep_h])),
           "vertical_distance_ratio_median": float(np.median(dz_m[keep_z] / dz_t[keep_z])) if keep_z.sum() > 100 else None}
    if H_true and Hm:
        out["ceiling_scale_vs_best_scale"] = float((H_true / Hm) / s_best)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--cache", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--scenes", nargs="*", default=SCENES)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    import onnxruntime as ort
    import torch
    from phone_sim import pack_like_phone, write_raw
    from vggt.utils.pose_enc import pose_encoding_to_extri_intri
    from vggt.utils.geometry import unproject_depth_map_to_point_map
    from vggt_room import room_from_points

    so = ort.SessionOptions()
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL   # the app's settings
    so.intra_op_num_threads = 4
    so.enable_mem_pattern = False
    so.enable_cpu_mem_arena = False
    so.add_session_config_entry("session.disable_prepacking", "1")
    sess = ort.InferenceSession(a.model, so, providers=["CPUExecutionProvider"])
    rng = np.random.default_rng(0)
    frames = [int(round(x)) for x in np.linspace(0, 99, 8)]
    summary = []
    for scene in a.scenes:
        t0 = time.time()
        rec = {"scene": scene, "frames": frames}
        try:
            imgs = [fetch(f"scenes/{scene}/images/scene_cam_00_final_preview/frame.{i:04d}.tonemap.jpg", a.cache) for i in frames]
            gt = ground_truth(scene, frames, a.cache, rng)
            rec["truth"] = gt   # (the two private keys are removed after the geometry check)
            images = np.stack([pack_like_phone(p) for p in imgs])[None]
            pose, depth, conf = sess.run(None, {"images": images})
            raw = os.path.join(a.out, f"{scene}.bin")
            write_raw(raw, pose[0], depth[0, ..., 0], conf[0])
            extr, intr = pose_encoding_to_extri_intri(torch.from_numpy(pose), (518, 392))
            extr, intr = extr[0].numpy(), intr[0].numpy()
            pts = unproject_depth_map_to_point_map(depth[0], extr, intr)
            res, _ = room_from_points(pts, conf[0], np.zeros_like(pts), extr)
            try:
                rec["geometry_check"] = geometry_check(pts, conf[0], gt.pop("_full"), gt.pop("_floor_z"), gt["ceiling_height_m"],
                                                       res.get("ceiling_minus_floor"), rng)
            except Exception as e:
                rec["geometry_check"] = {"error": f"{type(e).__name__}: {e}"}
            rec["model"] = {k: res.get(k) for k in ("floor_found", "ceiling_found", "ceiling_minus_floor", "camera_above_floor",
                                                    "length_x", "length_y", "error")}
            H_true = gt["ceiling_height_m"]
            gl = [gt["room_finder"].get("length_x"), gt["room_finder"].get("length_y")]
            ml = [res.get("length_x"), res.get("length_y")]
            Hm = res.get("ceiling_minus_floor")
            if H_true and Hm and None not in ml and None not in gl and gt["room_finder"].get("ceiling_minus_floor"):
                k = H_true / Hm
                mm = sorted(v * k for v in ml)
                gk = H_true / gt["room_finder"]["ceiling_minus_floor"]   # true points are already metres; ~1.0
                gg = sorted(v * gk for v in gl)
                rec["walls_true_m"] = gg
                rec["walls_model_m"] = mm
                rec["error_pct"] = [100 * (x - y) / y for x, y in zip(mm, gg)]
                rec["error_in"] = [(x - y) / 0.0254 for x, y in zip(mm, gg)]
                rec["error_in_if_8ft_typed"] = [((x * 8 * FT / H_true) - y) / 0.0254 for x, y in zip(mm, gg)]
                rec["phone_height_error_in"] = (res["camera_above_floor"] * k - gt["camera_height_m"]) / 0.0254 if gt["camera_height_m"] else None
            else:
                rec["not_compared"] = ("true ceiling missing" if not H_true else "model ceiling not found" if not Hm
                                       else "walls not found on both sides")
        except Exception as e:
            rec["error"] = f"{type(e).__name__}: {e}"
        if "truth" in rec:
            rec["truth"].pop("_full", None); rec["truth"].pop("_floor_z", None)
        rec["seconds"] = round(time.time() - t0)
        summary.append(rec)
        with open(os.path.join(a.out, f"{scene}.json"), "w") as f:
            json.dump(rec, f, indent=2, default=float)
        print(json.dumps({k: rec.get(k) for k in ("scene", "walls_true_m", "walls_model_m", "error_pct", "error_in", "geometry_check", "not_compared", "error", "seconds")},
                         default=float), flush=True)
    with open(os.path.join(a.out, "summary.json"), "w") as f:
        json.dump(summary, f, indent=2, default=float)


if __name__ == "__main__":
    main()
