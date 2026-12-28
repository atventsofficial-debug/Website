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
// organisers or fan bases post them (SHOWS); until then the tabs show where they will go,
// marked as examples. Where one kind has places inside the stadium and outside it (toilets,
// prayer rooms), or for ticket holders and for everyone (merch), the list splits it in two.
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

// A concert's own places, posted by its promoter: they take the place of the examples above.
// [id, kind, name, short name on the map, x, y, note, { at, brief }], where `at` is 'in' (inside
// the stadium, no walk), 'out' (outside it), 'tix' (for ticket holders) or 'all' (for everyone)
// and `brief` is the line under the name in the list, when the note is too long for it.
//
// BTS WORLD TOUR ARIRANG at GBK: iMe's venue map, posted 23 Dec 2026 (seven pages: the
// complex, the holding area, Lapangan Madya, the ring road and the 2nd and 4th floors). Its
// drawings are not to scale, so each spot is put on the map from them: round the stadium by
// its angle and distance from the middle against the stadium's own outline, and on Lapangan
// Madya against its pitch (105 by 68 m). Close, not exact; the footer says so.
const Z_BRIEF = 'Ground, 2nd and 4th floor';
const BTS_IME = [
  ['ime-ticket', 'ticket', 'Wristband exchange, Basket Hall GBK', 'Wristbands', -498, -283, 'Swap the e-voucher for your wristband here, not at the main stadium: 10:00 to 21:00 on the swap days, 09:00 to 19:00 on the show day. Bring an original ID in the same name.', { brief: 'Swap the e-voucher for your wristband' }],
  ['ime-plaza-b', 'plaza', 'Plaza Barat holding area', 'Plaza Barat', -150, 15, 'Wait here before you go in: VIP Package B and C, Platinum Floor B and C, and Platinum Tribune and Cat 1 to 3 in zona 11, 11B/12A, 12, 12B/1A, 1/12, 1, 1B/2A and 2.', { brief: 'VIP B and C, Platinum Floor B and C, zona 11 to 2' }],
  ['ime-plaza-u', 'plaza', 'Plaza Utara holding area', 'Plaza Utara', 35, -255, 'Wait here before you go in: Platinum Floor B and C, and Platinum Tribune and Cat 1 to 3 in zona 8, 8B/9A, 9, 9B/10A, 10, 10B/11A and 11.', { brief: 'Platinum Floor B and C, zona 8 to 11' }],
  ['ime-plaza-t', 'plaza', 'Plaza Timur holding area', 'Plaza Timur', 300, 8, 'Wait here before you go in: Platinum Floor A and D, and Platinum Tribune and Cat 1 to 3 in zona 5, 5B/6A, 6, 6B/7A, 7, 7B/8A and 8.', { brief: 'Platinum Floor A and D, zona 5 to 8' }],
  ['ime-plaza-tg', 'plaza', 'Plaza Tenggara holding area', 'Plaza Tenggara', 225, 255, 'Wait here before you go in: VIP Package A and D, and Platinum Tribune and Cat 1 to 3 in zona 2, 2B/3A, 3, 3B/4A, 4, 4B/5A and 5.', { brief: 'VIP A and D, zona 2 to 5' }],
  ['ime-door-red', 'door', 'Red door (Pintu Merah)', 'Pintu Merah', 67, 170, 'Into the stadium for floor sections A and D.', {}],
  ['ime-door-blue', 'door', 'Blue door (Pintu Biru)', 'Pintu Biru', 146, -125, 'Into the stadium for floor sections B and C.', {}],
  ['ime-door-yellow', 'door', 'Yellow door (Pintu Kuning)', 'Pintu Kuning', 11, -143, 'On iMe’s map with no sections given: ask the staff on the day.', {}],
  ['ime-door-sn', 'door', 'Special needs entrance, Lobby Timur', 'Special needs', 200, 9, 'For fans with special needs, at the stadium’s east lobby.', {}],
  ['ime-wc-z1', 'wc', 'Toilets at Zona 1', 'Zona 1', -62, 47, 'Ground floor: women’s at 1A and 1B, accessible at 1B, nursery room at 1A. 2nd floor: men’s by door 2, women’s by door 3. 4th floor: men’s and a nursery room by door 48, women’s by door 49.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-z2', 'wc', 'Toilets at Zona 2', 'Zona 2', -31, 118, 'Ground floor: women’s at 2A and 2B, men’s and accessible at 2B, nursery room at 2A. 2nd floor: women’s by doors 6 and 7.', { at: 'in', brief: 'Ground and 2nd floor' }],
  ['ime-wc-z3', 'wc', 'Toilets at Zona 3', 'Zona 3', 30, 162, 'Ground floor: women’s at 3A and 3B, accessible at 3B, nursery room at 3A. 2nd floor: women’s by doors 10 and 11, nursery room by door 11. 4th floor: men’s by door 56, women’s by door 57.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-z4', 'wc', 'Toilets at Zona 4', 'Zona 4', 103, 164, 'Ground floor: women’s at 4A and 4B, accessible at 4B, nursery room at 4A. 2nd floor: women’s by doors 12 and 13. 4th floor: women’s by doors 60 and 61. No men’s here: the nearest are at zona 3 and 5.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-z5', 'wc', 'Toilets at Zona 5', 'Zona 5', 164, 118, 'Ground floor: women’s at 5A and 5B, accessible at 5B, nursery room at 5A. 2nd floor: women’s by door 16, men’s by door 17. 4th floor: women’s by door 64.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-z6', 'wc', 'Toilets at Zona 6', 'Zona 6', 196, 47, 'Ground floor: women’s at 6A and 6B, men’s and accessible at 6B, nursery room at 6A. 2nd floor: women’s by doors 20 to 23. 4th floor: men’s by door 68, women’s by door 69.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-z7', 'wc', 'Toilets at Zona 7', 'Zona 7', 197, -32, 'Ground floor: women’s at 7A and 7B, men’s and accessible at 7B, nursery room at 7A. 2nd floor: women’s by doors 24 to 27, nursery room by door 24. 4th floor: women’s by doors 72 and 73, nursery room by door 72.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-z8', 'wc', 'Toilets at Zona 8', 'Zona 8', 166, -105, 'Ground floor: women’s at 8A and 8B, accessible at 8B, nursery room at 8A. 2nd floor: men’s by door 30, women’s by door 31. 4th floor: women’s by doors 76 and 77.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-z9', 'wc', 'Toilets at Zona 9', 'Zona 9', 103, -148, 'Ground floor: women’s at 9A and 9B, accessible at 9B, nursery room at 9A. 2nd floor: women’s by doors 34 and 35, nursery room by door 35. 4th floor: women’s by doors 80 and 81. No men’s here: the nearest are at zona 8 and 10.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-z10', 'wc', 'Toilets at Zona 10', 'Zona 10', 28, -146, 'Ground floor: women’s at 10A and 10B, men’s and accessible at 10B, nursery room at 10A. 2nd floor: women’s by doors 36 and 37, by the prayer room. 4th floor: men’s by door 84, women’s by door 85.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-z11', 'wc', 'Toilets at Zona 11', 'Zona 11', -33, -105, 'Ground floor: women’s at 11A and 11B, accessible at 11B, nursery room at 11A. 2nd floor: men’s by door 40, women’s by door 41. 4th floor: women’s by doors 88 and 89.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-z12', 'wc', 'Toilets at Zona 12', 'Zona 12', -63, -32, 'Ground floor: women’s at 12A and 12B, accessible at 12B, nursery room at 12A. 2nd floor: women’s by doors 44 and 45. 4th floor: women’s by doors 92 and 93, nursery room by door 92. No men’s here: the nearest are at zona 11 and 1.', { at: 'in', brief: Z_BRIEF }],
  ['ime-wc-madya-s', 'wc', 'Portable toilets, Lapangan Madya', 'Portable toilets', -305, -27, 'A row of portable toilets at the south end of Lapangan Madya, by the food and drinks.', { at: 'out' }],
  ['ime-wc-madya-w', 'wc', 'Toilets, west side of Lapangan Madya', 'Toilets', -334, -74, 'Men’s and women’s, on Lapangan Madya.', { at: 'out' }],
  ['ime-pray-2f', 'pray', 'Prayer room and wudhu, 2nd floor', 'Prayer room', 44, -121, 'Inside the stadium on the 2nd floor, by doors 36 and 37 (zona 10), with a place for wudhu.', { at: 'in', brief: '2nd floor, by doors 36 and 37' }],
  ['ime-pray-madya', 'pray', 'Prayer room, Lapangan Madya', 'Prayer room', -226, -39, 'On Lapangan Madya, the concert area with ARMY ZONE and the merch. Reached by the footbridge from the ring road, on the stadium’s north-west side.', { at: 'out', brief: 'On Lapangan Madya' }],
  ['ime-medic-w', 'medic', 'Medic booth, west of the stadium', 'Medic', -100, 42, 'First aid on the ring road round the stadium.', {}],
  ['ime-medic-ne', 'medic', 'Medic booth, north-east of the stadium', 'Medic', 175, -159, 'First aid on the ring road round the stadium.', {}],
  ['ime-medic-se', 'medic', 'Medic booth, south-east of the stadium', 'Medic', 146, 194, 'First aid on the ring road round the stadium.', {}],
  ['ime-medic-madya', 'medic', 'Medic booth, Lapangan Madya', 'Medic', -322, -89, 'First aid on Lapangan Madya, by the merch booths.', {}],
  ['ime-water-w', 'water', 'Drink corner, west of the stadium', 'Drinks', -94, 67, 'On the ring road round the stadium.', {}],
  ['ime-water-n', 'water', 'Drink corner, north of the stadium', 'Drinks', 7, -186, 'On the ring road round the stadium.', {}],
  ['ime-water-ne', 'water', 'Drink corner, north-east of the stadium', 'Drinks', 149, -173, 'On the ring road round the stadium.', {}],
  ['ime-water-se', 'water', 'Drink corner, south-east of the stadium', 'Drinks', 188, 154, 'On the ring road round the stadium.', {}],
  ['ime-info-w', 'info', 'Information and giant map, Lobby Barat', 'Info', -77, 7, 'The information desk at the stadium’s west lobby, with the giant map of the venue.', {}],
  ['ime-info-e', 'info', 'Information and giant map, Lobby Timur', 'Info', 209, 50, 'The information desk at the stadium’s east lobby, with the giant map of the venue.', {}],
  ['ime-locker', 'locker', 'Deposit box and lost and found, Lobby Timur', 'Deposit box', 207, 74, 'At the stadium’s east lobby, next to the information desk.', {}],
  ['ime-army', 'booth', 'ARMY ZONE, Lapangan Madya', 'ARMY ZONE', -275, -195, '11:00 to 17:00 on each show day. Bring that day’s wristband and your Weverse ARMY Membership QR (no screenshots); one visit per ticket per day.', { brief: '11:00 to 17:00, with wristband and membership QR' }],
  ['ime-merch-main', 'merch', 'Main merch booth, Lapangan Madya', 'Merch', -320, -148, 'For ticket holders, from 11:00 until the concert ends on each show day. Cashless only: QRIS, debit or credit card; all sales are final.', { at: 'tix', brief: 'From 11:00 until the concert ends' }],
  ['ime-merch-vip', 'merch', 'VIP merch booth, Lapangan Madya', 'VIP merch', -320, -110, 'For VIP Package holders, from 11:00 until the concert ends on each show day. Cashless only.', { at: 'tix', brief: 'For VIP Package holders' }],
  ['ime-merch-sw', 'merch', 'Merch booth, south-west of the stadium', 'Merch', -66, 137, 'A satellite merch booth on the ring road, for ticket holders, from 11:00 until the concert ends. Cashless only.', { at: 'tix', brief: 'On the ring road' }],
  ['ime-merch-s', 'merch', 'Merch booth, south of the stadium', 'Merch', 94, 210, 'A satellite merch booth on the ring road, for ticket holders, from 11:00 until the concert ends. Cashless only.', { at: 'tix', brief: 'On the ring road' }],
  ['ime-merch-se', 'merch', 'Merch booth, south-east of the stadium', 'Merch', 214, 111, 'A satellite merch booth on the ring road, for ticket holders, from 11:00 until the concert ends. Cashless only.', { at: 'tix', brief: 'On the ring road' }],
  ['ime-merch-e', 'merch', 'Merch booth, east of the stadium', 'Merch', 224, -74, 'A satellite merch booth on the ring road, for ticket holders, from 11:00 until the concert ends. Cashless only.', { at: 'tix', brief: 'On the ring road' }],
  ['ime-merch-public', 'merch', 'Public merch booth, Basket Hall GBK', 'Public merch', -498, -283, 'Open to everyone: 25 December 11:00 to 20:00, and on show days from 11:00 until the concert ends. Cashless only. Weverse Shop orders are picked up at Senayan Park mall, LG floor, 25 to 29 December, 11:00 to 18:00.', { at: 'all', brief: 'From 25 December, open to everyone' }],
  ['ime-food', 'food', 'Food and drinks, Lapangan Madya', 'F&B', -275, -62, 'The concert’s food and drinks area, at the south end of Lapangan Madya.', {}],
  ['ime-photo-sw', 'photo', 'Photo wall, south-west of the stadium', 'Photo wall', -85, 102, 'On the ring road round the stadium.', {}],
  ['ime-photo-n', 'photo', 'Photo wall, north of the stadium', 'Photo wall', 125, -187, 'On the ring road round the stadium.', {}],
  ['ime-visa', 'sponsor', 'VISA booth', 'VISA', 121, 203, 'Sponsor booth on the ring road, south of the stadium.', {}],
  ['ime-samsung', 'sponsor', 'Samsung Galaxy booth', 'Samsung', 231, 67, 'Sponsor booth on the ring road, east of the stadium.', {}],
  ['ime-arih', 'sponsor', 'ARIH booth', 'ARIH', 236, -35, 'Sponsor booth on the ring road, east of the stadium.', {}],
  ['ime-indosat', 'sponsor', 'Indosat booth', 'Indosat', 95, -195, 'Sponsor booth on the ring road, north of the stadium.', {}],
];
// Per show: which events (by id), on which area, and from whom.
const SHOWS = [
  {
    test: /^evt-bts-arirang-/, area: 'gbk', src: 'iMe', spots: BTS_IME,
    note: 'New from iMe: the promoter’s venue map, posted 23 Dec 2026, is on this map, with the holding areas, the stadium doors, the toilets of every zona, the medic booths, the merch and ARMY ZONE.',
    credit: `Places from OpenStreetMap, checked ${CHECKED}, and from iMe’s venue map, posted 23 Dec 2026. iMe’s drawings are not to scale, so the spots inside the stadium and on Lapangan Madya are close, not exact: follow the venue’s signs on the day.`,
  },
];
const showFor = (key, id = '') => SHOWS.find(s => s.area === key && s.test.test(id)) || null;

const TABS = [
  { id: 'move', label: 'Transport', kinds: ['mrt', 'krl', 'lrt', 'tj', 'bus', 'parking'] },
  { id: 'gate', label: 'Gates', kinds: ['ticket', 'plaza', 'door', 'gate'] },
  { id: 'care', label: 'Prayer & toilets', kinds: ['pray', 'wc', 'atm'] },
  { id: 'help', label: 'Medic & info', kinds: ['medic', 'water', 'info', 'locker'] },
  { id: 'events', label: 'Booths & freebies', kinds: ['booth', 'merch', 'sponsor', 'photo', 'food', 'freebie'] },
];
const STOP = Object.fromEntries(KINDS.map(([k, label, badge]) => [k, { label, badge }]));
const BADGE = { wc: 'WC', pray: 'PR', atm: 'ATM', gate: 'G', booth: '★', freebie: 'HB', ticket: 'WB', plaza: 'P', door: 'D', medic: '+', water: 'W', info: 'i', locker: 'L', merch: 'M', sponsor: 'S', photo: 'PH', food: 'F', ...Object.fromEntries(KINDS.map(([k, , b]) => [k, b])) };
const KIND_WORD = { wc: 'Toilets', pray: 'Prayer room', atm: 'ATM', gate: 'Gate', booth: 'Fan event', freebie: 'Freebies', ticket: 'Wristband exchange', plaza: 'Holding area', door: 'Stadium door', medic: 'Medic booth', water: 'Drink corner', info: 'Information', locker: 'Deposit box', merch: 'Merch', sponsor: 'Sponsor booth', photo: 'Photo wall', food: 'Food & drinks', ...Object.fromEntries(KINDS.map(([k, l]) => [k, l])) };
// Where in a kind's list a place is, when the kind is split in two.
const AT_WORD = { in: 'inside the stadium', out: 'outside the stadium', tix: 'for ticket holders', all: 'open to everyone' };
const AT_ORDER = ['in', 'out', 'tix', 'all'];
// How many of each kind of stop, nearest first.
const STOPS_OF = { mrt: 2, krl: 2, lrt: 1, tj: 3, bus: 3, parking: 2 };

const gmaps = (lat, lon) => `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(5)},${lon.toFixed(5)}`;
const gdir = (lat, lon) => `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(5)},${lon.toFixed(5)}&travelmode=walking`;
const gpano = (lat, lon) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(5)},${lon.toFixed(5)}`;
const fmtM = m => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`);

// Every venue with a map of its area opens Directions on that map, the way BTS at GBK does:
// where we have no list of places round it yet (JIS, ICE BSD, JIExpo, Graha UNESA), the map
// shows its transport stops and parking, and no way in drawn inside the venue.
export const hasPlaces = key => !!key;

let tab = 'move', on = null, all = [], show = null;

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
  show = showFor(key, state.venue.meta.id);
  // The show's own places when its promoter has posted them, else the examples. Inside the
  // stadium there is no walk to light: it is past the doors.
  const ev = show
    ? show.spots.map(([id, kind, name, short, x, y, note, { at, brief } = {}]) => { const [lat, lon] = toLatLon(A, x, y), inside = at === 'in'; return { id, kind, name, short, x, y, lat, lon, note, brief, at, inside, src: show.src, walk: inside ? null : out(x, y) }; })
    : (EVENT_SPOTS[key] || []).map(([id, kind, name, short, x, y, ex]) => { const [lat, lon] = toLatLon(A, x, y); return { id, kind, name, short, x, y, lat, lon, sample: ex === 'example', note: '', walk: out(x, y) }; });
  const stops = [];
  for (const [k] of KINDS) {
    city.walks.filter(s => s.kind === k).slice(0, STOPS_OF[k] || 2).forEach(s => {
      const [lat, lon] = toLatLon(A, s.x, s.y);
      stops.push({ id: `st-${s.id}`, kind: k, name: k === 'parking' ? s.name : `${STOP[k].label} ${s.name}`, short: s.name, x: s.x, y: s.y, lat, lon, note: '', walk: s.walk, stop: true });
    });
  }
  all = [...stops, ...fixed, ...ev].map(p => ({ ...p, badge: BADGE[p.kind], far: p.inside ? 0 : p.walk?.metres ?? far(p.x, p.y) }));
  if (on && !all.some(p => p.id === on)) on = null;
  return all;
}

// The tab's places by kind, in the tab's order (MRT, KRL, LRT, TransJakarta, bus, parking...),
// nearest first within each kind (inside the stadium: in zona order). A kind with places on
// both sides of the stadium's doors (or of the ticket check) comes as two lists, one a side.
const groups = list => {
  const t = TABS.find(x => x.id === tab), out = [];
  for (const k of t.kinds) {
    const ps = list.filter(p => p.kind === k);
    if (!ps.length) continue;
    const sides = AT_ORDER.filter(a => ps.some(p => (p.at || 'out') === a));
    if (sides.length < 2) { out.push([k, ps, null]); continue; }
    for (const a of sides) out.push([k, ps.filter(p => (p.at || 'out') === a), a]);
  }
  return out;
};
const GROUP_WORD = { mrt: 'MRT', krl: 'KRL', lrt: 'LRT', tj: 'TransJakarta', bus: 'Bus', parking: 'Parking', wc: 'Toilets', pray: 'Prayer rooms', atm: 'ATMs', gate: 'Gates', booth: 'Fan events', freebie: 'Freebies', ticket: 'Wristband exchange', plaza: 'Holding areas', door: 'Stadium doors', medic: 'Medic booths', water: 'Drink corners', info: 'Information', locker: 'Deposit box and lost and found', merch: 'Merch', sponsor: 'Sponsor booths', photo: 'Photo walls', food: 'Food & drinks' };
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
      <p class="day-kind"><span class="acc-badge day-badge" data-kind="${esc(p.kind)}" aria-label="${esc(KIND_WORD[p.kind] || p.badge)}">${kindIcon(p.kind) || esc(p.badge)}</span><span>${esc(KIND_WORD[p.kind] || '')}</span>${p.sample ? '<span>Example</span>' : ''}${p.at && AT_WORD[p.at] ? `<span>${esc(AT_WORD[p.at])}</span>` : ''}${p.src ? `<span class="day-src">From ${esc(p.src)}</span>` : ''}</p>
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
  // The tabs and places the promoter's map brought, marked new.
  const fresh = t => !!show && all.some(p => p.src && t.kinds.includes(p.kind));
  // Under the name: how far (inside the stadium, where on its floors), then the note.
  const line = p => p.brief || p.note;
  const where = p => (p.inside ? (line(p) ? '' : '<span>In the stadium</span>') : `<span>${fmtM(p.far)} ${p.walk ? 'on foot' : 'from the stadium'}</span>${p.walk ? ` · <span>${p.walk.minutes} min</span>` : ''}`);
  return `<div class="acc-map day-map-list">
    <div class="show-seg day-tabs">${TABS.filter(t => all.some(p => t.kinds.includes(p.kind))).map(t => `<button type="button" data-day-tab="${t.id}" aria-pressed="${t.id === tab}"><span class="day-tab-l">${esc(t.label)}${fresh(t) ? `<i class="day-new">New · ${esc(show.src)}</i>` : ''}</span></button>`).join('')}</div>
    ${sel ? card(sel, route, lock) : `<p class="acc-lede">${route ? 'Pick a place: its photo from above, how far it is, and the walk there lit up on the map.' : 'Pick a place: its photo from above and how far it is.'}</p>`}
    ${show && !sel ? `<p class="day-note is-new">${icon('i-pin')}<span>${esc(show.note)}</span></p>` : ''}
    ${example ? `<p class="day-note">${icon('i-clock')}<span>Examples for now: the organisers and fan bases post where the booths and freebies are in the days before the show, and they show here.</span></p>` : ''}
    ${groups(list).map(([k, ps, at]) => `<p class="day-grp"><span>${esc(GROUP_WORD[k] || KIND_WORD[k] || k)}</span>${at ? ` · <span>${esc(AT_WORD[at])}</span>` : ''}</p>
    <ul class="day-list">${ps.map(p => `<li class="day-it${p.id === on ? ' is-on' : ''}${p.sample ? ' is-sample' : ''}">
      <button type="button" data-day-spot="${esc(p.id)}" aria-pressed="${p.id === on}"><span class="acc-badge day-badge" data-kind="${esc(p.kind)}" aria-label="${esc(KIND_WORD[p.kind] || p.badge)}">${kindIcon(p.kind) || esc(p.badge)}</span>
        <span class="day-tx"><b>${esc(p.name)}</b><small>${p.sample ? '<span>Example</span> · ' : ''}${p.src ? `<i class="day-src">${esc(p.src)}</i>` : ''}${where(p)}${line(p) ? `${where(p) ? ' · ' : ''}<span>${esc(line(p))}</span>` : ''}</small></span></button>
    </li>`).join('')}</ul>`).join('')}
    <p class="pack-src"><span>${show ? esc(show.credit) : `Places from OpenStreetMap, checked ${CHECKED}. Toilets inside the stadium and portable toilets set up on the day are not listed: follow the venue’s signs.`}</span></p>
  </div>`;
}
