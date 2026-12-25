# VGGT scan on the phone (U-11, U-12)

Goal: the phone takes a few photos of the room, runs 8-bit VGGT on the device, finds floor, ceiling and
walls, and sets real size from the ceiling height the user types (8' 0" pre-filled). Lab method "9 · VGGT scan"
first; the main app later through the shared room model.

| # | Step | Where | Check (pass/fail) | Status |
|---|---|---|---|---|
| 1 | Typed ceiling height sets scale in the desktop tool (`vggt_room.py --ceiling`) | here | unit check of the scale formula | done |
| 2 | Export full-precision VGGT to ONNX: fixed 8 frames, 518 × 392 portrait | here | ONNX Runtime vs PyTorch on the same photos: depth ≤ 0.1 %, camera ≤ 0.05° | done: depth 6e-8, pose 5e-7 (4.7 GB) |
| 3 | 8-bit ONNX file: per-token INT8 activations, INT8 weights, QuantVGGT rotation or smoothing | here | vs full precision on held-out photos | done: rotation 0.06 % depth / 0.06°; smoothing-only 0.31 % / 0.17°; ~3.0 GB, half-precision rest to do |
| 4 | Room finder in Kotlin (floor/ceiling planes, right-angle walls, typed-ceiling scale) | `domain` | same answers as the Python tool on saved outputs; unit tests | done: synthetic rectangle, L-shape and alcove rooms; matches the Python tool within 0.5 % on a real model output (sample room); right-angle outline needs walls in all 360 directions |
| 5 | Lab "9 · VGGT scan": guided capture of 8 photos, on-device run, plan + measurements, ceiling entry | `lab` | builds (0.4.4), result panel rendered in tests; runs on the owner's OnePlus: owed |
| 6 | Speed, memory and heat on the OnePlus Open | owner's phone | owner reports numbers | waiting on 5 |
| 7 | Accuracy: owner's room photos + tape (longest wall, ceiling height) | owner | walls within ±6 in | waiting on owner |

Known limits and open items

- Model file about 3.0 GB now (0.6 GB INT8 middle + 2.3 GB float32 image encoder and heads); half precision for the rest should give ~1.8 GB (to test). Too large to ship inside the
  APK; the lab loads it from phone storage. How users get it later is an owner decision (download, server).
- Ceiling not found in the photos → the app asks for one wall length; it never guesses silently.
- Rotation (more exact) vs smoothing only (faster on phones): chosen after step 6.
- Calibration so far uses VGGT's example photos, not the owner's rooms.

## How real users could get the model later (owner decision; information only, 2026-11-30)

| Option | How | Limits / notes |
|---|---|---|
| Google Play Asset Delivery (fast-follow or on-demand packs) | Split `vggt_w8.onnx.data` into 4 packs of ~460 MB; Play downloads them after install | 512 MB per fast-follow/on-demand pack, 2 GB total across packs per app bundle (Google's published limits, to re-check before use); the model barely fits; Play only |
| Own download server or CDN (U-10 allows a server) | App downloads the two files on first use, checks the SHA-256 | Hosting and bandwidth cost; resumable download needed; works outside Play |
| Hugging Face public or gated repository | App downloads from Hugging Face | Free hosting; licence copy must travel with the files (Meta VGGT licence); gated repos need a token in the app (not acceptable for a client) |
| Smaller model first | 4-bit (option B, QVGGT ideas) or 8-bit image encoder too | Fewer bytes; needs its own accuracy check |

Sources: [Play Asset Delivery guide](https://developer.android.com/guide/playcore/asset-delivery) ·
[Play Console size limits](https://support.google.com/googleplay/android-developer/answer/9859372)

## Method 10C: VGGT builds the mesh, 2 photos at a time (U-15, E-015)

The wire mesh grows during the turn: after each new photo, the 2-photo model (252 × 336, the same 8-bit weights)
runs on (previous photo, new photo); `PairChain` joins the pairs into one room; the closing pair (photo 8, photo 1)
spreads the leftover turn, size and position error over the 8 steps.

| # | Step | Check (pass/fail) | Status |
|---|---|---|---|
| 1 | 2-photo graph sharing the 8-photo weights (`pack_shared.py`) | outputs identical to the unpacked graph | done: identical; +27.5 MB, bundled in the APK |
| 2 | Accuracy of the 2-photo graph vs full precision | information (no threshold was set) | done: depth 0.09 %, rotation 0.07° on 2 photos |
| 3 | Joining and closing (`PairChain.kt`) | exact on a synthetic room; equal to the Python copy on real output | done: 8 JVM tests; ≤ 4.4e-16 on 9 Hypersim runs |
| 4 | App model code runs the bundled graph | same output as Python | done on a computer: 0 difference |
| 5 | Accuracy vs the 8-photo model (Hypersim) | information | done: 3D error 10–32 % vs 3–8 % (closing pair not testable there) |
| 6 | Lab method 10C (live wire, steps, closing, result, optional 8-photo run) | builds | done (lab 0.5.2); no rendered test of the screen |
| 7 | Speed, memory, heat on the OnePlus Open | owner reports | waiting on the owner |
| 8 | Accuracy against a tape measure | walls within ±6 in | waiting on the owner |

Open ideas if 10C is kept (owner's choice, after the phone test): run the 8-photo model automatically at the end and
keep the 2-photo steps for the live mesh only; a larger 2-photo graph (392 × 518, slower); 3-photo windows.
