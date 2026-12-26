# VGGT room test (feasibility, not part of the app)

Checks whether VGGT can recover a room's walls from an ordinary phone video, before anything is built into the
app or a server. Owner decision 2026-11-16/17: try the VGGT + Open3D pipeline (see `docs/DECISIONS.md`).

```
video -> sharpest frame in each of N time slices -> VGGT (cameras + depth) -> 3D points
      -> Open3D: floor and ceiling planes -> wall points in a band just below the ceiling (clutter rarely reaches it)
      -> walls at right angles in the room's own axes -> sizes in feet (from your tape, or an assumed 8 ft ceiling)
```

## Licence and access

- Weights: `facebook/VGGT-1B-Commercial` (Meta, "VGGT License" v1, 2025-07-29: commercial use permitted under its
  terms and Acceptable Use Policy). The repository is gated; access was granted to the owner's Hugging Face
  account. The token is stored as a network secret on the cloud environment, never in the repo.
- The original `facebook/VGGT-1B` checkpoint is non-commercial and is **not** used.
- Code: facebookresearch/vggt (same licence). Open3D: MIT. OpenCV: Apache-2.0. PyTorch: BSD-3.

## Setup (what was run here)

```
mkdir -p ~/vggt-work && cd ~/vggt-work
git clone --depth 1 https://github.com/facebookresearch/vggt.git src
uv venv -p python3.13 .venv && . .venv/bin/activate
uv pip install torch torchvision numpy pillow huggingface_hub einops safetensors opencv-python-headless open3d
uv pip install --no-deps -e src      # vggt pins numpy<2 / torch 2.3, which have no Python 3.13 builds
# weights: config.json + model.safetensors from facebook/VGGT-1B-Commercial into ~/vggt-work/weights
```

## Optional: MapAnything for real-world size

```
git clone --depth 1 https://github.com/facebookresearch/map-anything.git ~/vggt-work/mapanything
uv pip install --no-deps -e ~/vggt-work/mapanything
uv pip install hydra-core natsort orjson pillow-heif plyfile python-box trimesh uniception==0.1.7
# weights: facebook/map-anything (CC BY-NC 4.0, most accurate) or facebook/map-anything-apache (Apache 2.0)
python tools/vggt_room/vggt_room.py ROOM.mp4 --mapanything ~/vggt-work/weights-mapanything
```

Adds `from_mapanything` (VGGT's shape sized by MapAnything's depth) and `mapanything_only` (MapAnything's own room) to
the report, plus `plan_mapanything.png`.

### Comparing the two MapAnything checkpoints (licence vs accuracy)

| Checkpoint | Licence (model card, read 2026-11-19) | Training data (paper, arXiv 2509.13414) |
|---|---|---|
| `facebook/map-anything` | CC BY-NC 4.0: non-commercial, test only (U-09) | 13 datasets |
| `facebook/map-anything-apache` | Apache 2.0: commercial use allowed | 6 of those 13 |
| `facebook/map-anything-apache-v1` | Apache 2.0, older (Sept 2025) | not used here |

Meta's paper says the Apache model shows "a decrease in performance" but publishes no side-by-side numbers in its text,
so the gap has to be measured. Put each checkpoint in its own folder and give `--mapanything` once per checkpoint, with a
label; both run on the same frames:

```
python tools/vggt_room/vggt_room.py ROOM.mp4 --tape "15 0 1/8" \
    --mapanything nc=~/vggt-work/weights-mapanything \
    --mapanything apache=~/vggt-work/weights-mapanything-apache
```

The report then has `from_mapanything_<label>` blocks, `mapanything_only.<label>`, a `plan_mapanything_<label>.png` per
checkpoint, and `checkpoint_comparison`: for each checkpoint, the room in metres two ways (VGGT's shape sized by that
checkpoint, and that checkpoint's own room), the percentage difference from the first checkpoint, and with `--tape` the
longest-wall error against the tape, and with `--ceiling` the ceiling-height error against your measured ceiling (use this
when the walls can't be taped). Only the rows against the tape or the measured ceiling measure accuracy; the difference
between checkpoints does not. A stepped (tray) ceiling may be found at a different step than the one you measured.
One room is one sample. With one `--mapanything` the report is laid out exactly as before.

Offline check of this comparison (no weights; a synthetic 15' x 12' room and two fake checkpoints, one 3% too large):

```
python tools/vggt_room/test_compare_checkpoints.py
```

## Run

```
python tools/vggt_room/vggt_room.py ROOM.mp4 --tape "15 0 1/8"
```

Writes `report.json`, `plan.png` (top view: grey everything, dark wall points, cyan fitted walls, orange phone
positions) and the chosen frames next to the video. Runs on CPU here (minutes); a real service would need a GPU.

## Recording a test video

Normal camera app at 1×, phone upright at chest height, one slow full turn (30–40 s) from near the middle of the
room, keeping the line where the walls meet the ceiling in view. Tape-measure the longest wall.

## Limits

Assumes the phone is held upright (image "down" = gravity) and that the room's walls meet at right angles; reports
one rectangle plus any other wall lines it saw (possible alcoves). No doors or windows yet.

## Phone models (Capture Lab methods 9 and 10C)

Method 9 runs 8 photos at 392 × 518; method 10C runs 2 photos at a time at 252 × 336. Both use the same 8-bit
weights file `vggt_w8.onnx.data` (1.81 GB, imported once on the phone), so 10C adds only a 27.5 MB graph, which is
bundled in the APK. The 2-photo graph was made here with:

```
python export_onnx.py --weights ~/vggt-work/weights --images ~/vggt-work/src/examples/room/images \
    --frames 2 --height 336 --width 252 --out ~/vggt-work/onnx-pair/vggt_fp32.onnx     # results/onnx_fp32_pair_check.json
python quantize_onnx.py --fp32 ~/vggt-work/onnx-pair/vggt_fp32.onnx --out ~/vggt-work/onnx-pair/vggt_w8_pair.onnx \
    --images ~/vggt-work/src/examples/room/images --frames 2 --height 336 --width 252 \
    --act per-token --calib ~/vggt-work/calib_rot.npz --fp16-rest                         # results/onnx_w8_pair_check.json
python pack_shared.py --model ~/vggt-work/onnx-pair/vggt_w8_pair.onnx --shared ~/vggt-work/phone/vggt_w8.onnx \
    --out ~/vggt-work/phone/vggt_w8_pair.onnx --frames 2 --height 336 --width 252       # results/phone_model_vggt_w8_pair.json
```

- `pack_shared.py` points every weight of the new graph that already exists in `vggt_w8.onnx.data` (same type, shape
  and bytes) at that file's offsets and keeps only the size-dependent tables in the graph. It then checks that the
  packed graph gives exactly the same outputs as the unpacked one.
- App build: put `owl.pairGraph=/path/to/vggt_w8_pair.onnx` in `local.properties` (not committed). The lab build
  checks its SHA-256 (`43126a8f…01be8`) and bundles it as `assets/vggt/vggt_w8_pair.onnx`; at run time the app copies
  it next to the imported weights. Without the setting the build still works and method 10C says the build has no
  2-photo model.
- `pair_chain.py` is a Python copy of the app's joining code (`domain/.../vggtscan/PairChain.kt`), same arithmetic.
- `pair_eval.py` runs the 2-photo model on Hypersim camera paths, joins the pairs, and compares the result and the
  8-photo model with the ground truth (`results/pair_eval_hypersim.md`). It also writes `<case>.pairs.bin` and
  `<case>.chain.json` for the Kotlin checks:

```
OWL_VGGT_PAIRS=~/vggt-work/pair_eval/ai_007_002_cam_00.pairs.bin ./gradlew :domain:test --tests '*PairRunTest'
./gradlew :vggtrun:writeTestClasspath
OWL_VGGT_PAIR_MODEL=~/vggt-work/phone/vggt_w8_pair.onnx OWL_VGGT_FRAMES=<folder with the case's photos> \
OWL_VGGT_PAIRS_REF=~/vggt-work/pair_eval/ai_007_002_cam_00.pairs.bin \
    java -Xmx2g -cp "$(cat vggtrun/build/test-classpath.txt)" org.junit.runner.JUnitCore com.owlacoustics.vggtrun.VggtRealModelCheck
```
