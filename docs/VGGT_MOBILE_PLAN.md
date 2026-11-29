# VGGT scan on the phone (U-11, U-12)

Goal: the phone takes a few photos of the room, runs 8-bit VGGT on the device, finds floor, ceiling and
walls, and sets real size from the ceiling height the user types (8' 0" pre-filled). Lab method "9 · VGGT scan"
first; the main app later through the shared room model.

| # | Step | Where | Check (pass/fail) | Status |
|---|---|---|---|---|
| 1 | Typed ceiling height sets scale in the desktop tool (`vggt_room.py --ceiling`) | here | unit check of the scale formula | done |
| 2 | Export full-precision VGGT to ONNX: fixed 8 frames, 518 × 392 portrait | here | ONNX Runtime vs PyTorch on the same photos: depth ≤ 0.1 %, camera ≤ 0.05° | done: depth 6e-8, pose 5e-7 (4.7 GB) |
| 3 | 8-bit ONNX file: per-token INT8 activations, INT8 weights, QuantVGGT rotation or smoothing | here | vs full precision on held-out photos | done: rotation 0.06 % depth / 0.06°; smoothing-only 0.31 % / 0.17°; ~3.0 GB, half-precision rest to do |
| 4 | Room finder in Kotlin (floor/ceiling planes, right-angle walls, typed-ceiling scale) | `domain` | same answers as the Python tool on saved outputs; unit tests | unit tests pass (synthetic room); Python parity to do |
| 5 | Lab "9 · VGGT scan": guided capture of 8 photos, on-device run, plan + measurements, ceiling entry | `lab` | builds; runs on the owner's OnePlus | to do |
| 6 | Speed, memory and heat on the OnePlus Open | owner's phone | owner reports numbers | waiting on 5 |
| 7 | Accuracy: owner's room photos + tape (longest wall, ceiling height) | owner | walls within ±6 in | waiting on owner |

Known limits and open items

- Model file about 3.0 GB now (0.6 GB INT8 middle + 2.3 GB float32 image encoder and heads); half precision for the rest should give ~1.8 GB (to test). Too large to ship inside the
  APK; the lab loads it from phone storage. How users get it later is an owner decision (download, server).
- Ceiling not found in the photos → the app asks for one wall length; it never guesses silently.
- Rotation (more exact) vs smoothing only (faster on phones): chosen after step 6.
- Calibration so far uses VGGT's example photos, not the owner's rooms.
