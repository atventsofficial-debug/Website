// Seats on BTS passes bought before the Gelora Bung Karno plan was measured again (14 December
// 2026). The first plan was drawn small: a lower tier of 16 sections and 14 rows, four upper
// stands of 12 rows, and floor blocks with fewer rows. Its seat ids live on in passes and their
// links, so each one is taken to the seat it stands for in the plan now (layouts.js gbkBts).
//
// - Floor (VIP-A-F12, PF-B-C4): the fan chose the row letter and seat number off their ticket,
//   so the same block, row and seat, placed as a typed ticket is.
// - Lower tier (07-F12): sections 1 to 12 are the zone of the same number, which is how fans
//   read them off their tickets; 13 to 16 had no zone, so the zone where that section was.
//   The row goes to the same share of the category's rows, and the seat to the same share of
//   its row.
// - Upper tier (AE2-C5): the half zone where the seat was, the row and seat by share.
//
// Pure, with no imports from layouts.js (which imports this).
import { superPoint } from './seatgeo.js';
import { matchSeat } from './ticket.js';

const RAD = Math.PI / 180, SPACING = 0.62, AISLE = 0.012;
const LOWER = { rx0: 61, rz0: 43, gap: 0.86, from: -11.25, span: 22.5 };
const UPPER = { rx0: 76, rz0: 58, gap: 0.92, sides: { E: [-38, 38], S: [52, 128], W: [142, 218], N: [232, 308] } };
const letter = ch => ch.charCodeAt(0) - 65;

// Where seat `num` of a row from t0 to t1 sat in the first plan (seatgeo.js arcRows, p 0.5):
// its direction from the middle and its share of the row.
function oldArcSeat(t0, t1, rx, rz, num) {
  const N = 240, pts = [], cum = [0];
  for (let k = 0; k <= N; k++) {
    pts.push(superPoint(t0 + (t1 - t0) * k / N, rx, rz, 0.5));
    if (k) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  }
  const L = cum[N], n = Math.max(1, Math.floor(L / SPACING));
  const d = Math.min(L, Math.max(0, (L - n * SPACING) / 2 + (num - 0.5) * SPACING));
  let k = 0;
  while (k < N - 1 && cum[k + 1] < d) k++;
  const f = (d - cum[k]) / (cum[k + 1] - cum[k] || 1);
  const x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, z = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f;
  return { dir: Math.atan2(z, x), share: Math.min(1, Math.max(0, (num - 0.5) / n)) };
}

// The old id as the plan now reads it, or null when it is not one of the first plan's.
function readOld(id) {
  let m = /^(VIP|PF)-([A-D])-([A-Z]{1,2})(\d{1,3})$/.exec(id);
  if (m) return { floor: true, cat: m[1] === 'VIP' ? 'vip' : 'plat', ticket: { sec: m[2], row: m[3], num: m[4] } };
  m = /^(\d{2})-([A-N])(\d{1,3})$/.exec(id);
  if (m) {
    const sec = Number(m[1]) - 1, i = letter(m[2]), num = Number(m[3]);
    if (sec < 0 || sec > 15) return null;
    const plat = i < 4;
    const row = plat ? 1 + Math.round(i / 3 * 25) : 27 + Math.round((i - 4) / 9 * 19);
    const t0 = (LOWER.from + sec * LOWER.span) * RAD + AISLE / 2, t1 = (LOWER.from + (sec + 1) * LOWER.span) * RAD - AISLE / 2;
    const at = oldArcSeat(t0, t1, LOWER.rx0 + i * LOWER.gap, LOWER.rz0 + i * LOWER.gap, num);
    return { tier: 1, cat: plat ? 'plat' : 'cat1', row, ...at, zone: sec < 12 ? `Zone ${sec + 1}` : null };
  }
  m = /^A([ESWN])([1-4])-([A-L])(\d{1,3})$/.exec(id);
  if (m) {
    const [f, t] = UPPER.sides[m[1]], sec = Number(m[2]) - 1, i = letter(m[3]), num = Number(m[4]);
    const span = (t - f) / 4, cat2 = i < 6;
    const row = cat2 ? 1 + Math.round(i / 5 * 11) : 13 + Math.round((i - 6) / 5 * 14);
    const t0 = (f + sec * span) * RAD + AISLE / 2, t1 = (f + (sec + 1) * span) * RAD - AISLE / 2;
    const at = oldArcSeat(t0, t1, UPPER.rx0 + i * UPPER.gap, UPPER.rz0 + i * UPPER.gap, num);
    return { tier: 2, cat: cat2 ? 'cat2' : 'cat3', row, ...at, zone: null };
  }
  return null;
}

const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// The id of the seat in `venue` (the plan now) that an old seat id stands for, or null.
export function btsLegacy(id, venue) {
  const old = readOld(String(id ?? ''));
  if (!old) return null;
  if (old.floor) return matchSeat(venue, old.cat, old.ticket)?.id || null;
  const row = String(old.row);
  const inRow = venue.seats.filter(s => s.tier === old.tier && s.cat === old.cat && s.rowName === row);
  if (!inRow.length) return null;
  const secs = new Map();
  for (const s of inRow) {
    const e = secs.get(s.sec) || { name: s.secName, x: 0, z: 0, seats: [] };
    e.x += s.x; e.z += s.z; e.seats.push(s);
    secs.set(s.sec, e);
  }
  const list = [...secs.values()];
  const sec = (old.zone && list.find(e => e.name === old.zone))
    || list.reduce((best, e) => (turn(Math.atan2(e.z, e.x), old.dir) < turn(Math.atan2(best.z, best.x), old.dir) ? e : best));
  const seats = sec.seats.sort((a, b) => a.num - b.num);
  return seats[Math.round(old.share * (seats.length - 1))].id;
}
