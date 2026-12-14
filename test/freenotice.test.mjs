// Free access emails (worker/freenotice.mjs): the cron tells each new FREE_EMAILS address,
// once. D1 played by an in-memory SQLite, the mailer by a stand-in.
//
//   node --test test/freenotice.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { noticeFree } from '../worker/freenotice.mjs';
import { freeAccessEmail } from '../worker/mail.mjs';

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
const mailer = (out, failFor = '') => ({ send: async m => { if (m.to === failFor) throw new Error('down'); out.push(m); return 'id'; } });

test('first run notes the list without mailing; new emails are mailed once', async () => {
  const DB = fakeD1(), out = [];
  const r1 = await noticeFree({ DB, FREE_EMAILS: 'a@x.com,b@x.com' }, mailer(out));
  assert.deepEqual(r1, { sent: [], noted: 2 });
  assert.equal(out.length, 0);
  const r2 = await noticeFree({ DB, FREE_EMAILS: 'a@x.com, B@x.com ,c@x.com' }, mailer(out));
  assert.deepEqual(r2.sent, ['c@x.com']);
  assert.equal(out[0].to, 'c@x.com');
  assert.match(out[0].subject, /Akses 3D Pass gratis/);
  assert.match(out[0].html, /https:\/\/atvents\.com\/#passes/);
  assert.deepEqual((await noticeFree({ DB, FREE_EMAILS: 'a@x.com,b@x.com,c@x.com' }, mailer(out))).sent, []);
  assert.equal(out.length, 1);
});

test('a failed send is tried again; taken off and put back sends again', async () => {
  const DB = fakeD1(), out = [];
  await noticeFree({ DB, FREE_EMAILS: 'a@x.com' }, mailer(out));
  assert.deepEqual((await noticeFree({ DB, FREE_EMAILS: 'a@x.com,d@x.com' }, mailer(out, 'd@x.com'))).sent, []);
  assert.deepEqual((await noticeFree({ DB, FREE_EMAILS: 'a@x.com,d@x.com' }, mailer(out))).sent, ['d@x.com']);
  await noticeFree({ DB, FREE_EMAILS: 'a@x.com' }, mailer(out));
  assert.deepEqual((await noticeFree({ DB, FREE_EMAILS: 'a@x.com,d@x.com' }, mailer(out))).sent, ['d@x.com']);
});

test('nothing happens without a mailer, a database or a list', async () => {
  const DB = fakeD1();
  assert.deepEqual(await noticeFree({ DB, FREE_EMAILS: 'a@x.com' }, null), { sent: [], noted: 0 });
  assert.deepEqual(await noticeFree({ FREE_EMAILS: 'a@x.com' }, mailer([])), { sent: [], noted: 0 });
  assert.deepEqual(await noticeFree({ DB, FREE_EMAILS: '' }, mailer([])), { sent: [], noted: 0 });
});

test('the email says how to open a pass, in text and HTML', () => {
  const m = freeAccessEmail({ origin: 'https://atvents.com' });
  for (const part of [m.text, m.html]) assert.match(part, /Buka gratis|Open free/);
  assert.doesNotMatch(m.html, /<script/i);
});
