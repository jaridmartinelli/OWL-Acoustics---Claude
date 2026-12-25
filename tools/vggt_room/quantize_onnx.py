#!/usr/bin/env python3
"""Step 3 (docs/VGGT_MOBILE_PLAN.md): real 8-bit ONNX file from the checked full-precision export.

First version: dynamic quantisation (same graph ONNX Runtime's quantize_dynamic builds, written layer by layer
to fit in memory) of the aggregator's frame and global blocks only (the same layers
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


def load_fixed_np(paths, H, W):
    """Same as export_onnx.load_fixed without importing torch (saves ~1 GB; memory is the limit here)."""
    from PIL import Image
    out = []
    for p in paths:
        im = Image.open(p).convert("RGB")
        w0, h0 = im.size
        r = W / H
        if w0 / h0 > r:
            nw = int(h0 * r); im = im.crop(((w0 - nw) // 2, 0, (w0 - nw) // 2 + nw, h0))
        else:
            nh = int(w0 / r); im = im.crop((0, (h0 - nh) // 2, w0, (h0 - nh) // 2 + nh))
        im = im.resize((W, H), Image.BICUBIC)
        out.append(np.asarray(im, dtype=np.float32).transpose(2, 0, 1) / 255.0)
    return np.stack(out)[None]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fp32", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--images", required=True, help="same folder used for the float32 check")
    ap.add_argument("--frames", type=int, default=8)
    ap.add_argument("--height", type=int, default=518)
    ap.add_argument("--width", type=int, default=392)
    ap.add_argument("--check-only", action="store_true")
    ap.add_argument("--act", choices=["per-tensor", "per-token"], default="per-tensor",
                    help="activation scale: one per tensor (ONNX DynamicQuantizeLinear) or one per token (QuantVGGT)")
    ap.add_argument("--fp16-rest", action="store_true", help="store remaining large float32 weights as float16")
    ap.add_argument("--calib", help="npz from quant_w8a8.py --save-calib: smoothing scales and Hadamard matrices")
    a = ap.parse_args()
    t0 = time.time()
    log = lambda *x: print(f"[{time.time() - t0:6.0f}s]", *x, flush=True)

    import onnx
    import onnxruntime as ort
    from onnx import helper, numpy_helper, TensorProto

    if not a.check_only:
        # Low-memory: the graph is loaded without weights; each quantised weight is read from its own file.
        # Output goes next to the float32 file (ONNX Runtime only reads weight files inside the model's folder).
        src_dir = os.path.dirname(os.path.abspath(a.fp32))
        if os.path.dirname(os.path.abspath(a.out)) != src_dir:
            sys.exit("--out must be in the same folder as --fp32 (weight files are shared)")
        m = onnx.load(a.fp32, load_external_data=False)
        g = m.graph
        inits = {t.name: t for t in g.initializer}
        targets = [n for n in g.node if n.op_type == "MatMul"
                   and ("/aggregator/frame_blocks." in n.name or "/aggregator/global_blocks." in n.name)
                   and any(k in n.name for k in ("/attn/qkv/", "/attn/proj/", "/mlp/fc1/", "/mlp/fc2/"))]
        log(f"{len(targets)} MatMul nodes to quantise (expect 192 = 48 blocks x 4)")
        if len(targets) != 192:
            sys.exit("unexpected node count; stopping instead of quantising the wrong layers")

        def read_weight(t):
            info = {e.key: e.value for e in t.external_data}
            if not info:
                return numpy_helper.to_array(t)
            off = int(info.get("offset", 0)); ln = int(info["length"]) if "length" in info else -1
            with open(os.path.join(src_dir, info["location"]), "rb") as f:
                f.seek(off); raw = f.read(ln)
            return np.frombuffer(raw, dtype=np.float32).reshape(tuple(t.dims))

        new_nodes, tag = [], os.path.splitext(os.path.basename(a.out))[0]
        cal = np.load(a.calib) if a.calib else None
        had_done = set()
        if a.act == "per-token":
            g.initializer.extend([numpy_helper.from_array(np.array([-1], np.int64), "owl_axis_last"),
                                  numpy_helper.from_array(np.array(127.0, np.float32), "owl_127"),
                                  numpy_helper.from_array(np.array(-127.0, np.float32), "owl_m127"),
                                  numpy_helper.from_array(np.array(1e-8, np.float32), "owl_eps")])
        for n in g.node:
            if n not in targets:
                new_nodes.append(n); continue
            wname = n.input[1]
            W = read_weight(inits[wname]).astype(np.float32)        # [in, out]
            torch_name = n.name.strip("/").replace("/MatMul", "").replace("/", ".")   # aggregator.frame_blocks.0.attn.qkv
            Hn = sv = None
            if cal is not None:
                sv = cal["s:" + torch_name].astype(np.float32)
                if bool(cal["rotation"]):
                    Hn = f"had_{W.shape[0]}"
                    Hm = cal[f"H:{W.shape[0]}"].astype(np.float32)
                    if Hn not in had_done:
                        g.initializer.append(numpy_helper.from_array(Hm, Hn)); had_done.add(Hn)
                    W = Hm.T @ W                                       # (x H)(H^T W) = x W
                W = sv[:, None] * W                                    # (x / s)(s W) = x W
            ws = np.maximum(np.abs(W).max(axis=0), 1e-12) / 127.0    # per output column
            Wq = np.clip(np.round(W / ws), -127, 127).astype(np.int8)
            base = n.name.strip("/").replace("/", "_")
            qn, sn, zn = base + "_Wq", base + "_Ws", base + "_Wz"
            fname = f"{tag}.{base}.int8"
            Wq.tofile(os.path.join(src_dir, fname))
            tq = onnx.TensorProto(); tq.name = qn; tq.data_type = TensorProto.INT8; tq.dims.extend(Wq.shape)
            tq.data_location = TensorProto.EXTERNAL
            for k, v in (("location", fname), ("offset", "0"), ("length", str(Wq.nbytes))):
                e = tq.external_data.add(); e.key, e.value = k, v
            g.initializer.extend([tq, numpy_helper.from_array(ws.astype(np.float32), sn)])
            if a.act == "per-tensor":  # weight zero points are only used by the per-tensor graph
                g.initializer.append(numpy_helper.from_array(np.zeros(Wq.shape[1], np.int8), zn))
            x, y = n.input[0], n.output[0]
            if a.act == "per-token":
                pre = x
                if Hn is not None:
                    new_nodes.append(helper.make_node("MatMul", [pre, Hn], [base + "_xr"], name=base + "_rot")); pre = base + "_xr"
                if sv is not None:
                    g.initializer.append(numpy_helper.from_array((1.0 / sv).astype(np.float32), base + "_inv_s"))
                    new_nodes.append(helper.make_node("Mul", [pre, base + "_inv_s"], [base + "_xsm"], name=base + "_smooth")); pre = base + "_xsm"
                new_nodes += [
                    helper.make_node("Abs", [pre], [base + "_abs"], name=base + "_abs"),
                    helper.make_node("ReduceMax", [base + "_abs", "owl_axis_last"], [base + "_amax"], keepdims=1, name=base + "_amax"),
                    helper.make_node("Div", [base + "_amax", "owl_127"], [base + "_sc0"], name=base + "_sc0"),
                    helper.make_node("Max", [base + "_sc0", "owl_eps"], [base + "_xs"], name=base + "_xs"),
                    helper.make_node("Div", [pre, base + "_xs"], [base + "_xn"], name=base + "_xn"),
                    helper.make_node("Round", [base + "_xn"], [base + "_xr8"], name=base + "_round"),
                    helper.make_node("Clip", [base + "_xr8", "owl_m127", "owl_127"], [base + "_xc"], name=base + "_clip"),
                    helper.make_node("Cast", [base + "_xc"], [base + "_xq"], to=TensorProto.INT8, name=base + "_toint8"),
                    helper.make_node("MatMulInteger", [base + "_xq", qn], [base + "_acc"], name=base + "_mmi"),
                    helper.make_node("Cast", [base + "_acc"], [base + "_accf"], to=TensorProto.FLOAT, name=base + "_cast"),
                    helper.make_node("Mul", [base + "_accf", base + "_xs"], [base + "_y0"], name=base + "_rowscale"),
                    helper.make_node("Mul", [base + "_y0", sn], [y], name=base + "_out"),
                ]
                g.initializer.remove(inits[wname])
                continue
            new_nodes += [
                helper.make_node("DynamicQuantizeLinear", [x], [base + "_xq", base + "_xs", base + "_xz"], name=base + "_dql"),
                helper.make_node("MatMulInteger", [base + "_xq", qn, base + "_xz", zn], [base + "_acc"], name=base + "_mmi"),
                helper.make_node("Cast", [base + "_acc"], [base + "_accf"], to=TensorProto.FLOAT, name=base + "_cast"),
                helper.make_node("Mul", [base + "_xs", sn], [base + "_sc"], name=base + "_scale"),
                helper.make_node("Mul", [base + "_accf", base + "_sc"], [y], name=base + "_out"),
            ]
            g.initializer.remove(inits[wname])
        if a.fp16_rest:
            # Everything still float32 and large (image encoder, heads, Hadamard matrices) is stored as float16 and
            # cast back to float32 when loaded: half the file size, compute stays float32.
            def ext_fp16(name, arr):
                fname = f"{tag}.{name.strip('/').replace('/', '_')}.f16"
                h = arr.astype(np.float16); h.tofile(os.path.join(src_dir, fname))
                t = onnx.TensorProto(); t.name = name + "__f16"; t.data_type = TensorProto.FLOAT16
                t.dims.extend(arr.shape); t.data_location = TensorProto.EXTERNAL
                for k, v in (("location", fname), ("offset", "0"), ("length", str(h.nbytes))):
                    e = t.external_data.add(); e.key, e.value = k, v
                return t
            casts, converted = [], 0
            for t in list(g.initializer):
                if t.data_type == TensorProto.FLOAT and int(np.prod(t.dims or [1])) >= 65536:
                    arr = read_weight(t) if t.external_data else numpy_helper.to_array(t)
                    g.initializer.append(ext_fp16(t.name, arr)); g.initializer.remove(t)
                    casts.append(helper.make_node("Cast", [t.name + "__f16"], [t.name], to=TensorProto.FLOAT,
                                                  name=t.name + "__tofloat")); converted += arr.nbytes
            kept = []
            for n in new_nodes:
                if n.op_type == "Constant" and n.attribute and n.attribute[0].name == "value":
                    t = n.attribute[0].t
                    if t.data_type == TensorProto.FLOAT and int(np.prod(t.dims or [1])) >= 65536:
                        arr = read_weight(t) if t.external_data else numpy_helper.to_array(t)
                        g.initializer.append(ext_fp16(n.output[0], arr))
                        casts.append(helper.make_node("Cast", [n.output[0] + "__f16"], [n.output[0]], to=TensorProto.FLOAT,
                                                      name=n.output[0] + "__tofloat")); converted += arr.nbytes
                        continue
                kept.append(n)
            new_nodes = casts + kept
            log(f"float16 storage for {converted / 1e9:.2f} GB of float32 weights")
        del g.node[:]
        g.node.extend(new_nodes)
        # opset for MatMulInteger/DynamicQuantizeLinear is in the default domain (>= 10)
        onnx.save(m, a.out)
        log("wrote", a.out)

    from export_onnx import quat_angle_deg
    import glob
    files = sorted(f for f in glob.glob(os.path.join(a.images, "*")) if f.lower().endswith((".jpg", ".jpeg", ".png")))
    step = len(files) / a.frames
    images = load_fixed_np([files[int(i * step)] for i in range(a.frames)], a.height, a.width)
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
        "file": a.out, "bytes_total": size, "method": ("check only: see the build record of this file" if a.check_only else
                   f"INT8 per-channel weights, {a.act} dynamic activations"
                   + (f", calibration {os.path.basename(a.calib)}" if a.calib else ", no smoothing")
                   + (", float16 storage for the rest" if a.fp16_rest else "")),
        "quantised": "aggregator frame + global blocks: qkv, proj, fc1, fc2 (192 MatMul)",
        "ort_cpu_seconds": round(run_s, 1),
        "depth_rel_diff_median": float(np.median(drel)), "depth_rel_diff_p90": float(np.quantile(drel, 0.9)),
        "camera_rotation_diff_deg_median": float(np.median(rot[1:])), "camera_rotation_diff_deg_max": float(rot.max()),
        "camera_translation_diff_rel_median": float(np.median(tdiff[1:])),
        "compared_with": f"PyTorch float32 on the same {a.frames} photos (not a tape measure)",
    }
    with open(a.out + ".check.json", "w") as f:
        json.dump(rep, f, indent=2)
    print(json.dumps(rep, indent=2))


if __name__ == "__main__":
    main()
