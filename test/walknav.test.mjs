// Walk mode (walknav.js): in every venue, a fan can walk from a gate to a seat in each part of
// the house, stands and floor alike, up the stairs where the seat is up a tier.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getVenue, REAL_KEYS } from '../js/layouts.js';
import { buildNav, startFor } from '../js/walknav.js';

const KEYS = [...REAL_KEYS.filter(k => !k.startsWith('xxi')), 'concert', 'stadium-end', 'stadium-round'];

for (const k of KEYS) {
  test(`${k}: every sampled seat can be walked to from a gate`, () => {
    const v = getVenue(k);
    const secs = [...new Set(v.seats.map(s => s.sec))];
    const step = Math.max(1, Math.floor(secs.length / 8));
    const fail = [];
    for (const sec of secs.filter((_, i) => i % step === 0)) {
      const list = v.seats.filter(s => s.sec === sec);
      const seat = list[Math.floor(list.length * 0.6)];
      const nav = buildNav(v, { mine: seat });
      assert.ok(nav.gates.length > 0, `${k}: no gates`);
      const g = startFor(nav, seat);
      const p = nav.path({ x: g.x, y: 0, z: g.z }, { x: seat.x, y: seat.y, z: seat.z });
      if (!p) fail.push(seat.id);
    }
    assert.deepEqual(fail, [], `${k}: no way to ${fail.join(', ')}`);
  });
}
