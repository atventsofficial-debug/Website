// Try an outfit on (js/tryon.js): one photo from the fan's camera and a garment from the
// catalog (js/outfits.js) go to an image AI, which sends back the same photo with the garment
// on. Nothing is kept: the photo passes through and is gone.
//
//   POST /api/tryon   { item, photo: 'data:image/jpeg;base64,…' }  →  { image: 'data:image/…', ms }
//
// The AI, by the secret that is set in the Cloudflare dashboard (TRYON_PROVIDER picks one when
// both are):
//   GEMINI_API_KEY  Google's Gemini image model (TRYON_MODEL, default below). Tops, layers, hats.
//   FASHN_API_KEY   FASHN, made for try-on. Tops, layers and dresses, so hats go to Gemini if it is
//                   set too, and are refused if not.
//   HF_TOKEN        a free Hugging Face account's token: the open FASHN VTON 1.5 demo on Hugging
//                   Face, on that account's free daily GPU allowance (small: a few photos a day).
//                   Free, so it comes after our own server and before the paid APIs.
//   TRYON_SELF_URL  our own try-on server (tryon-server/: the open FASHN VTON 1.5 model on a
//   TRYON_SELF_KEY  computer with a GPU, behind a Cloudflare Tunnel). Free per photo, so it comes
//                   first. Tops, layers and dresses. When it is off, the page gets 503 { demo }.
// With none, the answer is 503 with { demo: true }, and the page shows its own preview.
//
// Costs money per photo, so: TRYON_LIMIT (wrangler.jsonc) per visitor per minute, and a cap per
// day for the whole site (TRYON_DAILY, default 300), counted in the order book.
import { outfit, tryOnPrompt, imgOf } from '../js/outfits.js';
import { db } from './orders.mjs';
import { FREE_SPACE, FreeError, freeTryOn } from '../js/tryon-free.js';

export const MAX_PHOTO = 2_400_000;        // characters of the data URL (about 1.8 MB of JPEG)
// The cheapest of Google's image models (US$0.039 an image, Dec 2026); TRYON_MODEL = 'gemini-3.1-flash-image'
// is sharper at US$0.067. None of them has a free tier in the API.
export const DEFAULT_MODEL = 'gemini-2.5-flash-image';
const DAILY = 300;
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models';
const FASHN = 'https://api.fashn.ai/v1';

export function providerOf(env, cat = 'top') {
  const has = k => !!String(env?.[k] || '').trim();
  const pick = String(env?.TRYON_PROVIDER || '').trim().toLowerCase();
  const gemini = has('GEMINI_API_KEY'), fashn = has('FASHN_API_KEY');
  const self = has('TRYON_SELF_URL') && has('TRYON_SELF_KEY'), hf = has('HF_TOKEN');
  if (cat === 'hat') return gemini ? 'gemini' : '';
  if (pick === 'self' && self) return 'self';
  if (pick === 'hf' && hf) return 'hf';
  if (pick === 'fashn' && fashn) return 'fashn';
  if (pick === 'gemini' && gemini) return 'gemini';
  return self ? 'self' : hf ? 'hf' : gemini ? 'gemini' : fashn ? 'fashn' : '';
}

export const tryOnOn = env => !!providerOf(env);

const PHOTO = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

// The checks on what the page sends, before anything costs money.
export function checkTryOn(body) {
  const o = outfit(String(body?.item || ''));
  if (!o) return { error: 'Pick something from the catalog.', field: 'item' };
  const photo = String(body?.photo || '');
  if (photo.length > MAX_PHOTO) return { error: 'That photo is too big.', field: 'photo' };
  const m = PHOTO.exec(photo);
  if (!m || m[2].length < 2000) return { error: 'No photo came through. Try again.', field: 'photo' };
  return { item: o, mime: `image/${m[1]}`, data: m[2] };
}

function b64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// The garment's picture: the shop's (the larger one), or the site's own file.
async function garment(env, origin, o) {
  const res = o.img
    ? await fetch(imgOf(o, true))
    : await (env.ASSETS ? env.ASSETS.fetch(new Request(new URL(`/assets/outfit/${o.id}.jpg`, origin))) : fetch(new URL(`/assets/outfit/${o.id}.jpg`, origin)));
  if (!res.ok) throw new Error(`garment ${o.id}: ${res.status}`);
  const type = (res.headers.get('content-type') || '').split(';')[0].trim();
  return { mime: type.startsWith('image/') ? type : 'image/jpeg', data: b64(await res.arrayBuffer()) };
}

// One more photo for today, unless today's are all used. Without the order book (a local run)
// nothing is counted.
async function takeToday(env, now = Date.now()) {
  const d = await db(env).catch(() => null);
  if (!d) return true;
  const cap = Math.max(0, Number(env.TRYON_DAILY ?? DAILY) || DAILY);
  const day = new Date(now + 7 * 3600e3).toISOString().slice(0, 10);   // Jakarta's day
  await d.prepare('CREATE TABLE IF NOT EXISTS tryon_days (day TEXT PRIMARY KEY, n INTEGER NOT NULL)').run();
  const row = await d.prepare(`INSERT INTO tryon_days (day, n) VALUES (?1, 1)
    ON CONFLICT(day) DO UPDATE SET n = n + 1 WHERE n < ?2 RETURNING n`).bind(day, cap).first();
  return !!row;
}

export class TryOnError extends Error {}

async function withGemini(env, o, person) {
  const model = String(env.TRYON_MODEL || DEFAULT_MODEL).trim();
  const res = await fetch(`${GEMINI}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': String(env.GEMINI_API_KEY).trim() },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [
        { text: tryOnPrompt(o) },
        { inline_data: { mime_type: person.mime, data: person.data } },
        { inline_data: { mime_type: person.garment.mime, data: person.garment.data } },
      ] }],
      generationConfig: { responseModalities: ['IMAGE'] },
    }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new TryOnError(`Gemini ${res.status}: ${out?.error?.message || 'no answer'}`);
  const parts = out?.candidates?.[0]?.content?.parts || [];
  const img = parts.filter(p => (p.inlineData || p.inline_data) && !p.thought).pop();
  const data = img && (img.inlineData || img.inline_data);
  if (!data?.data) throw new TryOnError(`Gemini gave no picture (${out?.candidates?.[0]?.finishReason || out?.promptFeedback?.blockReason || 'empty'})`);
  return `data:${data.mimeType || data.mime_type || 'image/png'};base64,${data.data}`;
}

// FASHN VTON 1.5 on Hugging Face, with the account's token. The garment goes as a data URL too.
export async function withHf(env, o, person, fetchFn = fetch) {
  return freeTryOn({
    photo: `data:${person.mime};base64,${person.data}`,
    garment: `data:${person.garment.mime};base64,${person.garment.data}`,
    cat: o.cat, flat: !o.img || !!o.flat, space: String(env.TRYON_HF_SPACE || FREE_SPACE).trim(),
    token: String(env.HF_TOKEN).trim(), fetchFn, timeout: 120_000,
  });
}

// Our own server (tryon-server/server.py). Up to 3 minutes: a Mac takes longer than a big GPU.
export class SelfDown extends Error {}
export async function withSelf(env, o, person, fetchFn = fetch) {
  const base = String(env.TRYON_SELF_URL).trim().replace(/\/+$/, '');
  let res;
  try {
    res = await fetchFn(`${base}/tryon`, {
      method: 'POST',
      headers: { authorization: `Bearer ${String(env.TRYON_SELF_KEY).trim()}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        person: `data:${person.mime};base64,${person.data}`,
        garment: `data:${person.garment.mime};base64,${person.garment.data}`,
        category: o.cat === 'dress' ? 'one-pieces' : 'tops',
        flat: !o.img || !!o.flat,
      }),
      signal: AbortSignal.timeout(180_000),
    });
  } catch (err) {
    throw new SelfDown(`try-on server unreachable: ${err?.message || err}`);
  }
  const out = await res.json().catch(() => ({}));
  // Cloudflare answers 502/530 for a tunnel whose computer is off; 503 is the server's full queue.
  if (res.status >= 502 && res.status <= 530) throw new SelfDown(`try-on server ${res.status}: ${out?.error || 'down'}`);
  if (!res.ok || !String(out.image || '').startsWith('data:image/')) throw new TryOnError(`try-on server ${res.status}: ${out?.error || 'no picture'}`);
  return out.image;
}

async function withFashn(env, o, person, wait = ms => new Promise(r => setTimeout(r, ms))) {
  const auth = { authorization: `Bearer ${String(env.FASHN_API_KEY).trim()}`, 'content-type': 'application/json' };
  const run = await fetch(`${FASHN}/run`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ model_name: 'tryon-v1.6', inputs: {
      model_image: `data:${person.mime};base64,${person.data}`,
      garment_image: `data:${person.garment.mime};base64,${person.garment.data}`,
      category: o.cat === 'dress' ? 'one-pieces' : 'tops', mode: 'balanced', garment_photo_type: !o.img || o.flat ? 'flat-lay' : 'model', return_base64: true, output_format: 'jpeg',
    } }),
  });
  const started = await run.json().catch(() => ({}));
  if (!run.ok || !started.id) throw new TryOnError(`FASHN ${run.status}: ${started?.error?.message || started?.error || 'not started'}`);
  for (let i = 0; i < 30; i++) {
    await wait(1500);
    const st = await fetch(`${FASHN}/status/${encodeURIComponent(started.id)}`, { headers: auth });
    const s = await st.json().catch(() => ({}));
    if (s.status === 'completed' && s.output?.[0]) return s.output[0].startsWith('data:') ? s.output[0] : `data:image/jpeg;base64,${s.output[0]}`;
    if (s.status === 'failed' || s.error) throw new TryOnError(`FASHN failed: ${s?.error?.message || s?.error || 'unknown'}`);
  }
  throw new TryOnError('FASHN took too long');
}

// POST /api/tryon, after the limiter and readJson in worker/index.mjs.
export async function tryOn(env, url, body, { json, fail }) {
  const c = checkTryOn(body);
  if (c.error) return fail(400, c.error, { field: c.field });
  const provider = providerOf(env, c.item.cat);
  if (!provider) {
    return tryOnOn(env)
      ? fail(422, 'Hats need the other AI, which is not set up yet. Try a top or a jacket.', { field: 'item' })
      : fail(503, 'Try-on with AI is not switched on yet.', { demo: true });
  }
  if (!(await takeToday(env))) return fail(429, 'So many people are trying outfits today that we hit our daily limit. Come back tomorrow.', { field: 'daily' });
  const person = { mime: c.mime, data: c.data, garment: await garment(env, url.origin, c.item) };
  const t0 = Date.now();
  try {
    const image = provider === 'self' ? await withSelf(env, c.item, person)
      : provider === 'hf' ? await withHf(env, c.item, person)
      : provider === 'fashn' ? await withFashn(env, c.item, person) : await withGemini(env, c.item, person);
    return json(200, { image, ms: Date.now() - t0, provider });
  } catch (err) {
    if (err instanceof FreeError) {
      // The account's free GPU time is used up (or the demo is down): the page shows its preview.
      console.error(`tryon ${c.item.id}: hf ${err.kind}: ${err.message}`);
      return fail(503, err.kind === 'quota' ? 'The free AI is used up for today. Showing a preview instead.' : 'The AI is busy right now. Showing a preview instead.', { demo: true, used: true, quota: err.kind === 'quota' });
    }
    if (err instanceof SelfDown) {
      console.error(`tryon ${c.item.id}: ${err.message}`);
      return fail(503, 'The try-on AI is resting right now. Showing a preview instead.', { demo: true });
    }
    console.error(`tryon ${c.item.id}: ${err?.message || err}`);
    return fail(502, 'The AI could not change the outfit on this photo. Try again, facing the camera in good light.');
  }
}
