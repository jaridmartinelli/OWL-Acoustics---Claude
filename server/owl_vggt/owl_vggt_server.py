#!/usr/bin/env python3
"""OWL VGGT service for Capture Lab method 10D (owner decisions U-15, U-16).

The phone sends each photo as soon as it is taken (upright, already cropped to 392 x 518 exactly like method 9) and
asks for VGGT's result on all photos so far, which it turns into the live wire mesh. At the end it fetches the full
result and measures the room on the phone with the same room finder and typed-ceiling scale as method 9.

Model: VGGT-1B-Commercial at full precision (Meta VGGT licence: commercial use allowed under its terms and Acceptable
Use Policy; the licence copy must travel with the weights). Runs on an NVIDIA GPU when there is one, else on the CPU
(minutes per run: for checks only). Packages: torch, Pillow, numpy, Starlette (BSD-3), uvicorn (BSD-3), facebookresearch
vggt (VGGT licence). No telemetry: nothing is sent anywhere except the answers to the phone's requests.

Access: every /v1 request needs  Authorization: Bearer <access key>. The key comes from OWL_ACCESS_KEY; if that is not
set, a random key is made at start and printed once (type it into the app).
Privacy: photos stay in memory only, are never written to disk or logged, and are deleted with DELETE /v1/scans/<id>,
when the scan has been idle for OWL_SCAN_TTL_S seconds (default 1800), or when the server stops.

Settings (environment variables)
  OWL_ACCESS_KEY   access key (at least 16 characters); random if unset
  OWL_WEIGHTS      local folder with config.json + model.safetensors, or a Hugging Face repo id
                   (default facebook/VGGT-1B-Commercial, gated: needs HF_TOKEN from an account with access)
  OWL_HOST, OWL_PORT   where to listen (default 0.0.0.0 and 8000)
  OWL_MAX_PHOTOS   photos per scan (default 32, at most 64)
  OWL_SCAN_TTL_S   idle time before a scan is deleted (default 1800)

API (all binary numbers big-endian, the Capture Lab's raw-run format)
  GET    /v1/health                    -> {"loaded", "device", "gpu", "error", "max_photos", "height", "width"}
  POST   /v1/scans                     -> {"scan": "<id>"}
  PUT    /v1/scans/<id>/photos/<k>     body: JPEG or PNG, exactly 392 wide x 518 high, photo index k = 0..max-1
  GET    /v1/scans/<id>/run?stride=s   VGGT on all photos so far (cached until the photos change); body: raw run
                                       (int frames, int h, int w, then pose / depth / confidence blocks of int count +
                                       float32 values); depth and confidence keep every s-th pixel (s = 1, 2, 4 or 8);
                                       headers X-OWL-Photos (photo indices in frame order), X-OWL-Model-Seconds
  DELETE /v1/scans/<id>
"""
import hmac
import io
import os
import secrets
import struct
import sys
import threading
import time
import uuid
from contextlib import nullcontext

import numpy as np
from PIL import Image
from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.routing import Route

H, W = 518, 392
MAX_BYTES = 4 << 20
MAX_SCANS = 8


def _int_env(name, default, lo, hi):
    v = int(os.environ.get(name, default))
    if not lo <= v <= hi:
        sys.exit(f"{name} must be between {lo} and {hi}")
    return v


MAX_PHOTOS = _int_env("OWL_MAX_PHOTOS", 32, 1, 64)
TTL_S = _int_env("OWL_SCAN_TTL_S", 1800, 60, 86400)
KEY = os.environ.get("OWL_ACCESS_KEY") or ""
if KEY and len(KEY) < 16:
    sys.exit("OWL_ACCESS_KEY must have at least 16 characters")


class Model:
    """VGGT-1B-Commercial: aggregator, camera head and depth head (the point and track heads are not needed)."""

    def __init__(self):
        self.model = None
        self.device = "?"
        self.gpu = None
        self.dtype = None
        self.error = None
        self.ready = threading.Event()
        self.lock = threading.Lock()

    def load(self):
        try:
            import torch
            from vggt.models.vggt import VGGT
            src = os.environ.get("OWL_WEIGHTS") or "facebook/VGGT-1B-Commercial"
            m = VGGT.from_pretrained(src)
            m.point_head = None
            m.track_head = None
            if torch.cuda.is_available():
                self.device = "cuda"
                self.gpu = torch.cuda.get_device_name(0)
                self.dtype = torch.bfloat16 if torch.cuda.get_device_capability()[0] >= 8 else torch.float16
            else:
                self.device = "cpu"
            self.model = m.to(self.device).eval()
        except Exception as e:  # reported by /v1/health and by every run request
            self.error = f"{type(e).__name__}: {e}"
        finally:
            self.ready.set()

    def run(self, images):
        """images: float32 [S, 3, H, W], 0..1 -> pose encoding [S, 9], depth [S, H, W], confidence [S, H, W], seconds."""
        import torch
        with self.lock, torch.inference_mode():
            t0 = time.time()
            x = torch.from_numpy(images)[None].to(self.device)
            ctx = torch.autocast("cuda", dtype=self.dtype) if self.device == "cuda" else nullcontext()
            with ctx:
                p = self.model(x)
            pose = p["pose_enc"][0].float().cpu().numpy()
            depth = p["depth"][0, ..., 0].float().cpu().numpy()
            conf = p["depth_conf"][0].float().cpu().numpy()
            return pose, depth, conf, time.time() - t0


class Scan:
    def __init__(self):
        self.photos = {}      # k -> float32 [3, H, W]
        self.versions = {}    # k -> upload count (a retaken photo invalidates the cached run)
        self.touched = time.time()
        self.lock = threading.Lock()        # photos, versions, cache (held briefly)
        self.run_lock = threading.Lock()    # one model run per scan at a time; uploads continue meanwhile
        self.cache = None     # (key, indices, pose, depth, conf, seconds)


MODEL = Model()
SCANS = {}
SCANS_LOCK = threading.Lock()


def raw_bytes(pose, depth, conf):
    s, h, w = depth.shape
    out = io.BytesIO()
    out.write(struct.pack(">iii", s, h, w))
    for a in (pose, depth, conf):
        a = np.ascontiguousarray(a, dtype=">f4").reshape(-1)
        out.write(struct.pack(">i", a.size))
        out.write(a.tobytes())
    return out.getvalue()


def decode_photo(data):
    if len(data) > MAX_BYTES:
        raise ValueError(f"photo larger than {MAX_BYTES >> 20} MB")
    im = Image.open(io.BytesIO(data))
    if im.size != (W, H):   # checked before decoding the pixels
        raise ValueError(f"photo must be {W} x {H} (upright, cropped like method 9), got {im.size[0]} x {im.size[1]}")
    return (np.asarray(im.convert("RGB"), dtype=np.float32) / 255.0).transpose(2, 0, 1).copy()


def error(status, message):
    return JSONResponse({"error": message}, status_code=status)


def authorised(request):
    got = request.headers.get("authorization", "")
    return got.startswith("Bearer ") and hmac.compare_digest(got[7:].encode(), KEY.encode())


def expire_locked():
    now = time.time()
    for sid in [s for s, v in SCANS.items() if now - v.touched > TTL_S]:
        del SCANS[sid]


def get_scan(sid):
    with SCANS_LOCK:
        expire_locked()
        scan = SCANS.get(sid)
        if scan is not None:
            scan.touched = time.time()
        return scan


async def health(request):
    if not authorised(request):
        return error(401, "missing or wrong access key")
    return JSONResponse({"loaded": MODEL.model is not None, "device": MODEL.device, "gpu": MODEL.gpu,
                         "error": MODEL.error, "max_photos": MAX_PHOTOS, "height": H, "width": W})


async def new_scan(request):
    if not authorised(request):
        return error(401, "missing or wrong access key")
    with SCANS_LOCK:
        expire_locked()
        if len(SCANS) >= MAX_SCANS:   # drop the scan idle the longest
            del SCANS[min(SCANS, key=lambda s: SCANS[s].touched)]
        sid = uuid.uuid4().hex
        SCANS[sid] = Scan()
    return JSONResponse({"scan": sid})


async def put_photo(request):
    if not authorised(request):
        return error(401, "missing or wrong access key")
    scan = get_scan(request.path_params["sid"])
    if scan is None:
        return error(404, "unknown scan (deleted, or idle too long)")
    k = request.path_params["k"]
    if not 0 <= k < MAX_PHOTOS:
        return error(422, f"photo index must be 0..{MAX_PHOTOS - 1}")
    try:
        img = await run_in_threadpool(decode_photo, await request.body())
    except Exception as e:
        return error(422, f"not a usable photo: {e}")
    with scan.lock:
        scan.photos[k] = img
        scan.versions[k] = scan.versions.get(k, 0) + 1
    return JSONResponse({"photos": len(scan.photos)})


def _run(scan):
    with scan.run_lock:
        with scan.lock:
            idx = sorted(scan.photos)
            key = tuple((k, scan.versions[k]) for k in idx)
            if scan.cache is not None and scan.cache[0] == key:
                return scan.cache[1:]
            images = np.stack([scan.photos[k] for k in idx])
        pose, depth, conf, dt = MODEL.run(images)
        with scan.lock:
            scan.cache = (key, idx, pose, depth, conf, dt)
        return idx, pose, depth, conf, dt


async def run(request):
    if not authorised(request):
        return error(401, "missing or wrong access key")
    try:
        stride = int(request.query_params.get("stride", "1"))
    except ValueError:
        stride = 0
    if stride not in (1, 2, 4, 8):
        return error(422, "stride must be 1, 2, 4 or 8")
    if not MODEL.ready.is_set():
        return error(503, "model still loading")
    if MODEL.model is None:
        return error(500, f"model failed to load: {MODEL.error}")
    scan = get_scan(request.path_params["sid"])
    if scan is None:
        return error(404, "unknown scan (deleted, or idle too long)")
    if not scan.photos:
        return error(409, "no photos yet")
    idx, pose, depth, conf, dt = await run_in_threadpool(_run, scan)
    body = raw_bytes(pose, depth[:, ::stride, ::stride], conf[:, ::stride, ::stride])
    return Response(body, media_type="application/octet-stream",
                    headers={"X-OWL-Photos": ",".join(map(str, idx)), "X-OWL-Model-Seconds": f"{dt:.3f}"})


async def delete_scan(request):
    if not authorised(request):
        return error(401, "missing or wrong access key")
    with SCANS_LOCK:
        SCANS.pop(request.path_params["sid"], None)
    return Response(status_code=204)


def make_app():
    global KEY
    if not KEY:
        KEY = secrets.token_urlsafe(16)
        print(f"Access key for the app (made now; set OWL_ACCESS_KEY to keep one): {KEY}", flush=True)
    threading.Thread(target=MODEL.load, daemon=True).start()
    return Starlette(routes=[
        Route("/v1/health", health, methods=["GET"]),
        Route("/v1/scans", new_scan, methods=["POST"]),
        Route("/v1/scans/{sid}/photos/{k:int}", put_photo, methods=["PUT"]),
        Route("/v1/scans/{sid}/run", run, methods=["GET"]),
        Route("/v1/scans/{sid}", delete_scan, methods=["DELETE"]),
    ])


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(make_app(), host=os.environ.get("OWL_HOST", "0.0.0.0"), port=int(os.environ.get("OWL_PORT", "8000")),
                log_level="warning", access_log=False)
