import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { sizeFor, sizesOf, checkBody } from '../js/outfit-fit.js';
import { outfit } from '../js/outfits.js';
import { MODELS, has3d, modelUrl } from '../js/outfit-3d.js';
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

test('the size chips: the ladder for the person, one size for hats, and the finder’s answer is on it', () => {
  assert.deepEqual(sizesOf({ cat: 'hat' }), ['One size']);
  const men = sizesOf(tee, 'm'), women = sizesOf(tee, 'f');
  assert.ok(men.length >= 4 && women.length >= 4);
  assert.ok(women.includes('XS'));
  for (const [g, body] of [['m', { height: 170, weight: 64 }], ['f', { height: 150, weight: 40 }], ['m', { height: 175, weight: 140, fit: 'loose' }]]) {
    assert.ok(sizesOf(tee, g).includes(sizeFor(tee, { g, ...body }).size), `${g} ${JSON.stringify(body)}`);
  }
});

test('3D models: only catalog pieces, every file there and packed', () => {
  assert.ok(MODELS.size > 0);
  for (const id of MODELS) {
    assert.ok(outfit(id), id);
    assert.ok(has3d(id), id);
    const file = new URL(`../${modelUrl(id)}`, import.meta.url);
    assert.ok(fs.existsSync(file), id);
    assert.ok(fs.statSync(file).size < 600 * 1024, `${id} is packed`);
  }
  assert.equal(modelUrl('adidas-satin-sst'), 'assets/outfit3d/adidas-satin-sst.glb');
  assert.equal(modelUrl('nope'), '');
  assert.equal(has3d('nope'), false);
  // No model file left behind that the page never asks for.
  const files = fs.readdirSync(new URL('../assets/outfit3d/', import.meta.url)).filter(f => f.endsWith('.glb'));
  assert.deepEqual(files.map(f => f.slice(0, -4)).sort(), [...MODELS].sort());
});

test('the CSP lets the 3D viewer decode its models, and still no eval', () => {
  const csp = securityHeaders('.', true)['content-security-policy'];
  const dir = name => csp.split('; ').find(d => d.startsWith(name + ' ')) || '';
  assert.ok(dir('script-src').includes("'wasm-unsafe-eval'"));
  assert.ok(!/'unsafe-eval'/.test(dir('script-src')));
  assert.ok(dir('connect-src').split(' ').includes('blob:'));
});
