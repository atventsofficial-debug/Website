// Name on your seat (worker/seatnames.mjs, js/seatname.js): the first name and avatar a fan
// shows on their seat in the 3D, written only once the order is paid, switched off from My 3D
// passes, and never with the email, the full name or the order id. D1 by an in-memory SQLite.
//
//   node --test test/seatnames.test.mjs
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { writeWorkerCatalog } from '../scripts/worker-catalog.mjs';
import { EVENTS, getEvent, isConcert } from '../js/events.js';
import { cleanSeatName, firstNameOf, avatarOf, checkSeatName, NAME_MAX, AVATARS } from '../js/seatname.js';

writeWorkerCatalog(path.resolve(new URL('..', import.meta.url).pathname));
const { default: worker } = await import('../worker/index.mjs');
const { concert } = await import('../worker/catalog.mjs');
const { signTeam } = await import('../worker/team.mjs');
const { saveOrder, setStatus } = await import('../worker/orders.mjs');
const { askSeatName, publishSeatName, seatNamesOf } = await import('../worker/seatnames.mjs');
const { signPass } = await import('../worker/passkey.mjs');

const KEY = 'SB-Mid-server-TESTKEY0123456789abcdef';
const ORIGIN = 'https://atvents.com';
const GOOGLE = '123456789012-abcdefghijklmnopqrstuvwxyz012345.apps.googleusercontent.com';
const OWNER = 'owner@gmail.com';

function fakeD1() {
  const db = new DatabaseSync(':memory:');
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
  });
  return { prepare: sql => stmt(sql), all: sql => db.prepare(sql).all() };
}

let db;
const env = (more = {}) => ({ MIDTRANS_SERVER_KEY: KEY, GOOGLE_CLIENT_ID: GOOGLE, ADMIN_EMAILS: OWNER, DB: db, ASSETS: { fetch: async () => new Response('static') }, ...more });
const realLog = console.log, realError = console.error;
beforeEach(() => { db = fakeD1(); console.log = () => {}; console.error = () => {}; });
afterEach(() => { console.log = realLog; console.error = realError; });
const ctx = { waitUntil: () => {} };
const DEVICE = 'device-aaaaaaaaaaaaaaaa';
const req = (p, init = {}) => worker.fetch(new Request(`${ORIGIN}${p}`, { ...init, headers: { 'x-device': DEVICE, origin: ORIGIN, ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers } }), init.env || env(), ctx);

const live = EVENTS.find(e => isConcert(e.id) && concert(e.id) && concert(e.id).start > Date.now());
const venue = getEvent(live.id);
const seatAt = k => venue.seats[Math.floor(venue.seats.length * k)];

async function teamPass(name, seatName, seat = seatAt(0.5)) {
  const t = await signTeam(KEY, OWNER);
  const r = await req('/api/team/passes', { method: 'POST', headers: { 'x-team-key': t.key }, body: JSON.stringify({ eventId: live.id, cat: seat.cat, seat: seat.id, name, ...(seatName === undefined ? {} : { seatName }) }) });
  assert.equal(r.status, 201);
  return r.json();
}
const names = async () => (await req(`/api/seat-names?event=${live.id}`)).json();

test('the first name: the first word, letters and digits and . - \' @ only, 14 at most', () => {
  assert.equal(firstNameOf('Agus Pratama'), 'Agus');
  assert.equal(firstNameOf('  Sekar   Ayu '), 'Sekar');
  assert.equal(firstNameOf('<img src=x onerror=alert(1)>'), 'img');
  assert.equal(cleanSeatName('<script>alert("x")</script>'), 'scriptalertxscript'.slice(0, NAME_MAX));
  assert.equal(firstNameOf('Bayu🔥🎤'), 'Bayu');
  assert.equal(firstNameOf('Maximiliansupercalifragilistic'), 'Maximiliansupe');
  assert.equal(firstNameOf('Ö\'Brien-Ng'), 'Ö\'Brien-Ng');
  assert.equal(firstNameOf('@tyysonnn'), '@tyysonnn');
  assert.equal(firstNameOf('🔥🔥'), '');
  assert.equal(cleanSeatName('Dimas.'), 'Dimas.');
  assert.ok([...firstNameOf('Ääääääääääääääääää')].length <= NAME_MAX);
});

test('the avatar comes from the email, the same each time, 1 to 10', () => {
  const a = avatarOf('Agus@Example.com');
  assert.equal(a, avatarOf(' agus@example.com '));
  const seen = new Set(Array.from({ length: 200 }, (_, i) => avatarOf(`fan${i}@gmail.com`)));
  assert.ok([...seen].every(n => n >= 1 && n <= AVATARS));
  assert.ok(seen.size === AVATARS, 'every avatar is used');
  assert.deepEqual(checkSeatName({ show: true, avatar: 3 }), { show: true, avatar: 3 });
  assert.deepEqual(checkSeatName({ show: false, avatar: 99 }), { show: false, avatar: 0 });
  assert.equal(checkSeatName('yes'), null);
});

test('a name goes on the seat only once its order is paid, and an upgrade adds none', async () => {
  const e = { DB: db };
  const order = (id, o = {}) => ({ id, eventId: live.id, title: live.title, cat: seatAt(0.3).cat, seat: seatAt(0.3).id, seatLabel: 'S', name: 'Agus Pratama', email: 'agus@example.com', amount: 15000, method: 'qris', plan: 'seat', origin: ORIGIN, createdAt: 1, ...o });
  await saveOrder(e, order('PAY-AAAAAAAAAAAAAAAA'));
  await askSeatName(e, 'PAY-AAAAAAAAAAAAAAAA', { show: true, avatar: 4 });
  assert.equal(await publishSeatName(e, 'PAY-AAAAAAAAAAAAAAAA'), false, 'not paid yet');
  assert.equal((await seatNamesOf(e, live.id)).total, 0);
  await setStatus(e, 'PAY-AAAAAAAAAAAAAAAA', 'confirmed');
  assert.equal(await publishSeatName(e, 'PAY-AAAAAAAAAAAAAAAA'), true);
  await publishSeatName(e, 'PAY-AAAAAAAAAAAAAAAA');   // twice is fine
  const r = await seatNamesOf(e, live.id, concert(live.id).cats);
  assert.equal(r.total, 1);
  assert.deepEqual(r.names[0], { n: 'Agus', a: 4, b: concert(live.id).cats[seatAt(0.3).cat], c: seatAt(0.3).cat, s: seatAt(0.3).id });
  // An upgrade on the same seat, paid: still one name.
  await saveOrder(e, order('PAY-BBBBBBBBBBBBBBBB', { base: 'PAY-AAAAAAAAAAAAAAAA', plan: 'plus' }));
  await askSeatName(e, 'PAY-BBBBBBBBBBBBBBBB', { show: true, avatar: 2 });
  await setStatus(e, 'PAY-BBBBBBBBBBBBBBBB', 'confirmed');
  assert.equal(await publishSeatName(e, 'PAY-BBBBBBBBBBBBBBBB'), false);
  // Switched off at checkout: nothing kept at all.
  await saveOrder(e, order('PAY-CCCCCCCCCCCCCCCC', { seat: seatAt(0.31).id }));
  assert.equal(await askSeatName(e, 'PAY-CCCCCCCCCCCCCCCC', { show: false, avatar: 2 }), false);
  await setStatus(e, 'PAY-CCCCCCCCCCCCCCCC', 'confirmed');
  assert.equal(await publishSeatName(e, 'PAY-CCCCCCCCCCCCCCCC'), false);
  assert.equal((await seatNamesOf(e, live.id)).total, 1);
});

test('GET /api/seat-names: first name, avatar, category and seat; never the email, the full name or the order', async () => {
  const p = await teamPass('Agus Pratama', { show: true, avatar: 7 });
  await teamPass('Sekar Ayu', { show: true }, seatAt(0.52));
  await teamPass('Hidden Person', { show: false }, seatAt(0.53));
  await teamPass('No Choice', undefined, seatAt(0.54));
  const r = await req(`/api/seat-names?event=${live.id}`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'public, max-age=60');
  const d = await r.json();
  assert.equal(d.total, 2);
  assert.deepEqual(d.names.map(x => x.n).sort(), ['Agus', 'Sekar']);
  assert.equal(d.names.find(x => x.n === 'Agus').a, 7);
  assert.equal(d.names.find(x => x.n === 'Sekar').a, avatarOf(OWNER));
  const text = JSON.stringify(d);
  for (const bad of [OWNER, 'Pratama', 'Ayu', 'Hidden', p.id, 'PAY-']) assert.ok(!text.includes(bad), `no ${bad}`);
  assert.equal(Object.values(d.totals).reduce((a, b) => a + b, 0), 2);
  assert.equal((await req('/api/seat-names?event=evt-nope')).status, 404);
  assert.equal((await req(`/api/seat-names?event=${live.id}`, { method: 'POST' })).status, 405);
  // Without the order book: an empty list, not an error.
  assert.deepEqual((await (await req(`/api/seat-names?event=${live.id}`, { env: env({ DB: undefined }) })).json()).names, []);
});

test('an injection attempt or an emoji in the name is cleaned before it is stored', async () => {
  await teamPass('<img src=x onerror=alert(1)> Jahat', { show: true });
  await teamPass('🔥Bayu🔥 X', { show: true }, seatAt(0.6));
  await teamPass('"><svg/onload=alert(1)>', { show: true }, seatAt(0.61));
  const d = await names();
  assert.ok(d.names.every(x => !/[<>"/=()]/.test(x.n)), 'no tags, quotes or brackets');
  assert.ok(d.names.every(x => /^[\p{L}\p{M}\p{N} .'@-]{1,14}$/u.test(x.n)));
  assert.ok(d.names.some(x => x.n === 'Bayu'));
});

test('My 3D passes: hide the name and it leaves the list; show it again; pick another avatar', async () => {
  const p = await teamPass('Dimas Putra', { show: true, avatar: 2 });
  const h = { 'x-pass-token': p.token };
  assert.deepEqual(await (await req(`/api/passes/${p.id}/seat-name`, { headers: h })).json(), { visible: true, name: 'Dimas', avatar: 2 });
  const off = await req(`/api/passes/${p.id}/seat-name`, { method: 'PUT', headers: h, body: JSON.stringify({ visible: false }) });
  assert.deepEqual(await off.json(), { visible: false, name: 'Dimas', avatar: 2 });
  assert.equal((await names()).total, 0);
  const on = await req(`/api/passes/${p.id}/seat-name`, { method: 'PUT', headers: h, body: JSON.stringify({ visible: true, avatar: 9 }) });
  assert.deepEqual(await on.json(), { visible: true, name: 'Dimas', avatar: 9 });
  assert.equal((await names()).names[0].a, 9);
  // A pass paid with the name switched off can show it later.
  const q = await teamPass('Tia Lestari', { show: false }, seatAt(0.7));
  const hq = { 'x-pass-token': q.token };
  assert.equal((await (await req(`/api/passes/${q.id}/seat-name`, { headers: hq })).json()).visible, false);
  await req(`/api/passes/${q.id}/seat-name`, { method: 'PUT', headers: hq, body: JSON.stringify({ visible: true }) });
  assert.deepEqual((await names()).names.map(x => x.n).sort(), ['Dimas', 'Tia']);
  // Bad asks.
  assert.equal((await req(`/api/passes/${p.id}/seat-name`, { method: 'PUT', headers: h, body: JSON.stringify({ visible: 'no' }) })).status, 400);
  assert.equal((await req(`/api/passes/${p.id}/seat-name`, { method: 'PUT', headers: { 'x-pass-token': q.token }, body: JSON.stringify({ visible: false }) })).status, 404);
  assert.equal((await req(`/api/passes/${p.id}/seat-name`, { method: 'PUT', headers: { ...h, origin: 'https://evil.example' }, body: JSON.stringify({ visible: false }) })).status, 403);
  assert.equal((await req(`/api/passes/${p.id}/seat-name`, { method: 'DELETE', headers: h })).status, 405);
});

test('an unpaid pass cannot show a name', async () => {
  const e = { DB: db };
  const s = seatAt(0.4);
  await saveOrder(e, { id: 'PAY-DDDDDDDDDDDDDDDD', eventId: live.id, title: live.title, cat: s.cat, seat: s.id, seatLabel: 'S', name: 'Eka', email: 'eka@example.com', amount: 15000, method: 'qris', plan: 'seat', origin: ORIGIN, createdAt: Date.now() });
  const token = await signPass(KEY, { id: 'PAY-DDDDDDDDDDDDDDDD', eventId: live.id, cat: s.cat, seat: s.id, createdAt: Date.now(), plan: 'seat', amount: 15000, ticket: '' });
  const r = await req('/api/passes/PAY-DDDDDDDDDDDDDDDD/seat-name', { method: 'PUT', headers: { 'x-pass-token': token }, body: JSON.stringify({ visible: true }) });
  assert.equal(r.status, 403);
  assert.equal((await names()).total, 0);
});

test('the tables are new ones: the orders table keeps its columns', async () => {
  await teamPass('Agus', { show: true });
  const cols = db.all("SELECT name FROM pragma_table_info('orders')").map(c => c.name);
  assert.ok(!cols.some(c => /seat_name|avatar|show/.test(c)));
  const tables = db.all("SELECT name FROM sqlite_master WHERE type = 'table'").map(t => t.name);
  assert.ok(tables.includes('seat_names') && tables.includes('seat_name_asks'));
});
