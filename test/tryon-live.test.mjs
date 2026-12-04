import test from 'node:test';
import assert from 'node:assert/strict';
import { clearBackground, bodyFrom, coverMap } from '../js/tryon-live.js';
import { outfitImg } from '../worker/tryon.mjs';

test('the white studio background goes, the piece inside it stays', () => {
  const w = 5, h = 5, p = new Uint8ClampedArray(w * h * 4).fill(255);
  // A dark 3x3 piece in the middle, a white pixel in its centre (a white print on a dark tee).
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) { const i = (y * w + x) * 4; p[i] = p[i + 1] = p[i + 2] = 20; }
  const c = (2 * w + 2) * 4; p[c] = p[c + 1] = p[c + 2] = 255;
  clearBackground(p, w, h);
  assert.equal(p[3], 0, 'corner is see-through');
  assert.equal(p[c + 3], 255, 'the white print inside the piece is kept');
  assert.ok(p[(1 * w + 1) * 4 + 3] > 0, 'the piece is kept');
});

test('the body is found from the shoulders, mirrored like the camera', () => {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  lm[11] = { x: 0.6, y: 0.4, visibility: 1 }; lm[12] = { x: 0.4, y: 0.4, visibility: 1 };
  lm[23] = { x: 0.58, y: 0.8, visibility: 1 }; lm[24] = { x: 0.42, y: 0.8, visibility: 1 };
  const b = bodyFrom(lm, coverMap(100, 100, 100, 100, true));
  assert.ok(Math.abs(b.sw - 20) < 0.01);
  assert.ok(Math.abs(b.s.x - 50) < 0.01 && Math.abs(b.s.y - 40) < 0.01);
  assert.ok(Math.abs(b.angle) < 0.01, 'level shoulders');
  assert.equal(bodyFrom(lm.map((l, i) => (i === 11 ? { ...l, visibility: 0 } : l)), coverMap(100, 100, 100, 100, true)), null);
});

test('the picture route only serves pieces from the catalog', async () => {
  const r = await outfitImg(new URL('https://atvents.com/api/outfit-img?id=https://evil.example/x.jpg'));
  assert.equal(r.status, 404);
});
