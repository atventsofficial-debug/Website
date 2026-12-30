// Venue templates as pure data: seat positions, categories and prices.
// No browser or three.js dependency, so the Node server imports the same file
// to check event ids and categories.

import { superPoint, gridRows, bowl, evenCuts, deg, norm, dryRun, pushSeat } from './seatgeo.js';
import { btsLegacy } from './btslegacy.js';
import { SEAT_COUNTS } from './seatcounts.js';
import { REAL_BUILDERS } from './realvenues.js';
import { CINEMA_BUILDERS } from './cinemas.js';

export { superPoint };

function concert() {
  const seats = [];
  // A standing floor wall to wall but for an aisle down the middle and one along each side:
  // VIP at the front, Floor A from behind it to the back, the sound desk behind that.
  const vip = { cat: 'vip', standing: true, rows: 9, cols: 17, sx: 0.75, sz: 0.75 };
  gridRows(seats, { ...vip, sec: 'VIP-L', secName: 'VIP Left', x0: -7.1, z0: -29 });
  gridRows(seats, { ...vip, sec: 'VIP-R', secName: 'VIP Right', x0: 7.1, z0: -29 });
  const fl = { cat: 'floor', standing: true, rows: 44, cols: 17, sx: 0.75, sz: 0.75 };
  gridRows(seats, { ...fl, sec: 'FA-L', secName: 'Floor A Left', x0: -7.1, z0: -20.5 });
  gridRows(seats, { ...fl, sec: 'FA-R', secName: 'Floor A Right', x0: 7.1, z0: -20.5 });
  const common = { cx: 0, cz: -10, p: 0.62, from: deg(-38), to: deg(218), sections: 10, spacing: 0.56 };
  bowl(seats, { ...common, rx0: 24, rz0: 30, rows: 12, gap: 0.9, rise: 0.42, baseY: 1.6, cat: 'lower', tier: 1,
    name: s => ({ code: `T1${String(s + 1).padStart(2, '0')}`, label: `Section ${101 + s}` }) });
  bowl(seats, { ...common, rx0: 37.4, rz0: 43.4, rows: 10, gap: 0.92, rise: 0.56, baseY: 9.9, cat: 'upper', tier: 2,
    name: s => ({ code: `T2${String(s + 1).padStart(2, '0')}`, label: `Section ${201 + s}` }) });
  return {
    key: 'concert',
    kind: 'concert',
    label: 'Concert',
    event: { title: 'Nada Senja Live: Arena Tour 2026', venue: 'Nusantara Arena, Jakarta' },
    focus: [0, 5, -40],
    overview: { pos: [0, 40, 52], target: [0, 0, -12], min: 25, max: 110 },
    // The home page hero: its seat is on the centre line, `along` metres from the stage
    // (heroSeat); the camera looks at `look` (default: the focus) with at least `fov`
    // degrees top to bottom, enough for the stage and the top of the screens.
    hero: { along: 29, look: [0, 6, -40], fov: 56 },
    seatStyle: 'theater',
    seatColor: '#8e1626',
    occupancy: { vip: 0.92, floor: 0.88, lower: 0.45, upper: 0.35 },
    categories: [
      { id: 'vip', name: 'VIP Floor', price: 3500000, color: '#f5c451' },
      { id: 'floor', name: 'Floor A', price: 1750000, color: '#ff7a6b' },
      { id: 'lower', name: 'Lower Tier', price: 1100000, color: '#56b6ff' },
      { id: 'upper', name: 'Upper Tier', price: 650000, color: '#a993ff' },
    ],
    seats,
  };
}

function cinema() {
  const seats = [];
  const base = { sec: 'S3', secName: 'Studio 3', sx: 0.62, sz: 1.12, rise: 0.36, riseFrom: 2, curve: 0.012, focus: [0, -40] };
  const rowsSpec = [
    { from: 0, rows: 5, cat: 'reg' },
    { from: 5, rows: 8, cat: 'prem' },
  ];
  for (const r of rowsSpec) {
    const z0 = -7.2 + r.from * base.sz;
    const baseY = Math.max(0, r.from - base.riseFrom) * base.rise;
    const riseFrom = Math.max(0, base.riseFrom - r.from);
    const o = { ...base, cat: r.cat, rows: r.rows, rowStart: r.from, z0, baseY, riseFrom };
    gridRows(seats, { ...o, cols: 4, x0: -6.1, numStart: 1 });
    gridRows(seats, { ...o, cols: 12, x0: 0, numStart: 5 });
    gridRows(seats, { ...o, cols: 4, x0: 6.1, numStart: 17 });
  }
  const sweetZ = -7.2 + 13 * base.sz + 0.25;
  gridRows(seats, { ...base, cat: 'sweet', rows: 1, cols: 10, sx: 0.74, x0: 0, z0: sweetZ, rowStart: 13,
    baseY: (13 - base.riseFrom) * base.rise + 0.05, riseFrom: 0 });
  return {
    key: 'cinema',
    kind: 'cinema',
    label: 'Cinema',
    event: { title: 'Langit Jingga (2026)', venue: 'Cakrawala Cinema, Studio 3' },
    focus: [0, 5.2, -15.4],
    overview: { pos: [15, 19, 21], target: [0, 1.5, -2], min: 8, max: 45 },
    seatStyle: 'cinema',
    seatColor: '#9a1325',
    occupancy: { reg: 0.35, prem: 0.55, sweet: 0.4 },
    categories: [
      { id: 'reg', name: 'Regular', price: 50000, color: '#56b6ff' },
      { id: 'prem', name: 'Premium', price: 65000, color: '#f5c451' },
      { id: 'sweet', name: 'Sweetbox', price: 150000, color: '#ff86b4' },
    ],
    seats,
  };
}

// Four blocks of floor seats round the ring; a UFC studio calls them cageside.
function ringside(seats, rows, word = 'Ringside') {
  const ring = { cat: 'ring', rows, cols: 18, sx: 0.58, sz: 0.95 }, c = word[0];
  gridRows(seats, { ...ring, sec: `${c}S-N`, secName: `${word} North`, x0: 0, z0: -7.8, dir: [0, 1] });
  gridRows(seats, { ...ring, sec: `${c}S-S`, secName: `${word} South`, x0: 0, z0: 7.8, dir: [0, -1] });
  gridRows(seats, { ...ring, sec: `${c}S-E`, secName: `${word} East`, x0: 7.8, z0: 0, dir: [-1, 0] });
  gridRows(seats, { ...ring, sec: `${c}S-W`, secName: `${word} West`, x0: -7.8, z0: 0, dir: [1, 0] });
}
const combatBowl = { cx: 0, cz: 0, p: 0.55, from: deg(-22.5 + 90), to: deg(337.5 + 90), sections: 8 };

// A fight studio (as at Meta APEX, about 1,000 seats): cageside rows and one short
// riser all round, under a low roof. `compact` tells the 3D builder to shrink the hall.
function combatStudio() {
  const seats = [];
  ringside(seats, 3, 'Cageside');
  bowl(seats, { ...combatBowl, rx0: 15.5, rows: 4, gap: 0.9, rise: 0.45, baseY: 1.4, cat: 'lower', tier: 1,
    name: s => ({ code: `S${s + 1}`, label: `Stand ${s + 1}` }) });
  return {
    key: 'combat-studio',
    kind: 'combat',
    compact: true,
    label: 'Fight studio',
    event: { title: 'Fight night', venue: 'Studio' },
    focus: [0, 2.2, 0],
    overview: { pos: [0, 24, 27], target: [0, 0, 0], min: 12, max: 60 },
    seatStyle: 'shell',
    seatColor: '#2b2d33',
    occupancy: { ring: 0.7, lower: 0.6 },
    categories: [
      { id: 'ring', name: 'Cageside', price: 1500000, color: '#f5c451' },
      { id: 'lower', name: 'Stand', price: 600000, color: '#ff7a6b' },
    ],
    seats,
  };
}

// A tennis centre court indoors (as at Tennis Indoor Senayan): the court runs along x, with
// courtside rows on the floor along both sidelines and two tiers round a squared-off bowl.
// The court with its run-off is 36.6 x 18.3 m, so the lower tier starts 20 m out along the
// court and 12.6 m out to the sides. `court` tells the 3D builder to draw a court, not a cage.
const tennisBowl = { cx: 0, cz: 0, p: 0.6, from: deg(-22.5 + 90), to: deg(337.5 + 90), sections: 12, even: true, aisle: 1.1 };
export const TENNIS_WALLS = { lower: { rx: 19.5, rz: 12.1 }, upper: { rx: 32.4, rz: 24.4 } };
function tennis() {
  const seats = [];
  const side = { cat: 'court', rows: 3, cols: 36, sx: 0.58, sz: 0.95 };
  gridRows(seats, { ...side, sec: 'CS-N', secName: 'Courtside North', x0: 0, z0: -9.7, dir: [0, 1] });
  gridRows(seats, { ...side, sec: 'CS-S', secName: 'Courtside South', x0: 0, z0: 9.7, dir: [0, -1] });
  bowl(seats, { ...tennisBowl, rx0: 20, rz0: 12.6, rows: 12, gap: 0.9, rise: 0.45, baseY: 1.4, cat: 'lower', tier: 1,
    name: s => ({ code: `L${s + 1}`, label: `Lower ${s + 1}` }) });
  bowl(seats, { ...tennisBowl, rx0: 33, rz0: 25, rows: 9, gap: 0.92, rise: 0.56, baseY: 10.2, cat: 'upper', tier: 2,
    name: s => ({ code: `U${s + 1}`, label: `Upper ${s + 1}` }) });
  return {
    key: 'tennis',
    kind: 'combat',
    court: 'tennis',
    walls: TENNIS_WALLS,
    label: 'Tennis centre court',
    event: { title: 'Nusantara Open, Centre Court', venue: 'Satria Hall, Surabaya' },
    focus: [0, 1, 0],
    overview: { pos: [0, 40, 46], target: [0, 0, 0], min: 15, max: 100 },
    seatStyle: 'shell',
    seatColor: '#2b2d33',
    occupancy: { court: 0.75, lower: 0.6, upper: 0.45 },
    categories: [
      { id: 'court', name: 'Courtside', price: 2700000, color: '#f5c451' },
      { id: 'lower', name: 'Lower Tier', price: 830000, color: '#ff7a6b' },
      { id: 'upper', name: 'Upper Tier', price: 600000, color: '#56b6ff' },
    ],
    seats,
  };
}

function stadium() {
  const seats = [];
  // t = 90° is the main (west) stand nearest the default camera.
  const catOf = t => {
    const a = norm(t) * 180 / Math.PI;
    if (a > 72 && a < 108) return 'vip';
    if (a >= 40 && a <= 140) return 'west';
    if (a >= 220 && a <= 320) return 'east';
    return 'goal';
  };
  const sideName = t => {
    const a = norm(t) * 180 / Math.PI;
    if (a >= 40 && a <= 140) return 'West';
    if (a >= 220 && a <= 320) return 'East';
    return a < 40 || a > 320 ? 'North' : 'South';
  };
  lowerBowl(seats, { catOf, name: (s, mid) => ({ code: `${s + 1}`.padStart(2, '0'), label: `${sideName(mid)} Stand ${s + 1}` }) });
  const uppers = [[32, 148, 'West', 5], [212, 328, 'East', 5]];
  upperTiers(seats, uppers, () => 'upper');
  return {
    key: 'stadium',
    kind: 'stadium',
    uppers,
    label: 'Stadium',
    event: { title: 'Elang FC vs Banteng United', venue: 'Gelora Samudra Stadium' },
    focus: [0, 0.5, 0],
    // From high over the pitch, as a 'choose your stand' view looks down on the bowl.
    overview: { pos: [0, 150, 62], target: [0, 0, 4], min: 40, max: 230 },
    seatStyle: 'shell',
    // Green seats under the floodlights, the home side's colour (the Stadium 2034 look).
    seatColor: '#14613a',
    occupancy: { vip: 0.5, west: 0.55, east: 0.5, goal: 0.65, upper: 0.4 },
    categories: [
      { id: 'vip', name: 'VIP West', price: 750000, color: '#f5c451' },
      { id: 'west', name: 'West Stand', price: 300000, color: '#ff7a6b' },
      { id: 'east', name: 'East Stand', price: 250000, color: '#56b6ff' },
      { id: 'goal', name: 'Behind Goal', price: 120000, color: '#6ee39a' },
      { id: 'upper', name: 'Upper Tier', price: 150000, color: '#a993ff' },
    ],
    seats,
  };
}

// The stadium bowl shared by the football and concert layouts: 16 lower sections all
// round, and upper tiers over the angle ranges given in degrees.
function lowerBowl(seats, o) {
  bowl(seats, { cx: 0, cz: 0, p: 0.5, rx0: 61, rz0: 43, from: deg(-11.25), to: deg(348.75), sections: 16,
    aisle: 0.012, rows: 14, gap: 0.86, rise: 0.42, baseY: 1.1, spacing: 0.62, tier: 1, ...o });
}
function upperTiers(seats, uppers, catOf) {
  for (const [from, to, side, sections] of uppers) {
    bowl(seats, { cx: 0, cz: 0, p: 0.5, rx0: 76, rz0: 58, from: deg(from), to: deg(to), sections, aisle: 0.012, rows: 12, gap: 0.92,
      rise: 0.58, baseY: 9.6, spacing: 0.62, tier: 2, catOf: (mid, row) => catOf(mid, row),
      name: s => ({ code: `A${side[0]}${s + 1}`, label: `Upper ${side} ${s + 1}` }) });
  }
}

// The sound desk halfway down the field, 48 m from the stage front (x = -40).
const STADIUM_END_FOH = [8, 0];

// Stadium concert, end stage (as at Jakarta International Stadium): stage at the west
// goal end, a standing festival floor in front of it, seated stands split into Center
// (facing the stage) and Left/Right. The three sections behind the stage are closed.
function stadiumEnd() {
  const seats = [];
  const side = t => {
    const a = norm(t) * 180 / Math.PI;
    if (a < 42 || a > 318) return 'Center';
    return a < 180 ? 'Left' : 'Right';
  };
  const band = (t, n) => `cat${n}${side(t) === 'Center' ? 'c' : 's'}`;
  lowerBowl(seats, { skip: [7, 8, 9], catOf: (t, row) => band(t, row < 7 ? 1 : 2),
    name: (s, mid) => ({ code: `${s + 1}`.padStart(2, '0'), label: `${side(mid)} ${s + 1}` }) });
  const uppers = [[-30, 30, 'Center', 3], [36, 140, 'Left', 5], [220, 324, 'Right', 5]];
  upperTiers(seats, uppers, t => band(t, 3));
  // The festival floor fills the field from the stage to the far goal, round the sound desk.
  const fes = { cat: 'festival', standing: true, rows: 116, cols: 34, sx: 0.75, sz: 0.75, dir: [-1, 0] };
  const from = seats.length;
  gridRows(seats, { ...fes, sec: 'FES-L', secName: 'Festival Left', x0: -37, z0: 14.1 });
  gridRows(seats, { ...fes, sec: 'FES-R', secName: 'Festival Right', x0: -37, z0: -14.1 });
  const [fohX] = STADIUM_END_FOH;
  for (let i = seats.length - 1; i >= from; i--) if (Math.abs(seats[i].z) < 4.2 && Math.abs(seats[i].x - fohX) < 3.2) seats.splice(i, 1);
  return {
    key: 'stadium-end',
    kind: 'stadium',
    show: 'end',
    uppers,
    foh: STADIUM_END_FOH,
    label: 'Stadium concert',
    event: { title: 'Stadium concert', venue: 'Stadium' },
    focus: [-50, 6, 0],
    overview: { pos: [70, 95, 105], target: [-8, 0, 0], min: 40, max: 230 },
    hero: { along: 42, look: [-50, 9, 0], fov: 54 },
    seatStyle: 'shell',
    seatColor: '#b8162b',
    occupancy: { festival: 0.92, cat1c: 0.6, cat1s: 0.5, cat2c: 0.55, cat2s: 0.45, cat3c: 0.5, cat3s: 0.4 },
    categories: [
      { id: 'festival', name: 'Festival', price: 3099000, color: '#f5c451' },
      { id: 'cat1c', name: 'CAT 1 Center', code: 'CAT 1 C', price: 3299000, color: '#ff7a6b' },
      { id: 'cat1s', name: 'CAT 1 Left & Right', code: 'CAT 1 L/R', price: 3099000, color: '#ff86b4' },
      { id: 'cat2c', name: 'CAT 2 Center', code: 'CAT 2 C', price: 2399000, color: '#56b6ff' },
      { id: 'cat2s', name: 'CAT 2 Left & Right', code: 'CAT 2 L/R', price: 2099000, color: '#a993ff' },
      { id: 'cat3c', name: 'CAT 3 Center', code: 'CAT 3 C', price: 1299000, color: '#6ee39a' },
      { id: 'cat3s', name: 'CAT 3 Left & Right', code: 'CAT 3 L/R', price: 1059000, color: '#c9d36a' },
    ],
    seats,
  };
}

// Stadium concert, 360-degree centre stage (as at Gelora Bung Karno): seated floor blocks
// on four sides of the stage, the full bowl and upper tiers all round.
function stadiumRound() {
  const seats = [];
  const floor = { rows: 0, cols: 19, sx: 0.56, sz: 0.95, focus: [0, 0], catAt: row => (row < 6 ? 'vip' : 'plat') };
  for (const [sec, name, dir, rows, along] of [
    // Each block runs back from the stage to the edge of the field.
    ['FW', 'Floor West', [1, 0], 40, 'z'], ['FE', 'Floor East', [-1, 0], 40, 'z'],
    ['FN', 'Floor North', [0, 1], 22, 'x'], ['FS', 'Floor South', [0, -1], 22, 'x'],
  ]) {
    for (const [half, off] of [['A', -5.8], ['B', 5.8]]) {
      const x0 = along === 'z' ? -dir[0] * 12 : off, z0 = along === 'z' ? off : -dir[1] * 12;
      gridRows(seats, { ...floor, rows, dir, x0, z0, sec: `${sec}${half}`, secName: `${name} ${half}` });
    }
  }
  lowerBowl(seats, { catOf: (t, row) => (row < 4 ? 'plat' : 'cat1'), name: s => ({ code: `${s + 1}`.padStart(2, '0'), label: `Section ${s + 1}` }) });
  const uppers = [[-38, 38, 'East', 4], [52, 128, 'South', 4], [142, 218, 'West', 4], [232, 308, 'North', 4]];
  upperTiers(seats, uppers, (t, row) => (row < 6 ? 'cat2' : 'cat3'));
  return {
    key: 'stadium-round',
    kind: 'stadium',
    show: 'round',
    uppers,
    label: 'Stadium concert, 360 stage',
    event: { title: 'Stadium concert', venue: 'Stadium' },
    focus: [0, 5, 0],
    overview: { pos: [0, 100, 108], target: [0, 0, 4], min: 40, max: 230 },
    // Looks a little up and wider, so the screens hung over the stage are in the picture too.
    hero: { along: 49, look: [0, 13, 0], fov: 62 },
    seatStyle: 'shell',
    seatColor: '#b8162b',
    occupancy: { vip: 0.92, plat: 0.85, cat1: 0.55, cat2: 0.5, cat3: 0.45 },
    categories: [
      { id: 'vip', name: 'VIP Package', price: 4500000, color: '#f5c451' },
      { id: 'plat', name: 'Platinum', price: 3650000, color: '#ff7a6b' },
      { id: 'cat1', name: 'CAT 1', price: 2800000, color: '#56b6ff' },
      { id: 'cat2', name: 'CAT 2', price: 2300000, color: '#a993ff' },
      { id: 'cat3', name: 'CAT 3', price: 1800000, color: '#6ee39a' },
    ],
    seats,
  };
}

// Gelora Bung Karno Main Stadium as built, in metres from the middle of the field. x runs along
// the stadium's long axis, north to +x; z across it, west to -z. Measured off a satellite photo
// and OpenStreetMap: the field (the running track and its apron) reaches 91 m from the middle
// at the north and south ends and 60 m at the sides, and the stands rise from there in an
// ellipse. The lower tier has 46 rows and the upper tier 27, as fans' tickets number them; the
// upper tier hangs over the last nine rows of the lower. The ring roof is 66 m deep, from its
// inner edge (92.7 by 67.7 m, 35 m up) to its outer edge (160 by 134 m, 30 m up), carried by 96
// pairs of columns 18 m in from its outer edge. Row 30 of the lower tier sits 7.8 m over the
// field, as fans measure it. A real chair is 0.5 m wide; a model seat stands for three in the
// stands and for one on the floor, chairs side by side as they are set out on the day, so a
// ticket's seat number is placed by its distance along the row (js/ticket.js), every row is
// there, and the model stays light enough for a phone.
export const GBK = {
  p: 1,
  lower: { rx0: 91, rz0: 60, rows: 46, gap: 0.78, rise: 0.23, baseY: 1.13 },
  // Its front edge over row 38 of the lower tier. Along that edge, as fans' photos from CAT 3
  // show, a low wall with a mesh fence on it, and behind them a walkway `deep` metres wide before
  // row 1. The tier keeps its depth, so its rows are closer than before; each keeps the seats it
  // had at 0.82 m apart (`countGap`), so no seat is renumbered. Its rise is fitted to the photo
  // from CAT 3 row 13: the fence's top 23 degrees under the eye, the field just over it.
  upper: { rx0: 91 + 37 * 0.78, rz0: 60 + 37 * 0.78, rows: 27, gap: 0.745, rise: 0.36, baseY: 16,
    walk: { after: 0, deep: 2.0, up: 0 }, countGap: 0.82 },
  // The roof's sheeting, and (`frame`) how far in its space frame reaches past it, open to the
  // sky, as fans' photos from the lower and upper tiers show.
  roof: { inner: [92.7, 67.7], outer: [160, 134], innerY: 35, outerY: 30, ribs: 96, frame: [78, 52] },
  columns: [142, 116],
  track: { half: 42.2, r0: 36.5, r1: 46.26 },
  chair: 0.5, stand: 1.5, floor: 0.5,
  // The vehicle gates (GBK_GATES): each a cut through the front rows of the lower tier, `half`
  // metres either side of its middle and `depth` back to its beam, then a passage (`way` either
  // side, `clear` high) under the rest of the stand and out through the outer wall. Estimated
  // from public photos of the stadium, where people standing in the gates give the scale.
  gate: { half: 5.5, depth: 17.2, way: 4, clear: 4.8, dir: [41.6, 28.8] },
};

// The three gates, each with its colour: yellow in the north-west corner, blue in the north-east,
// red in the middle of the south end (the stadium's access plan in the 2024 papal mass guidebook,
// and the red gate's place in a photo of the bowl). The middle of each at the lower tier's front
// row, and the way out through the stand, square to the rows. The corner ones stand on the way the
// floor's lanes run out (GBK.gate.dir), nudged along the row so the way out passes between two
// pairs of the roof's columns; `rib` is the pair left out where the south one passes.
export const GBK_GATES = (() => {
  const { lower: { rx0, rz0 }, columns: [cx, cz], roof: { ribs }, gate: { dir: [dx, dz] } } = GBK;
  const at = t => {
    const x = rx0 * Math.cos(t), z = rz0 * Math.sin(t), l = Math.hypot(x / rx0 ** 2, z / rz0 ** 2);
    return { x, z, nx: x / rx0 ** 2 / l, nz: z / rz0 ** 2 / l };
  };
  // How far the way out is from the middle of the gap between two pairs of columns, 0 to 0.5.
  const off = t => {
    const g = at(t);
    let s = 0;
    while (Math.hypot((g.x + g.nx * s) / cx, (g.z + g.nz * s) / cz) < 1) s += 0.05;
    const k = Math.atan2((g.z + g.nz * s) / cz, (g.x + g.nx * s) / cx) / (2 * Math.PI) * ribs;
    return Math.abs(k - Math.floor(k) - 0.5);
  };
  const t0 = Math.atan2(dz / rz0, dx / rx0);
  let best = t0;
  for (let d = -0.05; d <= 0.05; d += 0.001) if (off(t0 + d) < off(best) - 1e-6) best = t0 + d;
  const g = at(best);
  return [
    { x: g.x, z: -g.z, nx: g.nx, nz: -g.nz, color: '#e0a800' },
    { x: g.x, z: g.z, nx: g.nx, nz: g.nz, color: '#1f5fb4' },
    { x: -rx0, z: 0, nx: -1, nz: 0, color: '#b3202c', rib: ribs / 2 },
  ];
})();
// Whether a place in the lower tier is in one of the gates' cuts.
const inGate = (x, z) => GBK_GATES.some(g => {
  const dx = x - g.x, dz = z - g.z, out = dx * g.nx + dz * g.nz;
  return out < GBK.gate.depth && out > -6 && Math.abs(dz * g.nx - dx * g.nz) < GBK.gate.half + GBK.stand / 2;
});
// Takes the lower tier's seats out of the gates, and any seat a builder marked `cut` (the BTS
// floor's aisles). The others keep their numbers and ids, so a ticket lands where it did.
// Returns where each seat taken out now goes, for passes that hold one: the nearest seat left
// in its row, or in its section if none is.
function cutGates(seats) {
  const gone = [], rows = new Map(), secs = new Map();
  const add = (m, k, s) => { if (!m.has(k)) m.set(k, []); m.get(k).push(s); };
  let n = 0;
  for (const s of seats) {
    if (s.cut || (s.tier === 1 && inGate(s.x, s.z))) { delete s.cut; gone.push(s); continue; }
    if (s.tier === 1 || !s.tier) { add(rows, `${s.sec}|${s.ri}`, s); add(secs, s.sec, s); }
    seats[n++] = s;
  }
  seats.length = n;
  const near = (s, q) => Math.hypot(s.x - q.x, s.z - q.z);
  return new Map(gone.map(s => [s.id, (rows.get(`${s.sec}|${s.ri}`) || secs.get(s.sec)).reduce((a, b) => (near(s, b) < near(s, a) ? b : a)).id]));
}

// BTS at Gelora Bung Karno, after iME Indonesia's seat map for the Jakarta shows and fans'
// ticket census: an X-shaped stage in the middle of the field, its square body with a round
// lift and four arms out towards the corners of the field. Between the arms, the four VIP
// Package blocks hug the stage, A on the west side (-z, in front of zones 12 and 1), B north
// (+x), C east, D south; Platinum Floor of the same letter runs behind each and beside its last
// rows (the "wings"). Floor rows are lettered out from the stage, 0.95 m apart: VIP A and C rows
// A to U, B and D rows A to AJ; Platinum Floor A and C rows P to AC (P to U in the wings), B and
// D rows AF to AZ (AF to AJ in the wings). The lower tier's rows 1 to 26 are Platinum Tribune and
// 27 to 46 CAT 1; the upper tier is CAT 2 in rows 1 to 12 and CAT 3 in rows 13 to 27. FOH stands
// on the track in front of the west and east stands, production at both ends. All seated.
// Stage numbers (metres, centre (0, 0)) are read by the 3D builder (venues3d.js roundStage).
export const BTS_STAGE = {
  half: 12, lift: 6,
  arm: { tip: [41.6, 28.8], w: 4.4 },
  // Towers holding the roof, clear of the arms: two on each side of the square body.
  posts: [[13.2, 3.6], [13.2, -3.6], [-13.2, 3.6], [-13.2, -3.6], [3.6, 13.2], [-3.6, 13.2], [3.6, -13.2], [-3.6, -13.2]],
  // The floor as fans' photos of Day 1 show it: a round grey floor filling the body, rings
  // round the lift and spokes out to the rim (`ring`), no flag painted on it. Its strips light
  // in Atvents' coral. The whole field is decked in light grey flooring (`cover`).
  ring: true, led: '#ff5a24', cover: '#b4b3ae',
  // The screens round the roof, after photos of the Goyang and London shows and fans' photos
  // from CAT 1 on Day 1: on each side a flat one `z` (long sides) or `x` (short) out from the
  // centre, `halfZ`/`halfX` to each side of it, and two that swing out to the corners, `out`
  // metres along the arms, where a truss tower stands over the arm with line arrays either side
  // of it. `h` high with their middle at `y`; the roof's grid of truss `roof` metres up, just
  // over their top edge, the corner towers rising past it. Corners and heights measured off the
  // photo from zone 2 row 39 (taken from about seat 11), a camera fitted to its corner towers
  // and the middle of the stage, the model drawn from there over it.
  screens: { out: 31.5, z: 14.2, x: 19, halfZ: 8, halfX: 6, h: 9.9, y: 16.35 },
  roof: 22.5,
  // Each arm as fans' photos show it: its deck ends in a platform set square across it, `at`
  // metres out from the middle, `across` wide and `deep` along the arm, with steps down to the
  // floor on its outer face either side of a ramp (`runW` wide) that slopes from it down to
  // the floor at `run` metres, near the floor's barrier, where the lane and its red carpet go
  // on. The arm's tip lift stands in the middle of the platform. The platform keeps clear of
  // the Platinum Floor wings' first rows (P in A and C), which the plan has.
  end: { at: 40, across: 12, deep: 6, runW: 4.4, run: 64 },
  foh: [[0, -51], [0, 51]],
  production: [[-73, 0], [73, 0]],
  // The rest of the field sells nothing: the lanes the floor walks in by, from a gate in each
  // corner out past the arm tips, and the barrier round the blocks (a rectangle with rounded
  // corners).
  // Each lane is the artists' way to the stage too: it runs in along the arm's line from the gate
  // all the way to the foot of the arm's steps, `laneFrom` metres out from the middle (the tip at
  // 50.6 m, its three steps 1.5 m), with no seat on it.
  // The blocks are split by aisles square to the stage, `aisle` metres apart along each row and
  // one down its middle, a metre wide, as photos of the floor from the upper tier show.
  field: { deck: [66, 44.5], barrier: [64.6, 43.2], corner: 10, lane: 3, laneFrom: 52.1, gates: 4, aisle: 8 },
};
// Clear of the stage: outside the square body, away from the arm in this quadrant and its
// steps, and out of the lane from the floor gate to the foot of those steps.
function btsClear(x, z, gap = 1.6) {
  const { half, arm, field } = BTS_STAGE;
  if (Math.abs(x) < half + gap && Math.abs(z) < half + gap) return false;
  const ax = Math.abs(x), az = Math.abs(z), [tx, tz] = arm.tip, L = Math.hypot(tx, tz);
  const along = (ax * tx + az * tz) / L, across = Math.abs(ax * tz - az * tx) / L;
  if (along < 0) return true;
  if (along <= field.laneFrom) return Math.hypot(Math.max(0, along - L), across) > arm.w / 2 + 1.25;
  return across > field.lane / 2 + 0.8;
}
// Inside the barrier round the floor.
function btsInside(x, z, margin = 0.5) {
  const [bx, bz] = BTS_STAGE.field.barrier, r = BTS_STAGE.field.corner;
  const ax = Math.abs(x), az = Math.abs(z);
  if (ax > bx - margin || az > bz - margin) return false;
  const cx = ax - (bx - r), cz = az - (bz - r);
  return cx <= 0 || cz <= 0 || Math.hypot(cx, cz) <= r - margin;
}
// On (or within `gap` of) the platform across an arm (BTS_STAGE.end), or the runway on from it
// and the steps at its end.
function btsOnEnd(x, z, gap) {
  const { arm: { tip: [tx, tz] }, end } = BTS_STAGE, L = Math.hypot(tx, tz), ax = Math.abs(x), az = Math.abs(z);
  const along = (ax * tx + az * tz) / L, across = Math.abs(ax * tz - az * tx) / L;
  if (Math.abs(along - end.at) < end.deep / 2 + gap && across < end.across / 2 + gap) return true;
  return along > end.at && along < end.run + 1.5 + gap && across < end.runW / 2 + gap;
}
// In one of the floor's aisles: `u` is the chair's place along its row, out from the middle.
const btsAisle = u => { const k = BTS_STAGE.field.aisle; return Math.abs(u - Math.round(u / k) * k) < 0.5; };
// The floor: rows out from the stage, a model seat for every chair, half a metre apart, with an
// aisle down the middle of each block. Seats number from the left of a fan facing the stage.
// The chairs go in pairs on a one-metre grid, each pair kept or left out as a whole by where
// its middle falls (clear of the stage and lanes, inside the barrier, VIP or Platinum Floor):
// the floor covers just the ground it did when a model seat stood for two chairs, so a typed
// ticket still lands where it did, the chairs are only set closer.
function btsFloor(seats) {
  const ROW = 0.95, FIRST = 15.35, SX = GBK.floor, PAIR = 2 * SX;
  // [block, the way its chairs face, VIP rows, first wing row, last row, VIP half width, PF half width]
  for (const [w, f, vipRows, wing, last, vipHalf, pfHalf] of [
    ['A', [0, 1], 21, 16, 29, 35.5, 42.6],
    ['B', [-1, 0], 36, 32, 52, 25.6, 33],
    ['C', [0, -1], 21, 16, 29, 35.5, 42.6],
    ['D', [1, 0], 36, 32, 52, 25.6, 33],
  ]) {
    const [fx, fz] = f, rx = -fz, rz = fx;
    const vip = { sec: `V${w}`, secName: `VIP Package ${w}`, cat: 'vip', sx: SX, sz: ROW };
    const pf = { sec: `P${w}`, secName: `Platinum Floor ${w}`, cat: 'plat', sx: SX, sz: ROW };
    for (let r = 1; r <= last; r++) {
      const d = FIRST + (r - 1) * ROW, inVip = [], inPf = [];
      for (let u = 0.5 * PAIR + 0.2; u <= pfHalf; u += PAIR) {
        for (const su of [-u, u]) {
          if (!btsClear(-fx * d + rx * su, -fz * d + rz * su) || !btsInside(-fx * d + rx * su, -fz * d + rz * su)) continue;
          const to = r <= vipRows && u <= vipHalf ? inVip : (r >= wing && r <= vipRows) || r > vipRows ? inPf : null;
          for (const cu of to ? [su - SX / 2, su + SX / 2] : []) to.push([-fx * d + rx * cu, -fz * d + rz * cu, cu]);
        }
      }
      for (const [o, row] of [[vip, inVip], [pf, inPf]]) {
        row.sort((p, q) => p[2] - q[2]).forEach(([x, z, u], k) => {
          const had = seats.length;
          pushSeat(seats, o, r - 1, k + 1, x, 0, z, fx, fz);
          // Numbered first, so every other chair keeps its number and id: the aisles and the
          // ground round the arms' platforms are taken out after (cutGates).
          if (seats.length > had && (btsAisle(u) || btsOnEnd(x, z, 1.25))) seats[had].cut = true;
        });
      }
    }
  }
}
// Where the twelve zones end in the upper tier, from the middle of the west stand (-z) round by
// the north end: out from each cut in the lower tier's front row, square to it.
function gbkUpperCuts() {
  const { p, lower, upper } = GBK, D = upper.rx0 - lower.rx0;
  return evenCuts(lower.rx0, lower.rz0, p, deg(-90), deg(270), 12).map(t => {
    const c = Math.cos(t), s = Math.sin(t), nx = c / lower.rx0, nz = s / lower.rz0, l = Math.hypot(nx, nz);
    const x = lower.rx0 * c + D * nx / l, z = lower.rz0 * s + D * nz / l;
    const raw = Math.atan2(z / upper.rz0, x / upper.rx0);
    return t + Math.atan2(Math.sin(raw - t), Math.cos(raw - t));
  });
}
// The stands: twelve zones of equal length round the lower tier's front row, zone 1 starting in
// the middle of the west stand (-z) and counting on round to the south (zones 3 and 4 behind
// the south end, 6 and 7 the east stand, 9 and 10 the north end), as GBK's own tickets have
// them; in the upper tier each zone is in two halves, A then B. Rows and seats number the
// same way round, from the left of a fan facing the field. Rows carry their ticket numbers.
function gbkStands(seats) {
  const { p, lower, upper } = GBK, SP = GBK.stand;
  const from = deg(-90), to = deg(270);
  const rowName = r => String(r + 1);
  // The bowl's angles run the other way round from the zones: section s is zone 12 - s.
  bowl(seats, { ...lower, p, from, to, sections: 12, even: true, aisle: 1.2, spacing: SP, tier: 1, reverse: true, rowName,
    catOf: (t, row) => (row < 26 ? 'plat' : 'cat1'),
    name: s => ({ code: `Z${12 - s}`, label: `Zone ${12 - s}` }) });
  const cuts = gbkUpperCuts();
  for (let s = 0; s < 12; s++) {
    const n = 12 - s;
    bowl(seats, { ...upper, p, from: cuts[s], to: cuts[s + 1], sections: 2, even: true, aisle: 1.2, spacing: SP, tier: 2, reverse: true, rowName,
      catOf: (t, row) => (row < 12 ? 'cat2' : 'cat3'),
      name: h => ({ code: `Z${n}${h ? 'A' : 'B'}`, label: `Zone ${n}${h ? 'A' : 'B'}` }) });
  }
}
function gbkBts() {
  const seats = [];
  btsFloor(seats);
  gbkStands(seats);
  const moved = cutGates(seats);
  return {
    key: 'gbk-bts',
    kind: 'stadium',
    show: 'round',
    arch: 'gbk',
    gbk: GBK,
    // Rows cut by the gates or the floor's aisles miss the numbers of the seats taken out (cutGates).
    rowGaps: true,
    stage: BTS_STAGE,
    zoneColors: true,
    label: 'Gelora Bung Karno, BTS 360 stage (iME plan)',
    // How the e-tickets read (js/ticket.js), as fans' own tickets show them; the seat form takes
    // these typed. A ticket that reads "ZONE 11 | DOOR 43 | 7-56" is zone 11, door 43, row 7,
    // seat 56. The model has every row of the stadium, so a ticket's row is that row; its seat
    // number is placed by distance along the row, half a metre a chair.
    ticket: {
      door: true,
      words: { number: 'Zone', letter: 'Block' },
      seatWidth: GBK.chair,
      sec: 'Zone or block', secHint: 'e.g. 11 or 4B, or A on the floor', rowHint: 'e.g. 7, or R on the floor', numHint: 'e.g. 56',
      how: 'Stands: zone, door, row and seat. A ticket that reads ZONE 11 | DOOR 43 | 7-56 is zone 11, door 43, row 7, seat 56; upper tier zones have a letter, as 4B. Floor (VIP Package, Platinum Floor): block A to D, the row letter and the seat.',
    },
    // Seats on passes bought before this plan (js/btslegacy.js) or before its gates.
    legacy: (id, venue) => moved.get(id) || btsLegacy(id, venue),
    event: { title: 'Stadium concert', venue: 'Gelora Bung Karno Main Stadium' },
    focus: [0, 5, 0],
    overview: { pos: [0, 165, 190], target: [0, 0, 6], min: 60, max: 400 },
    hero: { along: 72, look: [0, 13, 0], fov: 62 },
    seatStyle: 'shell',
    seatColor: '#b8162b',
    occupancy: { vip: 0.92, plat: 0.85, cat1: 0.6, cat2: 0.55, cat3: 0.5 },
    categories: [
      { id: 'vip', name: 'VIP Package', price: 4500000, color: '#b18cff', note: 'Field, between the arms of the X stage: block A west, B north, C east, D south, rows A to U (A, C) or A to AJ (B, D)' },
      { id: 'plat', name: 'Platinum', price: 3650000, color: '#f2a7d8', note: 'Platinum Floor A to D behind and beside VIP on the field, and Platinum Tribune: rows 1 to 26 of the lower tier' },
      { id: 'cat1', name: 'CAT 1', price: 2800000, color: '#56b6ff', note: 'Lower tier, rows 27 to 46' },
      { id: 'cat2', name: 'CAT 2', price: 2300000, color: '#ffb35c', note: 'Upper tier, rows 1 to 12' },
      { id: 'cat3', name: 'CAT 3', price: 1800000, color: '#6ee39a', note: 'Upper tier, rows 13 to 27' },
    ],
    seats,
  };
}

// Tottenham Hotspur Stadium, after a ticket seller's seating plan of the ground. The South
// Stand behind one goal is a single tier; the West, North and East have three, the lower
// tier running round both north corners. Blocks carry the plan's numbers, counted the plan's
// way round from the south end of the West Stand. `tiers` gives the 3D builder the radii and
// heights to build concourses, walls and roof round; every tier keeps rx - rz = 18, so the two
// seams between the South Stand and the rest are straight lines.
const SPURS = {
  edge: 50,   // the South Stand runs from -50° to 50°, the three-tier stands from 50° to 310°
  south: { rx0: 61, rz0: 43, rows: 38, gap: 0.86, rise: 0.62, baseY: 1.1 },
  lower: { rx0: 61, rz0: 43, rows: 13, gap: 0.86, rise: 0.45, baseY: 1.1 },
  middle: { rx0: 74.5, rz0: 56.5, rows: 7, gap: 0.9, rise: 0.55, baseY: 9.2 },
  upper: { rx0: 81.5, rz0: 63.5, rows: 13, gap: 0.92, rise: 0.68, baseY: 17.6 },
};
// [tier, first block, blocks, from°, to°, stand]
const SPURS_STANDS = [
  ['south', 248, 13, -50, 50, 'South Stand'],
  ['lower', 101, 9, 50, 138, 'West lower'], ['lower', 110, 7, 138, 222, 'North lower'], ['lower', 117, 8, 222, 310, 'East lower'],
  ['middle', 301, 11, 50, 145, 'West middle'], ['middle', 416, 9, 145, 215, 'North middle'], ['middle', 312, 10, 215, 310, 'East middle'],
  ['upper', 501, 8, 50, 125, 'West upper'], ['upper', 509, 13, 125, 235, 'North upper'], ['upper', 522, 9, 235, 310, 'East upper'],
];
// The plan's colours: one per ticket category, everything else grey.
const spursZone = b => (b >= 509 && b <= 521 ? 'north' : b >= 501 ? 'upper' : b === 120 || b === 121 ? 'centre'
  : b === 314 || b === 315 ? 'middle' : b === 312 || b === 313 ? 'corner' : 'other');

function stadiumTottenham() {
  const seats = [];
  for (const [tier, first, sections, from, to, stand] of SPURS_STANDS) {
    bowl(seats, { ...SPURS[tier], p: 0.5, from: deg(from), to: deg(to), sections, even: true, aisle: 1.1, spacing: 0.62,
      tier: tier === 'upper' ? 3 : tier === 'middle' ? 2 : 1,
      name: s => ({ code: `${first + s}`, label: `${stand}, block ${first + s}`, cat: spursZone(first + s) }) });
  }
  return {
    key: 'stadium-tottenham',
    kind: 'stadium',
    tiers: SPURS,
    zoneColors: true,
    label: 'Tottenham Hotspur Stadium',
    event: { title: 'Football', venue: 'Tottenham Hotspur Stadium' },
    focus: [0, 0.5, 0],
    overview: { pos: [0, 165, 122], target: [0, 0, 2], min: 45, max: 300 },
    seatStyle: 'shell',
    seatColor: '#1d2849',
    crowd: ['#f4f4f2', '#132257', '#f4f4f2', '#1b2a52', '#e9e6df', '#132257', '#0f1530', '#f4f4f2', '#2b3a55', '#c9ccd3'],
    // A thin crowd, so the colours read from the overview.
    occupancy: { upper: 0.3, north: 0.3, centre: 0.3, middle: 0.3, corner: 0.3, other: 0.35 },
    categories: [
      { id: 'upper', name: 'East and West upper', code: 'Upper', price: null, color: '#f4cf5d' },
      { id: 'north', name: 'North upper', code: 'North', price: null, color: '#8cc47a' },
      { id: 'centre', name: 'East lower, halfway', code: 'Halfway', price: null, color: '#d98cbf' },
      { id: 'middle', name: 'East middle', code: 'Middle', price: null, color: '#9f8fe0' },
      { id: 'corner', name: 'North-east corner', code: 'Corner', price: null, color: '#79b0ec' },
      { id: 'other', name: 'Other blocks', code: 'Other', price: null, color: '#e4e4e8', note: 'Grey on the seating plan' },
    ],
    seats,
  };
}


// Westlife 25: The Anniversary World Tour, GBK Main Stadium, 23 Jan 2027, after the layout on
// westlifestadiumshowjkt.com (Sound Rhythm and Folago Pro; the plan of 27 Nov 2026). The stage
// at the west end, with a runway out into VIP; every category is a numbered seat. On the field
// VIP in the middle in front of the stage, CAT 1 A (left) and B (right) either side of it,
// CAT 2 A and B behind them either side of the sound desk, with a delay tower in each. In the
// lower tier CAT 3 A and B face the stage and CAT 4 A and B run along the sides, then CAT 4 (RV)
// beside the stage; in the upper tier CAT 5 faces the stage and CAT 6 the sides, then CAT 6 (RV)
// beside the stage. RV is restricted view: the stage's side screens and speakers are in the
// way. The stand straight opposite the stage is restricted view and not sold; the stands
// behind the stage are closed. A is the audience's left (+z).
//
// The field is where the first plan had it. The stands are GBK's own (GBK, as BTS has them): 24
// half zones of equal length round each tier, `k` counting from the one straight opposite the
// stage round by the left. Which of them each category takes, and which are closed, is judged
// from the promoter's layout: a side category ends level with the front of the stage.
// The stage's front edge (venue.stageX). In front of it an apron narrowing towards the field
// with a round platform on it, then the runway down the middle of VIP (WESTLIFE_RUNWAY). The
// field beside the stage is left clear; the chairs start level with the apron.
const WESTLIFE_STAGE = -40;
const WESTLIFE_APRON = { d: 10, w0: 30, w1: 12, ring: 10 };
const WESTLIFE_FOH = [17, 0];
// Each half zone's category ('4rv': CAT 4 restricted view), or null where nobody sits. The RV
// blocks, opened with the plan of 27 Nov 2026, take the near half of the next half zone round
// towards the stage (`RV_SHARE`): beside the stage, not behind it.
// The side stands end level with the stage's front, the RV blocks last before it: from there
// round behind the stage (GBK's zones 2 to 5) nothing is sold.
const WESTLIFE_LOWER = k => (k <= 3 ? '3' : k <= 6 ? '4' : k === 7 ? '4rv' : null);
const WESTLIFE_UPPER = k => (k <= 2 ? '5' : k <= 6 ? '6' : k === 7 ? '6rv' : null);
const WESTLIFE_FIRST = { 3: 0, 4: 4, 5: 0, 6: 3, '4rv': 7, '6rv': 7 };
// The plan's black "restricted view" strip straight opposite the stage, lower tier only: the
// half of each middle half zone nearer the middle, about 20 m in all.
const WESTLIFE_GAP = 0.5;
// The runway from the middle of the stage into VIP, in the stage's own frame (x across, z out
// from its front edge), its end a little wider, as the plan draws it.
const WESTLIFE_RUNWAY = { len: 26, w: 2.6, tip: { w: 5, d: 4 } };   // from the apron's front
function westlifeStands(seats) {
  const { p, lower, upper, stand } = GBK, from = deg(-90), to = deg(270);
  const cuts1 = evenCuts(lower.rx0, lower.rz0, p, from, to, 24), zones = gbkUpperCuts(), closed = [[], []];
  const common = { p, sections: 1, even: true, aisle: 1.2, spacing: stand, reverse: true, rowName: r => String(r + 1) };
  for (let j = 0; j < 24; j++) {
    // The half zones start in the west stand's middle (-z); the end opposite the stage (+x) is six on.
    const k = (j + 18) % 24, side = k < 12 ? 'A' : 'B', n = k < 12 ? k : 23 - k;
    const z = j >> 1, mid = evenCuts(upper.rx0, upper.rz0, p, zones[z], zones[z + 1], 2);
    [[lower, 1, WESTLIFE_LOWER(n), cuts1[j], cuts1[j + 1]], [upper, 2, WESTLIFE_UPPER(n), mid[j % 2], mid[j % 2 + 1]]].forEach(([tier, no, cat, t0, t1]) => {
      if (!cat) { closed[no - 1].push([t0, t1]); return; }
      const rv = cat.endsWith('rv'), num = n - WESTLIFE_FIRST[cat] + 1;
      if (no === 1 && n === 0) {
        // The A side runs round with the angle from the middle of the end, the B side against it.
        const cut = side === 'A' ? t0 + (t1 - t0) * WESTLIFE_GAP : t1 - (t1 - t0) * WESTLIFE_GAP;
        const [s0, s1, c0, c1] = side === 'A' ? [cut, t1, t0, cut] : [t0, cut, cut, t1];
        closed[0].push([c0, c1]);
        [t0, t1] = [s0, s1];
      }
      const name = rv ? `CAT ${cat[0]} (RV) ${side}` : `CAT ${cat} ${side}`;
      bowl(seats, { ...tier, ...common, from: t0, to: t1, tier: no,
        name: () => ({ code: rv ? `${cat[0]}RV${side}${num}` : `${cat}${side}${num}`, label: `${name}, section ${num}`, cat: `cat${cat}${side.toLowerCase()}` }) });
    });
  }
  // Neighbours joined, for the covers over them (venues3d.js gbkStadium).
  return closed.map(list => list.sort((p, q) => p[0] - q[0]).reduce((out, [a, b]) => {
    const last = out[out.length - 1];
    if (last && Math.abs(last[1] - a) < 1e-6) last[1] = b; else out.push([a, b]);
    return out;
  }, []));
}

// The stands as the first plan drew them, a bowl two thirds of GBK's size. Passes bought then
// hold these seats' ids (3A-1-A5, 6B-U2-C9), so each is taken to the seat in the stands now that
// it stands for: the same category, as far back in it and as far along it.
function westlifeFirstStands() {
  const seats = [];
  const half = t => (norm(t) < Math.PI ? 'A' : 'B');
  const lower = [null, 3, 3, 3, 4, 4, null, null, null, null, null, 4, 4, 3, 3, 3];
  bowl(seats, { cx: 0, cz: 0, p: 0.5, rx0: 61, rz0: 43, from: deg(-11.25), to: deg(348.75), sections: 16,
    aisle: 0.012, rows: 14, gap: 0.86, rise: 0.42, baseY: 1.1, spacing: 0.62, tier: 1, skip: [0, 6, 7, 8, 9, 10],
    name: (s, mid) => ({ code: `${lower[s]}${half(mid)}-${s}`, label: '', cat: `cat${lower[s]}${half(mid).toLowerCase()}` }) });
  for (const [from, to, tag, sections] of [[8, 62, 'A5', 2], [66, 122, 'A6', 3], [238, 294, 'B6', 3], [298, 352, 'B5', 2]]) {
    const side = tag[0], n = tag[1];
    bowl(seats, { cx: 0, cz: 0, p: 0.5, rx0: 76, rz0: 58, from: deg(from), to: deg(to), sections, aisle: 0.012, rows: 12, gap: 0.92,
      rise: 0.58, baseY: 9.6, spacing: 0.62, tier: 2,
      name: s => ({ code: `${n}${side}-U${s + 1}`, label: '', cat: `cat${n}${side.toLowerCase()}` }) });
  }
  return seats;
}
// A category's rows, front to back, each from its end opposite the stage to its stage end.
function rowsByCat(seats) {
  const cats = new Map();
  for (const s of seats) {
    if (!s.tier) continue;
    const rows = cats.get(s.cat) || cats.set(s.cat, []).get(s.cat);
    (rows[s.ri] ||= []).push(s);
  }
  const along = s => Math.abs(Math.atan2(s.z, s.x));
  for (const rows of cats.values()) rows.forEach(r => r.sort((a, b) => along(a) - along(b)));
  return cats;
}
let westlifeOld = null, westlifeNow = null;
function westlifeLegacy(id, venue) {
  if (!/^(3|4)[AB]-\d{1,2}-[A-N]\d{1,3}$|^(5|6)[AB]-U[1-3]-[A-L]\d{1,3}$/.test(id)) return null;
  if (!westlifeOld) {
    westlifeOld = new Map();
    for (const [cat, rows] of rowsByCat(westlifeFirstStands())) {
      rows.forEach((row, i) => row.forEach((s, k) => westlifeOld.set(s.id, { cat, back: i / (rows.length - 1), along: k / (row.length - 1) })));
    }
  }
  const old = westlifeOld.get(id);
  if (!old) return null;
  westlifeNow ||= rowsByCat(venue.seats);
  const rows = westlifeNow.get(old.cat), row = rows[Math.round(old.back * (rows.length - 1))];
  return row[Math.round(old.along * (row.length - 1))].id;
}
function gbkWestlife() {
  const seats = [];
  const closed = westlifeStands(seats);
  const moved = cutGates(seats);
  // The field, facing the stage (-x): numbered chairs 0.56 m across, rows 0.95 m apart.
  const chairs = { sx: 0.56, sz: 0.95, dir: [-1, 0] };
  gridRows(seats, { ...chairs, sec: 'VIP', secName: 'VIP', cat: 'vip', x0: WESTLIFE_STAGE + 2, z0: 0, rows: 51, cols: 31 });
  for (const [side, sgn] of [['A', 1], ['B', -1]]) {
    gridRows(seats, { ...chairs, sec: `1${side}`, secName: `CAT 1 ${side}`, cat: `cat1${side.toLowerCase()}`, x0: WESTLIFE_STAGE + 2, z0: sgn * 22.38, rows: 51, cols: 45 });
    gridRows(seats, { ...chairs, sec: `2${side}`, secName: `CAT 2 ${side}`, cat: `cat2${side.toLowerCase()}`, x0: 13, z0: sgn * 20.64, rows: 56, cols: 55 });
  }
  // The field is chairs from the stage to the far end, out to the running track all round, as
  // the promoter's plan fills it: CAT 2's back follows the track's curve round the south end.
  // CAT 1's front edge slants back from VIP's corner towards the sides, as the plan draws it.
  const { half, r0 } = GBK.track, trimmed = [];
  for (let i = seats.length - 1; i >= 0; i--) {
    const q = seats[i];
    if (q.tier) continue;
    // CAT 2's back steps up from the sound desk's aisle towards the sides, inside the track.
    // Empty floor is left between its back and the track.
    const back = Math.abs(q.z) < 14 ? 66 : Math.abs(q.z) < 26 ? 60 : 53;
    const { d, w0, w1 } = WESTLIFE_APRON, f = q.x - WESTLIFE_STAGE;
    if (q.sec[0] === '2' && (q.x > back || Math.hypot(Math.max(0, q.x - half), q.z) > r0 - 4)) seats.splice(i, 1);
    // In front the chairs come up beside the apron, CAT 1's front slanting back towards the sides.
    else if ((q.sec[0] === '1' || q.sec[0] === 'V') && ((f < d + 0.8 && Math.abs(q.z) < (w0 + (w1 - w0) * Math.max(0, f) / d) / 2 + 0.8)
      || f - 1.5 < 0.55 * (Math.abs(q.z) - w0 / 2))) trimmed.push(...seats.splice(i, 1));
  }
  // The runway takes the chairs under it and a step either side, in the middle of VIP's front
  // rows. A pass for one of them opens on the nearest chair left in its row, on its own side.
  const front = WESTLIFE_STAGE + WESTLIFE_APRON.d, { len, w, tip } = WESTLIFE_RUNWAY;
  const onRunway = q => !q.tier && q.cat === 'vip' && ((q.x < front + len && Math.abs(q.z) < w / 2 + 0.6)
    || (Math.abs(q.x - (front + len)) < tip.d / 2 + 0.6 && Math.abs(q.z) < tip.w / 2 + 0.6));
  const gone = seats.filter(onRunway);
  for (let i = seats.length - 1; i >= 0; i--) if (onRunway(seats[i])) seats.splice(i, 1);
  for (const q of gone) {
    const row = seats.filter(o => !o.tier && o.sec === q.sec && o.row === q.row && Math.sign(o.z || 1) === Math.sign(q.z || 1));
    const near = row.reduce((a, o) => (!a || Math.abs(o.z - q.z) < Math.abs(a.z - q.z) ? o : a), null);
    if (near) moved.set(q.id, near.id);
    else trimmed.push(q);
  }
  // A pass for a chair the apron or CAT 1's slant took opens on the nearest chair left in its block.
  for (const q of trimmed) {
    const near = seats.reduce((a, o) => (o.tier || o.sec !== q.sec ? a : !a || Math.hypot(o.x - q.x, o.z - q.z) < Math.hypot(a.x - q.x, a.z - q.z) ? o : a), null);
    if (near) moved.set(q.id, near.id);
  }
  // The delay towers in CAT 2 A and B.
  for (let i = seats.length - 1; i >= 0; i--) {
    const q = seats[i];
    if (!q.tier && q.x > 24 && Math.abs(Math.abs(q.z) - 15.6) < 1.6 && Math.abs(q.x - 30) < 1.6) seats.splice(i, 1);
  }
  // Number the rows the towers cut again from their left end, without the gap.
  const rows = new Map();
  for (const q of seats) if (!q.tier && q.sec[0] === '2') {
    const k = `${q.sec}|${q.row}`;
    if (!rows.has(k)) rows.set(k, []);
    rows.get(k).push(q);
  }
  for (const list of rows.values()) {
    list.sort((a, b) => a.num - b.num);
    list.forEach((q, i) => { q.id = q.id.replace(new RegExp(`${q.num}$`), `${i + 1}`); q.num = i + 1; });
  }
  const cat = (id, name, price, color, note) => ({ id, name, price, color, ...(note ? { note } : {}) });
  return {
    key: 'gbk-westlife',
    kind: 'stadium',
    show: 'end',
    arch: 'gbk',
    gbk: GBK,
    stageX: WESTLIFE_STAGE,
    stage: (() => {
      const { d, w0, w1, ring } = WESTLIFE_APRON, { len, w, tip } = WESTLIFE_RUNWAY;
      return {
        thrust: [{ x0: 0, z0: d, x1: 0, z1: d + len, w }],
        bstage: [
          { poly: [[-w0 / 2, 0], [w0 / 2, 0], [w1 / 2, d], [-w1 / 2, d]] },
          { x: 0, z: d / 2, w: ring, round: true, h: 2.3 },
          { x: 0, z: d + len, w: tip.w, d: tip.d },
        ],
      };
    })(),
    rowGaps: true,
    // The stretches of each tier nobody sells, as angles round it: covered over.
    closed,
    // The delay towers, out from the stage's front edge.
    towers: [[30 - WESTLIFE_STAGE, -15.6], [30 - WESTLIFE_STAGE, 15.6]],
    // A model seat in the stands stands for three chairs, half a metre each.
    ticket: { seatWidth: { cat3a: GBK.chair, cat3b: GBK.chair, cat4a: GBK.chair, cat4b: GBK.chair, cat5a: GBK.chair, cat5b: GBK.chair, cat6a: GBK.chair, cat6b: GBK.chair, cat4rva: GBK.chair, cat4rvb: GBK.chair, cat6rva: GBK.chair, cat6rvb: GBK.chair } },
    // Seats on passes bought before the stands were GBK's, or that a gate takes out.
    legacy: (id, venue) => moved.get(id) || westlifeLegacy(id, venue),
    zoneColors: true,
    foh: WESTLIFE_FOH,
    label: 'Gelora Bung Karno, Westlife',
    event: { title: 'Stadium concert', venue: 'Gelora Bung Karno Main Stadium' },
    focus: [WESTLIFE_STAGE - 10, 6, 0],
    overview: { pos: [175, 215, 0], target: [4, 0, 0], min: 50, max: 380 },
    hero: { along: 42, look: [WESTLIFE_STAGE - 10, 9, 0], fov: 54 },
    seatStyle: 'shell',
    seatColor: '#b8162b',
    occupancy: { vip: 1, cat1a: 1, cat1b: 1, cat2a: 1, cat2b: 1, cat3a: 0.9, cat3b: 1, cat4a: 1, cat4b: 1, cat4rva: 0.85, cat4rvb: 0.85, cat5a: 1, cat5b: 0.9, cat6a: 1, cat6b: 1, cat6rva: 0.85, cat6rvb: 0.85 },
    categories: [
      cat('vip', 'VIP Package', 2750000, '#c4473a', 'Field, in the middle in front of the stage'),
      cat('cat1a', 'CAT 1 A', 2500000, '#c58ad0', 'Field, left of VIP'), cat('cat1b', 'CAT 1 B', 2500000, '#c58ad0', 'Field, right of VIP'),
      cat('cat2a', 'CAT 2 A', 2250000, '#3a3fc4', 'Field, behind CAT 1 A'), cat('cat2b', 'CAT 2 B', 2250000, '#3a3fc4', 'Field, behind CAT 1 B'),
      cat('cat3a', 'CAT 3 A', 1850000, '#6e6e72', 'Lower tier facing the stage, left'), cat('cat3b', 'CAT 3 B', 1850000, '#6e6e72', 'Lower tier facing the stage, right'),
      cat('cat4a', 'CAT 4 A', 1450000, '#8a4e2c', 'Lower tier along the left side'), cat('cat4b', 'CAT 4 B', 1450000, '#8a4e2c', 'Lower tier along the right side'),
      cat('cat4rva', 'CAT 4 (RV) A', 1450000, '#3f8f3a', 'Restricted view: lower tier beside the stage, left'), cat('cat4rvb', 'CAT 4 (RV) B', 1450000, '#3f8f3a', 'Restricted view: lower tier beside the stage, right'),
      cat('cat5a', 'CAT 5 A', 1250000, '#5b2f5e', 'Upper tier facing the stage, left'), cat('cat5b', 'CAT 5 B', 1250000, '#5b2f5e', 'Upper tier facing the stage, right'),
      cat('cat6a', 'CAT 6 A', 850000, '#b8953c', 'Upper tier along the left side'), cat('cat6b', 'CAT 6 B', 850000, '#b8953c', 'Upper tier along the right side'),
      cat('cat6rva', 'CAT 6 (RV) A', 850000, '#6b4423', 'Restricted view: upper tier beside the stage, left'), cat('cat6rvb', 'CAT 6 (RV) B', 850000, '#6b4423', 'Restricted view: upper tier beside the stage, right'),
    ],
    seats,
  };
}

const builders = { concert, cinema, 'combat-studio': combatStudio, tennis, stadium, 'stadium-end': stadiumEnd, 'stadium-round': stadiumRound, 'gbk-bts': gbkBts, 'stadium-tottenham': stadiumTottenham, 'gbk-westlife': gbkWestlife, ...REAL_BUILDERS, ...CINEMA_BUILDERS };
export const VENUE_KEYS = Object.keys(builders);
// The real venues, each laid out for one show; the rest are the generic layouts the demos use.
export const REAL_KEYS = [...Object.keys(REAL_BUILDERS), 'gbk-westlife', 'gbk-bts', ...Object.keys(CINEMA_BUILDERS)];
const cache = {};

// Seat id to its index in the venue's seats. A venue drawn again keeps its old seat ids working
// (`venue.legacy(id, venue)` gives the seat each now stands for), so passes bought before still
// open on their seat; the old ids are not listed when the map is walked.
class SeatIndex extends Map {
  constructor(venue) {
    super(venue.seats.map((s, i) => [s.id, i]));
    this.venue = venue;
    this.old = new Map();
  }
  get(id) {
    const i = super.get(id);
    if (i !== undefined || !this.venue.legacy || typeof id !== 'string') return i;
    if (!this.old.has(id)) this.old.set(id, this.venue.legacy(id, this.venue));
    const to = this.old.get(id);
    return to ? super.get(to) : undefined;
  }
  has(id) { return this.get(id) !== undefined; }
}

export function getVenue(key) {
  if (!builders[key]) throw new Error(`Unknown template: ${key}`);
  if (!cache[key]) {
    const v = builders[key]();
    v.eventId = `tpl-${v.key}`;
    v.catById = Object.fromEntries(v.categories.map(c => [c.id, c]));
    v.seatById = new SeatIndex(v);
    cache[key] = v;
  }
  return cache[key];
}

// The template without its seats (no `seats`, no `seatById`): its categories, prices, colours
// and camera settings, the same as getVenue's. Laying out every seat of every venue took a
// phone seconds on the home page, which lists venues and prices but draws no seat; the seats
// are built when a page first asks for them (getEvent in events.js).
const infoCache = {};
export function venueInfo(key) {
  if (cache[key]) return cache[key];
  if (!builders[key]) throw new Error(`Unknown template: ${key}`);
  if (!infoCache[key]) {
    const v = dryRun(builders[key]);
    delete v.seats;
    v.eventId = `tpl-${v.key}`;
    v.catById = Object.fromEntries(v.categories.map(c => [c.id, c]));
    infoCache[key] = v;
  }
  return infoCache[key];
}

// How many seats a template has, without building them: js/seatcounts.js, written by the
// build (scripts/build-site.mjs) and checked by the tests. A template it does not list yet is
// counted the long way.
export const seatCount = key => SEAT_COUNTS[key] ?? getVenue(key).seats.length;

// Seats with someone in them on the night, the same for every visitor: the 3D crowd.
// It is atmosphere, not availability (tiket.com has the live stock). A category the
// seller lists as sold out is full.
// The seat the home page hero shows the stage from: on the line from the stage through the
// middle of the audience (the south side, round a centre stage), `hero.along` metres from
// the stage, or halfway down that line without a hint.
export function heroSeat(venue) {
  const [fx, , fz] = venue.focus;
  let ax = 0, az = 0;
  for (const s of venue.seats) { ax += s.x - fx; az += s.z - fz; }
  const len = Math.hypot(ax, az);
  [ax, az] = len / venue.seats.length < 5 ? [0, 1] : [ax / len, az / len];
  const line = [];
  let closest = Infinity;
  for (const s of venue.seats) {
    const dx = s.x - fx, dz = s.z - fz, along = dx * ax + dz * az, off = Math.abs(dx * az - dz * ax);
    if (along <= 0) continue;
    line.push({ s, along, off });
    closest = Math.min(closest, off);
  }
  const centre = line.filter(o => o.off < Math.max(2.5, closest + 1.2)).sort((a, b) => a.along - b.along);
  const want = venue.hero?.along ?? centre[centre.length >> 1].along;
  // Nearest that distance, and nearest the line itself: a metre off it counts double.
  const miss = o => Math.abs(o.along - want) + 2 * o.off;
  return centre.reduce((best, o) => (miss(o) < miss(best) ? o : best)).s;
}

export function crowdSeats(venue) {
  const taken = new Set();
  const rnd = mulberry32(hash(venue.eventId));
  const full = new Set(venue.meta?.soldOut || []);
  // Clusters: whole runs of seats fill together, like groups of friends.
  let streak = 0, streakTaken = false;
  for (const s of venue.seats) {
    if (streak <= 0) {
      streak = 1 + Math.floor(rnd() * 6);
      streakTaken = rnd() < (venue.occupancy[s.cat] ?? 0.4);
    }
    if (streakTaken || full.has(s.cat)) taken.add(s.id);
    streak--;
  }
  return taken;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Short form for tight spots: Rp 1.58B, Rp 3.5M, Rp 650K.
export function formatRpShort(n) {
  if (n >= 1e9) return `Rp ${+(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `Rp ${+(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `Rp ${+(n / 1e3).toFixed(0)}K`;
  return `Rp ${n}`;
}
