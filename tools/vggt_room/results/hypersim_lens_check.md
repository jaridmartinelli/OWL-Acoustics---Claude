# Hypersim check of the phone pipeline (2026-12-06)

> **Caveat (2026-12-21):** VGGT's paper lists HyperSim among its training sets (arXiv 2503.11651, Training Data);
> Meta does not publish what VGGT-1B-Commercial was trained on. Absolute scores here may be optimistic; comparisons
> between versions of the same model are less affected. See E-017 in `docs/DECISIONS.md`.

Data: Apple Hypersim (CC BY-SA 3.0), Hugging Face mirror `meihualuomanxueshan/Hypersim_processed`; only 6 scenes /
9 camera paths are complete there. Each case: 8 frames, cropped to portrait 392 x 518 like the phone, packed 8-bit
phone model with the app's ONNX Runtime settings (`hypersim_eval.py`). Ground truth: Hypersim's per-pixel world
positions and wall/floor/ceiling labels. Raw numbers: `hypersim_eval_summary.json`.

## Finding: VGGT misjudges the field of view of portrait images

The true lens (fitted from the per-pixel positions) is a centred pinhole, 598 px focal length at model size, in all
cases. VGGT predicts about 1.065 x that up-down and about 0.80 x sideways, i.e. the same field of view both ways
(392/518 = 0.757). VGGT's own preprocessing never gives it a tall image, so portrait input is outside what it learned.

Effect on the 3D points (after the best single-scale fit to the truth), up-down distances / sideways distances:

| Case | VGGT's lens | True lens |
|---|---|---|
| ai_007_002 cam 0 | 0.937 / 1.002 | 1.001 / 0.999 |
| ai_023_001 cam 0 | 0.929 / 0.999 | 1.006 / 0.998 |
| ai_023_001 cam 1 | 0.945 / 1.013 | 1.012 / 1.009 |
| ai_043_008 cam 0 | 0.931 / 1.006 | 0.991 / 1.002 |
| ai_043_008 cam 1 | 0.933 / 1.004 | 0.998 / 1.001 |
| ai_034_005 cam 0 | 0.903 / 0.983 | 0.964 / 0.972 |
| ai_011_005 cam 1 | 0.960 / 0.974 | 1.014 / 0.947 |
| ai_009_004 cam 0 | 0.957 / 1.000 | 0.998 / 1.002 |
| ai_034_005 cam 1 | 0.173 / 0.625 (VGGT failed) | 0.186 / 0.625 |

With VGGT's lens the room is squashed up-down by 4–8 %, so a scale from the (vertical) ceiling height makes every
wall 4–8 % too long. With the true lens the squash is gone in 6 of 8 working cases. App 0.4.5 therefore uses the
phone's own lens values (camera calibration, else focal length and sensor size).

## Wall lengths with the typed (true) ceiling height

Only ai_007_002 cam 0 has the ceiling in view after the portrait crop (Hypersim's camera paths mostly look at walls
and furniture, unlike a person turning on the spot), so only one case tests the whole method:

| ai_007_002 cam 0 (true 5.90 x 8.63 m, ceiling 2.99 m) | Short wall | Long wall |
|---|---|---|
| VGGT's lens | +14.1 % (+33 in) | +8.8 % (+30 in) |
| True lens | -8.8 % (-21 in) | +0.5 % (+0.5 in) |

The remaining short-wall error with the true lens is not a 3D-shape error (median point error 9 cm in an 8.6 m space,
ceiling-based scale within 0.8 % of the best possible): the wall finder picks a different wall line than on the true
points in this open-plan space. In the other cases the true points themselves did not give a closed set of walls
(the camera paths do not see the room all round), so no wall comparison was possible.

## Limits

One usable whole-method case; synthetic (rendered) rooms; landscape renders cropped to portrait (narrower view than
the phone). This shows a real, fixed problem (field of view) and does not show that the method meets +/- 6 in.
The owner's tape-measure test remains the accuracy check.
