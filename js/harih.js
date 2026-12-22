// Directions, on the map: every place round the venue on the night of the show, in one list
// and on the satellite map of the area (js/citymap.js, 'spots' mode), opened from Directions
// in the 3D view (js/seatplus.js). In tabs: the way there (MRT, KRL, TransJakarta, buses,
// parking), the complex's gates, prayer rooms, toilets and ATMs, and the concert's own
// booths and freebies. A place picked opens its card, a photo of it from above with what
// is there, how far it is and its links to Google Maps and Street View; with 3D Pass Plus
// its walk lights up on the map. Any 3D pass opens the map, the places and their cards.
//
// The places come from OpenStreetMap (checked 22 Dec 2026), in the map's own metres (x east,
// y south of the area's centre, scripts/bake-maps.mjs), with their latitude and longitude for
// Google Maps. A concert's own places (booths, hand banners) are added per event once the
// organisers or fan bases post them; until then the tabs show where they will go, marked
// as examples.
import { kindIcon } from './kindicons.js';
import { esc, icon, state } from './ui.js';
import { KINDS, SAT_URL, tileXY, toLatLon } from './citymap.js';
import { walkFrom, doorsOf, fromDoors } from './walk.js';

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
  { id: 'move', label: 'Transport', kinds: ['mrt', 'krl', 'lrt', 'tj', 'bus', 'parking'] },
  { id: 'gate', label: 'Gates', kinds: ['gate'] },
  { id: 'care', label: 'Prayer & toilets', kinds: ['pray', 'wc', 'atm'] },
  { id: 'events', label: 'Booths & freebies', kinds: ['booth', 'freebie'] },
];
const STOP = Object.fromEntries(KINDS.map(([k, label, badge]) => [k, { label, badge }]));
const BADGE = { wc: 'WC', pray: 'PR', atm: 'ATM', gate: 'G', booth: '★', freebie: 'HB', ...Object.fromEntries(KINDS.map(([k, , b]) => [k, b])) };
const KIND_WORD = { wc: 'Toilets', pray: 'Prayer room', atm: 'ATM', gate: 'Gate', booth: 'Fan event', freebie: 'Freebies', ...Object.fromEntries(KINDS.map(([k, l]) => [k, l])) };
// How many of each kind of stop, nearest first.
const STOPS_OF = { mrt: 2, krl: 2, lrt: 1, tj: 3, bus: 3, parking: 2 };

const gmaps = (lat, lon) => `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(5)},${lon.toFixed(5)}`;
const gdir = (lat, lon) => `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(5)},${lon.toFixed(5)}&travelmode=walking`;
const gpano = (lat, lon) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(5)},${lon.toFixed(5)}`;
const fmtM = m => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`);

export const hasPlaces = key => !!AREA[key];

let tab = 'move', on = null, all = [];

// Every place of the area and of the concert, with how far it is and its walk: a stop's walk
// from it to the venue's door, any other place's from the door to it.
export function placesFor(city, key) {
  const A = city.area, place = state.venue.meta.place.name, v = A.venues[place];
  const c = v?.c || [0, 0], far = (x, y) => Math.hypot(x - c[0], y - c[1]);
  if (v && !A.fields.has(place)) A.fields.set(place, fromDoors(A.G, doorsOf(A.G, v.ring)));
  const field = A.fields.get(place);
  const out = (x, y) => {
    const w = field && walkFrom(A.G, field, [[x, y]]);
    return w ? { ...w, pts: [...w.pts].reverse() } : null;
  };
  const fixed = (AREA[key] || []).map(([id, kind, name, short, x, y, lat, lon, note]) => ({ id, kind, name, short, x, y, lat, lon, note, walk: out(x, y) }));
  const ev = (EVENT_SPOTS[key] || []).map(([id, kind, name, short, x, y, ex]) => { const [lat, lon] = toLatLon(A, x, y); return { id, kind, name, short, x, y, lat, lon, sample: ex === 'example', note: '', walk: out(x, y) }; });
  const stops = [];
  for (const [k] of KINDS) {
    city.walks.filter(s => s.kind === k).slice(0, STOPS_OF[k] || 2).forEach(s => {
      const [lat, lon] = toLatLon(A, s.x, s.y);
      stops.push({ id: `st-${s.id}`, kind: k, name: k === 'parking' ? s.name : `${STOP[k].label} ${s.name}`, short: s.name, x: s.x, y: s.y, lat, lon, note: '', walk: s.walk, stop: true });
    });
  }
  all = [...stops, ...fixed, ...ev].map(p => ({ ...p, badge: BADGE[p.kind], far: p.walk?.metres ?? far(p.x, p.y) }));
  if (on && !all.some(p => p.id === on)) on = null;
  return all;
}

// The tab's places by kind, in the tab's order (MRT, KRL, LRT, TransJakarta, bus, parking...),
// nearest first within each kind.
const groups = list => { const t = TABS.find(x => x.id === tab); return t.kinds.map(k => [k, list.filter(p => p.kind === k)]).filter(([, ps]) => ps.length); };
const GROUP_WORD = { mrt: 'MRT', krl: 'KRL', lrt: 'LRT', tj: 'TransJakarta', bus: 'Bus', parking: 'Parking', wc: 'Toilets', pray: 'Prayer rooms', atm: 'ATMs', gate: 'Gates', booth: 'Fan events', freebie: 'Freebies' };
const tabList = () => { const t = TABS.find(x => x.id === tab); return all.filter(p => t.kinds.includes(p.kind)).sort((a, b) => a.far - b.far); };

// The map in step with the list: the tab's places as pins, the one picked, its walk with Plus.
export function placesShow(city, route, focus = true) {
  if (!city?.area) return;
  city.setSpots(tabList(), on, { route });
  if (focus) city.focusSpots(on);
}

export function placesReset() { on = null; }

// A tap in the panel: a tab or a place. True when it was one.
export function placesClick(target, city, route) {
  const t = target.closest('[data-day-tab]');
  if (t) { tab = t.dataset.dayTab; on = null; placesShow(city, route); return true; }
  const s = target.closest('[data-day-spot]');
  if (s) { placesPick(s.dataset.daySpot, city, route); return true; }
  return false;
}
// A place picked, from the list or its pin on the map; picked again, let go.
export function placesPick(id, city, route) {
  on = on === id ? null : id;
  const p = all.find(q => q.id === on);
  if (p && !tabList().includes(p)) tab = TABS.find(t => t.kinds.includes(p.kind))?.id || tab;
  placesShow(city, route);
}

// The place from above: the satellite tiles round it, the place in the middle.
function shot(p) {
  const z = 18, [fx, fy] = tileXY(p.lat, p.lon, z), ix = Math.floor(fx), iy = Math.floor(fy);
  const imgs = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) imgs.push(`<img src="${SAT_URL(z, ix + i, iy + j)}" alt="" style="left:${(i + 1) * 256}px;top:${(j + 1) * 256}px" decoding="async">`);
  const dx = ((fx - ix + 1) * 256).toFixed(1), dy = ((fy - iy + 1) * 256).toFixed(1);
  return `<div class="day-shot"><div class="day-shot-tiles" style="transform:translate(-${dx}px,-${dy}px)">${imgs.join('')}</div><i class="day-shot-pin" aria-hidden="true"></i>
    <span class="day-shot-tag">From above</span></div>`;
}

function card(p, route, lock) {
  const w = p.walk;
  const walk = !w ? '' : route
    ? `<p class="acc-walk day-walk"><b>${w.minutes}</b><span>min on foot<br><span>${fmtM(w.metres)} ${p.stop ? 'to the venue' : 'from the venue'}</span></span></p>`
    : `<div class="cmp-lock">${lock}</div>`;
  return `<div class="day-card">
    ${shot(p)}
    <div class="day-card-tx">
      <p class="day-kind"><span class="acc-badge day-badge" data-kind="${esc(p.kind)}" aria-label="${esc(KIND_WORD[p.kind] || p.badge)}">${kindIcon(p.kind) || esc(p.badge)}</span><span>${esc(KIND_WORD[p.kind] || '')}</span>${p.sample ? '<span>Example</span>' : ''}</p>
      <h3>${esc(p.name)}</h3>
      ${p.note ? `<p class="day-card-note">${esc(p.note)}</p>` : ''}
      ${walk}
      ${p.sample ? '<p class="day-card-note">Where it is goes up once the organisers or fan bases post it.</p>' : `<div class="day-acts">
        <a class="btn btn-coral btn-sm" href="${esc(gdir(p.lat, p.lon))}" target="_blank" rel="noopener">${icon('i-pin')}Directions</a>
        <a class="btn btn-line btn-sm" href="${esc(gpano(p.lat, p.lon))}" target="_blank" rel="noopener">${icon('i-eye')}Street View</a>
        <a class="btn btn-line btn-sm" href="${esc(gmaps(p.lat, p.lon))}" target="_blank" rel="noopener">Google Maps ${icon('i-out')}</a>
      </div>`}
    </div>
  </div>`;
}

// The list and the card for the Directions panel. `route`: Plus, the walks light up; `lock`:
// what Plus adds, shown in place of the walk without it.
export function placesHtml(route, lock) {
  const list = tabList(), sel = all.find(p => p.id === on) || null;
  const example = list.some(p => p.sample);
  return `<div class="acc-map day-map-list">
    <div class="show-seg day-tabs">${TABS.filter(t => all.some(p => t.kinds.includes(p.kind))).map(t => `<button type="button" data-day-tab="${t.id}" aria-pressed="${t.id === tab}">${esc(t.label)}</button>`).join('')}</div>
    ${sel ? card(sel, route, lock) : `<p class="acc-lede">${route ? 'Pick a place: its photo from above, how far it is, and the walk there lit up on the map.' : 'Pick a place: its photo from above and how far it is.'}</p>`}
    ${example ? `<p class="day-note">${icon('i-clock')}<span>Examples for now: the organisers and fan bases post where the booths and freebies are in the days before the show, and they show here.</span></p>` : ''}
    ${groups(list).map(([k, ps]) => `<p class="day-grp">${esc(GROUP_WORD[k] || KIND_WORD[k] || k)}</p>
    <ul class="day-list">${ps.map(p => `<li class="day-it${p.id === on ? ' is-on' : ''}${p.sample ? ' is-sample' : ''}">
      <button type="button" data-day-spot="${esc(p.id)}" aria-pressed="${p.id === on}"><span class="acc-badge day-badge" data-kind="${esc(p.kind)}" aria-label="${esc(KIND_WORD[p.kind] || p.badge)}">${kindIcon(p.kind) || esc(p.badge)}</span>
        <span class="day-tx"><b>${esc(p.name)}</b><small>${p.sample ? '<span>Example</span> · ' : ''}<span>${fmtM(p.far)} ${p.walk ? 'on foot' : 'from the stadium'}</span>${p.walk ? ` · <span>${p.walk.minutes} min</span>` : ''}${p.note ? ` · <span>${esc(p.note)}</span>` : ''}</small></span></button>
    </li>`).join('')}</ul>`).join('')}
    <p class="pack-src"><span>Places from OpenStreetMap, checked ${CHECKED}. Toilets inside the stadium and portable toilets set up on the day are not listed: follow the venue’s signs.</span></p>
  </div>`;
}
