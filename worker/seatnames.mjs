// Name on your seat, in D1 next to the order book (orders.mjs). At checkout the fan chooses to
// show their first name on their seat, with an avatar (js/seatname.js); the choice waits in
// seat_name_asks until the order is paid, and only then is a row written in seat_names. The
// concert's 3D view reads the shown rows (GET /api/seat-names?event=<id>, cached at the edge
// for a minute): the first name, the avatar, the category and the seat. Never the email, the
// full name or the order id.
//
// The fan can hide or show it again from My 3D passes (PUT /api/passes/<id>/seat-name). The
// tables are made on first use and only ever added: nothing in `orders` changes.
import { db as orderBook } from './orders.mjs';
import { firstNameOf, avatarOf, avatarNo } from '../js/seatname.js';

const NAMES = `CREATE TABLE IF NOT EXISTS seat_names (
  order_id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  block TEXT NOT NULL,
  seat TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar INTEGER NOT NULL,
  visible INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
)`;
const INDEX = 'CREATE INDEX IF NOT EXISTS seat_names_event ON seat_names (event_id, visible, created_at)';
// What the checkout asked for, kept until the order is paid.
const ASKS = `CREATE TABLE IF NOT EXISTS seat_name_asks (
  order_id TEXT PRIMARY KEY,
  avatar INTEGER NOT NULL,
  created_at INTEGER NOT NULL
)`;

// The newest names a concert's 3D view gets: plenty for a full stadium's pins (one per block)
// and the people round a seat, in about 100 KB.
export const MAX_NAMES = 2500;
export const CACHE_SECONDS = 60;

const ready = new WeakMap();
async function db(env) {
  const d = await orderBook(env);
  if (!d) return null;
  if (!ready.has(d)) ready.set(d, (async () => {
    await d.prepare(NAMES).run();
    await d.prepare(INDEX).run();
    await d.prepare(ASKS).run();
  })().catch(err => { ready.delete(d); throw err; }));
  await ready.get(d);
  return d;
}

// At checkout: the fan wants their name on the seat. Nothing shows until the order is paid.
export async function askSeatName(env, orderId, ask, now = Date.now()) {
  if (!ask?.show) return false;
  const d = await db(env);
  if (!d) return false;
  await d.prepare('INSERT OR REPLACE INTO seat_name_asks (order_id, avatar, created_at) VALUES (?, ?, ?)').bind(orderId, avatarNo(ask.avatar), now).run();
  return true;
}

// The order is paid: its name goes on the seat, if the checkout asked for it. Safe to call
// more than once. An upgrade (an order on another pass's seat) adds no second name.
export async function publishSeatName(env, orderId, now = Date.now()) {
  const d = await db(env);
  if (!d) return false;
  const o = await d.prepare(`SELECT o.id, o.event_id, o.cat, o.seat, o.name, o.email, o.status, o.base, a.avatar
    FROM orders o JOIN seat_name_asks a ON a.order_id = o.id WHERE o.id = ?`).bind(orderId).first();
  if (!o || o.status !== 'confirmed' || o.base) return false;
  const name = firstNameOf(o.name);
  if (!name) return false;
  await d.prepare(`INSERT OR IGNORE INTO seat_names (order_id, event_id, block, seat, name, avatar, visible, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)`).bind(o.id, o.event_id, o.cat, o.seat, name, avatarNo(o.avatar) || avatarOf(o.email), now).run();
  await d.prepare('DELETE FROM seat_name_asks WHERE order_id = ?').bind(orderId).run();
  return true;
}

// A paid pass's own row, for its switch in My 3D passes: { visible, name, avatar }, or the name
// it would show when there is none yet.
export async function seatNameOf(env, orderId) {
  const d = await db(env);
  if (!d) return null;
  const r = await d.prepare('SELECT name, avatar, visible FROM seat_names WHERE order_id = ?').bind(orderId).first();
  if (r) return { visible: !!r.visible, name: r.name, avatar: r.avatar };
  const o = await d.prepare('SELECT name, email FROM orders WHERE id = ?').bind(orderId).first();
  return o ? { visible: false, name: firstNameOf(o.name), avatar: avatarOf(o.email) } : null;
}

// Show or hide a paid pass's name (and change its avatar). A pass paid without the name
// switched on gets its row the first time it is shown. Returns the row, or null for an order
// the book does not know.
export async function setSeatName(env, orderId, { visible, avatar } = {}, now = Date.now()) {
  const d = await db(env);
  if (!d) return null;
  const o = await d.prepare("SELECT id, event_id, cat, seat, name, email, base FROM orders WHERE id = ? AND status = 'confirmed'").bind(orderId).first();
  if (!o || o.base) return null;
  const av = avatarNo(Number(avatar));
  const have = await d.prepare('SELECT order_id FROM seat_names WHERE order_id = ?').bind(orderId).first();
  if (!have) {
    if (!visible) return { visible: false, name: firstNameOf(o.name), avatar: av || avatarOf(o.email), eventId: o.event_id };
    const name = firstNameOf(o.name);
    if (!name) return null;
    await d.prepare(`INSERT OR IGNORE INTO seat_names (order_id, event_id, block, seat, name, avatar, visible, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)`).bind(o.id, o.event_id, o.cat, o.seat, name, av || avatarOf(o.email), now).run();
  } else {
    await d.prepare('UPDATE seat_names SET visible = ?, avatar = CASE WHEN ? > 0 THEN ? ELSE avatar END WHERE order_id = ?').bind(visible ? 1 : 0, av, av, orderId).run();
  }
  return { ...(await seatNameOf(env, orderId)), eventId: o.event_id };
}

// GET /api/seat-names: the shown names of one concert, newest first, and how many per
// category. `cats` names the concert's categories (catalog). Only what other fans may see.
export async function seatNamesOf(env, eventId, cats = {}) {
  const d = await db(env);
  if (!d) return { names: [], totals: {}, total: 0 };
  const r = await d.prepare(`SELECT block, seat, name, avatar FROM seat_names WHERE event_id = ? AND visible = 1 ORDER BY created_at DESC LIMIT ${MAX_NAMES}`).bind(eventId).all();
  const names = [], totals = {};
  for (const x of r?.results || []) {
    const b = Object.hasOwn(cats, x.block) ? cats[x.block] : x.block;
    totals[b] = (totals[b] || 0) + 1;
    names.push({ n: x.name, a: avatarNo(x.avatar) || 1, b, c: x.block, s: x.seat });
  }
  return { names, totals, total: names.length };
}

// A month after the show (fans.mjs KEEP_AFTER) a concert's names are deleted.
export async function dropSeatNames(env, eventId) {
  const d = await db(env);
  if (!d) return;
  await d.prepare('DELETE FROM seat_names WHERE event_id = ?').bind(eventId).run();
}
