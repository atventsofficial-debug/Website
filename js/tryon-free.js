// The free try-on: FASHN VTON v1.5, an open-source model (Apache-2.0, so it may be used on a
// site that earns), run on Hugging Face's free GPUs (ZeroGPU) through its public Gradio demo.
// The fan's browser calls the demo itself, not the Worker: Hugging Face counts free GPU time
// per visitor (about 2 minutes a day without a Hugging Face account, a few pictures), so every
// fan has their own allowance instead of the whole site sharing one.
//
// Used by js/tryon.js when the Worker has no paid AI key (it answers { demo: true }).
// CONFIG.tryonSpace picks the demo; a copy in your own Hugging Face account has its own queue.
// It does tops, jackets and dresses, not hats.

export const FREE_SPACE = 'https://fashn-ai-fashn-vton-1-5.hf.space';
const TIMEOUT = 100_000;

export class FreeError extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }   // kind: busy | quota | failed
}

export const freeFits = o => !!o && o.cat !== 'hat';

// The request body for the demo's /try_on endpoint. photo: the fan's picture as a data URL;
// garment: a public address of the piece's picture, which the demo downloads itself; flat: the
// picture shows the piece on its own (else worn by a model).
export function freeBody(photo, garment, seed = 42, cat = 'top', flat = true) {
  const img = url => ({ url, meta: { _type: 'gradio.FileData' } });
  return { data: [img(photo), img(garment), cat === 'dress' ? 'one-pieces' : 'tops', flat ? 'flat-lay' : 'model', 50, 1.5, seed, true] };
}

// Gradio's answer stream: "event: complete" with the outputs, or "event: error".
export function readStream(text) {
  let event = '';
  for (const line of String(text).split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:') && (event === 'complete' || event === 'error')) {
      let data = null;
      try { data = JSON.parse(line.slice(5).trim()); } catch { data = line.slice(5).trim(); }
      if (event === 'complete') {
        const out = Array.isArray(data) ? data[0] : null;
        const url = out?.url || null;
        if (!url) throw new FreeError('failed', 'The free AI sent no picture back.');
        return url;
      }
      const msg = typeof data === 'string' ? data : data?.message || data?.error || '';
      if (/quota|GPU limit|exceeded/i.test(msg)) throw new FreeError('quota', msg);
      throw new FreeError('failed', msg || 'The free AI could not make this picture.');
    }
  }
  throw new FreeError('failed', 'The free AI stopped before the picture was ready.');
}

// Puts the garment on the photo. Resolves to the new picture as a data URL.
export async function freeTryOn({ photo, garment, cat = 'top', flat = true, space = FREE_SPACE, fetchFn = fetch, seed, token = '', timeout = TIMEOUT }) {
  const base = space.replace(/\/+$/, '') + '/gradio_api';
  // With a Hugging Face token (the Worker's HF_TOKEN) the GPU time counts on that account's free
  // daily allowance instead of the visitor's, which Hugging Face no longer gives without an account.
  const auth = token ? { authorization: `Bearer ${token}` } : {};
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    let r;
    try {
      r = await fetchFn(base + '/call/try_on', {
        method: 'POST', headers: { 'content-type': 'application/json', ...auth },
        body: JSON.stringify(freeBody(photo, garment, seed, cat, flat)), signal: ctl.signal,
      });
    } catch { throw new FreeError('failed', 'The free AI could not be reached.'); }
    if (r.status === 503 || r.status === 429) throw new FreeError('busy', 'The free AI is busy.');
    const start = await r.json().catch(() => ({}));
    if (!r.ok || !start.event_id) throw new FreeError('failed', 'The free AI did not take the photo.');
    const s = await fetchFn(`${base}/call/try_on/${encodeURIComponent(start.event_id)}`, { headers: auth, signal: ctl.signal });
    const url = readStream(await s.text());
    const img = await fetchFn(url, { headers: auth, signal: ctl.signal });
    if (!img.ok) throw new FreeError('failed', 'The picture could not be fetched.');
    return await blobToDataUrl(await img.blob());
  } catch (e) {
    if (e instanceof FreeError) throw e;
    throw new FreeError(e?.name === 'AbortError' ? 'busy' : 'failed', 'The free AI took too long.');
  } finally {
    clearTimeout(timer);
  }
}

async function blobToDataUrl(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type || 'image/png'};base64,${btoa(bin)}`;
}
