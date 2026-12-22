// The outfit page (Check your outfit): the catalog and its shop links (js/outfits.js), the looks on the runway, the
// kinds of show they are for and every piece their people wear (js/looks.js), and the headers
// that keep the page to itself. No network.
//
//   node --test test/tryon.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { OUTFITS, CATS, SHOPS, buyLink, shopPage, imgOf, outfit } from '../js/outfits.js';
import { LOOKS, STYLES, RUNWAY, styleOf, photoOf, piecesOf, genderOf, totalOf, looksFor, stylesFor, hijabOf } from '../js/looks.js';
import { EVENTS } from '../js/events.js';
import { securityHeaders } from '../scripts/security-headers.mjs';

const root = path.resolve(new URL('..', import.meta.url).pathname);

// ---------------------------------------------------------------- catalog

test('every catalog piece has the shop’s own picture, page (or a search for it) and price', () => {
  const ids = new Set();
  for (const o of OUTFITS) {
    assert.ok(!ids.has(o.id), `${o.id} twice`); ids.add(o.id);
    assert.match(o.id, /^[a-z0-9-]+$/);
    assert.ok(['m', 'f', 'u'].includes(o.g), o.id);
    assert.ok(CATS.some(c => c.id === o.cat), o.id);
    assert.ok(SHOPS[o.shop], `${o.id}: shop ${o.shop}`);
    assert.ok(o.price > 0 && o.brand && o.name, o.id);
    if (o.shop === 'blibli') {
      assert.match(o.img, /^https:\/\/www\.static-src\.com\/wcsstore\/.+\/catalog\/medium\//, o.id);
      assert.match(imgOf(o, true), /\/catalog\/full\//, o.id);
      assert.match(o.url, /^https:\/\/www\.blibli\.com\/p\/[^?#]+\/ps--[A-Z0-9-]+$/, o.id);
    } else {
      assert.equal(o.shop, 'zalora', o.id);
      assert.match(o.img, /^https:\/\/static-id\.zacdn\.com\/p\/[a-z0-9-]+\.jpg$/, o.id);
      // A piece whose page is gone searches the shop for it instead.
      if (o.url) assert.match(o.url, /^https:\/\/www\.zalora\.co\.id\/p\/[a-z0-9-]+-\d{6,8}$/, o.id);
      else assert.match(shopPage(o), /^https:\/\/www\.zalora\.co\.id\/search\?q=.+/, o.id);
    }
    assert.equal(imgOf(o), o.img, o.id);
  }
});

test('the catalog holds only the pieces the looks wear, and a look wears each once', () => {
  for (const look of LOOKS) {
    const items = look.pins.map(p => p.item);
    assert.equal(new Set(items).size, items.length, `${look.id}: a piece twice`);
  }
  // Two looks may share a piece (Backstage and Headliner wear the same loafers).
  const worn = new Set(LOOKS.flatMap(l => l.pins.map(p => p.item)));
  assert.deepEqual([...worn].sort(), OUTFITS.map(o => o.id).sort());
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

test('more looks than the runway holds, each a cut-out photo of the size the page reserves for it', () => {
  assert.ok(LOOKS.length > RUNWAY, 'more looks than one runway');
  // Each kind of show fits on the runway, so picking it walks every one of its looks.
  for (const s of STYLES) assert.ok(looksFor('all', s.id).length <= RUNWAY, `${s.id}: more looks than the runway holds`);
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

test('every piece the person wears is a dot on the photo, from the top down, and the list matches', () => {
  const below = { hijab: -1, hat: -1, outer: 0, top: 0, dress: 0, bottom: 1, acc: 1, shoes: 2 };
  for (const look of LOOKS) {
    const cats = look.pins.map(p => outfit(p.item)?.cat);
    // At least the top, the bottom and the shoes; a dress, gamis or two-piece set is both top and bottom.
    assert.ok(look.pins.length >= (cats.includes('dress') ? 2 : 3), look.id);
    for (const p of look.pins) {
      assert.ok(outfit(p.item), `${look.id}: ${p.item}`);
      assert.ok(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1, `${look.id}: ${p.item} on the photo`);
    }
    assert.ok((cats.includes('bottom') || cats.includes('dress')) && cats.includes('shoes'), `${look.id}: bottoms and shoes`);
    assert.equal(cats.at(-1), 'shoes', `${look.id}: the shoes come last`);
    // From the top down: the list never goes back up the body.
    cats.forEach((c, i) => i && assert.ok(below[c] >= below[cats[i - 1]], `${look.id}: ${look.pins[i].item} after ${look.pins[i - 1].item}`));
    const pieces = piecesOf(look);
    assert.equal(pieces.length, look.pins.length, look.id);
    pieces.forEach((p, i) => {
      assert.equal(p.pin, i + 1, look.id);
      assert.equal(p.like, !!look.pins[i].like, look.id);
    });
    // The pieces suit the person in the photo.
    const g = genderOf(look);
    assert.ok(pieces.every(p => p.o.g === 'u' || p.o.g === g), `${look.id}: pieces for ${g}`);
  }
});

// ---------------------------------------------------------------- kinds of show

test('every look is for a kind of show, and every kind of show has a few looks', () => {
  const ids = STYLES.map(s => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const look of LOOKS) assert.ok(styleOf(look.style), `${look.id}: style ${look.style}`);
  assert.equal(styleOf('nope'), null);
  // A style with no look would be a tile that shows nothing; one look is no choice.
  for (const s of STYLES) assert.ok(looksFor('all', s.id).length >= 3, s.id);
});

test('every concert names a kind of show; films and fights do not', () => {
  for (const e of EVENTS) {
    if (e.type) assert.equal(e.style, undefined, e.id);
    else assert.ok(styleOf(e.style), `${e.id}: style ${e.style}`);
  }
});

test('the filters pick looks by who and kind of show, and offer only kinds that have a look', () => {
  assert.deepEqual(looksFor(), LOOKS);
  const rock = looksFor('all', 'rock');
  assert.ok(rock.length >= 3 && rock.every(l => l.style === 'rock'));
  const men = looksFor('m');
  assert.ok(men.length && men.every(l => genderOf(l) === 'm'));
  assert.deepEqual(looksFor('m', 'rock'), rock.filter(l => genderOf(l) === 'm'));
  // The looks with a hijab are women's looks, in among the others, for several kinds of show.
  const hijab = LOOKS.filter(hijabOf);
  assert.ok(hijab.length >= 3);
  assert.ok(hijab.every(l => genderOf(l) === 'f' && looksFor('f').includes(l)));
  assert.ok(new Set(hijab.map(l => l.style)).size >= 3, 'looks with a hijab for several kinds of show');
  for (const g of ['all', 'f', 'm']) {
    const offered = stylesFor(g);
    assert.ok(offered.every(s => looksFor(g, s.id).length), g);
    assert.deepEqual(offered.map(s => s.id), STYLES.map(s => s.id).filter(id => looksFor(g, id).length), g);
  }
  // With every style on, the first runway's worth mixes the kinds of show.
  assert.ok(new Set(LOOKS.slice(0, RUNWAY).map(l => l.style)).size >= 3);
});

test('a look comes to the sum of its pieces', () => {
  for (const look of LOOKS) assert.equal(totalOf(look), piecesOf(look).reduce((n, p) => n + p.o.price, 0), look.id);
});

// ---------------------------------------------------------------- headers

test('the page asks for no camera, microphone or outside try-on service', () => {
  const h = securityHeaders(root, true);
  assert.match(h['permissions-policy'], /camera=\(\)/);
  assert.match(h['permissions-policy'], /microphone=\(\)/);
  assert.doesNotMatch(h['content-security-policy'], /decart|hf\.space|fashn|generativelanguage/);
});

// ---------------------------------------------------------------- the page script

test('the outfit page calls only functions it declares or imports', () => {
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

test('a thing to bring goes through the first shop with an Involve Asia link, Shopee first', async () => {
  const { GEAR, shopeeHref, shopOf } = await import('../js/gear.js');
  const g = GEAR[0], opts = { sub: 'g-abc', src: 'ig' };
  assert.equal(shopeeHref(g, {}, opts), g.url);
  assert.match(g.url, /^https:\/\/shopee\.co\.id\/product\/\d+\/\d+$/);
  const viaBlibli = new URL(shopeeHref(g, { shopee: '', blibli: 'https://invl.me/x?aff_sub={sub}&aff_sub2={src}&aff_sub4={item}&url={url}' }, opts));
  assert.equal(viaBlibli.host, 'invl.me');
  assert.equal(viaBlibli.searchParams.get('aff_sub'), 'g-abc');
  assert.equal(viaBlibli.searchParams.get('aff_sub4'), g.id);
  assert.match(viaBlibli.searchParams.get('url'), /^https:\/\/www\.blibli\.com\/cari\//);
  assert.equal(shopOf(g, { blibli: 'x' }), 'Blibli');
  const viaShopee = new URL(shopeeHref(g, { shopee: 'https://invl.me/s?aff_sub={sub}&url={url}', blibli: 'https://invl.me/x?url={url}' }, opts));
  assert.equal(viaShopee.pathname, '/s');
  assert.equal(viaShopee.searchParams.get('url'), g.url);
});
