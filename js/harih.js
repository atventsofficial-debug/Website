// On the day: the area round the venue on the night of the show, in the 3D view (a button in
// the bar, On the day, and the panel it opens), with a 3D pass. The street map of Getting there
// (js/citymap.js, OpenStreetMap) in its spots mode: the toilets, prayer rooms, ATMs and the
// complex's gates as pins, in tabs, each with its place in Google Maps one tap away. The
// walking route to a stop stays in Directions (3D Pass Plus).
//
// The places come from OpenStreetMap (checked 22 Dec 2026), in the map's own metres (x east,
// y south of the area's centre, scripts/bake-maps.mjs), with their latitude and longitude for
// Google Maps. A concert's own places (booths, hand banners) are added per event once the
// organisers or fan bases post them; until then the tabs show where they will go, marked
// as examples.
import { $, esc, icon, state } from './ui.js';
import { canView, openPass } from './passes.js';
import { CityMap, mapAreaOf } from './citymap.js';
import { placeDrops } from './seatplus.js';

const CHECKED = '22 Dec 2026';

// [id, kind, name, short name on the map, x, y, lat, lon, note]
const AREA = {
  gbk: [
    ['wc-w', 'wc', 'Toilets and prayer room, west of the stadium', 'Toilets + prayer room', -82, -150, -6.21715, 106.80126, 'Free; the prayer room is next door.'],
    ['wc-e', 'wc', 'Toilets, east of the stadium', 'Toilets', 228, 145, -6.21980, 106.80406, 'A toilet block of its own.'],
    ['pr-bina', 'pray', 'Masjid Al-Bina', 'Masjid Al-Bina', 0, 326, -6.22142, 106.80200, 'The big mosque south of the stadium.'],
    ['wc-manar', 'wc', 'Toilets by Masjid Al-Manar', 'Toilets', 41, -614, -6.21299, 106.80237, 'Free.'],
    ['pr-manar', 'pray', 'Masjid Al-Manar', 'Masjid Al-Manar', 24, -617, -6.21296, 106.80222, ''],
    ['wc-n', 'wc', 'Toilets, north of the complex', 'Toilets', -95, -598, -6.21312, 106.80114, ''],
    ['wc-menpora', 'wc', 'Toilets by Masjid Menpora', 'Toilets', -241, -601, -6.21310, 106.79982, 'Free.'],
    ['pr-menpora', 'pray', 'Masjid Menpora', 'Masjid Menpora', -298, -681, -6.21238, 106.79931, ''],
    ['wc-s', 'wc', 'Toilets by Masjid Baitut Tholibin', 'Toilets', 136, 765, -6.22538, 106.80323, ''],
    ['pr-tholibin', 'pray', 'Masjid Baitut Tholibin', 'Masjid Baitut Tholibin', 110, 730, -6.22506, 106.80299, ''],
    ['atm-e', 'atm', 'ATMs: Bank Mandiri and BNI', 'ATM', 589, -343, -6.21541, 106.80732, ''],
    ['atm-n', 'atm', 'ATMs, north of the complex', 'ATM', -125, -547, -6.21359, 106.80087, ''],
    ['gate-3', 'gate', 'Gate 3 (Pintu 3)', 'Pintu 3', -184, 326, -6.22143, 106.80034, 'In and out of the complex.'],
    ['gate-5', 'gate', 'Gate 5, south (Pintu 5 Selatan)', 'Pintu 5', 203, 548, -6.22342, 106.80384, ''],
    ['gate-w', 'gate', 'West gate of the complex', 'West gate', -330, 243, -6.22068, 106.79902, ''],
    ['gate-nw', 'gate', 'North-west gate of the complex', 'North-west gate', -374, -330, -6.21553, 106.79862, ''],
  ],
};

// The concert's own places, from the organisers and fan bases. Examples until they post them.
const EVENT_SPOTS = {
  gbk: [
    ['ev-booth', 'booth', 'Fan event booths', 'Booths', -260, 40, 'example'],
    ['ev-merch', 'booth', 'Official merch stand', 'Merch', 300, -60, 'example'],
    ['ev-photo', 'booth', 'Photo wall', 'Photo wall', 60, -260, 'example'],
    ['hb-1', 'freebie', 'Hand banner pick-up', 'Hand banners', -150, 220, 'example'],
    ['hb-2', 'freebie', 'Freebies and trading spot', 'Freebies', 250, 260, 'example'],
  ],
};

const TABS = [
  { id: 'events', label: 'Booths & events', kinds: ['booth'] },
  { id: 'free', label: 'Freebies', kinds: ['freebie'] },
  { id: 'care', label: 'Prayer & toilets', kinds: ['pray', 'wc', 'atm'] },
  { id: 'move', label: 'Gates & transport', kinds: ['gate', 'mrt', 'krl', 'tj', 'bus'] },
];
const BADGE = { wc: 'WC', pray: 'PR', atm: 'ATM', gate: 'G', booth: '★', freebie: 'HB', mrt: 'M', krl: 'K', tj: 'TJ', bus: 'B' };
const KIND_WORD = { wc: 'Toilets', pray: 'Prayer', atm: 'ATM', gate: 'Gate', booth: 'Fan event', freebie: 'Freebies', mrt: 'MRT', krl: 'KRL', tj: 'TransJakarta', bus: 'Bus' };

const R_EARTH = 6378137;
const latLon = (A, x, y) => {
  const [lat0, lon0] = A.center, k = Math.cos(lat0 * Math.PI / 180);
  return [lat0 - y / R_EARTH * 180 / Math.PI, lon0 + x / (R_EARTH * k) * 180 / Math.PI];
};
const gmaps = (lat, lon) => `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(5)},${lon.toFixed(5)}`;
const fmtM = m => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`);

const areaKey = () => mapAreaOf(state.venue?.meta?.place?.name);
const unlocked = () => !!state.venue && (canView(state.venue) || !!openPass(state.venue.eventId));

let city = null, tab = 'care', on = null, ready = false;

// Every place of the area and of the concert, with where it is and how far from the venue.
function spotsOf(A) {
  const key = areaKey(), c = A.venues[state.venue.meta.place.name]?.c || [0, 0];
  const far = (x, y) => Math.hypot(x - c[0], y - c[1]);
  const fixed = (AREA[key] || []).map(([id, kind, name, short, x, y, lat, lon, note]) => ({ id, kind, name, short, x, y, lat, lon, note }));
  const ev = (EVENT_SPOTS[key] || []).map(([id, kind, name, short, x, y, ex]) => { const [lat, lon] = latLon(A, x, y); return { id, kind, name, short, x, y, lat, lon, sample: ex === 'example', note: '' }; });
  // The nearest stops of each kind, from the map's own list.
  const stops = [];
  for (const k of ['mrt', 'krl', 'tj', 'bus']) {
    A.stops.filter(s => s.kind === k).sort((a, b) => far(a.x, a.y) - far(b.x, b.y)).slice(0, k === 'mrt' ? 2 : 1)
      .forEach((s, i) => { const [lat, lon] = latLon(A, s.x, s.y); stops.push({ id: `st-${k}-${i}`, kind: k, name: `${KIND_WORD[k]} ${s.name}`, short: s.name, x: s.x, y: s.y, lat, lon, note: '' }); });
  }
  return [...ev, ...fixed, ...stops].map(p => ({ ...p, badge: BADGE[p.kind], far: far(p.x, p.y) }));
}

function tabSpots(all) {
  const t = TABS.find(x => x.id === tab);
  return all.filter(p => t.kinds.includes(p.kind)).sort((a, b) => a.far - b.far);
}

function paint(panel) {
  const e = state.venue.meta, open = unlocked();
  const head = `<div class="show-head set-head"><p class="eyebrow">${icon('i-pin')}On the day</p><h2>Around the stadium</h2><button class="sq sq-sm set-x" type="button" data-day-close aria-label="Close the map" title="Close">${icon('i-x')}</button></div>`;
  if (!open) {
    panel.innerHTML = `${head}<p class="plus-lock">${icon('i-lock')}<span>The map of the area on the day, with the toilets, prayer rooms, gates and the fans’ booths, comes with a 3D pass.</span></p>
      <a class="btn btn-coral btn-sm" href="#unlock-${esc(state.venue.eventId)}">Get a 3D pass ${icon('i-arrow')}</a>`;
    return;
  }
  if (!ready) { panel.innerHTML = `${head}<p class="show-lede">Drawing the area round ${esc(e.place.name)}…</p>`; return; }
  const all = city.spotsAll, list = tabSpots(all), sel = all.find(p => p.id === on) || null;
  const example = list.some(p => p.sample);
  panel.innerHTML = `${head}
    <div class="show-seg day-tabs">${TABS.map(t => `<button type="button" data-day-tab="${t.id}" aria-pressed="${t.id === tab}">${esc(t.label)}</button>`).join('')}</div>
    ${example ? `<p class="day-note">${icon('i-clock')}<span>Examples for now: the organisers and fan bases post where the booths and freebies are in the days before the show, and they show here.</span></p>` : ''}
    <ul class="day-list">${list.map(p => `<li class="day-it${p.id === on ? ' is-on' : ''}${p.sample ? ' is-sample' : ''}">
      <button type="button" data-day-spot="${esc(p.id)}" aria-pressed="${p.id === on}"><span class="acc-badge day-badge" data-kind="${esc(p.kind)}">${esc(p.badge)}</span>
        <span class="day-tx"><b>${esc(p.name)}</b><small>${p.sample ? '<span>Example</span> · ' : ''}<span>${fmtM(p.far)} from the stadium</span>${p.note ? ` · <span>${esc(p.note)}</span>` : ''}</small></span></button>
      ${p.sample ? '' : `<a class="day-gm" href="${esc(gmaps(p.lat, p.lon))}" target="_blank" rel="noopener" aria-label="${esc(p.name)} in Google Maps" title="Open in Google Maps">Maps ${icon('i-out')}</a>`}
    </li>`).join('')}</ul>
    ${sel && !sel.sample ? `<a class="btn btn-coral btn-sm day-go" href="${esc(gmaps(sel.lat, sel.lon))}" target="_blank" rel="noopener">${icon('i-pin')}Directions to ${esc(sel.short || sel.name)} in Google Maps</a>` : ''}
    <p class="pack-src"><span>Places from OpenStreetMap, checked ${CHECKED}. Toilets inside the stadium and portable toilets set up on the day are not listed: follow the venue’s signs.</span></p>`;
}

function inset() {
  const box = $('#day-panel'), stage = $('#stage');
  if (!box || !stage) return {};
  placeDrops();
  const b = box.getBoundingClientRect(), st = stage.getBoundingClientRect();
  if (b.width > st.width * 0.7) return { bottom: Math.max(0, st.bottom - b.top) };
  const top = Math.max(0, ($('#stage .app-top')?.getBoundingClientRect().bottom ?? st.top) - st.top);
  return st.right - b.right >= b.left - st.left ? { top, left: Math.max(0, b.right - st.left) } : { top, right: Math.max(0, st.right - b.left) };
}

async function openMap(panel) {
  const key = areaKey();
  if (!key) return;
  city ||= new CityMap($('#stage'), { mode: 'spots', onSpot: id => pick(id, panel) });
  ready = false;
  $('#stage')?.classList.add('map-open', 'day-map');
  paint(panel);
  city.setInset(inset());
  try {
    await city.open(key, state.venue.meta.place.name);
    if (panel.hidden) { city.close(); return; }
    city.spotsAll = spotsOf(city.area);
    ready = true;
    paint(panel);
    city.setInset(inset());
    city.setSpots(tabSpots(city.spotsAll), on);
    setTimeout(() => city.focusSpots(), 1800);
  } catch {
    $('#stage')?.classList.remove('map-open', 'day-map');
    panel.innerHTML = '<p class="show-lede">The map did not load. Close this and try again.</p>';
  }
}

function pick(id, panel) {
  on = on === id ? null : id;
  const p = city?.spotsAll?.find(q => q.id === on);
  if (p && !tabSpots(city.spotsAll).includes(p)) tab = TABS.find(t => t.kinds.includes(p.kind))?.id || tab;
  paint(panel);
  city?.setSpots(tabSpots(city.spotsAll), on);
  if (on) city?.focusSpots(on);
  panel.querySelector('.day-it.is-on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

const OTHERS = ['#set-btn', '#show-btn', '#eye-btn', '#t-access', '#chat-btn', '#pack-btn'];

export function closeDay() {
  const btn = $('#day-btn'), panel = $('#day-panel');
  if (!panel || panel.hidden) return;
  panel.hidden = true;
  btn?.setAttribute('aria-expanded', 'false');
  btn?.classList.remove('is-on');
  $('#stage')?.classList.remove('day-open', 'map-open', 'day-map');
  city?.close();
  ready = false;
}

// Called on every change of the view's mode: the button shows where the area has its map.
export function syncDay() {
  const btn = $('#day-btn');
  if (!btn) return;
  btn.hidden = !state.venue || !areaKey() || !AREA[areaKey()];
  btn.classList.toggle('is-locked', !btn.hidden && !unlocked());
  if (btn.hidden) closeDay();
}

export function bindDay() {
  const btn = $('#day-btn'), panel = $('#day-panel');
  if (!btn || !panel) return;
  btn.addEventListener('click', () => {
    if (!panel.hidden) { closeDay(); return; }
    if (!state.venue || !areaKey()) return;
    OTHERS.forEach(sel => { const b = $(sel); if (b?.getAttribute('aria-expanded') === 'true' || (sel === '#t-access' && b?.classList.contains('is-on'))) b.click(); });
    on = null;
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('is-on');
    $('#stage')?.classList.add('day-open');
    paint(panel);
    if (unlocked()) openMap(panel);
  });
  panel.addEventListener('click', ev => {
    if (ev.target.closest('[data-day-close]')) { closeDay(); btn.focus(); return; }
    const t = ev.target.closest('[data-day-tab]');
    if (t && ready) { tab = t.dataset.dayTab; on = null; paint(panel); city.setSpots(tabSpots(city.spotsAll), null); city.focusSpots(); return; }
    const s = ev.target.closest('[data-day-spot]');
    if (s && ready) pick(s.dataset.daySpot, panel);
  });
  OTHERS.forEach(sel => $(sel)?.addEventListener('click', closeDay));
  addEventListener('resize', () => { if (!panel.hidden && city) city.setInset(inset()); });
}
