// Size and styling for the outfit rack (js/tryon.js). Pure functions, no page: tested in
// test/outfit-fit.test.mjs.
//
// Size: from the fan's height, weight and how they like it to fit, the size most Indonesian
// shops' charts would give (they size by weight first, then by height). The shop's own chart is
// what counts; the page says so.
//
// Styling: for the piece on show, the pieces from the rack that go with it: one from each other
// kind (a top under a jacket, a jacket over a top, a hat), plain colours first, as they go with
// anything.

const MEN = ['S', 'M', 'L', 'XL', 'XXL'];
const WOMEN = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
// The heaviest weight (kg) for each size, as the charts put it.
const MEN_KG = [55, 65, 75, 85, Infinity];
const WOMEN_KG = [43, 50, 57, 65, 75, Infinity];

export function checkBody({ height, weight } = {}) {
  const h = Number(height), w = Number(weight);
  if (!(h >= 120 && h <= 230)) return { error: 'Height in cm, between 120 and 230.', field: 'height' };
  if (!(w >= 30 && w <= 250)) return { error: 'Weight in kg, between 30 and 250.', field: 'weight' };
  return { height: h, weight: w };
}

// The size for a piece: { size, note }. g: 'm' or 'f' (the fan's choice in the rack); fit:
// 'regular' or 'loose' (one size up).
export function sizeFor(o, { g = 'm', height, weight, fit = 'regular' } = {}) {
  if (o?.cat === 'hat') return { size: 'One size', note: /beanie/i.test(o.id) ? 'Stretches to fit.' : 'Adjustable at the back.' };
  const body = checkBody({ height, weight });
  if (body.error) return { error: body.error, field: body.field };
  const women = g === 'f';
  const sizes = women ? WOMEN : MEN, kg = women ? WOMEN_KG : MEN_KG;
  let i = kg.findIndex(k => body.weight <= k);
  // Tall for the weight: the body is longer than the size's length.
  const tall = women ? [158, 165, 170, 175] : [168, 175, 182, 188];
  const byHeight = tall.filter(t => body.height > t).length;
  if (byHeight >= i + 2) i = Math.min(sizes.length - 1, i + 1);
  if (fit === 'loose') i++;
  i = Math.max(0, Math.min(sizes.length - 1, i));
  return { size: sizes[i], note: 'Check the size chart on the shop page before you buy.' };
}

const NEUTRAL = /black|white|grey|gray|cream|ivory|beige|camel|brown|navy|denim|khaki|charcoal|stone|tan|off-white/i;
const colorOf = o => String(o?.color || '').toLowerCase();
export const isNeutral = o => NEUTRAL.test(colorOf(o));

// What goes with each kind of piece.
const WITH = { top: ['outer', 'hat'], outer: ['top', 'hat'], dress: ['outer', 'hat'], hat: ['top', 'outer'] };

// Up to `n` pieces from `all` that go with `o`, for a fan who picked `g`.
export function stylingFor(o, all, { g = 'm', n = 3 } = {}) {
  if (!o) return [];
  const kinds = WITH[o.cat] || [];
  const fits = p => p.id !== o.id && (p.g === 'u' || p.g === g) && kinds.includes(p.cat);
  const main = colorOf(o).split(/[ /]/)[0];
  const score = p => (isNeutral(p) ? 2 : 0) + (isNeutral(o) && !isNeutral(p) ? 1 : 0)
    - (!isNeutral(p) && main && colorOf(p).includes(main) ? 1 : 0) + (p.brand !== o.brand ? 0.5 : 0) + (p.g === g ? 0.25 : 0);
  // Ties broken by the rack's order, so the same piece always gets the same look.
  const ranked = all.map((p, i) => ({ p, i })).filter(({ p }) => fits(p)).sort((a, b) => score(b.p) - score(a.p) || a.i - b.i).map(x => x.p);
  const out = [];
  for (const k of kinds) { const p = ranked.find(x => x.cat === k); if (p) out.push(p); }
  const same = (p, q) => p.brand === q.brand && p.name === q.name;
  for (const p of ranked) { if (out.length >= n) break; if (!out.some(q => q === p || same(p, q))) out.push(p); }
  return out.slice(0, n);
}
