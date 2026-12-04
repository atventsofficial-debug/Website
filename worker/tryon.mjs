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
// With neither, the answer is 503 with { demo: true }, and the page shows its own preview.
//
// Costs money per photo, so: TRYON_LIMIT (wrangler.jsonc) per visitor per minute, and a cap per
// day for the whole site (TRYON_DAILY, default 300), counted in the order book.
import { outfit, tryOnPrompt, imgOf } from '../js/outfits.js';
import { db } from './orders.mjs';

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
  if (cat === 'hat') return gemini ? 'gemini' : '';
  if (pick === 'fashn' && fashn) return 'fashn';
  if (pick === 'gemini' && gemini) return 'gemini';
  return gemini ? 'gemini' : fashn ? 'fashn' : '';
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
async function takeToday(env, now = Date.now(), { table = 'tryon_days', cap: capVar = 'TRYON_DAILY', fallback = DAILY } = {}) {
  const d = await db(env).catch(() => null);
  if (!d) return true;
  const cap = Math.max(0, Number(env[capVar] ?? fallback) || fallback);
  const day = new Date(now + 7 * 3600e3).toISOString().slice(0, 10);   // Jakarta's day
  await d.prepare(`CREATE TABLE IF NOT EXISTS ${table} (day TEXT PRIMARY KEY, n INTEGER NOT NULL)`).run();
  const row = await d.prepare(`INSERT INTO ${table} (day, n) VALUES (?1, 1)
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
    const image = provider === 'fashn' ? await withFashn(env, c.item, person) : await withGemini(env, c.item, person);
    return json(200, { image, ms: Date.now() - t0, provider });
  } catch (err) {
    console.error(`tryon ${c.item.id}: ${err?.message || err}`);
    return fail(502, 'The AI could not change the outfit on this photo. Try again, facing the camera in good light.');
  }
}

// GET /api/outfit-img?id=<piece>: a catalog piece's shop picture, from this site's own address,
// so the live try-on (js/tryon-live.js) can take its white background out (the shops' servers
// don't let another site's page read the pixels). Only pieces in the catalog; cached a day.
export async function outfitImg(url, ctx) {
  const o = outfit(String(url.searchParams.get('id') || ''));
  if (!o?.img) return new Response('Not found', { status: 404 });
  const cache = globalThis.caches?.default;
  const key = new Request(`${url.origin}/api/outfit-img?id=${encodeURIComponent(o.id)}`);
  const hit = cache && await cache.match(key).catch(() => null);
  if (hit) return hit;
  const r = await fetch(imgOf(o, true));
  const type = (r.headers.get('content-type') || '').split(';')[0].trim();
  if (!r.ok || !type.startsWith('image/')) return new Response('Not found', { status: 404 });
  const res = new Response(await r.arrayBuffer(), { headers: { 'content-type': type, 'cache-control': 'public, max-age=86400' } });
  if (cache) ctx?.waitUntil?.(cache.put(key, res.clone()).catch(() => {}));
  return res;
}

// ---------------------------------------------------------------- live try-on (Decart)
//
// The same model Anywear runs: Decart's Lucy VTON redraws each camera frame with the piece on,
// over WebRTC, from the fan's browser straight to Decart. The Worker only hands out a short-lived
// client token (the DECART_API_KEY secret never reaches the page), for this site's address and
// this model only. Decart bills per second of video (US$0.02 a second, Dec 2026), so: the page
// ends a session after TRYON_LIVE_SECONDS (default 60), TRYON_LIMIT per visitor per minute, and
// TRYON_LIVE_DAILY sessions a day for the whole site (default 100).
//
//   GET  /api/tryon/live   →  { on, seconds }
//   POST /api/tryon/live   →  { apiKey, seconds, model }   (503 { demo: true } with no key)
const DECART = 'https://api.decart.ai';
export const LIVE_MODEL = 'lucy-vton-latest';
const LIVE_DAILY = 100;
export const liveOn = env => !!String(env?.DECART_API_KEY || '').trim();
export const liveSeconds = env => Math.min(300, Math.max(15, Number(env?.TRYON_LIVE_SECONDS) || 60));

export async function liveToken(env, url, { json, fail }) {
  if (!liveOn(env)) return fail(503, 'The live try-on is not switched on yet.', { demo: true });
  if (!(await takeToday(env, Date.now(), { table: 'tryon_live_days', cap: 'TRYON_LIVE_DAILY', fallback: LIVE_DAILY }))) {
    return fail(429, 'So many people are trying outfits today that we hit our daily limit. Come back tomorrow.', { field: 'daily' });
  }
  const r = await fetch(`${DECART}/v1/client/tokens`, {
    method: 'POST',
    headers: { 'X-API-KEY': String(env.DECART_API_KEY).trim(), 'content-type': 'application/json' },
    body: JSON.stringify({ expiresIn: 120, allowedModels: [LIVE_MODEL], allowedOrigins: [url.origin] }),
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok || !out.apiKey) {
    console.error(`tryon live token: ${r.status} ${JSON.stringify(out).slice(0, 200)}`);
    return fail(502, 'The live try-on did not start. Try again in a moment.');
  }
  return json(200, { apiKey: out.apiKey, seconds: liveSeconds(env), model: LIVE_MODEL });
}
