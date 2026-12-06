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
    pts, sems = [], []
    for i in frames:
        with h5py.File(fetch(f"scenes/{scene}/images/scene_cam_00_geometry_hdf5/frame.{i:04d}.position.hdf5", cache)) as f:
            p = f["dataset"][:].astype(np.float64) * m
        with h5py.File(fetch(f"scenes/{scene}/images/scene_cam_00_geometry_hdf5/frame.{i:04d}.semantic.hdf5", cache)) as f:
            s = f["dataset"][:]
        h0, w0 = s.shape
        x0, y0, cw, ch = crop_box(w0, h0)
        pts.append(p[y0:y0 + ch:2, x0:x0 + cw:2]); sems.append(s[y0:y0 + ch:2, x0:x0 + cw:2])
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
    }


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
            rec["truth"] = gt
            images = np.stack([pack_like_phone(p) for p in imgs])[None]
            pose, depth, conf = sess.run(None, {"images": images})
            raw = os.path.join(a.out, f"{scene}.bin")
            write_raw(raw, pose[0], depth[0, ..., 0], conf[0])
            extr, intr = pose_encoding_to_extri_intri(torch.from_numpy(pose), (518, 392))
            extr, intr = extr[0].numpy(), intr[0].numpy()
            pts = unproject_depth_map_to_point_map(depth[0], extr, intr)
            res, _ = room_from_points(pts, conf[0], np.zeros_like(pts), extr)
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
        rec["seconds"] = round(time.time() - t0)
        summary.append(rec)
        with open(os.path.join(a.out, f"{scene}.json"), "w") as f:
            json.dump(rec, f, indent=2, default=float)
        print(json.dumps({k: rec.get(k) for k in ("scene", "walls_true_m", "walls_model_m", "error_pct", "error_in", "not_compared", "error", "seconds")},
                         default=float), flush=True)
    with open(os.path.join(a.out, "summary.json"), "w") as f:
        json.dump(summary, f, indent=2, default=float)


if __name__ == "__main__":
    main()
