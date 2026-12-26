// The seat as the fan types it from their e-ticket: section (or zone, or floor block), door,
// row and seat number, exactly as printed. The seat form takes it as typed, with no list to
// choose from, because a venue plan in the model is close but not exact: a ticket's section or
// row may not be in it at all. The words typed are what the pass, the tour and the email name;
// the model seat matchSeat finds is only where the 3D sits the fan.
//
// Pure and with no imports, so the Worker (worker/index.mjs) cleans and names a ticket exactly
// the way the page does.

const MAX = 24;
const FIELDS = ['sec', 'door', 'row', 'num'];

// One field: no control characters or angle brackets, single spaces, at most 24 characters.
export const ticketPart = v => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX);

// A ticket as a pass names it (ticketLabel), from the page: the Worker keeps it as sent, cleaned
// the same way, at most 80 characters.
export const cleanLabel = v => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

// { sec, door, row, num }, each cleaned, or null when nothing was typed.
export function cleanTicket(t) {
  if (!t || typeof t !== 'object') return null;
  const c = Object.fromEntries(FIELDS.map(k => [k, ticketPart(t[k])]));
  return FIELDS.some(k => c[k]) ? c : null;
}

// A section typed as a bare number ("11") is a zone or section number, a lone letter ("A") a
// floor block; anything with words ("Sektor 12", "Upper East 2") is kept as typed.
const secWord = (sec, word) => (/^\d{1,4}[A-Za-z]?$/.test(sec) ? `${word.number} ${sec}` : /^[A-Za-z]{1,2}$/.test(sec) ? `${word.letter} ${sec.toUpperCase()}` : sec);

// How a pass names the ticket: "Zone 11 · Door 43 · Row 7 · Seat 56". `words` are the venue's
// own names for a numbered section and a lettered one (layout `ticket`): Section by default.
export function ticketLabel(t, { standing = false, words = {} } = {}) {
  const c = cleanTicket(t);
  if (!c) return '';
  const word = { number: words.number || 'Section', letter: words.letter || 'Section' };
  const sec = c.sec ? secWord(c.sec, word) : '';
  if (standing) return [sec, 'standing'].filter(Boolean).join(', ').slice(0, 80);
  return [sec, c.door && `Door ${c.door}`, c.row && `Row ${c.row}`, c.num && `Seat ${c.num}`].filter(Boolean).join(' · ').slice(0, 80);
}

// The fields back from a label: what a pass keeps, for the form to fill in again and the 3D to
// find the seat again, on any device.
export function parseLabel(label) {
  const t = { sec: '', door: '', row: '', num: '' };
  for (const part of String(label ?? '').split(' · ')) {
    const m = /^(Door|Row|Seat) (.+)$/.exec(part);
    if (m) t[{ Door: 'door', Row: 'row', Seat: 'num' }[m[1]]] = ticketPart(m[2]);
    else if (!t.sec) t.sec = ticketPart(part.replace(/^(Zone|Block|Section) (?=\S{1,5}$)/, '').replace(/, standing$/, ''));
  }
  return cleanTicket(t);
}

// ---------------------------------------------------------------- the seat in the model

// Words a ticket puts before its values, which the model's names do not share, and the floor's
// category words, which a fan may type before the block letter ("PF D", "VIP B").
const norm = v => String(v ?? '').toUpperCase()
  .replace(/\b(SECTION|SECTOR|SEKTOR|SEC|ZONE|ZONA|BLOCK|BLOK|ROW|BARIS|SEAT|KURSI|NO|NOMOR|DOOR|PINTU|GATE|PF|PLATINUM|FLOOR|VIP|PACKAGE|PAKET)\b\.?/g, '')
  .replace(/[^A-Z0-9]/g, '');
const numIn = v => { const m = /\d+/.exec(String(v ?? '')); return m ? Number(m[0]) : NaN; };
// A row as a number: 'A' is 1, 'Z' 26, 'AA' 27; a number is itself.
export function rowIndex(v) {
  const n = norm(v);
  if (/^\d{1,4}$/.test(n)) return Number(n);
  if (/^[A-Z]{1,2}$/.test(n)) return [...n].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
  return NaN;
}
const natural = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });
const middle = list => list[Math.floor((list.length - 1) / 2)];
// Where `x` sits in [lo, hi], from 0 to 1.
const share = (x, lo, hi) => (hi > lo ? Math.min(1, Math.max(0, (x - lo) / (hi - lo))) : 0);
const pickShare = (list, f) => list[Math.round(f * (list.length - 1))];

// The section: the one the ticket names, by its code or name ("11" is Zone 11, "4B" Zone 4B);
// for a bare zone number where the zone comes in halves, its first half ("4" is Zone 4A); the
// zone or section with the nearest number; a block letter at the end of a name ("A" is VIP
// Package A); a zone written with others ("ZONE 7B / 8A") by the first one named; or else the
// middle one of the category.
function matchSection(secs, typed, spec) {
  const key = norm(typed);
  if (!secs.length) return null;
  if (key) {
    const exact = secs.find(s => norm(s.sec) === key || norm(s.secName) === key);
    if (exact) return exact;
    const n = numIn(typed);
    const numbered = secs.filter(s => /\d+[A-Z]?$/.test(s.secName)).sort((a, b) => natural(a.secName, b.secName));
    const noOf = s => numIn(s.secName.match(/(\d+)[A-Z]?$/)[1]);
    if (/^\d+$/.test(key) && Number.isFinite(n) && numbered.length) {
      const same = numbered.filter(s => noOf(s) === n);
      if (same.length) return same[0];
      return numbered.reduce((best, s) => (Math.abs(noOf(s) - n) < Math.abs(noOf(best) - n) ? s : best));
    }
    const ends = secs.filter(s => norm(s.sec).endsWith(key) || norm(s.secName).endsWith(key));
    if (ends.length === 1) return ends[0];
    // "7B / 8A", "Zona 4 B": each zone named in turn, as written.
    for (const tok of String(typed).toUpperCase().replace(/(\d)\s+([A-Z])\b/g, '$1$2').match(/\d+[A-Z]?/g) || []) {
      if (tok !== key) { const hit = matchSection(secs, tok, spec); if (hit && norm(hit.secName).endsWith(tok)) return hit; }
    }
  }
  return middle([...secs].sort((a, b) => natural(a.secName, b.secName)));
}

// The row: the one the ticket names; a row number or letter set against the range the venue's
// tickets use for this section or category (layout `ticket.rows`), at the same share of the
// model's rows; or else the nearest; or the middle row.
function matchRow(rows, typed, range) {
  if (!rows.length) return null;
  const key = norm(typed);
  if (!key) return middle(rows);
  const exact = rows.find(r => norm(r) === key);
  if (exact && !range) return exact;
  const i = rowIndex(typed);
  if (!Number.isFinite(i)) return exact || middle(rows);
  if (range) return pickShare(rows, share(i, rowIndex(range[0]), rowIndex(range[1])));
  return rows.reduce((best, r) => (Math.abs(rowIndex(r) - i) < Math.abs(rowIndex(best) - i) ? r : best));
}

// The seat in the row: the number on the ticket. Where a model seat stands for more than one
// real chair (layout `ticket.seatWidth`, a chair's width in metres), seat n is the one n chairs
// along the row from its first seat, gaps and all; else (a model seat a chair, as on the BTS
// floor) the same number, the nearest (across an aisle), or the middle seat.
function matchNum(row, typed, chair) {
  const sorted = [...row].sort((a, b) => natural(a.num, b.num));
  const n = numIn(typed);
  if (!Number.isFinite(n)) return middle(sorted);
  if (chair && sorted.every(s => s.width && Math.abs(s.width - chair) < 1e-6)) chair = 0;
  if (chair) {
    const want = (n - 0.5) * chair;
    let along = (sorted[0].width || chair) / 2, best = sorted[0], miss = Math.abs(along - want);
    for (let k = 1; k < sorted.length; k++) {
      along += Math.hypot(sorted[k].x - sorted[k - 1].x, sorted[k].z - sorted[k - 1].z);
      if (Math.abs(along - want) < miss) { miss = Math.abs(along - want); best = sorted[k]; }
    }
    return best;
  }
  const exact = sorted.find(s => String(s.num) === String(n));
  if (exact) return exact;
  return sorted.reduce((best, s) => (Math.abs(Number(s.num) - n) < Math.abs(Number(best.num) - n) ? s : best));
}

// The model seat nearest the ticket, in its category: `venue` has `seats` (layouts.js) and
// maybe `ticket`, how the venue's tickets read (row ranges, a chair's width, or one per category). A
// standing area puts the fan in its middle. Null only when the category has no seats.
export function matchSeat(venue, cat, t) {
  const inCat = (venue?.seats || []).filter(s => s.cat === cat);
  if (!inCat.length) return null;
  const c = cleanTicket(t) || { sec: '', door: '', row: '', num: '' };
  const spec = venue.ticket || null;
  // One entry per section: its code, its name and the middle of its seats.
  const secs = [...inCat.reduce((m, s) => {
    const e = m.get(s.sec) || { sec: s.sec, secName: s.secName, sum: [0, 0], n: 0 };
    e.sum[0] += s.x; e.sum[1] += s.z; e.n++;
    return m.set(s.sec, e);
  }, new Map()).values()].map(e => ({ ...e, at: [e.sum[0] / e.n, e.sum[1] / e.n] }));
  const sec = matchSection(secs, c.sec, spec);
  const pool = inCat.filter(s => s.sec === sec.sec);
  if (pool.every(s => s.standing)) {
    const cx = pool.reduce((a, s) => a + s.x, 0) / pool.length, cz = pool.reduce((a, s) => a + s.z, 0) / pool.length;
    return pool.reduce((best, s) => (Math.hypot(s.x - cx, s.z - cz) < Math.hypot(best.x - cx, best.z - cz) ? s : best));
  }
  const rows = [...new Set(pool.map(s => s.row))].sort((a, b) => rowIndex(a) - rowIndex(b) || natural(a, b));
  const range = spec?.rows?.[sec.sec] || spec?.rows?.[cat] || null;
  const row = matchRow(rows, c.row, range);
  const chair = spec?.seatWidth;
  return matchNum(pool.filter(s => s.row === row), c.num, (typeof chair === 'object' ? chair?.[cat] : chair) || 0);
}
