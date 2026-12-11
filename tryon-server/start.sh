#!/usr/bin/env bash
# Starts the try-on server on http://127.0.0.1:8787 (the Cloudflare Tunnel points here).
set -euo pipefail
cd "$(dirname "$0")"
source .venv/bin/activate
set -a; source .env; set +a
exec uvicorn server:app --host 127.0.0.1 --port "${PORT:-8787}" --workers 1
