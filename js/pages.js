// Fan pages: home, the concert list, a concert, unlocking a 3D pass, My 3D passes and the
// questions. The partner page lives in partners.js, the admin in admin.js and the 3D
// viewer in viewer.js.
import { formatRpShort, crowdSeats, REAL_KEYS } from './layouts.js';
import { loadScene3d, introOnNextTour } from './viewer.js';
import { HERO_STILLS, HERO_STILL_W } from './herostills.js';
import { promoPlan } from './seatplans.js';
import { dotMap as dotMapNow, dotSvg, seatsBuilt, usesTemplateDots, DOT_W, DOT_H } from './dotmap.js';
import { EVENTS, CITY, LISTED, getEvent, eventMeta, placeOf, timeKnown, minPrice, isConcert, demoFor, onTiket, sellerOf, saleInfo, EVENT_TYPES, typeOf, optionsOf, isCard } from './events.js';
import { cardImg, eventImg, kindCover, posterFig, posterImg, thumbImg, coverThumb } from './media.js';
import { picker } from './picker.js';
import { whenOf, startOf, venueClock, gapText, isOver } from './when.js';
import { holdIg, waTiles } from './fans.js';
import { justBought, buyUrl, buyAttrs, buyLink, travelUrl, TRAVEL, passes, activePass, upgradable, plusOnSale, claim, holdPass, refresh, passLink, clicksFor, STATUS, markVerified, sendCode, useCode } from './passes.js';
import { checkClaim, formatFee } from './rules.js';
import { PLUS_FEE, UPGRADE_FEE, PAY_MINUTES, line, email as cleanEmail, isEmail, planOf, feeOf, normalFee, promoOn } from './order.js';
import { promo, taken, wasFee, promoTag, takePromo, promoChanged } from './promo.js';
import { signIn, PROVIDERS } from './sso.js';
import { TIERS, STAR } from './logomotion.js';
import { bindPeek } from './peek.js';
import { plusKind, plusList } from './plusfeatures.js';
import { PAY_GROUPS, PAY_METHODS, payMethod, payDetails, wayName } from './paymethods.js';
import { loadSnap, embedSnap, hideSnap } from './snap.js';
import { FAQ_FANS, faqHtml } from './content.js';
import { accountOn, me, meNews, isMine, sendSignCode, signInWithCode, signInWithGoogle, signInWithToken, signOut, refreshMe } from './account.js';
import { looksFor } from './looks.js';
import { matchSeat, ticketLabel, cleanTicket, parseLabel } from './ticket.js';
import { forgetTeam } from './team.js';
import { showBuzz, hideBuzz } from './buzz.js';
import { paintSeatName, seatNameChoice, igChoice } from './seatnameform.js';
import { avatarSrc } from './seatname.js';
import { $, $$, esc, icon, state, QUALITY, entranceTicket, share, copyText, bindSubscribe, toast, pageToTop, countdownHtml, tickCountdowns, spotStats } from './ui.js';

const DAY = 864e5;
const cityCode = e => CITY[placeOf(e).city]?.code || '';
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
// Keeps a short phrase on one line ("Jakarta Utara"): it wraps only between phrases.
const keep = t => t.replace(/ /g, ' ');
// Stub code: the category's own, or its first word keeping a number ('CAT 1', not 'CAT').
export const code = c => (c.code || (/^\S+ \d+$/.test(c.name) ? c.name : c.name.split(' ')[0])).toUpperCase();
const out = icon('i-out');

// ---------------------------------------------------------------- the catalogue

// A concert stays on the lists until the day after the show; its own page keeps working.
// The tag on an event page and what its 3D block looks at, by the kind of event.
const TYPE_TAG = { football: 'Football', sport: 'Sport', combat: 'Fight night', cinema: 'Cinema', theatre: 'Theatre' };
const SEE_WHAT = { football: 'pitch', sport: 'court', combat: 'ring', cinema: 'screen' };
// What the ticket card calls its pass, by the kind of event.
const PASS_LABEL = { football: 'Match pass', sport: 'Match pass', combat: 'Fight pass', cinema: 'Cinema pass', theatre: 'Show pass' };
// A film stays on the lists through its run (`until`), a show until it has ended.
export const upcoming = e => !isOver(e);
export const byDate = (a, b) => startOf(a) - startOf(b);
export const onSale = () => EVENTS.filter(upcoming).sort(byDate);
export const featured = () => EVENTS.find(e => e.featured && upcoming(e)) || onSale()[0] || EVENTS[0];
// All dates of one show (BTS plays three nights), soonest first.
// Other dates of the show; another ticket class of the same showing is not another date.
export const datesOf = e => (optionsOf(e).length > 1 ? [e] : EVENTS.filter(x => x.title === e.title)).sort(byDate);
// The lowest price over a showing's ticket classes.

// Times not yet announced by the promoter read "to be announced", never a guess.
const doorsKnown = e => timeKnown(e) && e.doors !== 'TBA';
const clock = (e, hhmm) => venueClock(e, hhmm).time;
export function timesLine(e) {
  if (!timeKnown(e)) return 'times to be announced';
  const start = whenOf(e).time;
  return doorsKnown(e) ? `doors ${clock(e, e.doors)} · show ${start}` : `starts ${start}`;
}

// ---------------------------------------------------------------- shared pieces

// Top-down dot plan of a venue (js/dotmap.js). Drawn at once when the venue's seats are laid
// out already; otherwise the page shows an empty plan of the same size and fills it from the
// build's file for the template (assets/dots/<template>.json), so the concert page never
// lays out tens of thousands of seats for a picture. Should that file not come, or the show
// move seats between categories, the plan is drawn from the seats in an idle moment.
export function dotMap(v, opts) {
  const byCat = opts?.byCat ?? !!v.zoneColors;
  if (seatsBuilt(v)) return dotMapNow(v, { byCat });
  return `<svg class="tpl-map" viewBox="0 0 ${DOT_W} ${DOT_H}" aria-hidden="true" data-dots="${esc(v.eventId)}"${byCat ? ' data-bycat' : ''}></svg>`;
}

const dotFiles = new Map();
const idleDo = f => (window.requestIdleCallback || (g => setTimeout(g, 30)))(f, { timeout: 1500 });
// Fills the empty plans dotMap left inside `root` for `v` (the show it was drawn for).
export function fillDots(root, v) {
  root.querySelectorAll('svg[data-dots]').forEach(el => {
    if (el.dataset.dots !== v.eventId) return;
    const opts = { byCat: el.hasAttribute('data-bycat') };
    const put = html => { if (el.isConnected) el.outerHTML = html; };
    const fromSeats = () => idleDo(() => put(dotMapNow(v, opts)));
    if (!usesTemplateDots(v)) { fromSeats(); return; }
    if (!dotFiles.has(v.key)) {
      dotFiles.set(v.key, fetch(`assets/dots/${encodeURIComponent(v.key)}.json`).then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status)))));
    }
    dotFiles.get(v.key).then(g => put(dotSvg(g, v, opts)), () => { dotFiles.delete(v.key); fromSeats(); });
  });
}

// Where the price is printed: the seller's name with it.
// The official seller's logo, taken from the seller's own site, for the hero's seller note.
// Logos drawn for a light background sit on a white chip; the rest are light on transparent.
const SELLER_LOGOS = {
  'tiket.com': ['tiket-com-logo.webp', 90, 20],
  'Loket.com': ['loket-logo.webp', 74, 20, true],
  'TipTip': ['tiptip-logo.webp', 67, 20, true],
  'Traveloka': ['traveloka-logo.webp', 89, 20],
  'Cinema XXI': ['cinema-xxi-logo.webp', 97, 17],
};
const sellerLogo = e => {
  const l = SELLER_LOGOS[sellerOf(e)];
  return l ? `<img class="ev-seller-logo${l[3] ? ' chip' : ''}" src="assets/brand/${l[0]}" alt="${esc(sellerOf(e))}" width="${l[1]}" height="${l[2]}" decoding="async">` : '';
};
// The two prices on a concert page, side by side so neither is taken for the other: the 3D
// seat view, sold here, and the ticket to the show itself, sold by the official seller.
const priceBox = (e, from) => {
  const what = typeOf(e) === 'concert' ? 'Concert ticket' : 'Ticket';
  return `<div class="ev-prices">
    <div class="ev-price is-pass"><small>${icon('i-eye')}<span>3D seat view · on Atvents</span></small><b class="ev-price-now">${formatFee()}${wasFee()}</b><span class="ev-price-note">${promoOn ? promoTag() : 'Opens as soon as you pay'}</span></div>
    <div class="ev-price"><small>${icon('i-out')}<span>${what} · on ${esc(sellerOf(e))}</span></small><b>${from == null ? `Price on ${esc(sellerOf(e))}` : `from ${formatRpShort(from)}`}</b><span class="ev-price-note">${sellerLogo(e) || ''}<span>Official seller, not sold here</span></span></div>
  </div>`;
};

// The dates a pass stands for, as its corner prints them: "30 JAN 2027", "16 & 17 JAN 2027",
// "26, 27 & 29 DEC 2026", "1–4 MAR 2027", or "30 DEC 2026 – 2 JAN 2027" across months.
function datesText(list) {
  const p = list.map(x => whenOf(x).pill.split(' ')), [d0, m0, y0] = p[0], [dN, mN, yN] = p[p.length - 1];
  if (p.length === 1) return p[0].join(' ');
  if (m0 !== mN || y0 !== yN) return `${d0} ${m0}${y0 === yN ? '' : ` ${y0}`} – ${dN} ${mN} ${yN}`;
  if (p.length > 3) return `${d0}–${dN} ${m0} ${y0}`;
  const days = p.map(x => x[0]);
  return `${days.slice(0, -1).join(', ')} & ${dN} ${m0} ${y0}`;
}

// The pass's name sits on one line when it still prints large there (30px on a 286px
// card), else on two, split where the longer line is shortest; the card's width sets the
// size (see .tkt-title). Widths are Inter Bold capitals at the title's tracking, in ems.
const GLYPH = Object.fromEntries([
  [0.2, ' '], [0.25, 'I'], [0.3, "'.,:!"], [0.4, '1'], [0.43, '-'], [0.53, 'L?'], [0.55, 'FJ7'],
  [0.57, 'E'], [0.59, '25'], [0.62, 'PRS3689'], [0.63, 'BTZ'], [0.64, '04&'], [0.69, 'DK'],
  [0.7, 'UYCX'], [0.71, 'AHV'], [0.72, 'G'], [0.73, 'N'], [0.74, 'OQ'], [0.9, 'M'], [1, 'W'],
].flatMap(([w, cs]) => [...cs].map(c => [c, w])));
const emOf = t => [...t.toUpperCase()].reduce((w, c) => w + (GLYPH[c] ?? 0.7), 0);
function titleLines(t) {
  const one = emOf(t), words = t.split(' ');
  if (286 / one >= 30 || words.length < 2) return { lines: [t], em: one };
  return words.slice(1).reduce((best, _, i) => {
    const lines = [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')];
    const em = Math.max(...lines.map(emOf));
    return em < best.em ? { lines, em } : best;
  }, { lines: [t], em: Infinity });
}

// The home page's cards are concert passes: the poster behind, the logo and the date and
// venue in the top corners, the name just above the perforation, and where a ticket prints
// its price, a pointer to the 3D view: no price on the cover, since the concert ticket's
// price read as the price of the 3D pass. Both prices are on the concert page (priceBox). `run` makes one pass stand for every coming date of the show. Cards carry
// no sold-out marks: what Atvents sells, the 3D seat view, never sells out. Concert tickets
// that the seller has run out of are said in a note when the fan clicks through to the
// seller (js/soldpop.js). The whole pass opens its page.
function ticketCard(e, opts = {}) {
  const v = placeOf(e);
  const dates = opts.run ? datesOf(e).filter(x => x === e || upcoming(x)) : [e];
  const name = titleLines(e.title);
  const tags = [];
  if (!opts.past && dates.some(x => activePass(x.id))) tags.push(`<span class="tag tag-coral">${icon('i-eye')}3D pass</span>`);
  return `<article class="ev tkt${opts.past ? ' is-past' : ''}">
    <div class="tkt-bg">${cardImg(e, `${v.name}, ${v.city}`)}</div>
    <div class="tkt-in">
      <div class="tkt-top">
        <span class="tkt-brand">${icon('i-mark')}<span>atvents<small>3D seat view</small></span></span>
        <p class="tkt-when"><b>${datesText(dates)}</b>${typeOf(e) === 'cinema' ? '' : `<span>${esc(v.name)}, ${keep(esc(v.city))}</span>`}</p>
      </div>
      ${tags.length ? `<p class="tkt-tags">${tags.join('')}</p>` : ''}
      <h3 class="tkt-title" style="--em:${name.em.toFixed(2)}"><a class="ev-link" href="#event-${e.id}">${name.lines.map(esc).join('<br> ')}</a></h3>
      <div class="tkt-cut" aria-hidden="true"></div>
      <div class="tkt-foot">
        <div class="tkt-code"><small>${PASS_LABEL[typeOf(e)] || 'Concert pass'}</small><i class="barcode"></i></div>
        <p class="tkt-price">${opts.past ? '<span class="tkt-past">Past event</span>' : `<span class="tkt-cta">View in 3D${icon('i-arrow')}</span>`}</p>
      </div>
    </div></article>`;
}

// One card a show, soonest first, for the home page and "more concerts".
const oncePerShow = list => list.filter((e, i, all) => all.findIndex(x => x.title === e.title) === i).map(e => (isCard(e) ? e : optionsOf(e)[0]));

// Shows that ended in the last two months, newest first: a search still finds them, marked.
const recentPast = (now = Date.now()) => oncePerShow(EVENTS.filter(e => typeOf(e) !== 'cinema' && e.dateISO && isOver(e, now) && startOf(e) > now - CAL_BACK).sort((a, b) => startOf(b) - startOf(a)));

// Big hero title: shrink long names so they stay on one line on desktop. Phones wrap the
// title, so there the longest word sets the size.
function titleSize(t) {
  const len = t.length, word = Math.max(...t.split(' ').map(w => w.length));
  const phone = word > 7 ? `--tsm:min(120px,${Math.min(16, 88 / (word * 0.78)).toFixed(1)}vw);` : '';
  if (len <= 10) return phone;
  if (len <= 14) return `${phone}--ts:clamp(70px,10.4vw,176px)`;
  if (len <= 20) return `${phone}--ts:clamp(60px,7.6vw,128px)`;
  return `${phone}--ts:clamp(36px,${(86 / (len * 0.62)).toFixed(2)}vw,98px)`;
}
const heroTitle = e => `<h1 class="giant hero-title" style="${titleSize(e.title)}">${esc(e.title)}</h1>`;

function kicker(sub) {
  const w = sub.split(' ');
  const cut = Math.max(1, Math.ceil(w.length / 2));
  return `<p class="hero-kicker"><span class="w-fill">${esc(w.slice(0, cut).join(' '))}</span> <span class="w-ol">${esc(w.slice(cut).join(' '))}</span></p>`;
}

// A category as a white entrance ticket. The whole ticket is the link out to tiket.com. A
// category the seller has sold out of looks the same: the note comes on the click (js/soldpop.js).
function catTicket(e, c, { dark = false, meta } = {}) {
  return entranceTicket({
    ev: e.title, sub: c.name, code: code(c), price: c.price, href: esc(buyUrl(e)), attrs: buyAttrs(e, c.id),
    buy: 'Buy', dark, date: whenOf(e).pill, city: cityCode(e), na: c.note || (c.price == null ? `Price on ${sellerOf(e)}` : ''),
    meta: meta ?? (onTiket(e) ? '<span>Opens tiket.com · 3D seat view included</span>' : `<span>Opens ${esc(sellerOf(e))} · not sold on tiket.com</span>`),
  });
}

// ---------------------------------------------------------------- home

// The kinds of event on the home page, one card each. `types` are typeOf values; `demo` the
// layout whose render stands in when nothing of that kind is on sale.
const KINDS = [
  { key: 'concert', name: 'Concerts', title: 'Concerts', one: 'concert', types: ['concert'], what: 'Arenas and stadiums', demo: 'concert' },
  { key: 'sports', name: 'Sport', title: 'Football & sport', one: 'match', many: 'matches', types: ['football', 'sport', 'combat'], what: 'Pitches, courts and rings', demo: 'stadium' },
  { key: 'cinema', name: 'Cinema', title: 'Cinema', one: 'film', types: ['cinema'], what: 'Studios, row by row', demo: 'cinema' },
  { key: 'festival', name: 'Festivals', title: 'Festivals', one: 'festival', types: ['festival'], what: 'Open-air stages and festival floors', demo: 'stadium-end' },
];
const KIND_TYPES = Object.fromEntries(KINDS.map(k => [k.key, k.types]));

let homeBound = false;

export function renderHome() {
  if (!homeBound) {
    homeBound = true;
    bindSubscribe($('#news-form'), { kind: 'newsletter', done: 'You’re on the list. The next big concert lands in your inbox.' }, $('#news-msg'));
  }
  // Three rows of four: the twelve nearest live events, concerts and fight nights alike.
  // Films have their own list.
  const near = oncePerShow(onSale()).filter(e => typeOf(e) !== 'cinema').slice(0, 12);
  $('#home-events').innerHTML = near.map(e => ticketCard(e, { run: true })).join('');

  // One card per kind of event we cover, each opening the list filtered to it. A kind with
  // nothing on sale yet still shows, with its 3D venue and the alerts.
  const shows = oncePerShow(onSale());
  $('#home-venues').innerHTML = KINDS.map((k, i) => {
    const list = shows.filter(e => k.types.includes(typeOf(e)));
    const from = Math.min(...list.map(e => minPrice(e.id) ?? Infinity));
    const venues = new Set(list.map(e => placeOf(e).name)).size;
    return `<a class="venue" href="${list.length ? `#events-${k.key}` : '#news-form'}">
      <div class="venue-cover">${kindCover(k.key, `${k.title}: the view from a seat`)}</div>
      <div class="venue-body">
        <span class="venue-n">0${i + 1} · ${esc(k.name)}</span>
        <h3>${esc(k.title)}</h3>
        <p>${esc(k.what)}${venues ? ` · ${plural(venues, 'venue')} in 3D` : ''}</p>
        <div class="venue-foot"><span>${list.length ? plural(list.length, k.one, k.many) : 'Coming soon · get the alerts'}${from < Infinity ? ` · from <b>${formatRpShort(from)}</b>` : ''}</span><span class="go">${icon('i-arrow')}</span></div>
      </div></a>`;
  }).join('');

  $('#home-faq').innerHTML = faqHtml(FAQ_FANS, ['price', 'unlock', 'pay', 'seller', 'footage']);
  renderNews();
  renderCalendar();
  bindFootageForm();
}

// ---------------------------------------------------------------- events calendar

// Every dated event (films have no single date) on a month of picture tiles; picking a day
// lists all of its events beside the grid.
const CAL_DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CAL_MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const cal = { month: '', day: '' };
const dayOf = e => e.dateISO.slice(0, 10);
// Upcoming dated events plus the ones of the last two months, so a show that just
// happened stays on the calendar, marked as past, instead of vanishing.
const CAL_BACK = 62 * DAY;
function calEvents(now = Date.now()) {
  const seen = new Set();
  return EVENTS.filter(e => typeOf(e) !== 'cinema' && e.dateISO && startOf(e) > now - CAL_BACK).sort(byDate).filter(e => {
    const k = `${e.title}|${dayOf(e)}`;
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });
}
const calLabel = day => {
  const d = new Date(`${day}T12:00:00Z`);
  return `${['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()].toUpperCase()} ${d.getUTCFullYear()}`;
};
function renderCalendar() {
  const root = $('#home-cal');
  if (!root) return;
  const list = calEvents();
  const byDay = new Map();
  for (const e of list) byDay.set(dayOf(e), [...(byDay.get(dayOf(e)) || []), e]);
  const months = [...new Set(list.map(e => dayOf(e).slice(0, 7)))].sort();
  if (!months.length) { root.innerHTML = '<p class="cal-empty">No dated events on sale right now.</p>'; return; }
  // A day is past when every event on it has ended. The calendar opens on the next show.
  const pastDay = d => (byDay.get(d) || []).every(e => isOver(e));
  const next = list.find(e => !isOver(e));
  if (!months.includes(cal.month)) cal.month = next ? dayOf(next).slice(0, 7) : months[months.length - 1];
  const inMonth = [...byDay.keys()].filter(d => d.startsWith(cal.month)).sort();
  if (!inMonth.includes(cal.day)) cal.day = inMonth.find(d => !pastDay(d)) || inMonth[inMonth.length - 1];

  // Each day is a tile. A day with events is filled with the first event's cover, its other
  // events as small round covers in the corner (two at most, then +N) and the title below.
  const [y, m] = cal.month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)), lead = (first.getUTCDay() + 6) % 7;
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Math.ceil((lead + daysIn) / 7) * 7;
  const av = e => `<span class="cal-av">${coverThumb(e, 'cover-thumb', { small: true }) || `<b>${esc(e.title.slice(0, 1))}</b>`}</span>`;
  let grid = '';
  for (let i = 0; i < cells; i++) {
    const d = new Date(Date.UTC(y, m - 1, 1 - lead + i)), key = d.toISOString().slice(0, 10), out = d.getUTCMonth() !== m - 1;
    const evs = out ? [] : byDay.get(key) || [];
    if (!evs.length) { grid += `<div class="cal-cell${out ? ' is-out' : ''}"><span class="cal-n">${d.getUTCDate()}</span></div>`; continue; }
    const rest = evs.slice(1), shown = rest.length > 2 ? rest.slice(0, 2) : rest;
    const stack = rest.length ? `<span class="cal-avs">${shown.map(av).join('')}${rest.length > 2 ? `<span class="cal-av cal-av-more">+${rest.length - 2}</span>` : ''}</span>` : '';
    const past = pastDay(key);
    grid += `<button class="cal-cell has-ev${past ? ' is-past' : ''}${key === cal.day ? ' is-sel' : ''}" type="button" data-day="${key}" aria-pressed="${key === cal.day}">
      <span class="cal-bg">${coverThumb(evs[0], 'cover-thumb', { tall: '(max-width: 760px) 52px, 112px' })}</span><span class="cal-n">${d.getUTCDate()}</span>${stack}${past ? '<span class="cal-past">Past event</span>' : ''}
      <span class="cal-name"><span>${esc(evs[0].title)}</span>${evs.length > 1 ? `<em>+${evs.length - 1}</em>` : ''}</span>
      <span class="sr-only">${evs.map(e => esc(e.title)).join(', ')}</span></button>`;
  }

  // Beside the grid, every event of the chosen day with its round cover.
  const sel = byDay.get(cal.day) || [];
  const row = e => `<a class="cal-row${isOver(e) ? ' is-past' : ''}" href="#event-${esc(e.id)}">${av(e)}<span><b>${esc(e.title)}</b><small>${esc(placeOf(e).name)}, ${esc(placeOf(e).city)}</small>${isOver(e) ? '<em class="cal-past-tag">Past event</em>' : ''}</span>${icon('i-arrow')}</a>`;
  const one = sel.length === 1 ? sel[0] : null;
  const allPast = sel.length && sel.every(e => isOver(e));
  root.innerHTML = `
    <div class="cal-tabs" role="tablist">${months.map(k => { const [yy, mm] = k.split('-').map(Number); return `<button type="button" role="tab" data-month="${k}" aria-selected="${k === cal.month}">${MON[mm - 1]} ${yy}</button>`; }).join('')}</div>
    <div class="cal-body">
      <div class="cal-grid"><div class="cal-dow">${CAL_DOW.map(d => `<span>${d}</span>`).join('')}</div><div class="cal-days">${grid}</div></div>
      <aside class="cal-side">
        <div class="cal-date">${calLabel(cal.day)}</div>
        <h3 class="cal-count">${sel.length === 1 ? '1 event this day' : `${sel.length} events this day`}</h3>
        ${allPast ? `<p class="cal-past-note">${sel.length === 1 ? 'This event has passed.' : 'These events have passed.'}</p>` : ''}
        <div class="cal-rows">${sel.map(row).join('')}</div>
        ${one ? `<div class="cal-btns"><a class="btn ${allPast ? 'btn-line' : 'btn-coral'} btn-sm" href="#event-${esc(one.id)}">Event details</a>${allPast ? '' : `<a class="btn btn-line btn-sm" href="#seats-${esc(one.id)}">See in 3D</a>`}</div>` : ''}
      </aside>
    </div>`;
  root.querySelectorAll('[data-month]').forEach(b => b.addEventListener('click', () => { cal.month = b.dataset.month; cal.day = ''; renderCalendar(); }));
  root.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => { cal.day = b.dataset.day; renderCalendar(); }));
}

// ---------------------------------------------------------------- concert updates

// The latest on the big shows, from the concert list itself: sales opening soon, sales
// that opened in the last weeks, shows coming up in the next month and categories sold
// out. Newest news first; each line opens the concert.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayMon = ms => { const d = new Date(ms); return `${d.getDate()} ${MON[d.getMonth()]}`; };
export function concertNews(now = Date.now()) {
  const items = [];
  // Concerts only: films and other kinds have their own lists.
  for (const e of oncePerShow(onSale()).filter(e => typeOf(e) === 'concert')) {
    const sale = saleInfo(e, now), start = startOf(e), v = placeOf(e), n = datesOf(e).length;
    const dates = n > 1 ? `${n} dates from ${whenOf(e).date}` : whenOf(e).date;
    if (sale?.soon) items.push({ e, at: now + 1, tag: 'Sale soon', text: `Tickets for ${e.title} go on sale ${sale.date} on ${sellerOf(e)}.` });
    else if (sale && now - sale.ms < 45 * DAY) items.push({ e, at: sale.ms, tag: 'On sale', text: `${e.title}: tickets on sale on ${sellerOf(e)} since ${sale.date}. ${dates}, ${v.name}.` });
    if (start - now < 31 * DAY) items.push({ e, at: now, tag: start - now < 8 * DAY ? 'This week' : 'Coming up', text: `${e.title} plays ${v.name}, ${dates}.${timeKnown(e) ? ` Show starts ${whenOf(e).time}.` : ' Times still to be announced.'}` });
    // No sold-out news: it reads as if the 3D seat view were gone. The seller's stock is said on the way out (js/soldpop.js).
  }
  return items.sort((a, b) => b.at - a.at);
}

function renderNews() {
  if (!$('#home-news')) return;
  const list = concertNews().slice(0, 8);
  $('#home-news').innerHTML = list.map(n => `<li><a href="#event-${n.e.id}">
      <span class="nl-tag${n.tag === 'Sale soon' || n.tag === 'This week' ? ' is-hot' : ''}">${esc(n.tag)}</span>
      <span class="nl-text">${esc(n.text)}</span>
      <span class="nl-when">${esc(dayMon(n.tag === 'On sale' ? n.at : startOf(n.e)))}</span>
      <span class="go">${icon('i-arrow')}</span>
    </a></li>`).join('');
}

// ---------------------------------------------------------------- footage (coming soon)

// Not on sale yet: the page shows what is coming, per concert, and takes emails for the
// waiting list. Nothing here can be bought.
export function renderFootage() {
  const shows = oncePerShow(onSale()).slice(0, 6);
  $('#footage-grid').innerHTML = shows.map(e => `<li class="fg-card">
      <div class="fg-media">${eventImg(e, '')}<span class="fg-play" aria-hidden="true">${icon('i-play')}</span><span class="soon-tag">Coming soon</span></div>
      <div class="fg-body"><b>${esc(e.title)}</b><small>${esc(whenOf(e).date)} · ${esc(placeOf(e).name)}</small><span class="fg-price">Clips and photos · price to come</span></div>
    </li>`).join('');
  bindFootageForm();
}

let footageBound = false;
function bindFootageForm() {
  if (footageBound || !$('#footage-form')) return;
  footageBound = true;
  bindSubscribe($('#footage-form'), { kind: 'footage', done: 'You’re on the list. We write once, when footage goes on sale.' }, $('#footage-msg'));
}

// ---------------------------------------------------------------- concert list

const listQuery = { q: '', type: 'all' };
// A film is found by its name, studio and class, not a city: it plays in cinemas everywhere.
const findText = e => [EVENT_TYPES[typeOf(e)], e.title, e.subtitle, e.host, placeOf(e).name, typeOf(e) === 'cinema' ? '' : placeOf(e).city].join(' ').toLowerCase();

// The search in the desktop header: as you type, the six nearest events that match, each
// opening its page; Enter (or the last row) opens the whole list filtered by the words.
// "/" anywhere jumps to it. Phones have their own search on the home page.
export function bindNavSearch() {
  const form = $('#nav-find'), input = $('#nav-q'), box = $('#nav-hits');
  if (!form) return;
  let pick = -1;
  const rows = () => [...box.querySelectorAll('a')];
  const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); pick = -1; };
  const show = () => {
    const q = input.value.trim().toLowerCase();
    if (!q) return close();
    const soon = oncePerShow(onSale().filter(e => !isOver(e))).filter(e => findText(e).includes(q));
    const gone = recentPast().filter(e => findText(e).includes(q) && !soon.some(x => x.title === e.title));
    const hits = [...soon, ...gone];
    box.innerHTML = (hits.length ? hits.slice(0, 6).map(e => { const past = !soon.includes(e); return `<a class="nh-row${past ? ' is-past' : ''}" role="option" href="#event-${e.id}">${thumbImg(e)}<span><b>${esc(e.title)}</b><small>${esc(datesText(past ? [e] : datesOf(e).filter(x => x === e || (upcoming(x) && !isOver(x)))))}${typeOf(e) === 'cinema' ? ' · Cinema XXI' : ` · ${esc(placeOf(e).name)}, ${esc(placeOf(e).city)}`}</small></span><em>${past ? 'Past event' : esc(TYPE_TAG[typeOf(e)] || 'Concert')}</em></a>`; }).join('')
      : `<p class="nh-none">No event matches “${esc(input.value.trim())}”.</p>`)
      + `<a class="nh-all" role="option" href="#concerts" data-all>${hits.length ? `See all ${plural(hits.length, 'result')}` : 'See every event'} ${icon('i-arrow')}</a>`;
    box.hidden = false; input.setAttribute('aria-expanded', 'true'); pick = -1;
  };
  const all = () => { listQuery.q = input.value.trim(); listQuery.type = 'all'; const f = $('#concerts-q'); if (f) f.value = listQuery.q; };
  input.addEventListener('input', show);
  input.addEventListener('focus', show);
  input.addEventListener('keydown', ev => {
    const r = rows();
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault(); if (!r.length) return;
      pick = (pick + (ev.key === 'ArrowDown' ? 1 : -1) + r.length) % r.length;
      r.forEach((a, i) => a.classList.toggle('is-on', i === pick));
    } else if (ev.key === 'Escape') { close(); input.blur(); }
  });
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const a = rows()[pick];
    if (a && !a.hasAttribute('data-all')) location.hash = a.getAttribute('href');
    else { all(); location.hash = '#concerts'; renderConcerts(); }
    close(); input.blur();
  });
  box.addEventListener('click', ev => { const a = ev.target.closest('a'); if (a?.hasAttribute('data-all')) all(); close(); input.blur(); if (a?.hasAttribute('data-all') && location.hash === '#concerts') renderConcerts(); });
  document.addEventListener('click', ev => { if (!form.contains(ev.target)) close(); });
  document.addEventListener('keydown', ev => {
    if (ev.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !ev.metaKey && !ev.ctrlKey) { ev.preventDefault(); input.focus(); }
  });
}
let typePicker = null;

export function renderConcerts() {
  if (!typePicker) {
    $('#concerts-q').addEventListener('input', e => { listQuery.q = e.target.value; renderConcerts(); });
    typePicker = picker($('#concerts-type'), { name: 'Type of event', label: 'Type', onPick: v => { listQuery.type = v; history.replaceState(null, '', '#events'); renderConcerts(); } });
  }
  // #events-<kind> (a home page card) opens the list filtered to that kind.
  const fromHash = location.hash.match(/^#events-(\w+)/)?.[1];
  if (fromHash) listQuery.type = fromHash;
  const q = listQuery.q.trim().toLowerCase();
  const match = e => !q || findText(e).includes(q);
  const all = onSale().filter(e => isCard(e) && !isOver(e));
  // The dropdown offers only the kinds of event on sale now, with a count each. Its list
  // scrolls after a few rows, so more kinds never make it run down the page.
  // "All sport" joins football, tennis and fights when more than one of them is on sale.
  const isType = (t, e) => t === 'all' || (KIND_TYPES[t] || [t]).includes(typeOf(e));
  const kinds = Object.keys(EVENT_TYPES).map(t => [t, all.filter(e => typeOf(e) === t).length]).filter(([, n]) => n);
  const sportKinds = kinds.filter(([t]) => KIND_TYPES.sports.includes(t));
  if (sportKinds.length > 1) kinds.splice(kinds.indexOf(sportKinds[0]), 0, ['sports', all.filter(e => isType('sports', e)).length]);
  if (listQuery.type !== 'all' && !kinds.some(([t]) => t === listQuery.type)) listQuery.type = sportKinds.length === 1 && listQuery.type === 'sports' ? sportKinds[0][0] : 'all';
  typePicker.set([['all', all.length], ...kinds].map(([t, n]) => ({ value: t, label: t === 'all' ? 'All events' : t === 'sports' ? 'All sport' : EVENT_TYPES[t], note: String(n) })), listQuery.type);
  let list = all.filter(e => isType(listQuery.type, e)).filter(match).sort(byDate);
  // "All events" is every concert, match and fight night by date; films have their own tab,
  // and two of them close the list as a taste of it. A search still finds every film.
  if (listQuery.type === 'all') {
    const films = list.filter(e => typeOf(e) === 'cinema'), live = list.filter(e => typeOf(e) !== 'cinema');
    list = [...live, ...(q ? films : films.slice(0, 2))];
  }
  $('#concerts-count').textContent = `${plural(all.length, 'event')} on sale, as listed in ${LISTED}. Prices as announced; tiket.com has the live price.`;
  // While searching, shows that just ended still come up, after the coming ones and marked.
  const gone = q ? recentPast().filter(e => isType(listQuery.type, e) && match(e)) : [];
  const pastBlock = gone.length ? `<h3 class="tkt-past-head">Past events</h3>${gone.map(e => ticketCard(e, { past: true })).join('')}` : '';
  $('#concerts-grid').innerHTML = list.length || gone.length ? list.map(e => ticketCard(e)).join('') + pastBlock
    : `<div class="empty-state"><h3>Nothing matches.</h3><p>${q ? `No event matches “${esc(listQuery.q.trim())}”.` : 'No events on sale right now.'} New shows are added as they go on sale: get the event alerts on the home page to hear first.</p>${q ? '<button class="btn btn-line" type="button" id="concerts-clear">Clear the search</button>' : ''}</div>`;
  $('#concerts-clear')?.addEventListener('click', () => { listQuery.q = ''; $('#concerts-q').value = ''; renderConcerts(); });
}

// ---------------------------------------------------------------- concert page

// The concert page hero: the whole venue in 3D from above, the show's poster on the stage
// screens. It is a still picture, not a live scene: a whole venue drawn 30 times a second
// behind a page being read and scrolled is what made the hero stutter, and it kept the
// graphics chip busy the whole visit. The stills are baked ahead (scripts/bake-heroes.mjs,
// js/herostills.js) and load like any picture, so the page never fetches the 3D code for
// them. A concert to come with no baked still yet has one drawn in the browser once, after the
// page has loaded, and the scene is thrown away the moment the picture is taken. Phones, films
// and shows that have taken place keep the cover.
const evHero = { id: '', url: '' };
export function stopEventHero() {
  evHero.id = '';
  if (evHero.url) URL.revokeObjectURL(evHero.url);
  evHero.url = '';
}
// The still's look: darker and a little less saturated, so the title reads on it.
export const HERO_GRADE = 'brightness(0.62) saturate(0.9)';
// Draws the venue once into `box` and returns the frame as a 2D canvas, graded. Also used by
// scripts/bake-heroes.mjs (through window.atventsBakeHero, with ?bake in the address).
export async function drawHeroStill(id, box, { level = 1 } = {}) {
  const { SeatScene } = await loadScene3d();
  const scene = new SeatScene(box, { interactive: false, labels: false, quality: QUALITY, maxLevel: level, fps: 30 });
  try {
    const venue = getEvent(id);
    if (!(await scene.load(venue, crowdSeats(venue)))) return null;
    // A few frames, so the screens' artwork and the crowd are all in.
    for (let i = 0; i < 6; i++) await new Promise(r => requestAnimationFrame(r));
    scene.setPaused(true);
    // Draws one frame now and copies it in the same task, before the browser clears it.
    scene.lastFrame = -1e9;
    scene.frame(performance.now());
    const src = scene.renderer.domElement, out = document.createElement('canvas');
    out.width = src.width; out.height = src.height;
    const g = out.getContext('2d');
    g.filter = HERO_GRADE;
    g.drawImage(src, 0, 0);
    return out;
  } finally {
    scene.dispose();
  }
}
if (new URLSearchParams(location.search).has('bake')) {
  window.atventsBakeHero = async (id, level = 2) => {
    const shot = await drawHeroStill(id, $('#ev-hero-3d'), { level });
    if (!shot) return null;
    const sized = w => {
      const c = document.createElement('canvas');
      c.width = w; c.height = Math.round(shot.height * w / shot.width);
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(shot, 0, 0, c.width, c.height);
      return c;
    };
    // The crowd is fine grain that costs bytes: under the dark grade and the title, these qualities look the same as higher ones.
    return { full: shot.toDataURL('image/webp', 0.66), 1920: sized(1920).toDataURL('image/webp', 0.68), 1280: sized(1280).toDataURL('image/webp', 0.72), w: shot.width, h: shot.height };
  };
}
async function startEventHero(id) {
  stopEventHero();
  if (HERO_STILLS[id] || new URLSearchParams(location.search).has('bake')) return;
  if (navigator.connection?.saveData || matchMedia('(max-width: 760px)').matches) return;
  // Films and shows that have taken place keep their covers, as scripts/bake-heroes.mjs
  // leaves them: drawing a whole venue held a laptop's page still for a second and a half.
  const e = eventMeta(id);
  if (typeOf(e) === 'cinema' || !upcoming(e)) return;
  evHero.id = id;
  // After the page has loaded and the browser is idle: drawing the venue never holds up the page.
  if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));
  await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 2000 }));
  const box = $('#ev-hero-3d');
  if (evHero.id !== id || !box) return;
  let shot;
  try { shot = await drawHeroStill(id, box); } catch { return; }
  if (!shot || evHero.id !== id) return;
  const blob = await new Promise(r => shot.toBlob(r, 'image/webp', 0.82));
  if (!blob || evHero.id !== id) return;
  evHero.url = URL.createObjectURL(blob);
  const img = new Image();
  img.className = 'ev-still';
  img.alt = '';
  img.src = evHero.url;
  await img.decode().catch(() => {});
  if (evHero.id !== id) return;
  box.replaceChildren(img);
  requestAnimationFrame(() => { box.classList.add('is-on'); $('#ev-hero')?.classList.add('has-3d'); });
}

// The baked still of a show's hero, for screens wider than a phone; '' when it has none.
function heroStillPic(id, label) {
  const v = HERO_STILLS[id];
  if (!v) return '';
  const f = `assets/hero/events/${id}`;
  // Phones get a 1-pixel stand-in: they keep the cover, and never fetch the still.
  return `<picture class="ev-still-pic"><source media="(min-width: 761px)" srcset="${f}-1280.webp?v=${v} 1280w, ${f}-1920.webp?v=${v} 1920w, ${f}.webp?v=${v} ${HERO_STILL_W}w" sizes="100vw"><img class="ev-still" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt="${label}" fetchpriority="high" decoding="async"></picture>`;
}

// What a show that is over says: a film's run has ended, a match or fight night has been held.
function pastLine(e, { short = false } = {}) {
  const t = typeOf(e);
  if (t === 'cinema') return short ? 'This film is no longer showing.' : 'This film is no longer showing. Its 3D studio stays open to look round.';
  if (t === 'concert') return short ? 'This concert has taken place.' : 'This concert has taken place. Its 3D venue stays open to look round.';
  return short ? 'This event has taken place.' : 'This event has taken place. Its 3D venue stays open to look round.';
}

// The parts of the concert page that depend on a pass on this device. With live payments a
// paid pass reads 'Checking…' until the Worker has confirmed it (passes.js), which is after
// the page is drawn: these are drawn again then (refreshEventPass), so a fan who has paid is
// never left with the Unlock button.
const evTags = (e, pass) => `<span class="tag tag-coral">${esc(TYPE_TAG[typeOf(e)] || 'Concert')}</span><span class="tag tag-white">${whenOf(e).block.dow} ${whenOf(e).block.day} ${whenOf(e).block.mon}</span>${pass ? `<span class="tag tag-line">${icon('i-eye')}3D pass on this device</span>` : ''}`;
function evHeroBtns(e, pass) {
  const id = e.id, live = upcoming(e), open = pass?.status === 'confirmed';
  return `${open ? `<a class="btn btn-coral" href="#tour-${esc(pass.id)}">Open my seat view ${icon('i-arrow')}</a>` : live ? `<a class="btn btn-coral ev-unlock-hero" href="#buy-${id}">Unlock seat view · ${formatFee()} ${icon('i-arrow')}</a>` : ''}${live ? buyLink(e, `Tickets on tiket.com ${out}`, 'btn btn-line') : ''}${live || open ? '' : `<a class="btn btn-line" href="#seats-${id}">Look round in 3D</a>`}`;
}
function evBar(e, pass) {
  const id = e.id, live = upcoming(e), v = placeOf(e), w = whenOf(e), dm = w.block;
  return `<div class="ev-bar-in">
      <span class="ev-date"><b>${dm.day}</b><small>${dm.mon}</small></span>
      <div class="ev-bar-t"><b>${esc(e.title)}</b><span>${esc(e.subtitle)} · ${esc(v.name)}${timeKnown(e) ? ` · ${esc(w.time)}` : ''}</span></div>
      ${(() => {
        // The bar counts down to the day of the show; a film says it is showing now.
        const at = startOf(e);
        if (typeOf(e) === 'cinema') return live ? `<span class="ev-from"><small>Now showing</small><b>${esc(sellerOf(e))}</b></span>` : '';
        if (at > Date.now()) return `<div class="ev-count"><small>Starts in</small>${countdownHtml(new Date(at).toISOString())}</div>`;
        return live ? '<span class="ev-from"><small>Today</small><b>On now</b></span>' : '';
      })()}
      ${pass?.status === 'confirmed' ? `<a class="btn btn-coral ev-bar-go" href="#tour-${esc(pass.id)}"><span class="ev-bar-go-t">Open my seat view</span><span class="ev-bar-go-p is-icon">${icon('i-arrow')}</span></a>`
        : live ? `<a class="btn btn-coral ev-bar-go" href="#buy-${id}"><span class="ev-bar-go-t">Unlock 3D seat view</span><span class="ev-bar-go-p">${wasFee()}${formatFee()}</span></a>` : ''}
    </div>`;
}
let shownEvent = '';
// The passes on this device changed (checked with the Worker, bought, removed): the concert
// page showing redraws its pass parts in place, keeping the hero picture and the scroll.
export function refreshEventPass() {
  const id = shownEvent, e = id && eventMeta(id);
  if (!e || !$('#ev-hero-btns')) return;
  const pass = activePass(id);
  $('#ev-tags').innerHTML = evTags(e, pass);
  $('#ev-hero-btns').innerHTML = evHeroBtns(e, pass);
  $('#ev-bar').innerHTML = evBar(e, pass);
  tickCountdowns();
  render3dPanel(e, getEvent(id));
}

export function renderEvent(id) {
  const e = eventMeta(id), venue = getEvent(id), v = placeOf(e), w = whenOf(e), dm = w.block;
  const live = upcoming(e), from = minPrice(id), pass = activePass(id);
  const url = `${location.origin}${location.pathname}#event-${id}`;
  const others = datesOf(e).filter(x => x.id !== id && upcoming(x));
  const opts = optionsOf(e);
  const poster = posterFig(e);
  $('#ev-hero').classList.toggle('has-poster', !!poster);
  $('#ev-hero').classList.toggle('has-still', !!HERO_STILLS[id]);
  $('#ev-hero').classList.remove('has-3d');
  $('#ev-hero').innerHTML = `
    <div class="hero-bg">
      ${eventImg(e, `${v.name}, ${v.city}`, { eager: true })}
      ${heroStillPic(id, `3D view of ${esc(v.name)} from above, with the stage for ${esc(e.title)}`)}
      <div class="hero-canvas ev-hero-3d" id="ev-hero-3d" role="img" aria-label="3D view of ${esc(v.name)} from above, with the stage for ${esc(e.title)}"></div>
      <i class="hero-shade" aria-hidden="true"></i>
    </div>
    <div class="hero-in">
      ${kicker(e.subtitle)}
      ${heroTitle(e)}
      <div class="hero-space"></div>
      <div class="hero-bar">
        ${poster}
        <div class="ev-info">
          <a class="back-link" href="#concerts">${icon('i-back')}All events</a>
          <div class="tags" id="ev-tags">${evTags(e, pass)}</div>
          <p class="ev-blurb">${esc(e.blurb)}</p>
          ${typeOf(e) !== 'cinema' && startOf(e) > Date.now() ? `<div class="ev-count ev-count-info"><small>Starts in</small>${countdownHtml(new Date(startOf(e)).toISOString())}</div>` : ''}
          ${live && saleInfo(e) ? `<p class="ev-sale">${icon('i-cal')}<span>${esc(saleInfo(e).line)}</span></p>` : ''}
          ${opts.length > 1 ? `<p class="ev-dates ev-opts">Ticket class ${opts.map(x => `<a class="pill" href="#event-${x.id}"${x === e ? ' aria-current="page"' : ''}>${esc(x.option)}<span>${formatRpShort(minPrice(x.id))}</span></a>`).join('')}</p>` : ''}
          ${others.length ? `<p class="ev-dates">Also on ${others.map(x => `<a class="pill" href="#event-${x.id}">${esc(whenOf(x).block.dow)} ${whenOf(x).block.day} ${whenOf(x).block.mon}</a>`).join('')}</p>` : ''}
          ${live ? priceBox(e, from)
            : `<p class="ev-official">${pastLine(e)}</p>`}
          <div class="row-btns" id="ev-hero-btns">${evHeroBtns(e, pass)}</div>
        </div>
        <div class="ev-actions">
          <div class="row-btns">
            <button class="btn btn-line btn-sm" type="button" id="ev-share">${icon('i-share')}Share</button>
            ${e.style && looksFor('all', e.style).length ? `<a class="btn btn-line btn-sm" href="#tryon-${e.style}">${icon('i-hanger')}Outfits for this show</a>` : ''}
          </div>
        </div>
      </div>
      <dl class="ev-specs">
        <div><dt>When</dt><dd>${esc(w.date)}<small>${timeKnown(e) ? esc([doorsKnown(e) && `Doors ${clock(e, e.doors)}`, `Start ${w.time}`, e.ends && `ends ${clock(e, e.ends)}`].filter(Boolean).join(' · ')) : typeOf(e) === 'cinema' ? 'Now showing: times for each cinema on m.tix' : 'Times to be announced by the promoter'}</small>${w.local ? `<small>${esc(w.local)}</small>` : ''}</dd></div>
        <div><dt>Where</dt><dd>${esc(v.name)}<small>${esc(v.address)}</small></dd></div>
        <div><dt>Promoter</dt><dd>${esc(e.host)}<small>${esc(e.hostNote)}</small></dd></div>
      </dl>
    </div>`;
  $('#ev-share').addEventListener('click', () => share({ title: e.title, text: `${e.title} · ${w.date} · ${v.name}. See the venue in 3D:`, url }));

  $('#ev-bar').innerHTML = evBar(e, pass);
  tickCountdowns();
  render3dPanel(e, venue);
  startEventHero(id);
  shownEvent = id;

  $('#ev-tickets-note').textContent = `${e.about.find(p => p.startsWith('Prices as announced')) || 'Prices as announced by the promoter.'} Each ticket opens the ${typeOf(e) === 'concert' ? 'concert' : 'event'} on ${sellerOf(e)}.`;
  // A stand-in show lists the promoter's own categories, when we have them.
  $('#ev-cats').innerHTML = (e.tickets || venue.categories).map((c, i) => catTicket(e, c, { dark: i === 0, meta: live ? undefined : `<span>${pastLine(e, { short: true })}</span>` })).join('');

  const gap = gapText(e);
  $('#ev-runs-sec').hidden = !e.runs.length;
  $('#ev-run-note').textContent = `${w.date}.${timeKnown(e) ? ` Times in ${w.zone}${gap ? `, your time zone. ${gap}` : ''}.` : ''}`;
  $('#ev-runs').innerHTML = e.runs.map(([t, h, p]) => { const c = venueClock(e, t); return `<li><b class="run-t">${esc(c.time)}${c.local ? `<small>${esc(c.local)}</small>` : ''}</b><h3>${esc(h)}</h3>${p ? `<p>${esc(p)}</p>` : ''}</li>`; }).join('');

  $('#ev-about').innerHTML = `
    <div class="about">
      <div class="about-text"><p class="eyebrow">About the show</p><h2 class="big big-sm"><span class="fade">${esc(e.title)}</span></h2>${e.about.map(p => `<p>${esc(p)}</p>`).join('')}</div>
      <aside class="host-card"><span class="eyebrow eyebrow-ink">Promoter</span><b>${esc(e.host)}</b><p>${esc(e.hostNote)}</p><i class="barcode"></i></aside>
      <div class="venue-box">
        <p class="eyebrow">Getting there</p>
        <dl class="venue-facts">
          <div><dt>${icon('i-pin')}Venue</dt><dd><b>${esc(v.name)}</b>${esc(v.address)}</dd></div>
          <div><dt>${icon('i-arrow')}Travel</dt><dd>${esc(v.transit || 'See the promoter’s guide for transport and parking')}</dd></div>
          <div><dt>${icon('i-seat')}Categories</dt><dd>${plural(venue.categories.length, 'category', 'categories')}${v.capacity ? ` · ${esc(v.capacity)}` : ''}</dd></div>
          <div><dt>${icon('i-clock')}Doors</dt><dd>${esc(doorsKnown(e) ? `${clock(e, e.doors)}, show at ${w.time}` : timeKnown(e) ? `To be announced, starts ${w.time}` : 'To be announced')}</dd></div>
        </dl>
        ${live ? `<div class="row-btns venue-trip">${Object.keys(TRAVEL).map(k => `<a class="btn btn-line btn-sm" href="${esc(travelUrl(e, k))}" target="_blank" rel="noopener sponsored" data-trip="${k}">${esc(TRAVEL[k].label(e))} ${out}</a>`).join('')}</div>
        <p class="venue-trip-note">Coming from out of town? Book a room or a flight on tiket.com, and find things to do on Klook.</p>` : ''}
      </div>
    </div>`;

  $('#ev-faq').innerHTML = faqHtml(FAQ_FANS, ['price', 'unlock', 'seller', 'tour', 'official']);

}

// "Your seat, in 3D": the plan in category colours, and what this device can do with it.
function render3dPanel(e, venue) {
  const id = e.id, pass = activePass(id);
  const mine = pass ? venue.catById[pass.cat] : null;
  const action = pass
    ? `<p class="ev3d-pass"><span class="pass-pill is-${pass.status}">${STATUS[pass.status].label}</span><span>Your 3D pass for ${esc(mine?.name || 'this concert')}. ${esc(STATUS[pass.status].note)}</span></p>
       <div class="row-btns">${pass.status === 'confirmed' ? `<a class="btn btn-coral" href="#tour-${esc(pass.id)}">Open my seat view ${icon('i-arrow')}</a>` : `<a class="btn btn-coral" href="#seats-${id}">Look round in 3D ${icon('i-arrow')}</a>`}<a class="btn btn-line" href="#passes">My 3D passes</a></div>`
    : `<ol class="mini-steps">
        <li><b>1</b><span>Look round the venue from above. Free, for everyone.</span></li>
        <li><b>2</b><span>Fill in your seat, your name and your email, and pay ${formatFee()}.</span></li>
        <li><b>3</b><span>Your pass opens at once: the tour takes you to the view from your seat.</span></li>
      </ol>
      <div class="row-btns"><a class="btn btn-coral" href="#seats-${id}">Look round in 3D ${icon('i-arrow')}</a></div>`;
  $('#ev-3d').innerHTML = `
    <div class="ev3d">
      <a class="ev3d-map" href="#seats-${id}" aria-label="Open the 3D venue">${promoPlan(id) || dotMap(venue, { byCat: true })}</a>
      <div class="ev3d-side">
        <p class="eyebrow">Your seat, in 3D</p>
        <h2 class="big big-sm"><span class="fade">See the ${SEE_WHAT[typeOf(e)] || 'stage'}</span> <span class="ol">from your seat</span></h2>
        ${action}
        <ul class="cat-key">${venue.categories.map(c => `<li><i style="background:${esc(c.color)}"></i><span>${esc(c.name)}</span><b>${c.price == null ? '' : formatRpShort(c.price)}</b></li>`).join('')}</ul>
      </div>
    </div>`;
  fillDots($('#ev-3d'), venue);
}

// ---------------------------------------------------------------- unlock a 3D pass

let unlockBound = false;

// One way in: the fan fills in the concert, the seat (picked from the venue's own seat
// list, so a seat that does not exist cannot be sent), their name and email, then pays the
// access fee. The pass opens as soon as the payment goes through. `eventId` comes from
// #unlock-<id>; without it, the first concert on sale. The name and email come from Google
// or Microsoft (js/sso.js), or are typed: `who` is who signed in, `typing` that the fan
// chose to type them. Continue stays greyed out until every field is filled. `fixed`: the
// concert was chosen on the page before, so it is shown, not asked again.
// `plan`: the pass chosen ('seat' or 'plus', js/order.js); `upgrade`: the paid seat pass on
// this device that is being upgraded to Plus (#upgrade-<pass id>), whose seat stays.
const unlock = { payment: null, data: null, again: null, method: '', who: null, typing: false, fixed: false, plan: 'seat', upgrade: null };

// What the order costs, and what it is called on the checkout.
const orderFee = d => (Number.isInteger(d?.amount) ? d.amount : feeOf(d?.plan, !!d?.upgrade));
// The normal price of an order, when it is (or will be) made at the December promo price: an
// order made already says so (the Worker answers promo and normal); one still to be made
// follows the promo as it stands. 0 when there is no promo price to show.
const promoOf = d => {
  if (Number.isInteger(d?.amount)) return Number.isInteger(d.normal) && d.normal > d.amount ? d.normal : 0;
  return promoOn ? normalFee(d?.plan, !!(d?.upgrade || d?.base)) : 0;
};
const orderName = d => (d?.upgrade || d?.base ? 'Upgrade to 3D Pass Plus' : planOf(d?.plan) === 'plus' ? '3D Pass Plus' : '3D seat view');

// Phones, "My seat 3D": the concerts on sale as cards in a sheet that rises from the bottom,
// in place of a dropdown that grows with every concert. A search field once there are many.
let evSheet = null, evSheetFrom = null;
function closeEvSheet() {
  if (!evSheet || evSheet.hidden) return;
  evSheet.hidden = true;
  document.documentElement.classList.remove('has-evsheet');
  evSheetFrom?.focus?.();
}
function openEvSheet(list) {
  if (!evSheet) {
    evSheet = document.createElement('div');
    evSheet.className = 'evsheet';
    evSheet.hidden = true;
    document.body.append(evSheet);
    evSheet.addEventListener('click', ev => {
      if (ev.target === evSheet || ev.target.closest('[data-es-close]') || ev.target.closest('.evsheet-grid a')) setTimeout(closeEvSheet, 0);
    });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeEvSheet(); });
    window.addEventListener('hashchange', closeEvSheet);
  }
  evSheet.innerHTML = `
    <div class="evsheet-card" role="dialog" aria-modal="true" aria-labelledby="es-title">
      <div class="evsheet-head"><div><h2 id="es-title">Choose your concert</h2><small>${list.length} on sale</small></div>
        <button class="evsheet-x" type="button" data-es-close aria-label="Close">${icon('i-x')}</button></div>
      <label class="evsheet-find">${icon('i-search')}<input type="search" placeholder="Search an event or venue" aria-label="Search an event"></label>
      ${monthChips(list)}
      <div class="evsheet-body">
        <ul class="evsheet-grid">${list.map(e => `<li ${pickData(e)}><a href="#unlock-${esc(e.id)}--${unlock.plan}">
          <span class="evsheet-img">${posterImg(e)}</span><b>${esc(e.title)}</b><small>${esc(whenOf(e).date)}</small><small>${esc(e.option ? `${placeOf(e).name} · ${e.option}` : placeOf(e).name)}</small></a></li>`).join('')}</ul>
        <p class="uf-none" hidden>No event matches your search.</p>
      </div>
    </div>`;
  bindPickFilter(evSheet.querySelector('.evsheet-card'), '.evsheet-grid li', Infinity);
  evSheetFrom = document.activeElement;
  evSheet.hidden = false;
  document.documentElement.classList.add('has-evsheet');
  evSheet.querySelector('.evsheet-x').focus();
}

// "Choose your event" (desktop rows, and the phone's sheet of cards): soonest first, a search
// box and a chip a month so the list stays short. Rows past the first few wait behind
// "Show more"; searching or picking a month shows every match.
const PICK_FIRST = 8;
const pickMonth = e => e.dateISO.slice(0, 7);
// Words a fan might type, in English or Indonesian, besides the names.
const PICK_KIND = { concert: 'concert konser', cinema: 'cinema film bioskop movie', football: 'football sepak bola', sport: 'sport olahraga', combat: 'fight ufc byon kickboxing kickstriking tinju tarung', theatre: 'theatre teater', festival: 'festival' };
const pickLine = e => [whenOf(e).date, placeOf(e).name, e.option].filter(Boolean).join(' · ');
const pickData = e => `data-q="${esc([e.title, e.subtitle, e.host, e.option, placeOf(e).name, typeOf(e) === 'cinema' ? '' : placeOf(e).city, PICK_KIND[typeOf(e)]].filter(Boolean).join(' ').toLowerCase())}" data-m="${pickMonth(e)}"`;
function monthChips(list) {
  const months = [...new Set(list.map(pickMonth))].sort();
  if (months.length < 2) return '';
  const count = k => list.filter(e => pickMonth(e) === k).length;
  return `<div class="type-chips uf-months" role="group" aria-label="Filter by month">
    <button type="button" class="type-chip" data-m="" aria-pressed="true">All <small>${list.length}</small></button>
    ${months.map(k => { const [yy, mm] = k.split('-').map(Number); return `<button type="button" class="type-chip" data-m="${k}" aria-pressed="false">${MON[mm - 1]} ${yy} <small>${count(k)}</small></button>`; }).join('')}</div>`;
}
function bindPickFilter(root, rows, first) {
  if (!root) return;
  const input = root.querySelector('input[type="search"]'), more = root.querySelector('.uf-more'), none = root.querySelector('.uf-none');
  let month = '', open = false;
  const paint = () => {
    const q = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hits = [...root.querySelectorAll(rows)].filter(li => {
      const on = (!month || li.dataset.m === month) && q.every(w => li.dataset.q.includes(w));
      li.hidden = !on; return on;
    });
    // The short list only while nothing narrows it.
    const cap = open || month || q.length ? Infinity : first;
    hits.forEach((li, i) => { if (i >= cap) li.hidden = true; });
    if (none) none.hidden = hits.length > 0;
    if (more) { more.hidden = hits.length <= cap; more.textContent = `Show ${hits.length - Math.min(cap, hits.length)} more`; }
  };
  input?.addEventListener('input', paint);
  root.querySelectorAll('.uf-months [data-m]').forEach(b => b.addEventListener('click', () => {
    month = b.dataset.m;
    root.querySelectorAll('.uf-months [data-m]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    paint();
  }));
  more?.addEventListener('click', () => { open = true; paint(); });
  paint();
}

// The two passes, as the form's summary row and the concert list name them.
const PLAN_TEXT = {
  seat: ['3D seat view', 'The view from your seat, the seat tour and your story video.'],
  plus: ['3D Pass Plus', 'Everything in the seat view, with seat compare, show mode, the setlist, eye height and directions.'],
};
// The pass chosen on the price list, in one row: its name, what it holds, the price, and Change.
function planRow(change) {
  if (buy.id) return buyPlans();
  const [name, what] = PLAN_TEXT[unlock.plan] || PLAN_TEXT.seat;
  return `<span class="uf-plan-t"><span class="uf-plan-name"><b>${name}</b><b class="uf-plan-fee">${wasFee(planOf(unlock.plan))}${formatFee(feeOf(unlock.plan, false))}</b></span><small>${what}</small></span>
    ${change ? `<a class="uf-plan-change" href="${change}">Change</a>` : ''}`;
}

// The price list's own page (#unlock, #unlock-<id>): the two passes, what each holds with a
// clip of every feature, and Choose. For a concert already chosen (its page's Unlock button),
// it is named on top and Choose goes straight to the seat form; otherwise to the concerts.
function paintPriceList(eventId) {
  const e = isConcert(eventId) ? eventMeta(eventId) : null, soon = !plusOnSale(), box = $('#pl-for');
  box.hidden = !e;
  box.innerHTML = e ? `${thumbImg(e)}<span class="uf-event-text"><small>Your pass for</small><b>${esc(e.title)}</b><small>${esc(whenOf(e).date)} · ${esc(placeOf(e).name)}</small></span><a class="link uf-change" href="#unlock">Change</a>` : '';
  $$('.plan-soon').forEach(el => { el.hidden = !soon; });
  // Plus lists what it adds for this event: a match's match mode, a concert's show mode.
  paintPlusList(e ? getEvent(e.id) : null);
  $$('[data-pl-go]').forEach(a => {
    const plan = a.dataset.plGo, off = plan === 'plus' && soon;
    if (off) a.removeAttribute('href');
    else a.href = e ? `#unlock-${e.id}--${plan}` : `#unlock-${plan}`;
    a.setAttribute('aria-disabled', String(off));
    a.querySelector('span').textContent = off ? 'Coming soon' : plan === 'plus' ? 'Choose 3D Pass Plus' : 'Choose 3D seat view';
  });
}

export function renderUnlock(eventId, { plan = '', upgrade = '', stage = '' } = {}) {
  const form = $('#unlock-form');
  if (!unlockBound) { unlockBound = true; bindUnlock(form); }
  // #upgrade-<pass id>: a paid seat pass on this device, of a concert still to come, goes Plus
  // for the difference, on its own seat. Any other pass (or none) opens the usual form.
  const up = upgrade ? passes.get(upgrade) : null;
  unlock.upgrade = up && up.status === 'confirmed' && planOf(up.plan) === 'seat' && upgradable(up.eventId)?.id === up.id && upcoming(eventMeta(up.eventId)) ? up : null;
  if (unlock.upgrade) { eventId = up.eventId; unlock.again = { ...up, email: up.email || form.email.value }; }
  if (plan || unlock.upgrade) unlock.plan = unlock.upgrade ? 'plus' : planOf(plan);
  // Back to the form from the checkout: the pass that order was for.
  else if (unlock.again?.plan) unlock.plan = planOf(unlock.again.plan);
  // Plus not on sale yet: its card says Coming soon, and the order is a seat pass.
  if (!plusOnSale()) unlock.plan = 'seat';
  for (const k of SEAT_FIELDS) form[k].disabled = false;
  $('#unlock-done')?.remove();
  $('#unlock-body').hidden = false;
  $('#unlock-error').hidden = true;
  $('#pay-test').hidden = !state.store.sandbox;
  closePay(form);
  // From the tab, the menu or Unlock 3D with no concert in hand: the events on sale first, as
  // cards; one tap opens the form for it (#unlock-<id>), poster and all.
  // A concert that has taken place sells no more passes: its link opens the list instead.
  if (isConcert(eventId) && !upcoming(eventMeta(eventId))) { eventId = ''; unlock.again = null; }
  // Three steps. The price list first (#unlock, or #unlock-<id> from a concert's page), where
  // the fan chooses the pass; then the concerts for it (#unlock-seat, #unlock-plus) when none
  // is chosen yet; then the seat form (#unlock-<id>--<plan>, #plus-<id>). Back from the
  // checkout or upgrading a pass, the form at once: the pass is known.
  const concert = isConcert(eventId);
  const step = unlock.again || unlock.upgrade || (concert && stage === 'form') ? 'form' : !concert && stage === 'list' ? 'list' : 'plans';
  // The heading's right column follows the step: the intro on the price list and the concerts,
  // the note that the 3D is an illustration on the seat form.
  $('#view-unlock').dataset.step = step;
  const body = $('#unlock-body');
  body.classList.toggle('is-plans', step === 'plans');
  body.classList.toggle('is-form', step === 'form');
  $('#uf-pick').hidden = step !== 'list';
  form.hidden = step !== 'form';
  if (step === 'plans') {
    $('#unlock-note').hidden = true;
    paintPriceList(eventId);
    return;
  }
  if (step === 'list') {
    $('#unlock-note').hidden = true;
    // Wider screens: the events as rows, one tap opens the form for it. Phones ("My seat 3D",
    // the middle tab) get a page of their own that is not a second Events list: what the seat
    // view is, the three steps, one field to choose the concert, and the fan's own seat views.
    // Concerts, matches and fight nights, soonest first: the seat view is sold for each of
    // them. Films are left out.
    const list = onSale().filter(e => typeOf(e) !== 'cinema');
    // Shows still to come first, then the ones that have taken place.
    const who = accountOn() ? me() : null;
    const mine = (accountOn() && !who ? [] : passes.all()).filter(p => p.status === 'confirmed' && isConcert(p.eventId) && (!who || isMine(who, p)))
      .sort((a, b) => !upcoming(eventMeta(a.eventId)) - !upcoming(eventMeta(b.eventId)));
    $('#uf-pick').innerHTML = `
      <div class="uf-desk"><div class="uf-head"><h2>Choose your event</h2><small>Then your seat, then pay</small></div>
      <div class="uf-tools">
        <label class="search uf-find">${icon('i-search')}<input type="search" placeholder="Search an event or venue" aria-label="Search an event"></label>
        ${monthChips(list)}
      </div>
      <div class="uf-plan-sum">${planRow('#unlock')}</div>
      <ul class="uf-pick-list">${list.map(e => `<li ${pickData(e)}><a class="uf-pick-row" href="#unlock-${esc(e.id)}--${unlock.plan}">
        ${posterImg(e)}<span class="uf-event-text"><b>${esc(e.title)}</b><small>${esc(pickLine(e))}</small></span>${icon('i-arrow')}</a></li>`).join('')}</ul>
      <p class="uf-none" hidden>No event matches your search.</p>
      <button type="button" class="btn btn-line uf-more" hidden></button></div>
      <div class="s3d-m">
        <figure class="s3d-hero"><img src="assets/tour/seat-640.webp" srcset="assets/tour/seat-640.webp 640w, assets/tour/seat.webp 1200w" sizes="92vw" alt="The stage seen from a seat in 3D" decoding="async">
          <figcaption><span class="s3d-chip">${icon('i-seat')}Seat view in 3D</span><b>See the stage from any seat, before you buy or before the night.</b><small>${unlock.plan === 'plus' ? `3D Pass Plus · ${formatFee(PLUS_FEE)} · one seat, one event, and the show around it` : `3D seat view · ${formatFee()} · one seat, one event`} · <a class="u" href="#unlock">Change</a></small></figcaption></figure>
        <ol class="s3d-steps" aria-label="Three steps">
          <li class="is-done"><i>1</i><span>Pass</span></li><li class="is-on"><i>2</i><span>Event</span></li><li><i>3</i><span>Seat &amp; pay</span></li>
        </ol>
        <button type="button" class="uf-field s3d-select" id="s3d-ev" aria-haspopup="dialog"><small>Which event?</small><b>Choose your event</b>${icon('i-down')}</button>
        <p class="s3d-note">${icon('i-seat')}<span>Next you pick the seat: the one on your ticket, or one you are thinking of buying. Category, section, row and seat, then pay.</span></p>
        ${mine.length ? `<div class="s3d-mine"><div class="uf-head"><h2>Your seat views</h2><small>Paid and open</small></div>
          <ul>${mine.map(p => { const e = eventMeta(p.eventId), st = seatIn(p.eventId, p.seat); return `<li><a href="#tour-${esc(p.id)}">${icon('i-seat')}<span><b>${esc(e.title)}</b><small>${upcoming(e) ? '' : 'Event ended · '}${p.ticket ? esc(p.ticket) : st ? esc(spotStats(st).map(([k, v]) => `${k} ${v}`).join(' · ')) : esc(whenOf(e).date)}</small></span>${icon('i-arrow')}</a></li>`; }).join('')}</ul></div>` : ''}
        <p class="s3d-foot">Just looking? Every event in ${icon('i-search')}<a class="u" href="#concerts">Events</a> lets you look round its venue from above, free. The 3D view does not include an event ticket: tickets are sold by the seller on each event page.</p>
      </div>`;
    $('#s3d-ev').addEventListener('click', () => openEvSheet(list));
    bindPickFilter($('#uf-pick .uf-desk'), '.uf-pick-list li', PICK_FIRST);
    return;
  }
  const all = onSale();
  if (isConcert(eventId) && !all.some(e => e.id === eventId)) all.unshift(eventMeta(eventId));
  const pick = isConcert(eventId) ? eventId : (all.some(e => e.id === form.eventId.value) ? form.eventId.value : all[0]?.id);
  form.eventId.innerHTML = all.map(e => `<option value="${e.id}">${esc(e.title)} · ${esc(whenOf(e).date)}</option>`).join('');
  form.eventId.value = pick;
  unlock.fixed = isConcert(eventId);
  paintEvent(form);
  fillCats(form);
  const again = unlock.again?.eventId === pick ? unlock.again : null;
  unlock.again = null;
  if (again) prefill(form, again);
  if (!unlock.who && (form.name.value || form.email.value)) unlock.typing = true;
  const note = $('#unlock-note');
  if (justBought.id && justBought.id === pick) {
    const e = eventMeta(pick);
    note.innerHTML = `${icon('i-out')}<span>${esc(sellerOf(e))} is open in a new tab for your ticket. When you know your seat, fill it in here to see the view from it.</span>`;
    note.hidden = false;
    justBought.id = '';
  } else note.hidden = true;
  paintWho(form);
  paintPlan(form);
  ready(form);
  // Another way to pay for the same order: straight back to the ways, the details kept.
  if (again?.ways) {
    form.consent.checked = true;
    const data = checkForm(form);
    if (data) { unlock.data = data; showWays(form); }
  }
}

// A seat as a pass names it: as the fan typed it from their ticket, or else the model's seat.
const seatText = s => (s.standing ? `${s.secName}, standing` : `${s.secName} · Row ${s.rowName || s.row} · Seat ${s.num}`);
const passSeatText = (p, s) => p?.ticket || (s ? seatText(s) : '');
const SEAT_FIELDS = ['cat', 'sec', 'door', 'row', 'num'];
const seatIn = (eventId, seatId) => { const venue = getEvent(eventId), i = venue?.seatById.get(seatId); return i === undefined ? null : venue.seats[i]; };

// The pass: the seat view or Plus, with the price on Continue. Upgrading, the plan is Plus,
// the seat is the pass's own and cannot change, and the price is the difference.
function paintPlan(form) {
  const up = unlock.upgrade;
  // Chosen on the price list: shown here in one row, and Change goes back to it for this concert.
  $('#uf-plans').hidden = !!up;
  $('#uf-plans').innerHTML = up ? '' : planRow(`#unlock-${esc(form.eventId.value)}`);
  $$('.plan-soon').forEach(el => { el.hidden = plusOnSale(); });
  $$('[data-plan-fee="plus"]').forEach(el => { el.textContent = formatFee(PLUS_FEE); });
  const box = $('#uf-upgrade'), s = up ? seatIn(up.eventId, up.seat) : null;
  box.hidden = !up;
  box.innerHTML = up ? `${icon('i-eye')}<span><b>Upgrading to 3D Pass Plus</b><small>${s ? `Your seat stays: ${esc(passSeatText(up, s))}. ` : ''}Seat compare, ${plusList(getEvent(up.eventId))} open, and you pay only the difference: ${formatFee(UPGRADE_FEE)}.</small></span>` : '';
  if (up) {
    for (const k of SEAT_FIELDS) form[k].disabled = true;
    const change = $('#uf-event-change');
    if (change) change.hidden = true;
  }
  // The button only says what comes next: the price sits beside each pass above it and in the
  // order beside the ways to pay.
  const start = $('#pay-start');
  start.dataset.label ||= start.innerHTML;
  const free = !!buy.id && freeOn();
  start.innerHTML = free ? `Open free ${icon('i-arrow')}` : start.dataset.label;
  // Free access is already signed in on My 3D passes: no second sign-in or email here.
  form.classList.toggle('is-free', free);
  buy.modal?.classList.toggle('is-free', free);
  if (free) {
    const mail = state.store.teamKey.email || '';
    form.email.value = mail;
    if (line(form.name.value).length < 2) form.name.value = mail.split('@')[0].slice(0, 80) || 'Atvents fan';
  }
}

// The concert. Chosen on the page before (#unlock-<id>), it is shown with its poster, date
// and venue, and Change opens the list; from the menu's Unlock 3D, it is picked from the list.
function paintEvent(form) {
  const e = unlock.fixed ? eventMeta(form.eventId.value) : null, box = $('#uf-event');
  $('#ev-field').hidden = !!e;
  box.hidden = !e;
  box.innerHTML = e ? `${thumbImg(e)}<span class="uf-event-text"><b>${esc(e.title)}</b><small>${esc(whenOf(e).date)} · ${esc(placeOf(e).name)}</small></span>
    ${form.eventId.options.length > 1 ? '<button class="link uf-change" type="button" id="uf-event-change">Change</button>' : ''}` : '';
}

// Where the pass goes: the buttons for Google and Microsoft (each only with its client id
// from /api/config), or the two fields typed. Signed in, the fields are filled and hidden
// behind who it is, with a way to change it.
function paintWho(form) {
  const clients = state.store.sso || {}, any = Object.keys(clients).length > 0, who = unlock.who;
  $$('#uf-sso [data-sso]').forEach(b => { b.hidden = !clients[b.dataset.sso]; });
  $('#uf-sso').hidden = !any || !!who;
  $('#uf-or').hidden = !any || !!who || unlock.typing;
  $('#uf-details').hidden = !!who || (any && !unlock.typing);
  const box = $('#uf-who'), p = who && PROVIDERS[who.provider];
  box.hidden = !who;
  box.innerHTML = who ? `<span class="uf-av" aria-hidden="true">${esc((who.name || who.email).trim().charAt(0).toUpperCase())}</span>
    <span class="uf-who-text"><b>${esc(who.name)}</b><small>${esc(who.email)}</small><span class="uf-ok"><svg><use href="#i-${who.provider}"/></svg>Verified by ${esc(p.name)}</span></span>
    <button class="link uf-change" type="button" id="uf-change">Change</button>` : '';
}

// The "Show my name on my seat" row (js/seatnameform.js): the first word of Full name, live,
// with the avatar and the category chosen. Not for an upgrade: the seat pass keeps its own.
function paintName(form) {
  const e = eventMeta(form.eventId.value), opt = form.cat.value ? form.cat.selectedOptions[0] : null;
  paintSeatName(form, { event: e?.title || '', cat: opt ? opt.textContent : '', hidden: !!unlock.upgrade });
}

// What is still to fill in, in the form's order. A row or seat counts once its section is
// chosen (they are greyed out before), and the name and email as one when they sit behind
// the sign-in buttons.
function missing(form) {
  const left = [];
  if (!form.cat.value) left.push('cat');
  else if (!standingCat(form)) {
    if (!line(form.sec.value)) left.push('sec');
    if (!line(form.row.value)) left.push('row');
  }
  const name = line(form.name.value).length >= 2, mail = isEmail(cleanEmail(form.email.value));
  if (!$('#uf-details').hidden) {
    if (!name) left.push('name');
    if (!mail) left.push('email');
  } else if (!unlock.who && (!name || !mail)) left.push('who');
  if (!form.consent.checked) left.push('consent');
  return left;
}

const MISSING = {
  cat: ['the category', 'Choose the category on your ticket.'],
  sec: ['the section', 'Type the section (or zone) on your ticket.'],
  row: ['the row', 'Type the row on your ticket.'],
  num: ['the seat', 'Type the seat number on your ticket.'],
  name: ['your name', 'Please enter your name.'],
  email: ['your email', 'Please enter a valid email. Your pass and receipt go there.'],
  who: ['your email', 'Continue with Google or Microsoft, or type your name and email, so your pass has somewhere to go.'],
  consent: ['the terms', 'Please accept the terms and the privacy policy.'],
};
// The box a missing field is marked on.
const boxOf = (form, k) => (k === 'who' ? $('#uf-sso') : k === 'consent' ? form.consent.closest('.check') : form[k].closest('.uf-field'));

// Continue greys out until nothing is missing; a field marked as missing loses the mark
// once it is filled, and the "still to fill in" line goes once nothing is.
function ready(form) {
  paintName(form);
  const left = missing(form);
  $('#pay-start').setAttribute('aria-disabled', left.length ? 'true' : 'false');
  for (const k of Object.keys(MISSING)) {
    if (!left.includes(k)) boxOf(form, k)?.classList.remove('is-missing');
  }
  if (!left.length) $('#unlock-error').hidden = true;
  return left;
}

// A category's seats in the model: whether it is a standing area, and where the typed ticket
// sits (fillSecs, chosenSeat).
const seatsIn = (venue, cat) => venue.seats.filter(s => s.cat === cat);

// The Plus card's features for the event chosen: a concert's show mode and setlist, a
// match's match mode (no light sticks, no setlist), a film's neither (plusfeatures.js).
function paintPlusList(venue) {
  const kind = plusKind(venue), card = $('#price-list .pl-card.is-plus');
  if (!card) return;
  // data-line, not data-was: promo.js writes the struck-out price into every [data-was].
  const show = card.querySelector('li[data-peek="show"], li[data-line="show"]'), set = card.querySelector('li[data-peek="setlist"], li[data-line="setlist"]');
  if (show) {
    show.dataset.line = 'show';
    show.hidden = kind === 'cinema';
    // The clip is a concert's: a match shows none.
    if (kind === 'concert') show.dataset.peek = 'show'; else delete show.dataset.peek;
    show.querySelector('.pl-watch').hidden = kind !== 'concert';
    show.querySelector('b').textContent = kind === 'sport' ? 'Match mode' : 'Show mode';
    show.querySelector('small').textContent = kind === 'sport' ? 'The crowd on its feet or cheering, the athletes in play or holding still' : 'Lights down, lightsticks on the beat, the artist walking the stage';
  }
  // The lead under the price: the show round a concert, the match round a match.
  const lead = card.querySelector('.pl-lead')?.firstChild;
  if (lead?.nodeType === 3) lead.textContent = kind === 'concert' ? 'The view from your seat, and the show around it. Have a seat pass? Upgrade for '
    : kind === 'sport' ? 'The view from your seat, and the match around it. Have a seat pass? Upgrade for '
      : 'The view from your seat, from your own eye height, and the way in. Have a seat pass? Upgrade for ';
  if (set) { set.dataset.line = 'setlist'; set.hidden = kind !== 'concert'; if (set.hidden) delete set.dataset.peek; else set.dataset.peek = 'setlist'; }
  const n = [...card.querySelectorAll('.pl-gets li')].filter(li => !li.hidden).length, more = card.querySelector('.pl-more span');
  if (more && !card.classList.contains('is-open')) more.textContent = `See what you get · ${n} features`;
}

function fillCats(form) {
  const venue = getEvent(form.eventId.value), prev = form.cat.value;
  paintPlusList(venue);
  form.cat.innerHTML = `<option value="">Choose</option>${venue.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}`;
  if (venue.catById[prev]) form.cat.value = prev;
  fillSecs(form);
}

// The seat as printed on the ticket, typed: no list to choose from, because a venue plan in the
// model is close, not exact, and a ticket's section or row may not be in it (js/ticket.js).
// The venue says what its tickets call a section and whether they print a door (layout
// `ticket`, as at GBK for BTS: zone, door, row, seat). A standing area needs none of it: the
// tour stands the fan in the middle of the category.
function fillSecs(form) {
  const venue = getEvent(form.eventId.value), cat = form.cat.value, spec = venue.ticket || {};
  const list = cat ? seatsIn(venue, cat) : [];
  const standing = list.length > 0 && list.every(s => s.standing);
  $('#sec-label').textContent = spec.sec || 'Section';
  form.sec.placeholder = spec.secHint || 'As on your ticket';
  form.row.placeholder = spec.rowHint || 'e.g. 12';
  form.num.placeholder = spec.numHint || 'e.g. 8';
  $('#seat-how').textContent = spec.how || 'Type them exactly as printed on your ticket.';
  for (const k of ['sec', 'door', 'row', 'num']) form[k].disabled = !cat;
  $('#sec-field').hidden = standing;
  $('#door-field').hidden = standing || !spec.door;
  $('#row-field').hidden = standing;
  $('#num-field').hidden = standing;
  $('#seat-how').hidden = standing;
  // The seat number is optional: some promoters print only the category and the row.
  form.sec.required = !standing;
  form.row.required = !standing;
  form.num.required = false;
  seatNote(form);
}

// The line under the seat fields: a standing area, or a row with no seat number.
function seatNote(form) {
  const list = form.cat.value ? seatsIn(getEvent(form.eventId.value), form.cat.value) : [];
  const standing = list.length > 0 && list.every(s => s.standing);
  const text = standing ? 'A standing area: no section, row or seat number. Your tour stands you in the middle of it.'
    : line(form.row.value) && !line(form.num.value) ? 'No seat number on your ticket? Leave it empty: your tour sits you in the middle of the row.' : '';
  $('#seat-note').textContent = text;
  $('#seat-note').hidden = !text;
}

// What the fan typed, cleaned (js/ticket.js), and how the pass names it.
const typedTicket = form => cleanTicket({ sec: form.sec.value, door: form.door.value, row: form.row.value, num: form.num.value });
const standingCat = form => { const list = seatsIn(getEvent(form.eventId.value), form.cat.value); return list.length > 0 && list.every(s => s.standing); };
function ticketText(form) {
  const venue = getEvent(form.eventId.value), t = typedTicket(form);
  if (!t || standingCat(form)) return '';
  return ticketLabel(t, { words: venue.ticket?.words });
}

// The form filled in again from an order on this device: "Start again", "Change details".
function prefill(form, p) {
  const s = seatIn(p.eventId, p.seat);
  if (s) {
    form.cat.value = s.cat;
    fillSecs(form);
    // A pass from before tickets were typed names the model's seat.
    const t = p.ticket ? parseLabel(p.ticket) : { sec: s.secName.replace(/^Section\s+/, ''), row: s.rowName || s.row, num: s.num };
    if (t && !s.standing) for (const k of ['sec', 'door', 'row', 'num']) form[k].value = t[k] || '';
    seatNote(form);
  }
  if (p.name) form.name.value = p.name;
  if (p.email) form.email.value = p.email;
}

// The model seat the 3D sits the fan in: the one nearest what they typed, in their category
// (js/ticket.js); the middle of a standing area.
function chosenSeat(form) {
  const venue = getEvent(form.eventId.value);
  return matchSeat(venue, form.cat.value, typedTicket(form))?.id || '';
}

// The payment, in two steps like a ticket shop's checkout: the form, then the ways to pay
// (js/paymethods.js), each with its logo. With live payments (PayStore) the way the fan picks
// makes the order, the pass waits on this device, and the checkout opens at #paid-<id> with
// what to pay with. In the preview, a stand-in sheet that charges nothing marks it paid.
function checkForm(form) {
  const err = $('#unlock-error');
  const say = (msg, field) => { err.textContent = msg; err.hidden = false; if (field && form[field]) form[field].focus(); return null; };
  // Everything still missing is marked at once, and named.
  const left = ready(form);
  if (left.length) {
    left.forEach(k => boxOf(form, k)?.classList.add('is-missing'));
    const names = left.map(k => MISSING[k][0]);
    const msg = left.length === 1 ? MISSING[left[0]][1] : `Still to fill in: ${names.slice(0, -1).join(', ')} and ${names.at(-1)}.`;
    return say(msg, left[0] === 'who' ? null : left[0]);
  }
  const seat = chosenSeat(form);
  const { claim: data, field, error } = checkClaim({
    eventId: form.eventId.value, cat: form.cat.value, seat, name: form.name.value, email: form.email.value, consent: form.consent.checked, requirePayment: false,
  });
  if (error) return say(error, field);
  err.hidden = true;
  const up = unlock.upgrade;
  // The seat as typed from the ticket: the pass, the tour and the email name it so. An upgrade
  // keeps the seat pass's own.
  const ticket = up ? up.ticket || '' : ticketText(form);
  // The Instagram (optional) goes on the seat once the pass is paid (fans.js loadMates).
  if (!up) holdIg(form.eventId.value, igChoice(form));
  return { ...data, ...(ticket ? { ticket } : {}), plan: up ? 'plus' : unlock.plan, ...(up ? { upgrade: up.id, upgradeToken: up.token || '' } : { seatName: seatNameChoice() }) };
}

function startPayment(form) {
  const data = checkForm(form);
  if (!data) return;
  unlock.data = data;
  showWays(form);
}

// A phone or tablet, where GoPay and ShopeePay open their app instead of showing a code to
// scan. iPads say they are Macs, but have a touch screen.
const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// A way to pay's logos, as the merchants draw them, on a white plate. Each logo has its own
// height (.lg-<logo> in css/styles.css), so a wide one and a square one look the same size.
// Always next to the way's name, so the pictures need no text of their own.
const logo = l => `<img class="lg-${l}" src="assets/pay/${l}.webp" alt="" decoding="async">`;
const logos = way => `<span class="pm-logo${way.logos.length > 1 ? ' is-many' : ''}">${way.logos.map(logo).join('')}</span>`;
// The ways switched on (PayStore has the list from /api/config; the preview shows them all),
// without ShopeePay away from a phone: it only pays in its app.
const waysOn = () => PAY_METHODS.filter(m => (!state.store.methods || state.store.methods.includes(m.id)) && (!m.phone || isPhone()));

// The checkout's steps. Before an order is open, the first two lead back to the form.
function stepper(back) {
  const done = label => `<li class="is-done">${back ? `<button class="link" type="button" data-back>${icon('i-check')}${label}</button>` : `<span>${icon('i-check')}${label}</span>`}</li>`;
  return `<ol class="co-stepper" aria-label="Checkout">${done('Seat')}${done('Your details')}<li class="is-on" aria-current="step"><i>3</i><span>Payment</span></li></ol>`;
}

// The order beside the checkout (under it on a phone): the concert and the seat, who the
// pass is for, the total and the way to pay. On the first screen it holds the one Pay
// button, which a phone pins to the bottom of the screen.
function orderCard(p, way, { go = false } = {}) {
  const e = eventMeta(p.eventId), s = seatIn(p.eventId, p.seat), fee = formatFee(orderFee(p)), normal = promoOf(p);
  const to = p.email ? (state.store.mail ? `Your pass goes to <b>${esc(p.email)}</b>` : `${esc(p.name || '')} · ${esc(p.email)}`) : '';
  return `<aside class="co-sum${go ? ' is-go' : ''}" aria-label="Your order">
      <div class="co-sum-ev">${thumbImg(e)}<span><b>${esc(e?.title || '3D seat view')}</b>${e ? `<small>${esc(whenOf(e).date)} · ${esc(placeOf(e).name)}</small>` : ''}${s ? `<small>${esc(passSeatText(p, s))}</small>` : ''}</span></div>
      ${to ? `<p class="co-sum-to">${icon('i-mail')}<span>${to}</span></p>` : ''}
      <dl class="co-sum-lines">
        <div><dt>${esc(orderName(p))} × 1</dt><dd>${normal ? formatFee(normal) : fee}</dd></div>
        ${normal ? `<div class="co-promo"><dt data-id="Promo Desember">December promo</dt><dd>−${formatFee(normal - orderFee(p))}</dd></div>` : ''}
        <div><dt>Service fee</dt><dd>Free</dd></div>
        <div class="co-total"><dt>Total</dt><dd>${fee}</dd></div>
      </dl>
      <div class="co-sum-way" id="co-sum-way">${wayLine(way)}</div>
      ${normal ? promoNote(p) : ''}
      ${go ? `<p class="co-error" id="pm-error" role="alert" hidden></p>
      <div class="co-go-row"><span class="co-go-total"><small>Total</small><b>${fee}</b></span>${goButton(way, p)}</div>
      ${payNotes('co-sum-notes')}` : ''}
    </aside>`;
}
// Under the order: before it is made, how many promo slots are claimed and that one is held when
// Pay is pressed; once made, that the promo price is this order's while it is paid in time.
const promoNote = p => (Number.isInteger(p?.amount)
  ? `<p class="co-promo-note">${icon('i-lock')}<span data-id="Harga promo sudah terkunci untuk pesanan ini. Selesaikan pembayaran sebelum waktunya habis.">The promo price is held for this order. Pay before the time runs out to keep it.</span></p>`
  : `<p class="co-promo-note" data-promo-low>${icon('i-clock')}<span><b class="mono" data-promo-taken>${taken().toLocaleString('id-ID')}</b> <span data-id="dari">of</span> <span data-promo-quota>${Number(promo.quota).toLocaleString('id-ID')}</span> <span data-id="kuota promo sudah diambil. Harga terkunci saat kamu menekan Bayar.">promo slots claimed. Your price is held the moment you press Pay.</span></span></p>`);
const wayLine = way => (way ? `${logos(way)}<span>Paying with <b>${esc(wayName(way))}</b></span>` : '<span class="co-sum-none">Choose a way to pay</span>');
// "Pay Rp25.000" beside the total on a laptop, "Pay with BCA" on a phone's bar.
const goButton = (way, p = unlock.data) => `<button class="btn btn-coral btn-block co-go" type="button" id="pay-go" aria-disabled="${way ? 'false' : 'true'}"><span class="co-go-wide">Pay ${formatFee(orderFee(p))}</span><span class="co-go-narrow">${way ? esc(way.id === 'card' ? 'Pay by card' : `Pay with ${way.name}`) : 'Pay'}</span>${icon('i-arrow')}</button>`;
const payNotes = cls => `<div class="${cls}">${state.store.sandbox ? '<p class="fine pay-test">Test mode: this payment goes to the Midtrans Sandbox, and nothing is charged.</p>' : ''}<p class="fine co-safe">${icon('i-lock')}<span>Payments run through Midtrans. Card numbers go into Midtrans’ own form and never reach us.</span></p></div>`;
// On a phone, the order in one line above the ways to pay.
function miniOrder(p) {
  const e = eventMeta(p.eventId), s = seatIn(p.eventId, p.seat);
  return `<div class="co-mini">${thumbImg(e)}<span><b>${esc(e?.title || '3D seat view')}</b>${s ? `<small>${esc(passSeatText(p, s))}</small>` : ''}</span><b class="co-mini-fee">${promoOf(p) ? `<s class="fee-was">${formatFee(promoOf(p))}</s>` : ''}${formatFee(orderFee(p))}</b></div>`;
}

function openSheet(form) {
  form.hidden = true;
  $('#pay-sheet').hidden = false;
  $('#unlock-body').classList.add('is-paying');
}

// Step three: how to pay, like a ticket shop's checkout. The ways come in groups that fold,
// one radio each; the one chosen goes beside the total, and the Pay button makes the order.
function showWays(form) {
  const data = unlock.data, sheet = $('#pay-sheet'), ways = waysOn();
  stopCheckout();
  if (!ways.some(m => m.id === unlock.method)) unlock.method = '';
  // Bought from the 3D: QRIS, the way most fans pay, is chosen already.
  if (buy.id && !unlock.method && ways.some(m => m.id === 'qris')) unlock.method = 'qris';
  openSheet(form);
  sheet.innerHTML = `${stepper(true)}
    <div class="co-top">
      ${miniOrder(data)}
      <h2 class="pay-state">Choose how to pay</h2>
    </div>
    <div class="co-cols">
      <div class="co-main">
        ${teamBlock()}
        <div class="pm-groups">${PAY_GROUPS.map(g => wayGroup(g, ways.filter(m => m.group === g.id))).join('')}</div>
        ${payNotes('co-main-notes')}
      </div>
      ${orderCard(data, payMethod(unlock.method), { go: true })}
    </div>`;
  // After the router's own scroll to the top of the page; in the popup, its top.
  requestAnimationFrame(() => { if (buy.id && !buy.modal?.hidden) buy.modal.querySelector('.buy-card').scrollTop = 0; else sheet.scrollIntoView({ block: 'start' }); });
}

// Free access (FREE_EMAILS): signed in on My 3D passes with an email on the list.
const freeOn = () => !!state.store?.teamKey?.free;
// A member of the team (js/team.js), signed in on #admin: the pass opens without paying.
const teamBlock = () => {
  const t = state.store.teamKey;
  if (!t) return accountOn() ? `<p class="co-free-hint">Got free access? <a class="u" href="#passes">Sign in on My 3D passes</a> with that email, then come back here to open it free.</p>` : '';
  return t ? `<div class="co-team"><p><b>${t.free ? 'Free access' : 'Akses tim'}</b> · ${esc(t.email)}<small>${t.free ? 'This pass opens free, with no payment.' : 'Pass ini terbuka tanpa bayar dan tanpa Midtrans.'}</small></p>
    <button class="btn btn-coral" type="button" id="pay-team">${t.free ? 'Open free' : 'Buka gratis (tim)'} ${icon('i-arrow')}</button><p class="co-error" id="team-pay-error" role="alert" hidden></p></div>` : '';
};
async function teamOpen(form, btn) {
  const data = unlock.data, err = $('#team-pay-error');
  if (!data) return closePay(form);
  btn.disabled = true;
  err.hidden = true;
  try {
    const p = await state.store.teamPass({ eventId: data.eventId, cat: data.cat, seat: data.seat, ticket: data.ticket || '', name: data.name, ...(data.seatName ? { seatName: data.seatName } : {}) });
    const held = holdPass(p);
    // In the popup over the 3D: straight into the seat, nothing in between.
    if (buy.id && held.eventId === buy.id) buyDone(held);
    else toPaid(p.id);
  } catch (e) {
    const free = !!state.store.teamKey?.free;
    // A team key the Worker no longer takes (signed before the payment key changed, or an
    // address taken off the list): forgotten here too, and the way to a fresh one.
    if (e.status === 401 && !free) {
      forgetTeam();
      err.innerHTML = 'Sesi tim habis. <a class="u" href="#admin">Masuk lagi dengan Google di halaman Admin</a>, lalu buka lagi event ini.';
    } else err.textContent = e.status === 401 ? 'Your free access has run out. Sign in again on My 3D passes.' : e.message || 'Tidak bisa membuka pass. Coba lagi.';
    err.hidden = false;
    btn.disabled = false;
  }
}

// A group of ways: open for the wallets and the banks, and for a way already chosen. Folded,
// it names its ways and shows their logos.
const OPEN_GROUPS = new Set(['wallet', 'va']);
const GROUP_ICON = { wallet: 'i-wallet', va: 'i-bank', card: 'i-card', store: 'i-store' };
function wayGroup(g, list) {
  if (!list.length) return '';
  const open = OPEN_GROUPS.has(g.id) || list.some(m => m.id === unlock.method);
  return `<details class="pm-group"${open ? ' open' : ''}>
      <summary>${icon(GROUP_ICON[g.id])}<span class="pm-gt"><b>${esc(g.name)}</b><small>${esc(list.map(m => m.name).join(', '))}</small></span><span class="pm-mini">${list.flatMap(m => m.logos).slice(0, 4).map(logo).join('')}</span>${icon('i-down')}</summary>
      <div class="pm-list">${list.map(wayRow).join('')}</div>
    </details>`;
}
const wayRow = m => `<label class="pm${m.id === unlock.method ? ' is-on' : ''}" data-method="${m.id}">
        <input type="radio" name="pm" value="${m.id}"${m.id === unlock.method ? ' checked' : ''}>
        ${logos(m)}
        <span class="pm-text"><b>${esc(wayName(m))}</b>${m.note ? `<small>${esc(m.note)}</small>` : ''}</span>
      </label>`;

// A way chosen: it goes beside the total and onto the Pay button.
function pickWay(method) {
  const way = waysOn().find(m => m.id === method);
  if (!way) return;
  unlock.method = way.id;
  $$('#pay-sheet .pm').forEach(r => r.classList.toggle('is-on', r.dataset.method === way.id));
  $('#co-sum-way').innerHTML = wayLine(way);
  $('#pay-go').outerHTML = goButton(way);
  $('#pm-error').hidden = true;
}

function goPay(form, btn) {
  if (!unlock.method) {
    const err = $('#pm-error');
    err.textContent = 'Choose how you want to pay first.';
    err.hidden = false;
    $('#pay-sheet .pm-groups').scrollIntoView({ block: 'start', behavior: 'smooth' });
    return;
  }
  chooseWay(form, unlock.method, btn);
}

async function chooseWay(form, method, btn) {
  const data = unlock.data;
  if (!data) return closePay(form);
  const all = $$('#pay-sheet input[name=pm], #pay-go'), err = $('#pm-error');
  all.forEach(b => { b.disabled = true; });
  btn.classList.add('is-busy');
  err.hidden = true;
  let leaving = false;   // the buttons stay off while the next screen loads
  try {
    const p = await state.store.pay({ eventId: data.eventId, cat: data.cat, seat: data.seat, ticket: data.ticket || '', name: data.name, email: data.email, consent: true, method, plan: data.plan, expect: orderFee(data), ...(data.seatName ? { seatName: data.seatName } : {}), ...(data.upgrade ? { upgrade: data.upgrade, upgradeToken: data.upgradeToken } : {}) });
    // A promo slot may now be held for this order: the slots claimed go up for everyone.
    promoChanged();
    if (state.store.live) {
      const held = holdPass(p);
      leaving = true;
      // A card without the client key: Midtrans' own card page, then back.
      if (held.method === 'card' && !state.store.clientKey && held.url) location.assign(held.url);
      else toPaid(p.id);   // the checkout (renderPaid)
      return;
    }
    unlock.payment = p;
    if (p.url) { leaving = true; location.href = p.url; return; }
    previewSheet(p, data, payMethod(method));
  } catch (e) {
    // The last promo slot went while the fan was choosing: the order shows the price now, and
    // Pay goes ahead at it. Nothing was charged.
    if (e.field === 'promo') {
      takePromo({ active: false, left: 0 });
      showWays(form);
      const box = $('#pm-error');
      box.textContent = e.message;
      box.hidden = false;
      return;
    }
    if (e.field && e.field !== 'method' && form[e.field]) {
      closePay(form);
      $('#unlock-error').textContent = e.message;
      $('#unlock-error').hidden = false;
      form[e.field].focus();
      return;
    }
    err.textContent = e.status === 429 ? 'Too many tries. Please wait a minute.' : e.message || 'The payment could not start. Please try again.';
    err.hidden = false;
  } finally {
    if (!leaving) { all.forEach(b => { b.disabled = false; }); btn.classList.remove('is-busy'); }
  }
}

// The preview's stand-in for the live checkout: nothing is charged.
const WHAT = { va: 'the virtual account number to transfer to', bill: 'the bill key to pay', qr: 'the QR code to scan', app: 'the button that opens the app', store: 'the code to show at the cashier', card: 'Midtrans’ card form' };
function previewSheet(p, data, way) {
  $('#pay-sheet').innerHTML = frame(`
      <p class="eyebrow">${icon('i-card')}Payment</p>
      <h2 class="pay-state">Pay ${formatFee(p.amount)}${way ? ` with ${esc(wayName(way))}` : ''}</h2>`, `
      <p class="fine">Preview mode: no payment provider is connected yet, so nothing is charged. On the live site, ${way ? `${esc(wayName(way))} shows ${WHAT[way.kind]}` : 'the way you chose opens'} right on this page, and your pass opens by itself once it is paid.</p>
      <div class="row-btns"><button class="btn btn-coral" type="button" id="pay-demo">Pay ${formatFee(p.amount)} (preview) ${icon('i-arrow')}</button><button class="btn btn-line co-alt" type="button" id="pay-ways">Choose another way</button></div>`, data, way, true);
}

// A checkout screen: the steps, the title, then what to do on the left and the order on the
// right. The title spans both columns, so the order's card starts level with the first card
// on the left.
const frame = (top, main, p, way, back = false) => `${stepper(back)}
    <div class="co-top">${top}</div>
    <div class="co-cols">
      <div class="co-main">${main}</div>
      ${orderCard(p, way)}
    </div>`;

// ---------------------------------------------------------------- the checkout (#paid-<id>)

// One order on screen at a time, like a ticket shop's checkout: what to pay with (the
// account number, the QR code, the store code, or Midtrans' card form), a clock for the
// hour the order stays open, and the pass opening the moment Midtrans says it is paid. The
// page asks the Worker how the payment is going: every 10 s, every 5 s for a QR code or an
// app, every 3 s right after the card form says it went through, and at once when the fan
// comes back to the tab (from a banking or e-wallet app). Back from Midtrans' card page or
// from GoPay, the same screen.
const co = { run: 0, poll: 0, tick: 0, every: 10000, wake: null };
const LATE = 15 * 6e4;    // after the order closes, how long the page still asks
const expiryOf = p => (Date.parse(p.expiresAt) || Date.parse(p.createdAt) + PAY_MINUTES * 6e4 || 0);
const clockText = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function stopCheckout() {
  co.run++;
  clearTimeout(co.poll);
  clearInterval(co.tick);
  co.wake = null;
  hideSnap();
}

document.addEventListener('visibilitychange', () => { if (!document.hidden) co.wake?.(); });

export function renderPaid(id) {
  const first = passes.get(id);
  renderUnlock(first?.eventId);   // the form behind the checkout, and no older checkout
  const run = co.run, here = location.hash;
  const form = $('#unlock-form'), sheet = $('#pay-sheet');
  openSheet(form);
  if (!first) { sheet.innerHTML = paidSheet(null, id); return; }
  // What to pay with is checked again as it comes back from the device, like the Worker
  // checked Midtrans' answer: only digits, Midtrans' QR codes and the wallets' own links.
  const until = expiryOf(first), way = payMethod(first.method), pay = way ? payDetails(way.id, first.pay) : null;
  const alive = () => co.run === run && location.hash === here;
  let inForm = false;

  // Paid: the pass opens. Closed: the sheet says so. Otherwise false, still waiting.
  const settled = p => {
    if (p.status === 'confirmed') { stopCheckout(); closePay(form); form.reset(); showUnlocked(p, { emailed: state.store.mail && !!p.email }); return true; }
    if (p.status === 'rejected') { stopCheckout(); sheet.innerHTML = paidSheet(p, id); return true; }
    // Paid, but open on two other devices: My 3D passes asks for the email code.
    if (p.status === 'device') { stopCheckout(); closePay(form); location.hash = 'passes'; return true; }
    return false;
  };
  if (settled(first)) return;

  // One check at a time; each one sets the next.
  let busy = false;
  const check = async () => {
    clearTimeout(co.poll);
    if (!alive() || busy) return;
    busy = true;
    try {
      if (!document.hidden) {
        // A busy server or a bad connection: ask a little less often, up to every 30 s.
        if ((await refresh(passes.get(id) || first)) === false) co.every = Math.min(30000, Math.round(co.every * 1.5));
        if (!alive()) return;
        const p = passes.get(id);
        if (!p || settled(p)) return;
        if (!inForm) sheet.innerHTML = paidSheet(p, id);
      }
    } finally { busy = false; }
    if (alive() && Date.now() < until + LATE) co.poll = setTimeout(check, Math.round(co.every * (0.85 + Math.random() * 0.3)));
  };
  co.wake = check;
  co.every = 10000;
  const say = t => { const el = $('#co-status'); if (el) el.textContent = t; };
  // The clock; at zero the order closes and the sheet says the time ran out.
  const startClock = () => {
    const tick = () => {
      if (!alive()) return clearInterval(co.tick);
      const left = until - Date.now(), clock = $('#co-clock');
      if (clock) { clock.querySelector('b').textContent = clockText(left); clock.classList.toggle('is-low', left < 5 * 6e4); }
      if (left <= 0) { clearInterval(co.tick); hideSnap(); inForm = false; sheet.innerHTML = paidSheet(passes.get(id) || first, id); }
    };
    tick();
    co.tick = setInterval(tick, 1000);
  };
  const open = Date.now() < until;

  if (open && way && pay) {
    // What to pay with, drawn here: the number, the code, the QR code, the app button.
    inForm = true;
    sheet.innerHTML = payingSheet({ ...first, pay }, id, way);
    const qr = sheet.querySelector('.co-qr img');
    qr?.addEventListener('error', () => { qr.closest('.co-qr').innerHTML = '<p class="co-qr-off">The QR code did not load. Reload the page, or choose another way to pay.</p>'; });
    startClock();
    if (way.kind === 'qr' || way.kind === 'app') co.every = 5000;
    co.poll = setTimeout(check, co.every);
  } else if (open && state.store.clientKey && first.snap) {
    // The card: Midtrans' card form inside the page.
    inForm = true;
    sheet.innerHTML = cardSheet(first, id);
    const to = first.email && state.store.mail ? ` and the link goes to ${first.email}` : '';
    startClock();
    loadSnap(state.store).then(snap => {
      if (!alive() || !inForm) return;
      $('#snap-box').innerHTML = '';
      embedSnap(snap, first.snap, 'snap-box', {
        onSuccess: () => { say('Paid. Opening your pass…'); co.every = 3000; check(); },
        onPending: () => { say(`${first.method === 'card' ? 'Waiting for your bank to confirm the card.' : 'Waiting for your payment.'} Your pass opens here by itself${to}.`); co.every = 5000; check(); },
        onError: () => { say('That did not go through. Try again, or choose another way to pay.'); check(); },
      });
    }).catch(() => {
      if (!alive() || !inForm) return;
      $('#snap-box').innerHTML = `<div class="co-fallback"><p>The payment form could not load on this page.</p>${first.url ? `<a class="btn btn-coral" href="${esc(first.url)}">Pay on Midtrans’ page ${icon('i-arrow')}</a><p class="fine">It brings you back here when you are done.</p>` : '<p class="fine">Please reload the page and try again.</p>'}</div>`;
    });
    co.poll = setTimeout(check, co.every);
  } else {
    sheet.innerHTML = paidSheet(first, id);
    co.every = 5000;
    check();
  }
}

const head = (p, id) => `
    <div class="co-head">
      <p class="eyebrow">${icon('i-card')}Payment <span class="mono">${esc(id)}</span></p>
      <p class="co-clock" id="co-clock">${icon('i-clock')}Pay within <b class="mono">${clockText(expiryOf(p) - Date.now())}</b></p>
    </div>`;
const waiting = p => `<p class="fine co-status" id="co-status" aria-live="polite">Waiting for your payment. Your pass opens here by itself${p.email && state.store.mail ? `, and the link goes to ${esc(p.email)}` : ''}.</p>`;
const otherWayBtn = id => `<button class="btn btn-line co-alt" type="button" id="pay-other" data-id="${esc(id)}">Choose another way to pay</button>`;

// What to pay with, for every way but the card, in the site's own design.
const BANK_APP = { bca: 'BCA mobile or myBCA', bni: 'wondr by BNI or BNI Mobile Banking', bri: 'BRImo', permata: 'PermataMobile X', cimb: 'OCTO Mobile', mandiri: 'Livin’ by Mandiri' };
// Long numbers and codes in groups of four, as banks and cashiers read them out; copied whole.
const fours = v => v.replace(/(.{4})(?=.)/g, '$1 ');
const field = (label, value, shown = value, big = true) => `<div class="co-field${big ? ' is-big' : ''}">
        <span><small>${esc(label)}</small><b class="mono">${esc(shown)}</b></span>
        <button class="btn btn-line btn-sm" type="button" data-copy="${esc(value)}" aria-label="Copy ${esc(label.toLowerCase())}">${icon('i-copy')}Copy</button>
      </div>`;
const qrBox = (src, alt) => `<figure class="co-qr"><img src="${esc(src)}" alt="${esc(alt)}" width="232" height="232" referrerpolicy="no-referrer"></figure>`;

function payingSheet(p, id, way) {
  const d = p.pay, fee = formatFee(orderFee(p)), phone = isPhone();
  const amount = field('Amount', String(orderFee(p)), fee, false);
  let title = `Pay with ${way.name}`, body = '', steps = [], tap = false;
  if (way.kind === 'va') {
    title = `Transfer to your ${way.bank} virtual account`;
    body = field('Virtual account number', d.va, fours(d.va)) + amount;
    steps = [`Open ${BANK_APP[way.id]}, or go to a ${way.bank} ATM.`, `Choose transfer to a virtual account${way.id === 'bri' ? ' (BRIVA)' : ''} and enter the number above.`, `Check that the amount is ${fee}, then pay.`];
  } else if (way.kind === 'bill') {
    title = 'Pay your Mandiri bill';
    body = field('Company code', d.billerCode) + field('Bill key', d.billKey, fours(d.billKey)) + amount;
    steps = [`Open ${BANK_APP.mandiri}, or go to a Mandiri ATM.`, 'Choose Pay (Bayar), then find the company code above.', `Enter the bill key, check that the amount is ${fee}, then pay.`];
  } else if (way.kind === 'qr') {
    title = 'Scan to pay with QRIS';
    body = qrBox(d.qr, `QRIS code to pay ${fee}`);
    steps = ['Open GoPay, OVO, DANA, ShopeePay, LinkAja or your bank’s app, and choose Scan or Pay.', phone ? 'On this phone? Press and hold the code to save it, then pick it from your gallery in the app’s scanner.' : 'Scan the code on this screen.', `Check that the amount is ${fee}, then pay.`];
  } else if (way.kind === 'app') {
    tap = !!d.app && (phone || !d.qr);
    body = (tap ? `<a class="btn btn-coral btn-block co-app" href="${esc(d.app)}">Open ${esc(way.name)} ${icon('i-out')}</a>` : '')
      + (d.qr && !(tap && phone) ? qrBox(d.qr, `${way.name} code to pay ${fee}`) : '');
    steps = tap
      ? [`Tap Open ${way.name}: the app shows the payment of ${fee}.`, 'Check it and pay.', 'Come back to this page. Your pass opens here by itself.']
      : ['Open the Gojek or GoPay app on your phone and tap Pay.', 'Scan the code on this screen.', `Check that the amount is ${fee}, then pay.`];
  } else if (way.kind === 'store') {
    title = `Pay at ${way.name}`;
    body = field('Payment code', d.code, fours(d.code)) + amount;
    steps = [way.id === 'alfamart' ? 'Go to any Alfamart, Alfamidi or Dan+Dan.' : 'Go to any Indomaret.', 'Show this code to the cashier. They check the details with you.', `Pay ${fee} at the till and keep the receipt.`];
  }
  const by = new Date(expiryOf(p)).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return frame(`${head(p, id)}
      <h2 class="pay-state">${esc(title)}</h2>`, `
      <div class="co-pay is-${way.kind}">
        <div class="co-way">${logos(way)}<span><b>${esc(wayName(way))}</b><small>Open until ${esc(by)}</small></span></div>
        <div class="co-fields">${body}</div>
        <ol class="co-steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      </div>
      ${waiting(p)}
      <div class="row-btns"><button class="btn ${tap ? 'btn-line co-alt' : 'btn-coral'}" type="button" id="pay-check" data-id="${esc(id)}">I have paid ${tap ? '' : icon('i-check')}</button>${otherWayBtn(id)}</div>
      <p class="fine co-safe">${icon('i-lock')}<span>The payment goes to Atvents through Midtrans. Paid already and this page did not move? It checks again by itself; you can close it, the pass link comes by email.</span></p>`, p, way);
}

// The card: Midtrans' card form (white, as Midtrans draws it) inside the checkout.
function cardSheet(p, id) {
  const way = payMethod(p.method) || payMethod('card'), card = way.id === 'card';
  return frame(`${head(p, id)}
      <h2 class="pay-state">${card ? 'Pay by card' : `Pay with ${esc(way.name)}`}</h2>`, `
      <div class="co-pay is-card">
        <div class="co-way">${logos(way)}<span><b>${card ? 'Credit or debit card' : esc(way.name)}</b>${way.note ? `<small>${esc(way.note)}</small>` : ''}</span></div>
        <div class="co-bleed"><div class="co-form" id="snap-box"><p class="co-loading">Loading the payment form…</p></div></div>
      </div>
      ${waiting(p)}
      <div class="row-btns">${otherWayBtn(id)}</div>
      <p class="fine co-safe">${icon('i-lock')}<span>${card ? 'Your card details go to Midtrans, never to us.' : 'You pay through Midtrans, the payment provider.'}${p.url ? ` Trouble with the form? <a class="u" href="${esc(p.url)}">Pay on Midtrans’ page</a>.` : ''}</span></p>`, p, way);
}

function paidSheet(p, id) {
  const ref = `<span class="mono">${esc(id)}</span>`;
  if (!p) {
    return `<p class="eyebrow">${icon('i-card')}Payment ${ref}</p>
      <h2 class="pay-state">This payment is not on this device</h2>
      <p>Open the link in the email we sent you, or My 3D passes on the phone or laptop you paid on. Paid, and the pass does not open? Write to us with the reference above.</p>
      <div class="row-btns"><a class="btn btn-coral" href="#passes">My 3D passes ${icon('i-arrow')}</a><a class="btn btn-line" href="#contact">Write to us</a></div>`;
  }
  const way = payMethod(p.method), eyebrow = `<p class="eyebrow">${icon('i-card')}Payment ${ref}</p>`;
  if (p.status === 'rejected') {
    return frame(`${eyebrow}
      <h2 class="pay-state">The payment did not go through</h2>`, `
      <p class="fine">It was cancelled or it ran out of time, so this pass did not open. You can start again with the same seat.</p>
      <div class="row-btns"><button class="btn btn-coral" type="button" data-again="${esc(id)}">Try again ${icon('i-arrow')}</button><a class="btn btn-line co-alt" href="#contact">Write to us</a></div>`, p, way);
  }
  if (Date.now() > expiryOf(p)) {
    return frame(`${eyebrow}
      <h2 class="pay-state">The time to pay ran out</h2>`, `
      <p class="fine">This order was open for ${PAY_MINUTES} minutes and closed unpaid. Paid just now? It opens here in a moment. Otherwise, start again with the same seat.</p>
      <div class="row-btns"><button class="btn btn-coral" type="button" data-again="${esc(id)}">Start again ${icon('i-arrow')}</button><button class="btn btn-line co-alt" type="button" id="pay-check" data-id="${esc(id)}">Check again</button></div>`, p, way);
  }
  return frame(`${eyebrow}
      <h2 class="pay-state">Waiting for your payment</h2>`, `
      <p class="fine">Paying by bank transfer, QRIS or at a store? Midtrans can take a few minutes to confirm it. This page checks by itself${state.store.mail && p.email ? `, the link goes to ${esc(p.email)} once it is paid,` : ''} and My 3D passes checks again each time you open it.</p>
      <div class="row-btns"><button class="btn btn-coral" type="button" id="pay-check" data-id="${esc(id)}">Check again</button>${p.url ? `<a class="btn btn-line co-alt" href="${esc(p.url)}">Pay on Midtrans’ page</a>` : `<a class="btn btn-line co-alt" href="#passes">My 3D passes</a>`}</div>`, p, way);
}

function closePay(form) {
  stopCheckout();
  $('#pay-sheet').hidden = true;
  $('#unlock-body').classList.remove('is-paying');
  form.hidden = false;
}

// Back to the checkout's first steps, filled in from the order: the ways to pay (`ways`) or
// the form.
function backToForm(id, { ways = false } = {}) {
  const p = passes.get(id);
  stopCheckout();
  unlock.again = p ? { ...p, ways } : null;
  if (ways) unlock.method = '';   // another way: none chosen yet
  if (buy.id && p?.eventId === buy.id) { renderUnlock(buy.id, { stage: 'form' }); return; }
  location.hash = p ? `#unlock-${p.eventId}` : '#unlock';
}

// "Choose another way to pay": Midtrans closes this order first, so its number or code
// stops taking money. Paid after all? The pass opens instead.
async function otherWay(id, btn) {
  const p = passes.get(id);
  if (!p?.token || !state.store.cancelPay) return backToForm(id, { ways: true });
  btn.disabled = true;
  try {
    const r = await state.store.cancelPay(id, p.token);
    if (r.status === 'confirmed') { markVerified(id); passes.save({ ...p, status: 'confirmed' }); renderPaid(id); return; }
    backToForm(id, { ways: true });
    passes.remove(id);   // closed and never paid: nothing to keep
  } catch (e) {
    btn.disabled = false;
    toast(e.status === 429 ? 'Too many tries. Please wait a minute.' : e.message || 'This payment could not be changed just now. Please try again.');
  }
}

// "I have paid": ask now, and say so if the money has not arrived yet.
async function checkNow(id, btn) {
  btn.disabled = true;
  if (!co.wake) { renderPaid(id); return; }
  await co.wake();
  if (!btn.isConnected) return;
  btn.disabled = false;
  const el = $('#co-status');
  if (el && passes.get(id)?.status === 'checking') el.textContent = 'Not in yet. A bank transfer or a store payment can take a few minutes to reach Midtrans; this page keeps checking and opens your pass by itself.';
}

async function paid(form) {
  const btn = $('#pay-demo');
  if (btn) btn.disabled = true;
  try {
    unlock.payment = { ...unlock.payment, ...(await state.store.payDemo(unlock.payment.id)) };
    const p = await claim({ ...unlock.data, payment: unlock.payment.id });
    unlock.payment = null;
    unlock.data = null;
    closePay(form);
    form.reset();
    showUnlocked(p);
  } catch (e) {
    toast(e.status === 429 ? 'Too many tries. Please wait a few minutes.' : e.message || 'Could not open your pass. Please try again.');
  } finally { if (btn) btn.disabled = false; }
}

function bindUnlock(form) {
  bindPeek($('#price-list'));
  // Phones: each pass shows its name, price and Choose; its features open on a tap.
  $('#price-list').addEventListener('click', ev => {
    const more = ev.target.closest('.pl-more');
    if (!more) return;
    const card = more.closest('.pl-card'), open = !card.classList.contains('is-open');
    card.classList.toggle('is-open', open);
    more.setAttribute('aria-expanded', String(open));
    more.querySelector('span').textContent = open ? 'Hide the features' : `See what you get · ${[...card.querySelectorAll('.pl-gets li')].filter(li => !li.hidden).length} features`;
  });
  form.eventId.addEventListener('change', () => fillCats(form));
  form.cat.addEventListener('change', () => { fillSecs(form); buyLight(form); });
  form.sec.addEventListener('change', () => buyLight(form));
  form.row.addEventListener('input', () => seatNote(form));
  form.num.addEventListener('input', () => seatNote(form));
  form.addEventListener('input', () => ready(form));
  form.addEventListener('seatname', () => paintName(form));
  form.addEventListener('click', ev => {
    const sso = ev.target.closest('[data-sso]');
    if (sso) { signInWith(form, sso); return; }
    const bp = ev.target.closest('[data-buy-plan]');
    if (bp) { unlock.plan = planOf(bp.dataset.buyPlan); paintPlan(form); return; }
    if (ev.target.closest('#uf-event-change')) { location.hash = `#unlock-${unlock.plan}`; return; }
    if (ev.target.closest('#uf-type')) { unlock.typing = true; paintWho(form); ready(form); form.name.focus(); return; }
    if (ev.target.closest('#uf-change')) { unlock.who = null; form.name.value = ''; form.email.value = ''; paintWho(form); ready(form); }
  });
  $('#pay-sheet').addEventListener('click', ev => {
    const t = ev.target;
    if (t.closest('[data-back]')) { unlock.payment = null; closePay(form); return; }
    if (t.closest('#pay-ways')) { unlock.payment = null; showWays(form); return; }
    if (t.closest('#pay-demo')) { paid(form); return; }
    const team = t.closest('#pay-team');
    if (team) { if (!team.disabled) teamOpen(form, team); return; }
    const go = t.closest('#pay-go');
    if (go) { if (!go.disabled) goPay(form, go); return; }
    const copy = t.closest('[data-copy]');
    if (copy) { copyText(copy.dataset.copy, 'Copied.'); return; }
    const other = t.closest('#pay-other');
    if (other) { otherWay(other.dataset.id, other); return; }
    const again = t.closest('[data-again]');
    if (again) { backToForm(again.dataset.again, { ways: true }); return; }
    const check = t.closest('#pay-check');
    if (check) checkNow(check.dataset.id, check);
  });
  $('#pay-sheet').addEventListener('change', ev => { if (ev.target.name === 'pm') pickWay(ev.target.value); });
  form.addEventListener('submit', ev => { ev.preventDefault(); if (buy.id && freeOn()) buyFree(form); else startPayment(form); });
  form.addEventListener('change', () => { $('#unlock-error').hidden = true; ready(form); });
}

// "Continue with Google / Microsoft": their window opens; once the fan has signed in, the
// name and email fill in. Without a name (some Microsoft accounts), the fields open with the
// email in, to type the name. A window closed without signing in changes nothing.
async function signInWith(form, btn) {
  const provider = btn.dataset.sso, id = state.store.sso?.[provider], err = $('#unlock-error');
  if (!id) return;
  err.hidden = true;
  btn.classList.add('is-busy');
  const idle = () => btn.classList.remove('is-busy');
  window.addEventListener('focus', () => setTimeout(idle, 1500), { once: true });
  try {
    const who = await signIn(provider, id);
    form.email.value = who.email;
    if (who.name) { form.name.value = who.name; unlock.who = who; } else { unlock.who = null; unlock.typing = true; }
    paintWho(form);
    ready(form);
    if (!who.name) form.name.focus();
    // In the popup over the 3D, a Google account with free access (FREE_EMAILS) or on the
    // team (ADMIN_EMAILS) turns the form into Open free there and then: the Worker signs it in
    // to My 3D passes and hands back the free key. Anyone else just carries on to pay.
    if (provider === 'google' && who.token && buy.id && accountOn() && !freeOn()) {
      signInWithToken(who.token).then(() => {
        if (!freeOn() || !buy.id) return;
        paintPlan(form);
        ready(form);
        toast('Free access is on: open your seat free.');
      }).catch(() => { /* no free access: the form stays as it is */ });
    }
  } catch (e) {
    err.textContent = e?.reason === 'blocked'
      ? 'Your browser blocked the sign-in window. Allow pop-ups for atvents.com, or type your name and email.'
      : `Signing in with ${PROVIDERS[provider].name} did not work. Please try again, or type your name and email.`;
    err.hidden = false;
  } finally {
    idle();
  }
}

// The WhatsApp tiles of a paid pass (passes.js waLinks, fans.js waTiles).
const waButtons = p => (p?.status === 'confirmed' ? waTiles(p.wa) : '');

function showUnlocked(p, { emailed = false } = {}) {
  p = passes.get(p.id) || p;
  if (buy.id && p.eventId === buy.id) { buyDone(p); return; }
  const e = eventMeta(p.eventId);
  const wa = waButtons(p);
  $('#unlock-body').hidden = true;
  $('#unlock-body').insertAdjacentHTML('beforebegin', `
    <div class="unlock-done" id="unlock-done">
      <div class="unlock-next">
        <p class="eyebrow">Pass ${esc(p.id)}</p>
        <h2 class="big"><span class="fade">You’re</span> <span class="ol">in</span></h2>
        <p class="lede">Paid. Your seat view for ${esc(e.title)} is open. Take the tour to your seat.</p>
        <div class="row-btns"><a class="btn btn-coral" href="#tour-${esc(p.id)}">Open my seat view ${icon('i-arrow')}</a>${p.seat ? `<button class="btn btn-line" type="button" data-story-pass="${esc(p.id)}">${icon('i-share', 'lead')}<span>Post my seat to story</span></button>` : ''}<a class="btn btn-line" href="#passes">My 3D passes</a></div>
        ${wa ? `<div class="unlock-wa"><p class="fine">Meet other fans going to ${esc(e.title)} before the show.</p>${wa}</div>` : ''}
        ${emailed ? `<p class="unlock-mail">${icon('i-mail')}<span>The pass link is on its way to <b>${esc(p.email)}</b>. Open it on any phone or laptop to see your seat there too.</span></p>` : ''}
        ${p.token ? `<p class="fine">On another phone or laptop? <button class="link" type="button" data-copy-pass="${esc(p.id)}">Copy the pass link</button> and open it there. Keep it to yourself: the link opens your pass.</p>` : ''}
      </div>
      ${passCard(p, { actions: false })}
    </div>`);
  pageToTop();
}

// ---------------------------------------------------------------- buying from the 3D (#buy-<id>)

// Free access, signed in on My 3D passes: the events on sale right there. A tap opens its 3D,
// and the seat form over it opens the pass free, with no payment step.
function freePick() {
  const list = onSale().filter(e => typeOf(e) !== 'cinema');
  return `<div class="empty-state free-pick"><h3>Free access is on. Pick your event.</h3><p>The venue opens in 3D, then fill in your seat as printed on your ticket and press Open free. No payment.</p>
    <ul class="free-list">${list.map(e => `<li><a href="#buy-${esc(e.id)}">${posterImg(e)}<span><b>${esc(e.title)}</b><small>${esc(pickLine(e))}</small></span>${icon('i-arrow')}</a></li>`).join('')}</ul></div>`;
}

// The concert page's Unlock button opens the venue in 3D first (#buy-<id>): once it has
// loaded, the venue alone turns for a few seconds (buyIntro), then the seat form rises over it
// as a popup, the 3D blurred behind: the seat as printed on the ticket, the email and the
// pass. Its Continue turns the same popup into the ways to pay, and once paid the popup goes,
// the blur lifts and the tour flies to the seat (#tour-<pass id>). Until then the venue is all
// there is (html.in-buy): no panels, buttons, categories or labels over it, on a phone and on
// a computer alike. Closing the popup goes back to the page the fan came from. The popup holds
// the very same form and checkout as #unlock (#unlock-body, moved in and put back on the way
// out), so the rules, the payment and the pass are unchanged; only where they sit is new.
// The opening shot: the venue alone, a little closer, turning slowly for BUY_INTRO seconds.
// Taps do nothing until it ends; then the seat form rises at once.
const BUY_INTRO = 3;
const buy = { id: '', timer: 0, dog: 0, tick: 0, home: null, next: null, modal: null, back: '', drawn: false };

// The pass in the popup: the seat view chosen, Plus beside it as one line.
function buyPlans() {
  if (freeOn()) return `<p class="buy-free">${icon('i-check', 'lead')}<span><b>Free access</b> · ${esc(state.store.teamKey.email)}<small>This pass opens free as 3D Pass Plus. No payment.</small></span></p>`;
  const opt = plan => {
    const [name, what] = PLAN_TEXT[plan], on = unlock.plan === plan;
    return `<button type="button" class="buy-plan${on ? ' is-on' : ''}" data-buy-plan="${plan}" aria-pressed="${on}">
      <i class="buy-dot" aria-hidden="true"></i><span class="buy-plan-t"><b>${name}</b><small>${what}</small></span><b class="buy-plan-fee">${wasFee(plan)}${formatFee(feeOf(plan, false))}</b></button>`;
  };
  return `<div class="buy-plans" role="group" aria-label="Your pass">${opt('seat')}${plusOnSale() ? opt('plus') : ''}</div>`;
}

// The checkout of an order made in the popup stays in the popup, over the 3D.
function toPaid(id) {
  if (buy.id && buy.modal && !buy.modal.hidden) renderPaid(id);
  else location.hash = `#paid-${id}`;
}

// The category and section chosen light up in the 3D behind the blur.
function buyLight(form) {
  const sc = state.scene;
  if (!buy.id || !sc || state.venue?.eventId !== buy.id) return;
  const cat = form.cat.value || null;
  sc.setFilter(cat);
  const near = cat && line(form.sec.value) ? matchSeat(getEvent(buy.id), cat, typedTicket(form)) : null;
  if (cat && sc.mode === 'overview') sc.frameCategory(cat, { sec: near?.sec || null, dur: 1.2 });
}

function buyModal() {
  if (buy.modal) return;
  buy.modal = document.createElement('div');
  buy.modal.className = 'buy-modal';
  buy.modal.hidden = true;
  buy.modal.innerHTML = `<div class="buy-card" role="dialog" aria-modal="true" aria-labelledby="buy-title">
      <header class="buy-head">
        <div><h2 id="buy-title">See the view from your seat</h2><small id="buy-sub"></small></div>
        <button class="buy-x" type="button" data-buy-close aria-label="Close">${icon('i-x')}</button>
      </header>
      <ol class="buy-steps" aria-label="Steps"><li class="is-on"><i>1</i><span>Seat &amp; email</span></li><li><i>2</i><span>Pay</span></li><li><i>3</i><span>Your seat opens</span></li></ol>
      <p class="buy-note">The 3D is an illustration from the promoter’s plan: close, not exact.</p>
      <div class="buy-slot"></div>
    </div>`;
  document.body.append(buy.modal);
  // Only the cross closes it (or Escape): a stray tap beside the sheet does not leave.
  buy.modal.addEventListener('click', ev => {
    if (ev.target.closest('[data-buy-close]')) closeBuy();
  });
  // An Unlock button in the 3D while the popup is closed: the address is already #buy-<id>.
  document.addEventListener('click', ev => {
    const a = buy.id && ev.target.closest?.(`a[href="#buy-${buy.id}"]`);
    if (a && location.hash === `#buy-${buy.id}`) { ev.preventDefault(); openBuy(); }
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && buy.modal && !buy.modal.hidden) closeBuy(); });
  // The step the popup is on: the seat form, or paying.
  new MutationObserver(() => {
    const paying = $('#unlock-body')?.classList.contains('is-paying');
    buy.modal.classList.toggle('is-paying', !!paying);
    buy.modal.querySelectorAll('.buy-steps li').forEach((li, i) => li.classList.toggle('is-on', i === (paying ? 1 : 0)));
    buy.modal.querySelectorAll('.buy-steps li').forEach((li, i) => li.classList.toggle('is-done', paying && i === 0));
  }).observe($('#unlock-body'), { attributes: true, attributeFilter: ['class'] });
}

// The concert's 3D has opened (#buy-<id>): the popup follows once the venue has loaded.
export function startBuy(id, { fromViewer = false, plan = '' } = {}) {
  buyModal();
  if (plan === 'seat' || plan === 'plus') unlock.plan = plan;
  const again = buy.id === id;
  // The same address again while the venue turns or the popup is up: nothing to redo.
  if (again && (!buy.modal.hidden || document.documentElement.classList.contains('buy-intro'))) return;
  clearTimeout(buy.timer);
  buy.id = id;
  const e = eventMeta(id);
  $('#buy-sub').textContent = e ? `${e.title} · ${whenOf(e).date}` : '';
  if (!again) {
    buy.drawn = false;
    buy.back = state.page === '#passes' ? '#passes' : `#event-${id}`;
  }
  document.documentElement.classList.add('in-buy');
  const loaded = () => $('#loading')?.classList.contains('gone') && state.venue?.eventId === id;
  // Already looking round this venue (the Unlock button inside the 3D): the popup at once,
  // without the opening shot. From the concert page the shot plays every time.
  const warm = again || (fromViewer && loaded() && !!state.scene);
  const open = () => {
    if (buy.id !== id || state.view !== 'seats' || !buy.modal.hidden) return;
    openBuy();
    // Should anything have kept it away, the popup is asked for again a moment later.
    clearTimeout(buy.dog);
    buy.dog = setTimeout(() => { if (buy.id === id && state.view === 'seats' && buy.modal.hidden) { document.documentElement.classList.remove('buy-intro'); openBuy(); } }, 1200);
  };
  const wait = () => {
    if (buy.id !== id || state.view !== 'seats') return;
    if (!loaded()) { buy.timer = setTimeout(wait, 250); return; }
    state.scene?.setFloorNames?.(false);
    if (warm) { buy.timer = setTimeout(open, 300); return; }
    buyIntro(id, open);
  };
  wait();
}

// The venue turning on its own, nothing over it, a little closer on a phone, which sees it
// from further back. No skipping: the stage takes no taps until the turn ends. A small count
// in the bottom right corner, as before a video, says how long it still runs.
function buyIntro(id, then) {
  const sc = state.scene, root = document.documentElement;
  root.classList.add('buy-intro');
  const still = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // The first frames after the venue loads are the heavy ones (shaders, textures going up to
  // the graphics card): the camera starts once they are drawn, so the turn does not stutter.
  // It eases in and out, starting and ending at rest, the popup rising as it stops.
  const begin = () => {
    if (buy.id !== id) return;
    if (sc && !still && state.scene === sc) sc.orbit(40, BUY_INTRO, { push: (sc.camera?.aspect || 1) < 1 ? 0.68 : 0.82, smooth: true });
    const count = buyCount(BUY_INTRO);
    buy.timer = setTimeout(() => {
      root.classList.remove('buy-intro');
      count.stop();
      if (buy.id === id) then();
    }, BUY_INTRO * 1000);
  };
  requestAnimationFrame(() => requestAnimationFrame(() => { buy.timer = setTimeout(begin, 300); }));
}

function buyCount(secs) {
  let el = $('#buy-count');
  if (!el) {
    el = document.createElement('div');
    el.id = 'buy-count';
    el.className = 'buy-count';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<span class="buy-count-t">Quick venue preview</span><b class="buy-count-n"></b>';
    document.body.append(el);
  }
  const n = el.querySelector('.buy-count-n'), end = Date.now() + secs * 1000;
  const tick = () => { n.textContent = String(Math.max(1, Math.ceil((end - Date.now()) / 1000))); };
  tick();
  el.style.setProperty('--buy-dur', `${secs}s`);
  el.classList.remove('is-on');
  void el.offsetWidth;   // the ring starts full again
  el.classList.add('is-on');
  el.hidden = false;
  clearInterval(buy.tick);
  buy.tick = setInterval(tick, 250);
  return { stop() { clearInterval(buy.tick); el.hidden = true; el.classList.remove('is-on'); } };
}

// The popup shows first and the form is drawn into it after, so nothing that goes wrong in
// the form can keep the popup away. Each visit starts on a clean seat form: a checkout left
// open on an earlier visit (or a team error) is not shown again.
function openBuy() {
  if (!buy.id) return;
  const body = $('#unlock-body');
  if (!buy.home) { buy.home = body.parentNode; buy.next = body.nextSibling; }
  buy.modal.querySelector('.buy-slot').append(body);
  buy.modal.hidden = false;
  document.documentElement.classList.add('has-buy');
  try {
    if (!buy.drawn) { unlock.again = null; renderUnlock(buy.id, { plan: unlock.plan, stage: 'form' }); }
    buy.drawn = true;
  } catch (e) {
    console.error('buy popup:', e);
    body.hidden = false;
    $('#unlock-form').hidden = false;
  }
  buy.modal.querySelector('.buy-card').scrollTop = 0;
  requestAnimationFrame(() => buy.modal.querySelector('.buy-x')?.focus({ preventScroll: true }));
  // A real recent buyer and the site's visits, beside the popup (js/buzz.js).
  showBuzz(buy.modal);
}

// Closed: back to the concert page (or My 3D passes, for a free pick made there), in place of
// #buy-<id> in the history, so Back does not open the popup again.
function closeBuy() {
  if (!buy.id || !buy.modal || buy.modal.hidden) return;
  location.replace(buy.back || `#event-${buy.id}`);
}

// Away from #buy-<id>: the popup goes and the form goes back to its own page.
export function endBuy() {
  if (!buy.id) return;
  clearTimeout(buy.timer);
  clearTimeout(buy.dog);
  clearInterval(buy.tick);
  if ($('#buy-count')) $('#buy-count').hidden = true;
  buy.id = '';
  hideBuzz();
  if (buy.modal) buy.modal.hidden = true;
  document.documentElement.classList.remove('in-buy', 'has-buy', 'buy-intro');
  const body = $('#unlock-body');
  if (buy.home && body.parentNode !== buy.home) buy.home.insertBefore(body, buy.next && buy.next.parentNode === buy.home ? buy.next : null);
  if (state.scene) { state.scene.setFilter(state.filter || null); state.scene.setFloorNames?.(true); }
}

// Free access in the popup: the pass opens straight from the seat form.
async function buyFree(form) {
  const data = checkForm(form), btn = $('#pay-start');
  if (!data) return;
  unlock.data = data;
  btn.setAttribute('aria-disabled', 'true');
  try {
    const p = await state.store.teamPass({ eventId: data.eventId, cat: data.cat, seat: data.seat, ticket: data.ticket || '', name: data.name, ...(data.seatName ? { seatName: data.seatName } : {}) });
    buyDone(holdPass(p));
  } catch (e) {
    const err = $('#unlock-error');
    err.textContent = e.status === 401 ? 'Your free access has run out. Sign in again on My 3D passes.' : e.message || 'Could not open your pass. Please try again.';
    err.hidden = false;
    ready(form);
  }
}

// Paid: the popup goes, the blur lifts and the tour opens on the whole venue, the screen dark
// but for My Category and My Seat, which lead the fan to the seat.
function buyDone(p) {
  const form = $('#unlock-form');
  closePay(form);
  form.reset();
  toast(p.amount === 0 ? 'Your seat view is open.' : 'Paid. Your seat view is open.');
  introOnNextTour();
  location.hash = `#tour-${p.id}`;
}

// ---------------------------------------------------------------- my 3D passes

// A pass as a ticket stub: the category in big type, then the concert and the check.
function passCard(p, { actions = true } = {}) {
  const e = eventMeta(p.eventId);
  if (!e) return '';
  const venue = getEvent(p.eventId), c = venue.catById[p.cat], w = whenOf(e), st = STATUS[p.status] || STATUS.checking;
  // After the show a paid pass stays open for good: the seat tour and the story still play.
  const ended = !upcoming(e), kept = ended && p.status === 'confirmed';
  const seats = (p.seats || []).map(id => venue.seats[venue.seatById.get(id)]).filter(Boolean);
  const len = code(c || { name: p.cat }).length;
  return `<article class="pass${p.status === 'rejected' ? ' is-closed' : ''}">
    <div class="pass-stub">
      <span class="pass-k">${p.plan === 'plus' ? '3D Pass Plus' : '3D pass'}</span>
      <b class="pass-code"${len > 7 ? ' style="font-size:20px"' : len > 5 ? ' style="font-size:clamp(22px,2.2vw,30px)"' : ''}>${esc(code(c || { name: p.cat }))}</b>
      <span class="pass-n">${p.plan === 'plus' ? '1 seat · Plus' : '1 seat'}</span>
    </div>
    <div class="pass-body">
      <div class="pass-top"><span class="pass-pill is-${p.status}">${st.label}</span>${ended ? '<span class="pass-pill is-ended">Event ended</span>' : ''}<span class="mono">${esc(p.id)}</span>${actions ? `<button class="pass-del" type="button" data-remove-pass="${esc(p.id)}" aria-label="Remove this pass from this device" title="Remove from this device">${icon('i-trash')}</button>` : ''}</div>
      <h3>${esc(e.title)}</h3>
      <p class="pass-when">${esc(w.date)} · ${esc(placeOf(e).name)}</p>
      <p class="pass-note">${esc(kept ? 'The show is over. Your seat view stays yours: open the tour and your story any time.' : st.note)}</p>
      <dl class="pass-facts">
        <div><dt>Category</dt><dd>${esc(c?.name || p.cat)}</dd></div>
        ${p.name ? `<div><dt>Name</dt><dd>${esc(p.name)}</dd></div>` : ''}
        <div><dt>${seats.length > 1 ? 'Seats' : 'Seat'}</dt><dd>${p.ticket ? esc(p.ticket) : seats.length ? seats.map(s => esc(seatText(s))).join(', ') : 'Not given'}</dd></div>
        ${p.route === 'paid' || p.route === 'outside' ? `<div><dt>Access</dt><dd>${formatFee(Number.isInteger(p.amount) ? p.amount : feeOf(p.plan, !!p.base))}, paid</dd></div>` : ''}
      </dl>
      ${actions && p.status === 'confirmed' && !ended && !p.base && p.seat ? seatNameRow(p) : ''}
      ${actions ? `<div class="row-btns">
        ${p.status === 'rejected' ? `${ended ? '' : `<a class="btn btn-coral btn-sm" href="#unlock-${p.eventId}">Unlock again</a>`}<a class="btn btn-line btn-sm" href="#contact">Write to us</a>`
          : p.status === 'confirmed' ? `<a class="btn btn-coral btn-sm" href="#tour-${esc(p.id)}">Open my seat view ${icon('i-arrow')}</a>${p.seat ? `<button class="btn btn-line btn-sm" type="button" data-story-pass="${esc(p.id)}">${icon('i-share')}Story</button>` : ''}${!ended && upgradable(p.eventId)?.id === p.id ? `<a class="btn btn-line btn-sm pass-up" href="#upgrade-${esc(p.id)}">${icon('i-eye')}<span class="pass-up-t">Upgrade to Plus</span><b class="pass-up-fee">${formatFee(UPGRADE_FEE)}</b></a>` : ''}`
            : `<a class="btn btn-line btn-sm" href="#seats-${p.eventId}">Look round the venue ${icon('i-arrow')}</a>`}
        ${p.token && p.status !== 'device' ? `<button class="btn btn-line btn-sm" type="button" data-copy-pass="${esc(p.id)}">${icon('i-link')}Copy pass link</button>` : ''}
      </div>${p.status === 'device' ? otpForm(p) : ''}${waButtons(p) ? `<div class="pass-wa">${waButtons(p)}</div>` : ''}
` : ''}
    </div>
  </article>`;
}

// The name on the pass's seat (worker/seatnames.mjs), with a switch: filled once the store
// says how it is (fillSeatNames), and kept for the visit so a repaint does not ask again.
const seatNames = new Map();
const seatNameRow = p => `<div class="pass-sn" data-sn-pass="${esc(p.id)}" hidden>
        <img alt="" width="30" height="30" decoding="async">
        <span class="pass-sn-t"><b>Name on my seat</b><small></small></span>
        <label class="sn-switch"><input type="checkbox" data-sn-toggle aria-label="Show my name on my seat"><i aria-hidden="true"></i></label>
      </div>`;
function paintSeatNameRow(row, r) {
  row.hidden = false;
  row.querySelector('img').src = avatarSrc(r.avatar);
  row.querySelector('small').textContent = r.visible ? `${r.name} · ${r.cat}` : 'Hidden. Only you see your seat.';
  row.querySelector('small').toggleAttribute('data-no-i18n', !!r.visible);
  row.querySelector('input').checked = !!r.visible;
}
function fillSeatNames(root) {
  if (typeof state.store?.seatName !== 'function') return;
  root.querySelectorAll('[data-sn-pass]').forEach(row => {
    const p = passes.get(row.dataset.snPass);
    if (!p || (state.store.live && !p.token)) return;
    const cat = getEvent(p.eventId)?.catById[p.cat]?.name || p.cat;
    const known = seatNames.get(p.id);
    if (known) { paintSeatNameRow(row, { ...known, cat }); return; }
    state.store.seatName(p).then(r => {
      if (!r) return;
      seatNames.set(p.id, r);
      if (row.isConnected) paintSeatNameRow(row, { ...r, cat });
    }).catch(() => {});
  });
}
async function toggleSeatName(input) {
  const row = input.closest('[data-sn-pass]'), p = passes.get(row?.dataset.snPass);
  if (!p) return;
  const on = input.checked, cat = getEvent(p.eventId)?.catById[p.cat]?.name || p.cat;
  input.disabled = true;
  try {
    const r = await state.store.seatName(p, { visible: on });
    seatNames.set(p.id, r);
    paintSeatNameRow(row, { ...r, cat });
    toast(r.visible ? 'Your name is on your seat.' : 'Your name is off your seat.');
    import('./seatnames3d.js').then(m => m.forgetNames(p.eventId)).catch(() => {});
  } catch {
    input.checked = !on;
    toast('Your name could not be changed. Please try again.');
  } finally { input.disabled = false; }
}

// A paid pass open on two other devices: the code goes to the buyer's email, and the code
// back opens the pass here (worker/devices.mjs).
const otpForm = p => (p.canMail === false
  ? '<p class="pass-otp-note">Write to us with your payment reference to open your pass on this device.</p>'
  : `<form class="pass-otp" data-otp-pass="${esc(p.id)}" novalidate>
      <button class="btn btn-coral btn-sm" type="button" data-send-code="${esc(p.id)}">${icon('i-mail')}Email a code${p.lockedTo ? ` to ${esc(p.lockedTo)}` : ''}</button>
      <label class="pass-otp-field"><span>Code from the email</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456" required></label>
      <button class="btn btn-line btn-sm" type="submit">Open here</button>
    </form>`);

// With live payments, My 3D passes is for the buyer signed in (js/account.js): Google, or a
// code sent to the email they paid with. An email with no paid pass is refused.
const meForm = { email: '', sent: false };
function signInParts() {
  const a = state.store.account, google = a.google && state.store.sso.google, idle = meNews.idle;
  meNews.idle = false;
  return {
    idle: idle ? `<p class="me-idle" role="status">${icon('i-clock')}<span>You were signed out after ${IDLE_TEXT} without activity. Sign in again to open your passes.</span></p>` : '',
    google: google ? `<button class="sso-btn" type="button" id="me-google"><svg class="sso-logo"><use href="#i-google"/></svg><span>Continue with Google</span></button>` : '',
    or: google && a.code ? '<p class="uf-or me-or"><span>or with a code to your email</span></p>' : '',
    form: a.code ? `<form id="me-form" novalidate>
      <label class="uf-field">Email you paid with<input name="email" type="email" required autocomplete="email" maxlength="160" placeholder="you@example.com" value="${esc(meForm.email)}"></label>
      <label class="uf-field" id="me-code-field" ${meForm.sent ? '' : 'hidden'}>6-digit code from the email<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456"></label>
      <p class="form-error" id="me-error" role="alert" hidden></p>
      <div class="row-btns">
        <button class="btn btn-coral" type="submit" id="me-go">${meForm.sent ? 'Sign in' : 'Send me a code'} ${icon('i-arrow')}</button>
        <button class="btn btn-line" type="button" id="me-resend" ${meForm.sent ? '' : 'hidden'}>Send a new code</button>
      </div>
    </form>` : '',
    foot: '<p class="fine">No pass yet? <a class="u" href="#unlock">Unlock a seat view</a>. Only an email that has paid for a 3D pass can sign in.</p>',
  };
}
// The passes waiting behind a lock, blurred, and the sign-in in front of them.
function renderSignIn() {
  const x = signInParts();
  $('#passes-note').textContent = 'Sign in with the email you paid with, or the email that was given free access. Your 3D passes open on this device, wherever you bought them.';
  const shows = onSale().filter(e => typeOf(e) === 'concert').slice(0, 3);
  $('#passes-body').innerHTML = `<div class="me-vault">
    <div class="me-ghosts" aria-hidden="true">${shows.map((e, i) => `<div class="me-ghost" style="--i:${i}">${posterImg(e)}<span class="me-ghost-t"><i>3D PASS</i><b>${esc(e.title)}</b><small>CAT · Row · Seat</small></span></div>`).join('')}</div>
    <div class="me-box me-box-float panel-box"><div class="me-lock">${icon('i-lock')}</div><div class="me-hello"><p class="eyebrow">My 3D passes</p><h2>Your passes are waiting.</h2><p>Sign in with the email you paid with, or the email that was given free access, and they open here.</p></div>${x.idle}${x.google}${x.or}${x.form}${x.foot}</div></div>`;
}
const IDLE_TEXT = '30 minutes';
const meError = (msg, field) => {
  const el = $('#me-error');
  if (!el) return toast(msg);
  el.textContent = msg; el.hidden = !msg;
  if (field) $(`#me-form [name="${field}"]`)?.focus();
};
let meBound = false;
function bindSignIn() {
  if (meBound) return;
  meBound = true;
  const signedIn = () => { meForm.email = ''; meForm.sent = false; toast('Signed in. Your 3D passes are on this device.'); renderPasses({ check: true }); };
  const failed = e => {
    if (e?.code === 'not-bought') return meError('This email has no paid 3D pass. Sign in with the email you paid with.', 'email');
    if (e?.reason === 'blocked') return meError('Your browser blocked the Google window. Allow pop-ups for this site and try again.');
    if (e?.reason === 'failed') return meError('Google did not sign you in. Please try again.');
    if (e?.expired) { meForm.sent = false; renderSignIn(); return meError('That code has run out. Ask for a new one.'); }
    return meError(e?.status === 429 && !e.message ? 'Too many tries. Please wait a minute.' : e?.message || 'That did not work. Please try again.', e?.field);
  };
  const ask = async btn => {
    const email = $('#me-form').email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return meError('Type the email you paid with.', 'email');
    meForm.email = email;
    btn.disabled = true;
    try {
      const r = await sendSignCode(email);
      meForm.sent = true;
      renderSignIn();
      $('#me-form').code.focus();
      toast(`Code sent to ${r.email}. It works for ${r.minutes} minutes.`);
    } catch (e) { btn.disabled = false; failed(e); }
  };
  document.addEventListener('submit', async ev => {
    if (ev.target.id !== 'me-form') return;
    ev.preventDefault();
    const form = ev.target, btn = $('#me-go');
    meError('');
    if (!meForm.sent || form.email.value.trim() !== meForm.email) { meForm.sent = false; return ask(btn); }
    const code = form.code.value.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(code)) return meError('Type the 6-digit code from the email.', 'code');
    btn.disabled = true;
    try { await signInWithCode(meForm.email, code); signedIn(); } catch (e) { btn.disabled = false; failed(e); }
  });
  document.addEventListener('click', async ev => {
    if (ev.target.closest('#me-resend')) { meError(''); return ask(ev.target.closest('#me-resend')); }
    if (ev.target.closest('#me-out')) { signOut(); toast('Signed out. Your passes are hidden on this device.'); return; }
    const g = ev.target.closest('#me-google');
    if (!g) return;
    meError('');
    g.disabled = true;
    try { await signInWithGoogle(); signedIn(); } catch (e) { failed(e); }
    g.disabled = false;
  });
}

// Signing in, until the passes are in: "Please wait" with the arena mark filling, a ring and a
// bar, and the percentage. The number follows the real steps (the sign-in checked, then each
// pass as it comes) and creeps on between them, so it never stalls; at the end it runs to 100%
// before the passes show. Drawn once and then only updated, however often the page renders.
const wait = { el: null, shown: 0, real: -1, from: 0, raf: 0, end: null, check: false };
function waitStep() {
  const m = me();
  if (wait.end) return { real: 100, cap: 100, text: 'Ready' };
  if (!m) return { real: 6, cap: 34, text: 'Checking your sign-in…' };
  const n = Math.max(meNews.total, 1), d = Math.min(meNews.done, n), each = 58 / n;
  return { real: 36 + d * each, cap: Math.min(36 + (d + 1) * each - 2, 96), text: 'Opening your 3D passes…' };
}
function drawWait(m) {
  const note = $('#passes-note');
  note.textContent = 'Please wait a moment while we get your passes ready.';
  if (m) note.insertAdjacentHTML('beforeend', ` <span class="me-line">Signed in as <b>${esc(m.email)}</b></span>`);
  if (wait.el?.isConnected) return;
  $('#passes-body').innerHTML = `<div class="me-wait panel-box" role="progressbar" aria-label="Opening your 3D passes" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
    <div class="me-wait-mark" aria-hidden="true">
      <svg class="me-wait-ring" viewBox="0 0 120 120"><circle class="me-wait-track" cx="60" cy="60" r="54"/><circle class="me-wait-arc" cx="60" cy="60" r="54" pathLength="100"/></svg>
      <svg class="me-wait-logo" viewBox="150 150 700 580"><defs><clipPath id="me-wait-clip"><rect class="me-wait-fill" x="150" y="150" width="700" height="580"/></clipPath></defs><path class="me-wait-tiers" d="${TIERS}"/><path class="me-wait-tiers is-lit" d="${TIERS}" clip-path="url(#me-wait-clip)"/><path class="me-wait-star" d="${STAR}"/></svg>
    </div>
    <p class="me-wait-pct" aria-hidden="true"><b>0</b><span>%</span></p>
    <h2 class="me-wait-h">Please wait</h2>
    <p class="me-wait-s">Checking your sign-in…</p>
    <div class="me-wait-bar" aria-hidden="true"><i></i></div>
  </div>`;
  wait.el = $('#passes-body .me-wait');
  wait.shown = 0; wait.real = -1; wait.end = null;
  cancelAnimationFrame(wait.raf);
  const still = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let last = -1, lastText = '';
  const tick = now => {
    const el = wait.el;
    if (!el?.isConnected) { wait.el = null; return; }
    const st = waitStep();
    if (st.real !== wait.real) { wait.real = st.real; wait.from = now; }
    // Between steps the number eases towards the next one without reaching it.
    const goal = st.real + (st.cap - st.real) * (1 - Math.exp(-(now - wait.from) / 2200));
    wait.shown = still ? Math.max(wait.shown, goal) : Math.max(wait.shown, wait.shown + (goal - wait.shown) * (wait.end ? 0.22 : 0.07));
    if (wait.end && wait.shown > 99.4) wait.shown = 100;
    const pct = Math.floor(wait.shown);
    el.style.setProperty('--p', wait.shown.toFixed(2));
    el.querySelector('.me-wait-fill').setAttribute('y', (720 - 5.5 * wait.shown).toFixed(1));
    if (pct !== last) { last = pct; el.querySelector('.me-wait-pct b').textContent = pct; el.setAttribute('aria-valuenow', pct); }
    if (st.text !== lastText) { lastText = st.text; el.querySelector('.me-wait-s').textContent = st.text; }
    if (wait.end && wait.shown >= 100) {
      const done = wait.end;
      wait.end = null;
      el.classList.add('is-done');
      setTimeout(() => { if (wait.el === el) wait.el = null; done(); }, still ? 0 : 320);
      return;
    }
    wait.raf = requestAnimationFrame(tick);
  };
  wait.raf = requestAnimationFrame(tick);
}
// The passes are in: the progress runs to 100%, then the page draws them.
function finishWait(check) {
  wait.check ||= check;
  if (wait.end) return;
  wait.end = () => { const c = wait.check; wait.check = false; renderPasses({ check: c, after: true }); };
}

export function renderPasses({ check = false, after = false } = {}) {
  const m = accountOn() ? me() : null;
  // Who is signed in, with the way out, under the note; shown only with the passes drawn.
  const meCard = $('#passes-me');
  if (meCard) meCard.hidden = true;
  if (accountOn()) {
    bindSignIn();
    if (!m && meNews.signing) { drawWait(null); return; }
    if (!m) { wait.el = null; wait.end = null; renderSignIn(); return; }
    // A pass paid since signing in, on another device, comes along.
    if (check) refreshMe();
  }
  const starts = p => { const e = eventMeta(p.eventId); return e ? startOf(e) : Infinity; };
  const past = p => !upcoming(eventMeta(p.eventId));
  const list = passes.all().filter(p => eventMeta(p.eventId) && (!m || isMine(m, p)))
    .sort((a, b) => past(a) - past(b) || (past(a) ? starts(b) - starts(a) : starts(a) - starts(b)));
  const open = list.filter(p => p.status !== 'rejected').length;
  // Just signed in: the email's passes are still on their way from the Worker.
  const coming = m && meNews.loading > 0 ? (m.ids || []).filter(id => !passes.get(id)).length : 0;
  if ((coming && !list.length) || (m && meNews.loading > 0 && wait.el?.isConnected)) { drawWait(m); return; }
  // The progress was showing: it runs to 100% first, then the passes come in.
  if (!after && wait.el?.isConnected) { finishWait(check); return; }
  $('#passes-note').textContent = list.length
    ? `${plural(list.length, 'pass', 'passes')} on this device${open < list.length ? `, ${open} open` : ''}. Each opens the seat views of its concert.`
    : m ? (freeOn() ? 'Free access is on for this email.' : 'No paid 3D pass for this email yet.') : 'Passes you unlock appear here, on the device you unlocked them on.';
  if (m && meCard) {
    meCard.innerHTML = `<span class="me-av" aria-hidden="true">${esc(m.email.trim().charAt(0))}</span><span class="me-id"><small>Signed in as</small><b title="${esc(m.email)}">${esc(m.email)}</b></span><button class="btn btn-line btn-sm me-out" type="button" id="me-out">${icon('i-logout')}<span>Sign out</span></button>`;
    meCard.hidden = false;
  }
  $('#passes-body').innerHTML = list.length
    ? `<div class="pass-grid${after ? ' is-arriving' : ''}">${list.map(p => passCard(p)).join('')}</div>`
    : m && freeOn() ? freePick()
    : `<div class="empty-state"><h3>No 3D passes yet.</h3><p>Pick your event and your seat, pay ${formatFee()}, and the view from your seat opens here.</p><div class="row-btns"><a class="btn btn-coral" href="#unlock">Unlock my seat view ${icon('i-arrow')}</a><a class="btn btn-line" href="#concerts">Find an event</a></div></div>`;
  fillSeatNames($('#passes-body'));
  // Ask the server how each check is going, once per visit to the page.
  if (check) list.forEach(p => refresh(p));
}

// Pass buttons work wherever a pass card is drawn: copy its link, make its story video, or
// take it off this device.
export function bindPassButtons() {
  document.addEventListener('change', ev => {
    const sw = ev.target.closest?.('[data-sn-toggle]');
    if (sw) toggleSeatName(sw);
  });
  document.addEventListener('submit', async ev => {
    const form = ev.target.closest('[data-otp-pass]');
    if (!form) return;
    ev.preventDefault();
    const p = passes.get(form.dataset.otpPass), code = form.code.value.replace(/\s+/g, '');
    if (!p) return;
    if (!/^\d{6}$/.test(code)) { toast('Type the 6-digit code from the email.'); form.code.focus(); return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      await useCode(p, code);
      toast('Your pass is open on this device.');
    } catch (e) {
      btn.disabled = false;
      toast(e.status === 429 ? 'Too many tries. Please wait a minute.' : e.message || 'That code did not work. Please try again.');
    }
  });
  document.addEventListener('click', async ev => {
    const send = ev.target.closest('[data-send-code]');
    if (send) {
      const p = passes.get(send.dataset.sendCode);
      if (!p) return;
      send.disabled = true;
      try {
        const r = await sendCode(p);
        if (r.open) { await refresh(p); toast('Your pass is open on this device.'); return; }
        toast(`Code sent to ${r.email}. It works for ${r.minutes} minutes.`);
        send.closest('form')?.code?.focus();
      } catch (e) {
        toast(e.message || 'The code could not be sent. Please try again.');
      }
      setTimeout(() => { send.disabled = false; }, 30000);
      return;
    }
    const copy = ev.target.closest('[data-copy-pass]');
    if (copy) {
      const link = passLink(passes.get(copy.dataset.copyPass) || {});
      if (link) copyText(link, 'Pass link copied. Open it on your other device.');
      return;
    }
    // The story video of the seat (story.js), for an Instagram or TikTok story.
    const story = ev.target.closest('[data-story-pass]');
    if (story) {
      import('./story.js').then(m => m.makeStory(passes.get(story.dataset.storyPass))).catch(() => toast('The story video could not start. Please try again.'));
      return;
    }
    // The bin opens a check on the card itself; only its Remove takes the pass off.
    const no = ev.target.closest('[data-remove-no]');
    if (no) { no.closest('.pass-confirm')?.remove(); return; }
    const yes = ev.target.closest('[data-remove-yes]');
    if (yes) {
      passes.remove(yes.dataset.removeYes);
      toast('Removed from this device. Open its pass link to bring it back.');
      return;
    }
    const rm = ev.target.closest('[data-remove-pass]');
    if (!rm) return;
    const card = rm.closest('.pass');
    if (!card || card.querySelector('.pass-confirm')) return;
    const id = rm.dataset.removePass, p = passes.get(id), e = p && eventMeta(p.eventId);
    card.insertAdjacentHTML('beforeend', `<div class="pass-confirm" role="alertdialog" aria-labelledby="pc-${esc(id)}">
        <div class="pass-confirm-box">
          <span class="pass-confirm-ico">${icon('i-trash')}</span>
          <h4 id="pc-${esc(id)}">Remove this pass?</h4>
          <p>${e ? `Your 3D pass for ${esc(e.title)} will be removed from this device.` : 'This pass will be removed from this device.'} You can bring it back with the link in your pass email.</p>
          <div class="pass-confirm-btns"><button class="btn btn-line btn-sm" type="button" data-remove-no>Cancel</button><button class="btn btn-sm pass-confirm-yes" type="button" data-remove-yes="${esc(id)}">Remove</button></div>
        </div>
      </div>`);
    card.querySelector('[data-remove-no]')?.focus();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') document.querySelectorAll('.pass-confirm').forEach(x => x.remove());
  });
}

export function navCount() {
  const m = accountOn() ? me() : null;
  const n = accountOn() && !m ? 0 : passes.all().filter(p => p.status !== 'rejected' && eventMeta(p.eventId) && (!m || isMine(m, p))).length;
  $$('[data-count="passes"]').forEach(b => { b.hidden = !n; b.textContent = n; });
}

// ---------------------------------------------------------------- questions

export function renderFaq() {
  $('#faq-list').innerHTML = faqHtml(FAQ_FANS);
}
