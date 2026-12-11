"""Atvents try-on server: FASHN VTON v1.5 (Apache-2.0) on your own computer.

Runs the open model on this machine's GPU (NVIDIA CUDA, or Apple Silicon through MPS) and answers
the Atvents Worker (worker/tryon.mjs) over a Cloudflare Tunnel. No paid API: the only cost is the
computer being on.

    POST /tryon   Authorization: Bearer <TRYON_KEY>
                  { "person": "data:image/jpeg;base64,…", "garment": "data:image/…;base64,…",
                    "category": "tops" | "one-pieces", "flat": true }
              ->  { "image": "data:image/jpeg;base64,…", "ms": 12345 }
    GET  /health  -> { "ok": true, "device": "cuda", "busy": false }

One picture at a time (the GPU is shared); the rest wait in line, up to QUEUE_MAX.
Settings come from the environment, see README.md.
"""
import base64
import io
import os
import threading
import time
import hmac
import logging

import torch
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from PIL import Image, ImageOps

KEY = os.environ.get("TRYON_KEY", "").strip()
WEIGHTS = os.environ.get("TRYON_WEIGHTS", os.path.join(os.path.dirname(__file__), "weights"))
STEPS = int(os.environ.get("TRYON_STEPS", "30"))       # 20 fast, 30 balanced, 50 best
QUEUE_MAX = int(os.environ.get("TRYON_QUEUE", "6"))
MAX_BYTES = 4_000_000

log = logging.getLogger("tryon")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")


def pick_device() -> str:
    want = os.environ.get("TRYON_DEVICE", "").strip()
    if want:
        return want
    if torch.cuda.is_available():
        return "cuda"
    if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
        return "mps"
    return "cpu"


DEVICE = pick_device()

if DEVICE == "mps":
    # Apple's GPU has no float64: the model's position code asks for it, so that one small
    # step runs on the CPU and its answer moves back to the GPU.
    import fashn_vton.tryon_mmdit as mm

    _rope = mm.rope

    def rope(pos, dim, theta):
        return _rope(pos.to("cpu"), dim, theta).to(pos.device)

    mm.rope = rope

from fashn_vton import TryOnPipeline  # noqa: E402  (after the patch above)

log.info("loading FASHN VTON 1.5 on %s …", DEVICE)
PIPE = TryOnPipeline(weights_dir=WEIGHTS, device=DEVICE)
log.info("ready")

gpu = threading.Lock()
waiting = 0
waiting_lock = threading.Lock()
app = FastAPI(title="Atvents try-on", docs_url=None, redoc_url=None, openapi_url=None)


def from_data_url(s: str) -> Image.Image:
    if not isinstance(s, str) or not s.startswith("data:image/") or ";base64," not in s:
        raise HTTPException(400, "Send the pictures as data URLs.")
    raw = base64.b64decode(s.split(",", 1)[1], validate=True)
    if len(raw) > MAX_BYTES:
        raise HTTPException(413, "That picture is too big.")
    img = Image.open(io.BytesIO(raw))
    return ImageOps.exif_transpose(img).convert("RGB")


def to_data_url(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=90)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def check_key(auth: str | None):
    if not KEY:
        raise HTTPException(500, "TRYON_KEY is not set on the server.")
    got = (auth or "").removeprefix("Bearer ").strip()
    if not hmac.compare_digest(got, KEY):
        raise HTTPException(401, "Wrong key.")


@app.get("/health")
def health():
    return {"ok": True, "device": DEVICE, "busy": gpu.locked(), "waiting": waiting}


@app.post("/tryon")
def tryon(body: dict, authorization: str | None = Header(default=None)):
    global waiting
    check_key(authorization)
    person = from_data_url(body.get("person"))
    garment = from_data_url(body.get("garment"))
    category = body.get("category") if body.get("category") in ("tops", "bottoms", "one-pieces") else "tops"
    flat = bool(body.get("flat", True))
    with waiting_lock:
        if waiting >= QUEUE_MAX:
            raise HTTPException(503, "Busy, try again in a moment.")
        waiting += 1
    try:
        with gpu:
            t0 = time.time()
            out = PIPE(
                person_image=person,
                garment_image=garment,
                category=category,
                garment_photo_type="flat-lay" if flat else "model",
                num_timesteps=STEPS,
                guidance_scale=1.5,
                seed=42,
                segmentation_free=True,
            )
            ms = int((time.time() - t0) * 1000)
            if DEVICE == "mps":
                torch.mps.empty_cache()
    finally:
        with waiting_lock:
            waiting -= 1
    log.info("try-on %s %s in %d ms", category, "flat" if flat else "model", ms)
    return {"image": to_data_url(out.images[0]), "ms": ms}


@app.exception_handler(Exception)
async def oops(request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        return JSONResponse({"error": exc.detail}, status_code=exc.status_code)
    log.exception("try-on failed")
    return JSONResponse({"error": "The try-on failed on the server."}, status_code=500)
