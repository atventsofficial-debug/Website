// A 3D pass order: its price, its id, and the buyer's details. Pure and with no imports, so
// the payment Worker (worker/) checks a buyer exactly the way the page does (rules.js),
// without loading the venues.

// The normal prices: one 3D seat view for one concert (SEAT_PRICE), and 3D Pass Plus
// (PLUS_PRICE). 'seat' is the view from one seat. 'plus' is the same one seat with seat
// compare, show mode, the setlist, eye height and the way to the venue; a fan who has a paid
// seat pass for the concert upgrades it for the difference. A pass key made before there were
// plans carries no plan: it is a 'seat' pass.
// From 1 January 2027 (Organoo, 31 Dec 2026) there is one pass on sale: 3D Pass Plus at
// Rp35.000. The seat view is no longer sold; SEAT_PRICE stays only so a seat pass bought
// before then can still go Plus for the difference (Rp20.000).
export const SEAT_PRICE = 15000;
export const PLUS_PRICE = 35000;
export const PLANS = ['seat', 'plus'];
export const planOf = v => (v === 'plus' ? 'plus' : 'seat');

// The December 2026 promo: Rp15.000 for a seat view and Rp35.000 for Plus (an upgrade costs
// the difference, Rp20.000), for the first 1000 orders paid in December, Jakarta time. The
// Worker counts the slots in the order book (worker/promo.mjs): a slot is held for an order
// while its payment is open and kept once it is paid, so the quota can never be sold twice.
// PROMO = 'off' in the Worker's variables ends it early.
export const PROMO = {
  id: 'des26',
  from: Date.parse('2026-12-01T00:00:00+07:00'),
  until: Date.parse('2027-01-01T00:00:00+07:00'),
  quota: 1000,
  seat: 15000,
  plus: 35000,
};
// The promo has ended (Organoo, 31 Dec 2026): it no longer runs, whatever the date.
export const inPromoMonth = () => false;
// What an order costs: a seat pass, a Plus pass, or a Plus pass bought as an upgrade, at the
// promo price or the normal one.
export function priceOf(plan, upgrade = false, promo = false) {
  const seat = promo ? PROMO.seat : SEAT_PRICE, plus = promo ? PROMO.plus : PLUS_PRICE;
  return planOf(plan) === 'plus' ? (upgrade ? plus - seat : plus) : seat;
}

// The prices the page shows now. The Worker never reads these: it prices every order itself
// with priceOf. The page starts at the promo prices in December and follows what the Worker
// says (/api/config, /api/promo) through setPromo, so the prices on the page change as soon
// as the quota runs out.
export let promoOn = inPromoMonth();
export let ACCESS_FEE = priceOf('plus', false, promoOn);
export let PLUS_FEE = priceOf('plus', false, promoOn);
export let UPGRADE_FEE = priceOf('plus', true, promoOn);
export function setPromo(on) {
  promoOn = !!on;
  ACCESS_FEE = priceOf('plus', false, promoOn);
  PLUS_FEE = priceOf('plus', false, promoOn);
  UPGRADE_FEE = priceOf('plus', true, promoOn);
}
export const formatFee = (n = ACCESS_FEE) => `Rp${n.toLocaleString('id-ID')}`;
// The normal price of what the page shows at a promo price, for the struck-out figure.
export const normalFee = (plan = 'seat', upgrade = false) => priceOf(plan, upgrade, false);
export const feeOf = (plan, upgrade = false) => priceOf(plan, upgrade, promoOn);
export const PAYMENT_ID = /^PAY-[A-Z0-9]{6,24}$/;
// How long the payment form stays open, as on a ticket shop's checkout.
export const PAY_MINUTES = 60;

export const EMAIL = /^[^\s@<>()"',;:]{1,64}@[^\s@<>()"',;:]{1,190}\.[a-z]{2,24}$/i;

// Typed text on one line: control characters and invisible direction marks become spaces,
// so a name cannot reorder what the admin reads.
const LINE_JUNK = /[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g;
export const line = v => String(v ?? '').replace(LINE_JUNK, ' ').trim();
export const email = v => line(v).toLowerCase();
export const isEmail = v => v.length <= 160 && EMAIL.test(v);

// The buyer: a name, an email for the pass and the receipt, and consent to the terms.
export function checkBuyer(d = {}) {
  const name = line(d.name).slice(0, 120), mail = email(d.email);
  if (name.length < 2 || name.length > 80) return { field: 'name', error: 'Please enter your name.' };
  if (!isEmail(mail)) return { field: 'email', error: 'Please enter a valid email. Your pass and receipt go there.' };
  if (d.consent !== true) return { field: 'consent', error: 'Please accept the terms and the privacy policy.' };
  return { buyer: { name, email: mail } };
}
