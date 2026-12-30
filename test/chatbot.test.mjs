// Admin Atvents in the live chat (worker/chatbot.mjs, run by the hub in worker/chat.mjs): a
// hello to each fan, a question when the room goes quiet, a few answers, always as itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ChatRoom, cleanName, roomName, SHARDS, MAX_BATCH, BATCH_MS } from '../worker/chat.mjs';
import { ADMIN_NAME, QUIET_MS, MAX_QUIET, REPLY_GAP, PROMPT_COUNT, welcomeText, nudgeText, nextNudgeAt, replyTo, reservedName, daysTo, showOf } from '../worker/chatbot.mjs';

const DAY = 864e5;
// 20:00 in Jakarta on 10 January 2027.
const START = Date.UTC(2027, 0, 10, 13, 0);
const SHOW = { title: 'BIGBANG in Jakarta', when: 'Sun 10 Jan 2027, 20:00', venue: 'Indonesia Arena, Jakarta', start: START, cats: { cat1: 'CAT 1', fes: 'Festival' } };

test('nobody can chat as the team', () => {
  for (const n of ['Admin Atvents', 'admin', 'ATVENTS', 'Rani admin', 'Mod', 'Official ARMY', 'Akun Resmi']) {
    assert.equal(reservedName(n), true, n);
    assert.equal(cleanName(n), '', n);
  }
  for (const n of ['Rani', 'Minnie', 'Moderna', 'Dimas', 'Resti']) assert.equal(reservedName(n), false, n);
  assert.equal(cleanName('Rani'), 'Rani');
});

test('the hello names the fan, the concert and their real category', () => {
  const t = welcomeText(SHOW, { name: 'Rani', cat: 'cat1' });
  assert.match(t, /^Hai Rani! 👋 Selamat datang di live chat BIGBANG in Jakarta\./);
  assert.match(t, /Kamu di CAT 1 ya\?/);
  assert.doesNotMatch(welcomeText(null, { name: 'Rani', cat: 'cat1' }), /CAT 1|undefined|null/);
});

test('the countdown counts days in Jakarta, and never says a show is coming once it is over', () => {
  assert.equal(daysTo(SHOW, START - 5 * DAY), 5);
  // 23:30 in Jakarta the night before is still "tomorrow", 00:30 is "today".
  assert.equal(daysTo(SHOW, Date.UTC(2027, 0, 9, 16, 30)), 1);
  assert.equal(daysTo(SHOW, Date.UTC(2027, 0, 9, 17, 30)), 0);
  const at = d => nudgeText(SHOW, 1, START - d * DAY).text;
  assert.equal(at(12), 'H-12 menuju BIGBANG in Jakarta! Siapa yang udah nggak sabar? 🙌');
  assert.match(at(1), /^Besok BIGBANG/);
  assert.match(at(0), /^Hari ini BIGBANG in Jakarta! .* di Indonesia Arena, Jakarta/);
  assert.match(at(-2), /^Gimana BIGBANG in Jakarta kemarin\?/);
});

test('questions take turns, and the online count is only said when it is real and more than a couple', () => {
  const seen = new Set();
  let i = 0;
  for (let k = 0; k < PROMPT_COUNT * 2; k++) { const r = nudgeText(SHOW, i, START - 3 * DAY, 0); assert.ok(r.text); seen.add(r.text); i = r.next; }
  assert.ok(seen.size >= PROMPT_COUNT - 1);
  assert.ok(![...seen].some(t => /fans online/.test(t)), 'no count without one');
  const withCount = Array.from({ length: PROMPT_COUNT }, (_, j) => nudgeText(SHOW, j, START, 37).text);
  assert.ok(withCount.includes('Lagi ada 37 fans online di chat ini. Sapa satu sama lain dong 👋'));
  for (const t of seen) assert.doesNotMatch(t, /beli|checkout|terjual|sold/i, 'never a claim about sales');
});

test('the wait grows for each question nobody answers, up to MAX_QUIET', () => {
  assert.equal(nextNudgeAt({ lastHuman: 1000, streak: 0 }), 1000 + QUIET_MS);
  assert.equal(nextNudgeAt({ lastBot: 1000, streak: 1 }), 1000 + QUIET_MS);
  assert.equal(nextNudgeAt({ lastBot: 1000, streak: 3 }), 1000 + QUIET_MS * 4);
  assert.equal(nextNudgeAt({ lastBot: 1000, streak: 30 }), 1000 + MAX_QUIET);
});

test('answers: the date and venue from the catalogue, a seat, a hello, the admin; otherwise quiet', () => {
  const m = (text, cat = 'fes') => ({ name: 'Dimas', cat, text });
  assert.match(replyTo(m('min kapan open gate?'), SHOW), /^BIGBANG in Jakarta: Sun 10 Jan 2027, 20:00 di Indonesia Arena, Jakarta\. Jam open gate ikuti info resmi promotor/);
  assert.match(replyTo(m('venuenya di mana ya?'), SHOW), /Indonesia Arena, Jakarta/);
  assert.match(replyTo(m('admin aku mau tanya refund'), SHOW), /halo@atvents\.com/);
  assert.equal(replyTo(m('aku duduk di festival nih'), SHOW), 'Asik, Dimas di Festival 🙌 Siapa lagi yang di Festival?');
  assert.match(replyTo(m('halooo semuanya'), SHOW), /^Hai Dimas! 👋 Selamat gabung\. Ada yang di Festival juga\?/);
  assert.equal(replyTo(m('nggak sabar banget'), SHOW), '');
  assert.equal(replyTo(m('minum dulu'), SHOW), '', 'whole words only');
  assert.equal(replyTo({ ...m('halo'), admin: true }, SHOW), '', 'never answers itself');
});

test('showOf keeps only plain fields', () => {
  assert.deepEqual(showOf({ title: 'X', when: 'w', venue: 'v', start: '5', cats: { a: 'A', b: 7 }, evil: 1 }), { title: 'X', when: 'w', venue: 'v', start: 5, cats: { a: 'A' } });
  assert.equal(showOf('nope'), null);
});

// ---------------------------------------------------------------- in the rooms

function fakeWs(attachment) {
  return {
    sent: [], att: attachment,
    send(s) { this.sent.push(JSON.parse(s)); },
    serializeAttachment(a) { this.att = structuredClone(a); },
    deserializeAttachment() { return structuredClone(this.att); },
    close() {},
  };
}
function world() {
  const rooms = new Map(), alarms = new Map(), stores = new Map();
  const env = { CHAT: { idFromName: name => name, get: name => ({ fetch: (url, init = {}) => room(name).fetch(new Request(url, init)) }) } };
  function room(name) {
    if (!rooms.has(name)) {
      const store = stores.get(name) || new Map(), sockets = [];
      stores.set(name, store);
      const state = {
        storage: { get: async k => structuredClone(store.get(k)), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async at => { alarms.set(name, at); } },
        getWebSockets: () => sockets,
        acceptWebSocket: ws => sockets.push(ws),
      };
      const r = new ChatRoom(state, env);
      r.sockets = sockets;
      rooms.set(name, r);
    }
    return rooms.get(name);
  }
  async function fan(eventId, n, who, show = SHOW) {
    const shard = room(roomName(eventId, n));
    await env.CHAT.get(roomName(eventId, 'hub')).fetch(`https://chat/${eventId}/hub/join?n=${n}`, { method: 'POST', body: JSON.stringify(show) });
    shard.joined = true;
    const ws = fakeWs({ ...who, eventId, n, last: 0 });
    shard.sockets.push(ws);
    return ws;
  }
  // The hub's alarm, if one is set and due by `now`.
  async function tick(eventId) {
    const hub = room(roomName(eventId, 'hub'));
    if (alarms.delete(roomName(eventId, 'hub'))) await hub.alarm();
  }
  // The hub is put to sleep: memory gone, storage kept.
  const evict = eventId => rooms.delete(roomName(eventId, 'hub'));
  return { room, fan, tick, alarms, evict, env };
}

async function at(t, fn) {
  const real = Date.now;
  Date.now = () => t;
  try { return await fn(); } finally { Date.now = real; }
}

test('a fan coming in gets the hello, for them alone, with the admin badge', async () => {
  const w = world(), ev = 'bigbang';
  const hdr = v => encodeURIComponent(JSON.stringify(v));
  const ws = fakeWs(null);
  const shard = w.room(roomName(ev, 3));
  shard.state.acceptWebSocket = s => { shard.sockets.push(ws); Object.assign(ws, { serializeAttachment: s.serializeAttachment, deserializeAttachment: s.deserializeAttachment }); };
  globalThis.WebSocketPair ??= class { constructor() { this[0] = {}; this[1] = ws; } };
  const req = new Request(`https://chat/${ev}/3/ws`, { headers: { upgrade: 'websocket', 'x-chat-who': hdr({ id: 'PAY-1', name: 'Rani 💜', cat: 'cat1', seat: 'S1' }), 'x-chat-show': hdr(SHOW) } });
  await shard.connect(req, ev, 3).catch(() => {});   // Node's Response refuses status 101; the sends happen before
  assert.equal(ws.sent[0].t, 'hello');
  const hi = ws.sent[1].msgs[0];
  assert.equal(hi.admin, true);
  assert.equal(hi.name, ADMIN_NAME);
  assert.match(hi.text, /^Hai Rani 💜! 👋 Selamat datang di live chat BIGBANG in Jakarta\. Kamu di CAT 1/);
  assert.equal(hi.cat, undefined);
  // Not kept for the next fan: the room's messages are still empty.
  assert.deepEqual(w.room(roomName(ev, 'hub')).recent, []);
});

test('a quiet room gets a question after QUIET_MS; nobody answering slows it; nobody left stops it', async () => {
  const w = world(), ev = 'bigbang', t0 = START - 5 * DAY;
  const a = await at(t0, () => w.fan(ev, 1, { id: 'PAY-A', name: 'Rani', cat: 'cat1', seat: 'S1' }));
  const hubName = roomName(ev, 'hub');
  assert.equal(w.alarms.get(hubName), t0 + QUIET_MS);
  await at(t0 + QUIET_MS, () => w.tick(ev));
  let last = a.sent.at(-1);
  assert.equal(last.t, 'msgs');
  assert.equal(last.msgs.length, 1);
  assert.equal(last.msgs[0].admin, true);
  assert.equal(last.msgs[0].name, 'Admin Atvents');
  assert.match(last.msgs[0].text, /Kalian duduk di mana\?/);
  // The next one, still nobody: same wait, then twice as long.
  assert.equal(w.alarms.get(hubName), t0 + 2 * QUIET_MS);
  await at(t0 + 2 * QUIET_MS, () => w.tick(ev));
  assert.match(a.sent.at(-1).msgs[0].text, /H-5 menuju BIGBANG in Jakarta/);
  assert.equal(w.alarms.get(hubName), t0 + 2 * QUIET_MS + 2 * QUIET_MS);
  // The hub sleeps in between: it picks up where it was.
  w.evict(ev);
  await at(t0 + 4 * QUIET_MS, () => w.tick(ev));
  assert.match(a.sent.at(-1).msgs[0].text, /Lagu apa yang paling kalian tunggu di BIGBANG/);
  // The fan leaves: the next packet finds nobody, and no alarm is set again.
  w.room(roomName(ev, 1)).sockets.length = 0;
  const next = w.alarms.get(hubName);
  await at(next, () => w.tick(ev));
  assert.equal(w.alarms.has(hubName), false);
});

test('a fan speaking resets the wait, and gets one answer per REPLY_GAP', async () => {
  const w = world(), ev = 'bigbang', t0 = START - 2 * DAY;
  const a = await at(t0, () => w.fan(ev, 2, { id: 'PAY-A', name: 'Dimas', cat: 'fes', seat: 'F1' }));
  const b = await at(t0, () => w.fan(ev, 9, { id: 'PAY-B', name: 'Sari', cat: 'cat1', seat: 'S2' }));
  const shard = w.room(roomName(ev, 2));
  await at(t0 + 1000, () => shard.webSocketMessage(a, JSON.stringify({ t: 'say', text: 'aku duduk di festival' })));
  await at(t0 + 1000 + BATCH_MS, () => w.tick(ev));
  const pkt = b.sent.at(-1);
  assert.deepEqual(pkt.msgs.map(m => [m.name, !!m.admin]), [['Dimas', false], ['Admin Atvents', true]]);
  assert.equal(pkt.msgs[1].text, 'Asik, Dimas di Festival 🙌 Siapa lagi yang di Festival?');
  assert.equal(pkt.msgs[1].cat, undefined, 'the admin has no category');
  // The next question waits QUIET_MS from the fan's message.
  assert.equal(w.alarms.get(roomName(ev, 'hub')), t0 + 1000 + QUIET_MS);
  // Within REPLY_GAP: no second answer.
  await at(t0 + 5000, () => shard.webSocketMessage(a, JSON.stringify({ t: 'say', text: 'halo semua' })));
  await at(t0 + 5000 + BATCH_MS, () => w.tick(ev));
  assert.deepEqual(b.sent.at(-1).msgs.map(m => m.name), ['Dimas']);
  await at(t0 + 1000 + REPLY_GAP + 10, () => shard.webSocketMessage(a, JSON.stringify({ t: 'say', text: 'min kapan open gate?' })));
  await at(t0 + 1000 + REPLY_GAP + 10 + BATCH_MS, () => w.tick(ev));
  assert.match(b.sent.at(-1).msgs.at(-1).text, /^BIGBANG in Jakarta: Sun 10 Jan 2027, 20:00/);
});

test('a full stadium: the admin answer is never the one sampled away', async () => {
  const w = world(), ev = 'gbk', t0 = START;
  const fans = [];
  for (let i = 0; i < 200; i++) fans.push(await at(t0, () => w.fan(ev, i % SHARDS, { id: `P${i}`, name: `fan${i}`, cat: 'cat1', seat: `S${i}` })));
  await at(t0 + 10, () => Promise.all(fans.map((ws, i) => w.room(roomName(ev, i % SHARDS)).webSocketMessage(ws, JSON.stringify({ t: 'say', text: i === 0 ? 'halo' : `pesan ${i}` })))));
  await at(t0 + 10 + BATCH_MS, () => w.tick(ev));
  const pkt = fans[5].sent.filter(m => m.t === 'msgs').at(-1);
  assert.equal(pkt.msgs.length, MAX_BATCH);
  assert.equal(pkt.msgs.filter(m => m.admin).length, 1);
  assert.equal(pkt.more, 200 - (MAX_BATCH - 1));
});
