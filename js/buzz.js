// The note beside the seat-and-pay popup: a real recent buyer of a 3D pass (email masked by
// the Worker, worker/buzz.mjs) and how many times Atvents has been visited (Google Analytics).
// It behaves like a phone or Mac notification banner: half a second after the popup opens it
// slides in with a soft chime, then every few seconds it slides away and the next buyer's
// banner slides in, chiming again. It goes while paying, and with the popup.
//
// Nothing in it is made up: the time line is the purchase's own. "just bought" and
// "12 min ago" are said only of a purchase under an hour old; an older one says "bought" and
// no time.
//
// The visitor can turn it off (the button in its header); that is kept on the device
// (localStorage atv-buzz-off) and the note does not come back there.
//
// Desktop: top right, beside the popup. Phone: across the top, and the popup's sheet is made
// shorter (html.has-buzz, --buzz-h) so the note never lies over the form.
import { formatFee } from './order.js';
import { lang } from './i18n.js';
import { esc } from './ui.js';

const FRESH = 60 * 60 * 1000;   // "just bought" only within the hour
const TURN = 7000;               // the next buyer after this long
const OUT = 420;                 // a banner's slide out, before the next slides in (css .buzz)
const OFF = 'atv-buzz-off';
const isOff = () => { try { return localStorage.getItem(OFF) === '1'; } catch { return false; } };
let muted = false, gen = 0, data = null, asked = null, el = null, timer = 0, turn = 0, swap = 0, idx = 0, watch = null, ac = null;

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
  return `${head(fresh ? `<span class="buzz-ago">${mins} min ago</span>` : '')}
    <p class="buzz-mail">${esc(b.email)}</p>
    <p class="buzz-line"><span><span>${fresh ? 'just bought' : 'bought'}</span> <b>${plan}</b></span><span class="buzz-fee">${esc(formatFee(Number(b.amount) || 0))}</span></p>
    ${visitsHtml(data.visits)}`;
}

// The banner's header, as on a phone: the app's icon and name, and the time when it is a real recent one.
const head = right => `<p class="buzz-head"><img class="buzz-icon" src="assets/brand/icon-192.png" alt="" width="20" height="20"><span class="buzz-app">ATVENTS</span>${right}<button type="button" class="buzz-mute" aria-label="Turn off notifications" title="Turn off notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span>Turn off</span></button></p>`;

// Turned off: this banner slides away for good on this device, and no more chimes.
function turnOff() {
  try { localStorage.setItem(OFF, '1'); } catch { /* the rest of this visit only */ }
  muted = true;
  clearInterval(turn); clearTimeout(swap);
  if (el) el.classList.add('is-out');
  document.documentElement.classList.remove('has-buzz');
  setTimeout(hideBuzz, OUT);
}

function paint() {
  if (!el || !data) return;
  const b = data.buyers.length ? data.buyers[idx % data.buyers.length] : null;
  el.innerHTML = b ? buyerHtml(b) : `${head('')}${visitsHtml(data.visits)}`;
}

// The next buyer: this banner slides away, the next slides in with its chime.
function next() {
  if (!el) return;
  el.classList.add('is-out');
  clearTimeout(swap);
  swap = setTimeout(() => {
    if (!el) return;
    idx++;
    paint();
    el.classList.remove('is-out');
    measure();
    chime();
  }, OUT);
}

// The phone sheet makes room for the note (css: html.has-buzz).
function measure() {
  if (!el || el.hidden) return;
  // Its resting place, not where it is mid-slide.
  document.documentElement.style.setProperty('--buzz-h', `${Math.ceil(el.offsetTop + el.offsetHeight)}px`);
}

// One short, soft "ting", made in the browser, each time a banner comes in. Browsers (Safari
// above all) let a page make sound only once the visitor has clicked or tapped, so the sound
// is readied on that click (audio()) and played later.
function audio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ac || ac.state === 'closed') ac = new AC();
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  } catch { return null; }
}
// A later click only wakes a context that is already there: making one costs a phone a quarter
// of a second (it froze the first drag in the 3D), and the popup's own click makes it (showBuzz).
const wake = () => { if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); };
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, wake, { capture: true, passive: true });

function chime() {
  if (muted) return;
  const a = audio();
  if (!a || a.state !== 'running') return;
  try {
    const t = a.currentTime + 0.01, out = a.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.12, t + 0.015);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    out.connect(a.destination);
    for (const [f, at] of [[1318.5, 0], [1760, 0.08]]) {
      const o = a.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      o.connect(out); o.start(t + at); o.stop(t + 0.75);
    }
  } catch { /* no sound is fine */ }
}

// The popup is up (js/pages.js openBuy). `modal` is the popup, to hide the note while paying.
export async function showBuzz(modal) {
  hideBuzz();
  if (muted || isOff()) return;
  audio();   // still inside the click that opened the popup
  const g = gen;
  const d = await load();
  if (g !== gen || !d || !modal || modal.hidden) return;
  if (!el) {
    el = document.createElement('aside');
    el.className = 'buzz';
    el.setAttribute('aria-live', 'polite');
    el.addEventListener('click', e => { if (e.target.closest('.buzz-mute')) turnOff(); });
    document.body.append(el);
  }
  idx = 0;
  paint();
  el.hidden = false;
  el.classList.remove('is-on', 'is-out');
  const paying = () => modal.classList.contains('is-paying');
  timer = setTimeout(() => {
    if (!el || modal.hidden) return;
    el.classList.add('is-on');
    sync();
    measure();
    chime();
    if (d.buyers.length > 1) turn = setInterval(next, TURN);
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
  clearTimeout(timer); clearTimeout(swap); clearInterval(turn);
  watch?.disconnect(); watch = null;
  removeEventListener('resize', measure);
  document.documentElement.classList.remove('has-buzz');
  if (el) { el.hidden = true; el.classList.remove('is-on', 'is-out'); }
}
