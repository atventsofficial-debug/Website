// Seat templates for the real venues the concerts on sale play, each laid out after the
// venue's own plan and the promoter's seat plan for the show. Pure data like layouts.js,
// which registers them.
//
// Conventions shared with the other templates: metres, x along the long axis, the stage at
// the -x end facing +x. "Left" and "Right" are as the audience sees them facing the stage,
// as on the promoters' plans: Left is +z. Row A is the front row of a block; seats number
// from the block's left end as its row faces the stage or the field. The promoters give the
// seat numbers only near the show, so rows and numbers inside a block are our estimate: the
// pass lets the fan turn the numbering round (js/seatflip.js).
import { gridRows, bowl, arcRows, pushSeat, superPoint, evenCuts, deg } from './seatgeo.js';
import { byonPlanAt } from './byonplan.js';

const pad = n => String(n).padStart(2, '0');

// ------------------------------------------------------------------ Stadion Madya GBK

// An athletics stadium: a 400 m, eight-lane track round the field, and two straight covered
// grandstands along the straights (about 8,000 seats in all; 9,170 with the field). Nothing
// stands round the two bends. https://en.wikipedia.org/wiki/Gelora_Bung_Karno_Madya_Stadium
export const MADYA = {
  straight: 84.39, bend: 36.5, lanes: 8, lane: 1.22,
  standFront: 49.5,   // the first row, from the centre line
  blocks: 10, blockSeats: 22, rows: 18, spacing: 0.5, rowDepth: 0.8, rise: 0.4, baseY: 1.4, aisle: 1.2,
  stageFront: -58,    // the stage's front edge, in the south bend, level with the stands' ends
};
// The front-of-house desk on the field (centre and half sizes), kept clear of standing spots:
// a third of the way down the floor, as on the plan.
export const MADYA_FOH = { x: MADYA.stageFront + 36, halfW: 4.2, halfD: 3.2 };
const madyaBlockX = b => (b - (MADYA.blocks + 1) / 2) * (MADYA.blockSeats * MADYA.spacing + MADYA.aisle);

// Guns N' Roses, 21 Nov 2026, after Rajawali Indonesia's seat plan: Festival A, B and C
// standing on the field, front to back; in both grandstands VIP by the stage, then Tribune
// A, then Tribune B for the rest of the stand.
function madyaEnd() {
  const seats = [], M = MADYA;
  for (const [side, sz] of [['L', 1], ['R', -1]]) {
    const name = side === 'L' ? 'Left' : 'Right';
    for (let b = 1; b <= M.blocks; b++) {
      const cat = b === 1 ? 'vip' : b <= 3 ? 'triba' : 'tribb';
      // Numbered from the block's left end as its rows face the field.
      gridRows(seats, { sec: `${side}${pad(b)}`, secName: `${name} stand, block ${b}`, cat, tier: 1,
        x0: madyaBlockX(b), z0: sz * M.standFront, rows: M.rows, cols: M.blockSeats, sx: M.spacing, sz: M.rowDepth,
        dir: [0, -sz], baseY: M.baseY, rise: M.rise });
    }
  }
  // The field: two halves either side of the centre aisle, the front-of-house desk in B. The
  // floor runs the whole field, from the stage to level with the grandstands' far ends, in
  // the plan's proportions: A about an eighth of it, B a third, C the back half.
  const floor = (sec, secName, cat, x0, rows) => {
    for (const [half, z] of [['L', 14.6], ['R', -14.6]]) {
      gridRows(seats, { sec: `${sec}-${half}`, secName: `${secName} ${half === 'L' ? 'Left' : 'Right'}`, cat, standing: true,
        x0, z0: z, rows, cols: 30, sx: 0.9, sz: 0.9, dir: [-1, 0] });
    }
  };
  floor('FA', 'Festival A', 'fesa', M.stageFront + 2.2, 15);
  floor('FB', 'Festival B', 'fesb', M.stageFront + 17, 46);
  floor('FC', 'Festival C', 'fesc', M.stageFront + 58.4, 66);
  // The front-of-house desk stands in the middle of Festival B: no one stands there.
  const foh = s => s.sec.startsWith('FB') && Math.abs(s.z) < MADYA_FOH.halfW && Math.abs(s.x - MADYA_FOH.x) < MADYA_FOH.halfD;
  for (let i = seats.length - 1; i >= 0; i--) if (foh(seats[i])) seats.splice(i, 1);
  return {
    key: 'madya-end',
    kind: 'stadium',
    arch: 'madya',
    show: 'end',
    stageX: M.stageFront,
    foh: [MADYA_FOH.x, 0],
    label: 'Stadion Madya, end stage',
    event: { title: 'Stadium concert', venue: 'Stadion Madya GBK' },
    focus: [M.stageFront - 10, 7, 0],
    overview: { pos: [56, 88, 104], target: [-14, 0, 0], min: 40, max: 230 },
    hero: { along: 30, look: [M.stageFront - 10, 9, 0], fov: 54 },
    seatStyle: 'shell',
    seatColor: '#9aa1a9',
    // Seats and treads in their category's colour on the map, as on the promoter's plan.
    zoneColors: true,
    occupancy: { vip: 0.7, triba: 0.6, tribb: 0.55, fesa: 0.94, fesb: 0.9, fesc: 0.88 },
    categories: [
      { id: 'vip', name: 'VIP', price: 7500000, color: '#ff8a3d' },
      { id: 'fesa', name: 'Festival A', price: 3750000, color: '#f5c451' },
      { id: 'triba', name: 'Tribune A', price: 4250000, color: '#3fb4e8' },
      { id: 'fesb', name: 'Festival B', price: 2750000, color: '#8a6cf0' },
      { id: 'tribb', name: 'Tribune B', price: 2250000, color: '#e83f6f' },
      { id: 'fesc', name: 'Festival C', price: 1750000, color: '#2fbf8f' },
    ],
    seats,
  };
}

// ------------------------------------------------------------------ Jakarta International Stadium

// A football stadium of three tiers all round a 105 x 68 m pitch, under a roof that opens
// over the pitch (82,000 seats). Modelled lighter than the real thing: fewer rows in each
// tier, at the real distances. At a concert the stands behind an end stage are closed: each
// tier stops where its front row reaches `cut` metres behind the centre spot, so all three
// end in line, by the stage, as on the promoters' plans. Blocks number 101 up in the lower
// tier, 201 in the middle and 301 in the upper, from the stage end of the left side round to
// the right side. https://en.wikipedia.org/wiki/Jakarta_International_Stadium
export const JIS = {
  p: 0.42,
  lower: { rx0: 64, rz0: 46, rows: 14, gap: 0.85, rise: 0.45, baseY: 1.2, blocks: 18 },
  middle: { rx0: 78, rz0: 60, rows: 8, gap: 0.9, rise: 0.6, baseY: 10.2, blocks: 21 },
  upper: { rx0: 87.5, rz0: 69.5, rows: 12, gap: 0.92, rise: 0.72, baseY: 19, blocks: 22 },
  cut: 50,
};
const JIS_TIERS = [['lower', 100, 1], ['middle', 200, 2], ['upper', 300, 3]];
const tierName = { lower: 'Lower', middle: 'Middle', upper: 'Upper' };
// The angle (radians, 0 at the far end) where a tier's front row reaches the cut.
export const jisEnd = t => Math.PI - Math.acos((JIS.cut / t.rx0) ** (1 / JIS.p));

// The bowl, open behind the stage. `zone({ tier, block, blocks, x, z })` gives each block its
// category, or null where the show's plan sells none: `tier` 1 to 3, `block` its place from
// the right side's stage end (0 up), so the far end's middle is at blocks / 2, and (x, z)
// the middle of its front row (x out from the stage end, z across, Left +z).
function jisBowl(seats, zone) {
  for (const [key, first, tier] of JIS_TIERS) {
    const T = JIS[key], end = jisEnd(T);
    const cuts = evenCuts(T.rx0, T.rz0, JIS.p, -end, end, T.blocks);
    const cat = s => {
      const [x, z] = superPoint((cuts[s] + cuts[s + 1]) / 2, T.rx0, T.rz0, JIS.p);
      return zone({ tier, block: s, blocks: T.blocks, x, z });
    };
    const skip = [...Array(T.blocks).keys()].filter(s => !cat(s));
    bowl(seats, { ...T, p: JIS.p, cx: 0, cz: 0, from: -end, to: end, sections: T.blocks, even: true, aisle: 1.1,
      spacing: 0.6, tier, reverse: true, skip,
      name: s => {
        const n = first + T.blocks - s;   // numbered from the left side's stage end
        return { code: `${n}`, label: `${tierName[key]} ${n}`, cat: cat(s) };
      } });
  }
}

// Standing floor in two halves either side of the centre aisle, `rows` deep from just in
// front of the stage (x0), with the front-of-house desk and any pen in front of the stage
// kept clear. Spots come off the aisle end of their rows, so every row still numbers
// without gaps.
function jisFloor(seats, { sec, secName, cat, x0, rows, cols, foh, pen }) {
  const from = seats.length;
  const fes = { cat, standing: true, rows, cols, sx: 0.85, sz: 0.85, dir: [-1, 0], x0 };
  const halfW = (cols - 1) * 0.85 / 2 + 1.2;
  gridRows(seats, { ...fes, sec: `${sec}-L`, secName: `${secName} Left`, z0: halfW });
  gridRows(seats, { ...fes, sec: `${sec}-R`, secName: `${secName} Right`, z0: -halfW });
  const inside = (s, r) => r && Math.abs(s.z) < r.halfW && Math.abs(s.x - r.x) < r.halfD;
  for (let i = seats.length - 1; i >= from; i--) if (inside(seats[i], foh) || inside(seats[i], pen)) seats.splice(i, 1);
}

// My Chemical Romance, 22 Nov 2026, after Ravel Entertainment's plan (prices as reported by
// IDX Channel, 1 Feb 2026): a small VVIP pen in
// front of the stage, the standing Festival floor round it and back past the sound desk;
// CAT 1 in the lower tier, CAT 2 in the middle and CAT 3 in the upper, each split into
// Center (the blocks across the far end, facing the stage) and Left and Right (the sides).
// Center widens as the tiers climb: 4 blocks in CAT 1, 5 in CAT 2, 6 in CAT 3.
export const JIS_STAGE = -46;
// The sound desk halfway down the floor, level with the delay towers, as on the plan.
export const JIS_MCR_FOH = { x: JIS_STAGE + 48, halfW: 4.2, halfD: 3.2 };
const JIS_MCR_PEN = { x: JIS_STAGE + 5.4, halfW: 5.6, halfD: 3.6 };
function jisMcr() {
  const seats = [];
  const centre = { 1: 4, 2: 5, 3: 6 };
  jisBowl(seats, ({ tier, block, blocks }) => {
    const c = centre[tier], lo = (blocks - c) / 2;
    return `cat${tier}${block >= Math.floor(lo) && block < Math.floor(lo) + c ? 'c' : 's'}`;
  });
  // Festival fills the pitch from the stage to the far goal line, under CAT 1 Center.
  jisFloor(seats, { sec: 'FES', secName: 'Festival', cat: 'festival', x0: JIS_STAGE + 2.2, rows: 112, cols: 34, foh: JIS_MCR_FOH, pen: JIS_MCR_PEN });
  gridRows(seats, { sec: 'VVIP', secName: 'VVIP', cat: 'vvip', standing: true, rows: 7, cols: 12, sx: 0.85, sz: 0.85, dir: [-1, 0],
    x0: JIS_MCR_PEN.x - 2.55, z0: 0 });
  return {
    key: 'jis-mcr',
    kind: 'stadium',
    arch: 'jis',
    show: 'end',
    stageX: JIS_STAGE,
    foh: [JIS_MCR_FOH.x, 0],
    pen: JIS_MCR_PEN,
    tiers: JIS,
    label: 'Jakarta International Stadium, end stage',
    event: { title: 'Stadium concert', venue: 'Jakarta International Stadium' },
    focus: [JIS_STAGE - 10, 7, 0],
    overview: { pos: [100, 130, 160], target: [-6, 0, 0], min: 50, max: 320 },
    hero: { along: 46, look: [JIS_STAGE - 10, 10, 0], fov: 54 },
    seatStyle: 'shell',
    seatColor: '#c8202f',
    zoneColors: true,
    occupancy: { vvip: 0.94, festival: 0.9, cat1c: 0.6, cat1s: 0.55, cat2c: 0.55, cat2s: 0.5, cat3c: 0.5, cat3s: 0.45 },
    categories: [
      { id: 'vvip', name: 'VVIP', price: 5199000, color: '#ff3b3b', note: 'Standing pen in front of the stage' },
      { id: 'festival', name: 'Festival', price: 3099000, color: '#e9e9ec' },
      { id: 'cat1c', name: 'CAT 1 Center', code: 'CAT 1 C', price: 3299000, color: '#5ccf4a' },
      { id: 'cat1s', name: 'CAT 1 Left & Right', code: 'CAT 1 L/R', price: 3099000, color: '#ef4f9c' },
      { id: 'cat2c', name: 'CAT 2 Center', code: 'CAT 2 C', price: 2399000, color: '#f08a24' },
      { id: 'cat2s', name: 'CAT 2 Left & Right', code: 'CAT 2 L/R', price: 2099000, color: '#4fc6e0' },
      { id: 'cat3c', name: 'CAT 3 Center', code: 'CAT 3 C', price: 1299000, color: '#f5d33a' },
      { id: 'cat3s', name: 'CAT 3 Left & Right', code: 'CAT 3 L/R', price: 1059000, color: '#7b4bc4' },
    ],
    seats,
  };
}


// ------------------------------------------------------------------ Indonesia Arena GBK

// The concert hall's bowl (layouts.js concert, buildConcert in venues3d.js) set up the way
// Indonesia Arena plays an end-stage show (16,088 seats for basketball; Kompas, GoodStats):
// the telescopic first tier wraps the floor on three sides, the skybox ring above it, and
// the fixed upper tiers above that, all closed behind the stage. Ten blocks a tier, 101 to
// 110 and 201 to 210 from the right side's stage end round to the left side's. Promoters
// sell by block and category; the seat numbers inside a block are our estimate.
export const INA = {
  cx: 0, cz: -10, p: 0.62, from: deg(-38), to: deg(218), sections: 10, spacing: 0.56,
  lower: { rx0: 24, rz0: 30, rows: 12, gap: 0.9, rise: 0.42, baseY: 1.6 },
  upper: { rx0: 37.4, rz0: 43.4, rows: 16, gap: 0.92, rise: 0.56, baseY: 9.9 },
  stageFront: -34,  // the stage deck's front edge (venues3d.js buildConcert)
  fohZ: 15,         // the sound desk, behind the floor
  aisle: 1.6,       // kept clear between the floor and the first tier
};
// Where a block sits on the plans: 'end' by the stage (restricted view), 'side' along the
// floor, 'back' facing the stage. `side` is 'L' or 'R' as the audience faces the stage
// (Left is -x here, the plans' "A" side).
export function inaBlock(s) {
  const pos = s === 0 || s === 9 ? 'end' : s >= 3 && s <= 6 ? 'back' : 'side';
  const t = INA.from + (s + 0.5) * (INA.to - INA.from) / INA.sections;
  return { pos, side: Math.cos(t) < 0 ? 'L' : 'R' };
}
// The standing floor: rows across the hall from the stage front back to the sound desk,
// as wide as the first tier allows less an aisle along it. `zones(x, z)` names each spot's
// pen ({ sec, secName, cat }) or null to leave it clear (a catwalk, the desk).
function inaFloor(seats, zones, step = 0.66) {
  const { cx, cz, p, lower } = INA, e = 2 / p;
  const inside = (x, z) => (Math.abs(x - cx) / (lower.rx0 - INA.aisle)) ** e + (Math.abs(z - cz) / (lower.rz0 - INA.aisle)) ** e < 1;
  const rows = new Map(), counts = new Map();
  for (let z = INA.stageFront + 3.3; z < INA.fohZ - 2.6; z += step) {
    for (const dir of [-1, 1]) {
      for (let x = dir * step / 2; inside(x, z); x += dir * step) {
        const pen = zones(x, z);
        if (!pen) continue;
        const key = `${pen.sec}`;
        if (!rows.has(key)) rows.set(key, { z: null, row: -1 });
        const r = rows.get(key);
        if (r.z !== z) { r.z = z; r.row++; counts.set(key, 0); }
        const num = counts.get(key) + 1; counts.set(key, num);
        const dx = 0 - x, dz = -40 - z, l = Math.hypot(dx, dz);
        pushSeat(seats, { ...pen, standing: true, sx: step, sz: step }, r.row, num, x, 0, z, dx / l, dz / l);
      }
    }
  }
}
// One show's plan on the bowl: `lower(block, row)` and `upper(block, row)` give each seat's
// category id (block 0..9), `floor(x, z)` each standing spot's pen.
function inaArena({ key, label, lower, upper, floor, stage, categories, occupancy, fohZ = INA.fohZ }) {
  const seats = [];
  const common = { cx: INA.cx, cz: INA.cz, p: INA.p, from: INA.from, to: INA.to, sections: INA.sections, spacing: INA.spacing };
  inaFloor(seats, floor);
  bowl(seats, { ...common, ...INA.lower, tier: 1, cat: 'x',
    name: s => ({ code: `${101 + s}`, label: `Block ${101 + s}` }),
    catOf: (mid, row) => lower(Math.round((mid - INA.from) / ((INA.to - INA.from) / INA.sections) - 0.5), row) });
  bowl(seats, { ...common, ...INA.upper, tier: 2, cat: 'x',
    name: s => ({ code: `${201 + s}`, label: `Block ${201 + s}` }),
    catOf: (mid, row) => upper(Math.round((mid - INA.from) / ((INA.to - INA.from) / INA.sections) - 0.5), row) });
  return {
    key,
    kind: 'concert',
    arch: 'ina',
    aoKey: 'concert',
    label,
    event: { title: 'Arena concert', venue: 'Indonesia Arena' },
    focus: [0, 5, -40],
    overview: { pos: [0, 46, 60], target: [0, 0, -10], min: 25, max: 130 },
    hero: { along: 29, look: [0, 6, -40], fov: 56 },
    stage,
    fohZ,
    seatStyle: 'flipup',
    seatColor: '#8a8e94',
    zoneColors: true,
    occupancy,
    categories,
    seats,
  };
}

// 5 Seconds of Summer, 6 Dec 2026, after Chakra Live Asia's plan (5sosjakarta.com; prices
// as reported by Popbela): GA standing on the whole floor, the GA VIP package's pen at its
// front, the sound desk at the back. CAT 1 all round the first tier, with a CAT 1 VIP block
// on each side towards the stage; the VIP Box seats in a ring above it; CAT 2 round the
// upper tier, CAT 3 at its sides by the stage and CAT 4 in the end blocks beside the stage.
function ina5sos() {
  return inaArena({
    key: 'ina-5sos',
    label: 'Indonesia Arena, 5 Seconds of Summer',
    floor: (x, z) => z < INA.stageFront + 7
      ? { sec: 'GAVIP', secName: 'GA VIP', cat: 'gavip' }
      : { sec: x < 0 ? 'GA-L' : 'GA-R', secName: x < 0 ? 'GA Left' : 'GA Right', cat: 'ga' },
    lower: (b, row) => (b === 1 || b === 8) && row < 6 ? 'cat1vip' : 'cat1',
    upper: (b, row) => {
      const { pos } = inaBlock(b);
      if (pos === 'end') return 'cat4';
      if (row < 2) return 'vipbox';
      return b === 1 || b === 8 ? 'cat3' : 'cat2';
    },
    stage: { w: 36, d: 13, barrier: 40 },
    occupancy: { gavip: 0.97, ga: 0.95, cat1vip: 0.9, cat1: 0.9, vipbox: 0.85, cat2: 0.9, cat3: 0.88, cat4: 0.85 },
    categories: [
      { id: 'vipbox', name: "VIP Box 'No.1 Obsession'", code: 'VIP Box', price: 5000000, color: '#c9cbd0', note: 'Seat package with soundcheck and Q&A' },
      { id: 'cat1vip', name: "CAT 1 VIP 'No.1 Obsession'", code: 'CAT 1 VIP', price: 4140000, color: '#7d1d1d', note: 'Numbered seat in CAT 1, with the VIP package' },
      { id: 'gavip', name: "GA VIP 'No.1 Obsession'", code: 'GA VIP', price: 3950000, color: '#c4552a', note: 'Standing at the front of the floor' },
      { id: 'cat1', name: 'CAT 1', price: 2140000, color: '#e2463a' },
      { id: 'ga', name: 'GA', price: 1950000, color: '#ef8a4a', note: 'Standing' },
      { id: 'cat2', name: 'CAT 2', price: 1630000, color: '#8a55b8' },
      { id: 'cat3', name: 'CAT 3', price: 1320000, color: '#e2648e' },
      { id: 'cat4', name: 'CAT 4', price: 910000, color: '#4ab7cf', note: 'Side view by the stage' },
    ],
  });
}

// Boyz II Men + Dewa19 feat. Ari Lasso & Virzha, 9 Dec 2026, after Rajawali Indonesia's
// plan (prices from Loket.com): standing Festival on the floor round a catwalk from the
// stage, the sound desk at the back. In the first tier VIP in the front rows (A on the
// left, B on the right, C facing the stage), Diamond A and B behind it along the sides and
// Platinum at the back; the VIP Box ring above; Silver A and B along the upper sides and
// Gold at the back. Bronze (first tier) and Pearl (upper) in the end blocks by the stage,
// sold as restricted view.
const B2M_CATWALK = { halfW: 1.3, len: 13 };
function inaB2m() {
  const ab = b => (inaBlock(b).side === 'L' ? 'a' : 'b');
  return inaArena({
    key: 'ina-b2m',
    label: 'Indonesia Arena, Boyz II Men + Dewa19',
    floor: (x, z) => {
      if (Math.abs(x) < B2M_CATWALK.halfW + 1.6 && z < INA.stageFront + B2M_CATWALK.len + 1.8) return null;
      return { sec: x < 0 ? 'FES-L' : 'FES-R', secName: x < 0 ? 'Festival Left' : 'Festival Right', cat: 'festival' };
    },
    lower: (b, row) => {
      const { pos } = inaBlock(b);
      if (pos === 'end') return `bronze${ab(b)}`;
      if (row < 6) return pos === 'back' ? 'vipc' : `vip${ab(b)}`;
      return pos === 'back' ? 'platinum' : `diamond${ab(b)}`;
    },
    upper: (b, row) => {
      const { pos } = inaBlock(b);
      if (pos === 'end') return `pearl${ab(b)}`;
      if (row < 2) return pos === 'back' ? 'vipboxc' : `vipbox${ab(b)}`;
      return pos === 'back' ? 'gold' : `silver${ab(b)}`;
    },
    stage: { w: 36, d: 13, barrier: 40, catwalk: { w: B2M_CATWALK.halfW * 2, len: B2M_CATWALK.len } },
    occupancy: { festival: 0.94, vipa: 0.85, vipb: 0.85, vipc: 0.85, diamonda: 0.85, diamondb: 0.85, platinum: 0.85,
      vipboxa: 1, vipboxb: 1, vipboxc: 1, gold: 0.88, silvera: 1, silverb: 1, bronzea: 1, bronzeb: 1, pearla: 1, pearlb: 1 },
    categories: [
      { id: 'vipboxa', name: 'VIP Box A', code: 'VIP Box A', price: 7500000, color: '#e0352b' },
      { id: 'vipboxb', name: 'VIP Box B', code: 'VIP Box B', price: 7500000, color: '#e0352b' },
      { id: 'vipboxc', name: 'VIP Box C', code: 'VIP Box C', price: 7500000, color: '#e0352b' },
      { id: 'vipa', name: 'VIP A', price: 5000000, color: '#8f5bd9' },
      { id: 'vipb', name: 'VIP B', price: 5000000, color: '#8f5bd9' },
      { id: 'vipc', name: 'VIP C', price: 5000000, color: '#8f5bd9' },
      { id: 'diamonda', name: 'Diamond A', price: 3250000, color: '#ee8a2d' },
      { id: 'diamondb', name: 'Diamond B', price: 3250000, color: '#ee8a2d' },
      { id: 'platinum', name: 'Platinum', price: 2500000, color: '#4a7be0' },
      { id: 'festival', name: 'Festival', price: 1750000, color: '#f08cc8', note: 'Standing' },
      { id: 'gold', name: 'Gold', price: 1000000, color: '#c9a24a' },
      { id: 'silvera', name: 'Silver A', price: 750000, color: '#5f9a3a' },
      { id: 'silverb', name: 'Silver B', price: 750000, color: '#5f9a3a' },
      { id: 'bronzea', name: 'Bronze A', price: 500000, color: '#8a5a4a', note: 'Restricted view' },
      { id: 'bronzeb', name: 'Bronze B', price: 500000, color: '#8a5a4a', note: 'Restricted view' },
      { id: 'pearla', name: 'Pearl A', price: 300000, color: '#a9abb0', note: 'Restricted view' },
      { id: 'pearlb', name: 'Pearl B', price: 300000, color: '#a9abb0', note: 'Restricted view' },
    ],
  });
}

// The Script, Man in the Arena Tour 2027, 3 Apr 2027, after Color Asia Live's seat plan
// (thescriptjkt.com; prices from ANTARA, 20 Aug 2026): a catwalk from the stage into the
// floor, Golden Festival standing round it, its Priority tickets (early entry, no barrier
// between them) at the front; Festival behind, round the sound desk. In the first tier
// Diamond VIP in the front rows along the sides and across the far end, Platinum behind it,
// Gold in the two corners; the upper tier Silver, with Bronze in the corners. Red, the end
// blocks beside the stage in both tiers, is sold as restricted view.
const SCRIPT_WALK = { halfW: 2, len: 16 };
const SCRIPT_FOH = 3;
function inaScript() {
  const half = x => (x < 0 ? 'L' : 'R'), name = x => (x < 0 ? 'Left' : 'Right');
  return inaArena({
    key: 'ina-script',
    label: 'Indonesia Arena, The Script',
    floor: (x, z) => {
      if (Math.abs(x) < SCRIPT_WALK.halfW + 3 && z < INA.stageFront + SCRIPT_WALK.len + 2) return null;
      if (Math.abs(x) < 4.6 && Math.abs(z - SCRIPT_FOH) < 3.4) return null;
      if (z < -3.5) return { sec: `GF-${half(x)}`, secName: `Golden Festival ${name(x)}`, cat: z < INA.stageFront + 9 ? 'gfp' : 'gf' };
      return { sec: `FES-${half(x)}`, secName: `Festival ${name(x)}`, cat: 'festival' };
    },
    lower: (b, row) => {
      const { pos } = inaBlock(b);
      if (pos === 'end') return 'red';
      if (b === 3 || b === 6) return 'gold';
      return row < (pos === 'back' ? 4 : 6) ? 'dvip' : 'platinum';
    },
    upper: b => {
      const { pos } = inaBlock(b);
      if (pos === 'end') return 'red';
      return b === 3 || b === 6 ? 'bronze' : 'silver';
    },
    stage: { w: 36, d: 13, barrier: 40, catwalk: { w: SCRIPT_WALK.halfW * 2, len: SCRIPT_WALK.len } },
    fohZ: SCRIPT_FOH,
    occupancy: { gfp: 0.97, gf: 0.95, festival: 0.93, dvip: 0.88, platinum: 0.88, gold: 0.86, silver: 0.86, bronze: 0.84, red: 0.82 },
    categories: [
      { id: 'dvip', name: 'Diamond VIP', price: 2950000, color: '#e33fc8', note: 'Front rows of the first tier; snack and drink included' },
      { id: 'platinum', name: 'Platinum', price: 2100000, color: '#7cc6ec' },
      { id: 'gfp', name: 'Golden Festival Priority', code: 'GF Priority', price: 1850000, color: '#e2671c', note: 'Standing, early entry to the front of Golden Festival' },
      { id: 'gold', name: 'Gold', price: 1650000, color: '#f2d43c', note: 'Wheelchair spaces are in Gold' },
      { id: 'gf', name: 'Golden Festival', price: 1300000, color: '#f08c3c', note: 'Standing round the catwalk' },
      { id: 'silver', name: 'Silver', price: 1250000, color: '#8f9196' },
      { id: 'bronze', name: 'Bronze', price: 1050000, color: '#8a4b27' },
      { id: 'festival', name: 'Festival', price: 950000, color: '#2433c4', note: 'Standing' },
      { id: 'red', name: 'Red', price: 750000, color: '#d23a2c', note: 'Restricted view, beside the stage' },
    ],
  });
}


// ------------------------------------------------------------------ JIS: other shows

// A show's floor on the pitch, from its plan: pens in front of the stage, numbered chairs
// or standing floor, kept off the walkways, the B-stage and the sound desk. `pens` in order
// of priority, each { sec, secName, cat, standing, step, at(d, z) } where d is the distance
// out from the stage's front edge and z across the field (Left +z); the first pen whose `at`
// holds takes the spot. `clear(d, z)` keeps a spot empty.
function jisPitch(seats, pens, clear, { dMax = 96, zMax = 33 } = {}) {
  for (const pen of pens) {
    const sx = pen.standing ? (pen.step || 0.8) : 0.55, sz = pen.standing ? (pen.step || 0.8) : 0.9;
    let row = -1;
    for (let d = 2.4; d < dMax; d += sz) {
      let num = 0, started = false;
      for (let z = zMax; z > -zMax; z -= sx) {
        if (clear(d, z)) continue;
        const owner = pens.find(p => p.at(d, z));
        if (owner !== pen) continue;
        if (!started) { row++; started = true; }
        const x = JIS_STAGE + d, dx = JIS_STAGE - 6 - x, dz = -z, l = Math.hypot(dx, dz);
        pushSeat(seats, { ...pen, sx, sz, ...(pen.standing ? { standing: true } : {}) }, row, ++num, x, 0, z, dx / l, dz / l);
      }
    }
  }
}
// Distance from (d, z) to a walkway from (d0, z0) to (d1, z1).
const segDist = (d, z, [d0, z0, d1, z1]) => {
  const vx = d1 - d0, vz = z1 - z0, t = Math.max(0, Math.min(1, ((d - d0) * vx + (z - z0) * vz) / (vx * vx + vz * vz)));
  return Math.hypot(d - (d0 + vx * t), z - (z0 + vz * t));
};
// The stage's walkways in its own frame (x across = -z on the field, z out = d).
const toThrust = ([d0, z0, d1, z1], w) => ({ x0: -z0, z0: d0, x1: -z1, z1: d1, w });

function jisShow({ key, label, zone, pens, clear, pitch, stage, foh, towers, hero = 46, categories, occupancy }) {
  const seats = [];
  jisBowl(seats, zone);
  jisPitch(seats, pens, clear, pitch);
  return {
    key,
    kind: 'stadium',
    arch: 'jis',
    show: 'end',
    stageX: JIS_STAGE,
    foh: [JIS_STAGE + foh, 0],
    ...(towers ? { towers } : {}),
    tiers: JIS,
    stage,
    label,
    event: { title: 'Stadium concert', venue: 'Jakarta International Stadium' },
    focus: [JIS_STAGE - 10, 7, 0],
    overview: { pos: [100, 130, 160], target: [-6, 0, 0], min: 50, max: 320 },
    hero: { along: hero, look: [JIS_STAGE - 10, 10, 0], fov: 54 },
    seatStyle: 'shell',
    seatColor: '#c8202f',
    zoneColors: true,
    occupancy,
    categories,
    seats,
  };
}
const ab = (block, blocks) => (block >= blocks / 2 ? 'a' : 'b');   // A on the left (+z) as on the plans

// BIGBANG 2026-2027 World Tour <XX : COSMOS>, 16 and 17 Jan 2027, after the plan on
// bigbanginjakarta.com (PK Entertainment, AEG Presents Asia, Sound Rhythm): a V of two
// runways from the stage's corners meeting a spine down the middle at a diamond-shaped tip,
// the Ultimate VIP standing pens the two triangles inside the V, Diamond VIP chairs round
// it and Gold VIP chairs behind with the sound desk; the first tier CAT 2 with
// CAT 1 A/B along the sides by the stage and CAT 6 A/B (restricted view) at its stage ends;
// the middle tier CAT 3; the upper tier CAT 4, with CAT 5 A/B along its sides by the stage
// and CAT 7 A/B (restricted view) at its stage ends.
const BB_ARMS = [[0, 15, 17, 0], [0, -15, 17, 0]];   // the V's two arms: (d, z) to (d, z), meeting 17 m out
const BB_SPINE = [0, 0, 17, 0];
const BB_TIP = { d: 18.5, r: 3.6 };   // the diamond at the V's point: centre and half-diagonal
const BB_FOH = 56;
function jisBigbang() {
  const onX = (d, z, m) => BB_ARMS.some(a => segDist(d, z, a) < 1.6 + m) || segDist(d, z, BB_SPINE) < 1.1 + m
    || Math.abs(d - BB_TIP.d) + Math.abs(z) < BB_TIP.r + m * 1.4;
  return jisShow({
    key: 'jis-bigbang',
    label: 'Jakarta International Stadium, BIGBANG',
    zone: ({ tier, block, blocks }) => {
      const fromEnd = Math.min(block, blocks - 1 - block), side = ab(block, blocks);
      if (tier === 1) return fromEnd === 0 ? `cat6${side}` : fromEnd <= 2 ? `cat1${side}` : 'cat2';
      if (tier === 2) return 'cat3';
      return fromEnd === 0 ? `cat7${side}` : fromEnd <= 3 ? `cat5${side}` : 'cat4';
    },
    pens: [
      { sec: 'UVIP-A', secName: 'Ultimate VIP A', cat: 'uvip', standing: true, step: 0.75, at: (d, z) => z > 0 && d < 16 && Math.abs(z) < (17 - d) * 15 / 17 },
      { sec: 'UVIP-B', secName: 'Ultimate VIP B', cat: 'uvip', standing: true, step: 0.75, at: (d, z) => z < 0 && d < 16 && Math.abs(z) < (17 - d) * 15 / 17 },
      { sec: 'DVIP-A', secName: 'Diamond VIP Left', cat: 'dvip', at: (d, z) => z >= 0 && d < 46 && Math.abs(z) < 29 },
      { sec: 'DVIP-B', secName: 'Diamond VIP Right', cat: 'dvip', at: (d, z) => z < 0 && d < 46 && Math.abs(z) < 29 },
      { sec: 'GVIP-A', secName: 'Gold VIP Left', cat: 'gvip', at: (d, z) => z >= 0 && d >= 47.5 && d < 90 && Math.abs(z) < 29 },
      { sec: 'GVIP-B', secName: 'Gold VIP Right', cat: 'gvip', at: (d, z) => z < 0 && d >= 47.5 && d < 90 && Math.abs(z) < 29 },
    ],
    clear: (d, z) => onX(d, z, 0.4) || (Math.abs(d - BB_FOH) < 4.2 && Math.abs(z) < 5) || Math.abs(z) < 0.9 && d > 34,
    stage: {
      thrust: [...BB_ARMS.map(a => toThrust(a, 3.2)), toThrust(BB_SPINE, 2.2)],
      bstage: [{ x: 0, z: BB_TIP.d, w: BB_TIP.r * Math.SQRT2, d: BB_TIP.r * Math.SQRT2, rot: Math.PI / 4 }],
    },
    foh: BB_FOH,
    occupancy: { uvip: 0.97, dvip: 0.92, gvip: 0.9, cat1a: 0.9, cat1b: 0.9, cat2: 0.9, cat3: 0.9, cat4: 0.88, cat5a: 0.88, cat5b: 0.88, cat6a: 0.85, cat6b: 0.85, cat7a: 0.85, cat7b: 0.85 },
    categories: [
      { id: 'uvip', name: 'Ultimate VIP', price: 6500000, color: '#e8392f', note: 'Standing, inside the X' },
      { id: 'dvip', name: 'Diamond VIP', price: 6000000, color: '#f08fc9', note: 'Numbered chairs on the floor round the X' },
      { id: 'gvip', name: 'Gold VIP', price: 5500000, color: '#f0943a', note: 'Numbered chairs on the floor, by the sound desk' },
      { id: 'cat1a', name: 'CAT 1 A', price: 4750000, color: '#ec7a72' },
      { id: 'cat1b', name: 'CAT 1 B', price: 4750000, color: '#ec7a72' },
      { id: 'cat2', name: 'CAT 2', price: 3750000, color: '#3f5fd6' },
      { id: 'cat3', name: 'CAT 3', price: 2850000, color: '#f2d24a' },
      { id: 'cat4', name: 'CAT 4', price: 2550000, color: '#72e08a' },
      { id: 'cat5a', name: 'CAT 5 A', price: 2250000, color: '#8b35c9' },
      { id: 'cat5b', name: 'CAT 5 B', price: 2250000, color: '#8b35c9' },
      { id: 'cat6a', name: 'CAT 6 A', price: 1850000, color: '#e33fe0', note: 'Restricted view' },
      { id: 'cat6b', name: 'CAT 6 B', price: 1850000, color: '#e33fe0', note: 'Restricted view' },
      { id: 'cat7a', name: 'CAT 7 A', price: 1550000, color: '#5fb7ec', note: 'Restricted view' },
      { id: 'cat7b', name: 'CAT 7 B', price: 1550000, color: '#5fb7ec', note: 'Restricted view' },
    ],
  });
}

// Maroon 5 Asia 2027, 5 Feb 2027, after TEM Presents and Live Nation's seat map on
// maroon5jakarta2027.com. The show moved from JIS to Indonesia Arena in December 2026, prices
// unchanged. Festival is free standing on the floor round a runway from the stage, back to the
// sound desk. In the first tier CAT 1 faces the stage across the far end, CAT 2 runs along
// both sides, and the end blocks by the stage are CAT 4 A/B in their front rows and CAT 6 A/B
// behind (restricted view). In the upper tier CAT 3 takes the lower rows and CAT 5 the upper
// rows all round, with CAT 7 A/B in the end blocks by the stage (restricted view).
const M5_WALK = { halfW: 2, len: 15 };
function inaMaroon5() {
  const half = x => (x < 0 ? 'L' : 'R'), name = x => (x < 0 ? 'Left' : 'Right');
  // The plan's A blocks are on the left as the audience faces the stage.
  const ab = b => (inaBlock(b).side === 'L' ? 'a' : 'b');
  return inaArena({
    key: 'ina-maroon5',
    label: 'Indonesia Arena, Maroon 5',
    floor: (x, z) => {
      if (Math.abs(x) < M5_WALK.halfW + 2.6 && z < INA.stageFront + M5_WALK.len + 2) return null;
      if (Math.abs(x) < 4.6 && Math.abs(z - INA.fohZ) < 3.4) return null;
      return { sec: `FES-${half(x)}`, secName: `Festival ${name(x)}`, cat: 'festival' };
    },
    lower: (b, row) => {
      const { pos } = inaBlock(b);
      if (pos === 'end') return row < 5 ? `cat4${ab(b)}` : `cat6${ab(b)}`;
      return pos === 'back' ? 'cat1' : 'cat2';
    },
    upper: (b, row) => {
      if (inaBlock(b).pos === 'end') return `cat7${ab(b)}`;
      return row < 7 ? 'cat3' : 'cat5';
    },
    stage: { w: 36, d: 13, barrier: 40, catwalk: { w: M5_WALK.halfW * 2, len: M5_WALK.len } },
    occupancy: { festival: 0.94, cat1: 0.9, cat2: 0.9, cat3: 0.9, cat4a: 0.85, cat4b: 0.85, cat5: 0.88, cat6a: 0.85, cat6b: 0.85, cat7a: 0.85, cat7b: 0.85 },
    categories: [
      { id: 'festival', name: 'Festival', price: 2750000, color: '#dfe3e6', note: 'Free standing; the Early Entry Package (Rp 4.9M) is a Festival ticket with early entry' },
      { id: 'cat1', name: 'CAT 1', price: 3500000, color: '#9b97a8' },
      { id: 'cat2', name: 'CAT 2', price: 2550000, color: '#6fd64a' },
      { id: 'cat3', name: 'CAT 3', price: 2250000, color: '#e83ce0' },
      { id: 'cat4a', name: 'CAT 4 A', price: 2050000, color: '#f08a3a', note: 'Restricted view' },
      { id: 'cat4b', name: 'CAT 4 B', price: 2050000, color: '#f08a3a', note: 'Restricted view' },
      { id: 'cat5', name: 'CAT 5', price: 1850000, color: '#2a3fe0' },
      { id: 'cat6a', name: 'CAT 6 A', price: 1450000, color: '#6fe9ea', note: 'Restricted view' },
      { id: 'cat6b', name: 'CAT 6 B', price: 1450000, color: '#6fe9ea', note: 'Restricted view' },
      { id: 'cat7a', name: 'CAT 7 A', price: 1250000, color: '#f2ef4a', note: 'Restricted view' },
      { id: 'cat7b', name: 'CAT 7 B', price: 1250000, color: '#f2ef4a', note: 'Restricted view' },
    ],
  });
}

// ENHYPEN World Tour 'BLOOD SAGA' in Jakarta, 23 Jan 2027, after PK Entertainment's official
// seat map (instagram.com/p/DafTw5SGYtT): a runway from the stage to a crossbar walkway right
// across the floor, VIP A (left) and VIP B (right) standing either side of the runway in
// front of it; CAT 1 numbered chairs on the floor behind the crossbar, back past the delay
// towers; the sound desk at the back of the floor with CAT 2 C chairs in the two corners
// beside it. In the first tier CAT 2 A (left) and B (right) along the sides from the stage,
// CAT 3 round the far end; the middle tier all CAT 4. The upper tier is sold only from
// midfield back: CAT 7 A/B, then CAT 6 A/B along the sides, CAT 5 round the far end.
// The plan is a sketch; the floor's pens are laid out to its proportions on the real pitch.
// The walkway as the plan draws it: the runway out of the middle of the stage's front, a
// hexagonal hub where it meets the crossbar, the hub's point towards CAT 1, and a diamond at
// each end of the crossbar.
const EN_RUNWAY = [0, 0, 28, 0];
const EN_BAR = [34, 31, 34, -31];
const EN_HUB = { d: 37, halfW: 8, halfD: 5.5 };
const EN_TIP = 3;   // half the width of the diamond at each end of the crossbar
const EN_FOH = 92;
const EN_TOWERS = [[58, 34], [58, -34], [97, 16.5], [97, -16.5]];
// A VIP standing spot that the wider runway took (the end of its row, by the runway) opens on
// the last spot left in that row.
function enhypenLegacy(id, venue) {
  const m = /^(VIP-[AB]-[A-Z]+)(\d+)$/.exec(id);
  if (!m) return null;
  let best = null;
  for (const s of venue.seats) {
    if (!s.id.startsWith(m[1]) || !/^\d+$/.test(s.id.slice(m[1].length))) continue;
    if (!best || s.num > best.num) best = s;
  }
  return best && best.num < +m[2] ? best.id : null;
}
function jisEnhypen() {
  const side = z => (z > 0 ? 'a' : 'b');
  return { ...jisEnhypenShow(side), legacy: enhypenLegacy };
}
function jisEnhypenShow(side) {
  return jisShow({
    key: 'jis-enhypen',
    label: 'Jakarta International Stadium, ENHYPEN',
    zone: ({ tier, x, z }) => {
      if (tier === 1) return x < 34 ? `cat2${side(z)}` : 'cat3';
      if (tier === 2) return 'cat4';
      if (x < 6) return null;   // the upper tier's stage half: not on sale
      return x < 28 ? `cat7${side(z)}` : x < 62 ? `cat6${side(z)}` : 'cat5';
    },
    pens: [
      { sec: 'VIP-A', secName: 'VIP A', cat: 'vipa', standing: true, step: 0.75, at: (d, z) => z > 0 && d < 31 && z < 38 },
      { sec: 'VIP-B', secName: 'VIP B', cat: 'vipb', standing: true, step: 0.75, at: (d, z) => z < 0 && d < 31 && z > -38 },
      { sec: 'CAT1-L', secName: 'CAT 1 Left', cat: 'cat1', at: (d, z) => z >= 0 && d >= 38 && d < 87 && z < 38 },
      { sec: 'CAT1-R', secName: 'CAT 1 Right', cat: 'cat1', at: (d, z) => z < 0 && d >= 38 && d < 87 && z > -38 },
      { sec: 'CAT2C-L', secName: 'CAT 2 C Left', cat: 'cat2c', at: (d, z) => d >= 88.5 && d < 100 && z >= 21 && z < 36 },
      { sec: 'CAT2C-R', secName: 'CAT 2 C Right', cat: 'cat2c', at: (d, z) => d >= 88.5 && d < 100 && z <= -21 && z > -36 },
    ],
    clear: (d, z) => segDist(d, z, EN_RUNWAY) < 3.7 || segDist(d, z, EN_BAR) < 3.4
      || [1, -1].some(s => Math.abs(d - EN_BAR[0]) + Math.abs(z - s * EN_BAR[1]) < EN_TIP + 0.9)
      || (Math.abs(d - EN_HUB.d) < EN_HUB.halfD + 1.6 && Math.abs(z) < EN_HUB.halfW + 1.6)
      || (Math.abs(d - EN_FOH) < 6.2 && Math.abs(z) < 7.4)
      || EN_TOWERS.some(([td, tz]) => Math.abs(d - td) < 2.6 && Math.abs(z - tz) < 2.6)
      || (Math.abs(z) > 28 && d > 51 && d < 65)        // beside the front delay towers, as on the plan
      || (Math.abs(d - 67.5) < 1.3 && Math.abs(z) < 27) // the cross aisle through CAT 1
      || (Math.abs(z) < 0.8 && d > 38),
    pitch: { dMax: 100, zMax: 38 },
    stage: { thrust: [toThrust(EN_RUNWAY, 4.4), toThrust(EN_BAR, 3.6)], barrier: 78,
      bstage: [{ x: 0, z: EN_HUB.d, w: EN_HUB.halfW * 2, d: EN_HUB.halfD * 2, sides: 6 },
        ...[1, -1].map(s => ({ x: s * EN_BAR[1], z: EN_BAR[0], w: EN_TIP * 2, d: EN_TIP * 2, sides: 4 }))] },
    foh: EN_FOH,
    towers: EN_TOWERS,
    hero: 57,   // the first rows of CAT 1, just behind the walkway's hub
    occupancy: { vipa: 0.97, vipb: 0.97, cat1: 0.92, cat2a: 0.9, cat2b: 0.9, cat2c: 0.9, cat3: 0.9, cat4: 0.88, cat5: 0.86, cat6a: 0.85, cat6b: 0.85, cat7a: 0.85, cat7b: 0.85 },
    categories: [
      { id: 'vipa', name: 'VIP A', price: 3650000, color: '#e8432f', note: 'Standing, left of the runway; soundcheck and VIP gift' },
      { id: 'vipb', name: 'VIP B', price: 3650000, color: '#e8432f', note: 'Standing, right of the runway; soundcheck and VIP gift' },
      { id: 'cat1', name: 'CAT 1', price: 3450000, color: '#e83ccf', note: 'Numbered chairs on the floor, behind the crossbar' },
      { id: 'cat2a', name: 'CAT 2 A', price: 3250000, color: '#efa53a' },
      { id: 'cat2b', name: 'CAT 2 B', price: 3250000, color: '#efa53a' },
      { id: 'cat2c', name: 'CAT 2 C', price: 3250000, color: '#efa53a', note: 'Numbered chairs on the floor, beside the sound desk' },
      { id: 'cat3', name: 'CAT 3', price: 2950000, color: '#2a49e6' },
      { id: 'cat4', name: 'CAT 4', price: 2750000, color: '#f5ea4a' },
      { id: 'cat5', name: 'CAT 5', price: 2250000, color: '#5fd24a' },
      { id: 'cat6a', name: 'CAT 6 A', price: 1850000, color: '#7a1fd6' },
      { id: 'cat6b', name: 'CAT 6 B', price: 1850000, color: '#7a1fd6' },
      { id: 'cat7a', name: 'CAT 7 A', price: 1450000, color: '#8ec5f2' },
      { id: 'cat7b', name: 'CAT 7 B', price: 1450000, color: '#8ec5f2' },
    ],
  });
}


// ------------------------------------------------------------------ GBK's smaller halls

// Istora, Tennis Indoor and Basket Hall: rectangular halls whose stands run straight along
// the floor and round its corners, modelled as a squared-off bowl (a superellipse, p small)
// in the concert template's frame: the stage at -z facing +z, x across, the audience's Left
// at -x (the plans' "A" side). `hall.tiers` are the stands' tiers, `hall.segments` the angle
// ranges that have seats (0 is the right side, 90 the back), and buildConcert draws the
// room, the stage and the tier fronts from them. The promoters sell by category; blocks,
// rows and numbers inside a category are our estimate (row A at the front of each block,
// seat 1 at its left end as the row faces the floor).

// One stand: the tier's rows between angles t0 and t1, cut into `blocks` blocks of equal
// length, each block's rows split from the front back into `parts` (a category each, its
// own rows A up): { code, name, cat, rows }.
function hallStand(seats, hall, tier, t0, t1, blocks, parts) {
  const T = hall.tiers[tier];
  const cuts = evenCuts(T.rx0, T.rz0, hall.p, t0, t1, blocks);
  for (let b = 0; b < blocks; b++) {
    // Blocks number from the audience's left as they face the floor, so from the t1 end.
    const n = blocks - b;
    let i = 0;
    for (const part of parts) {
      arcRows(seats, { cx: hall.cx, cz: hall.cz, p: hall.p, t0: cuts[b], t1: cuts[b + 1], trim: 1.1, reverse: true,
        rx0: T.rx0 + i * T.gap, rz0: T.rz0 + i * T.gap, gap: T.gap, rows: part.rows, rise: T.rise, baseY: T.baseY + i * T.rise,
        spacing: 0.52, tier: tier + 1, sec: `${part.code}${blocks > 1 ? `-${n}` : ''}`, secName: `${part.name}${blocks > 1 ? `, block ${n}` : ''}`, cat: part.cat });
      i += part.rows;
    }
  }
}
// The floor between the stage's barrier and `back`, inside the first row less an aisle:
// `zones(x, z)` names each spot's pen ({ sec, secName, cat, standing }) or null to keep it
// clear. Standing spots 0.66 m apart; chairs 0.52 m across, rows 0.9 m apart.
function hallFloor(seats, hall, back, zones) {
  const T = hall.tiers[0], e = 2 / hall.p, front = hall.stage.front + 3.2;
  const inside = (x, z) => (Math.abs(x - hall.cx) / (T.rx0 - 2)) ** e + (Math.abs(z - hall.cz) / (T.rz0 - 2)) ** e < 1;
  const rows = new Map();
  for (const standing of [true, false]) {
    const sx = standing ? 0.66 : 0.52, sz = standing ? 0.66 : 0.9;
    for (let z = front; z < back; z += sz) {
      for (const dir of [-1, 1]) {
        for (let x = dir * sx / 2; inside(x, z) && Math.abs(x) < T.rx0; x += dir * sx) {
          const pen = zones(x, z);
          if (!pen || !!pen.standing !== standing) continue;
          const r = rows.get(pen.sec) || { z: null, row: -1, num: 0 };
          if (r.z !== z) { r.z = z; r.row++; r.num = 0; }
          rows.set(pen.sec, r);
          const dx = 0 - x, dz = hall.stage.front - 6 - z, l = Math.hypot(dx, dz);
          pushSeat(seats, { ...pen, sx, sz }, r.row, ++r.num, x, 0, z, dx / l, dz / l);
        }
      }
    }
  }
  // Number each row from its left end: the loop above went out from the middle.
  const bySecRow = new Map();
  for (const s of seats) if (!s.tier) {
    const k = `${s.sec}|${s.row}`;
    if (!bySecRow.has(k)) bySecRow.set(k, []);
    bySecRow.get(k).push(s);
  }
  for (const list of bySecRow.values()) {
    list.sort((a, b) => a.x - b.x);
    list.forEach((s, i) => { s.num = i + 1; s.id = `${s.sec}-${s.row}${s.num}`; });
  }
}
function hallShow({ key, label, venueName, hall, fohZ, categories, occupancy, seats, view }) {
  return {
    key,
    kind: 'concert',
    arch: 'hall',
    hall,
    label,
    event: { title: 'Hall concert', venue: venueName },
    focus: [0, 4, hall.stage.front - 6],
    overview: view.overview,
    hero: view.hero,
    stage: hall.stage,
    fohZ,
    seatStyle: 'flipup',
    seatColor: '#8a8e94',
    zoneColors: true,
    occupancy,
    categories,
    seats,
  };
}

// N.Flying LIVE '&CON5: into REM', 10 Jan 2027, after the seat plan by Karalas Live and FNC
// (tickets on Loket.com): Cockpit A and B standing at the front of the floor, Runway A and
// B behind with no barrier between them, a barrier down the middle and the sound desk at
// the back. Stands along the two sides only, each in three bands from the floor up:
// Cloud 9, Skyline, Horizon (A on the left, B on the right). Basket Hall seats 2,920 for
// basketball (Petra Christian University's survey of the hall).
const BASKET = {
  cx: 0, cz: 0, p: 0.22,
  tiers: [{ rx0: 13, rz0: 21, rows: 19, gap: 0.85, rise: 0.44, baseY: 1.1 }],
  stage: { w: 22, front: -14, h: 1.5, barrier: 22 },
  room: { W: 66, D: 62, H: 20, CZ: 3 },
};
BASKET.segments = [[deg(-8), deg(42)], [deg(138), deg(188)]];
function basketNflying() {
  const hall = BASKET, seats = [];
  for (const [t0, t1, side] of [[...hall.segments[1], 'A'], [...hall.segments[0], 'B']]) {
    hallStand(seats, hall, 0, t0, t1, 3, [
      { code: `C9${side}`, name: `Cloud 9 ${side}`, cat: `cloud9${side.toLowerCase()}`, rows: 6 },
      { code: `SKY${side}`, name: `Skyline ${side}`, cat: `skyline${side.toLowerCase()}`, rows: 6 },
      { code: `HOR${side}`, name: `Horizon ${side}`, cat: `horizon${side.toLowerCase()}`, rows: 7 },
    ]);
  }
  const FOH = { z: 15.6, halfW: 3.2, halfD: 2.6 };
  hallFloor(seats, hall, 19.5, (x, z) => {
    if (Math.abs(x) < 0.6) return null;   // the barrier down the middle
    if (Math.abs(x) < FOH.halfW + 1 && Math.abs(z - FOH.z) < FOH.halfD + 1) return null;
    const side = x < 0 ? 'A' : 'B', cockpit = z < -1.2;
    return { sec: `${cockpit ? 'CP' : 'RW'}-${side}`, secName: `${cockpit ? 'Cockpit' : 'Runway'} ${side}`, cat: `${cockpit ? 'cockpit' : 'runway'}${side.toLowerCase()}`, standing: true };
  });
  return hallShow({
    key: 'basket-nflying', label: 'Basket Hall GBK, N.Flying', venueName: 'Basket Hall GBK', hall, fohZ: FOH.z, seats,
    view: { overview: { pos: [0, 34, 40], target: [0, 0, -2], min: 15, max: 90 }, hero: { along: 16, look: [0, 4, -18], fov: 58 } },
    occupancy: { cockpita: 0.97, cockpitb: 0.97, runwaya: 0.95, runwayb: 0.95, cloud9a: 0.9, cloud9b: 0.9, skylinea: 0.88, skylineb: 0.88, horizona: 0.86, horizonb: 0.86 },
    categories: [
      { id: 'cockpita', name: 'Cockpit A', price: 3400000, color: '#4aa6e6', note: 'Standing at the front, left of the barrier' },
      { id: 'cockpitb', name: 'Cockpit B', price: 3400000, color: '#4aa6e6', note: 'Standing at the front, right of the barrier' },
      { id: 'cloud9a', name: 'Cloud 9 A', price: 3400000, color: '#4fbf3a' },
      { id: 'cloud9b', name: 'Cloud 9 B', price: 3400000, color: '#4fbf3a' },
      { id: 'runwaya', name: 'Runway A', price: 3000000, color: '#ef7a3a', note: 'Standing behind Cockpit A, no barrier between them' },
      { id: 'runwayb', name: 'Runway B', price: 3000000, color: '#ef7a3a', note: 'Standing behind Cockpit B, no barrier between them' },
      { id: 'skylinea', name: 'Skyline A', price: 2500000, color: '#f2cf3a' },
      { id: 'skylineb', name: 'Skyline B', price: 2500000, color: '#f2cf3a' },
      { id: 'horizona', name: 'Horizon A', price: 1400000, color: '#c9cbd0' },
      { id: 'horizonb', name: 'Horizon B', price: 1400000, color: '#c9cbd0' },
    ],
  });
}

// M2M Two Tour, 10 Apr 2027, after Akselerasi Entertainment's plan: CAT 1 and CAT 2 free
// standing on the floor, CAT 1 at the front, the sound desk at the back of CAT 2; CAT 3
// numbered seats in the stand facing the stage, round its corners; CAT 4 A (left) and 4 B
// (right) numbered seats along the sides. Tennis Indoor seats 3,954 after its 2018 rebuild
// (Ministry of Public Works, via setkab.go.id); the stand behind the stage is closed.
const TENNIS = {
  cx: 0, cz: 0, p: 0.22,
  tiers: [{ rx0: 14, rz0: 22, rows: 16, gap: 0.85, rise: 0.45, baseY: 1.1 }],
  stage: { w: 20, front: -12, h: 1.5, barrier: 24 },
  room: { W: 60, D: 64, H: 22, CZ: 5 },
};
TENNIS.segments = [[deg(-10), deg(30)], [deg(30), deg(150)], [deg(150), deg(190)]];
function tennisM2m() {
  const hall = TENNIS, seats = [];
  hallStand(seats, hall, 0, ...hall.segments[2], 3, [{ code: '4A', name: 'CAT 4 A', cat: 'cat4a', rows: 16 }]);
  hallStand(seats, hall, 0, ...hall.segments[1], 5, [{ code: '3', name: 'CAT 3', cat: 'cat3', rows: 16 }]);
  hallStand(seats, hall, 0, ...hall.segments[0], 3, [{ code: '4B', name: 'CAT 4 B', cat: 'cat4b', rows: 16 }]);
  const FOH = { z: 16.5, halfW: 3, halfD: 2.4 };
  hallFloor(seats, hall, 20.5, (x, z) => {
    if (Math.abs(x) < FOH.halfW + 1 && Math.abs(z - FOH.z) < FOH.halfD + 1) return null;
    const half = x < 0 ? 'L' : 'R', name = x < 0 ? 'Left' : 'Right', front = z < 0.5;
    return { sec: `${front ? 'C1' : 'C2'}-${half}`, secName: `CAT ${front ? 1 : 2} ${name}`, cat: front ? 'cat1' : 'cat2', standing: true };
  });
  return hallShow({
    key: 'tennis-m2m', label: 'Tennis Indoor GBK, M2M', venueName: 'Tennis Indoor GBK', hall, fohZ: FOH.z, seats,
    view: { overview: { pos: [0, 36, 46], target: [0, 0, 2], min: 15, max: 100 }, hero: { along: 18, look: [0, 4, -16], fov: 58 } },
    occupancy: { cat1: 0.97, cat2: 0.94, cat3: 0.9, cat4a: 0.88, cat4b: 0.88 },
    categories: [
      { id: 'cat3', name: 'CAT 3', price: 2250000, color: '#ef9a4a', note: 'Numbered seats facing the stage' },
      { id: 'cat1', name: 'CAT 1', price: 1850000, color: '#5a2c8c', note: 'Free standing at the front' },
      { id: 'cat4a', name: 'CAT 4 A', price: 1650000, color: '#d9472f' },
      { id: 'cat4b', name: 'CAT 4 B', price: 1650000, color: '#d9472f' },
      { id: 'cat2', name: 'CAT 2', price: 1250000, color: '#de3f97', note: 'Free standing, round the sound desk' },
    ],
  });
}

// Nancy Ajram Live in Jakarta, 30 Jan 2027, after the promoter's plan (prices as published on
// indonesia.travel): Festival standing from the stage back to the sound desk, VIP numbered
// chairs on the floor behind it, Diamond the stand facing the stage, Platinum the first tier
// and Gold the second along both sides. Istora seats 7,166 since its 2018 renovation;
// the stand behind the stage is closed.
const ISTORA_HALL = {
  cx: 0, cz: 0, p: 0.22,
  tiers: [
    { rx0: 17, rz0: 26, rows: 11, gap: 0.85, rise: 0.42, baseY: 1.2 },
    { rx0: 27.8, rz0: 36.8, rows: 9, gap: 0.88, rise: 0.56, baseY: 7.2 },
  ],
  stage: { w: 24, front: -14, h: 1.6, barrier: 26 },
  room: { W: 80, D: 84, H: 26, CZ: 7 },
};
ISTORA_HALL.segments = [[deg(-12), deg(66)], [deg(66), deg(114)], [deg(114), deg(192)]];
function istoraNancy() {
  const hall = ISTORA_HALL, seats = [];
  const [right, back, left] = hall.segments;
  const [lo, up] = hall.tiers;
  hallStand(seats, hall, 0, ...left, 4, [{ code: 'PL-L', name: 'Platinum Left', cat: 'platinum', rows: lo.rows }]);
  hallStand(seats, hall, 1, ...left, 4, [{ code: 'GD-L', name: 'Gold Left', cat: 'gold', rows: up.rows }]);
  hallStand(seats, hall, 0, ...back, 2, [{ code: 'DM-1', name: 'Diamond Lower', cat: 'diamond', rows: lo.rows }]);
  hallStand(seats, hall, 1, ...back, 2, [{ code: 'DM-2', name: 'Diamond Upper', cat: 'diamond', rows: up.rows }]);
  hallStand(seats, hall, 0, ...right, 4, [{ code: 'PL-R', name: 'Platinum Right', cat: 'platinum', rows: lo.rows }]);
  hallStand(seats, hall, 1, ...right, 4, [{ code: 'GD-R', name: 'Gold Right', cat: 'gold', rows: up.rows }]);
  const FOH = { z: 9.5, halfW: 3.4, halfD: 2.6 };
  hallFloor(seats, hall, 24, (x, z) => {
    if (Math.abs(x) < FOH.halfW + 1 && Math.abs(z - FOH.z) < FOH.halfD + 1) return null;
    const half = x < 0 ? 'L' : 'R', name = x < 0 ? 'Left' : 'Right';
    if (z < 12.6) return { sec: `FES-${half}`, secName: `Festival ${name}`, cat: 'festival', standing: true };
    if (z < 13.8 || Math.abs(x) < 0.7) return null;   // the cross aisle, and the aisle down the middle
    return { sec: `VIP-${half}`, secName: `VIP ${name}`, cat: 'vip' };
  });
  return hallShow({
    key: 'istora-nancy', label: 'Istora Senayan, Nancy Ajram', venueName: 'Istora Senayan', hall, fohZ: FOH.z, seats,
    view: { overview: { pos: [0, 44, 58], target: [0, 0, 4], min: 18, max: 120 }, hero: { along: 22, look: [0, 5, -20], fov: 58 } },
    occupancy: { vip: 0.9, diamond: 0.88, festival: 0.95, platinum: 0.88, gold: 0.86 },
    categories: [
      { id: 'vip', name: 'VIP', price: 5000000, color: '#2d4fc4', note: 'Numbered chairs on the floor, behind the sound desk' },
      { id: 'diamond', name: 'Diamond', price: 3250000, color: '#c9302c', note: 'Numbered seats in the stand facing the stage' },
      { id: 'festival', name: 'Festival', price: 1500000, color: '#2f9e8f', note: 'Standing' },
      { id: 'platinum', name: 'Platinum', price: 1250000, color: '#8e5bc4', note: 'Numbered seats, first tier along the sides' },
      { id: 'gold', name: 'Gold', price: 1000000, color: '#e8762c', note: 'Numbered seats, second tier along the sides' },
    ],
  });
}


// BOYNEXTDOOR TOUR 'KNOCK ON Vol.2' in Jakarta, 5 Dec 2026, after PK Entertainment's seat plan
// (on the tiket.com listing): a runway from the stage down the middle of the floor; ONEDOOR
// VIP A (left) and B (right) standing either side of it at the front, ORANGE A and B standing
// behind them up to the sound desk, PINK A and B standing in a strip along each side wall;
// CAT 1 and CAT 2 numbered seats on a raked stand across the back, CAT 1 in front. ICE BSD
// Hall 5–6 is a flat exhibition hall: the stand is the promoter's temporary riser.
const ICE_HALL = {
  cx: 0, cz: 0, p: 0.16,
  tiers: [{ rx0: 21, rz0: 21, rows: 22, gap: 0.85, rise: 0.38, baseY: 0.6 }],
  stage: { w: 22, front: -15, h: 1.6, barrier: 24, catwalk: { w: 2.6, len: 15 } },
  room: { W: 72, D: 76, H: 18, CZ: 4 },
};
ICE_HALL.segments = [[deg(60), deg(120)]];
function iceBoynextdoor() {
  const hall = ICE_HALL, seats = [];
  hallStand(seats, hall, 0, ...hall.segments[0], 3, [
    { code: 'C1', name: 'CAT 1', cat: 'cat1', rows: 11 },
    { code: 'C2', name: 'CAT 2', cat: 'cat2', rows: 11 },
  ]);
  const FOH = { z: 13.5, halfW: 3, halfD: 2.2 };
  hallFloor(seats, hall, 17.5, (x, z) => {
    if (Math.abs(x) < FOH.halfW + 1 && Math.abs(z - FOH.z) < FOH.halfD + 1) return null;
    if (Math.abs(x) < 2.2 && z < hall.stage.front + hall.stage.catwalk.len + 1.2) return null;   // the runway
    const side = x < 0 ? 'A' : 'B';
    if (Math.abs(x) > 15) return z > -12 && z < 13 ? { sec: `PK-${side}`, secName: `PINK ${side}`, cat: `pink${side.toLowerCase()}`, standing: true } : null;
    if (Math.abs(x) > 14) return null;   // the barrier between the pens and the pink strips
    if (z < -3.5) return { sec: `VIP-${side}`, secName: `ONEDOOR VIP ${side}`, cat: `vip${side.toLowerCase()}`, standing: true };
    if (z < -2.5) return null;           // the barrier between VIP and ORANGE
    return { sec: `OR-${side}`, secName: `ORANGE ${side}`, cat: `orange${side.toLowerCase()}`, standing: true };
  });
  return hallShow({
    key: 'ice-boynextdoor', label: 'ICE BSD City Hall 5–6, BOYNEXTDOOR', venueName: 'ICE BSD City', hall, fohZ: FOH.z, seats,
    view: { overview: { pos: [0, 40, 50], target: [0, 0, 2], min: 15, max: 110 }, hero: { along: 20, look: [0, 4, -18], fov: 58 } },
    occupancy: { vipa: 0.97, vipb: 0.97, orangea: 0.96, orangeb: 0.95, pinka: 0.94, pinkb: 0.93, cat1: 0.9, cat2: 0.88 },
    categories: [
      { id: 'vipa', name: 'ONEDOOR VIP A', price: 3400000, color: '#7f8fe6', note: 'Standing, left of the runway at the front' },
      { id: 'vipb', name: 'ONEDOOR VIP B', price: 3400000, color: '#7f8fe6', note: 'Standing, right of the runway at the front' },
      { id: 'orangea', name: 'ORANGE A', price: 2750000, color: '#f2a531', note: 'Standing, behind VIP A' },
      { id: 'orangeb', name: 'ORANGE B', price: 2750000, color: '#f2a531', note: 'Standing, behind VIP B' },
      { id: 'cat1', name: 'CAT 1', price: 2750000, color: '#3fd39a', note: 'Numbered seats, front of the back stand' },
      { id: 'cat2', name: 'CAT 2', price: 2350000, color: '#e2362f', note: 'Numbered seats, back of the stand' },
      { id: 'pinka', name: 'PINK A', price: 1850000, color: '#ec4fb4', note: 'Standing strip along the left wall' },
      { id: 'pinkb', name: 'PINK B', price: 1850000, color: '#ec4fb4', note: 'Standing strip along the right wall' },
    ],
  });
}

// JKT48 AYO SENYUMLAH 15th Anniversary Concert, 19 Dec 2026, after JKT48's seat plan (the
// official poster; categories and prices on Loket.com): a main stage at one end and a runway
// to a round island stage on the floor. Every category is a numbered seat. On the floor CAT 1
// beside the stage, CAT 2 along both sides of the runway, CAT 3 round the island stage, CAT 5
// round CAT 3 on three sides; in the stands CAT 4 on both sides near the stage, CAT 6 round the
// back and CAT 7 the tier above it.
const UNESA = {
  cx: 0, cz: 0, p: 0.2,
  tiers: [
    { rx0: 19, rz0: 24, rows: 10, gap: 0.85, rise: 0.45, baseY: 1.2 },
    { rx0: 28, rz0: 33, rows: 6, gap: 0.9, rise: 0.55, baseY: 6.4 },
  ],
  stage: { w: 20, front: -18, h: 1.6, barrier: 22, catwalk: { w: 2.4, len: 11, island: 4.2 } },
  room: { W: 76, D: 84, H: 22, CZ: 4 },
};
UNESA.segments = [[deg(-20), deg(4)], [deg(4), deg(176)], [deg(176), deg(200)]];
function unesaJkt48() {
  const hall = UNESA, seats = [];
  const [right, back, left] = hall.segments;
  hallStand(seats, hall, 0, ...left, 2, [{ code: '4L', name: 'CAT 4 Left', cat: 'cat4', rows: 10 }]);
  hallStand(seats, hall, 0, ...back, 5, [{ code: '6', name: 'CAT 6', cat: 'cat6', rows: 10 }]);
  hallStand(seats, hall, 0, ...right, 2, [{ code: '4R', name: 'CAT 4 Right', cat: 'cat4', rows: 10 }]);
  hallStand(seats, hall, 1, deg(55), deg(125), 3, [{ code: '7', name: 'CAT 7', cat: 'cat7', rows: 6 }]);
  const st = hall.stage, walkEnd = st.front + st.catwalk.len, isl = { z: walkEnd + st.catwalk.island - 0.5, r: st.catwalk.island };
  hallFloor(seats, hall, 21, (x, z) => {
    const ax = Math.abs(x), half = x < 0 ? 'Left' : 'Right';
    if (ax < 2.2 && z < walkEnd + 0.8) return null;                    // the runway
    if (Math.hypot(x, z - isl.z) < isl.r + 1.4) return null;          // round the island stage
    if (z < -11) return ax < 6.5 ? { sec: `C1-${half[0]}`, secName: `CAT 1 ${half}`, cat: 'cat1' } : ax < 10 ? { sec: `C2F-${half[0]}`, secName: `CAT 2 ${half}`, cat: 'cat2' } : null;
    if (z < -4) return ax < 10 ? { sec: `C2-${half[0]}`, secName: `CAT 2 ${half}`, cat: 'cat2' } : { sec: `C5S-${half[0]}`, secName: `CAT 5 ${half}`, cat: 'cat5' };
    if (ax < 11 && z < 12.5) return { sec: `C3-${half[0]}`, secName: `CAT 3 ${half}`, cat: 'cat3' };
    if (ax < 11.8 && z < 13.3) return null;                            // the aisle round CAT 3
    return { sec: z < 13.3 ? `C5S-${half[0]}` : `C5-${half[0]}`, secName: z < 13.3 ? `CAT 5 ${half}` : `CAT 5 Back ${half}`, cat: 'cat5' };
  });
  return hallShow({
    key: 'unesa-jkt48', label: 'Graha UNESA, JKT48', venueName: 'Graha UNESA', hall, fohZ: false, seats,
    view: { overview: { pos: [0, 44, 52], target: [0, 0, 0], min: 15, max: 120 }, hero: { along: 30, look: [0, 4, -20], fov: 58 } },
    occupancy: { cat1: 0.98, cat2: 0.97, cat3: 0.96, cat4: 0.9, cat5: 0.95, cat6: 0.94, cat7: 0.93 },
    categories: [
      { id: 'cat1', name: 'CAT 1', price: 3500000, color: '#e2362f', note: 'Floor beside the main stage; presale only, with soundcheck and group photo' },
      { id: 'cat2', name: 'CAT 2', price: 2200000, color: '#f2e23a', note: 'Floor along the runway; with group photo' },
      { id: 'cat3', name: 'CAT 3', price: 1200000, color: '#8a3fe0', note: 'Floor round the island stage' },
      { id: 'cat4', name: 'CAT 4', price: 1000000, color: '#ef7a3a', note: 'Stands on both sides near the stage' },
      { id: 'cat5', name: 'CAT 5', price: 750000, color: '#6cc84a', note: 'Floor round CAT 3' },
      { id: 'cat6', name: 'CAT 6', price: 550000, color: '#5b8ef0', note: 'Stand round the back' },
      { id: 'cat7', name: 'CAT 7', price: 450000, color: '#ef6fb8', note: 'Upper tier at the back' },
    ],
  });
}

// ------------------------------------------------------------------ Indonesia Arena, ring night

// BYON WORLD GRANDPRIX 2026 (BYON 9), 12 Dec 2026, built from BYONTIX's own 2D plan
// (byontix.com/events/byon-world-grandprix-2026), measured off the plan at its scale (the
// ring drawn 8 m wide): long axis along x, the plan's left at -x and its bottom at +z.
// The floor's blocks are laid out to the plan's measurements. In the stands every seat takes
// the category the plan shows where it stands (byonplan.js): what the plan leaves grey is
// closed under drapes, its beige corners are the VIP Lounges, its black lines are aisles.
// Blocks are numbered 101 to 116 and 201 to 216 from the +x end; rows and seat numbers
// inside a block are our estimate.
// The plan's ring is drawn larger than a real one: at the plan's own scale (its ring 8 m
// wide) the hall would hold half of Indonesia Arena's 16,000. So the plan is laid out K times
// that scale, every block where the plan puts it, while the ring keeps its real size and
// VVIP Ringside stays as close to it as on the plan (its rows fill out to the plan's line).
const K = 1.4, k = v => +(v * K).toFixed(2);
export const BYON = {
  K,
  from: deg(-11.25), to: deg(348.75), sections: 16, spacing: 0.56,
  // The stands: row 0 to the last row, each row a superellipse whose half-length (x),
  // half-width (z) and shape (p) run from the front row's to the back row's, as on the plan.
  lower: { rows: 19, rx0: k(22.2), rz0: k(9.95), p0: 0.45, rx1: k(35.6), rz1: k(21.3), p1: 0.6, rise: 0.42, baseY: 1.6 },
  upper: { rows: 19, rx0: k(37.9), rz0: k(22.3), p0: 0.6, rx1: k(51.6), rz1: k(34.2), p1: 0.36, rise: 0.56, baseY: 12.2 },
  // The floor, in metres from the ring's centre.
  floor: { rx: k(20.6), rz: k(8.7), p: 0.45 },  // the floor's edge
  ring: 3.9,                                     // half the ring platform's width
  vvip: {
    // VVIP Ringside above and below the ring (as wide as the plan draws it), from as near
    // the ring as on the plan out to the plan's line; and its two blocks either side.
    strip: k(4.05), stripZ: [5.6, k(8.6)],
    sideX: [6.4, k(11.4)], sideZ: k(5.05),
  },
  vipRect: [k(4.5), k(11.5)],                    // the VIP blocks beside the strips; an aisle, then
  vipEnd: k(12.1),                               // the VIP ends from here out to the floor's edge
  early: { cat5: k(-26) },                       // CAT 5 Early Entry: the plan's left end, past its line
  // The fighters' walkway (white on the plan): out of the ring's left side along the middle
  // of the floor, down at the end of the VIP block, then to the tunnel at the floor's lower left.
  walk: [[-4.2, 0], [k(-14.3), 0], [k(-14.3), k(4.4)], [k(-19.4), k(8.4)]],
  walkBox: { x: [k(-15.9), k(-12.7)], z: [k(-1.9), k(4.4)] },
};
// How far (x, z) is from the walkway's line, a polyline of [x, z] points.
export function byonWalkDist(walk, x, z) {
  let d = Infinity;
  for (let i = 1; i < walk.length; i++) {
    const [ax, az] = walk[i - 1], [bx, bz] = walk[i], l2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2));
    d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
  }
  return d;
}
// A stand's row i: its half-length, half-width and shape.
export function byonRow(T, i) {
  const f = T.rows > 1 ? i / (T.rows - 1) : 0;
  return { rx: T.rx0 + (T.rx1 - T.rx0) * f, rz: T.rz0 + (T.rz1 - T.rz0) * f, p: T.p0 + (T.p1 - T.p0) * f };
}
// The floor: VVIP Ringside and VIP in the plan's blocks, every block facing the ring.
function byonFloor(seats, B) {
  const V = B.vvip, row = 0.95, sx = 0.58;
  const e = 2 / B.floor.p;
  const halfZ = x => B.floor.rz * Math.max(0, 1 - (Math.abs(x) / B.floor.rx) ** e) ** (1 / e);
  // Seats centred along [a, b] at sx apart.
  const along = (a, b) => { const n = Math.floor((b - a) / sx), s = (a + b) / 2 - (n - 1) * sx / 2; return Array.from({ length: n }, (_, k) => s + k * sx); };
  const put = (cat, sec, secName, r, x, z, fx, fz) => pushSeat(seats, { cat, sec, secName, sx, sz: row }, r, 0, x, 0, z, fx, fz);
  // Rows along x above and below the ring: VVIP in the middle, VIP blocks either side.
  for (const sz of [-1, 1]) {
    const nm = sz < 0 ? 'North' : 'South', c = sz < 0 ? 'N' : 'S';
    for (let r = 0; V.stripZ[0] + 0.35 + r * row + 0.3 < V.stripZ[1]; r++) {
      const z = sz * (V.stripZ[0] + 0.35 + r * row);
      for (const x of along(-V.strip, V.strip)) put('vvip', `VVIP-${c}`, `VVIP Ringside ${nm}`, r, x, z, 0, -sz);
      for (const sx2 of [-1, 1]) {
        const side = sx2 < 0 ? 'W' : 'E';
        for (const x of along(B.vipRect[0], B.vipRect[1])) put('vip', `VIP-${c}${side}`, `VIP ${nm} ${sx2 < 0 ? 'West' : 'East'}`, r, sx2 * x, z, 0, -sz);
      }
    }
  }
  // Rows along z: the VVIP blocks either side of the ring, then the VIP ends out to the floor's edge.
  for (const sx2 of [-1, 1]) {
    const c = sx2 < 0 ? 'W' : 'E', nm = sx2 < 0 ? 'West' : 'East';
    for (let r = 0; V.sideX[0] + 0.3 + r * row + 0.3 < V.sideX[1]; r++) {
      const x = sx2 * (V.sideX[0] + 0.3 + r * row);
      for (const z of along(-V.sideZ, V.sideZ)) put('vvip', `VVIP-${c}`, `VVIP Ringside ${nm}`, r, x, z, -sx2, 0);
    }
    for (let r = 0; ; r++) {
      const ax = B.vipEnd + 0.35 + r * row, h = halfZ(ax + 0.3) - 0.35;
      if (h < sx) break;
      for (const z of along(-h, h)) put('vip', `VIP-${c}`, `VIP ${nm} End`, r, sx2 * ax, z, -sx2, 0);
    }
  }
  // The walkway is kept clear.
  const { x: bx, z: bz } = B.walkBox;
  for (let i = seats.length - 1; i >= 0; i--) {
    const { x, z } = seats[i];
    if (byonWalkDist(B.walk, x, z) < 1.3 || (x > bx[0] - 0.3 && x < bx[1] + 0.3 && z > bz[0] - 0.3 && z < bz[1] + 0.3)) seats.splice(i, 1);
  }
}
// One stand: every row of every block, each seat given its category from the plan. A seat
// the plan shows grey is closed (drapes go over it), beige is a VIP Lounge, and a seat on a
// black line between seats is an aisle (a bare tread); anything else is off the stand.
function byonStand(seats, B, T, tier, catOf, out) {
  const span = (B.to - B.from) / B.sections, aisle = 0.022;
  const all = [];
  for (let s = 0; s < B.sections; s++) {
    const t0 = B.from + s * span + aisle / 2, t1 = B.from + (s + 1) * span - aisle / 2;
    const code = `${tier}${String(s + 1).padStart(2, '0')}`;
    for (let i = 0; i < T.rows; i++) {
      const R = byonRow(T, i), gx = (T.rx1 - T.rx0) / (T.rows - 1), gz = (T.rz1 - T.rz0) / (T.rows - 1);
      const tmp = [];
      arcRows(tmp, { rx0: R.rx, rz0: R.rz, p: R.p, rows: 1, t0, t1, spacing: B.spacing, gap: gz,
        baseY: T.baseY + i * T.rise, rowStart: i, sec: code, secName: `Block ${code}`, cat: 'x', tier });
      for (const st of tmp) {
        // Rows lie further apart at the ends than along the sides, as on the plan.
        st.rowDepth = +(Math.abs(Math.sin(st.yaw)) * gx + Math.abs(Math.cos(st.yaw)) * gz + 0.02).toFixed(3);
        st.t = Math.atan2(Math.sign(st.z) * (Math.abs(st.z) / R.rz) ** (1 / R.p), Math.sign(st.x) * (Math.abs(st.x) / R.rx) ** (1 / R.p));
        st.cls = byonPlanAt(st.x / B.K, st.z / B.K);
        all.push(st);
      }
    }
  }
  const kept = all.filter(st => st.cls !== 'k' && st.cls !== 'W' && st.cls !== '?'), on = new Set(kept);
  // Aisles: a seat on a black line with stand on both sides of it, along its row or across.
  const cell = new Map(), key = (i, j) => i * 4096 + j;
  for (const o of kept) {
    const k = key(Math.floor(o.x / 2), Math.floor(o.z / 2));
    if (!cell.has(k)) cell.set(k, []);
    cell.get(k).push(o);
  }
  for (const st of all) {
    if (on.has(st)) continue;
    let fore = false, aft = false, left = false, right = false;
    const ci = Math.floor(st.x / 2), cj = Math.floor(st.z / 2);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      for (const o of cell.get(key(ci + di, cj + dj)) || []) {
        if (Math.hypot(o.x - st.x, o.z - st.z) >= 2.0) continue;
        if (o.ri < st.ri) fore = true; else if (o.ri > st.ri) aft = true;
        else if (o.sec === st.sec) { if (o.num < st.num) left = true; else right = true; }
      }
    }
    if ((fore && aft) || (left && right)) out.aisle.push(st);
  }
  const sold = [];
  for (const st of kept) {
    const cat = catOf(st);
    if (cat === 'closed') out.closed.push(st);
    else if (cat === 'lounge') out.lounge.push(st);
    else if (cat) { st.cat = cat; delete st.t; delete st.cls; sold.push(st); }
  }
  // A block the plan splits between categories becomes one block per category (104A, 104B),
  // so every row of a block is sold at one price.
  const cats = new Map();
  for (const st of sold) {
    if (!cats.has(st.sec)) cats.set(st.sec, []);
    if (!cats.get(st.sec).includes(st.cat)) cats.get(st.sec).push(st.cat);
  }
  for (const st of sold) {
    const list = cats.get(st.sec);
    if (list.length > 1) {
      const code = st.sec + 'ABCDEF'[list.indexOf(st.cat)];
      st.sec = code; st.secName = `Block ${code}`;
    }
    seats.push(st);
  }
}
function inaByon() {
  const seats = [], B = BYON;
  byonFloor(seats, B);
  const out = { closed: [], lounge: [], aisle: [] };
  // The first tier: CAT 1 cyan, CAT 2 green, CAT 3 yellow, CAT 4 blue (the left end's Early
  // Entry), grey closed.
  byonStand(seats, B, B.lower, 1, st => ({ C: 'cat1', G: 'cat2', Y: 'cat3', B: st.x < 0 ? 'cat4ee' : 'cat4', g: 'closed' })[st.cls], out);
  // The upper tier: SKYBOX pink, CAT 5 orange (Early Entry past the plan's line at the left
  // end), the VIP Lounges beige.
  byonStand(seats, B, B.upper, 2, st => ({ P: 'skybox', O: st.x < B.early.cat5 ? 'cat5ee' : 'cat5', L: 'lounge' })[st.cls], out);
  // Seats number on from 1 along each row of a block, with no gap where an aisle or the
  // walkway passes.
  const counts = new Map();
  for (const st of seats) {
    const k = `${st.sec}|${st.row}`, n = (counts.get(k) || 0) + 1;
    counts.set(k, n);
    st.num = n; st.id = `${st.sec}-${st.row}${n}`;
  }
  // What the stands draw besides seats (venues3d.js tierClosures): drapes over the closed
  // seats, bare treads in the aisles, and a lounge box over each corner's lounge seats.
  const flat = list => list.flatMap(st => [st.x, st.y, st.z, st.yaw, st.width, st.rowDepth]);
  const lounges = [];
  for (const [qx, qz] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) {
    const q = out.lounge.filter(st => Math.sign(st.x) === qx && Math.sign(st.z) === qz);
    // Its rows: from the front, as long as each row has a run of lounge seats (stray beige
    // pixels on the plan's outline further back do not count).
    const per = new Map();
    for (const st of q) per.set(st.ri, (per.get(st.ri) || 0) + 1);
    const rows = [...per.keys()].filter(r => per.get(r) >= 4).sort((a, b) => a - b);
    if (!rows.length) continue;
    let r1 = rows[0];
    while (rows.includes(r1 + 1)) r1++;
    const ts = q.filter(st => st.ri >= rows[0] && st.ri <= r1).map(st => st.t);
    lounges.push({ t0: Math.min(...ts), t1: Math.max(...ts), r0: rows[0], r1 });
  }
  // Kept off the venue's listing (not enumerable): a dry run (layouts.js venueInfo) lays
  // out no seats, so it has none of these either.
  const tiers = Object.defineProperties({ ...B }, {
    closed: { value: flat(out.closed) }, aisles: { value: flat(out.aisle) }, lounges: { value: lounges } });
  return {
    key: 'ina-byon',
    kind: 'combat',
    ring: 'ropes',
    tiers,
    // The hall round the bowl, and the walls in front of each tier along the plan's lines
    // (venues3d.js buildCombat): the floor's edge, and the upper tier's front.
    shell: { w: 166, d: 118, h: 46 },
    walls: { lower: { rx: k(21.2), rz: k(9.25), p: 0.45 }, upper: { rx: k(37.3), rz: k(21.8), p: B.lower.p1, y: 12.5 } },
    label: 'Indonesia Arena, BYON World Grand Prix',
    event: { title: 'BYON World Grand Prix', venue: 'Indonesia Arena' },
    focus: [0, 2.2, 0],
    overview: { pos: [0, 100, 80], target: [0, 0, 3], min: 18, max: 190 },
    seatStyle: 'flipup',
    seatColor: '#8a8e94',
    zoneColors: true,
    occupancy: { vvip: 0.9, vip: 0.85, cat1: 0.95, cat2: 0.95, cat3: 0.8, cat4: 0.75, cat4ee: 0.7, skybox: 0.6, cat5: 0.65, cat5ee: 0.6 },
    categories: [
      { id: 'skybox', name: 'SKYBOX', price: 19000000, color: '#ef6fb0', note: 'Front of the upper tier' },
      { id: 'vvip', name: 'VVIP Ringside', price: 2500000, color: '#8a4fd0', note: 'Floor seats on the four sides of the ring' },
      { id: 'vip', name: 'VIP', price: 1800000, color: '#e0303a', note: 'The rest of the floor, round VVIP Ringside' },
      { id: 'cat1', name: 'CAT 1', price: 775000, color: '#3fcbe0', note: 'Front rows of the first tier, long sides' },
      { id: 'cat2', name: 'CAT 2', price: 625000, color: '#4cc96a', note: 'First tier, middle of the long sides' },
      { id: 'cat3', name: 'CAT 3', price: 500000, color: '#f2cf3a', note: 'First tier, long sides' },
      { id: 'cat4', name: 'CAT 4', price: 350000, color: '#3a6fe0', note: 'First tier, the end and its corners' },
      { id: 'cat4ee', name: 'Early Entry CAT 4', code: 'EE CAT 4', price: 175000, color: '#86a8f2', note: 'First tier, the far end; in by 12.00' },
      { id: 'cat5', name: 'CAT 5', price: 150000, color: '#f28a2e', note: 'Upper tier' },
      { id: 'cat5ee', name: 'Early Entry CAT 5', code: 'EE CAT 5', price: 75000, color: '#f6bd7e', note: 'Upper tier, the far end; in by 12.00' },
    ],
    seats,
  };
}

export const REAL_BUILDERS = { 'ina-byon': inaByon, 'madya-end': madyaEnd, 'jis-mcr': jisMcr, 'ina-5sos': ina5sos, 'ina-b2m': inaB2m, 'jis-bigbang': jisBigbang, 'ina-maroon5': inaMaroon5, 'jis-enhypen': jisEnhypen, 'ina-script': inaScript,
  'basket-nflying': basketNflying, 'tennis-m2m': tennisM2m, 'istora-nancy': istoraNancy,
  'ice-boynextdoor': iceBoynextdoor, 'unesa-jkt48': unesaJkt48 };
