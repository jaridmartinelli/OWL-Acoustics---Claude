# Method 10C on Hypersim: 2-photo steps vs the 8-photo model (2026-12-06/07)

> **Caveat (2026-12-21):** VGGT's paper lists HyperSim among its training sets (arXiv 2503.11651, Training Data);
> Meta does not publish what VGGT-1B-Commercial was trained on. Absolute scores here may be optimistic; comparisons
> between versions of the same model are less affected. See E-017 in `docs/DECISIONS.md`.

Data: Apple Hypersim (CC BY-SA 3.0), the same 9 camera paths and 8 frames per path as `hypersim_lens_check.md`.
2-photo steps: the packed phone model `vggt_w8_pair.onnx` (8-bit, 252 × 336, the app's ONNX Runtime settings) on
pairs (1,2) … (7,8), joined by `pair_chain.py` (the app's arithmetic), true lens. 8-photo model: the method 9 phone
model's saved output on the same frames, true lens. Truth: Hypersim's per-pixel world positions.
Scripts: `pair_eval.py`, `pair_diag.py`, `pair_report.py`. Raw numbers: `pair_eval_hypersim_summary.json`,
`pair_eval_hypersim_diagnosis.json`.

"3D error" = median distance between model and true points after the best scale/rotation/shift fit, as a fraction of
the scene's median size (same measure as before).

| Case | Turn between neighbouring photos, median (range) | 3D error, 2-photo steps | 3D error, 8-photo model | Up-down / sideways distances, 2-photo | Same, 8-photo |
|---|---|---|---|---|---|
| ai_007_002 cam 0 | 42° (23–177°) | 28.5 % | 3.5 % | 0.969 / 0.929 | 1.001 / 0.999 |
| ai_023_001 cam 0 | 12° (4–17°) | 9.9 % | 2.9 % | 0.999 / 0.988 | 1.007 / 0.998 |
| ai_023_001 cam 1 | 25° (13–79°) | 17.9 % | 5.7 % | 0.983 / 1.001 | 1.013 / 1.009 |
| ai_043_008 cam 0 | 27° (12–71°) | 25.1 % | 3.0 % | 1.101 / 0.962 | 0.999 / 1.000 |
| ai_043_008 cam 1 | 96° (16–157°) | 12.3 % | 4.5 % | 0.996 / 0.980 | 1.012 / 1.000 |
| ai_034_005 cam 0 | 35° (15–170°) | 21.2 % | 7.5 % | 0.959 / 0.960 | 0.966 / 0.972 |
| ai_034_005 cam 1 | 29° (16–67°) | 22.4 % | 71.5 % (VGGT failed) | 1.002 / 0.919 | 0.186 / 0.625 |
| ai_011_005 cam 1 | 37° (23–177°) | 26.8 % | 43.1 % | 0.993 / 1.057 | 1.014 / 0.948 |
| ai_009_004 cam 0 | 26° (5–54°) | 32.4 % | 3.9 % | 0.902 / 0.927 | 0.998 / 1.002 |

Turn between neighbouring photos: from the 8-photo model's own cameras. The phone takes one photo per 45° of turn.

## Where the 2-photo error comes from (`pair_eval_hypersim_diagnosis.json`)

- **Each pair alone is already worse:** single pairs had 3.5–51 % error (most 6–15 %), against 3–8 % for the
  8-photo model over all 8 photos. Likely causes: 2 views instead of 8, and 252 × 336 instead of 392 × 518 pixels.
  The two causes were not separated.
- **Joining adds drift in most cases**, e.g. ai_009_004: pairs alone 8–12 % (one 28 %), the chain grows from 9 % to
  32 % by photo 8.
- **The circle could not be closed here.** Hypersim's camera paths are not a turn on the spot, so the closing pair
  (photo 8 with photo 1), which spreads the drift on the phone, was not tested.

## Speed and memory (this computer, not the phone)

x86, 4 cores, Python ONNX Runtime, the app's settings: 18.9 s per pair (median), model load 3.9 s, peak memory 3.9 GB.
The phone's speed is unknown. On this CPU, 8-bit is slower than full precision (8.2 s per pair in float32); ARM
phones have fast 8-bit instructions, so the phone may differ either way.

## What this shows and does not show

- On these rendered rooms the 2-photo steps are 3–8 times less exact than the 8-photo model when the 8-photo model
  works, and more robust in the 2 paths where it failed.
- Not shown: accuracy with the phone's capture (45° steps, closing pair), or against a tape measure.
- In the app, 10C can also run the full 8-photo model on the same photos, so both answers can be compared on a real room.
