import test from 'node:test';
import assert from 'node:assert/strict';
import { sizeFor, sizesOf, checkBody, bodySized } from '../js/outfit-fit.js';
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
  assert.equal(sizeFor({ id: 'pashmina', cat: 'hijab' }, { g: 'f' }).size, 'One size');
  assert.equal(sizeFor(tee, { g: 'm', height: 20, weight: 64 }).field, 'height');
  assert.equal(checkBody({ height: 170, weight: 10 }).field, 'weight');
});

test('the size chips: the ladder for the person, one size for hats, and the finder’s answer is on it', () => {
  assert.deepEqual(sizesOf({ cat: 'hat' }), ['One size']);
  assert.deepEqual(sizesOf({ cat: 'hijab' }, 'f'), ['One size']);
  const men = sizesOf(tee, 'm'), women = sizesOf(tee, 'f');
  assert.ok(men.length >= 4 && women.length >= 4);
  assert.ok(women.includes('XS'));
  for (const [g, body] of [['m', { height: 170, weight: 64 }], ['f', { height: 150, weight: 40 }], ['m', { height: 175, weight: 140, fit: 'loose' }]]) {
    assert.ok(sizesOf(tee, g).includes(sizeFor(tee, { g, ...body }).size), `${g} ${JSON.stringify(body)}`);
  }
});

test('shoes go by EU size, belts and socks by the shop’s own chart, and the finder answers only for clothes', () => {
  const shoe = { cat: 'shoes' }, belt = { cat: 'acc' };
  assert.deepEqual(sizesOf(shoe, 'f').slice(0, 2), ['36', '37']);
  assert.ok(sizesOf(shoe, 'm').includes('43'));
  assert.deepEqual(sizesOf(belt, 'm'), []);
  assert.ok(bodySized({ cat: 'bottom' }) && !bodySized(shoe) && !bodySized(belt));
  assert.ok(sizeFor(shoe, { g: 'f', height: 160, weight: 50 }).error);
  assert.equal(sizeFor({ cat: 'bottom' }, { g: 'f', height: 160, weight: 50 }).size, 'S');
});

test('the CSP runs no eval, and compiles WebAssembly only for the meshopt decoder', () => {
  const csp = securityHeaders('.', true)['content-security-policy'];
  const dir = name => csp.split('; ').find(d => d.startsWith(name + ' ')) || '';
  assert.ok(dir('script-src').includes("'wasm-unsafe-eval'"), 'Advanced 3D people need the meshopt decoder');
  assert.ok(!/'unsafe-eval'/.test(dir('script-src')));
});
