// The seat typed from the ticket (js/ticket.js): cleaned, named, read back, and placed in the
// model at the nearest seat of its category.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanTicket, cleanLabel, ticketLabel, parseLabel, matchSeat, rowIndex } from '../js/ticket.js';
import { getVenue, BTS_STAGE, GBK, GBK_GATES } from '../js/layouts.js';

const bts = getVenue('gbk-bts');
const words = bts.ticket.words;
const rowsOf = (sec, cat) => [...new Set(bts.seats.filter(s => s.sec === sec && s.cat === cat).map(s => s.row))].sort((a, b) => rowIndex(a) - rowIndex(b));

test('a ticket is cleaned field by field, and nothing typed is no ticket', () => {
  assert.deepEqual(cleanTicket({ sec: '  11 ', door: '43', row: ' 7', num: '56 ' }), { sec: '11', door: '43', row: '7', num: '56' });
  assert.equal(cleanTicket({ sec: ' ', row: '' }), null);
  assert.equal(cleanTicket(null), null);
  assert.equal(cleanTicket({ sec: '<b>1</b>' }).sec, 'b 1 /b');
  assert.equal(cleanTicket({ row: 'x'.repeat(40) }).row.length, 24);
  assert.equal(cleanLabel(' Zone 1\n·  Row <2> '), 'Zone 1 · Row 2');
  assert.equal(cleanLabel('y'.repeat(200)).length, 80);
});

test('the pass names the ticket as printed: zone, door, row, seat; a block on the floor', () => {
  assert.equal(ticketLabel({ sec: '11', door: '43', row: '7', num: '56' }, { words }), 'Zone 11 · Door 43 · Row 7 · Seat 56');
  assert.equal(ticketLabel({ sec: 'b', row: 'AB', num: '12' }, { words }), 'Block B · Row AB · Seat 12');
  assert.equal(ticketLabel({ sec: 'Upper East 2', row: 'C' }), 'Upper East 2 · Row C');
  assert.equal(ticketLabel({ sec: '12', row: '3' }), 'Section 12 · Row 3');
  assert.equal(ticketLabel({ sec: 'Festival' }, { standing: true }), 'Festival, standing');
  assert.equal(ticketLabel({}), '');
});

test('a label reads back into the fields it was made from', () => {
  for (const t of [{ sec: '11', door: '43', row: '7', num: '56' }, { sec: 'A', row: 'AB', num: '12' }, { sec: 'Upper East 2', row: 'C' }, { sec: 'ZONE 5', row: '30' }]) {
    const back = parseLabel(ticketLabel(t, { words }));
    for (const k of ['sec', 'door', 'row', 'num']) assert.equal(back[k], t[k] || '', `${k} of ${JSON.stringify(t)}`);
  }
  assert.equal(parseLabel(''), null);
});

test('a floor ticket: the block letter, the row as lettered out from the stage', () => {
  const s = matchSeat(bts, 'vip', { sec: 'B', row: 'AB', num: '20' });
  assert.equal(s.sec, 'VB');
  assert.equal(s.row, 'AB');
  // VIP A and C rows A to U, B and D rows A to AJ; Platinum Floor A and C rows P to AC, B and D AF to AZ.
  assert.deepEqual([rowsOf('VA', 'vip')[0], rowsOf('VA', 'vip').at(-1)], ['A', 'U']);
  assert.deepEqual([rowsOf('VD', 'vip')[0], rowsOf('VD', 'vip').at(-1)], ['A', 'AJ']);
  assert.deepEqual([rowsOf('PC', 'plat')[0], rowsOf('PC', 'plat').at(-1)], ['P', 'AC']);
  assert.deepEqual([rowsOf('PB', 'plat')[0], rowsOf('PB', 'plat').at(-1)], ['AF', 'AZ']);
  for (const sec of ['VA', 'VB', 'VC', 'VD', 'PA', 'PB', 'PC', 'PD']) {
    const rows = rowsOf(sec, sec[0] === 'V' ? 'vip' : 'plat');
    assert.equal(rows.length, rowIndex(rows.at(-1)) - rowIndex(rows[0]) + 1, `${sec} skips a row: ${rows.join(' ')}`);
  }
  assert.equal(matchSeat(bts, 'vip', { sec: 'Blok B', row: 'A', num: '1' }).row, 'A');
  assert.equal(matchSeat(bts, 'plat', { sec: 'PF D', row: 'AG', num: '10' }).sec, 'PD');
});

test('a stand ticket: the zone picks the section, the row its number, the seat its chair', () => {
  const back = matchSeat(bts, 'cat1', { sec: '5', door: '16', row: '46', num: '20' });
  const front = matchSeat(bts, 'cat1', { sec: '5', door: '16', row: '27', num: '20' });
  assert.equal(back.sec, 'Z5');
  assert.equal(front.sec, 'Z5');
  assert.equal(back.rowName, '46');
  assert.equal(front.rowName, '27');
  // Platinum Tribune is rows 1 to 26 of the lower tier: a CAT 1 ticket never sits there.
  assert.equal(matchSeat(bts, 'plat', { sec: '5', row: '1', num: '1' }).rowName, '1');
  assert.equal(matchSeat(bts, 'cat1', { sec: '5', row: '7' }).rowName, '27');
  // Twelve zones, one section each.
  const secs = new Set(Array.from({ length: 12 }, (_, i) => matchSeat(bts, 'cat1', { sec: String(i + 1), row: '30' }).sec));
  assert.equal(secs.size, 12);
  // A model seat stands for three chairs: seat 1 is the row's first, seat 20 about the seventh.
  const row = bts.seats.filter(s => s.sec === 'Z5' && s.rowName === '30').sort((a, b) => a.num - b.num);
  assert.equal(matchSeat(bts, 'cat1', { sec: '5', row: '30', num: '1' }).id, row[0].id);
  assert.ok(Math.abs(matchSeat(bts, 'cat1', { sec: '5', row: '30', num: '20' }).num - 7) <= 1);
  assert.equal(matchSeat(bts, 'cat1', { sec: '5', row: '30', num: '999' }).id, row.at(-1).id);
});

test('upper tier zones come in halves: 4B is 4B, a bare 4 its first half, 7B / 8A the first named', () => {
  assert.equal(matchSeat(bts, 'cat2', { sec: '4B', row: '4' }).sec, 'Z4B');
  assert.equal(matchSeat(bts, 'cat2', { sec: 'Zona 4 B', row: '4' }).sec, 'Z4B');
  assert.equal(matchSeat(bts, 'cat2', { sec: '4', row: '4' }).sec, 'Z4A');
  assert.equal(matchSeat(bts, 'cat3', { sec: '7B / 8A', row: '20' }).sec, 'Z7B');
  assert.equal(matchSeat(bts, 'cat3', { sec: '12A', row: '27' }).rowName, '27');
  assert.equal(matchSeat(bts, 'cat3', { sec: '12A', row: '2' }).rowName, '13');
});

test('the zones go round GBK as they do on the night: 12 and 1 west, 3 and 4 south, 9 and 10 north', () => {
  const at = name => {
    const row = bts.seats.filter(s => s.secName === name && s.rowName === '1');
    const x = row.reduce((a, s) => a + s.x, 0) / row.length, z = row.reduce((a, s) => a + s.z, 0) / row.length;
    return Math.atan2(z, x) * 180 / Math.PI;
  };
  // +x north, -z west, +z east, -x south.
  for (const [zone, deg] of [['Zone 12', -71], ['Zone 1', -109], ['Zone 3', -168], ['Zone 4', 168], ['Zone 6', 109], ['Zone 7', 71], ['Zone 9', 12], ['Zone 10', -12]]) {
    assert.ok(Math.abs(at(zone) - deg) < 6, `${zone} at ${at(zone).toFixed(0)}°`);
  }
});

test('a pass bought before GBK was drawn again still finds its seat', () => {
  const seat = id => { const i = bts.seatById.get(id); return i === undefined ? null : bts.seats[i]; };
  assert.equal(seat('07-F12').sec, 'Z7');
  assert.equal(seat('07-F12').cat, 'cat1');
  assert.equal(seat('01-A1').id, 'Z1-A1');
  assert.equal(seat('AE2-C5').cat, 'cat2');
  assert.equal(seat('AN4-L20').cat, 'cat3');
  assert.equal(seat('VIP-B-N12').sec, 'VB');
  assert.equal(seat('VIP-B-N12').row, 'N');
  assert.equal(seat('PF-A-C4').cat, 'plat');
  assert.ok(bts.seatById.has('14-B3'));
  assert.equal(bts.seatById.get('ZZ-Q1'), undefined);
  assert.equal(bts.seatById.has('nope'), false);
});

test('every ticket finds a seat of its own category, typed or not', () => {
  for (const c of bts.categories) {
    for (const t of [null, { sec: '??', row: '??' }, { sec: '99', row: '999', num: '9999' }, { sec: 'A', row: 'ZZ' }]) {
      const s = matchSeat(bts, c.id, t);
      assert.ok(s && s.cat === c.id, `${c.id} ${JSON.stringify(t)}`);
    }
  }
  assert.equal(matchSeat(bts, 'nope', { sec: '1' }), null);
});

test('a venue with no ticket spec: the section and row typed, else the nearest', () => {
  const v = getVenue('stadium-round');
  const s = matchSeat(v, 'cat1', { sec: '3', row: 'G', num: '5' });
  assert.equal(s.secName, 'Section 3');
  assert.equal(s.row, 'G');
  assert.equal(String(s.num), '5');
});

test('the way from each floor gate to the foot of the arm\'s steps has no seat on it', () => {
  const [tx, tz] = BTS_STAGE.arm.tip, L = Math.hypot(tx, tz), half = BTS_STAGE.field.lane / 2;
  for (const s of bts.seats) {
    if (s.tier) continue;
    const ax = Math.abs(s.x), az = Math.abs(s.z);
    const along = (ax * tx + az * tz) / L, across = Math.abs(ax * tz - az * tx) / L;
    if (along > L) assert.ok(across > half + 0.5, `${s.id} stands in the lane (${along.toFixed(1)} m out, ${across.toFixed(1)} m off its line)`);
  }
});

test('floor chairs stand side by side, half a metre apart, and a ticket\'s seat number is that chair', () => {
  const row = bts.seats.filter(s => s.sec === 'VA' && s.row === 'J').sort((a, b) => a.num - b.num);
  // Across an aisle the numbers of the chairs taken out are skipped: half a metre a number still.
  for (let k = 1; k < 20; k++) {
    const gap = Math.hypot(row[k].x - row[k - 1].x, row[k].z - row[k - 1].z), skip = row[k].num - row[k - 1].num;
    assert.ok(Math.abs(gap - 0.5 * skip) < 0.01, `${row[k].id} is not ${skip} chairs from ${row[k - 1].id}`);
  }
  assert.equal(matchSeat(bts, 'vip', { sec: 'A', row: 'J', num: '20' }).id, 'VA-J20');
  assert.equal(matchSeat(bts, 'plat', { sec: 'B', row: 'AG', num: '7' }).id, 'PB-AG7');
});

test('the floor\'s blocks are split by aisles a metre wide, and passes for chairs there still open in their row', () => {
  const floor = bts.seats.filter(s => !s.tier);
  for (const s of floor) {
    const u = s.sec[1] === 'A' || s.sec[1] === 'C' ? s.x : s.z, k = BTS_STAGE.field.aisle;
    assert.ok(Math.abs(u - Math.round(u / k) * k) >= 0.5, `${s.id} stands in an aisle`);
  }
  // A chair taken out for an aisle sends its pass to a chair of the same block and row.
  let gone = 0;
  for (const sec of ['VA', 'VB', 'PC', 'PD']) {
    for (const r of [...new Set(floor.filter(s => s.sec === sec).map(s => s.row))]) {
      const nums = floor.filter(s => s.sec === sec && s.row === r).map(s => s.num);
      for (let n = Math.min(...nums); n <= Math.max(...nums); n++) {
        if (nums.includes(n)) continue;
        const id = bts.legacy(`${sec}-${r}${n}`, bts);
        assert.ok(id && id.startsWith(`${sec}-${r}`) && bts.seatById.has(id), `${sec}-${r}${n} goes to ${id}`);
        gone++;
      }
    }
  }
  assert.ok(gone > 300, String(gone));
});

test('GBK has three gates, two north corners and the south middle: no seat in the way, and passes for seats there still open', () => {
  const taken = bts.seats.filter(s => s.tier === 1);
  assert.deepEqual(GBK_GATES.map(g => [Math.sign(g.x), Math.sign(g.z)]), [[1, -1], [1, 1], [-1, 0]]);
  for (const g of GBK_GATES) {
    const at = s => { const dx = s.x - g.x, dz = s.z - g.z; return [dx * g.nx + dz * g.nz, Math.abs(dz * g.nx - dx * g.nz)]; };
    assert.equal(taken.filter(s => { const [out, u] = at(s); return out > -6 && out < GBK.gate.depth && u < GBK.gate.half; }).length, 0);
    // The rows run on behind the gate's beam.
    assert.ok(taken.some(s => { const [out, u] = at(s); return out > GBK.gate.depth && out < GBK.gate.depth + 3 && u < 2; }));
  }
  // Every seat number the rows had before the gates still opens, in its own zone and row.
  let moved = 0;
  const rows = new Map();
  for (const s of taken) { const k = `${s.sec}-${s.row}`; if (!rows.has(k)) rows.set(k, []); rows.get(k).push(s); }
  for (const [k, row] of rows) {
    const nums = new Set(row.map(s => s.num));
    for (let n = 1; n <= Math.max(...nums); n++) {
      if (nums.has(n)) continue;
      const to = bts.seats[bts.seatById.get(`${k}${n}`)];
      assert.ok(to && `${to.sec}-${to.row}` === k, `${k}${n}`);
      moved++;
    }
  }
  assert.ok(moved > 400 && moved < 1200, String(moved));
});

test('Westlife stands on GBK’s own stands: sides, tiers and closed ends as the promoter’s layout has them', () => {
  const v = getVenue('gbk-westlife');
  for (const s of v.seats) {
    if (!s.tier) { assert.ok(/^(vip|cat[12][ab])$/.test(s.cat), s.id); continue; }
    assert.match(s.cat, s.tier === 1 ? /^cat(3|4|4rv)[ab]$/ : /^cat(5|6|6rv)[ab]$/, s.id);
    assert.equal(s.cat.at(-1), s.z > 0 ? 'a' : 'b', `${s.id} is on the wrong side`);
    // The restricted-view blocks are beside the stage (52 m wide, 16 m deep from x = -40), the rest in front of it.
    if (/rv/.test(s.cat)) assert.ok(s.x > -72 && Math.abs(s.z) > 40, `${s.id} is behind the stage`);
    else assert.ok(s.x > -58, `${s.id} is behind the stage`);
  }
  // No chair under the runway into VIP, and a pass for one opens on a chair in its own row.
  const { len, w } = { len: v.stage.thrust[0].z1, w: v.stage.thrust[0].w };
  assert.ok(!v.seats.some(s => !s.tier && s.x < -40 + len && Math.abs(s.z) < w / 2), 'a chair on the runway');
  const to = v.seats[v.seatById.get(v.legacy('VIP-A16', v))];
  assert.equal(to?.sec, 'VIP');
  // The apron in front of the stage takes VIP's and CAT 1's first rows: their passes open in their own block.
  for (const id of ['VIP-A1', 'CAT1A-A1'.replace('CAT1A', '1A'), '1B-A45']) assert.equal(v.seats[v.seatById.get(v.legacy(id, v))]?.sec, id.split('-')[0], id);
  const x = c => { const l = v.seats.filter(s => s.cat === c); return l.reduce((a, s) => a + s.x, 0) / l.length; };
  assert.ok(x('cat3a') > x('cat4a') + 30 && x('cat5b') > x('cat6b') + 30);
  // Both sides alike, and no seat in a gate.
  assert.ok(x('cat4a') > x('cat4rva') + 20 && x('cat6b') > x('cat6rvb') + 20);
  for (const c of ['1', '2', '3', '4', '5', '6', '4rv', '6rv']) assert.equal(v.seats.filter(s => s.cat === `cat${c}a`).length, v.seats.filter(s => s.cat === `cat${c}b`).length, `CAT ${c}`);
  for (const g of GBK_GATES) {
    assert.ok(!v.seats.some(s => { const dx = s.x - g.x, dz = s.z - g.z, out = dx * g.nx + dz * g.nz; return s.tier === 1 && out > -6 && out < GBK.gate.depth && Math.abs(dz * g.nx - dx * g.nz) < GBK.gate.half; }));
  }
});

test('a Westlife pass bought before its stands were GBK’s still opens in its own category', () => {
  const v = getVenue('gbk-westlife'), seat = id => { const i = v.seatById.get(id); return i === undefined ? null : v.seats[i]; };
  // Every section of the first plan, front, middle and back.
  const old = { '3A-1': 'cat3a', '3A-2': 'cat3a', '3A-3': 'cat3a', '4A-4': 'cat4a', '4A-5': 'cat4a', '4B-11': 'cat4b', '4B-12': 'cat4b', '3B-13': 'cat3b', '3B-14': 'cat3b', '3B-15': 'cat3b',
    '5A-U1': 'cat5a', '5A-U2': 'cat5a', '6A-U1': 'cat6a', '6A-U3': 'cat6a', '6B-U1': 'cat6b', '6B-U3': 'cat6b', '5B-U1': 'cat5b', '5B-U2': 'cat5b' };
  for (const [sec, cat] of Object.entries(old)) for (const row of ['A', 'F', 'L']) for (const n of [1, 9, 19]) {
    const s = seat(`${sec}-${row}${n}`);
    assert.equal(s?.cat, cat, `${sec}-${row}${n}`);
  }
  // Front row to front row, last to last; towards the stage stays towards the stage.
  assert.equal(seat('4A-4-A5').ri, 0);
  assert.equal(seat('4A-4-N5').ri, GBK.lower.rows - 1);
  assert.ok(seat('4A-5-A20').x < seat('4A-4-A5').x);
  // The field starts at the stage (x = -40), VIP central behind the apron.
  const vip = v.seats.filter(s => s.sec === 'VIP');
  assert.ok(Math.min(...vip.map(s => s.x)) >= -40 && Math.abs(vip.reduce((a, s) => a + s.z, 0) / vip.length) < 1e-6);
  assert.equal(seat('3A-9-A1'), null);
  assert.equal(seat('nope'), null);
});
