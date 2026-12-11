# Atvents try-on server

The AI photo try-on on atvents.com/#tryon, run on our own computer instead of a paid API. It uses
**FASHN VTON v1.5** ([github.com/fashn-AI/fashn-vton-1.5](https://github.com/fashn-AI/fashn-vton-1.5),
Apache-2.0, free for commercial use).

```
fan's camera ──▶ atvents.com Worker (/api/tryon) ──▶ Cloudflare Tunnel ──▶ this computer (server.py, GPU)
```

The Worker uses it first when `TRYON_SELF_URL` and `TRYON_SELF_KEY` are set. When the computer is off,
the page shows its preview instead, so nothing breaks.

## What the computer needs

| | Works | Time per photo (30 steps, roughly) |
|---|---|---|
| NVIDIA RTX 3060 12 GB or better (Linux, or Windows with WSL2) | best | 5–15 s |
| Mac with Apple Silicon (M1/M2/M3/M4), 16 GB memory or more | yes | 30–90 s |
| Mac with 8 GB, or no GPU | too slow | minutes |

About 10 GB of free disk, and the computer has to stay on (and awake) while fans use the try-on.

## 1. Install (once)

macOS: install [Homebrew](https://brew.sh), then `brew install python@3.12 git cloudflared`.
Linux: Python 3.10–3.12, git, the NVIDIA driver, and [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/).

```bash
git clone https://github.com/atventsofficial-debug/Website.git
cd Website/tryon-server
./setup.sh          # about 2.5 GB of downloads; makes .env with a new TRYON_KEY
```

Keep `.env` private: its `TRYON_KEY` is the password the Worker uses.

## 2. Start it

```bash
./start.sh          # the first start loads the model, about a minute
```

Check it in another terminal: `curl http://127.0.0.1:8787/health` shows `"ok": true` and the device
(`cuda` or `mps`).

On a Mac, keep it awake: `caffeinate -dimsu ./start.sh`.

## 3. Connect it to the internet (Cloudflare Tunnel, free)

In the Cloudflare dashboard: **Zero Trust → Networks → Tunnels → Create a tunnel → Cloudflared**,
name it `atvents-tryon`, and run the install command it shows on this computer. Then add a
**Public hostname**: subdomain `tryon`, domain `atvents.com`, service `HTTP` `127.0.0.1:8787`.

Now `https://tryon.atvents.com/health` answers from this computer.

## 4. Tell the Worker

Cloudflare → **Workers & Pages → website → Settings → Variables and Secrets**, add two **Secrets**:

- `TRYON_SELF_URL` = `https://tryon.atvents.com`
- `TRYON_SELF_KEY` = the `TRYON_KEY` value from `.env`

Deploy. Try it on atvents.com/#tryon.

## Settings (.env)

| Name | Default | |
|---|---|---|
| `TRYON_KEY` | made by setup.sh | the password the Worker sends |
| `TRYON_STEPS` | 30 | 20 faster, 50 sharper |
| `TRYON_QUEUE` | 6 | photos waiting at once before "busy" |
| `TRYON_DEVICE` | auto | `cuda`, `mps` or `cpu` |
| `PORT` | 8787 | |

The server keeps nothing: each photo is answered and forgotten. Hats are not supported by the model
(the page shows its preview for them).
