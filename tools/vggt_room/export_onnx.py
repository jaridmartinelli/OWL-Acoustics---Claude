#!/usr/bin/env python3
"""Export VGGT-1B-Commercial (aggregator + camera head + depth head; no tracking) to ONNX and check it.

The phone model takes a fixed number of frames at a fixed size:
  images  float32 [1, S, 3, H, W], values 0..1 (H, W multiples of 14; default 8 frames, 392 x 518 portrait)
and returns
  pose_enc  [1, S, 9]   (translation 3, quaternion 4, field of view 2; VGGT's encoding)
  depth     [1, S, H, W, 1]
  depth_conf [1, S, H, W]

After export it runs the ONNX file with ONNX Runtime (CPU) on real photos and compares with PyTorch.
Pass: depth median relative difference <= 0.1 % and camera rotation difference <= 0.05 deg (float32 should
match almost exactly; anything larger means an export bug, not rounding).

Usage
  python export_onnx.py --weights ~/vggt-work/weights --images room/images --out ~/vggt-work/onnx/vggt_fp32.onnx
"""
import argparse
import glob
import json
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def load_fixed(paths, H, W):
    import torch
    from PIL import Image
    imgs = []
    for p in paths:
        im = Image.open(p).convert("RGB")
        # centre-crop to the target aspect, then resize (phone frames will already be this shape)
        w0, h0 = im.size
        r = W / H
        if w0 / h0 > r:
            nw = int(h0 * r); im = im.crop(((w0 - nw) // 2, 0, (w0 - nw) // 2 + nw, h0))
        else:
            nh = int(w0 / r); im = im.crop((0, (h0 - nh) // 2, w0, (h0 - nh) // 2 + nh))
        im = im.resize((W, H), Image.BICUBIC)
        imgs.append(torch.from_numpy(np.array(im)).permute(2, 0, 1).float() / 255.0)
    return torch.stack(imgs)[None]


def freeze_pos_embed(vit):
    """Input size is fixed on the phone, so DINOv2's resized position table is a constant. Computing it once in
    PyTorch avoids antialiased bicubic resize, which ONNX does not support. Same numbers as the original."""
    orig = vit.interpolate_pos_encoding
    cache = {}

    def fixed(x, w, h):
        key = (int(x.shape[1]), int(w), int(h))
        if key not in cache:
            cache[key] = orig(x, w, h).detach().clone()
        return cache[key]

    vit.interpolate_pos_encoding = fixed


def chunk_attention(chunk):
    """Exported attention must not build the full (tokens x tokens) table: with 8 frames that is 16 x 8328 x 8328
    floats = 4.4 GB per layer, too much for the phone. Split the queries into chunks; same result exactly (each
    query row's softmax only needs its own row)."""
    import torch
    import torch.nn.functional as F

    def sdpa(q, k, v, dropout_p=0.0, **kw):
        scale = q.shape[-1] ** -0.5
        n = q.shape[-2]
        outs = []
        for s in range(0, n, chunk):
            a = (q[..., s:s + chunk, :] * scale) @ k.transpose(-2, -1)
            outs.append(a.softmax(dim=-1) @ v)
        return outs[0] if len(outs) == 1 else torch.cat(outs, dim=-2)

    F.scaled_dot_product_attention = sdpa


def make_wrapper(model):
    import torch

    class VGGTPhone(torch.nn.Module):
        def __init__(self, m):
            super().__init__()
            self.aggregator, self.camera_head, self.depth_head = m.aggregator, m.camera_head, m.depth_head

        def forward(self, images):
            tokens, ps_idx = self.aggregator(images)
            pose_enc = self.camera_head(tokens)[-1]
            # one frame at a time through the depth head: same maths, ~8x lower peak memory (phone app limits)
            depth, conf = self.depth_head(tokens, images, ps_idx, frames_chunk_size=1)
            return pose_enc, depth, conf

    return VGGTPhone(model).eval()


def quat_angle_deg(qa, qb):
    qa = qa / np.linalg.norm(qa, axis=-1, keepdims=True)
    qb = qb / np.linalg.norm(qb, axis=-1, keepdims=True)
    d = np.abs(np.sum(qa * qb, axis=-1)).clip(0, 1)
    return np.degrees(2 * np.arccos(d))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--weights", default=os.environ.get("VGGT_WEIGHTS", ""))
    ap.add_argument("--images", required=True, help="folder with at least --frames photos")
    ap.add_argument("--frames", type=int, default=8)
    ap.add_argument("--height", type=int, default=518)
    ap.add_argument("--width", type=int, default=392)
    ap.add_argument("--opset", type=int, default=18)
    ap.add_argument("--out", required=True)
    ap.add_argument("--attn-chunk", type=int, default=1024, help="query rows per attention chunk in the export")
    ap.add_argument("--skip-export", action="store_true", help="only re-run the check on an existing file")
    a = ap.parse_args()
    assert a.height % 14 == 0 and a.width % 14 == 0, "height and width must be multiples of 14"

    import torch
    from vggt.models.vggt import VGGT
    torch.set_num_threads(os.cpu_count() or 4)
    t0 = time.time()
    log = lambda *x: print(f"[{time.time() - t0:6.0f}s]", *x, flush=True)

    files = sorted(f for f in glob.glob(os.path.join(a.images, "*")) if f.lower().endswith((".jpg", ".jpeg", ".png")))
    if len(files) < a.frames:
        sys.exit(f"need {a.frames} photos in {a.images}, found {len(files)}")
    step = len(files) / a.frames
    paths = [files[int(i * step)] for i in range(a.frames)]
    images = load_fixed(paths, a.height, a.width)

    ref_path = a.out + ".reference.npz"
    if a.skip_export and os.path.exists(ref_path):
        z = np.load(ref_path); ref = [z["pose_enc"], z["depth"], z["depth_conf"]]
        log("loaded PyTorch reference", ref_path)
    else:
        model = VGGT.from_pretrained(a.weights).eval()
        freeze_pos_embed(model.aggregator.patch_embed)
        # DPT head position table depends only on the fixed image size: compute once (float64 inside, as the original)
        import vggt.heads.dpt_head as dpt
        _orig_pe, _pe_cache = dpt.position_grid_to_embed, {}

        def _cached_pe(pos_grid, embed_dim, omega_0=100):
            key = (tuple(int(d) for d in pos_grid.shape), int(embed_dim), float(omega_0))
            if key not in _pe_cache:
                _pe_cache[key] = _orig_pe(pos_grid, embed_dim, omega_0).detach().clone()
            return _pe_cache[key]

        dpt.position_grid_to_embed = _cached_pe
        # ONNX has no cartesian_prod (used for RoPE grid positions); meshgrid gives the same pairs in the same order
        torch.cartesian_prod = lambda a, b: torch.stack(torch.meshgrid(a, b, indexing="ij"), -1).reshape(-1, 2)
        if not a.skip_export:
            chunk_attention(a.attn_chunk)
        net = make_wrapper(model)
        with torch.no_grad():
            ref = [t.numpy() for t in net(images)]
        log("PyTorch reference done")

        os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
        if not a.skip_export:
            with torch.no_grad():
                torch.onnx.export(net, (images,), a.out, input_names=["images"],
                                  output_names=["pose_enc", "depth", "depth_conf"], opset_version=a.opset,
                                  dynamo=False, external_data=True, do_constant_folding=True)
            log("exported", a.out)
        del model, net
        np.savez(ref_path, pose_enc=ref[0], depth=ref[1], depth_conf=ref[2])
        log("reference saved; run again with --skip-export to check (two big models do not fit in 15 GB)")
        return

    import onnxruntime as ort
    so = ort.SessionOptions()
    so.intra_op_num_threads = os.cpu_count() or 4
    # memory on a 15 GB machine: no graph rewrites (they copy weights), no arena, no weight pre-packing
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_DISABLE_ALL
    so.enable_cpu_mem_arena = False
    so.enable_mem_pattern = False
    so.add_session_config_entry("session.disable_prepacking", "1")
    sess = ort.InferenceSession(a.out, so, providers=["CPUExecutionProvider"])
    t1 = time.time()
    got = sess.run(None, {"images": images.numpy()})
    run_s = time.time() - t1
    log(f"ONNX Runtime run: {run_s:.0f}s")

    pe_r, d_r, c_r = ref
    pe_o, d_o, c_o = got
    mask = c_r > np.quantile(c_r, 0.45)
    drel = (np.abs(d_o - d_r)[..., 0] / np.maximum(d_r[..., 0], 1e-6))[mask]
    rot = quat_angle_deg(pe_r[0, :, 3:7], pe_o[0, :, 3:7])
    d = os.path.dirname(os.path.abspath(a.out))  # the export folder holds the graph and its weight files only
    size = sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d)
               if not f.endswith((".json", ".npz")))
    rep = {
        "file": a.out, "bytes_total": size, "input": [1, a.frames, 3, a.height, a.width], "opset": a.opset,
        "ort_cpu_seconds": round(run_s, 1), "threads": so.intra_op_num_threads,
        "depth_rel_diff_median": float(np.median(drel)), "depth_rel_diff_max": float(drel.max()),
        "camera_rotation_diff_deg_max": float(rot.max()),  # float32 arccos near 1 resolves only ~0.03 deg
        "pose_enc_abs_diff_max": float(np.abs(pe_o - pe_r).max()),
    }
    rep["pass"] = rep["depth_rel_diff_median"] <= 1e-3 and rep["camera_rotation_diff_deg_max"] <= 0.05
    with open(a.out + ".check.json", "w") as f:
        json.dump(rep, f, indent=2)
    print(json.dumps(rep, indent=2))


if __name__ == "__main__":
    main()
