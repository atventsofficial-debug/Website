// The outfit try-on: the catalog and its shop links (js/outfits.js), and POST /api/tryon in the
// Worker (worker/tryon.mjs) with Gemini and FASHN played by stand-ins and D1 by SQLite in
// memory. No network.
//
//   node --test test/tryon.test.mjs
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { writeWorkerCatalog } from '../scripts/worker-catalog.mjs';
import { OUTFITS, CATS, SHOPS, catsFor, outfitsFor, buyLink, shopPage, tryOnPrompt, imgOf } from '../js/outfits.js';
import { securityHeaders } from '../scripts/security-headers.mjs';

const root = path.resolve(new URL('..', import.meta.url).pathname);
writeWorkerCatalog(root);
const { default: worker } = await import('../worker/index.mjs');
const { checkTryOn, providerOf, MAX_PHOTO, DEFAULT_MODEL, withSelf, SelfDown } = await import('../worker/tryon.mjs');

const ORIGIN = 'https://atvents.com';
const PHOTO = `data:image/jpeg;base64,${'A'.repeat(4000)}`;

function fakeD1() {
  const db = new DatabaseSync(':memory:');
  const stmt = (sql, args = []) => ({
    sql, args,
    bind: (...a) => stmt(sql, a),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
  });
  return { prepare: sql => stmt(sql), batch: async l => Promise.all(l.map(s => s.run())) };
}
// The site's own files: the garment pictures, as Cloudflare serves them.
const ASSETS = { fetch: async req => {
  const p = new URL(req.url).pathname;
  const file = path.join(root, p);
  return p.startsWith('/assets/outfit/') && fs.existsSync(file) ? new Response(fs.readFileSync(file)) : new Response('nf', { status: 404 });
} };
const env = (more = {}) => ({ ASSETS, ...more });

const realFetch = globalThis.fetch, realError = console.error;
let calls, answer;
beforeEach(() => {
  calls = [];
  answer = null;
  console.error = () => {};
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url?.url || url);
    // The shop's product picture, which the Worker fetches itself (not counted as a call).
    if (u.startsWith('https://www.static-src.com/') || u.startsWith('https://static-id.zacdn.com/')) return new Response(new Uint8Array(3000).fill(7), { headers: { 'content-type': 'image/webp' } });
    calls.push({ url: u, init, body: init.body ? JSON.parse(init.body) : null });
    if (answer) return answer(u, init);
    if (u.startsWith('https://generativelanguage.googleapis.com/')) {
      return Response.json({ candidates: [{ content: { parts: [{ text: 'here' }, { inlineData: { mimeType: 'image/png', data: 'UkVTVUxU' } }] } }] });
    }
    if (u === 'https://api.fashn.ai/v1/run') return Response.json({ id: 'pred-1', error: null });
    if (u.startsWith('https://api.fashn.ai/v1/status/')) return Response.json({ id: 'pred-1', status: 'completed', output: ['data:image/jpeg;base64,RkFTSE4='] });
    return new Response('no', { status: 599 });
  };
});
afterEach(() => { globalThis.fetch = realFetch; console.error = realError; });

const post = (body, e = env(), headers = {}) => worker.fetch(new Request(`${ORIGIN}/api/tryon`, {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
}), e, {});

// ---------------------------------------------------------------- catalog

test('every catalog piece has its picture, a shop and words for the AI', () => {
  const ids = new Set();
  for (const o of OUTFITS) {
    assert.ok(!ids.has(o.id), `${o.id} twice`); ids.add(o.id);
    assert.match(o.id, /^[a-z0-9-]+$/);
    assert.ok(['m', 'f', 'u'].includes(o.g), o.id);
    assert.ok(CATS.some(c => c.id === o.cat && c.id !== 'all'), o.id);
    assert.ok(SHOPS[o.shop], `${o.id}: shop ${o.shop}`);
    assert.ok(o.wear && o.wear.length > 10, o.id);
    if (o.img) {
      // A real product: the shop's own picture and page, and its price.
      if (o.shop === 'blibli') {
        assert.match(o.img, /^https:\/\/www\.static-src\.com\/wcsstore\/.+\/catalog\/medium\//, o.id);
        assert.match(imgOf(o, true), /\/catalog\/full\//, o.id);
        assert.match(o.url, /^https:\/\/www\.blibli\.com\/p\/[^?#]+\/ps--[A-Z0-9-]+$/, o.id);
      } else {
        assert.equal(o.shop, 'zalora', o.id);
        assert.match(o.img, /^https:\/\/static-id\.zacdn\.com\/p\/[a-z0-9-]+\.jpg$/, o.id);
        assert.match(o.url, /^https:\/\/www\.zalora\.co\.id\/p\/[a-z0-9-]+-\d{6,8}$/, o.id);
      }
      assert.ok(o.price > 0 && o.brand, o.id);
    } else {
      assert.ok(fs.existsSync(path.join(root, 'assets/outfit', `${o.id}.jpg`)), `${o.id}.jpg`);
    }
  }
});

test('Men and Women each see their own pieces and the ones for both, in every category', () => {
  for (const g of ['m', 'f']) {
    const all = outfitsFor(g);
    assert.ok(all.every(o => o.g === g || o.g === 'u'));
    for (const c of catsFor(g).filter(c => c.id !== 'all')) assert.ok(outfitsFor(g, c.id).length >= 2, `${g} ${c.id}`);
    assert.ok(all.every(o => catsFor(g).some(c => c.id === o.cat)), `${g}: every piece has a category`);
  }
  assert.ok(!outfitsFor('m').some(o => o.g === 'f'));
});

test('the Shop button goes through the affiliate deeplink when there is one, else straight to the shop', () => {
  const o = { id: 'x', shop: 'zalora', q: 'jaket kulit', name: 'Jacket' };
  const page = shopPage(o);
  assert.match(page, /^https:\/\/www\.zalora\.co\.id\/search\?q=/);
  assert.equal(buyLink(o), page);
  const link = buyLink(o, { links: { zalora: 'https://invl.me/abc?aff_sub={sub}&aff_sub2={src}&aff_sub4={item}&url={url}' }, sub: 'o-xyz', src: 'ig' });
  const u = new URL(link);
  assert.equal(u.searchParams.get('url'), page);
  assert.equal(u.searchParams.get('aff_sub'), 'o-xyz');
  assert.equal(u.searchParams.get('aff_sub2'), 'ig');
  assert.equal(u.searchParams.get('aff_sub4'), o.id);
  // A real product page, once there is one, wins over the search.
  assert.equal(shopPage({ ...o, url: 'https://www.zalora.co.id/p/x-123' }), 'https://www.zalora.co.id/p/x-123');
});

test('the prompt names the garment and keeps the person as they are', () => {
  const hat = OUTFITS.find(o => o.cat === 'hat');
  assert.match(tryOnPrompt(hat), /hat .* head/);
  const top = OUTFITS.find(o => o.cat === 'top');
  assert.ok(tryOnPrompt(top).includes(top.wear));
  assert.match(tryOnPrompt(top), /same face/);
});

test('the page may use the camera, on this site only', () => {
  const h = securityHeaders(root, true);
  assert.match(h['permissions-policy'], /camera=\(self( "https:\/\/anywear\.decart\.ai")?\)/);
  assert.match(h['permissions-policy'], /microphone=\(\)/);
});

// ---------------------------------------------------------------- the Worker

test('what the page sends is checked before anything costs money', () => {
  assert.equal(checkTryOn({ item: 'nope', photo: PHOTO }).field, 'item');
  assert.equal(checkTryOn({ item: 'stussy-crown-tee', photo: 'data:text/html;base64,AAAA' }).field, 'photo');
  assert.equal(checkTryOn({ item: 'stussy-crown-tee', photo: 'data:image/jpeg;base64,AAAA' }).field, 'photo');
  assert.equal(checkTryOn({ item: 'stussy-crown-tee', photo: `data:image/jpeg;base64,${'A'.repeat(MAX_PHOTO)}` }).field, 'photo');
  const ok = checkTryOn({ item: 'stussy-crown-tee', photo: PHOTO });
  assert.equal(ok.item.id, 'stussy-crown-tee');
  assert.equal(ok.mime, 'image/jpeg');
});

test('which AI: Gemini when its key is set, FASHN for tops when picked, hats only with Gemini', () => {
  assert.equal(providerOf({}), '');
  assert.equal(providerOf({ GEMINI_API_KEY: 'g' }), 'gemini');
  assert.equal(providerOf({ FASHN_API_KEY: 'f' }), 'fashn');
  assert.equal(providerOf({ FASHN_API_KEY: 'f' }, 'hat'), '');
  assert.equal(providerOf({ GEMINI_API_KEY: 'g', FASHN_API_KEY: 'f', TRYON_PROVIDER: 'fashn' }), 'fashn');
  assert.equal(providerOf({ GEMINI_API_KEY: 'g', FASHN_API_KEY: 'f', TRYON_PROVIDER: 'fashn' }, 'hat'), 'gemini');
});

test('with no AI key the page is told to show its own preview, and nothing is called', async () => {
  const r = await post({ item: 'stussy-crown-tee', photo: PHOTO });
  assert.equal(r.status, 503);
  assert.equal((await r.json()).demo, true);
  assert.equal(calls.length, 0);
});

test('Gemini gets the prompt, the photo and the garment, and its picture comes back', async () => {
  const r = await post({ item: 'newera-yankees-red', photo: PHOTO }, env({ GEMINI_API_KEY: ' gk ' }));
  assert.equal(r.status, 200);
  const out = await r.json();
  assert.equal(out.image, 'data:image/png;base64,UkVTVUxU');
  assert.equal(out.provider, 'gemini');
  const c = calls[0];
  assert.equal(c.url, `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent`);
  assert.equal(c.init.headers['x-goog-api-key'], 'gk');
  const parts = c.body.contents[0].parts;
  assert.match(parts[0].text, /baseball cap/);
  assert.equal(parts[1].inline_data.data, 'A'.repeat(4000));
  assert.ok(parts[2].inline_data.data.length > 1000, 'the garment picture');
  assert.deepEqual(c.body.generationConfig.responseModalities, ['IMAGE']);
  assert.equal(r.headers.get('cache-control'), 'no-store');
});

test('FASHN runs and is asked until the picture is ready', async () => {
  const r = await post({ item: 'cardinal-classic-leather', photo: PHOTO }, env({ FASHN_API_KEY: 'fk' }));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).image, 'data:image/jpeg;base64,RkFTSE4=');
  assert.equal(calls[0].init.headers.authorization, 'Bearer fk');
  assert.equal(calls[0].body.model_name, 'tryon-v1.6');
  assert.match(calls[0].body.inputs.model_image, /^data:image\/jpeg;base64,/);
  assert.equal(calls[0].body.inputs.return_base64, true);
  assert.match(calls[1].url, /\/v1\/status\/pred-1$/);
});

test('a hat with only FASHN set is refused, not sent', async () => {
  const r = await post({ item: 'newera-yankees-red', photo: PHOTO }, env({ FASHN_API_KEY: 'fk' }));
  assert.equal(r.status, 422);
  assert.equal(calls.length, 0);
});

test('an AI that fails or sends no picture gives a plain 502', async () => {
  answer = () => Response.json({ error: { message: 'quota' } }, { status: 429 });
  let r = await post({ item: 'stussy-crown-tee', photo: PHOTO }, env({ GEMINI_API_KEY: 'g' }));
  assert.equal(r.status, 502);
  answer = () => Response.json({ candidates: [{ finishReason: 'SAFETY', content: { parts: [] } }] });
  r = await post({ item: 'stussy-crown-tee', photo: PHOTO }, env({ GEMINI_API_KEY: 'g' }));
  assert.equal(r.status, 502);
  assert.doesNotMatch(JSON.stringify(await r.json()), /SAFETY|quota/);
});

test('the daily cap stops the AI calls for the day', async () => {
  const DB = fakeD1();
  const e = env({ GEMINI_API_KEY: 'g', DB, TRYON_DAILY: '2' });
  assert.equal((await post({ item: 'stussy-crown-tee', photo: PHOTO }, e)).status, 200);
  assert.equal((await post({ item: 'stussy-crown-tee', photo: PHOTO }, e)).status, 200);
  const r = await post({ item: 'stussy-crown-tee', photo: PHOTO }, e);
  assert.equal(r.status, 429);
  assert.equal((await r.json()).field, 'daily');
  assert.equal(calls.length, 2);
});

test('the limiter, the method and the body are checked', async () => {
  const limited = env({ GEMINI_API_KEY: 'g', TRYON_LIMIT: { limit: async () => ({ success: false }) } });
  assert.equal((await post({ item: 'stussy-crown-tee', photo: PHOTO }, limited)).status, 429);
  const get = await worker.fetch(new Request(`${ORIGIN}/api/tryon`), env(), {});
  assert.equal(get.status, 405);
  const big = await post({ item: 'stussy-crown-tee', photo: `data:image/jpeg;base64,${'A'.repeat(MAX_PHOTO + 2000)}` }, env({ GEMINI_API_KEY: 'g' }));
  assert.equal(big.status, 413);
  const bad = await post({ item: 'nope', photo: PHOTO }, env({ GEMINI_API_KEY: 'g' }));
  assert.equal(bad.status, 400);
  assert.equal(calls.length, 0);
});

test('our own try-on server comes first, never for hats, and says when it is off', async () => {
  const env = { TRYON_SELF_URL: 'https://tryon.example.com/', TRYON_SELF_KEY: 'k', FASHN_API_KEY: 'f' };
  assert.equal(providerOf(env), 'self');
  assert.equal(providerOf(env, 'hat'), '');
  assert.equal(providerOf({ TRYON_SELF_URL: 'https://x' }), '');           // no key: not used
  assert.equal(providerOf({ ...env, TRYON_PROVIDER: 'fashn' }), 'fashn');
  const person = { mime: 'image/jpeg', data: 'AAAA', garment: { mime: 'image/png', data: 'BBBB' } };
  const o = { cat: 'outer', img: 'https://shop/x.jpg', flat: true };
  let seen;
  const ok = async (url, init) => { seen = { url, init, body: JSON.parse(init.body) }; return new Response(JSON.stringify({ image: 'data:image/jpeg;base64,ZZZ', ms: 9 }), { status: 200 }); };
  assert.equal(await withSelf(env, o, person, ok), 'data:image/jpeg;base64,ZZZ');
  assert.equal(seen.url, 'https://tryon.example.com/tryon');
  assert.equal(seen.init.headers.authorization, 'Bearer k');
  assert.deepEqual([seen.body.category, seen.body.flat, seen.body.person.slice(0, 23), seen.body.garment.slice(0, 22)],
    ['tops', true, 'data:image/jpeg;base64,', 'data:image/png;base64,']);
  await assert.rejects(withSelf(env, o, person, async () => new Response('', { status: 530 })), SelfDown);
  await assert.rejects(withSelf(env, o, person, async () => { throw new TypeError('fetch failed'); }), SelfDown);
  await assert.rejects(withSelf(env, o, person, async () => new Response('{"error":"Wrong key."}', { status: 401 })), e => !(e instanceof SelfDown));
});

test('a free Hugging Face token runs FASHN 1.5 on that account, with the token on every call', async () => {
  const { withHf } = await import('../worker/tryon.mjs');
  const { FreeError } = await import('../js/tryon-free.js');
  assert.equal(providerOf({ HF_TOKEN: 'hf_x', FASHN_API_KEY: 'f' }), 'hf');
  assert.equal(providerOf({ HF_TOKEN: 'hf_x', TRYON_SELF_URL: 'https://s', TRYON_SELF_KEY: 'k' }), 'self');
  assert.equal(providerOf({ HF_TOKEN: 'hf_x' }, 'hat'), '');
  const person = { mime: 'image/jpeg', data: 'AAAA', garment: { mime: 'image/png', data: 'BBBB' } };
  const calls = [];
  const fetchFn = async (url, init = {}) => {
    calls.push({ url, auth: init.headers?.authorization, body: init.body && JSON.parse(init.body) });
    if (url.endsWith('/call/try_on')) return new Response(JSON.stringify({ event_id: 'e1' }));
    if (url.endsWith('/call/try_on/e1')) return new Response('event: complete\ndata: [{"url":"https://space/file=o.png"}]\n');
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } });
  };
  const img = await withHf({ HF_TOKEN: ' hf_x ' }, { cat: 'outer', img: 'x', flat: true }, person, fetchFn);
  assert.equal(img, 'data:image/png;base64,AQID');
  assert.deepEqual(calls.map(c => c.auth), ['Bearer hf_x', 'Bearer hf_x', 'Bearer hf_x']);
  assert.equal(calls[0].body.data[1].url, 'data:image/png;base64,BBBB');
  const quota = async url => url.endsWith('/call/try_on') ? new Response('{"event_id":"e2"}') : new Response('event: error\ndata: "You have exceeded your GPU quota"\n');
  await assert.rejects(withHf({ HF_TOKEN: 'hf_x' }, { cat: 'top' }, person, quota), e => e instanceof FreeError && e.kind === 'quota');
});
