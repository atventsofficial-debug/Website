// What to bring (and leave at home): the promoter's own rules for a concert, as a checklist on
// its event page. A fan ticks what is packed; the ticks stay in this browser (localStorage), one
// list per concert. Each list names who set the rules and where they were read, so a fan can
// check the source. Rules change: `checked` is the day they were last read.
// What to bring is drawn first, one tag an item, what is not allowed below it, and the source in
// small print at the foot. The drawings are ours (packicons.js).
import { esc, icon } from './ui.js';
import { packIcon } from './packicons.js';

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

// The section on the event page (#ev-pack). Hidden for a concert with no rules.
export function renderPacking(box, e) {
  if (!box) return;
  const p = packFor(e);
  box.hidden = !p;
  if (!p) { box.innerHTML = ''; return; }
  const done = ticks(e.id);
  const count = () => p.bring.filter(([k]) => done.has(k)).length;
  box.innerHTML = `
    <header class="sec-head">
      <h2 class="big big-sm"><span class="fade">What to</span> <span class="ol">bring</span></h2>
      <div class="sec-side"><p>Tap each thing once it is in your bag. The list stays on this device.</p></div>
    </header>
    <div class="pack-part">
      <div class="pack-top">
        <h3>${icon('i-check')}Bring these</h3>
        <p class="pack-count mono" aria-live="polite"><b>${count()}</b> of ${p.bring.length} packed</p>
        <button class="pack-reset mono" type="button">Clear ticks</button>
      </div>
      <ul class="pack-tags">${p.bring.map(([k, t, s]) => `<li><label class="pack-tag"><input type="checkbox" data-pack="${esc(k)}"${done.has(k) ? ' checked' : ''}><span class="pack-art">${packIcon(k)}<b class="pack-stamp" aria-hidden="true">Packed</b></span><span class="pack-name">${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</span></label></li>`).join('')}</ul>
    </div>
    <div class="pack-part pack-no">
      <div class="pack-top"><h3>${icon('i-x')}Not allowed in</h3></div>
      <ul class="pack-bans">${p.banned.map(([k, t, s]) => `<li><span class="pack-art">${packIcon(k)}</span><span class="pack-name">${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</span></li>`).join('')}</ul>
    </div>
    <div class="pack-notes">
      <div><p class="eyebrow">Inside the venue</p><ul>${p.inside.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
      ${p.tips?.length ? `<div><p class="eyebrow">Good to know</p><ul>${p.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
    </div>
    <p class="pack-src"><span>Based on the rules ${esc(p.promoter)} published, checked ${esc(p.checked)}. The promoter's own posts have the last word.</span> <span>Sources:</span> ${p.sources.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(', ')}</p>`;
  const paint = () => { const b = box.querySelector('.pack-count b'); if (b) b.textContent = count(); };
  box.querySelectorAll('[data-pack]').forEach(c => c.addEventListener('change', () => {
    if (c.checked) done.add(c.dataset.pack); else done.delete(c.dataset.pack);
    saveTicks(e.id, done);
    paint();
  }));
  box.querySelector('.pack-reset').addEventListener('click', () => {
    done.clear();
    saveTicks(e.id, done);
    box.querySelectorAll('[data-pack]').forEach(c => { c.checked = false; });
    paint();
  });
}
