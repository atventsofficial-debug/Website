// The try-on page: the catalog and its shop links (js/outfits.js), the six looks on the runway
// (js/looks.js), and the headers that keep the page to itself. No network.
//
//   node --test test/tryon.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { OUTFITS, CATS, SHOPS, catsFor, outfitsFor, buyLink, shopPage, imgOf, outfit } from '../js/outfits.js';
import { LOOKS, photoOf, turnOf, piecesOf, genderOf } from '../js/looks.js';
import { securityHeaders } from '../scripts/security-headers.mjs';

const root = path.resolve(new URL('..', import.meta.url).pathname);

// ---------------------------------------------------------------- catalog

test('every catalog piece has the shop’s own picture, page and price', () => {
  const ids = new Set();
  for (const o of OUTFITS) {
    assert.ok(!ids.has(o.id), `${o.id} twice`); ids.add(o.id);
    assert.match(o.id, /^[a-z0-9-]+$/);
    assert.ok(['m', 'f', 'u'].includes(o.g), o.id);
    assert.ok(CATS.some(c => c.id === o.cat && c.id !== 'all'), o.id);
    assert.ok(SHOPS[o.shop], `${o.id}: shop ${o.shop}`);
    assert.ok(o.price > 0 && o.brand && o.name, o.id);
    if (o.shop === 'blibli') {
      assert.match(o.img, /^https:\/\/www\.static-src\.com\/wcsstore\/.+\/catalog\/medium\//, o.id);
      assert.match(imgOf(o, true), /\/catalog\/full\//, o.id);
      assert.match(o.url, /^https:\/\/www\.blibli\.com\/p\/[^?#]+\/ps--[A-Z0-9-]+$/, o.id);
    } else {
      assert.equal(o.shop, 'zalora', o.id);
      assert.match(o.img, /^https:\/\/static-id\.zacdn\.com\/p\/[a-z0-9-]+\.jpg$/, o.id);
      assert.match(o.url, /^https:\/\/www\.zalora\.co\.id\/p\/[a-z0-9-]+-\d{6,8}$/, o.id);
    }
    assert.equal(imgOf(o), o.img, o.id);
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

// ---------------------------------------------------------------- the looks

// The width and height a WebP file says it is (VP8, VP8L or VP8X).
function webpSize(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.toString('latin1', 0, 4), 'RIFF');
  assert.equal(b.toString('latin1', 8, 12), 'WEBP');
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test('six looks, each a cut-out photo of the size the page reserves for it', () => {
  assert.equal(LOOKS.length, 6);
  const ids = new Set();
  for (const look of LOOKS) {
    assert.ok(!ids.has(look.id), `${look.id} twice`); ids.add(look.id);
    assert.match(look.id, /^[a-z0-9-]+$/);
    assert.ok(look.name, look.id);
    const file = path.join(root, photoOf(look));
    assert.ok(fs.existsSync(file), photoOf(look));
    assert.ok(fs.statSync(file).size < 120 * 1024, `${look.id} stays small`);
    assert.deepEqual(webpSize(file), look.size, `${look.id}: size on the page matches the file`);
  }
});

test('Turn around: each look with a turn has a front and a back photo, all one size', () => {
  const turning = LOOKS.filter(l => l.turn);
  assert.equal(turning.length, LOOKS.length, 'every look can turn');
  for (const look of turning) {
    const { size, sides } = look.turn;
    assert.equal(sides[0], 'front', `${look.id}: starts from the front`);
    assert.ok(sides.includes('back'), `${look.id}: has a back photo`);
    for (const side of sides) {
      assert.ok(['front', 'side', 'back'].includes(side), `${look.id}: ${side}`);
      const file = path.join(root, turnOf(look, side));
      assert.ok(fs.existsSync(file), `${look.id}: ${side} photo is there`);
      assert.deepEqual(webpSize(file), size, `${look.id}: ${side} photo is ${size.join('×')}`);
    }
  }
});

test('every dot sits on the photo and names a catalog piece, and the pieces never repeat', () => {
  for (const look of LOOKS) {
    assert.ok(look.pins.length >= 1, look.id);
    for (const p of look.pins) {
      assert.ok(outfit(p.item), `${look.id}: ${p.item}`);
      assert.ok(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1, `${look.id}: ${p.item} on the photo`);
    }
    for (const id of look.with || []) assert.ok(outfit(id), `${look.id}: ${id}`);
    const pieces = piecesOf(look);
    assert.equal(pieces.length, look.pins.length + (look.with || []).length, look.id);
    assert.equal(new Set(pieces.map(p => p.o.id)).size, pieces.length, `${look.id}: a piece twice`);
    // The pieces in the photo come first, numbered like their dots; the rest carry no number.
    pieces.forEach((p, i) => assert.equal(p.pin, i < look.pins.length ? i + 1 : 0, look.id));
    // What goes with it suits the person in the photo.
    const g = genderOf(look);
    assert.ok(pieces.every(p => p.o.g === 'u' || p.o.g === g), `${look.id}: pieces for ${g}`);
  }
});

// ---------------------------------------------------------------- headers

test('the page asks for no camera, microphone or outside try-on service', () => {
  const h = securityHeaders(root, true);
  assert.match(h['permissions-policy'], /camera=\(\)/);
  assert.match(h['permissions-policy'], /microphone=\(\)/);
  assert.doesNotMatch(h['content-security-policy'], /decart|hf\.space|fashn|generativelanguage/);
});

// ---------------------------------------------------------------- the page script

test('the try-on page calls only functions it declares or imports', () => {
  const src = fs.readFileSync(path.join(root, 'js/tryon.js'), 'utf8');
  const known = new Set();
  for (const [, names] of src.matchAll(/^import \{([^}]+)\}/gm)) names.split(',').forEach(n => known.add(n.trim()));
  for (const [, n] of src.matchAll(/\bfunction (\w+)\s*\(/g)) known.add(n);
  for (const [, n] of src.matchAll(/\bconst (\w+) = (?:\([^)]*\)|\w+) =>/g)) known.add(n);
  // A call standing on its own line, like `paint();`, is one of the page's own steps.
  const calls = [...src.matchAll(/^\s+(?:return |if \([^)]*\) )?([a-z]\w*)\([^()]*\);/gm)].map(m => m[1]);
  assert.ok(calls.length > 10);
  const missing = [...new Set(calls)].filter(n => !known.has(n) && !['clearTimeout', 'setTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'fetch'].includes(n));
  assert.deepEqual(missing, []);
});
