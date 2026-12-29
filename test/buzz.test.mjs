// The popup's buyer note (worker/buzz.mjs): real paid orders only, emails masked on the
// server, and the visit count from Google Analytics kept by the cron.
//
//   node --test test/buzz.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync } from 'node:crypto';
import { buzz, maskEmail, refreshVisits, VISITS_SEEN } from '../worker/buzz.mjs';
import { saveOrder, setStatus, saveTeamOrder } from '../worker/orders.mjs';

function fakeD1() {
  const db = new DatabaseSync(':memory:');
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
  });
  return { prepare: sql => stmt(sql) };
}
const order = (id, email, o = {}) => ({ id, eventId: 'evt-bigbang-1', title: 'BIGBANG', cat: 'cat1', seat: 's', seatLabel: 'S', name: 'N', email, amount: 35000, method: 'qris', plan: 'plus', origin: 'https://atvents.com', createdAt: 1, ...o });

test('emails are masked; only big free providers keep their domain', () => {
  assert.equal(maskEmail('rava.ghifar@gmail.com'), 'r***@gmail.com');
  assert.equal(maskEmail('Dina@Yahoo.co.id'), 'd***@yahoo.co.id');
  assert.equal(maskEmail('budi@kantor.co.id'), 'b***@k***.co.id');
  assert.equal(maskEmail('not-an-email'), '');
});

test('only real paid orders, newest first: no team passes, no unpaid, no upgrades', async () => {
  const env = { DB: fakeD1() };
  await saveOrder(env, order('a', 'old@gmail.com', { plan: 'seat', amount: 15000 }));
  await setStatus(env, 'a', 'confirmed', 1000);
  await saveOrder(env, order('b', 'new@gmail.com'));
  await setStatus(env, 'b', 'confirmed', 5000);
  await saveOrder(env, order('c', 'unpaid@gmail.com'));
  await saveOrder(env, order('d', 'up@gmail.com', { base: 'a', amount: 20000 }));
  await setStatus(env, 'd', 'confirmed', 6000);
  await saveTeamOrder(env, order('e', 'team@gmail.com'), 7000);
  const r = await buzz(env);
  assert.deepEqual(r.buyers, [
    { email: 'n***@gmail.com', plan: 'plus', amount: 35000, at: 5000 },
    { email: 'o***@gmail.com', plan: 'seat', amount: 15000, at: 1000 },
  ]);
  assert.equal(r.visits, VISITS_SEEN.n);
  assert.ok(!JSON.stringify(r).includes('new@gmail.com'));
});

test('the cron keeps GA page views, at most every few hours, and only with a key', async () => {
  const env = { DB: fakeD1() };
  assert.equal(await refreshVisits(env), null);
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  env.GA_SA_KEY = JSON.stringify({ client_email: 'sa@x.iam.gserviceaccount.com', private_key: privateKey });
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push(url);
    if (url.includes('oauth2')) return new Response(JSON.stringify({ access_token: 'tok' }));
    assert.equal(init.headers.authorization, 'Bearer tok');
    assert.match(url, /properties\/565344313:runReport$/);
    return new Response(JSON.stringify({ rows: [{ metricValues: [{ value: '12345' }] }] }));
  };
  assert.equal(await refreshVisits(env, 10_000_000, fetcher), 12345);
  assert.equal((await buzz(env)).visits, 12345);
  assert.equal(await refreshVisits(env, 10_000_000 + 60_000, fetcher), null);
  assert.equal(calls.length, 2);
});

test('a key pasted through a text editor still signs: literal \\n, em-dash headers, curly quotes', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  const mangled = privateKey.replace(/-----/g, '\u2014\u2014').replace(/\n/g, '\\n');
  const json = JSON.stringify({ type: 'service_account', client_email: 'sa@x.iam.gserviceaccount.com', private_key: mangled }, null, 2)
    .replace(/"type"/, '\u201ctype\u201d');
  const env = { DB: fakeD1(), GA_SA_KEY: json };
  let signed = false;
  const fetcher = async (url, init) => {
    if (url.includes('oauth2')) { signed = /^[\w-]+\.[\w-]+\.[\w-]{300,}$/.test(new URLSearchParams(init.body).get('assertion')); return new Response(JSON.stringify({ access_token: 'tok' })); }
    return new Response(JSON.stringify({ rows: [{ metricValues: [{ value: '20000' }] }] }));
  };
  assert.equal(await refreshVisits(env, 10_000_000, fetcher), 20000);
  assert.ok(signed);
});
