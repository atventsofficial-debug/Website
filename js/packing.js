// What to bring (and leave at home): the promoter's own rules for a concert, as a checklist on
// its event page. A fan ticks what is packed; the ticks stay in this browser (localStorage), one
// list per concert. Each list names who set the rules and where they were read, so a fan can
// check the source. Rules change: `checked` is the day they were last read.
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
  banned: [
    'Food and drink from outside',
    'Large bags and suitcases',
    'Umbrellas and long objects',
    'Professional cameras: DSLR, mirrorless, GoPro, Insta360, video, Polaroid and film cameras',
    'Tablets and iPads',
    'Selfie sticks, tripods and gimbals',
    'Drones',
    'Torches and laser pointers',
    'Weapons and sharp objects',
    'Drugs and alcohol',
    'Cigarettes, pods, vapes, lighters and anything flammable',
    'Noisy devices',
    'Large banners, flags or uchiwa, and hand banners',
    'Big costumes that block other fans',
    'Pets',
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
      <div class="sec-side"><p>The rules ${esc(p.promoter)} set for this show. Tick things off as you pack; the list stays on this device.</p></div>
    </header>
    <div class="pack">
      <div class="pack-col pack-bring">
        <p class="eyebrow">${icon('i-check')}Bring</p>
        <p class="pack-count mono" aria-live="polite"><b>${count()}</b> of ${p.bring.length} packed</p>
        <ul>${p.bring.map(([k, t, s]) => `<li><label class="pack-item"><input type="checkbox" data-pack="${esc(k)}"${done.has(k) ? ' checked' : ''}><i aria-hidden="true"></i><span>${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</span></label></li>`).join('')}</ul>
        <button class="btn btn-line btn-sm pack-reset" type="button">Clear ticks</button>
      </div>
      <div class="pack-col pack-banned">
        <p class="eyebrow">${icon('i-x')}Leave at home</p>
        <ul>${p.banned.map(t => `<li><i aria-hidden="true"></i><span>${esc(t)}</span></li>`).join('')}</ul>
      </div>
      <div class="pack-col pack-inside">
        <p class="eyebrow">Inside the venue</p>
        <ul>${p.inside.map(t => `<li><span>${esc(t)}</span></li>`).join('')}</ul>
        ${p.tips?.length ? `<p class="eyebrow pack-tips-h">Good to know</p><ul class="pack-tips">${p.tips.map(t => `<li><span>${esc(t)}</span></li>`).join('')}</ul>` : ''}
      </div>
    </div>
    <p class="pack-src mono"><span>Rules by ${esc(p.promoter)}, checked ${esc(p.checked)}. The promoter's own posts have the last word.</span> <span>Sources:</span> ${p.sources.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(', ')}</p>`;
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
