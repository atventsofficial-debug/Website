// Walk mode's map of a venue (walkmode.js draws it and moves the fan through it): where a
// person can stand, at what height, and how to get from a gate to a seat. Pure data, no
// three.js, so the tests run it in Node.
//
// The venue becomes a grid of half-metre cells with up to four floors each (LAYERS): the
// ground (concourse, field, hall floor), the stands (the height of the nearest row, from the
// seats themselves) with a walkway behind each block's back row, and the tunnel under the
// stands where the field is closed in. Seats are in the way except along the fan's own row,
// so a person climbs a stand by its aisles. Each tier is reached from the ground by stair
// cores behind its blocks (a door at the bottom, a door at the top), and the floor's pens are
// fenced with an opening at the back. Everything here is an illustration built from the seat
// plan: the venue's own gates, stairs and fences on the day may differ.

export const RES = 0.5;            // metres a cell
export const LAYERS = 4;
export const STEP = 0.7;           // the most a person climbs from one cell to the next
const SEAT_R = 0.42;               // a seat (and the person in it) blocks this far round it
const CHAIR_R = 0.36;              // a chair set out on the floor
const STAND_R = 1.0;               // a stand's surface reaches this far from each seat
const HEADROOM = 2.6;              // ground under a walkway this high is still walkable

const hyp = Math.hypot;
const norm = (x, z) => { const l = hyp(x, z) || 1; return [x / l, z / l]; };

// The stage and what stands round it on the floor, as a test of a point (x, z): true where
// nobody walks. Built from the same numbers venues3d.js draws the stage with.
export function stageBlock(venue) {
  const tests = [];
  const rect = (x0, x1, z0, z1) => tests.push((x, z) => x > x0 && x < x1 && z > z0 && z < z1);
  const seg = (ax, az, bx, bz, r) => tests.push((x, z) => {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    return hyp(x - ax - t * dx, z - az - t * dz) < r;
  });
  const disc = (cx, cz, r) => tests.push((x, z) => hyp(x - cx, z - cz) < r);
  if (venue.kind === 'concert') {
    const st = venue.hall?.stage || venue.stage || {};
    const w = st.w ?? 36, k = w / 36, front = st.front ?? -34, d = st.d ?? 13 * k;
    const bar = (venue.stage?.barrier || 30) / 2;
    // The deck, the rig behind it, and the pit to the barricade 2.6 m out.
    rect(-Math.max(w / 2 + 4, bar + 0.6), Math.max(w / 2 + 4, bar + 0.6), front - d - 6, front + 3);
    const walk = venue.stage?.catwalk;
    if (walk) {
      seg(0, front, 0, front + walk.len + 1, walk.w / 2 + 1.5);
      if (walk.island) disc(0, front + walk.len + walk.island - 0.5, walk.island + 1.5);
    }
    if (venue.fohZ !== false) rect(-4, 4, (venue.fohZ ?? 15) - 2.6, (venue.fohZ ?? 15) + 2.6);
  } else if (venue.kind === 'stadium' && venue.show === 'end') {
    const sx = venue.stageX ?? -40, bar = (venue.stage?.barrier || 56) / 2;
    rect(sx - 22, sx + 2.2, -Math.max(36, bar + 1), Math.max(36, bar + 1));
    // Walkways and B-stages, given in the stage's frame: x across it, z out from its front.
    const W = (u, v) => [sx + v, -u];
    for (const t of venue.stage?.thrust || []) { const [ax, az] = W(t.x0, t.z0), [bx, bz] = W(t.x1, t.z1); seg(ax, az, bx, bz, t.w / 2 + 1.2); }
    for (const b of venue.stage?.bstage || []) { const [x, z] = W(b.x, b.z); if (b.round) disc(x, z, b.w / 2 + 1.2); else rect(x - (b.d ?? b.w) / 2 - 1.2, x + (b.d ?? b.w) / 2 + 1.2, z - b.w / 2 - 1.2, z + b.w / 2 + 1.2); }
    if (venue.foh) rect(venue.foh[0] - 3.6, venue.foh[0] + 3.6, venue.foh[1] - 4.6, venue.foh[1] + 4.6);
    if (venue.arch) for (const [d, z] of venue.towers || [[52, -31.5], [52, 31.5]]) disc(sx + d, z, 1.6);
    if (venue.pen) {
      const { x, halfW, halfD } = venue.pen;
      // The pen's rails: a thin line on each of its three open sides.
      rect(x + halfD - 0.3, x + halfD + 0.3, -halfW, halfW);
      for (const s of [-1, 1]) rect(x - halfD, x + halfD, s * halfW - 0.3, s * halfW + 0.3);
    }
  } else if (venue.kind === 'stadium') {
    const S = venue.stage;
    if (S?.arm) {
      const H = S.half + 1.6;
      rect(-H, H, -H, H);
      const [tx, tz] = S.arm.tip;
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) seg(0, 0, a * tx, b * tz, S.arm.w / 2 + 1.4);
      for (const [x, z] of S.foh || []) rect(x - 4, x + 4, z - 3, z + 3);
      for (const [x, z] of S.production || []) rect(x - 4, x + 4, z - 6, z + 6);
    } else {
      disc(0, 0, 12.5);
    }
  }
  return (x, z) => tests.some(t => t(x, z));
}

// A binary heap of node ids keyed by a Float32Array of scores.
class Heap {
  constructor(score) { this.a = []; this.s = score; }
  push(n) { const a = this.a, s = this.s; a.push(n); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (s[a[p]] <= s[n]) break; a[i] = a[p]; i = p; } a[i] = n; }
  pop() {
    const a = this.a, s = this.s, top = a[0], last = a.pop();
    if (a.length) {
      let i = 0; const n = a.length;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && s[a[c + 1]] < s[a[c]]) c++; if (s[a[c]] >= s[last]) break; a[i] = a[c]; i = c; }
      a[i] = last;
    }
    return top;
  }
  get size() { return this.a.length; }
}

// Builds the walk map of a venue. `mine`: the fan's seat, whose row stays open.
export function buildNav(venue, { mine = null } = {}) {
  const seats = venue.seats, hall = venue.kind === 'concert';
  const focus = venue.focus;
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (const s of seats) { bx0 = Math.min(bx0, s.x); bx1 = Math.max(bx1, s.x); bz0 = Math.min(bz0, s.z); bz1 = Math.max(bz1, s.z); }
  const cx = hall ? 0 : (bx0 + bx1) / 2, cz = hall ? (bz0 + bz1) / 2 : (bz0 + bz1) / 2;

  // How far the stands reach in each direction from the middle, smoothed: the concourse,
  // stair cores, kiosks and gates sit round it. A hall has its walls instead.
  const BINS = 90, reach = new Float32Array(BINS);
  const binOf = (x, z) => ((Math.round(Math.atan2(z - cz, x - cx) / (Math.PI * 2) * BINS) % BINS) + BINS) % BINS;
  for (const s of seats) { const b = binOf(s.x, s.z); reach[b] = Math.max(reach[b], hyp(s.x - cx, s.z - cz)); }
  const smooth = new Float32Array(BINS);
  for (let b = 0; b < BINS; b++) for (let k = -3; k <= 3; k++) smooth[b] = Math.max(smooth[b], reach[(b + k + BINS) % BINS]);
  // Directions with no seats at all (behind a stage, an open bend) take their neighbours'.
  for (let b = 0; b < BINS; b++) if (!smooth[b]) {
    let l = 1, r = 1;
    while (!smooth[(b - l + BINS) % BINS] && l < BINS) l++;
    while (!smooth[(b + r) % BINS] && r < BINS) r++;
    const a = smooth[(b - l + BINS) % BINS], c = smooth[(b + r) % BINS];
    smooth[b] = a + (c - a) * l / (l + r);
  }
  const radius = (x, z) => {
    const t = (Math.atan2(z - cz, x - cx) / (Math.PI * 2) * BINS + BINS) % BINS, b0 = Math.floor(t), f = t - b0;
    return smooth[b0 % BINS] * (1 - f) + smooth[(b0 + 1) % BINS] * f;
  };
  const room = hall ? (venue.hall?.room || { W: 108, D: 120, CZ: -4 }) : null;
  const RING = 18;   // the concourse round a stadium, out from its stands
  const inside = hall
    ? (x, z) => Math.abs(x) < room.W / 2 - 1 && Math.abs(z - room.CZ) < room.D / 2 - 1
    : (x, z) => hyp(x - cx, z - cz) < radius(x, z) + RING;

  // The grid.
  let gx0, gz0, gx1, gz1;
  if (hall) { gx0 = -room.W / 2; gx1 = room.W / 2; gz0 = room.CZ - room.D / 2; gz1 = room.CZ + room.D / 2; }
  else { const R = Math.max(...smooth) + RING + 2; gx0 = cx - R; gx1 = cx + R; gz0 = cz - R; gz1 = cz + R; }
  const nx = Math.ceil((gx1 - gx0) / RES), nz = Math.ceil((gz1 - gz0) / RES), N = nx * nz;
  const cellOf = (x, z) => { const i = Math.floor((x - gx0) / RES), j = Math.floor((z - gz0) / RES); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
  const cx_ = c => gx0 + (c % nx + 0.5) * RES, cz_ = c => gz0 + (Math.floor(c / nx) + 0.5) * RES;
  const around = (x, z, r, fn) => {
    const i0 = Math.max(0, Math.floor((x - r - gx0) / RES)), i1 = Math.min(nx - 1, Math.floor((x + r - gx0) / RES));
    const j0 = Math.max(0, Math.floor((z - r - gz0) / RES)), j1 = Math.min(nz - 1, Math.floor((z + r - gz0) / RES));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = gx0 + (i + 0.5) * RES, pz = gz0 + (j + 0.5) * RES, d = hyp(px - x, pz - z);
      if (d <= r) fn(j * nx + i, d, px, pz);
    }
  };

  // The stands: each cell takes the height of the row nearest it; cells on a seat are shut.
  const standH = new Float32Array(N).fill(NaN), standD = new Float32Array(N).fill(Infinity);
  const shut = new Uint8Array(N), plat = new Uint8Array(N), groundShut = new Uint8Array(N);
  const isMine = s => mine && s.sec === mine.sec && s.row === mine.row;
  // Which block shut each cell (an aisle opens only where its own block shut it).
  const secId = new Map(), secAt = new Int32Array(N).fill(-1), aisle = new Uint8Array(N);
  for (const s of seats) if (!secId.has(s.sec)) secId.set(s.sec, secId.size);
  const onFloor = s => !s.tier;
  for (const s of seats) {
    if (onFloor(s)) {
      if (!s.standing && !isMine(s)) around(s.x, s.z, CHAIR_R, c => { groundShut[c] = 1; });
      continue;
    }
    const open = isMine(s);
    around(s.x, s.z, STAND_R, (c, d) => {
      if (d < standD[c]) { standD[c] = d; standH[c] = s.y; }
      if (d < SEAT_R && !open) { secAt[c] = shut[c] && secAt[c] !== secId.get(s.sec) ? -2 : secId.get(s.sec); shut[c] = 1; }
    });
  }
  // An aisle at each end of every row: the stairs up the side of each block.
  {
    const bySec = new Map();
    for (const s of seats) if (!onFloor(s)) { const k = `${s.sec}|${s.row}`; if (!bySec.has(k)) bySec.set(k, []); bySec.get(k).push(s); }
    for (const row of bySec.values()) {
      const s0 = row[0], tx = Math.cos(s0.yaw), tz = -Math.sin(s0.yaw);
      let lo = row[0], hi = row[0];
      for (const s of row) { const u = s.x * tx + s.z * tz; if (u < lo.x * tx + lo.z * tz) lo = s; if (u > hi.x * tx + hi.z * tz) hi = s; }
      for (const [e, sg] of [[lo, -1], [hi, 1]]) {
        const w = (e.width || 0.55) / 2 + 0.32;
        around(e.x + tx * sg * w, e.z + tz * sg * w, 0.3, c => { if (secAt[c] === secId.get(e.sec)) { shut[c] = 0; aisle[c] = 1; } });
      }
    }
  }
  // Up an aisle the height runs smoothly from row to row (the steps), from the rows near the
  // cell at the nearest row's level (not a tier above or below).
  {
    const sw = new Float32Array(N), sy = new Float32Array(N);
    for (const s of seats) {
      if (onFloor(s)) continue;
      around(s.x, s.z, STAND_R, (c, d) => {
        if (Math.abs(s.y - standH[c]) > 1.0) return;
        const w = 1 / (d + 0.15) ** 2;
        sw[c] += w; sy[c] += w * s.y;
      });
    }
    for (let c = 0; c < N; c++) if (sw[c]) standH[c] = sy[c] / sw[c];
  }
  // The fan's own row: its seats open from one end to the other, at the row's height.
  if (mine && mine.tier) for (const s of seats) if (isMine(s)) around(s.x, s.z, 0.5, c => { shut[c] = 0; standH[c] = s.y; });

  // Behind each block's back row, a walkway at its height, to the stair cores.
  const blocks = new Map();
  for (const s of seats) {
    if (onFloor(s)) continue;
    const b = blocks.get(s.sec) || { sec: s.sec, name: s.secName, tier: s.tier, back: -1, list: [] };
    if (s.ri > b.back) { b.back = s.ri; b.list = []; }
    if (s.ri === b.back) b.list.push(s);
    blocks.set(s.sec, b);
  }
  const PD = hall ? 2.0 : 3.0;
  for (const b of blocks.values()) {
    let x = 0, z = 0, nxs = 0, nzs = 0, H = 0;
    for (const s of b.list) { x += s.x; z += s.z; nxs += Math.sin(s.yaw); nzs += Math.cos(s.yaw); H = Math.max(H, s.y); }
    const n = b.list.length;
    b.x = x / n; b.z = z / n; [b.nx, b.nz] = norm(nxs, nzs); b.H = H;   // n: out of the block's back
    b.angle = Math.atan2(b.z - cz, b.x - cx);
    for (const s of b.list) {
      const bx = Math.sin(s.yaw), bz = Math.cos(s.yaw);
      for (let d = 0.45; d <= PD; d += 0.25) around(s.x + bx * d, s.z + bz * d, 0.9, c => {
        if (shut[c] && standD[c] < SEAT_R) return;
        if (!(standD[c] < 0.3) || standH[c] < s.y) { standH[c] = s.y; standD[c] = 0.3; plat[c] = 1; }
      });
    }
  }

  // The ground: concourse, field and hall floor, except under the stands, the stage, and
  // what the floor holds.
  const blocked = stageBlock(venue);
  const ground = new Uint8Array(N);
  for (let c = 0; c < N; c++) {
    const x = cx_(c), z = cz_(c);
    if (!inside(x, z) || blocked(x, z) || groundShut[c]) continue;
    if (!Number.isNaN(standH[c]) && !(plat[c] && standH[c] > HEADROOM && standD[c] >= 0.3)) continue;
    ground[c] = 1;
  }

  // The festival pens, fenced, each with an opening at the back (away from the stage).
  const pens = [];
  const pensBy = new Map();
  for (const s of seats) if (s.standing) {
    const p = pensBy.get(s.sec) || { sec: s.sec, name: s.secName, cat: s.cat, x0: s.x, x1: s.x, z0: s.z, z1: s.z };
    p.x0 = Math.min(p.x0, s.x); p.x1 = Math.max(p.x1, s.x); p.z0 = Math.min(p.z0, s.z); p.z1 = Math.max(p.z1, s.z);
    pensBy.set(s.sec, p);
  }
  const allPens = [...pensBy.values()];
  for (const p of allPens) { const m = 0.8; Object.assign(p, { bx0: p.x0 - m, bx1: p.x1 + m, bz0: p.z0 - m, bz1: p.z1 + m }); }
  const inPen = (x, z, self) => allPens.some(q => q !== self && x > q.bx0 - 0.3 && x < q.bx1 + 0.3 && z > q.bz0 - 0.3 && z < q.bz1 + 0.3);
  for (const p of allPens) {
    const { bx0: x0, bx1: x1, bz0: z0, bz1: z1 } = p;
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    // The opening: at the back (the side furthest from the stage), else on a side, where it
    // leads onto open ground rather than into another pen.
    const dx = mx - focus[0], dz = mz - focus[2];
    const along = Math.abs(dx) > Math.abs(dz);
    const back = along ? (dx > 0 ? 'x1' : 'x0') : (dz > 0 ? 'z1' : 'z0');
    const sides = along ? ['z1', 'z0'] : ['x1', 'x0'];
    const mid = side => ({ x0: [x0, mz, -1, 0], x1: [x1, mz, 1, 0], z0: [mx, z0, 0, -1], z1: [mx, z1, 0, 1] })[side];
    p.open = [back, ...sides].find(side => {
      const [x, z, ux, uz] = mid(side), ox = x + ux * 1.2, oz = z + uz * 1.2, c = cellOf(ox, oz);
      return c >= 0 && ground[c] && !inPen(ox, oz, p);
    }) || back;
    const gap = 1.6, [ox, oz] = mid(p.open);
    p.door = { x: ox, z: oz };
    const fence = (ax, az, bx, bz, side) => {
      const len = hyp(bx - ax, bz - az), steps = Math.ceil(len / (RES * 0.5));
      for (let k = 0; k <= steps; k++) {
        const x = ax + (bx - ax) * k / steps, z = az + (bz - az) * k / steps;
        if (side === p.open && hyp(x - ox, z - oz) < gap) continue;
        const c = cellOf(x, z);
        if (c >= 0) ground[c] = 0;
      }
    };
    fence(x0, z0, x1, z0, 'z0'); fence(x0, z1, x1, z1, 'z1'); fence(x0, z0, x0, z1, 'x0'); fence(x1, z0, x1, z1, 'x1');
    pens.push(p);
  }

  // The layers.
  const h = new Float32Array(N * LAYERS).fill(NaN);
  const put = (c, y) => {
    for (let k = 0; k < LAYERS; k++) {
      const v = h[c * LAYERS + k];
      if (Number.isNaN(v)) { h[c * LAYERS + k] = y; return k; }
      if (Math.abs(v - y) < 0.3) { h[c * LAYERS + k] = Math.max(v, y); return k; }
    }
    return -1;
  };
  for (let c = 0; c < N; c++) {
    if (ground[c]) put(c, 0);
    if (!Number.isNaN(standH[c]) && !shut[c]) put(c, standH[c]);
  }

  // Gates: round a stadium's outside, or doors in a hall's walls, none behind the stage.
  const gates = [];
  const stageAng = Math.atan2(focus[2] - cz, focus[0] - cx);
  if (hall) {
    const W = room.W / 2 - 1.4, zb = room.CZ + room.D / 2 - 1.4;
    for (const [x, z, fx, fz] of [[-room.W / 4, zb, 0, -1], [room.W / 4, zb, 0, -1], [-W, room.CZ + room.D / 6, 1, 0], [W, room.CZ + room.D / 6, -1, 0]]) gates.push({ x, z, fx, fz });
  } else {
    const G = 8;
    for (let i = 0; i < G; i++) {
      const a = stageAng + (i + 0.5) * Math.PI * 2 / G, ux = Math.cos(a), uz = Math.sin(a);
      const r = radius(cx + ux * 50, cz + uz * 50) + RING - 3;
      gates.push({ x: cx + ux * r, z: cz + uz * r, fx: -ux, fz: -uz });
    }
  }
  gates.forEach((g, i) => { g.n = i + 1; const c = cellOf(g.x, g.z); if (c >= 0 && Number.isNaN(h[c * LAYERS])) { for (const d of [0.5, 1, 1.5, 2, 3]) { const c2 = cellOf(g.x + g.fx * d, g.z + g.fz * d); if (c2 >= 0 && h[c2 * LAYERS] === 0) { g.x += g.fx * d; g.z += g.fz * d; break; } } } });

  let main = null;
  const cores = [], kiosks = [];
  const nav = {
    venue, res: RES, gx0, gz0, nx, nz, N, h, cx, cz, gates, cores, kiosks, pens, blocks: [...blocks.values()], tunnels: [], hall, room, aisle, radius, ring: RING, pd: PD, plat, standH,
    cellOf, centre: c => [cx_(c), cz_(c)],
  };
  Object.assign(nav, navMethods(nav));

  // The field, where it is closed in by the stands: a tunnel under the lowest tier, through
  // its emptiest stretch, from the floor's back out to the concourse.
  const floorSeats = seats.filter(onFloor);
  if (floorSeats.length && gates.length) {
    const seen = nav.flood(gates.map(g => nav.nodeAt(g.x, 0, g.z, 2)));
    const probe = floorSeats[Math.floor(floorSeats.length / 2)];
    const target = nav.nodeAt(probe.x, 0, probe.z, 2.5);
    // A stadium always gets one, behind the floor (the way in round the stage end is long).
    if (target >= 0 && (!seen[target] || !hall)) {
      let fx0 = Infinity, fx1 = -Infinity, fz0 = Infinity, fz1 = -Infinity;
      for (const s of floorSeats) { fx0 = Math.min(fx0, s.x); fx1 = Math.max(fx1, s.x); fz0 = Math.min(fz0, s.z); fz1 = Math.max(fz1, s.z); }
      const mx = (fx0 + fx1) / 2, mz = (fz0 + fz1) / 2;
      const [ox, oz] = norm(mx - focus[0], mz - focus[2]);
      const base = Math.atan2(oz, ox);
      let bestA = base, bestCost = Infinity;
      for (let k = -14; k <= 14; k++) {
        const a = base + k * 3 * Math.PI / 180, ux = Math.cos(a), uz = Math.sin(a);
        let cost = Math.abs(k) * 0.4;
        for (let d = 0; d < 120; d += 1) {
          const x = mx + ux * d, z = mz + uz * d, c = cellOf(x, z);
          if (c < 0 || !inside(x, z)) break;
          if (blocked(x, z)) cost += 50;
          if (shut[c]) cost += 3;
          if (!Number.isNaN(standH[c])) cost += 0.2;
        }
        if (cost < bestCost) { bestCost = cost; bestA = a; }
      }
      const ux = Math.cos(bestA), uz = Math.sin(bestA);
      let start = null, end = null;
      for (let d = 0; d < 160; d += RES * 0.5) {
        const x = mx + ux * d, z = mz + uz * d, c = cellOf(x, z);
        if (c < 0 || !inside(x, z)) break;
        const under = !Number.isNaN(standH[c]);
        if (under && !start) start = d;
        if (start != null) {
          around(x, z, 1.5, cc => { if (!blocked(cx_(cc), cz_(cc))) { const k = [0, 1, 2, 3].find(q => h[cc * LAYERS + q] === 0); if (k == null) put(cc, 0); } });
          if (!under && seen[nav.nodeAt(x, 0, z, 0.6)] ) { end = d; break; }
        }
        end = d;
      }
      if (start != null) nav.tunnels.push({ x0: mx + ux * (start - 1), z0: mz + uz * (start - 1), x1: mx + ux * (end + 0.5), z1: mz + uz * (end + 0.5), w: 3 });
    }
  }
  // The ground everyone shares: what the gates reach (with the field's tunnel). A gate shut in
  // a strip of its own (behind a stand against a hall's wall) is dropped.
  {
    const comps = gates.map(g => nav.flood([nav.nodeAt(g.x, 0, g.z, 2)]));
    const size = comps.map(sn => sn.reduce((a, v) => a + v, 0));
    const best = size.indexOf(Math.max(...size));
    main = comps[best];
    for (let i = gates.length - 1; i >= 0; i--) if (!main[nav.nodeAt(gates[i].x, 0, gates[i].z, 2)]) gates.splice(i, 1);
    gates.forEach((g, i) => { g.n = i + 1; });
  }
  // Stair cores: one behind every few blocks of each tier, joining the ground to the walkway.
  const tiers = new Map();
  for (const b of blocks.values()) { if (!tiers.has(b.tier)) tiers.set(b.tier, []); tiers.get(b.tier).push(b); }
  const CORE = hall ? 2.6 : 3.2;
  // Cores and kiosks keep off the floor's crowd.
  const floorMask = new Uint8Array(N);
  for (const s of seats) if (onFloor(s)) around(s.x, s.z, 3, c => { floorMask[c] = 1; });
  const nearFloor = (x, z) => { const c = cellOf(x, z); return c < 0 || floorMask[c] === 1; };
  // A square of free ground for a core centred at (x, z), its sides along (ux, uz).
  const groundSquare = (x, z, ux, uz, hw) => {
    let ok = inside(x, z);
    around(x, z, hw * 1.42 + 0.4, (c, _, px, pz) => {
      const u = Math.abs((px - x) * -uz + (pz - z) * ux), v = Math.abs((px - x) * ux + (pz - z) * uz);
      if (u <= hw + 0.4 && v <= hw + 0.4 && (h[c * LAYERS] !== 0 || !main[c * LAYERS] || !inside(px, pz))) ok = false;
    });
    return ok;
  };
  for (const [tier, list] of tiers) {
    list.sort((a, b) => a.angle - b.angle);
    let span = 0;
    for (const b of list) span += b.list.length * (b.list[0].width || 0.55);
    const want = Math.max(2, Math.min(list.length, Math.round(span / (hall ? 26 : 34))));
    const picks = [];
    for (let k = 0; k < want; k++) picks.push(list[Math.floor((k + 0.5) * list.length / want)]);
    for (const b of picks) {
      // The stair core stands on the first free ground out behind the block (past any tier
      // above it), or beside that point where a hall's wall is close; its top door opens onto
      // the block's walkway. Between the two the stairs run inside it.
      const hw = CORE / 2, tx = -b.nz, tz = b.nx;
      let at = null;
      for (let d = PD + hw + 0.4; d < 80 && !at; d += 0.5) {
        for (const slide of [0, 2, -2, 4, -4, 7, -7, 10, -10]) {
          const x = b.x + b.nx * d + tx * slide, z = b.z + b.nz * d + tz * slide;
          if (groundSquare(x, z, b.nx, b.nz, hw)) { at = { x, z }; break; }
        }
      }
      // A hall packed to its walls: the nearest free ground round the block instead.
      if (!at) {
        let bd = Infinity;
        for (let dz = -30; dz <= 30; dz += 1) for (let dx = -30; dx <= 30; dx += 1) {
          const d = hyp(dx, dz), x = b.x + dx, z = b.z + dz;
          if (d < bd && !nearFloor(x, z) && groundSquare(x, z, b.nx, b.nz, hw)) { bd = d; at = { x, z }; }
        }
      }
      if (!at) continue;
      const { x, z } = at;
      let bottom = null;
      for (const [ux, uz] of [[-b.nx, -b.nz], [tx, tz], [-tx, -tz], [b.nx, b.nz]]) {
        const px = x + ux * (hw + 0.7), pz = z + uz * (hw + 0.7), c = cellOf(px, pz);
        if (c >= 0 && h[c * LAYERS] === 0 && main[c * LAYERS] && !blocked(px, pz)) { bottom = { x: px, y: 0, z: pz, fx: ux, fz: uz }; break; }
      }
      let top = null, best = Infinity;
      around(b.x + b.nx * PD * 0.6, b.z + b.nz * PD * 0.6, 3, (c, dist) => {
        for (let k = 0; k < LAYERS; k++) {
          const v = h[c * LAYERS + k];
          if (!Number.isNaN(v) && Math.abs(v - b.H) < 0.5 && dist < best) { best = dist; top = { x: cx_(c), y: v, z: cz_(c) }; }
        }
      });
      if (!bottom || !top) continue;
      // The core's own footprint is a wall on the ground.
      around(x, z, hw * 1.42, (c, _, px, pz) => {
        const u = (px - x) * tx + (pz - z) * tz, v = (px - x) * b.nx + (pz - z) * b.nz;
        if (Math.abs(u) > hw || Math.abs(v) > hw) return;
        for (let k = 0; k < LAYERS; k++) if (h[c * LAYERS + k] < HEADROOM) h[c * LAYERS + k] = NaN;
      });
      top.fx = b.nx; top.fz = b.nz;
      cores.push({ x, z, nx: b.nx, nz: b.nz, H: b.H, tier, sec: b.sec, name: b.name, size: CORE, bottom, top });
    }
  }

  // Kiosks round the concourse: toilets, food and drink, merchandise, first aid. Only where
  // the ground is free for their whole footprint.
  const KINDS = ['wc', 'food', 'merch', 'wc', 'food', 'aid', 'merch', 'food'];
  const fits = (x, z, r) => { let ok = true; around(x, z, r, c => { if (h[c * LAYERS] !== 0) ok = false; }); return ok; };
  const nearDoor = (x, z) => gates.some(g => hyp(g.x - x, g.z - z) < 7) || cores.some(c => hyp(c.bottom.x - x, c.bottom.z - z) < 4 || hyp(c.x - x, c.z - z) < 5);
  if (!hall) {
    for (let i = 0; i < 16; i++) {
      const a = stageAng + (i + 0.5) * Math.PI * 2 / 16 + Math.PI / 16, ux = Math.cos(a), uz = Math.sin(a);
      const r = radius(cx + ux * 50, cz + uz * 50) + RING - 8, x = cx + ux * r, z = cz + uz * r;
      if (fits(x, z, 2.4) && !nearDoor(x, z)) kiosks.push({ x, z, fx: -ux, fz: -uz, kind: KINDS[kiosks.length % KINDS.length] });
    }
  } else {
    const zb = room.CZ + room.D / 2 - 2.2;
    for (const [x, z, fx, fz] of [[0, zb, 0, -1], [-room.W / 2 + 2.2, room.CZ + room.D / 3, 1, 0], [room.W / 2 - 2.2, room.CZ + room.D / 3, -1, 0], [-room.W / 2 + 2.2, room.CZ, 1, 0], [room.W / 2 - 2.2, room.CZ, -1, 0]]) {
      if (fits(x, z, 1.6) && !nearDoor(x, z)) kiosks.push({ x, z, fx, fz, kind: KINDS[kiosks.length % KINDS.length], small: true });
    }
  }
  for (const k of kiosks) around(k.x, k.z, k.small ? 1.4 : 2.0, c => { h[c * LAYERS] = NaN; });

  nav.link();

  // The fan's own seat must be reachable. Where the plan leaves it shut in (a block stacked
  // straight behind another, a pen fenced on every open side), the nearest way is opened: a
  // gap in the pen's fence on the floor, or one more stair core up to the block.
  if (mine) {
    const target = nav.nodeAt(mine.x, mine.y, mine.z, 2.5, 1.5);
    const reach = nav.flood(gates.map(g => nav.nodeAt(g.x, 0, g.z, 2)));
    if (target >= 0 && !reach[target]) {
      const comp = nav.flood([target]);
      // Distance (in cells) from the reached ground, out over the whole grid.
      const dist = new Int32Array(N).fill(-1), q = [];
      for (let c = 0; c < N; c++) if (h[c * LAYERS] === 0 && reach[c * LAYERS]) { dist[c] = 0; q.push(c); }
      for (let qi = 0; qi < q.length; qi++) {
        const c = q[qi], i = c % nx, j = Math.floor(c / nx);
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
          const m = jj * nx + ii;
          if (dist[m] < 0) { dist[m] = dist[c] + 1; q.push(m); }
        }
      }
      let best = -1, bd = Infinity;
      for (let n = 0; n < N * LAYERS; n++) if (comp[n]) { const c = Math.floor(n / LAYERS); if (dist[c] >= 0 && dist[c] < bd) { bd = dist[c]; best = n; } }
      if (best >= 0) {
        const c = Math.floor(best / LAYERS), bx = cx_(c), bz = cz_(c), by = h[best];
        if (by < 0.4 && bd * RES < 4) {
          // Walk back down the distance field to the reached ground, opening the way.
          let m = c;
          while (dist[m] > 0) {
            const i = m % nx, j = Math.floor(m / nx);
            let next = m;
            for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (j + dj) * nx + i + di; if (dist[k] >= 0 && dist[k] < dist[next]) next = k; }
            if (next === m) break;
            m = next;
            around(cx_(m), cz_(m), 0.8, cc => { if (Number.isNaN(h[cc * LAYERS]) && !blocked(cx_(cc), cz_(cc))) h[cc * LAYERS] = 0; });
          }
          nav.gaps = [{ x: bx, z: bz }];
        } else {
          // A core on the nearest reached ground that fits one.
          const hw = CORE / 2;
          let at = null, ad = Infinity;
          for (let dz = -40; dz <= 40; dz += 1) for (let dx = -40; dx <= 40; dx += 1) {
            const d = hyp(dx, dz), x = bx + dx, z = bz + dz;
            if (d < ad && !nearFloor(x, z) && groundSquare(x, z, 1, 0, hw)) { ad = d; at = { x, z }; }
          }
          if (at) {
            let bottom = null;
            const [ux0, uz0] = norm(bx - at.x, bz - at.z);
            for (const [ux, uz] of [[ux0, uz0], [-uz0, ux0], [uz0, -ux0], [-ux0, -uz0]]) {
              const px = at.x + ux * (hw + 0.7), pz = at.z + uz * (hw + 0.7), cc = cellOf(px, pz);
              if (cc >= 0 && h[cc * LAYERS] === 0 && reach[cc * LAYERS]) { bottom = { x: px, y: 0, z: pz, fx: ux, fz: uz }; break; }
            }
            if (bottom) {
              const blk = blocks.get(mine.sec) || {};
              cores.push({ x: at.x, z: at.z, nx: 1, nz: 0, H: by, tier: mine.tier, sec: mine.sec, name: blk.name, size: CORE, bottom, top: { x: bx, y: by, z: bz, fx: 0, fz: 0 }, extra: true });
              nav.link();
            }
          }
        }
      }
    }
  }
  return nav;
}

function navMethods(nav) {
  const { h, nx, nz, N, res, gx0, gz0 } = nav;
  const L = LAYERS;
  const cellOf = nav.cellOf;
  // The node (cell * LAYERS + layer) at a point, on the layer nearest height y (within `tol`
  // of it), or -1. With `search`, the nearest walkable cell within that many metres.
  function nodeAt(x, y, z, search = 0, tol = 1.2) {
    const c = cellOf(x, z);
    const pick = cc => {
      let best = -1, bd = tol;
      for (let k = 0; k < L; k++) { const v = h[cc * L + k]; if (!Number.isNaN(v) && Math.abs(v - y) <= bd) { bd = Math.abs(v - y); best = cc * L + k; } }
      return best;
    };
    if (c >= 0) { const n = pick(c); if (n >= 0 || !search) return n; }
    if (!search) return -1;
    const ci = Math.floor((x - gx0) / res), cj = Math.floor((z - gz0) / res), R = Math.ceil(search / res);
    let best = -1, bd = Infinity;
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
      const d = Math.hypot(i - ci, j - cj);
      if (d > R || d >= bd) continue;
      const n = pick(j * nx + i);
      if (n >= 0) { bd = d; best = n; }
    }
    return best;
  }
  const hOf = n => h[n];
  const posOf = n => { const c = Math.floor(n / L); return { x: gx0 + (c % nx + 0.5) * res, y: h[n], z: gz0 + (Math.floor(c / nx) + 0.5) * res }; };
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  // The layer of cell c that a person at height y steps onto, or -1.
  const stepLayer = (c, y, lim) => {
    let best = -1, bd = lim;
    for (let k = 0; k < L; k++) { const v = h[c * L + k]; if (!Number.isNaN(v) && Math.abs(v - y) <= bd) { bd = Math.abs(v - y); best = k; } }
    return best;
  };
  // Stair cores join their two doors.
  const portal = new Map();
  const link = () => { portal.clear(); for (const core of nav.cores) {
    const a = nodeAt(core.bottom.x, 0, core.bottom.z, 1.5), b = nodeAt(core.top.x, core.top.y, core.top.z, 1.5, 0.6);
    if (a < 0 || b < 0) { core.dead = true; continue; }
    core.a = a; core.b = b;
    const cost = core.H * 2.2 + 6;
    (portal.get(a) || portal.set(a, []).get(a)).push([b, cost, core]);
    (portal.get(b) || portal.set(b, []).get(b)).push([a, cost, core]);
  } };
  function neighbours(n, fn) {
    const c = Math.floor(n / L), i = c % nx, j = Math.floor(c / nx), y = h[n];
    for (const [di, dj, w] of DIRS) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
      const lim = STEP * w;
      const k = stepLayer(jj * nx + ii, y, lim);
      if (k < 0) continue;
      // No cutting a corner past something in the way.
      if (w > 1 && (stepLayer(j * nx + ii, y, STEP) < 0 || stepLayer(jj * nx + i, y, STEP) < 0)) continue;
      const m = (jj * nx + ii) * L + k;
      fn(m, w * res * (1 + Math.abs(h[m] - y) * 1.5));
    }
    const p = portal.get(n);
    if (p) for (const [m, cost] of p) fn(m, cost);
  }
  function flood(from) {
    const seen = new Uint8Array(N * L);
    const stack = [];
    for (const f of [].concat(from)) if (f >= 0 && !seen[f]) { seen[f] = 1; stack.push(f); }
    while (stack.length) { const n = stack.pop(); neighbours(n, m => { if (!seen[m]) { seen[m] = 1; stack.push(m); } }); }
    return seen;
  }
  let g = null, f = null, came = null, stamp = null, round = 0;
  // A* from one node to another: the nodes on the way, or null.
  function search(a, b, limit = 400000) {
    if (a < 0 || b < 0) return null;
    if (!g) { g = new Float32Array(N * L); f = new Float32Array(N * L); came = new Int32Array(N * L); stamp = new Uint16Array(N * L); }
    round = (round + 1) % 65535 || 1;
    if (round === 1) stamp.fill(0);
    const bp = posOf(b);
    const hq = n => { const p = posOf(n); return Math.hypot(p.x - bp.x, p.z - bp.z); };
    const heap = new Heap(f);
    stamp[a] = round; g[a] = 0; f[a] = hq(a); came[a] = -1; heap.push(a);
    const closed = new Set();
    let count = 0;
    while (heap.size) {
      const n = heap.pop();
      if (n === b) {
        const out = [];
        for (let m = b; m >= 0; m = came[m]) out.push(m);
        return out.reverse();
      }
      if (closed.has(n)) continue;
      closed.add(n);
      if (++count > limit) return null;
      neighbours(n, (m, cost) => {
        const ng = g[n] + cost;
        if (stamp[m] === round && ng >= g[m]) return;
        stamp[m] = round; g[m] = ng; f[m] = ng + hq(m); came[m] = n;
        heap.push(m);
      });
    }
    return null;
  }
  // A path as points: straight stretches where nothing is in the way, and a `core` on the
  // points either side of a stair core.
  function path(from, to) {
    const a = nodeAt(from.x, from.y, from.z, 2), b = nodeAt(to.x, to.y, to.z, 2.5, 1.5);
    const nodes = search(a, b);
    if (!nodes) return null;
    const pts = [];
    for (let k = 0; k < nodes.length; k++) {
      const p = posOf(nodes[k]);
      const pv = portal.get(nodes[k]);
      const next = nodes[k + 1];
      const link = pv && next != null ? pv.find(([m]) => m === next) : null;
      if (link) p.core = link[2];
      pts.push(p);
    }
    return simplify(pts);
  }
  // Drops points a straight walk passes anyway.
  function simplify(pts) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = Math.min(pts.length - 1, i + 1);
      for (let k = i + 2; k < pts.length && k < i + 80; k++) {
        if (pts[k - 1].core) break;
        if (clear(pts[i], pts[k])) j = k; else break;
      }
      if (pts[i].core) j = i + 1;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }
  function clear(p, q) {
    const d = Math.hypot(q.x - p.x, q.z - p.z), n = Math.ceil(d / (res * 0.5));
    let y = p.y;
    for (let k = 1; k <= n; k++) {
      const x = p.x + (q.x - p.x) * k / n, z = p.z + (q.z - p.z) * k / n, c = cellOf(x, z);
      if (c < 0) return false;
      const l = stepLayer(c, y, STEP * 0.6);
      if (l < 0) return false;
      // A clear line also stays off the cells right next to something in the way.
      y = h[c * L + l];
    }
    return Math.abs(y - q.y) < 0.4;
  }
  // Where a person at (x, y, z) stands after a step to (x2, z2): the floor's height there, or
  // null where they cannot go.
  function floorAt(x2, z2, y) {
    const c = cellOf(x2, z2);
    if (c < 0) return null;
    const k = stepLayer(c, y, STEP * 1.25);
    return k < 0 ? null : h[c * L + k];
  }
  // The first walkable floor along a ray (a tap or click on the venue), or null.
  function pick(ox, oy, oz, dx, dy, dz, max = 260) {
    let py = oy;
    for (let t = 0.5; t < max; t += 0.3) {
      const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t, c = cellOf(x, z);
      if (c >= 0) for (let k = 0; k < L; k++) {
        const v = h[c * L + k];
        if (!Number.isNaN(v) && py >= v - 0.05 && y <= v + 0.05) return { x, y: v, z };
      }
      py = y;
      if (y < -1) break;
    }
    return null;
  }
  return { nodeAt, posOf, hOf, flood, search, path, floorAt, pick, portal, stepLayer, link };
}

// Where walk mode starts for a seat: the gate nearest the seat's way in.
export function startFor(nav, seat) {
  let goal = { x: seat.x, z: seat.z };
  if (seat.tier) {
    const own = nav.cores.filter(c => !c.dead && c.tier === seat.tier);
    if (own.length) goal = own.reduce((a, c) => (Math.hypot(c.x - seat.x, c.z - seat.z) < Math.hypot(a.x - seat.x, a.z - seat.z) ? c : a)).bottom;
  } else if (nav.tunnels.length) {
    goal = { x: nav.tunnels[0].x1, z: nav.tunnels[0].z1 };
  }
  return nav.gates.reduce((a, g) => (Math.hypot(g.x - goal.x, g.z - goal.z) < Math.hypot(a.x - goal.x, a.z - goal.z) ? g : a));
}
