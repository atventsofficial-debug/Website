// Messages between fans (js/dm.js): a fan with a paid 3D pass writes to another fan of the
// same concert and the same category, from the friend's card in the 3D view. The same rule as
// seeing an Instagram (fans.mjs): CAT 1 writes to CAT 1 only.
//
// Built to stay out of the way of everything else:
//
//   - A class of its own, FanDM, apart from the live chat's ChatRoom: one object per concert
//     and category holds its fans' conversations, so a busy room never slows the chat, the
//     passes or checkout. Its sockets hibernate: a quiet inbox costs nothing.
//   - A fan is known by their seat (one fan per seat in a category). Messages carry the first
//     name and avatar they show on their seat; never an Instagram, an email or a phone.
//   - A first message is a request: the other fan sees it apart until they write back. Until
//     then the opener can send REQUEST_MAX messages, and open NEW_PER_DAY conversations a day.
//   - A fan says at most one thing every EVERY_MS, up to MAX_TEXT characters, with links taken
//     out and rude words masked (chat.mjs cleanText). Block stops the other side writing;
//     Report keeps the conversation for the team and blocks too.
//   - On the free plan Cloudflare stops an account for the day past its limits. The objects
//     share a daily budget of messages (DM_DAY_LIMIT, one object per UTC day hands it out in
//     chunks), and past it messages pause until the next day ("busy"), well before anything
//     else of the account's is touched.
//   - KEEP after the concert starts, a room deletes everything it holds.
//
// The class has no import from cloudflare:workers, so the tests run it in Node.
import { cleanText } from './chat.mjs';
import { paymentsOf } from './midtrans.mjs';

export const MAX_TEXT = 300, EVERY_MS = 1500, REQUEST_MAX = 3, NEW_PER_DAY = 20;
export const THREAD_KEEP = 200, LIST_MAX = 100, BLOCK_MAX = 500;
export const KEEP = 7 * 864e5;
export const TICKET_MS = 2 * 6e4, GRANT_MS = 10 * 6e4;
export const DAY_LIMIT = 20000, CHUNK = 200;

const SEAT = /^[A-Za-z0-9_.:-]{1,40}$/;
export const okSeat = s => typeof s === 'string' && SEAT.test(s);
export const pairOf = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const dayOf = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const roomOf = (eventId, cat) => `dm:${eventId}:${cat}`;
export const budgetOf = day => `dm-budget:${day}`;
export const dmText = v => cleanText(v, MAX_TEXT);
export const dmName = v => [...String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, 24).join('') || 'Fan';
const avatarOf = v => (Number.isInteger(v) && v >= 1 && v <= 99 ? v : 1);

// ---------------------------------------------------------------- tickets
//
// A ticket (POST /api/passes/<id>/dm) lets a paid pass open its socket for TICKET_MS. A grant
// (POST /api/passes/<id>/dm/to) lets it start a conversation with one seat for GRANT_MS: the
// Worker checks that seat is a fan of the same category who shows their name or Instagram.

const enc = new TextEncoder();
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const keys = new Map();
function keyFor(serverKey, label) {
  const k = `${label}\n${serverKey}`;
  if (!keys.has(k)) {
    keys.set(k, (async () => {
      const base = await crypto.subtle.importKey('raw', enc.encode(serverKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const derived = await crypto.subtle.sign('HMAC', base, enc.encode(label));
      return crypto.subtle.importKey('raw', derived, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    })());
  }
  return keys.get(k);
}
async function sign(serverKey, label, arr) {
  const body = b64url(enc.encode(JSON.stringify(arr)));
  const sig = await crypto.subtle.sign('HMAC', await keyFor(serverKey, label), enc.encode(body));
  return `${body}.${b64url(sig)}`;
}
async function read(serverKey, label, token, now) {
  const m = /^([A-Za-z0-9_-]{8,900})\.([A-Za-z0-9_-]{43})$/.exec(String(token ?? ''));
  if (!m) return null;
  try {
    if (!(await crypto.subtle.verify('HMAC', await keyFor(serverKey, label), unb64url(m[2]), enc.encode(m[1])))) return null;
    const arr = JSON.parse(new TextDecoder().decode(unb64url(m[1])));
    return Array.isArray(arr) && arr.at(-1) > now ? arr : null;
  } catch { return null; }
}

export const signDmTicket = (key, { id, eventId, cat, seat, name, avatar }, now = Date.now()) =>
  sign(key, 'atvents dm ticket v1', [id, eventId, cat, seat, name, avatar, now + TICKET_MS]);
export async function readDmTicket(key, token, now = Date.now()) {
  const a = await read(key, 'atvents dm ticket v1', token, now);
  return a ? { id: a[0], eventId: a[1], cat: a[2], seat: a[3], name: a[4], avatar: a[5] } : null;
}
export const signGrant = (key, { eventId, cat, from, to, name, avatar }, now = Date.now()) =>
  sign(key, 'atvents dm grant v1', [eventId, cat, from, to, name, avatar, now + GRANT_MS]);
export async function readGrant(key, token, now = Date.now()) {
  const a = await read(key, 'atvents dm grant v1', token, now);
  return a ? { eventId: a[0], cat: a[1], from: a[2], to: a[3], name: a[4], avatar: a[5] } : null;
}

// ---------------------------------------------------------------- who may be written to
//
// A seat of the same concert and category whose fan shows their first name on it
// (seatnames.mjs) or their Instagram (fans.mjs): nobody hidden can be found, so nobody hidden
// can be written to.
export async function dmTarget(env, eventId, cat, seat, fansRows = null) {
  if (!okSeat(seat) || !env?.DB?.prepare) return null;
  const r = await env.DB.prepare('SELECT name, avatar FROM seat_names WHERE event_id = ? AND block = ? AND seat = ? AND visible = 1 LIMIT 1').bind(eventId, cat, seat).first().catch(() => null);
  if (r) return { seat, name: dmName(r.name), avatar: avatarOf(Number(r.avatar)) };
  const f = (fansRows || []).find(x => x.cat === cat && x.seat === seat);
  return f ? { seat, name: dmName(f.name), avatar: 1 } : null;
}

// ---------------------------------------------------------------- the rooms
//
// Addresses inside the class (the Worker builds them, never a browser):
//   /room/<event>/<cat>/ws     a fan's socket (headers x-dm-who: the ticket's fan, x-dm-until:
//                              when the room deletes everything)
//   /budget/<day>/take?n=      up to n messages of the day's budget
//
// Storage of a room: t:<seat|seat> a conversation { who, msgs, ok, op, un, last }; u:<seat> a
// fan's { th: conversations, newest first, bl: seats they blocked, nd: [day, opened] };
// r:<time> a report. One write per message.

const jsonRes = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

export class FanDM {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.budget = { day: '', left: 0, out: false };
    if (typeof WebSocketRequestResponsePair === 'function') state.setWebSocketAutoResponse?.(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
  }

  async fetch(request) {
    const url = new URL(request.url);
    const room = /^\/room\/([^/]+)\/([^/]+)\/ws$/.exec(url.pathname);
    if (room) return this.connect(request, decodeURIComponent(room[1]), decodeURIComponent(room[2]));
    const bud = /^\/budget\/(\d{4}-\d{2}-\d{2})\/take$/.exec(url.pathname);
    if (bud) return jsonRes({ n: await this.give(bud[1], Number(url.searchParams.get('n')) || 0) });
    return new Response('Not found', { status: 404 });
  }

  // ---- the day's budget (one object per UTC day)

  async give(day, want) {
    const limit = Number(this.env?.DM_DAY_LIMIT) > 0 ? Number(this.env.DM_DAY_LIMIT) : DAY_LIMIT;
    const used = (await this.state.storage.get('used')) || 0;
    const n = Math.max(0, Math.min(Math.min(want, CHUNK * 5), limit - used));
    if (n) await this.state.storage.put('used', used + n);
    // Gone the day after: one small value per day is all it ever keeps.
    if (!used) await this.state.storage.setAlarm(Date.parse(`${day}T00:00:00Z`) + 2 * 864e5);
    return n;
  }

  // A message's place in the day's budget: false once it is spent.
  async take(now = Date.now()) {
    const b = this.budget, day = dayOf(now);
    if (b.day !== day) Object.assign(b, { day, left: 0, out: false });
    if (b.left > 0) { b.left--; return true; }
    if (b.out && now - b.out < 6e4) return false;
    try {
      const r = await this.env.DM.get(this.env.DM.idFromName(budgetOf(day))).fetch(`https://dm/budget/${day}/take?n=${CHUNK}`);
      b.left = (await r.json()).n || 0;
    } catch { b.left = 0; }
    if (b.left > 0) { b.out = false; b.left--; return true; }
    b.out = now;
    return false;
  }

  // ---- a room (one per concert and category)

  async connect(request, eventId, cat) {
    let who;
    try { who = JSON.parse(decodeURIComponent(request.headers.get('x-dm-who') || '')); } catch { who = null; }
    if (!okSeat(who?.seat) || request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const until = Number(request.headers.get('x-dm-until')) || 0;
    if (until && until <= Date.now()) { await this.wipe(); return new Response('Closed', { status: 410 }); }
    if (until && (await this.state.storage.get('until')) !== until) {
      await this.state.storage.put('until', until);
      await this.state.storage.setAlarm(until);
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(server, [who.seat]);
    server.serializeAttachment({ id: who.id, seat: who.seat, name: dmName(who.name), avatar: avatarOf(who.avatar), eventId, cat, last: 0 });
    server.send(JSON.stringify({ t: 'hello', max: MAX_TEXT, every: EVERY_MS, ...(await this.summary(who.seat)) }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async alarm() {
    const until = await this.state.storage.get('until');
    if (until && until <= Date.now() + 1000) return this.wipe();
    if (!until) return this.state.storage.deleteAll?.();
  }

  async wipe() {
    for (const ws of this.state.getWebSockets()) { try { ws.close(4410, 'closed'); } catch { /* gone */ } }
    await this.state.storage.deleteAll?.();
  }

  user(u) { return { th: [], bl: [], nd: ['', 0], ...(u || {}) }; }

  // Every conversation of a fan, newest first: who, the last message, unread, and whether it is
  // a request (opened by the other fan, not answered yet).
  async summary(seat) {
    const u = this.user(await this.state.storage.get(`u:${seat}`));
    const list = u.th.slice(0, LIST_MAX);
    const got = list.length ? await this.state.storage.get(list.map(k => `t:${k}`)) : new Map();
    const threads = [];
    let unread = 0;
    for (const k of list) {
      const t = got.get(`t:${k}`);
      if (!t) continue;
      const other = t.a === seat ? t.b : t.a;
      if (u.bl.includes(other)) continue;
      const last = t.msgs.at(-1);
      const n = t.un?.[seat] || 0;
      unread += n;
      threads.push({ with: other, name: t.who[other]?.n || 'Fan', avatar: t.who[other]?.av || 1, last: last ? { text: last.x, at: last.at, mine: last.f === seat } : null, unread: n, request: !t.ok && t.op !== seat, waiting: !t.ok && t.op === seat });
    }
    return { threads, unread, blocked: u.bl };
  }

  sendTo(seat, data) {
    const s = JSON.stringify(data);
    for (const ws of this.state.getWebSockets(seat)) { try { ws.send(s); } catch { /* gone */ } }
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 4000) return;
    let d;
    try { d = JSON.parse(raw); } catch { return; }
    if (d?.t === 'ping') { ws.send('{"t":"pong"}'); return; }
    const me = ws.deserializeAttachment() || {};
    if (!okSeat(me.seat)) return;
    const k = typeof d.k === 'string' ? d.k.slice(0, 20) : '';
    const err = (why, extra = {}) => ws.send(JSON.stringify({ t: 'err', why, k, ...extra }));
    if (d.t === 'list') { ws.send(JSON.stringify({ t: 'list', ...(await this.summary(me.seat)) })); return; }
    if (!okSeat(d.with) || d.with === me.seat) return err('who');
    if (d.t === 'open') return this.open(ws, me, d.with, k);
    if (d.t === 'read') return this.markRead(me.seat, d.with);
    if (d.t === 'send') return this.say(ws, me, d, k, err);
    if (d.t === 'block' || d.t === 'unblock') return this.block(ws, me, d.with, d.t === 'block');
    if (d.t === 'report') return this.report(ws, me, d.with, d.why);
  }

  // One conversation's messages, read as they are opened.
  async open(ws, me, other, k) {
    const t = await this.state.storage.get(`t:${pairOf(me.seat, other)}`);
    if (t?.un?.[me.seat]) { t.un[me.seat] = 0; await this.state.storage.put(`t:${pairOf(me.seat, other)}`, t); }
    ws.send(JSON.stringify({ t: 'thread', with: other, k, msgs: (t?.msgs || []).map(m => ({ k: m.k, text: m.x, at: m.at, mine: m.f === me.seat })), name: t?.who?.[other]?.n || '', avatar: t?.who?.[other]?.av || 1, request: !!t && !t.ok && t.op !== me.seat, waiting: !!t && !t.ok && t.op === me.seat, left: t && !t.ok && t.op === me.seat ? Math.max(0, REQUEST_MAX - t.msgs.filter(m => m.f === me.seat).length) : null }));
  }

  async markRead(seat, other) {
    const key = `t:${pairOf(seat, other)}`, t = await this.state.storage.get(key);
    if (t?.un?.[seat]) { t.un[seat] = 0; await this.state.storage.put(key, t); }
  }

  async say(ws, me, d, k, err, now = Date.now()) {
    if (now - (me.last || 0) < EVERY_MS) return err('slow', { wait: EVERY_MS - (now - me.last) });
    const text = dmText(d.text);
    if (!text) return err('empty');
    const other = d.with, key = `t:${pairOf(me.seat, other)}`;
    const got = await this.state.storage.get([key, `u:${me.seat}`, `u:${other}`]);
    let t = got.get(key);
    const mine = this.user(got.get(`u:${me.seat}`)), theirs = this.user(got.get(`u:${other}`));
    if (mine.bl.includes(other)) return err('you-blocked');
    if (theirs.bl.includes(me.seat)) return err('blocked');
    let fresh = false;
    if (!t) {
      // A new conversation needs the Worker's word that the other seat may be written to.
      const g = await readGrant(paymentsOf(this.env)?.key || '', d.grant, now);
      if (!g || g.eventId !== me.eventId || g.cat !== me.cat || g.from !== me.seat || g.to !== other) return err('grant');
      const day = dayOf(now);
      if (mine.nd[0] === day && mine.nd[1] >= NEW_PER_DAY) return err('new-limit');
      mine.nd = [day, mine.nd[0] === day ? mine.nd[1] + 1 : 1];
      t = { a: me.seat < other ? me.seat : other, b: me.seat < other ? other : me.seat, who: { [me.seat]: { n: me.name, av: me.avatar }, [other]: { n: dmName(g.name), av: avatarOf(g.avatar) } }, msgs: [], ok: false, op: me.seat, un: {}, last: 0 };
      fresh = true;
    }
    if (!t.ok && t.op === me.seat && t.msgs.filter(m => m.f === me.seat).length >= REQUEST_MAX) return err('wait');
    if (!(await this.take(now))) return err('busy');
    me.last = now;
    ws.serializeAttachment(me);
    // Writing back accepts the request.
    if (!t.ok && t.op !== me.seat) t.ok = true;
    t.who[me.seat] = { n: me.name, av: me.avatar };
    const msg = { k: `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, f: me.seat, x: text, at: now };
    t.msgs.push(msg);
    if (t.msgs.length > THREAD_KEEP) t.msgs.splice(0, t.msgs.length - THREAD_KEEP);
    t.un[other] = (t.un[other] || 0) + 1;
    t.un[me.seat] = 0;
    t.last = now;
    const puts = { [key]: t };
    const top = (u, k2) => { const i = u.th.indexOf(k2); if (i !== 0) { if (i > 0) u.th.splice(i, 1); u.th.unshift(k2); if (u.th.length > LIST_MAX * 2) u.th.length = LIST_MAX * 2; return true; } return false; };
    const pk = pairOf(me.seat, other);
    if (top(mine, pk) || fresh) puts[`u:${me.seat}`] = mine;
    if (top(theirs, pk)) puts[`u:${other}`] = theirs;
    await this.state.storage.put(puts);
    const out = { text, at: now, k: msg.k };
    this.sendTo(me.seat, { t: 'msg', with: other, k, msg: { ...out, mine: true }, name: t.who[other].n, avatar: t.who[other].av, waiting: !t.ok, left: !t.ok ? Math.max(0, REQUEST_MAX - t.msgs.filter(m => m.f === me.seat).length) : null });
    this.sendTo(other, { t: 'msg', with: me.seat, msg: { ...out, mine: false }, name: me.name, avatar: me.avatar, request: !t.ok, unread: t.un[other] });
  }

  async block(ws, me, other, on) {
    const key = `u:${me.seat}`, u = this.user(await this.state.storage.get(key));
    const i = u.bl.indexOf(other);
    if (on && i < 0) { u.bl.unshift(other); if (u.bl.length > BLOCK_MAX) u.bl.length = BLOCK_MAX; }
    if (!on && i >= 0) u.bl.splice(i, 1);
    await this.state.storage.put(key, u);
    ws.send(JSON.stringify({ t: 'list', ...(await this.summary(me.seat)) }));
  }

  // The conversation as it is, for the team, and a block.
  async report(ws, me, other, why) {
    const t = await this.state.storage.get(`t:${pairOf(me.seat, other)}`);
    const at = Date.now();
    await this.state.storage.put(`r:${at.toString(36)}${Math.random().toString(36).slice(2, 5)}`, { at, by: me.seat, about: other, why: dmText(why).slice(0, 200), msgs: (t?.msgs || []).slice(-30) });
    console.warn(`dm report ${me.eventId}/${me.cat}: ${me.seat} reported ${other}`);
    await this.block(ws, me, other, true);
    ws.send(JSON.stringify({ t: 'reported', with: other }));
  }

  async webSocketClose(ws, code) { try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch { /* closed */ } }
  async webSocketError() { /* the browser reconnects */ }
}
