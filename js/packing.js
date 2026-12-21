// What to bring (and leave at home): the promoter's own rules for a concert, as a checklist on
// its event page. A fan ticks what is packed; the ticks stay in this browser (localStorage), one
// list per concert. Each list names who set the rules and where they were read, so a fan can
// check the source. Rules change: `checked` is the day they were last read.
import { esc, icon } from './ui.js';

// One small line drawing per item (24 x 24, drawn with the text colour), so the list reads at a glance.
const ART = {
  ticket: '<path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 1 0-4V4H3z"/><path d="M14 4v12" stroke-dasharray="2 2"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M14 10h4M14 13h3"/>',
  wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7l11-3v3"/><path d="M16 13h4"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/>',
  stick: '<circle cx="12" cy="7" r="4.5"/><path d="M10.5 11.3 10 21h4l-.5-9.7M12 4.5v-1M9.5 7h-1M15.5 7h-1"/>',
  power: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M10 2.5h4M12.6 8.5l-2.4 4h3.6l-2.4 4"/>',
  mask: '<path d="M5 9c3-1.5 11-1.5 14 0v4c0 3-3.5 5-7 5s-7-2-7-5z"/><path d="M5 10H3.5a1.5 1.5 0 0 0 0 3H5M19 10h1.5a1.5 1.5 0 0 1 0 3H19M8.5 12h7M9 15h6"/>',
  wipes: '<rect x="3.5" y="8" width="17" height="11" rx="3"/><path d="M9 8c0-2 1.3-3 3-3s3 1 3 3M8 13h8"/>',
  sun: '<rect x="8" y="9" width="8" height="12" rx="2"/><path d="M10 9V6h4v3M10.5 3.5h3"/><path d="M10.5 14h3"/>',
  deo: '<rect x="8" y="8" width="8" height="13" rx="3"/><path d="M9.5 8V5.5a2.5 2.5 0 0 1 5 0V8"/>',
  food: '<path d="M6 3v7a2 2 0 0 0 4 0V3M8 10v11M16 21V3c-2 1-3 4-3 7h3"/>',
  bag: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2M4 12h16"/>',
  umbrella: '<path d="M3 12a9 9 0 0 1 18 0zM12 12v7a2 2 0 0 1-4 0M12 3v-1"/>',
  camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7l1.5-3h5L16 7"/><circle cx="12" cy="13.5" r="3.5"/>',
  tablet: '<rect x="4.5" y="3" width="15" height="18" rx="2"/><path d="M11 18h2"/>',
  selfie: '<rect x="13" y="2.5" width="6" height="9" rx="1.2"/><path d="M14 11.5 5 21M16 11.5v1"/>',
  drone: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M8 8l1.5 1.5M16 8l-1.5 1.5M8 16l1.5-1.5M16 16l-1.5-1.5"/>',
  torch: '<path d="M7 3h10v4l-2.5 4V21h-5V11L7 7z"/><path d="M7 7h10M12 14v2"/>',
  knife: '<path d="M4 20l9-9M13 11l7-7c.5 3-1 7-4 9.5z"/><path d="M6.5 17.5l-2 2"/>',
  pill: '<rect x="2.8" y="8.5" width="18.4" height="7" rx="3.5" transform="rotate(-40 12 12)"/><path d="M9.6 9.2l5.2 5.6"/>',
  vape: '<rect x="2.5" y="13" width="15" height="4" rx="1"/><path d="M13 13v4M20 13v4M18 10c0-2 2-2 2-4s-2-2-2-3"/>',
  noise: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  banner: '<path d="M5 21V3M5 4h13l-3 4.5 3 4.5H5"/>',
  costume: '<path d="M8 3l-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/>',
  pet: '<circle cx="5.5" cy="10" r="1.8"/><circle cx="9.5" cy="6" r="1.8"/><circle cx="14.5" cy="6" r="1.8"/><circle cx="18.5" cy="10" r="1.8"/><path d="M8 18c0-3 2-5.5 4-5.5s4 2.5 4 5.5c0 1.5-1.5 2.5-4 2.5S8 19.5 8 18z"/>',
};
const art = k => `<svg class="pack-art" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[k] || ''}</svg>`;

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
    ['ticket', 'Ticket or wristband', 'Shown at the gate'],
    ['id', 'ID card'],
    ['wallet', 'Wallet'],
    ['phone', 'Phone'],
    ['stick', 'Official light stick', 'Spare batteries too'],
    ['power', 'Power bank'],
    ['mask', 'Mask'],
    ['wipes', 'Wet wipes', 'And hand sanitizer'],
    ['sun', 'Sunscreen'],
    ['deo', 'Deodorant'],
  ],
  banned: [
    ['food', 'Outside food and drink'],
    ['bag', 'Large bags', 'Suitcases too'],
    ['umbrella', 'Umbrellas', 'And other long objects'],
    ['camera', 'Pro cameras', 'DSLR, mirrorless, GoPro, Insta360, Polaroid, film'],
    ['tablet', 'Tablets and iPads'],
    ['selfie', 'Selfie sticks', 'Tripods and gimbals too'],
    ['drone', 'Drones'],
    ['torch', 'Torches and lasers'],
    ['knife', 'Weapons, sharp objects'],
    ['pill', 'Drugs and alcohol'],
    ['vape', 'Cigarettes and vapes', 'Pods, lighters, anything flammable'],
    ['noise', 'Noisy devices'],
    ['banner', 'Big banners and flags', 'Uchiwa and hand banners too'],
    ['costume', 'Big costumes', 'Anything that blocks other fans'],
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
      <div class="sec-side"><p>The rules ${esc(p.promoter)} set for this show. Tap what you have packed; your ticks stay on this device.</p></div>
    </header>
    <div class="pack">
      <div class="pack-head"><p class="eyebrow pack-ok">${icon('i-check')}Bring</p><p class="pack-count mono" aria-live="polite"><b>${count()}</b> of ${p.bring.length} packed</p><button class="btn btn-line btn-sm pack-reset" type="button">Clear ticks</button></div>
      <ul class="pack-grid">${p.bring.map(([k, t, s]) => `<li><label class="pack-tile"><input type="checkbox" data-pack="${esc(k)}"${done.has(k) ? ' checked' : ''}><span class="pack-pic">${art(k)}<i class="pack-tick" aria-hidden="true"></i></span><span class="pack-name">${esc(t)}</span>${s ? `<small>${esc(s)}</small>` : ''}</label></li>`).join('')}</ul>
      <div class="pack-head"><p class="eyebrow pack-no">${icon('i-x')}Leave at home</p></div>
      <ul class="pack-grid is-banned">${p.banned.map(([k, t, s]) => `<li><div class="pack-tile"><span class="pack-pic">${art(k)}<i class="pack-ban" aria-hidden="true"></i></span><span class="pack-name">${esc(t)}</span>${s ? `<small>${esc(s)}</small>` : ''}</div></li>`).join('')}</ul>
      <div class="pack-rules">
        <div><p class="eyebrow">Inside the venue</p><ul>${p.inside.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
        ${p.tips?.length ? `<div><p class="eyebrow">Good to know</p><ul>${p.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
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
