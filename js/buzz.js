// The note beside the seat-and-pay popup: a real recent buyer of a 3D pass (email masked by
// the Worker, worker/buzz.mjs) and how many times Atvents has been visited (Google Analytics).
// It comes in half a second after the popup opens, with one soft chime, then turns to the
// next buyer every few seconds while the seat form is up. It goes while paying, and with the popup.
//
// Nothing in it is made up: the time line is the purchase's own. "just bought" and
// "12 min ago" are said only of a purchase under an hour old; an older one says "bought" and
// no time.
//
// Desktop: top right, beside the popup. Phone: across the top, and the popup's sheet is made
// shorter (html.has-buzz, --buzz-h) so the note never lies over the form.
import { formatFee } from './order.js';
import { lang } from './i18n.js';
import { esc } from './ui.js';

const FRESH = 60 * 60 * 1000;   // "just bought" only within the hour
const TURN = 7000;               // the next buyer after this long
let gen = 0, data = null, asked = null, el = null, timer = 0, turn = 0, idx = 0, chimed = false, watch = null;

async function load() {
  if (data) return data;
  if (!asked) asked = fetch('api/buzz', { headers: { accept: 'application/json' }, cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null)).catch(() => null);
  const d = await asked;
  if (d && Number.isFinite(d.visits)) data = { buyers: Array.isArray(d.buyers) ? d.buyers : [], visits: d.visits };
  else asked = null;   // try again on the next popup
  return data;
}

const visitsHtml = n => `<p class="buzz-visits"><i class="buzz-dot" aria-hidden="true"></i><b>${Number(n).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}</b> <span>visits to Atvents</span></p>`;

function buyerHtml(b, now = Date.now()) {
  const age = now - Number(b.at);
  const fresh = age >= 0 && age < FRESH;
  const mins = Math.max(1, Math.round(age / 60000));
  const plan = b.plan === 'plus' ? '3D Pass Plus' : '3D seat view';
  const initial = esc((b.email || '?')[0].toUpperCase());
  return `<span class="buzz-av" aria-hidden="true">${initial}</span>
    <div class="buzz-main">
      <p class="buzz-top"><b class="buzz-mail">${esc(b.email)}</b>${fresh ? `<span class="buzz-ago">${mins} min ago</span>` : ''}</p>
      <p class="buzz-line"><span><span>${fresh ? 'just bought' : 'bought'}</span> <b>${plan}</b></span><span class="buzz-fee">${esc(formatFee(Number(b.amount) || 0))}</span></p>
      ${visitsHtml(data.visits)}
    </div>`;
}

function paint(animate) {
  if (!el || !data) return;
  const b = data.buyers.length ? data.buyers[idx % data.buyers.length] : null;
  const html = b ? buyerHtml(b) : `<div class="buzz-main">${visitsHtml(data.visits)}</div>`;
  if (!animate) { el.innerHTML = html; return; }
  el.classList.add('is-swap');
  setTimeout(() => { if (!el) return; el.innerHTML = html; el.classList.remove('is-swap'); measure(); }, 220);
}

// The phone sheet makes room for the note (css: html.has-buzz).
function measure() {
  if (!el || el.hidden) return;
  document.documentElement.style.setProperty('--buzz-h', `${Math.ceil(el.getBoundingClientRect().bottom)}px`);
}

// One short, quiet "ting", made in the browser: the popup was opened by a click, so the
// browser lets it play. Once per visit to the site.
function chime() {
  if (chimed) return;
  chimed = true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = new AC(), t = ac.currentTime + 0.01, out = ac.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    out.connect(ac.destination);
    for (const [f, at] of [[1318.5, 0], [1760, 0.07]]) {
      const o = ac.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      o.connect(out); o.start(t + at); o.stop(t + 0.65);
    }
    setTimeout(() => ac.close?.(), 900);
  } catch { /* no sound is fine */ }
}

// The popup is up (js/pages.js openBuy). `modal` is the popup, to hide the note while paying.
export async function showBuzz(modal) {
  hideBuzz();
  const g = gen;
  const d = await load();
  if (g !== gen || !d || !modal || modal.hidden) return;
  if (!el) {
    el = document.createElement('aside');
    el.className = 'buzz';
    el.setAttribute('aria-live', 'polite');
    document.body.append(el);
  }
  idx = 0;
  paint(false);
  el.hidden = false;
  el.classList.remove('is-on');
  const paying = () => modal.classList.contains('is-paying');
  timer = setTimeout(() => {
    if (!el || modal.hidden) return;
    el.classList.add('is-on');
    sync();
    measure();
    chime();
    if (d.buyers.length > 1) turn = setInterval(() => { idx++; paint(true); }, TURN);
  }, 500);
  // While paying, the wide payment view needs the room: the note steps aside.
  const sync = () => {
    if (!el) return;
    const off = paying();
    el.classList.toggle('is-off', off);
    document.documentElement.classList.toggle('has-buzz', !off && el.classList.contains('is-on'));
  };
  watch = new MutationObserver(sync);
  watch.observe(modal, { attributes: true, attributeFilter: ['class', 'hidden'] });
  addEventListener('resize', measure);
}

// The popup has gone (js/pages.js endBuy).
export function hideBuzz() {
  gen++;
  clearTimeout(timer); clearInterval(turn);
  watch?.disconnect(); watch = null;
  removeEventListener('resize', measure);
  document.documentElement.classList.remove('has-buzz');
  if (el) { el.hidden = true; el.classList.remove('is-on'); }
}
