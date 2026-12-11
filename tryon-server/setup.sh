#!/usr/bin/env bash
# One-time setup of the Atvents try-on server (macOS with Apple Silicon, or Linux with an NVIDIA GPU).
# Needs Python 3.10–3.12 and git. Downloads about 2.5 GB of model weights.
set -euo pipefail
cd "$(dirname "$0")"
FASHN_REF=194a30deb69ebf9acc445a13a8695a0d85aa16ea   # fashn-AI/fashn-vton-1.5, pinned

python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
if [ "$(uname)" = "Darwin" ]; then ORT=onnxruntime; else ORT=onnxruntime-gpu; fi
# The model's own package asks for onnxruntime-gpu, which has no Mac build: its other needs are
# installed here by hand, then the package itself without them.
pip install "torch>=2.2" "torchvision>=0.17" "safetensors>=0.3" "huggingface_hub>=0.20" "pillow>=9" "numpy>=1.21" \
  "opencv-python>=4.5" "tqdm>=4.65" "einops>=0.6" "matplotlib>=3.5" "fashn-human-parser>=0.1.1" "$ORT" \
  "fastapi>=0.110" "uvicorn>=0.29"
pip install --no-deps "git+https://github.com/fashn-AI/fashn-vton-1.5.git@${FASHN_REF}"

[ -d fashn-src ] || git clone -q https://github.com/fashn-AI/fashn-vton-1.5.git fashn-src
git -C fashn-src checkout -q "$FASHN_REF"
python fashn-src/scripts/download_weights.py --weights-dir ./weights

if [ ! -f .env ]; then
  echo "TRYON_KEY=$(python -c 'import secrets;print(secrets.token_urlsafe(32))')" > .env
  echo "Made .env with a new TRYON_KEY. Put the same value in Cloudflare as TRYON_SELF_KEY."
fi
echo "Done. Start it with ./start.sh"
