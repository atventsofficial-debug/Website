// Advanced 3D's real crowd: every character and clip the code asks for is in the files.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { REAL_PEOPLE, MOVES, MOVE_CLIPS } from '../js/realcrowd.js';
import { getEvent, EVENTS, advancedOf } from '../js/events.js';

const dir = new URL('../assets/crowd/real/', import.meta.url);

test('every real character has its file, small enough for the web', () => {
  for (const name of REAL_PEOPLE) {
    const f = new URL(`${name}.glb`, dir);
    assert.ok(fs.existsSync(f), `${name}.glb`);
    assert.ok(fs.statSync(f).size < 700 * 1024, `${name}.glb is over 700 KB`);
  }
});

test('every move has its clip, on the skeleton the clips were made on', () => {
  const j = JSON.parse(fs.readFileSync(new URL('moves.json', dir), 'utf8'));
  assert.equal(j.rest[0][0], 'Hips');
  for (const c of MOVE_CLIPS) assert.ok(j.clips[c], c);
  assert.ok(MOVES.some(m => m.stick), 'someone holds up a light stick');
  for (const [name, c] of Object.entries(j.clips)) {
    for (const [bone] of c.tracks) assert.ok(!bone.includes(':'), `${name}: ${bone} keeps a Mixamo prefix`);
  }
});

test('every show has Advanced 3D but the cinemas', () => {
  assert.equal(advancedOf(getEvent('evt-westlife-jakarta').meta), true);
  assert.equal(advancedOf(getEvent('evt-bigbang-1').meta), true);
  for (const e of EVENTS) assert.equal(advancedOf(e), e.type !== 'cinema', e.id);
});
