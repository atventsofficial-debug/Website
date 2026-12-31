// Messages between fans (worker/dm.mjs): requests, blocks, reports, the daily budget, the
// purge after the concert, and a crowd writing at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FanDM, signDmTicket, readDmTicket, signGrant, readGrant, dmTarget, pairOf, dmText, REQUEST_MAX, NEW_PER_DAY, EVERY_MS, MAX_TEXT, THREAD_KEEP, GRANT_MS } from '../worker/dm.mjs';

const KEY = 'SB-Mid-server-test';

test('a ticket and a grant are signed, short-lived and cannot be changed', async () => {
  const who = { id: 'PAY-1', eventId: 'bts-jakarta', cat: 'cat1', seat: 'S1', name: 'Nadia', avatar: 3 };
  const t = await signDmTicket(KEY, who, 1000);
  assert.deepEqual(await readDmTicket(KEY, t, 2000), who);
  assert.equal(await readDmTicket('other-key', t, 2000), null);
  const g = await signGrant(KEY, { eventId: 'bts-jakarta', cat: 'cat1', from: 'S1', to: 'S2', name: 'Rizky', avatar: 2 }, 1000);
  assert.equal((await readGrant(KEY, g, 2000)).to, 'S2');
  assert.equal(await readGrant(KEY, g, 1000 + GRANT_MS + 1), null);
  // A ticket is no grant, nor the other way round.
  assert.equal(await readGrant(KEY, t, 2000), null);
  assert.equal(await readDmTicket(KEY, g, 2000), null);
});

test('a message is cut to its length, without links', () => {
  assert.equal(dmText('halo cek https://scam.example ya'), 'halo cek ya');
  assert.equal([...dmText('a'.repeat(900))].length, MAX_TEXT);
  assert.equal(dmText('www.x.com'), '');
});

test('only a fan who shows their name in the same category can be written to', async () => {
  const rows = [{ event_id: 'ev', block: 'cat1', seat: 'S2', name: 'Rizky', avatar: 4, visible: 1 }];
  const env = { DB: { prepare: () => ({ bind: (ev, cat, seat) => ({ first: async () => rows.find(r => r.event_id === ev && r.block === cat && r.seat === seat && r.visible) || null }) }) } };
  assert.deepEqual(await dmTarget(env, 'ev', 'cat1', 'S2'), { seat: 'S2', name: 'Rizky', avatar: 4 });
  assert.equal(await dmTarget(env, 'ev', 'vip', 'S2'), null);
  assert.equal(await dmTarget(env, 'ev', 'cat1', 'S9'), null);
  // A fan who shows only their Instagram (fans.mjs).
  assert.equal((await dmTarget(env, 'ev', 'cat1', 'S7', [{ cat: 'cat1', seat: 'S7', name: 'Bagas' }])).name, 'Bagas');
  assert.equal(await dmTarget(env, 'ev', 'cat1', 'S7', [{ cat: 'vip', seat: 'S7', name: 'Bagas' }]), null);
});

// ---------------------------------------------------------------- the room, in Node

function fakeWs(att, tag) {
  return {
    tag, sent: [], att, closed: false,
    send(s) { this.sent.push(JSON.parse(s)); },
    serializeAttachment(a) { this.att = structuredClone(a); },
    deserializeAttachment() { return structuredClone(this.att); },
    close() { this.closed = true; },
    last() { return this.sent.at(-1); },
  };
}

function world({ limit } = {}) {
  const objects = new Map();
  let writes = 0;
  const env = {
    MIDTRANS_SERVER_KEY: KEY,
    ...(limit ? { DM_DAY_LIMIT: String(limit) } : {}),
    DM: { idFromName: n => n, get: n => ({ fetch: (url, init = {}) => obj(n).fetch(new Request(url, init)) }) },
  };
  function obj(name) {
    if (!objects.has(name)) {
      const store = new Map(), sockets = [];
      const state = {
        storage: {
          get: async k => (Array.isArray(k) ? new Map(k.filter(x => store.has(x)).map(x => [x, structuredClone(store.get(x))])) : structuredClone(store.get(k))),
          put: async (k, v) => { if (typeof k === 'object') { for (const [a, b] of Object.entries(k)) { store.set(a, structuredClone(b)); writes++; } } else { store.set(k, structuredClone(v)); writes++; } },
          setAlarm: async at => { state.alarmAt = at; },
          deleteAll: async () => { store.clear(); },
        },
        getWebSockets: tag => (tag ? sockets.filter(s => s.tag === tag) : sockets),
        sockets, store,
      };
      const o = new FanDM(state, env);
      o.state = state;
      objects.set(name, o);
    }
    return objects.get(name);
  }
  const room = obj('dm:ev:cat1');
  function fan(seat, name = seat) {
    const ws = fakeWs({ id: `PAY-${seat}`, seat, name, avatar: 1, eventId: 'ev', cat: 'cat1', last: 0 }, seat);
    room.state.sockets.push(ws);
    return ws;
  }
  const grant = (from, to, name = to) => signGrant(KEY, { eventId: 'ev', cat: 'cat1', from, to, name, avatar: 2 });
  const say = async (ws, to, text, extra = {}) => {
    const a = ws.deserializeAttachment(); a.last = 0; ws.serializeAttachment(a);   // no waiting in tests
    await room.webSocketMessage(ws, JSON.stringify({ t: 'send', with: to, text, ...extra }));
  };
  return { env, obj, room, fan, grant, say, writes: () => writes };
}

test('a first message needs a grant, lands as a request, and a reply accepts it', async () => {
  const w = world(), a = w.fan('S1', 'Nadia'), b = w.fan('S2', 'Rizky');
  await w.say(a, 'S2', 'halo');
  assert.equal(a.last().why, 'grant');
  await w.say(a, 'S2', 'halo', { grant: await w.grant('S1', 'S3') });   // a grant for someone else
  assert.equal(a.last().why, 'grant');
  await w.say(a, 'S2', 'halo dari tribun', { grant: await w.grant('S1', 'S2', 'Rizky') });
  assert.equal(a.last().t, 'msg');
  assert.equal(a.last().waiting, true);
  const got = b.last();
  assert.equal(got.t, 'msg');
  assert.equal(got.request, true);
  assert.equal(got.name, 'Nadia');
  assert.equal(got.msg.text, 'halo dari tribun');
  // No Instagram, email or pass id travels with a message.
  assert.doesNotMatch(JSON.stringify(got), /PAY-|@|instagram|email/i);
  await w.room.webSocketMessage(b, JSON.stringify({ t: 'list' }));
  assert.equal(b.last().threads[0].request, true);
  assert.equal(b.last().unread, 1);
  await w.say(b, 'S1', 'hai juga!');
  assert.equal(a.last().request, false);
  await w.room.webSocketMessage(a, JSON.stringify({ t: 'list' }));
  assert.equal(a.last().threads[0].waiting, false);
});

test('until a reply the opener can send REQUEST_MAX messages', async () => {
  const w = world(), a = w.fan('S1'), b = w.fan('S2');
  const grant = await w.grant('S1', 'S2');
  for (let i = 0; i < REQUEST_MAX; i++) { await w.say(a, 'S2', `pesan ${i}`, { grant }); assert.equal(a.last().t, 'msg'); }
  await w.say(a, 'S2', 'lagi');
  assert.equal(a.last().why, 'wait');
  await w.say(b, 'S1', 'oke');
  await w.say(a, 'S2', 'makasih');
  assert.equal(a.last().t, 'msg');
});

test('one message every few seconds', async () => {
  const w = world(), a = w.fan('S1');
  const grant = await w.grant('S1', 'S2');
  await w.say(a, 'S2', 'satu', { grant });
  await w.room.webSocketMessage(a, JSON.stringify({ t: 'send', with: 'S2', text: 'dua' }));
  assert.equal(a.last().why, 'slow');
  assert.ok(a.last().wait <= EVERY_MS);
});

test('a block stops the other fan writing, and hides the conversation', async () => {
  const w = world(), a = w.fan('S1'), b = w.fan('S2');
  await w.say(a, 'S2', 'halo', { grant: await w.grant('S1', 'S2') });
  await w.room.webSocketMessage(b, JSON.stringify({ t: 'block', with: 'S1' }));
  assert.equal(b.last().threads.length, 0);
  const before = b.sent.length;
  await w.say(a, 'S2', 'halo lagi');
  assert.equal(a.last().why, 'blocked');
  assert.equal(b.sent.length, before);
  await w.say(b, 'S1', 'eh');
  assert.equal(b.last().why, 'you-blocked');
  await w.room.webSocketMessage(b, JSON.stringify({ t: 'unblock', with: 'S1' }));
  await w.say(b, 'S1', 'maaf');
  assert.equal(b.last().t, 'msg');
});

test('a report keeps the conversation for the team and blocks', async () => {
  const w = world(), a = w.fan('S1'), b = w.fan('S2');
  const warn = console.warn; console.warn = () => {};
  try {
    await w.say(a, 'S2', 'spam spam', { grant: await w.grant('S1', 'S2') });
    await w.room.webSocketMessage(b, JSON.stringify({ t: 'report', with: 'S1', why: 'spam' }));
  } finally { console.warn = warn; }
  assert.equal(b.last().t, 'reported');
  const reports = [...w.room.state.store.entries()].filter(([k]) => k.startsWith('r:'));
  assert.equal(reports.length, 1);
  assert.equal(reports[0][1].msgs[0].x, 'spam spam');
  await w.say(a, 'S2', 'halo?');
  assert.equal(a.last().why, 'blocked');
});

test('a fan opens NEW_PER_DAY conversations a day', async () => {
  const w = world(), a = w.fan('S1');
  for (let i = 0; i < NEW_PER_DAY; i++) { await w.say(a, `T${i}`, 'hai', { grant: await w.grant('S1', `T${i}`) }); assert.equal(a.last().t, 'msg', String(i)); }
  await w.say(a, 'TX', 'hai', { grant: await w.grant('S1', 'TX') });
  assert.equal(a.last().why, 'new-limit');
});

test('a conversation keeps its last THREAD_KEEP messages', async () => {
  const w = world(), a = w.fan('S1'), b = w.fan('S2');
  await w.say(a, 'S2', 'm0', { grant: await w.grant('S1', 'S2') });
  await w.say(b, 'S1', 'ok');
  for (let i = 1; i < THREAD_KEEP + 20; i++) await w.say(i % 2 ? b : a, i % 2 ? 'S1' : 'S2', `m${i}`);
  await w.room.webSocketMessage(a, JSON.stringify({ t: 'open', with: 'S2' }));
  assert.equal(a.last().msgs.length, THREAD_KEEP);
});

test('past the day\'s budget messages pause ("busy") and nothing else is touched', async () => {
  const w = world({ limit: 5 }), a = w.fan('S1'), b = w.fan('S2');
  await w.say(a, 'S2', 'm0', { grant: await w.grant('S1', 'S2') });
  await w.say(b, 'S1', 'ok');
  for (let i = 0; i < 3; i++) await w.say(a, 'S2', `m${i}`);
  await w.say(a, 'S2', 'satu lagi');
  assert.equal(a.last().why, 'busy');
  // The budget's own object counted every message.
  const day = new Date().toISOString().slice(0, 10);
  assert.equal(w.obj(`dm-budget:${day}`).state.store.get('used'), 5);
});

test('a room deletes everything once its concert is a week past', async () => {
  const w = world(), a = w.fan('S1');
  await w.say(a, 'S2', 'halo', { grant: await w.grant('S1', 'S2') });
  w.room.state.store.set('until', Date.now() - 1);
  await w.room.alarm();
  assert.equal(w.room.state.store.size, 0);
  assert.equal(a.closed, true);
});

test('pairs are the same both ways', () => assert.equal(pairOf('B', 'A'), pairOf('A', 'B')));

// ---------------------------------------------------------------- load
//
// 2,000 fans of one category, each writing to a neighbour and getting a reply: every message
// is one storage write in the room plus one budget fetch per CHUNK, and the room answers all of
// them in well under a second of Node time.
test('a crowd: 2,000 fans, 4,000 messages, one write each', async () => {
  const w = world({ limit: 100000 }), n = 2000, fans = [];
  for (let i = 0; i < n; i++) fans.push(w.fan(`S${i}`));
  const t0 = performance.now();
  for (let i = 0; i < n; i += 2) {
    await w.say(fans[i], `S${i + 1}`, 'halo, nonton bareng?', { grant: await w.grant(`S${i}`, `S${i + 1}`) });
    await w.say(fans[i + 1], `S${i}`, 'yuk!');
  }
  for (let i = 0; i < n; i += 2) {
    await w.say(fans[i], `S${i + 1}`, 'ketemu di gate 3');
    await w.say(fans[i + 1], `S${i}`, 'siap');
  }
  const ms = performance.now() - t0;
  const msgs = fans.reduce((s, f) => s + f.sent.filter(x => x.t === 'msg').length, 0);
  assert.equal(msgs, 2 * 2 * n);              // each message to its sender and its reader
  assert.ok(fans.every(f => !f.sent.some(x => x.t === 'err')));
  // Writes: a thread and two inboxes at first, then the thread alone (plus the budget's chunks).
  assert.ok(w.writes() < 2 * n * 2.2, String(w.writes()));
  assert.ok(ms < 5000, `${ms} ms`);
});
