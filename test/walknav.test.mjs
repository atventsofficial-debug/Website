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

// "Walk me there" (walkmode.js): the person walks the path itself (followPath), takes each stair
// core it goes through and comes out on the far door's own cell, and gets to the seat. It used
// to aim at each point in a straight line and stop against walls on the way.
import { followPath, handStep, unstick, headsInto } from '../js/walknav.js';

function walkThere(nav, seat) {
  const g = startFor(nav, seat);
  const p = { x: g.x + g.fx * 1.6, z: g.z + g.fz * 1.6, y: 0 };
  const to = { x: seat.x, y: seat.y, z: seat.z };
  let a = null;
  const plan = () => { const pts = nav.path(p, to); a = pts && pts.length > 1 ? { pts, i: 1, to } : null; };
  plan();
  for (let t = 0; a && t < 600; t += 1 / 30) {
    const r = followPath(nav, a, p, 3.45 / 30);
    if (r.core) { Object.assign(p, nav.posOf(r.up ? r.core.b : r.core.a)); plan(); }
    else if (r.done) {
      const d = Math.hypot(to.x - p.x, to.z - p.z);
      if (d > 0.05 && d < 1.5 && Math.abs(to.y - p.y) < 0.8) a.pts.push({ ...to }); else a = null;
    }
  }
  return Math.hypot(p.x - seat.x, p.z - seat.z) < 1.0 && Math.abs(p.y - seat.y) < 0.8;
}

for (const k of ['jis-mcr', 'ina-5sos', 'basket-nflying', 'tennis-m2m', 'gbk-westlife']) {
  test(`${k}: "Walk me there" gets to the seat, stands and floor`, () => {
    const v = getVenue(k);
    const secs = [...new Set(v.seats.map(s => s.sec))];
    const step = Math.max(1, Math.floor(secs.length / 5));
    const fail = [];
    for (const sec of secs.filter((_, i) => i % step === 0)) {
      const list = v.seats.filter(s => s.sec === sec);
      const seat = list[Math.floor(list.length * 0.9)];
      if (!walkThere(buildNav(v, { mine: seat }), seat)) fail.push(seat.id);
    }
    assert.deepEqual(fail, [], `${k}: stopped on the way to ${fail.join(', ')}`);
  });
}

test('jis-mcr: the VVIP pen, shut in by the festival pens and the runway, has a way in', () => {
  const v = getVenue('jis-mcr');
  const seat = v.seats.find(s => s.sec === 'VVIP' && Math.abs(s.z) < 1);
  const nav = buildNav(v, { mine: seat });
  assert.ok(walkThere(nav, seat), `no way to ${seat.id}`);
});

// By hand: a fan steering at the arrows (the point 1.2 m on along the route from where they
// are), with walkmode.js's own step (handStep) and its stair doors, gets to the seat.
function walkByHand(nav, seat) {
  const g = startFor(nav, seat);
  const s = { x: g.x + g.fx * 1.6, z: g.z + g.fz * 1.6, y: 0 };
  const to = { x: seat.x, y: seat.y, z: seat.z }, dt = 1 / 30;
  let route = null, planned = -9, cool = null;
  const stairs = (c, up) => { Object.assign(s, nav.posOf(up ? c.b : c.a)); cool = c; planned = -9; };
  for (let t = 0; t < 300; t += dt) {
    if (Math.hypot(s.x - seat.x, s.z - seat.z) < 1.0 && Math.abs(s.y - seat.y) < 0.8) return true;
    if (t - planned > 1.2) { planned = t; route = nav.path(s, to); if (!route) return false; }
    // The arrows: the nearest point on the route, and 1.2 m on from it.
    let best = { d: Infinity, i: 0, t: 0 };
    for (let i = 0; i < route.length - 1; i++) {
      if (route[i].core) continue;
      const A = route[i], B = route[i + 1], dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((s.x - A.x) * dx + (s.z - A.z) * dz) / l2));
      const d = Math.hypot(s.x - A.x - dx * u, s.z - A.z - dz * u) + Math.abs(s.y - (A.y + (B.y - A.y) * u)) * 2;
      if (d < best.d) best = { d, i, t: u };
    }
    if (best.d > 2.5) planned = -9;
    let i = best.i, rem = 1.2, q = route[route.length - 1];
    let cur = { x: route[i].x + (route[i + 1].x - route[i].x) * best.t, z: route[i].z + (route[i + 1].z - route[i].z) * best.t };
    while (i < route.length - 1) {
      const B = route[i + 1], d = Math.hypot(B.x - cur.x, B.z - cur.z);
      if (route[i].core) { q = Math.hypot(route[i].x - s.x, route[i].z - s.z) > 0.3 ? route[i] : route[i].core; break; }
      if (d >= rem) { q = { x: cur.x + (B.x - cur.x) * rem / d, z: cur.z + (B.z - cur.z) * rem / d }; break; }
      rem -= d; cur = B; i++;
    }
    let mx = q.x - s.x, mz = q.z - s.z;
    const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
    unstick(nav, s);
    const r = handStep(nav, s, route, mx, mz, 3 * dt, dt);
    if (r.core) { stairs(r.core, r.up); continue; }
    for (const c of nav.cores) {
      if (c.dead || c === cool) continue;
      const atB = Math.hypot(s.x - c.bottom.x, s.z - c.bottom.z) < 0.75 && Math.abs(s.y - c.bottom.y) < 0.6;
      const atT = Math.hypot(s.x - c.top.x, s.z - c.top.z) < 0.6 && Math.abs(s.y - c.top.y) < 0.6;
      if ((atB || atT) && (headsInto(c, atB ? c.bottom : c.top, mx, mz) || route.some(p => p.core === c))) { stairs(c, atB); break; }
    }
    if (cool && Math.min(Math.hypot(s.x - cool.bottom.x, s.z - cool.bottom.z), Math.hypot(s.x - cool.top.x, s.z - cool.top.z)) > 1.6) cool = null;
  }
  return false;
}

for (const k of ['ice-boynextdoor', 'tennis-m2m', 'istora-nancy', 'gbk-westlife']) {
  test(`${k}: by hand, steering at the arrows, a fan gets to the seat`, () => {
    const v = getVenue(k);
    const secs = [...new Set(v.seats.map(s => s.sec))];
    const step = Math.max(1, Math.floor(secs.length / 3));
    const fail = [];
    for (const sec of secs.filter((_, i) => i % step === 0)) {
      const list = v.seats.filter(s => s.sec === sec);
      const seat = list[Math.floor(list.length * 0.5)];
      if (!walkByHand(buildNav(v, { mine: seat }), seat)) fail.push(seat.id);
    }
    assert.deepEqual(fail, [], `${k}: stuck on the way to ${fail.join(', ')}`);
  });
}
