// The live AI try-on: Decart's Lucy VTON, the model Anywear runs. The camera goes from the
// browser straight to Decart over WebRTC and comes back with the piece on, redrawn in every frame,
// so it moves, folds and lights like real clothes. The Worker hands out a short-lived token
// (POST /api/tryon/live, worker/tryon.mjs); a session ends after the seconds it gives, because
// Decart bills each second.
import { createDecartClient, models } from '@decartai/sdk';

// What to ask for: the piece's own description (js/outfits.js), in the patterns Decart's
// try-on examples use ("substitute" for what replaces, "add" for what goes on top).
export function livePrompt(o) {
  const w = String(o.wear || o.name || 'the garment').replace(/\.$/, '');
  if (o.cat === 'hat') return `Add ${w} on the person's head, sitting naturally for their head size and angle.`;
  if (o.cat === 'outer') return `Add ${w}, worn open over the current top, fitted to the person's shoulders and arms.`;
  if (o.cat === 'dress') return `Substitute the current outfit with ${w}, fitted naturally to the person's body.`;
  return `Substitute the current top with ${w}, fitted naturally to the person's body.`;
}

// Starts a session on the camera stream with the first piece on. Resolves to
// { set(blob, o), end(), seconds }. onStream gets the transformed video; onEnd(reason) once.
export async function startLive({ stream, garment, o, onStream, onEnd, onTick }) {
  const r = await fetch('api/tryon/live', { method: 'POST', headers: { accept: 'application/json' } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.apiKey) {
    const err = new Error(data.error || 'The live try-on did not start. Try again in a moment.');
    err.demo = !!data.demo; err.daily = data.field === 'daily';
    throw err;
  }
  const client = createDecartClient({ apiKey: data.apiKey });
  const rt = await client.realtime.connect(stream, {
    model: models.realtime(data.model || 'lucy-vton-latest'),
    mirror: true,
    onRemoteStream: onStream,
    initialState: { image: garment, prompt: { text: livePrompt(o), enhance: false } },
  });
  let done = false;
  const seconds = Math.max(15, Number(data.seconds) || 60);
  const t0 = Date.now();
  const tick = setInterval(() => {
    const left = Math.max(0, Math.ceil(seconds - (Date.now() - t0) / 1000));
    onTick?.(left);
    if (!left) end('time');
  }, 500);
  function end(reason = 'user') {
    if (done) return;
    done = true;
    clearInterval(tick);
    try { rt.disconnect(); } catch { /* already gone */ }
    onEnd?.(reason);
  }
  rt.on?.('sessionEnded', e => end(e?.reason || 'ended'));
  rt.on?.('error', () => end('error'));
  return {
    seconds,
    set: (blob, piece) => rt.setImage(blob, { prompt: livePrompt(piece), enhance: false }),
    end,
  };
}
