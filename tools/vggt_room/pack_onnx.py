#!/usr/bin/env python3
"""Pack an ONNX model whose weights are spread over many files into two files for the phone:
  <name>.onnx (graph) and <name>.onnx.data (all weights), written to a new folder.

Only the weight files the model actually references are read. Check the packed model afterwards with
  quantize_onnx.py --check-only --fp32 <float32 export> --out <packed model> --images <same photos>

Usage
  python pack_onnx.py --model ~/vggt-work/onnx3/vggt_w8_rot_h.onnx --out ~/vggt-work/phone/vggt_w8.onnx
"""
import argparse
import hashlib
import json
import os

import numpy as np


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    import onnx
    from onnx.external_data_helper import load_external_data_for_model

    out_dir = os.path.dirname(os.path.abspath(a.out))
    os.makedirs(out_dir, exist_ok=True)
    m = onnx.load(a.model, load_external_data=False)
    load_external_data_for_model(m, os.path.dirname(os.path.abspath(a.model)))
    name = os.path.basename(a.out)
    onnx.save_model(m, a.out, save_as_external_data=True, all_tensors_to_one_file=True,
                    location=name + ".data", size_threshold=1024)
    rep = {"graph": a.out, "graph_bytes": os.path.getsize(a.out),
           "data": a.out + ".data", "data_bytes": os.path.getsize(a.out + ".data"), "from": a.model}
    for k in ("graph", "data"):
        h = hashlib.sha256()
        with open(rep[k], "rb") as f:
            for chunk in iter(lambda: f.read(1 << 24), b""):
                h.update(chunk)
        rep[k + "_sha256"] = h.hexdigest()
    with open(os.path.join(out_dir, "MANIFEST.json"), "w") as f:
        json.dump(rep, f, indent=2)
    print(json.dumps(rep, indent=2))


if __name__ == "__main__":
    main()
