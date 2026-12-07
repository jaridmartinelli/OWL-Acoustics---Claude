"""Usage: python pair_report.py ~/vggt-work/pair_eval/summary.json ~/vggt-work/hypersim_eval2

Turns pair_eval.py's summary.json into the results table (tools/vggt_room/results/pair_eval_hypersim.md body).
Also measures how far apart neighbouring photos are, from the 8-photo model's own cameras (hypersim_eval2/<case>.bin)."""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from phone_sim import read_raw          # noqa: E402
from pair_chain import camera            # noqa: E402

summary, full_dir = sys.argv[1], sys.argv[2]
s = json.load(open(summary))


def turns(case):
    scene, cam = case.split(":")
    n, h, w, pose, _, _ = read_raw(os.path.join(full_dir, f"{scene}_{cam}.bin"))
    R = [camera(pose[i], h, w)[0] for i in range(n)]
    out = []
    for i in range(1, n):
        m = R[i - 1] @ R[i].T
        out.append(float(np.degrees(np.arccos(np.clip((np.trace(m) - 1) / 2, -1, 1)))))
    return out


def f(v, d=3):
    return "–" if v is None else f"{v:.{d}f}"


rows = []
for c in s["cases"]:
    if c.get("error"):
        rows.append(f"| {c['case']} | error: {c['error']} | | | | |")
        continue
    p, q = c["pairs"], c["full8"]
    gp, gq = p["geometry_check"], q["geometry_check"]
    t = turns(c["case"])
    walls = lambda r: ("walls " + ", ".join(f"{x:+.1f} %" for x in r["error_pct"])) if r.get("error_pct") else r.get("not_compared", "")
    rows.append(f"| {c['case']} | {np.median(t):.0f}° ({min(t):.0f}–{max(t):.0f}°) | "
                f"{100 * gp['residual_median_rel']:.1f} % | {100 * gq['residual_median_rel']:.1f} % | "
                f"{f(gp['vertical_distance_ratio'])} / {f(gp['horizontal_distance_ratio'])} | "
                f"{f(gq['vertical_distance_ratio'])} / {f(gq['horizontal_distance_ratio'])} | "
                f"{f(gp.get('ceiling_scale_vs_best_scale'))} / {f(gq.get('ceiling_scale_vs_best_scale'))} | "
                f"{walls(p)} / {walls(q)} |")
print("| Case | Turn between neighbouring photos, median (range) | 3D error, 2-photo steps | 3D error, 8-photo model | "
      "Up-down / sideways distances, 2-photo | Same, 8-photo | Ceiling scale vs best scale, 2-photo / 8-photo | Walls vs truth, 2-photo / 8-photo |")
print("|---|---|---|---|---|---|---|---|")
print("\n".join(rows))
print()
print(json.dumps({k: s.get(k) for k in ("load_s", "window_seconds_median", "peak_rss_mb", "rss_before_model_mb")}))
