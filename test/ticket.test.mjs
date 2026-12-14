// The seat typed from the ticket (js/ticket.js): cleaned, named, read back, and placed in the
// model at the nearest seat of its category.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanTicket, cleanLabel, ticketLabel, parseLabel, matchSeat, rowIndex } from '../js/ticket.js';
import { getVenue } from '../js/layouts.js';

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

test('VIP B row AB, beyond the rows the model has, sits towards the back of VIP B', () => {
  const s = matchSeat(bts, 'vip', { sec: 'B', row: 'AB', num: '20' });
  assert.equal(s.sec, 'VIP-B');
  const rows = rowsOf('VIP-B', 'vip');
  // AB is row 28 of A to AJ (36): the same share of the model's rows.
  assert.ok(rows.indexOf(s.row) >= Math.floor(rows.length * 0.65), `row ${s.row} of ${rows.join('')}`);
  assert.equal(matchSeat(bts, 'vip', { sec: 'Blok B', row: 'A', num: '1' }).row, rows[0]);
});

test('a stand ticket: the zone picks the section, the row its share of the category\'s rows', () => {
  const back = matchSeat(bts, 'cat1', { sec: '5', door: '16', row: '46', num: '20' });
  const front = matchSeat(bts, 'cat1', { sec: '5', door: '16', row: '27', num: '20' });
  assert.equal(back.cat, 'cat1');
  assert.equal(back.sec, front.sec);
  const rows = rowsOf(back.sec, 'cat1');
  assert.equal(back.row, rows.at(-1));
  assert.equal(front.row, rows[0]);
  // Platinum Tribune row 1 is the front of the lower tier.
  const plat = matchSeat(bts, 'plat', { sec: '5', row: '1', num: '1' });
  assert.equal(plat.row, rowsOf(plat.sec, 'plat')[0]);
  // Twelve zones spread over the stands, in order round the stadium: different zones, different sections.
  const secs = new Set(Array.from({ length: 12 }, (_, i) => matchSeat(bts, 'cat1', { sec: String(i + 1), row: '30' }).sec));
  assert.ok(secs.size >= 10, `${secs.size} sections for 12 zones`);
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
