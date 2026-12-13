// Free access (FREE_EMAILS, worker/team.mjs): each email put on the list gets one email, from
// the site's own sender (worker/mail.mjs), saying its access is on and how to open a pass.
// The Worker's cron (wrangler.jsonc, every 5 minutes) compares the list with the emails
// already told, kept in D1, and writes to the new ones.
//
// An email taken off the list is forgotten, so putting it back sends the email again.
//
// The first run only notes the emails already on the list: they were told by hand before
// this existed, so nobody gets the email twice.
import { db } from './orders.mjs';
import { freeOf } from './team.mjs';
import { freeAccessEmail } from './mail.mjs';

const SCHEMA = `CREATE TABLE IF NOT EXISTS free_notices (
  email TEXT PRIMARY KEY,
  sent_at INTEGER NOT NULL
)`;
// At most this many emails a run, to stay well inside the mail provider's limits.
const PER_RUN = 20;
const ORIGIN = 'https://atvents.com';

// Returns { sent: [emails], noted: n } for the logs and the tests.
export async function noticeFree(env, mailer, now = Date.now()) {
  const list = [...freeOf(env)];
  const d = await db(env);
  if (!d || !mailer || !list.length) return { sent: [], noted: 0 };
  await d.prepare(SCHEMA).run();
  const { results = [] } = await d.prepare('SELECT email FROM free_notices').all();
  const told = new Set(results.map(r => r.email));
  const add = (email, at) => d.prepare('INSERT OR IGNORE INTO free_notices (email, sent_at) VALUES (?, ?)').bind(email, at).run();
  if (!told.size) {
    // First run: the list as it stands was told by hand (sent_at 0 marks that).
    for (const email of list) await add(email, 0);
    return { sent: [], noted: list.length };
  }
  // Taken off the list: forgotten, so putting it back sends the email again.
  for (const email of told) if (!list.includes(email)) await d.prepare('DELETE FROM free_notices WHERE email = ?').bind(email).run();
  const sent = [];
  for (const email of list.filter(e => !told.has(e)).slice(0, PER_RUN)) {
    try {
      await mailer.send({ to: email, ...freeAccessEmail({ origin: ORIGIN }) });
    } catch (err) {
      console.error(`free access email: ${err?.message || err}`);
      continue; // tried again on the next run
    }
    await add(email, now);
    sent.push(email);
  }
  return { sent, noted: 0 };
}
