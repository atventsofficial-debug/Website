// What to bring (and leave at home): the promoter's own rules for a concert, as a checklist on
// its event page. A fan ticks what is packed; the ticks stay in this browser (localStorage), one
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

// Which concert has which rules.
export function packFor(e) {
  if (!e) return null;
  if (/^evt-bts-arirang-/.test(e.id)) return BTS_IME;
  return e.packing || null;
}

function ticks(id) {
  try { return new Set(JSON.parse(localStorage.getItem(KEY(id)) || '[]')); } catch { return new Set(); }
}
function saveTicks(id, set) {
  try { localStorage.setItem(KEY(id), JSON.stringify([...set])); } catch {}
}

// One small photo an item (assets/packing/<item>.webp, 240 px, cut out), loaded only near the screen.
const packPic = k => `<img src="assets/packing/${k}.webp" width="240" height="240" alt="" loading="lazy" decoding="async">`;

// How each thing sits in the bag or the tray: a tilt of its own, so they look put down by hand.
const TILT = [-7, 5, -4, 8, -9, 6, -5, 9, -8, 4, 7, -6, 5, -9, 6];

// The list itself, used on the event page and in the 3D view (packpanel.js): the fan's bag, seen
// through, with every thing to bring in it (ticked, it gets a check and settles at its own tilt); the gate's barrier under it; and the tray at the bag check with what gets
// taken off you there. Whose rules they are stands at the foot, in small print.
export function packHtml(e, { rules = true } = {}) {
  const p = packFor(e);
  if (!p) return '';
  const done = ticks(e.id), n = p.bring.filter(([k]) => done.has(k)).length;
  const words = (t, s) => `<span class="pack-name">${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</span>`;
  return `<div class="packing" data-pack-for="${esc(e.id)}">
    <div class="pack-main">
      <div class="pack-bag${n === p.bring.length ? ' is-full' : ''}">
        <i class="pack-straps" aria-hidden="true"></i>
        <div class="pack-body">
          <div class="pack-top">
            <h3>Bring these</h3>
            <p class="pack-count" aria-live="polite"><b>${n}</b> of ${p.bring.length} packed</p>
          </div>
          <ul class="pack-in">${p.bring.map(([k, t, s], i) => `<li><label class="pack-slot" style="--tilt:${TILT[i % TILT.length]}deg"><input type="checkbox" data-pack="${esc(k)}"${done.has(k) ? ' checked' : ''}><span class="pack-art">${packPic(k)}<b aria-hidden="true">${icon('i-check')}</b></span>${words(t, s)}</label></li>`).join('')}</ul>
          <div class="pack-foot"><p class="pack-ready">Ready to go</p><button class="pack-reset" type="button">Clear ticks</button></div>
        </div>
      </div>
      ${rules ? `<div class="pack-notes">
        <div><h3>Inside the venue</h3><ul>${p.inside.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
        ${p.tips?.length ? `<div><h3>Good to know</h3><ul>${p.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
      </div>` : ''}
    </div>
    <div class="pack-gate" aria-hidden="true"></div>
    <div class="pack-tray">
      <div class="pack-top"><h3>Not allowed in</h3><p>These get stopped at the bag check.</p></div>
      <ul class="pack-out">${p.banned.map(([k, t, s], i) => `<li style="--tilt:${TILT[(i + 3) % TILT.length]}deg"><span class="pack-art">${packPic(k)}<b aria-hidden="true">${icon('i-x')}</b></span>${words(t, s)}</li>`).join('')}</ul>
    </div>
    <p class="pack-src"><span>Based on the rules ${esc(p.promoter)} published, checked ${esc(p.checked)}. The promoter's own posts have the last word.</span> <span>Sources:</span> ${p.sources.map(([n2, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n2)}</a>`).join(', ')}</p>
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
    box.querySelector('.pack-count b').textContent = n;
    box.querySelector('.pack-bag').classList.toggle('is-full', n === all.length);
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

// The section on the event page (#ev-pack). Hidden for a concert with no rules.
export function renderPacking(box, e) {
  if (!box) return;
  const p = packFor(e);
  box.hidden = !p;
  if (!p) { box.innerHTML = ''; return; }
  box.innerHTML = `
    <header class="sec-head">
      <h2 class="big big-sm"><span class="fade">What to</span> <span class="ol">bring</span></h2>
      <div class="sec-side"><p>Tap each thing once it is in your bag. The list stays on this device.</p></div>
    </header>
    ${packHtml(e)}`;
  bindPacking(box);
}
