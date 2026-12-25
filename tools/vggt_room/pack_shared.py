#!/usr/bin/env python3
"""Pack a second VGGT phone graph (e.g. the 2-photo model for method 10C) so it reuses the weights file the phone
already has (vggt_w8.onnx.data, 1.81 GB) instead of shipping another copy.

Every weight of the new model whose bytes are identical to a weight in the existing data file points into that file
(same offset and length). The few that differ (tables that depend on the picture size, e.g. DINOv2's resized
position table and the depth head's position table) are kept inside the new graph file. Nothing in the existing
files changes.

Then checks: the packed graph gives exactly the same outputs as the unpacked model on the same input.

Usage
  python pack_shared.py --model ~/vggt-work/onnx-pair/vggt_w8_pair.onnx --shared ~/vggt-work/phone/vggt_w8.onnx \
      --out ~/vggt-work/phone/vggt_w8_pair.onnx --frames 2 --height 336 --width 252
"""
import argparse
import hashlib
import json
import os
import time

import numpy as np


def ext_info(t):
    return {e.key: e.value for e in t.external_data}


def tensor_bytes(t, folder):
    from onnx import TensorProto
    info = ext_info(t)
    if t.data_location == TensorProto.EXTERNAL and info:
        with open(os.path.join(folder, info["location"]), "rb") as f:
            f.seek(int(info.get("offset", 0)))
            return f.read(int(info["length"])) if "length" in info else f.read()
    from onnx import numpy_helper
    return numpy_helper.to_array(t).tobytes()


def sha(b):
    return hashlib.sha256(b).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True, help="new model (weights in any number of files next to it)")
    ap.add_argument("--shared", required=True, help="existing phone graph whose .data file is reused")
    ap.add_argument("--out", required=True, help="new graph, written next to the shared graph")
    ap.add_argument("--frames", type=int, default=2)
    ap.add_argument("--height", type=int, default=336)
    ap.add_argument("--width", type=int, default=252)
    a = ap.parse_args()
    import onnx
    from onnx import TensorProto
    t0 = time.time()
    log = lambda *x: print(f"[{time.time() - t0:6.0f}s]", *x, flush=True)

    shared_dir = os.path.dirname(os.path.abspath(a.shared))
    out_dir = os.path.dirname(os.path.abspath(a.out))
    if shared_dir != out_dir:
        raise SystemExit("--out must be in the same folder as --shared (ONNX Runtime reads weight files next to the graph)")
    sm = onnx.load(a.shared, load_external_data=False)
    index = {}
    for t in sm.graph.initializer:
        info = ext_info(t)
        if t.data_location != TensorProto.EXTERNAL or not info:
            continue
        b = tensor_bytes(t, shared_dir)
        index[(t.data_type, tuple(t.dims), sha(b))] = info
    data_name = {ext_info(t)["location"] for t in sm.graph.initializer if ext_info(t)}
    assert len(data_name) == 1, data_name
    data_name = data_name.pop()
    log(f"indexed {len(index)} external weights of {os.path.basename(a.shared)} ({data_name})")

    src_dir = os.path.dirname(os.path.abspath(a.model))
    m = onnx.load(a.model, load_external_data=False)
    reused = inline = 0
    reused_bytes = inline_bytes = 0
    for t in m.graph.initializer:
        b = tensor_bytes(t, src_dir)
        key = (t.data_type, tuple(t.dims), sha(b))
        if key in index:
            info = index[key]
            del t.external_data[:]
            t.ClearField("raw_data")
            t.data_location = TensorProto.EXTERNAL
            for k in ("location", "offset", "length"):
                e = t.external_data.add(); e.key, e.value = k, info[k] if k != "location" else data_name
            reused += 1; reused_bytes += len(b)
        else:
            del t.external_data[:]
            t.data_location = TensorProto.DEFAULT
            t.ClearField("float_data"); t.ClearField("int32_data"); t.ClearField("int64_data"); t.ClearField("double_data")
            t.raw_data = b
            inline += 1; inline_bytes += len(b)
    # constants inside nodes: bring any external bytes into the graph (they are small)
    for n in m.graph.node:
        for at in n.attribute:
            for t in ([at.t] if at.HasField("t") else []) + list(at.tensors):
                if t.data_location == TensorProto.EXTERNAL and ext_info(t):
                    b = tensor_bytes(t, src_dir)
                    del t.external_data[:]
                    t.data_location = TensorProto.DEFAULT
                    t.raw_data = b
                    inline += 1; inline_bytes += len(b)
    onnx.save(m, a.out)
    log(f"reused {reused} weights ({reused_bytes / 1e9:.3f} GB) from {data_name}; {inline} kept in the graph ({inline_bytes / 1e6:.1f} MB)")

    # same outputs as the unpacked model
    import onnxruntime as ort
    so = ort.SessionOptions()
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    so.intra_op_num_threads = 4
    so.enable_mem_pattern = False
    so.enable_cpu_mem_arena = False
    so.add_session_config_entry("session.disable_prepacking", "1")
    rng = np.random.default_rng(0)
    x = rng.uniform(0, 1, size=(1, a.frames, 3, a.height, a.width)).astype(np.float32)
    outs = []
    for path in (a.model, a.out):
        s = ort.InferenceSession(path, so, providers=["CPUExecutionProvider"])
        t1 = time.time(); outs.append(s.run(None, {"images": x})); log(f"{os.path.basename(path)}: {time.time() - t1:.1f}s")
        del s
    same = all(np.array_equal(p, q) for p, q in zip(*outs))
    h = hashlib.sha256()
    with open(a.out, "rb") as f:
        h.update(f.read())
    rep = {"graph": a.out, "graph_bytes": os.path.getsize(a.out), "graph_sha256": h.hexdigest(), "shared_data": data_name,
           "input": [1, a.frames, 3, a.height, a.width], "weights_reused": reused, "weights_in_graph": inline,
           "bytes_reused": reused_bytes, "bytes_in_graph": inline_bytes, "outputs_identical_to_unpacked": bool(same)}
    with open(a.out + ".pack.json", "w") as f:
        json.dump(rep, f, indent=2)
    print(json.dumps(rep, indent=2))
    if not same:
        raise SystemExit("packed graph differs from the unpacked model")


if __name__ == "__main__":
    main()
