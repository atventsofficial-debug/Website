// The size to take, for the outfit page's pieces (js/tryon.js). Pure functions, no page: tested in
// test/outfit-fit.test.mjs.
//
// Size: from the fan's height, weight and how they like it to fit, the size most Indonesian
// shops' charts would give (they size by weight first, then by height). The shop's own chart is
// what counts; the page says so.

const MEN = ['S', 'M', 'L', 'XL', 'XXL'];
const WOMEN = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
// Shoes come in EU sizes.
const MEN_EU = ['39', '40', '41', '42', '43', '44', '45'];
const WOMEN_EU = ['36', '37', '38', '39', '40', '41'];
// The pieces sized by the body: the size finder (height and weight) answers for these.
export const bodySized = o => ['top', 'outer', 'bottom', 'dress'].includes(o?.cat);
// One size fits all: a cap, a hijab.
const oneSize = o => o?.cat === 'hat' || o?.cat === 'hijab';
// The sizes a piece comes in, as the page offers them: a hat or a hijab is one size, shoes go by
// EU size, and a belt or socks have their own chart on the shop page (none here).
export const sizesOf = (o, g = 'm') => {
  if (oneSize(o)) return ['One size'];
  if (o?.cat === 'shoes') return g === 'f' ? WOMEN_EU : MEN_EU;
  if (!bodySized(o)) return [];
  return g === 'f' ? WOMEN : MEN;
};
// The heaviest weight (kg) for each size, as the charts put it.
const MEN_KG = [55, 65, 75, 85, Infinity];
const WOMEN_KG = [43, 50, 57, 65, 75, Infinity];

export function checkBody({ height, weight } = {}) {
  const h = Number(height), w = Number(weight);
  if (!(h >= 120 && h <= 230)) return { error: 'Height in cm, between 120 and 230.', field: 'height' };
  if (!(w >= 30 && w <= 250)) return { error: 'Weight in kg, between 30 and 250.', field: 'weight' };
  return { height: h, weight: w };
}

// The size for a piece: { size, note }. g: 'm' or 'f' (who the look is for); fit:
// 'regular' or 'loose' (one size up).
export function sizeFor(o, { g = 'm', height, weight, fit = 'regular' } = {}) {
  if (o?.cat === 'hijab') return { size: 'One size', note: 'Check the length and width on the shop page.' };
  if (o?.cat === 'hat') return { size: 'One size', note: /beanie/i.test(o.id) ? 'Stretches to fit.' : 'Adjustable at the back.' };
  if (o && !bodySized(o)) return { error: 'Check the size chart on the shop page.' };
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
