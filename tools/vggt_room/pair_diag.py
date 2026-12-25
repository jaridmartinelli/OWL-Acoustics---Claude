"""Usage: python pair_diag.py ~/vggt-work/pair_eval ~/vggt-work/hypersim   (writes diagnosis.json there)

Where does the 2-photo chain's 3D error come from? For each Hypersim case from pair_eval.py:
  - each window alone (its 2 photos, its own coordinates), vs the truth after the best similarity fit;
  - the joined chain of the first k photos (k = 2..8), same measure, to see how the error grows along the chain;
Reads <case>.pairs.bin (pair_eval.py output) and the cached Hypersim ground truth; runs no model."""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hypersim_eval import CASES, REPO, available_frames, crop_box, geometry_check, ground_truth  # noqa: E402
from pair_chain import PairChain, camera, read_pairs  # noqa: E402

pairs_dir, cache = sys.argv[1], sys.argv[2]
from huggingface_hub import HfApi  # noqa: E402

names = {f.rfilename for f in HfApi().dataset_info(REPO).siblings}
out = {}
for case in CASES:
    scene, cam = case.split(":")
    path = os.path.join(pairs_dir, f"{scene}_{cam}.pairs.bin")
    if not os.path.isfile(path):
        continue
    rng = np.random.default_rng(0)
    avail = available_frames(names, scene, cam)
    frames = [avail[int(round(x))] for x in np.linspace(0, len(avail) - 1, 8)]
    gt = ground_truth(scene, cam, frames, cache, rng)
    full = gt.pop("_full")
    H, W, wins, _ = read_pairs(path)
    gfull = [(P, crop_box(P.shape[1], P.shape[0], W, H)) for P, _ in full]
    vv, uu = np.mgrid[0:H, 0:W]
    per_window = []
    for w in wins:
        pts = np.zeros((2, H, W, 3), np.float32)
        for s in range(2):
            R, t, fx, fy, cx, cy = camera(w.pose[s], H, W, None if w.focal is None else w.focal[s])
            d = w.depth.reshape(2, H, W)[s].astype(np.float64)
            X = np.stack([(uu - cx) / fx * d, (vv - cy) / fy * d, d], -1)
            pts[s] = ((X - t) @ R).astype(np.float32)
        g = geometry_check(pts, w.conf.reshape(2, H, W), [gfull[w.a], gfull[w.b]], np.random.default_rng(0), W=W, H=H)
        per_window.append(round(100 * g["residual_median_rel"], 1))
    growth = []
    for k in range(1, len(wins) + 1):
        c = PairChain(H, W)
        for w in wins[:k]:
            c.add(w)
        p, cf, _ = c.points()
        g = geometry_check(p, cf, gfull[:k + 1], np.random.default_rng(0), W=W, H=H)
        growth.append(round(100 * g["residual_median_rel"], 1))
    out[case] = {"window_alone_pct": per_window, "chain_first_k_photos_pct": dict(zip(range(2, 2 + len(growth)), growth))}
    print(case, json.dumps(out[case]), flush=True)
json.dump(out, open(os.path.join(pairs_dir, "diagnosis.json"), "w"), indent=2)
