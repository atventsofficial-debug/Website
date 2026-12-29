// The note in the seat-and-pay popup (js/buzz.js): who bought a 3D pass lately, and how often
// Atvents has been visited. Everything in it is true:
//
//   - The buyers are real paid orders from the order book (orders.mjs), newest first: never a
//     made-up name, never a team pass (paid at 0), never an upgrade (it paid only the
//     difference). Each comes with its own plan, the price it really paid and when, so the
//     page can say "just bought" only of a purchase that is in fact recent. The email is
//     masked here, on the server: the page never receives a whole address.
//   - The visits are Google Analytics' page views for the whole site, all time. The cron
//     (index.mjs, scheduled) asks GA every few hours with a service account (GA_SA_KEY, a
//     Secret, README) and keeps the number in the order book, so a visitor's request never
//     waits on Google. Before the first answer, or with no key, it is the last count read by
//     hand (VISITS_SEEN).

import { db } from './orders.mjs';

// screenPageViews for property 565344313 (atvents.com), 1 Jan 2025 to 29 Dec 2026, read in
// the GA report. Used only until the cron has a fresher number.
export const VISITS_SEEN = { n: 10036, at: Date.UTC(2026, 11, 29) };
export const GA_PROPERTY = '565344313';
const GA_EVERY = 6 * 60 * 60 * 1000;   // how often the cron asks GA
const BUYERS = 12;                      // the newest paid orders the page rotates through

const STATS = `CREATE TABLE IF NOT EXISTS site_stats (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  at INTEGER NOT NULL
)`;

// Big free mail providers keep their name (r***@gmail.com); any other domain is masked too,
// so a buyer's employer or school is never shown (r***@k***.co.id).
const OPEN_DOMAINS = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.id', 'ymail.com', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com']);
export function maskEmail(email) {
  const s = String(email || '').trim().toLowerCase();
  const at = s.lastIndexOf('@');
  if (at < 1) return '';
  const user = s.slice(0, at), domain = s.slice(at + 1);
  const shown = `${[...user][0]}***`;
  if (OPEN_DOMAINS.has(domain)) return `${shown}@${domain}`;
  const dot = domain.indexOf('.');
  if (dot < 1) return `${shown}@***`;
  return `${shown}@${[...domain][0]}***${domain.slice(dot)}`;
}

// GET /api/buzz. Without the order book (a local run) there are no buyers, only the count.
export async function buzz(env) {
  const d = await db(env);
  let buyers = [], visits = VISITS_SEEN;
  if (d) {
    const rows = await d.prepare(`SELECT email, plan, amount, paid_at FROM orders
      WHERE status = 'confirmed' AND method <> 'team' AND amount > 0 AND base = '' AND paid_at IS NOT NULL
      ORDER BY paid_at DESC LIMIT ?`).bind(BUYERS).all();
    buyers = (rows.results || []).map(r => ({ email: maskEmail(r.email), plan: r.plan === 'plus' ? 'plus' : 'seat', amount: r.amount, at: r.paid_at })).filter(b => b.email);
    await d.prepare(STATS).run();
    const v = await d.prepare("SELECT n, at FROM site_stats WHERE k = 'visits'").first();
    if (v && v.n >= VISITS_SEEN.n) visits = { n: v.n, at: v.at };
  }
  return { buyers, visits: visits.n, visitsAt: visits.at };
}

// The cron's part: ask GA for the all-time page views when the kept number is older than
// GA_EVERY. Does nothing without GA_SA_KEY or the order book.
export async function refreshVisits(env, now = Date.now(), fetcher = fetch) {
  const key = saKey(env);
  const d = await db(env);
  if (!key || !d) return null;
  await d.prepare(STATS).run();
  const v = await d.prepare("SELECT n, at FROM site_stats WHERE k = 'visits'").first();
  if (v && now - v.at < GA_EVERY) return null;
  const token = await googleToken(key, now, fetcher);
  const prop = String(env.GA_PROPERTY || GA_PROPERTY).replace(/\D/g, '');
  const res = await fetcher(`https://analyticsdata.googleapis.com/v1beta/properties/${prop}:runReport`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ dateRanges: [{ startDate: '2020-01-01', endDate: 'today' }], metrics: [{ name: 'screenPageViews' }] }),
  });
  if (!res.ok) throw new Error(`GA report ${res.status}`);
  const data = await res.json();
  const n = Number(data?.rows?.[0]?.metricValues?.[0]?.value ?? data?.totals?.[0]?.metricValues?.[0]?.value);
  if (!Number.isFinite(n) || n <= 0) throw new Error('GA report had no page views');
  await d.prepare("INSERT INTO site_stats (k, n, at) VALUES ('visits', ?, ?) ON CONFLICT(k) DO UPDATE SET n = excluded.n, at = excluded.at").bind(Math.round(n), now).run();
  return Math.round(n);
}

function saKey(env) {
  try {
    // A key pasted through a text editor may have curly quotes in place of straight ones.
    const k = JSON.parse(String(env?.GA_SA_KEY || '').trim().replace(/[\u201c\u201d]/g, '"'));
    return k?.client_email && k?.private_key ? k : null;
  } catch { return null; }
}

const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlText = s => b64url(new TextEncoder().encode(s));

// A service account's access token for reading Analytics (a signed JWT, RS256, swapped at Google).
async function googleToken(key, now, fetcher) {
  const iat = Math.floor(now / 1000);
  const head = b64urlText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64urlText(JSON.stringify({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/analytics.readonly', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 }));
  // Only the key's base64 body: tolerant of a pasted key with literal \n, and of a text editor's
  // smart punctuation (dashes turned into em or en dashes round BEGIN/END PRIVATE KEY).
  const pem = String(key.private_key).replace(/\\n/g, '\n').replace(/(BEGIN|END) PRIVATE KEY/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const pk = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pk, new TextEncoder().encode(`${head}.${claims}`));
  const res = await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${b64url(sig)}` }),
  });
  if (!res.ok) throw new Error(`Google token ${res.status}`);
  const t = await res.json();
  if (!t?.access_token) throw new Error('Google token missing');
  return t.access_token;
}
