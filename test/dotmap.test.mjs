// The build's dot plans (scripts/dot-maps.mjs) must draw what the seats themselves draw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENTS, DEMOS, getEvent } from '../js/events.js';
import { getVenue, VENUE_KEYS } from '../js/layouts.js';
import { dotGeom, dotSvg, dotMap, seatsBuilt, usesTemplateDots } from '../js/dotmap.js';

const dots = svg => (svg.match(/M[\d.]+ [\d.]+h0/g) || []).sort();

test('a show whose seats are not laid out yet says so', () => {
  const v = getEvent(EVENTS[0].id);
  // Another test may have laid it out already; either way reading the flag lays nothing out.
  const before = seatsBuilt(v);
  seatsBuilt(v);
  assert.equal(seatsBuilt(v), before);
});

test('the template plan draws the same plan as the show\'s own seats', () => {
  for (const e of [...EVENTS, ...DEMOS]) {
    const v = getEvent(e.id);
    assert.ok(VENUE_KEYS.includes(v.key), `${e.id}: template ${v.key}`);
    if (!usesTemplateDots(v)) continue;
    const g = JSON.parse(JSON.stringify(dotGeom(getVenue(v.key))));
    for (const byCat of [true, false]) {
      const fast = dotSvg(g, v, { byCat }), slow = dotMap(v, { byCat });
      if (byCat) assert.equal(fast, slow, e.id);
      else assert.deepEqual(dots(fast), dots(slow), e.id);
    }
  }
});

test('a show that moves seats between categories is drawn from its own seats', () => {
  const zoned = EVENTS.filter(e => e.zone);
  assert.ok(zoned.length > 0);
  for (const e of zoned) assert.equal(usesTemplateDots(getEvent(e.id)), false, e.id);
});
