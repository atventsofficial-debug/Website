import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scramble } from '../js/peekcode.js';

const root = new URL('..', import.meta.url).pathname;

test('a clip unscrambles to the bytes it was made from', () => {
  const src = Uint8Array.from({ length: 1003 }, (_, i) => (i * 37) & 255);
  const s = scramble(src.slice(), 'tour');
  assert.notDeepEqual(s, src);
  assert.deepEqual(scramble(s, 'tour'), src);
  assert.notDeepEqual(scramble(src.slice(), 'show'), s, 'each clip has its own stream');
});
