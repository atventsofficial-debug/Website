import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { sizeFor, stylingFor, checkBody, isNeutral } from '../js/outfit-fit.js';
import { OUTFITS, outfit } from '../js/outfits.js';
import { MODELS, posesOf, modelUrl } from '../js/outfit-3d.js';
import { securityHeaders } from '../scripts/security-headers.mjs';

const tee = { id: 't', cat: 'top', name: 'Tee' };

test('size: by weight, then height, then fit', () => {
  assert.equal(sizeFor(tee, { g: 'm', height: 170, weight: 64 }).size, 'M');
  assert.equal(sizeFor(tee, { g: 'm', height: 170, weight: 50 }).size, 'S');
  assert.equal(sizeFor(tee, { g: 'm', height: 190, weight: 60 }).size, 'L');
  assert.equal(sizeFor(tee, { g: 'm', height: 170, weight: 64, fit: 'loose' }).size, 'L');
  assert.equal(sizeFor(tee, { g: 'm', height: 175, weight: 140, fit: 'loose' }).size, 'XXL');
  assert.equal(sizeFor(tee, { g: 'f', height: 158, weight: 48 }).size, 'S');
  assert.equal(sizeFor(tee, { g: 'f', height: 150, weight: 40 }).size, 'XS');
  assert.equal(sizeFor({ id: 'x-leather', cat: 'outer', name: 'Leather jacket' }, { g: 'm', height: 170, weight: 64 }).size, 'M');
  assert.equal(sizeFor({ id: 'cap', cat: 'hat' }).size, 'One size');
  assert.equal(sizeFor(tee, { g: 'm', height: 20, weight: 64 }).field, 'height');
  assert.equal(checkBody({ height: 170, weight: 10 }).field, 'weight');
});

test('styling: one piece of each other kind, for the fan, never the piece itself', () => {
  for (const o of OUTFITS) {
    for (const g of ['m', 'f']) {
      const list = stylingFor(o, OUTFITS, { g });
      assert.ok(list.length <= 3);
      assert.ok(!list.some(p => p.id === o.id));
      assert.ok(list.every(p => p.g === 'u' || p.g === g));
      assert.ok(list.every(p => p.cat !== o.cat));
    }
  }
  const jacket = OUTFITS.find(o => o.cat === 'outer' && o.g !== 'f');
  const kinds = stylingFor(jacket, OUTFITS, { g: 'm' }).map(p => p.cat);
  assert.ok(kinds.includes('top') && kinds.includes('hat'));
  assert.equal(isNeutral({ color: 'Black / white' }), true);
});

test('3D models: only catalog pieces, files named by pose, every file there', () => {
  for (const id of Object.keys(MODELS)) {
    assert.ok(outfit(id), id);
    for (const pose of posesOf(id)) {
      const file = new URL(`../${modelUrl(id, pose)}`, import.meta.url);
      assert.ok(fs.existsSync(file), `${id} ${pose}`);
      assert.ok(fs.statSync(file).size < 600 * 1024, `${id} ${pose} is packed`);
    }
  }
  assert.equal(modelUrl('adidas-satin-sst'), 'assets/outfit3d/adidas-satin-sst.glb');
  assert.equal(modelUrl('nope'), '');
  assert.deepEqual(posesOf('nope'), []);
});

test('model photos: the shop set by number, only on numbered pictures', async () => {
  const { modelShots } = await import('../js/outfits.js');
  const o = outfit('mango-quilted-leather');
  assert.deepEqual(modelShots(o).map(u => u.slice(-6)), ['-1.jpg', '-2.jpg', '-4.jpg', '-5.jpg']);
  assert.deepEqual(modelShots({ img: 'https://x/a.webp', on: [1] }), []);
  for (const p of OUTFITS.filter(x => x.on)) assert.ok(modelShots(p).length === p.on.length, p.id);
});

test('the CSP lets the 3D viewer decode its models, and still no eval', () => {
  const csp = securityHeaders('.', true)['content-security-policy'];
  const dir = name => csp.split('; ').find(d => d.startsWith(name + ' ')) || '';
  assert.ok(dir('script-src').includes("'wasm-unsafe-eval'"));
  assert.ok(!/'unsafe-eval'/.test(dir('script-src')));
  assert.ok(dir('connect-src').split(' ').includes('blob:'));
});
