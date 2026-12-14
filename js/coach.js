// The first time a fan opens their 3D pass: everything goes dark except My Category and My
// Seat, with a short note on what each does, like a new app's first screen. A tap on My
// Category moves the light to My Seat; a tap on My Seat (or Skip, or Esc) ends it. Shown once
// per device (localStorage); `?intro` in the address shows it again.
// Right after paying (startIntro({ paid: true })) it always shows, and leads the fan through
// both buttons in turn: My Category first, then My Seat, with no Skip and no Esc, so the rest
// of the screen waits until they have seen their seat once.
import { esc } from './ui.js';

const KEY = 'atvents-intro-tour';
const PAD = 8;
let box = null, raf = 0, step = 0, onKey = null, onTap = null, paid = false;

const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const remember = () => { try { localStorage.setItem(KEY, '1'); } catch {} };
const forced = () => new URLSearchParams(location.search).has('intro');

const STEPS = [
  { target: '#app-side [data-tour="framecat"]', also: '#app-side [data-tour="seat"]', kicker: 'Start here',
    title: 'Find your seat in two taps',
    text: 'My Category flies to your category from above. My Seat sits you down to see the stage from your seat.',
    hint: 'Tap My Category to begin' },
  { target: '#app-side [data-tour="seat"]', kicker: 'Next',
    title: 'Now take your seat',
    text: 'Your seat is marked in coral. Tap My Seat to see the stage from exactly where you will sit.',
    hint: 'Tap My Seat' },
];

// Just paid: My Category alone is lit first (the note names both), then My Seat.
const PAID = [
  { target: '#app-side [data-tour="framecat"]', kicker: 'Your pass is open',
    title: 'Welcome. Let us find your seat',
    text: 'Two taps and you are there. First, My Category flies you to your category from above. Then My Seat sits you down to see the stage from your seat.',
    hint: 'Tap My Category' },
  { target: '#app-side [data-tour="seat"]', kicker: 'Almost there',
    title: 'Now take your seat',
    text: 'Your seat is marked in coral. Tap My Seat to see the stage from exactly where you will sit. Everything else opens after that.',
    hint: 'Tap My Seat' },
];
const steps = () => (paid ? PAID : STEPS);

export function startIntro({ paid: justPaid = false } = {}) {
  if (box) endIntro(true);
  if (!justPaid && (seen() && !forced())) return;
  paid = justPaid;
  step = 0;
  box = document.createElement('div');
  box.className = 'intro';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'false');
  box.setAttribute('aria-labelledby', 'intro-title');
  box.innerHTML = `<svg class="intro-dim" aria-hidden="true"><path fill-rule="evenodd"/></svg>
    <div class="intro-ring" aria-hidden="true"></div>
    <div class="intro-card"></div>`;
  box.addEventListener('click', e => { if (e.target.closest('[data-intro="skip"]')) endIntro(); });
  document.body.appendChild(box);
  // A tap on the lit button goes through to it; then the light moves on, or ends.
  onTap = e => {
    const b = e.target.closest?.('#app-side [data-tour]');
    if (!b || !box) return;
    const act = b.dataset.tour;
    // Just paid: only the lit button counts, in order.
    if (paid && act !== (step === 0 ? 'framecat' : 'seat')) { e.preventDefault(); e.stopPropagation(); return; }
    if (act === 'seat') endIntro();
    else if ((act === 'framecat' || act === 'next') && step === 0) { step = 1; paint(); }
  };
  onKey = e => { if (e.key === 'Escape') { if (paid) { e.preventDefault(); e.stopImmediatePropagation(); } else endIntro(); } };
  document.addEventListener('click', onTap, true);
  document.addEventListener('keydown', onKey, true);
  paint();
  requestAnimationFrame(() => box?.classList.add('is-in'));
  loop();
}

export function endIntro(now = false) {
  if (!box) return;
  remember();
  cancelAnimationFrame(raf);
  document.removeEventListener('click', onTap, true);
  document.removeEventListener('keydown', onKey, true);
  const b = box;
  box = null;
  if (now) { b.remove(); return; }
  b.classList.remove('is-in');
  setTimeout(() => b.remove(), 260);
}

function paint() {
  const all = steps(), s = all[step];
  box.querySelector('.intro-card').innerHTML = `
    <span class="intro-kick">${esc(s.kicker)}<i>${step + 1}/${all.length}</i></span>
    <h3 id="intro-title">${esc(s.title)}</h3>
    <p>${esc(s.text)}</p>
    <div class="intro-foot"><span class="intro-hint">${esc(s.hint)}</span>${paid ? '' : '<button class="intro-skip" type="button" data-intro="skip">Skip</button>'}</div>`;
  box.dataset.step = step;
  box.classList.toggle('is-paid', paid);
  last = '';
}

// The panel repaints often (its buttons are new elements each time) and moves with the layout,
// so the hole follows the buttons every frame.
let last = '';
function loop() {
  raf = requestAnimationFrame(loop);
  if (!box) return;
  const s = steps()[step];
  const els = [s.target, s.also].filter(Boolean).map(q => document.querySelector(q)).filter(Boolean);
  const rects = els.map(el => el.getBoundingClientRect()).filter(r => r.width && r.height);
  const hidden = !rects.length;
  box.classList.toggle('is-wait', hidden);
  if (hidden) return;
  const x1 = Math.min(...rects.map(r => r.left)) - PAD, y1 = Math.min(...rects.map(r => r.top)) - PAD;
  const x2 = Math.max(...rects.map(r => r.right)) + PAD, y2 = Math.max(...rects.map(r => r.bottom)) + PAD;
  const W = innerWidth, H = innerHeight, key = [x1, y1, x2, y2, W, H].map(Math.round).join();
  if (key === last) return;
  last = key;
  const r = 18, w = x2 - x1, h = y2 - y1;
  box.querySelector('.intro-dim').setAttribute('viewBox', `0 0 ${W} ${H}`);
  box.querySelector('path').setAttribute('d', `M0 0H${W}V${H}H0Z M${x1 + r} ${y1}H${x2 - r}A${r} ${r} 0 0 1 ${x2} ${y1 + r}V${y2 - r}A${r} ${r} 0 0 1 ${x2 - r} ${y2}H${x1 + r}A${r} ${r} 0 0 1 ${x1} ${y2 - r}V${y1 + r}A${r} ${r} 0 0 1 ${x1 + r} ${y1}Z`);
  Object.assign(box.querySelector('.intro-ring').style, { left: `${x1}px`, top: `${y1}px`, width: `${w}px`, height: `${h}px` });
  // The note above the buttons when there is room, else below; kept inside the screen.
  const card = box.querySelector('.intro-card'), cw = Math.min(340, W - 24);
  card.style.width = `${cw}px`;
  const ch = card.offsetHeight || 170;
  const above = y1 - ch - 16 > 12;
  const left = Math.max(12, Math.min(W - cw - 12, (x1 + x2) / 2 - cw / 2));
  Object.assign(card.style, { left: `${left}px`, top: `${above ? y1 - ch - 16 : Math.min(H - ch - 12, y2 + 16)}px` });
  card.style.setProperty('--arrow-x', `${Math.max(24, Math.min(cw - 24, (x1 + x2) / 2 - left))}px`);
  card.classList.toggle('is-below', !above);
}
