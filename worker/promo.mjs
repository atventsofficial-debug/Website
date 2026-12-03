// The December promo's quota (PROMO in js/order.js), counted in the order book (D1).
//
// One row per order made at the promo price. A row is 'held' from the moment the order is
// made until it is paid ('paid') or closed (the row goes). A held row counts only while its
// payment can still be made (HOLD), so an order nobody pays gives its slot back on its own.
// The slot is taken by one INSERT … SELECT … WHERE count < quota: D1 runs one statement at a
// time, so two buyers can never take the last slot together, however many press Pay at once.
// The browser never says whether an order is a promo one: the Worker decides, from this table.
import { PROMO, inPromoMonth } from '../js/order.js';
import { db } from './orders.mjs';

const SCHEMA = `CREATE TABLE IF NOT EXISTS promo_slots (
  order_id TEXT PRIMARY KEY,
  promo TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'held',
  created_at INTEGER NOT NULL,
  paid_at INTEGER
)`;
const INDEX = 'CREATE INDEX IF NOT EXISTS promo_slots_by_promo ON promo_slots (promo, state, created_at)';

const ready = new WeakMap();
async function slots(env) {
  const d = await db(env);
  if (!d) return null;
  if (!ready.has(d)) ready.set(d, d.prepare(SCHEMA).run().then(() => d.prepare(INDEX).run()).catch(err => { ready.delete(d); throw err; }));
  await ready.get(d);
  return d;
}

// The promo can be ended early from the Cloudflare dashboard: PROMO = 'off'.
export const promoSwitchedOff = env => String(env?.PROMO ?? '').trim().toLowerCase() === 'off';
const running = (env, now) => !promoSwitchedOff(env) && inPromoMonth(now);

// The slots taken: paid ones, and held ones whose payment is still open.
const TAKEN = `SELECT COUNT(*) AS n FROM promo_slots WHERE promo = ?1 AND (state = 'paid' OR created_at > ?2)`;

// What the page shows: on or not, and how many slots are left of the quota. Without the order
// book (a local run) nothing can be counted: the promo runs with the whole quota shown.
export async function promoState(env, hold, now = Date.now()) {
  const base = { id: PROMO.id, quota: PROMO.quota, seat: PROMO.seat, plus: PROMO.plus, until: new Date(PROMO.until).toISOString() };
  if (!running(env, now)) return { ...base, active: false, left: 0 };
  const d = await slots(env);
  if (!d) return { ...base, active: true, left: PROMO.quota };
  const row = await d.prepare(TAKEN).bind(PROMO.id, now - hold).first();
  const left = Math.max(0, PROMO.quota - Number(row?.n || 0));
  return { ...base, active: left > 0, left };
}

// Takes a slot for this order, or says there is none left. True means the order is made at
// the promo price.
export async function takeSlot(env, id, hold, now = Date.now()) {
  if (!running(env, now)) return false;
  const d = await slots(env);
  if (!d) return true;
  const r = await d.prepare(`INSERT OR IGNORE INTO promo_slots (order_id, promo, state, created_at)
    SELECT ?3, ?1, 'held', ?4 WHERE (${TAKEN}) < ?5`).bind(PROMO.id, now - hold, id, now, PROMO.quota).run();
  return Number(r?.meta?.changes || 0) === 1;
}

// Paid: the slot is the buyer's for good.
export async function keepSlot(env, id, now = Date.now()) {
  const d = await slots(env);
  if (!d) return;
  await d.prepare(`UPDATE promo_slots SET state = 'paid', paid_at = COALESCE(paid_at, ?2) WHERE order_id = ?1`).bind(id, now).run();
}

// Not paid (closed, expired, refused, refunded), or the order could not be made: the slot
// goes back to the quota.
export async function freeSlot(env, id) {
  const d = await slots(env);
  if (!d) return;
  await d.prepare(`DELETE FROM promo_slots WHERE order_id = ?1`).bind(id).run();
}
