// What to bring (and leave at home): the promoter's own rules for a concert, as a checklist in
// the 3D view, with a pass (packpanel.js). A fan ticks what is packed; the ticks stay in this browser (localStorage), one
// list per concert. Each list names who set the rules and where they were read, so a fan can
// check the source. Rules change: `checked` is the day they were last read.
// What to bring is drawn first, one tag an item, what is not allowed below it, and the source in
// small print at the foot. The photos are ours (assets/packing).
import { esc, icon } from './ui.js';

const KEY = id => `atv-pack-${id}`;

// BTS World Tour ARIRANG at GBK, 26, 27 and 29 December 2026: iMe Indonesia's guidelines,
// posted on its social media and reported by the press.
const BTS_IME = {
  promoter: 'iMe Indonesia',
  checked: '20 Dec 2026',
  sources: [
    ['CNN Indonesia', 'https://www.cnnindonesia.com/hiburan/20261208191341-227-1436484/panduan-dan-aturan-ketat-konser-bts-di-gbk-jakarta-2026'],
    ['Time Today', 'https://timetoday.id/2026/12/13/jelang-konser-bts-di-gbk-simak-barang-yang-boleh-dan-dilarang-dibawa/'],
  ],
  bring: [
    ['ticket', 'Ticket or wristband', 'Shown at the gate before you go in'],
    ['id', 'ID card'],
    ['wallet', 'Wallet'],
    ['phone', 'Phone'],
    ['stick', 'Official light stick and spare batteries'],
    ['power', 'Power bank'],
    ['mask', 'Mask'],
    ['wipes', 'Wet wipes and hand sanitizer'],
    ['sun', 'Sunscreen'],
    ['deo', 'Deodorant'],
  ],
  // [drawing, item, the rest of the rule]
  banned: [
    ['food', 'Food and drink from outside'],
    ['bag', 'Large bags and suitcases'],
    ['umbrella', 'Umbrellas and long objects'],
    ['camera', 'Professional cameras', 'DSLR, mirrorless, GoPro, Insta360, video, Polaroid and film cameras'],
    ['tablet', 'Tablets and iPads'],
    ['selfie', 'Selfie sticks, tripods and gimbals'],
    ['drone', 'Drones'],
    ['torch', 'Torches and laser pointers'],
    ['knife', 'Weapons and sharp objects'],
    ['alcohol', 'Drugs and alcohol'],
    ['smoke', 'Cigarettes and vapes', 'Pods, lighters and anything flammable too'],
    ['noise', 'Noisy devices'],
    ['banner', 'Banners, flags and uchiwa', 'Large ones, and hand banners'],
    ['costume', 'Big costumes', 'Any that block other fans'],
    ['pet', 'Pets'],
  ],
  inside: [
    'No photos, videos or live streaming during the show. Recording can get you taken out, and the promoter may delete the footage.',
    'Do not throw anything at the stage or the members.',
    'Do not hold your arms up above eye level for long.',
    'Do not stand on the seats or bring an extra stool.',
    'Pushing or hitting other fans gets you removed with no refund, and may be reported to the police.',
  ],
  tips: ['Come early', 'Eat at the F&B area before the show', 'Go to the toilet before it starts', 'Drink plenty of water'],
};

// Every other event, until its promoter posts its own rules: what fans commonly bring to a
// concert in Jakarta and what venues commonly stop at the gate, with no promoter named. No
// light stick, not even for a K-pop night: our only picture is BTS's, and which one an act's
// fans bring is the promoter's to say. Once a promoter posts its rules, the event gets its own list.
const GENERAL = {
  general: true,
  bring: [
    ['ticket', 'Ticket or wristband', 'Shown at the gate before you go in'],
    ['id', 'ID card', 'Name to match the ticket'],
    ['wallet', 'Wallet'],
    ['phone', 'Phone'],
    ['power', 'Power bank'],
    ['mask', 'Mask'],
    ['wipes', 'Wet wipes and hand sanitizer'],
    ['deo', 'Deodorant'],
  ],
  banned: [
    ['food', 'Food and drink from outside'],
    ['bag', 'Large bags and suitcases'],
    ['umbrella', 'Umbrellas and long objects'],
    ['camera', 'Professional cameras'],
    ['selfie', 'Selfie sticks and tripods'],
    ['drone', 'Drones'],
    ['torch', 'Laser pointers'],
    ['knife', 'Weapons and sharp objects'],
    ['alcohol', 'Drugs and alcohol'],
    ['smoke', 'Cigarettes and vapes'],
    ['pet', 'Pets'],
  ],
  inside: [
    'Keep your ticket or wristband on you until you leave.',
    'Do not throw anything at the stage.',
    'Do not stand on the seats.',
    'Follow the crew and security at the gates and in the stands.',
  ],
  tips: ['Come early', 'Go to the toilet before it starts', 'Drink plenty of water'],
};
// A film at the cinema: what XXI and the cinemas commonly ask.
const CINEMA = {
  general: true,
  bring: [
    ['ticket', 'Ticket or booking code', 'In the m.tix app or on paper'],
    ['id', 'ID card', 'For films rated 17+ or 21+'],
    ['wallet', 'Wallet'],
    ['phone', 'Phone', 'On silent once the film starts'],
  ],
  banned: [
    ['food', 'Food and drink from outside'],
    ['camera', 'Cameras and recording', 'Filming the screen is against the law'],
    ['smoke', 'Cigarettes and vapes'],
    ['alcohol', 'Drugs and alcohol'],
    ['knife', 'Weapons and sharp objects'],
    ['pet', 'Pets'],
  ],
  inside: [
    'Do not record or photograph the screen.',
    'Keep your phone on silent and its screen dark.',
    'Sit in the seat on your ticket.',
  ],
  tips: ['Come 15 minutes early', 'Go to the toilet before the film starts'],
};
const lists = new Map();

// Which event has which rules: the promoter's own where we have them, else the general list.
export function packFor(e) {
  if (!e?.id) return null;
  if (/^evt-bts-arirang-/.test(e.id)) return BTS_IME;
  if (e.packing) return e.packing;
  if (lists.has(e.id)) return lists.get(e.id);
  if (!e.title) return null;
  const p = e.type === 'cinema' ? CINEMA : GENERAL;
  lists.set(e.id, p);
  return p;
}

function ticks(id) {
  try { return new Set(JSON.parse(localStorage.getItem(KEY(id)) || '[]')); } catch { return new Set(); }
}
function saveTicks(id, set) {
  try { localStorage.setItem(KEY(id), JSON.stringify([...set])); } catch {}
}

// One small photo an item (assets/packing/<item>.webp, 240 px, cut out), loaded only near the screen.
const packPic = k => `<img src="assets/packing/${k}.webp" width="240" height="240" alt="" loading="lazy" decoding="async">`;

// What is packed so far: a ring that fills (green once everything is in), and what is left
// to pack, in small pictures.
const RING = 2 * Math.PI * 31;
function progress(p, done) {
  const n = p.bring.filter(([k]) => done.has(k)).length, all = p.bring.length, left = p.bring.filter(([k]) => !done.has(k));
  return `<span class="pack-ring" aria-hidden="true"><svg viewBox="0 0 74 74"><circle cx="37" cy="37" r="31"/><circle class="on" cx="37" cy="37" r="31" stroke-dasharray="${RING.toFixed(1)}" stroke-dashoffset="${(RING * (1 - n / all)).toFixed(1)}"/></svg></span>
    <p class="pack-count" aria-live="polite"><b>${n}</b><small>of ${all}</small></p>
    <div class="pack-left">${left.length
      ? `<p><b>${left.length} more</b> <span>before you're ready to go</span></p><span class="pack-chips">${left.map(([k, t]) => `<img src="assets/packing/${k}.webp" width="240" height="240" alt="${esc(t)}" title="${esc(t)}" loading="lazy" decoding="async">`).join('')}</span>`
      : `<p><b>Ready to go</b></p><p class="pack-done">Everything is packed.</p>`}</div>`;
}

// The list itself, shown in the 3D view (packpanel.js), straight on the dark panel: a ring for
// what is packed and small pictures of what is left, the things to bring three to a row on a soft spotlight (a dark thing
// still reads on the dark panel; ticked, the light turns coral and the thing lifts), then what is
// not allowed in, smaller, four to a row, in grey under a red sign. The venue's rules fold
// away below, and whose rules they are stands at the foot, in small print.
export function packHtml(e, { rules = true } = {}) {
  const p = packFor(e);
  if (!p) return '';
  const done = ticks(e.id), n = p.bring.filter(([k]) => done.has(k)).length;
  const words = (t, s) => `<span class="pack-name">${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</span>`;
  return `<div class="packing" data-pack-for="${esc(e.id)}">
    <div class="pack-bar${n === p.bring.length ? ' is-full' : ''}">${progress(p, done)}</div>
    <div class="pack-top"><h3>${icon('i-check')}Bring these</h3><button class="pack-reset" type="button">Clear ticks</button></div>
    <ul class="pack-in">${p.bring.map(([k, t, s]) => `<li><label class="pack-slot"><input type="checkbox" data-pack="${esc(k)}"${done.has(k) ? ' checked' : ''}><span class="pack-art">${packPic(k)}<b aria-hidden="true"></b></span>${words(t, s)}</label></li>`).join('')}</ul>
    <div class="pack-top pack-no"><h3>${icon('i-x')}Not allowed in</h3><p>These get stopped at the bag check.</p></div>
    <ul class="pack-out">${p.banned.map(([k, t]) => `<li><span class="pack-art">${packPic(k)}<i aria-hidden="true"></i></span>${words(t)}</li>`).join('')}</ul>
    ${rules ? `<details class="pack-notes"><summary><span>Inside the venue</span><b>${p.inside.length}</b></summary><ul>${p.inside.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${p.tips?.length ? `<p class="pack-tips-h">Good to know</p><ul>${p.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</details>` : ''}
    <p class="pack-src">${p.general
      ? `<span>A general list from the rules Jakarta venues and promoters usually set. We do not have this promoter's own rules yet; once we do, this list follows them.</span>`
      : `<span>Based on the rules ${esc(p.promoter)} published, checked ${esc(p.checked)}. The promoter's own posts have the last word.</span> <span>Sources:</span> ${p.sources.map(([n2, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n2)}</a>`).join(', ')}`}</p>
  </div>`;
}

// Ticks made in one place show in the other: every list of the concert on the page is painted.
function paintTicks(id) {
  const done = ticks(id);
  document.querySelectorAll('[data-pack-for]').forEach(box => {
    if (box.dataset.packFor !== id) return;
    const all = [...box.querySelectorAll('[data-pack]')];
    all.forEach(c => { c.checked = done.has(c.dataset.pack); });
    const n = all.filter(c => c.checked).length;
    const bar = box.querySelector('.pack-bar'), p = packFor({ id });
    if (p) bar.innerHTML = progress(p, done);
    bar.classList.toggle('is-full', n === all.length);
  });
}

// One listener for the lifetime of a box, whatever is painted in it.
export function bindPacking(box) {
  if (!box || box.dataset.packBound) return;
  box.dataset.packBound = '1';
  box.addEventListener('change', ev => {
    const c = ev.target.closest('[data-pack]'), id = c?.closest('[data-pack-for]')?.dataset.packFor;
    if (!id) return;
    const done = ticks(id);
    if (c.checked) done.add(c.dataset.pack); else done.delete(c.dataset.pack);
    saveTicks(id, done);
    paintTicks(id);
  });
  box.addEventListener('click', ev => {
    const id = ev.target.closest('.pack-reset')?.closest('[data-pack-for]')?.dataset.packFor;
    if (!id) return;
    saveTicks(id, new Set());
    paintTicks(id);
  });
}
