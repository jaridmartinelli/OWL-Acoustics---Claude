# OWL VGGT service (Capture Lab method 10D)

Runs VGGT-1B-Commercial at full precision on a GPU for the phone (U-15, U-16). The phone sends each photo as it is
taken (upright, cropped to 392 × 518 like method 9) and asks for the result on all photos so far, which it draws as the
live wire mesh; at the end it fetches the full result and measures the room itself (method 9's room finder and the
typed ceiling height). API, settings and privacy rules: top of `owl_vggt_server.py`.

```
photo k (JPEG, ~45 KB) ──PUT──▶ service: photos in memory ──GET run?stride=4──▶ VGGT on all photos so far
phone draws the wire  ◀── raw run, every 4th pixel (~100 KB per photo) ◀──┘
end of turn: GET run?stride=1 (full result, ~1.6 MB per photo) → room finder on the phone → DELETE (photos gone)
```

## Licences

VGGT-1B-Commercial weights and the vggt code: Meta VGGT licence (commercial use allowed under its terms and Acceptable
Use Policy; a copy goes with the weights). Starlette and uvicorn: BSD-3. PyTorch: BSD-3. FastAPI is not used: its
current versions pull in the OpenTelemetry API package (U-14).

## Run on a computer with an NVIDIA GPU (option 1)

1. Install Python 3.11+ and PyTorch with CUDA, then the two `pip install` lines in `requirements.txt`.
2. Weights: your Hugging Face account has access to `facebook/VGGT-1B-Commercial`; set `HF_TOKEN` to a read token
   (or download the folder and set `OWL_WEIGHTS` to it).
3. `python owl_vggt_server.py` → it prints the access key; the phone uses `http://<computer's address on your Wi-Fi>:8000`.

Hosted options (Modal, Cerebrium, Kaggle) get their own small start files once the owner picks one.

## Checked so far

`results/local_cpu_check.txt`: the whole path on this computer's CPU (no GPU here), with the Python test client
(`try_service.py`) and with the app's Kotlin client (`vggtremote`, `VggtServiceCheck`). GPU speed: not measured yet.
