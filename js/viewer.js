// The 3D seat view. Everyone can look round a concert's venue from above, filter it by
// category and see where each sits. Sitting in a seat and looking at the stage takes a
// 3D pass for that concert (passes.js); the demo venues are open to all.
//
// Routes: #seats-<event>, #seats-<event>--<category>, #seats-<event>@<seat> (a seat a friend
// shared), #demo-<layout>, and #tour-<pass>: an approved fan's seat tour, in three steps.
//
// The tour: (1) the whole venue, where only the fan's own category can be picked; (2) that
// category up close, where only the seat on their e-ticket can be picked; (3) the view from
// that seat. Then a photo or video of that view (capture.js), or the whole venue again.
import { formatFee, PLUS_FEE, UPGRADE_FEE } from './rules.js';
import { getEvent, typeOf, advancedOf } from './events.js';
import { crowdSeats, formatRpShort, REAL_KEYS } from './layouts.js';
import { whenOf, isOver } from './when.js';
import { buyLink, activePass, openPass, passes, canView, plusPass, plusOnSale, upgradable, toggleSeat, STATUS, refresh } from './passes.js';
import { placeSeat, cleanNumbering, isDefault, numberingOf, numberingSource } from './seatflip.js';
import { matchSeat, parseLabel } from './ticket.js';
import { lang } from './i18n.js';
import { $, esc, icon, state, QUALITY, spotStats, rowSeat, share, toast } from './ui.js';
import { plusList, plusKind } from './plusfeatures.js';
import { bindPack, closePack, syncPack } from './packpanel.js';
import { addCompare, autoPlaySet, bindAccess, bindCompare, bindEye, bindSetlist, bindShow, closeAccess, closeEye, closeSetlist, paintAccess, compareIds, paintCompare, placeDrops, setCompare, showModeFor, stopPreview } from './seatplus.js';
import { pairOf } from './compare.js';
import { bindFind, syncFind } from './findfriend.js';
import { startIntro, endIntro } from './coach.js';
import { bindChat, closeChat, syncChat, openChat } from './chat.js';
import { loadMates, matesBlock, bindMates, mateTags, resetMates, mates, startMatesLive, fanCardHtml, fillMatesList } from './fans.js';

const FOCUS_NAME = { concert: 'stage', cinema: 'screen', combat: 'octagon', stadium: 'centre spot' };
const out = icon('i-out');

// three.js and the viewer (about 700 KB) load only when a view needs them. A failed load
// is tried again next time.
let scene3d = null;
export const loadScene3d = () => (scene3d ||= import('./scene3d.js').catch(err => { scene3d = null; throw err; }));
// Names fans put on their seats (js/seatnames3d.js): a small chunk, asked for once the 3D is open.
let names = null;
function startNames(venue) {
  if (venue.meta.demo) return;
  import('./seatnames3d.js').then(m => {
    names = m;
    if (state.venue !== venue || !state.scene?.venue) return;
    m.openNames(state.scene, {
      eventId: venue.eventId, title: venue.meta.title, store: state.store, stage: $('#stage'),
      own: () => { const s = ownSeat(); return s ? { seat: s, cat: venue.catById[s.cat]?.name || '' } : null; },
    });
  }).catch(() => {});
}

const seatOf = id => { const v = state.venue, i = v?.seatById.get(id); return i === undefined ? null : v.seats[i]; };
const pass = () => (state.venue && !state.venue.meta.demo ? activePass(state.venue.eventId) : null);
const tourPass = () => (state.tour ? passes.get(state.tour.id) : null);
// The seat on the e-ticket, and where it is in the model when the venue numbers its rows or
// seats another way, or the fan pointed at it themselves (seatflip.js): the tour shows the
// second and names the first.
// A pass with the seat typed from the ticket (js/ticket.js) finds it in the model from that, so
// a venue drawn again later still seats it right; it names it as typed (mineText).
const passSeat = p => (p?.ticket && state.venue ? matchSeat(state.venue, p.cat, parseLabel(p.ticket)) : null) || seatOf(p?.seat);
const ticketSeat = () => passSeat(tourPass());
const mineText = s => tourPass()?.ticket || seatText(s);
const tourSeat = () => placeSeat(state.venue, ticketSeat(), numberingOf(state.venue, tourPass()));
// The fan's own seat outside the tour, with a confirmed pass of this concert: always A in Compare.
const ownSeat = () => {
  const p = state.tour ? tourPass() : pass();
  if (p?.status !== 'confirmed') return null;
  const s = placeSeat(state.venue, passSeat(p), numberingOf(state.venue, p)) || null;
  state.ownSeat = s?.id || '';
  return s;
};
// Run once the camera is back over the venue (setMode).
let onOverview = null;
// Seats drawn in coral: the fan's own seat once the tour shows their category, and a seat a
// friend sent.
const markedIds = () => [
  ...(state.tour ? (state.tour.step >= 2 && tourSeat() ? [tourSeat().id] : []) : pass()?.status === 'confirmed' ? pass()?.seats || [] : []),
  ...(state.shared ? [state.shared] : []),
  ...compareIds(),
];
// The paid pass whose seat mates the view shows: the tour's, or the concert's open pass.
const matesPass = () => {
  const p = state.tour ? tourPass() : pass();
  return p?.status === 'confirmed' ? p : null;
};
// The seat mates' tags over their seats, set again only when they change.
let tagKey = '';
const dataIds = new WeakMap();
let dataSeq = 0;
const dataId = d => (d ? (dataIds.get(d) || (dataIds.set(d, ++dataSeq), dataSeq)) : 0);
function paintTags() {
  paintFocus();
  const sc = state.scene, p = matesPass();
  if (!sc?.scene || !sc.venue) return;
  paintHere();
  // A cheap key (the list the Worker sent, by identity, and where the fan sits), so a full
  // venue's thousands of markers are not listed again on every repaint of the panel.
  const own = p ? (state.tour ? tourSeat()?.id : p.seats?.[0] || p.seat) : '';
  const t = state.tour;
  const key = `${state.venue?.eventId}|${p?.id || ''}|${own}|${dataId(mates.data)}|${mates.passId}|${t?.fan?.seat || ''}|${t?.fanBlock || ''}`;
  if (key === tagKey) return;
  if (!t?.fan) sc.clearPerson?.();
  tagKey = key;
  // One pin over each block with fans showing their Instagram (orange and locked for other
  // categories), and one glowing marker over the seat of a fan picked from the list.
  sc.setBlockPins(p && !t?.fan ? blockPins(p) : []);
  // The fan picked lights up in the crowd: no marker over them.
  sc.setFans([]);
}
// Who is in the live chat now (js/chat.js, worker/chat.mjs): a dot over each of their seats,
// in their category's colour; not over the fan's own. Kept, so a venue built later gets them too.
// Each new message rises over its sender's seat as a bubble (Organoo, 31 Dec 2026).
let hereList = [], hereKey = '', hereScene = null;
const mySeat = () => { const p = matesPass(); return p ? (state.tour ? tourSeat()?.id : p.seats?.[0] || p.seat) : ''; };
function paintHere() {
  const sc = state.scene;
  if (!sc?.scene || !sc.venue) return;
  const me = mySeat(), list = hereList.filter(f => f.seat !== me);
  const key = `${state.venue?.eventId}|${me}|${list.map(f => f.seat).join(',')}`;
  if (key === hereKey && sc === hereScene) return;
  hereKey = key;
  hereScene = sc;
  sc.setHere?.(list.map(f => ({ seat: f.seat, color: chatChip(f.cat, f.seat).color })));
}
function chatHere(list) {
  hereList = Array.isArray(list) ? list : [];
  hereKey = '';
  paintHere();
}
function chatBubble(m) {
  const sc = state.scene;
  // From the fan's own seat their own words would sit on the camera.
  if (!sc?.chatBubble || (m.mine && sc.mode === 'seat')) return;
  const c = chatChip(m.cat, m.seat);
  sc.chatBubble(m.seat, `<b>${esc(m.name || 'Fan')}</b><span>${esc(m.text)}</span>`, { color: c.color });
}
// The tag on a chat message: the sender's category, in its colour, and their section.
const chatChip = (cat, seat) => {
  const c = state.venue?.catById?.[cat], s = seatOf(seat);
  const where = s ? (s.standing ? s.secName : `Sec ${secCode(s)}`) : '';
  return { label: [c?.name, where].filter(Boolean).join(' · '), color: c?.color || '#f4f0ee' };
};
const secCode = s => (s.tag || s.sec).replace(/^(RS|CS)-/, '$1 ').replace(/^VIP-/, 'VIP ').replace(/^FA-/, 'FA ').replace(/^Z(?=\d)/, '');
function blockPins(p) {
  const d = mates.data;
  if (!d) return [];
  const by = new Map();
  const add = (seat, locked, n = 1) => {
    const s = seatOf(seat);
    if (!s) return;
    const k = s.sec;
    const pin = by.get(k) || { sec: k, code: secCode(s), label: s.secName, cat: s.cat, seat: s.id, locked, count: 0, on: state.tour?.fanBlock === k };
    pin.count += n;
    by.set(k, pin);
  };
  for (const f of d.fans || []) add(f.seat, false);
  // Other categories come as one count per block.
  for (const f of d.others || []) add(f.seat, true, f.n || 1);
  return [...by.values()];
}
function paintMates() {
  syncChat();
  syncDm();
  syncPack();
  const p = matesPass();
  if (p) {
    loadMates(p, paintViewer);
    // New or deleted profiles arrive by themselves: the tags at once, the panel too unless
    // the fan is typing in it.
    // While a form for the fan's Instagram is open, only the tags, so what they type stays put.
    startMatesLive(matesPass, () => { if (mates.editing || $('[data-mates-form]')) paintTags(); else paintViewer(); });
  }
  paintTags();
}

// A tap on a seat mate's tag (or their name in the list): their card, not Instagram yet.
// A tap on a fan in the list: the concert stays as it is, the whole picture turns grey, and
// that one fan lights up green with their name and seat over them. From the seat the view
// turns towards them; from above it flies close to them. Then their card.
const fanTag = (f, s) => ({ name: f.name || '', sub: s.standing ? s.secName : `${secCode(s)} · Row ${s.rowName || s.row} · Seat ${s.num}` });
function showFanOnMap(f) {
  const s = seatOf(f.seat), sc = state.scene, t = state.tour;
  if (!s || !t || !sc) return;
  t.fan = f;
  const card = () => { if (state.tour?.fan === f) openFanCard(f); };
  if (sc.mode === 'seat') {
    closeFanCard();
    t.fanBlock = null;
    sc.focusPerson(s, fanTag(f, s));
    sc.lookToward(s);
    paintTags();
    paintTour();
    card();
    return;
  }
  lookAtBlock(s, card, f);
}
// A friend tapped in Find friends (js/findfriend.js): the same look as a seat mate's, the
// picture grey and them green with their name and seat. With their Instagram when they show it
// to this fan (a seat mate in the same category, js/fans.js), else their name card alone.
function focusFriend(fr) {
  const s = seatOf(fr.id);
  if (!s || !state.tour) return false;
  const mate = (mates.data?.fans || []).find(x => x.seat === fr.id && !x.mine && x.instagram);
  showFanOnMap(mate ? { ...mate, avatar: fr.avatar } : { seat: fr.id, cat: s.cat, name: fr.name, avatar: fr.avatar, sameCat: fr.sameCat });
  return true;
}
// ---------------------------------------------------------------- messages between fans
//
// js/dm.js, loaded only once a paid pass is in the tour and messages are on (PayStore): the
// Messages button in the seat tools, its red count, and "Send a message" on a fan's card.
let dmMod = null;
const dmOpts = { pass: () => matesPass() };
const dmOn = () => { const p = matesPass(); return !!(p && p.status === 'confirmed' && p.route === 'paid' && p.token && state.store?.dmTicket && state.tour); };
const loadDm = () => (dmMod ||= import('./dm.js').catch(() => { dmMod = null; return null; }));
function syncDm() {
  const btn = $('#dm-btn'), on = dmOn();
  if (btn) btn.hidden = !on;
  if (on) loadDm().then(m => m?.syncDm(dmOpts));
  else if (dmMod) dmMod.then(m => m?.closeDm());
}
// Only a fan of the same category as this paid pass, never their own card.
function canDm(f) {
  const p = matesPass();
  return !!(dmOn() && f && !f.mine && !f.locked && f.seat && f.cat === p.cat && f.seat !== p.seat);
}
// The avatar's number from its picture's address (js/seatname.js avatarSrc), for the message.
const avatarNoOf = f => Number(/a(\d+)\.webp/.exec(String(f?.avatar || ''))?.[1]) || 1;

// While a fan is lit up the screen is theirs: the panels and buttons step aside and their
// card sits at the bottom as the one thing to read and tap (css: .stage.is-fanfocus).
function paintFocus() {
  $('#stage')?.classList.toggle('is-fanfocus', !!state.tour?.fan);
}
// Back from a fan to the view from the seat, in colour again.
function clearFan() {
  const t = state.tour, sc = state.scene;
  if (!t) return;
  t.fan = null;
  closeFanCard();
  sc?.lookAhead();
  paintTags();
  paintTour();
}
// A tap on a block's pin: up over that block, and the panel lists its fans.
function showBlock(sec) {
  const s = state.venue?.seats.find(x => x.sec === sec);
  if (!s || !state.tour) return;
  state.tour.fan = null;
  lookAtBlock(s);
}
function lookAtBlock(s, done, person = null) {
  const sc = state.scene;
  if (!sc) return;
  closeFanCard();
  state.tour.fanBlock = s.sec;
  state.tour.mini = false;
  paintTags();
  paintTour();
  const go = () => {
    if (!person) { sc.setCrowd(false); return sc.frameCategory(s.cat, { sec: s.sec, seat: s, done }); }
    sc.setCrowd(true);
    sc.focusPerson(s, fanTag(person, s));
    sc.lookAtPerson(s, { done });
  };
  if (sc.mode === 'overview' && !sc.anim) go();
  else { state.tour.afterOverview = go; if (sc.mode === 'seat') sc.backToOverview(); }
}

function openFanCard(f) {
  const v = state.venue, s = seatOf(f.seat), box = $('#fan-card');
  if (!v || !box) return;
  box.classList.toggle('is-sheet', !f.locked && state.tour?.fan === f);
  box.innerHTML = fanCardHtml(f, { cat: v.catById[f.cat]?.name || '', seat: s ? seatText(s) : '', unlock: `#buy-${v.eventId}`, fee: formatFee(), dm: canDm(f) });
  box.hidden = false;
  box.querySelector('.fan-card-in')?.focus?.();
  // Their real Instagram picture over the first letter, once it arrives.
  const p = matesPass();
  if (!f.locked && f.instagram && p && state.store?.fanPic) {
    state.store.fanPic(p, f.instagram).then(src => {
      const av = box.querySelector('.fan-card-av');
      if (!src || !av || box.hidden || !box.contains(av)) { if (src) URL.revokeObjectURL(src); return; }
      const img = new Image();
      img.alt = '';
      img.onload = () => { av.classList.add('has-pic'); };
      img.src = src;
      av.append(img);
    });
  }
}
function closeFanCard() {
  const box = $('#fan-card');
  if (box) { box.hidden = true; box.innerHTML = ''; }
}
const seatText = s => (s.standing ? `${s.secName}, standing` : `${s.secName} · Row ${s.rowName || s.row} · Seat ${s.num}`);
const priceText = c => (c.price == null ? c.note || 'On tiket.com' : formatRpShort(c.price));

// ---------------------------------------------------------------- open a venue

export async function openViewer(id, { cat, seat, back, tour } = {}) {
  const venue = getEvent(id);
  // A tour opens only on a pass the Worker has just said is paid (passes.js).
  if (tour && passes.get(tour)?.status === 'verifying') await refresh(passes.get(tour));
  // Compare opened from the tour keeps the tour as the way back: the arrow at the top (and closing
  // the tray, bindCompare below) return to the fan's seat view, not to the view over the venue
  // with the rail and the categories, nor to the concert's page.
  if (tour || passes.get(cmpFrom)?.eventId !== id) cmpFrom = null;
  $('#seats-back').href = tour ? '#passes' : cmpFrom ? `#tour-${cmpFrom}` : back || (venue.meta.demo ? '#partner-demo' : `#event-${id}`);
  // One seat a friend sent, or two to compare (seat~seat).
  const pair = tour ? [] : pairOf(seat).filter(id => venue.seatById.has(id));
  state.shared = pair.length === 1 ? pair[0] : null;
  if (state.venue?.eventId !== id) { state.compare = []; closeAccess(); }
  if (pair.length === 2) setCompare(pair);
  const p = tour ? passes.get(tour) : null;
  // A pass with the seat typed from the ticket finds it from that (passSeat), even after the venue
  // was drawn again and its old seat id is gone.
  state.tour = p && p.status === 'confirmed' && p.eventId === id && (p.ticket || venue.seatById.has(p.seat)) ? { id: p.id, step: 1 } : null;
  if (state.tour) cat = null;
  closePeek();
  if (state.venue?.eventId === id && state.scene) {
    // Back into the tour (from Compare too): the tray goes, so the tour's panel shows again.
    if (state.tour) { state.compare = []; paintCompare(); startTour(); arriveTour(); return; }
    state.filter = venue.catById[cat] ? cat : null;
    state.scene.setFilter(state.filter);
    // Back from the tour, which emptied the stands: the crowd as the fan had it.
    state.scene.setCrowd(state.crowd);
    paintViewer();
    const go = seatOf(sitNext);
    sitNext = null;
    const after = () => {
      if (go && canView(venue)) state.scene.flyToSeat(go);
      else if (go) peek(go);
      else showShared();
    };
    // From the tour's seat straight to Compare: up over the venue first, so the tray and the
    // seat's card sit over the map and not over a view from a seat the fan has left.
    if (state.scene.mode !== 'overview') { onOverview = after; state.scene.backToOverview(); } else after();
    paintCompare();
    syncCompareBtn();
    return;
  }
  const loading = $('#loading');
  loading.classList.remove('gone');
  $('#loading-text').textContent = `Preparing ${venue.place.name}`;
  state.venue = venue;
  state.filter = venue.catById[cat] ? cat : null;
  state.viewing = null;
  if (!state.scene) {
    let SeatScene;
    try { ({ SeatScene } = await loadScene3d()); } catch {
      $('#loading-text').textContent = 'The 3D view could not load. Check your connection and try again.';
      return;
    }
    if (state.venue !== venue || state.view !== 'seats') return;
    state.scene ||= new SeatScene($('#app-canvas'), {
      quality: QUALITY,
      onHover: showTooltip,
      onSelect: pickSeat,
      onMode: setMode,
      onFan: f => (state.tour && !f.locked ? showFanOnMap(f) : openFanCard(f)),
      onPin: pin => (pin.locked ? openFanCard({ locked: true, cat: pin.cat, seat: pin.seat }) : showBlock(pin.sec)),
      onArrive: (s, dist) => {
        chatAfterLanding();
        $('#sc-dist').textContent = `${Math.round(dist)} m to the ${(state.venue.ring === 'ropes' ? 'ring' : state.venue.court ? 'court' : FOCUS_NAME[state.venue.show ? 'concert' : state.venue.kind])} · eye height ${(s.y + (s.standing ? 1.62 : 1.2)).toFixed(1)} m${s.standing ? ' · free standing: stand anywhere on the floor' : ''}`;
      },
    });
  }
  // Let the loading screen paint before the heavy build.
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  if (state.venue !== venue || state.view !== 'seats' || !state.scene) return;
  // The crowd is atmosphere, the same for every visitor. Nobody sits in the fan's own seats.
  const crowd = crowdSeats(venue);
  markedIds().forEach(s => crowd.delete(s));
  tagKey = '';
  if (!(await state.scene.load(venue, crowd))) return;
  if (state.venue !== venue || state.view !== 'seats') return;
  state.scene.setCrowd(state.crowd);
  state.scene.setLabels(state.labels);
  if (state.filter) state.scene.setFilter(state.filter);
  paintViewer();
  setMode('overview');
  loading.classList.add('gone');
  startAdvanced();
  startNames(venue);
  if (state.tour) { startTour(); arriveTour(); }
  showShared();
  paintCompare();
  syncCompareBtn();
}

// Advanced 3D (a show that offers it, meta.advanced): real, animated people round the seat
// and the show's lighting (scene3d.js setAdvanced). Always on for such a show, on every
// device: there is no Lite / Advanced choice.
function startAdvanced() {
  state.advanced = advancedOf(state.venue?.meta) && !!state.scene;
  if (state.advanced) state.scene.setAdvanced(true);
}

// Drop the scene when leaving the viewer: it is heavy.
export function closeViewer() {
  endIntro();
  state.tour = null;
  state.compare = [];
  paintCompare();
  closeAccess();
  closeSetlist();
  closePack();
  closeEye();
  stopPreview();
  document.body.classList.remove('in-tour');
  syncCapture();
  resetMates();
  closeChat();
  closeFanCard();
  paintFocus();
  import('./capture.js').then(m => m.stopCapture());
  names?.closeNames();
  tagKey = '';
  if (!state.scene) return;
  state.scene.dispose();
  state.scene = null;
  state.venue = null;
  state.peek = null;
}

// A seat from a friend's link: fly there with a pass, else show it on the map.
function showShared() {
  const s = seatOf(state.shared);
  if (!s || !state.scene) return;
  if (canView(state.venue)) state.scene.flyToSeat(s);
  else peek(s);
}

// ---------------------------------------------------------------- panels

// A demo's second button: the list of events like it (a pitch shows the matches, a studio the
// films), never "concerts" under a football ground.
const SEE_MORE = { concert: ['#concerts', 'See concerts'], sport: ['#events-sports', 'See matches'], cinema: ['#events-cinema', 'See films'] };
const seeMore = v => { const [href, label] = SEE_MORE[plusKind(v)]; return `<a class="btn btn-line btn-sm" href="${href}">${label}</a>`; };

// Everything round the 3D that depends on the pass: the chip, the side panel, the
// category pills and the coral seats. Called again when a pass changes.
export function paintViewer() {
  const v = state.venue;
  if (!v) return;
  const e = v.meta, p = pass(), open = canView(v), w = e.demo ? null : whenOf(e);
  $('#ev-label').textContent = e.demo ? 'Demo venue' : ({ cinema: 'Cinema', football: 'Football', sport: 'Sport', combat: 'Fight night', theatre: 'Theatre' }[typeOf(e)] || 'Concert');
  $('#ev-title').textContent = e.title;
  $('#ev-when').innerHTML = e.demo ? esc(e.subtitle) : `${esc(w.date)} · ${w.time ? esc(w.time) : 'time TBA'}${w.local ? `<small>${esc(w.local)}</small>` : ''}`;
  $('#ev-venue').textContent = v.event.venue;
  $('#app-chip').innerHTML = e.demo ? `${icon('i-eye')}<span>Demo venue · sample prices</span>`
    : state.tour ? `${icon('i-eye')}<span>Your seat tour · ${esc(v.catById[tourPass()?.cat]?.name || '')}</span>`
      : p?.status === 'confirmed' && p.plan === 'plus' ? `${icon('i-eye')}<span>3D Pass Plus</span>`
      : p ? `${icon(p.status === 'confirmed' ? 'i-eye' : 'i-lock')}<span>3D pass · ${STATUS[p.status].label}</span>`
        : `${icon('i-lock')}<span>View from above · seat views locked</span>`;
  $('#app-chip').className = `app-chip${open || state.tour ? ' is-open' : ''}`;
  document.body.classList.toggle('in-tour', !!state.tour);
  $('#ig-chip').hidden = true;
  $('#seat-chip').hidden = !state.tour;
  if (!state.tour) { const ig = $('#ig-panel'); if (ig) { ig.hidden = true; ig.innerHTML = ''; } $('#stage').classList.remove('ig-open'); }
  $('#app-side').classList.remove('is-mini');
  if (state.tour) { paintTour(); return; }
  $('#app-side').innerHTML = e.demo ? `
      <p class="eyebrow">Demo venue</p>
      <h2>Sit anywhere</h2>
      <p>Click any seat to sit down, drag to look round, scroll to zoom. ${esc(e.blurb)}</p>
      <div class="row-btns"><a class="btn btn-coral btn-sm" href="#partner-contact">Book a demo</a>${seeMore(v)}</div>`
    : p?.status === 'confirmed' && p.plan === 'plus' ? `
      <p class="eyebrow">Your 3D Pass Plus</p>
      <h2>Your seat is ready</h2>
      <p>Take the tour to the view from your seat, with ${plusList(v)}.</p>
      <div class="row-btns"><a class="btn btn-coral btn-sm" href="#tour-${esc(p.id)}">Open my seat view ${icon('i-arrow')}</a></div>
      ${matesBlock(p, { cats: v.catById })}`
    : p?.status === 'confirmed' ? `
      <p class="eyebrow">Your 3D pass</p>
      <h2>Your seat is ready</h2>
      <p>Your pass is paid and open. Take the tour from the whole venue to your category, then to the view from your seat.</p>
      <div class="row-btns"><a class="btn btn-coral btn-sm" href="#tour-${esc(p.id)}">Open my seat view ${icon('i-arrow')}</a></div>
      ${upgradeBlock(e)}
      ${matesBlock(p, { cats: v.catById })}`
      : p?.status === 'verifying' ? `
      <p class="eyebrow">${icon('i-clock')}Checking your pass</p>
      <h2>One moment</h2>
      <p>${esc(STATUS.verifying.note)}</p>
      <div class="row-btns"><a class="btn btn-line btn-sm" href="#passes">My 3D passes</a></div>`
      : p?.status === 'device' ? `
      <p class="eyebrow">${icon('i-lock')}Open on 2 other devices</p>
      <h2>Open it on this device</h2>
      <p>${esc(STATUS.device.note)}</p>
      <div class="row-btns"><a class="btn btn-coral btn-sm" href="#passes">Get the code ${icon('i-arrow')}</a></div>`
      : p?.status === 'checking' ? `
      <p class="eyebrow">${icon('i-clock')}Waiting for payment</p>
      <h2>Almost there</h2>
      <p>Your seat view opens as soon as the payment goes through. Look round from above until then.</p>
      <div class="row-btns"><a class="btn btn-line btn-sm" href="#passes">My 3D passes</a></div>`
      : `
      <p class="eyebrow">${icon('i-lock')}Seat views locked</p>
      <h2>Look round, then sit down</h2>
      <p>Anyone can look round from above. The view from your own seat opens with a 3D pass: fill in your seat, your name and your email, and pay ${formatFee()}.</p>
      <div class="row-btns"><a class="btn btn-coral btn-sm" href="#buy-${e.id}">Unlock · ${formatFee()} ${icon('i-arrow')}</a>${buyLink(e, `Tickets ${out}`, 'btn btn-line btn-sm')}</div>
      ${plusOnSale() ? `<p class="plus-note">${icon('i-eye')}<span>Still choosing? <a class="u" href="#plus-${e.id}">3D Pass Plus</a> adds ${plusList(v)} for ${formatFee(PLUS_FEE)}.</span></p>` : ''}
      ${dock()}`;
  // On a phone the locked view is laid out like the tour: Directions and the setlist in the
  // row at the foot of the panel, the rail only Crowd and Chat (css/mobile.css).
  syncDock();
  renderCats();
  state.scene?.setMine(markedIds());
  if (state.viewing) fillSeatCard(state.viewing);
  paintMates();
}

function renderCats() {
  const v = state.venue, own = tourPass()?.cat;
  $('#cats').innerHTML = v.categories.map(c => `
    <button class="cat-pill${own && c.id !== own ? ' is-off' : ''}${own === c.id ? ' is-own' : ''}" type="button" data-cat="${c.id}" aria-pressed="${state.filter === c.id}"${own && c.id !== own ? ' aria-disabled="true"' : ''}>
      <b><i class="cat-dot" style="background:${esc(c.color)}"></i>${esc(c.name)}</b><span>${esc(priceText(c))}</span>
    </button>`).join('');
}

function setMode(mode, seat) {
  if (state.tour) {
    if (mode === 'turning' || mode === 'seat') state.scene?.setCrowd(state.crowd);
    if (mode === 'seat') { state.tour.step = 3; state.tour.picking = false; state.tour.fan = null; state.tour.fanBlock = null; paintTags(); paintTour(); }
    // Up over the venue to show a block's fans: the panel stays on the list.
    if (mode === 'overview' && state.tour.fanBlock) {
      state.scene?.setCrowd(false);
      const go = state.tour.afterOverview;
      state.tour.afterOverview = null;
      go?.();
    }
    else if (mode === 'overview' && state.tour.step === 3) {
      state.tour.step = 2;
      state.tour.framed = true;
      state.scene?.setCrowd(false);
      if (state.tour.picking) frameBlock();
      paintTour();
    }
  }
  const inSeat = mode !== 'overview';
  if (inSeat) closePeek();
  $('#stage').classList.toggle('is-seat', inSeat);
  $('#tooltip').hidden = true;
  if (seat) { state.viewing = seat; fillSeatCard(seat); $('#sc-dist').textContent = 'Walking to the seat'; }
  if (mode === 'overview') state.viewing = null;
  $('#seatcard').hidden = !!state.tour || !(mode === 'turning' || mode === 'seat' || (mode === 'overview' && state.peek));
  $('#pov-hint').hidden = mode !== 'seat';
  // Zoom above the venue too, not only in the seat: hidden only while the camera travels.
  $('#zoom').hidden = mode !== 'seat' && mode !== 'overview';
  showModeFor(mode);
  names?.namesMode(mode, seat);
  syncFind();
  syncPack();
  paintAccess({ tourSeat });
  if (mode === 'overview' && onOverview) { const go = onOverview; onOverview = null; go(); }
  // Show mode or the camera, asked for before the seat: once there.
  if (mode === 'seat' && state.tour?.after) {
    const after = state.tour.after;
    state.tour.after = null;
    if (after === 'capture') capture();
    if (after === 'show' && $('#show-panel')?.hidden) $('#show-btn')?.click();
  }
}

// A paid seat pass of this concert, on its way to Plus, for the difference.
function upgradeBlock(e) {
  const up = upgradable(e.id);
  return up && !isOver(e) ? `<div class="plus-up">
      <p><b>More from your seat</b><span>Upgrade to 3D Pass Plus for ${plusList(state.venue)}. You pay only the difference.</span></p>
      <a class="btn btn-line btn-sm" href="#upgrade-${esc(up.id)}">Upgrade · ${formatFee(UPGRADE_FEE)} ${icon('i-arrow')}</a></div>` : '';
}

// A click on a seat: sit down, or (without a pass) see what the seat is and how to unlock.
function pickSeat(seat) {
  if (state.tour) { tourPick(seat); return; }
  if (canView(state.venue)) { state.scene.flyToSeat(seat); return; }
  peek(seat);
}

function peek(seat) {
  state.peek = seat;
  $('#stage').classList.add('is-peek');
  fillSeatCard(seat);
  $('#seatcard').hidden = false;
  state.scene?.setMine([...markedIds(), seat.id]);
}

function closePeek() {
  if (!state.peek) return;
  state.peek = null;
  queueMicrotask(() => paintAccess({ tourSeat }));
  $('#stage').classList.remove('is-peek');
  if (state.scene?.mode === 'overview') $('#seatcard').hidden = true;
  state.scene?.setMine(markedIds());
}

// A seat into Compare from its card. With a pass of this concert the fan's own seat is A and
// stays A: the tapped seat becomes B (or replaces B). Once there are two the card steps aside,
// so the tray (top right on a computer, the top on a phone) is what the fan reads next.
function addToCompare(s) {
  const mine = ownSeat(), ids = compareIds();
  if (mine && s.id !== mine.id && (!ids.length || ids[0] === mine.id)) state.compare = [mine.id];
  addCompare(s, () => {
    if (compareIds().length === 2) { closePeek(); if (state.scene?.mode === 'seat') state.scene.backToOverview(); }
    else if (state.viewing || state.peek) fillSeatCard(s);
    state.scene?.setMine([...markedIds(), ...(state.peek ? [state.peek.id] : [])]);
  });
  syncCompareBtn();
}
const cmpLabel = seat => {
  const ids = compareIds(), mine = ownSeat();
  if (ids.includes(seat.id)) return `In Compare as ${'AB'[ids.indexOf(seat.id)]}`;
  if (mine && seat.id !== mine.id && (!ids.length || ids[0] === mine.id)) return 'Compare with my seat';
  return ids.length === 1 ? 'Compare with A' : 'Compare';
};

function fillSeatCard(seat) {
  queueMicrotask(() => paintAccess({ tourSeat }));
  const v = state.venue, e = v.meta, cat = v.catById[seat.cat], p = pass();
  const locked = !canView(v), mine = !!p?.seats?.includes(seat.id), friend = seat.id === state.shared;
  $('#sc-section').textContent = seat.secName;
  $('#sc-cat').textContent = cat.name;
  $('#sc-sec').textContent = seat.sec;
  const [[rowLabel, row], [numLabel, num]] = spotStats(seat);
  $('#sc-row').textContent = row;
  $('#sc-row').previousElementSibling.textContent = rowLabel;
  $('#sc-num').textContent = num;
  $('#sc-num').previousElementSibling.textContent = numLabel;
  $('#sc-price').textContent = priceText(cat);
  $('#sc-price').classList.toggle('sc-na', cat.price == null);
  const st = $('#sc-status');
  // A demo's seat from a link is just a demo seat: nobody's friend sits in a demo venue.
  const pal = friend && !e.demo;
  st.textContent = mine ? 'Your seat' : pal ? 'Friend’s seat' : locked ? 'Seat view locked' : e.demo ? 'Demo' : 'Seat view';
  st.className = `sc-status${mine || pal ? ' is-mine' : locked ? ' is-locked' : ''}`;
  $('#sc-close').hidden = !locked;
  if (locked) {
    $('#sc-dist').textContent = friend ? `Your friend sits here. Unlock a seat near them for ${formatFee()} to see their view.`
      : `Have a ticket here? Unlock the view from your seat for ${formatFee()}.`;
    const up = !isOver(e) ? upgradable(e.id) : null;
    $('#sc-actions').innerHTML = p?.status === 'confirmed'
      ? `<a class="btn btn-coral" href="#tour-${esc(p.id)}">Open my seat view ${icon('i-arrow')}</a>${up ? `<a class="btn btn-line" href="#upgrade-${esc(up.id)}">Upgrade to Plus · ${formatFee(UPGRADE_FEE)}</a>` : ''}`
      : p?.status === 'checking' ? `<a class="btn btn-line" href="#passes">${icon('i-clock')}Waiting for payment</a>`
        : `<a class="btn btn-coral" href="#buy-${e.id}">Unlock seat view · ${formatFee()} ${icon('i-arrow')}</a>${buyLink(e, `Tickets ${out}`, 'btn btn-line')}`;
    if (p?.status === 'confirmed') $('#sc-dist').textContent = mine ? 'Your own seat.' : 'Your pass opens your own seat.';
    return;
  }
  $('#sc-actions').innerHTML = `
    <button class="btn btn-line" type="button" data-act="back">${icon('i-back')}Back to the map</button>
    ${p ? `<button class="btn ${mine ? 'btn-line' : 'btn-coral'}" type="button" data-act="mine" aria-pressed="${mine}">${icon(mine ? 'i-minus' : 'i-check', 'lead')}${mine ? 'Not my seat' : 'This is my seat'}</button>` : ''}
    <button class="btn btn-line" type="button" data-act="share">${icon('i-share')}Share</button>`;
}

// The stage's box for the tooltip, kept until a resize or scroll (read after writing the
// tooltip, it laid the page out on each hover).
let stageBox = null;
for (const e of ['resize', 'scroll']) addEventListener(e, () => { stageBox = null; }, { capture: true, passive: true });

function showTooltip(seat, ev) {
  const tt = $('#tooltip');
  if (!seat || !ev || state.peek) { tt.hidden = true; return; }
  const cat = state.venue.catById[seat.cat];
  const tp = tourPass();
  const note = !state.tour ? (canView(state.venue) ? '' : ' · seat view locked')
    : state.tour.picking ? (seat.sec === ticketSeat()?.sec && !seat.standing ? ' · tap to put your seat here' : ' · not your block')
    : seat.cat !== tp.cat ? ' · not your category'
      : state.tour.step === 1 ? ' · your category, tap to open'
        : seat.id === tourSeat()?.id ? ' · your seat, tap to sit' : ' · not your seat';
  const r = stageBox ||= $('#stage').getBoundingClientRect();
  tt.innerHTML = `<b>${esc(seat.secName)} · ${esc(rowSeat(seat))}</b> <span>${esc(cat.name)}${state.tour ? '' : ` · ${esc(priceText(cat))}`}${note}</span>`;
  tt.style.left = `${Math.min(ev.clientX - r.left, r.width - 280)}px`;
  tt.style.top = `${ev.clientY - r.top}px`;
  tt.hidden = false;
}

// ---------------------------------------------------------------- controls

export function bindViewer() {
  // On phones the category rail and the tools sit above the bottom panel, whose height
  // changes (the seat tour's panel is taller), so they follow its measured height.
  const side = $('#app-side');
  if (side && window.ResizeObserver) new ResizeObserver(() => side.parentElement.style.setProperty('--side-h', `${side.offsetHeight}px`)).observe(side);
  // Likewise the seat's card, under the buttons on a phone while sitting in a seat.
  const seatCard = $('#seatcard');
  if (seatCard && window.ResizeObserver) new ResizeObserver(() => seatCard.parentElement.style.setProperty('--seat-h', `${seatCard.offsetHeight}px`)).observe(seatCard);
  // And the Compare tray, a sheet at the foot on a phone: the rail sits above it.
  const cmpBox = $('#compare');
  if (cmpBox && window.ResizeObserver) new ResizeObserver(() => cmpBox.parentElement.style.setProperty('--cmp-h', `${cmpBox.offsetHeight}px`)).observe(cmpBox);
  // And the event's card, above them (gone in a seat and in the seat tour).
  const evCard = $('#stage .event-card');
  if (evCard && window.ResizeObserver) new ResizeObserver(() => evCard.parentElement.style.setProperty('--card-h', `${evCard.offsetHeight ? evCard.offsetHeight + 16 : 0}px`)).observe(evCard);
  const toggle = (btn, key, apply) => btn.addEventListener('click', () => {
    state[key] = !state[key];
    btn.classList.toggle('is-on', state[key]);
    btn.setAttribute('aria-pressed', state[key]);
    apply(state[key]);
  });
  toggle($('#t-crowd'), 'crowd', on => state.scene?.setCrowd(on));
  // On a phone the corner button turns the view to landscape (Organoo, 31 Dec 2026): wider,
  // like a video. On a computer it hides the panels as before.
  if (PHONE.matches) bindRotate($('#t-min'));
  // Hides every panel over the venue, so the view fills the screen; the same button brings
  // them back. It stays that way for the visit, from one venue or seat to the next.
  $('#t-min').addEventListener('click', e => {
    if (PHONE.matches) return;
    const btn = e.currentTarget, on = !$('#stage').classList.contains('is-min');
    $('#stage').classList.toggle('is-min', on);
    btn.setAttribute('aria-pressed', on);
    btn.setAttribute('aria-label', on ? 'Show the panels' : 'Hide the panels');
    btn.title = btn.getAttribute('aria-label');
    btn.querySelector('use').setAttribute('href', on ? '#i-collapse' : '#i-expand');
  });
  $('#t-reset').addEventListener('click', () => { closePeek(); if (state.tour) startTour(); else state.scene?.resetView(); });
  $('#app-side').addEventListener('click', e => {
    const act = e.target.closest('[data-tour]')?.dataset.tour;
    if (act === 'cat' || act === 'seat') state.tour.numOpen = false;
    if (act === 'cat') tourCat(tourPass()?.cat);
    // My Seat sits the fan down with the live chat open (chat.js).
    if (act === 'seat') { const s = tourSeat(); if (s) { tourPick(s); sitDown(); } }
    if (act === 'again') startTour();
    if (act === 'framecat') showCat();
    if (act === 'next') tourNext();
    if (act === 'capture') capture();
    if (act === 'numopen' || act === 'numclose') { state.tour.igOpen = false; setNumOpen(act === 'numopen'); }
    if (act === 'dockopen') { const t = state.tour; t.dockReturn = false; setDockOpen(!t.dockOpen); }
    if (act === 'mini') { state.tour.mini = !state.tour.mini; paintTour(); $('#app-side [data-tour="mini"]')?.focus(); }
    if (act === 'prev') tourBack();
    if (act === 'fanclear') clearFan();
    if (act === 'pickseat') { state.tour.numOpen = false; startPicking(); }
    if (act === 'pickcancel') { state.tour.picking = false; paintTour(); }
    if (act === 'unpick') setNumbering('pick', '');
    const num = e.target.closest('[data-num]')?.dataset.num;
    if (num) { setNumbering(...num.split(':')); $(`#app-side [data-num="${CSS.escape(num)}"]`)?.focus(); }
    if (act === 'back') state.scene?.backToOverview();
  });
  bindMates($('#app-side'), { pass: matesPass, repaint: paintViewer });
  const closeIg = () => { if (state.tour) { state.tour.igOpen = false; paintTour(); } };
  bindMates($('#ig-panel'), { pass: matesPass, repaint: paintViewer, onClose: closeIg });
  $('#ig-panel')?.addEventListener('click', e => { if (e.target.closest('[data-ig-close]')) closeIg(); });
  bindCompare({ leave: backToTour, repaint: () => { syncCompareBtn(); state.scene?.setMine([...markedIds(), ...(state.peek ? [state.peek.id] : [])]); if (state.viewing || state.peek) fillSeatCard(state.viewing || state.peek); } });
  bindShow();
  bindSetlist();
  bindPack();
  bindChat({ pass: matesPass, chip: chatChip, here: chatHere, bubble: chatBubble });
  bindEye();
  bindFind({ onPick: focusFriend });
  bindDock();
  $('#dm-btn')?.addEventListener('click', () => loadDm().then(m => m?.toggleDm(dmOpts)));
  bindTabs();
  bindAccess({ tourSeat });
  $('#fan-card').addEventListener('click', e => {
    const act = e.target.closest('[data-fancard]')?.dataset.fancard;
    // Closing a lit-up fan's card ends looking at them: colours and panels come back.
    if (e.target === e.currentTarget || act === 'close') { if (state.tour?.fan && e.currentTarget.classList.contains('is-sheet')) clearFan(); else closeFanCard(); }
    if (act === 'edit') { closeFanCard(); $('#app-side [data-mates="edit"]')?.click(); }
    // A message to this fan (js/dm.js): their card and the green go, the conversation opens.
    if (act === 'dm') {
      const f = state.tour?.fan;
      const s = f && seatOf(f.seat), who = f && { seat: f.seat, name: f.name, avatar: avatarNoOf(f) };
      if (state.tour?.fan) clearFan(); else closeFanCard();
      if (who && s) loadDm().then(m => m?.openDmWith(dmOpts, who));
    }
    if (e.target.closest('a[href^="#unlock-"], a[href^="#buy-"]')) closeFanCard();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (state.tour?.fan) clearFan(); else closeFanCard(); if (state.tour?.numOpen) setNumOpen(false); } });
  $('#sc-close').addEventListener('click', closePeek);
  $('#zoom').addEventListener('click', e => {
    const d = e.target.closest('[data-zoom]')?.dataset.zoom;
    if (d) state.scene?.zoomBy(+d);
  });
  $('#cats').addEventListener('click', e => {
    const b = e.target.closest('.cat-pill');
    if (!b) return;
    if (state.tour) { tourCat(b.dataset.cat); return; }
    state.filter = state.filter === b.dataset.cat ? null : b.dataset.cat;
    state.scene?.setFilter(state.filter);
    renderCats();
  });
  $('#app-side').addEventListener('click', e => {
    const s = seatOf(e.target.closest('[data-fly]')?.dataset.fly);
    if (s) state.scene?.flyToSeat(s);
  });
  $('#sc-actions').addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act, s = state.viewing || state.peek;
    if (act === 'back') state.scene?.backToOverview();
    if (act === 'compare' && s) { addToCompare(s); return; }
    if (!s) return;
    if (act === 'mine' && pass()) {
      toggleSeat(pass(), s.id);   // saves the pass: the 'passes' event paints the panels again
    }
    if (act === 'share') {
      const v = state.venue, e2 = v.meta;
      share({
        title: e2.title,
        text: e2.demo ? `The view from ${s.secName}, ${rowSeat(s)}, in 3D:` : `I'm in ${s.secName}, ${rowSeat(s)}, for ${e2.title} on ${whenOf(e2).date}. See where:`,
        url: `${location.origin}${location.pathname}#${e2.demo ? `demo-${v.key}` : `seats-${v.eventId}`}@${s.id}`,
      });
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || state.view !== 'seats') return;
    if (state.tour && state.scene?.mode === 'seat') { state.scene.backToOverview(); return; }
    if (state.peek) closePeek();
    else if (state.scene?.mode === 'seat') state.scene.backToOverview();
  });
}

// ---------------------------------------------------------------- the seat tour

const STEPS = ['Your category', 'Your seat'];

// The tour has two steps: the fan's category (step 2 here), then their seat (step 3). It opens
// on the whole venue from above, the category marked, with two buttons that stay the same until
// the seat: My Category flies to the category (`framed`), My Seat sits the fan down. The
// seat's numbering options wait for the seat itself.
// Just paid in the popup over the 3D (pages.js buyDone): the tour opens on the whole venue
// from above, as on any first visit (not zoomed to the category or the seat), and the screen
// goes dark around My Category, then My Seat, with a note on each (coach.js), so a new fan
// is led through both before the rest of the viewer opens.
let paidOnOpen = false;
export const introOnNextTour = () => { paidOnOpen = true; };
function arriveTour() {
  const paid = paidOnOpen;
  paidOnOpen = false;
  startIntro({ paid });
}

function startTour() {
  const sc = state.scene, p = tourPass();
  if (!sc || !p) return;
  state.tour.step = 2;
  state.tour.numOpen = false;
  state.tour.picking = false;
  state.tour.framed = false;
  state.filter = p.cat;
  sc.setFilter(p.cat);
  sc.setMine(markedIds());
  sc.setCrowd(false);   // empty stands, so the category's colour and the coral seat read clearly
  // Back over the category; just paid, back to the whole venue instead.
  if (sc.mode === 'seat') { state.tour.framed = !paidOnOpen; sc.backToOverview(); }
  else sc.resetView();
  paintViewer();
}

function tourCat(cat) {
  const p = tourPass(), v = state.venue;
  if (!p || state.tour.step !== 1) return;
  if (cat !== p.cat) { toast(`Your ticket is ${v.catById[p.cat].name}. Pick that one.`); return; }
  state.tour.step = 2;
  state.filter = cat;
  state.scene.setFilter(cat);
  state.scene.setMine(markedIds());
  state.scene.setCrowd(false);   // empty stands, so the category's colour and the coral seat read clearly
  state.scene.frameCategory(cat, { seat: tourSeat() });
  paintViewer();
}

function tourPick(seat) {
  const p = tourPass(), v = state.venue, mine = tourSeat();
  if (!p || !mine) return;
  // Looking at a fan from the list: only the fan's own seat sits them back down.
  if (state.tour.fanBlock) { if (seat.id === mine.id) state.scene.flyToSeat(mine); return; }
  if (state.tour.step === 1) {
    if (seat.cat === p.cat) tourCat(p.cat);
    else toast(`That is ${v.catById[seat.cat].name}. Your ticket is ${v.catById[p.cat].name}.`);
    return;
  }
  if (state.tour.step === 2 && state.tour.picking) {
    const t = ticketSeat();
    if (seat.sec !== t.sec || seat.standing) { toast(`Your ticket is for ${t.secName}. Tap a seat in that block.`); return; }
    state.tour.picking = false;
    setNumbering('pick', seat.id);
    toast(`Your seat is now where you tapped. Your ticket still reads ${mineText(t)}.`);
    state.scene.flyToSeat(tourSeat());
    return;
  }
  if (state.tour.step === 2) {
    if (seat.id === mine.id) { state.scene.flyToSeat(mine); return; }
    toast(`Not your seat. Yours is marked in coral: ${mineText(ticketSeat())}.`);
    return;
  }
  toast('This is your seat. Drag to look round.');
}

// From the tour to the view from above (Plus), with `mine` in Compare and `seat`'s card open.
let sitNext = null;
function compareFromTour(seat, mine) {
  sitNext = seat.id;
  setCompare([mine.id]);
  cmpFrom = state.tour?.id || null;
  location.hash = `#seats-${state.venue.eventId}`;
}
const plusHint = () => '';
// The way out of the tour to Compare, for a Plus pass: in the panel over the venue and in the seat.

// The venue numbers another way: the fan's seat moves to where their ticket's row and number
// are counted the venue's way, and the view follows it. Setting a rule lets go of a seat the
// fan pointed at; an empty `pick` lets go of it too.
function setNumbering(key, value) {
  const p = tourPass();
  if (!p || !['seats', 'rows', 'letters', 'pick'].includes(key)) return;
  const { pick, ...rule } = numberingOf(state.venue, p);
  passes.save({ ...p, numbering: cleanNumbering(key === 'pick' ? { ...rule, pick: value } : { ...rule, [key]: value }) });
  const s = tourSeat();
  if (state.tour.step === 3 && s && !(key === 'pick' && value)) state.scene?.flyToSeat(s, { quick: true });
  paintViewer();
}

// Sitting down with My Seat: the live chat opens and the setlist starts playing, in the tap
// itself so the phone lets the sound play (seatplus.js autoPlaySet).
// The chat waits until the camera has landed in the seat, so the flight in is clear of it
// (Organoo, 31 Dec 2026); a fallback opens it if no landing comes.
let chatOnArrive = 0;
function sitDown() {
  clearTimeout(chatOnArrive);
  // A slow phone can still be flying after 6 s: then the landing opens it.
  chatOnArrive = setTimeout(() => {
    const mode = state.scene?.mode;
    chatOnArrive = mode === 'flying' ? -1 : 0;
    if (mode === 'seat') { openChat(); rotateInvite.start?.(); }
  }, 6000);
  autoPlaySet();
}
function chatAfterLanding() {
  if (!chatOnArrive) return;
  if (chatOnArrive > 0) clearTimeout(chatOnArrive);
  chatOnArrive = 0;
  openChat();
  rotateInvite.start?.();
}

// Fly to the fan's category; My Category and My Seat stay, My Seat sits them down.
function showCat() {
  const p = tourPass();
  if (!p || !state.scene || state.tour.step !== 2) return;
  state.tour.framed = true;
  state.scene.frameCategory(p.cat, { seat: tourSeat() });
  paintTour();
}
// One step back: from the seat to the category, from tapping a seat to the category, from
// the category to the whole venue.
function tourBack() {
  const t = state.tour;
  if (!t) return;
  if (t.fan && !t.fanBlock) clearFan();   // from a fan lit in the crowd back to the view
  else if (t.fanBlock) { const s = tourSeat(); if (s) tourPick(s); }   // from a fan's seat back to the fan's own
  else if (t.step === 3) state.scene?.backToOverview();   // setMode puts the tour on step 2
  else if (t.step === 2 && t.picking) { t.picking = false; paintTour(); }
  else if (t.step === 2 && t.framed) startTour();
}
// One step on: the whole venue to the category, the category to the seat.
function tourNext() {
  const t = state.tour;
  if (!t || t.step !== 2 || t.picking) return;
  if (!t.framed) showCat();
  else { const s = tourSeat(); if (s) { tourPick(s); sitDown(); } }
}

// The sheet with the numbering choices, over the panel. Focus goes into it, and back to the
// row that opened it.
function setNumOpen(on) {
  if (!state.tour) return;
  state.tour.numOpen = on;
  state.tour.numIn = on;
  paintTour();
  $(on ? '#num-title' : '#app-side .num-trigger')?.focus();
}

// Point at the seat: back to the ticket's block from above, where a tap on one of its seats
// makes that the fan's seat (tourPick).
function startPicking() {
  const s = ticketSeat();
  if (!s || s.standing || !state.scene) return;
  state.tour.picking = true;
  if (state.scene.mode === 'seat') state.scene.backToOverview();   // setMode frames the block once there
  else { state.tour.step = 2; frameBlock(); paintTour(); }
}
function frameBlock() {
  const s = ticketSeat();
  if (s) state.scene?.frameCategory(s.cat, { seat: tourSeat(), sec: s.sec });
}

// How the venue counts: where seat 1 is (an end, or odd and even from the middle out), where
// row A is, and whether the rows skip I and O. Last, the fan can point at the seat. Not for
// standing tickets, which have no row or number.
//
// The same on every phone and computer: one slim row in the panel says how the seats are
// numbered now, and opens a sheet over the panel with the choices, so the stepper and the
// main buttons keep the room.
function numberingControls(p, s) {
  if (s.standing) return '';
  const v = state.venue, n = numberingOf(v, p), from = numberingSource(v, p);
  const status = from === 'pick' ? 'You tapped your seat yourself'
    : from === 'fan' && !isDefault(n) ? 'Adjusted by you'
      : from === 'event' ? 'From the venue’s latest info' : 'From the promoter’s seating plan';
  const own = from === 'pick' || (from === 'fan' && !isDefault(n));
  return `<button class="num-trigger${own ? ' is-own' : ''}" type="button" data-tour="numopen" aria-expanded="false">
      ${icon('i-seat', 'nt-ic')}<span class="nt-text"><b>See other seat position options</b><small>${status}</small></span>${icon('i-arrow', 'nt-go')}
    </button>`;
}

// Add Instagram, on a phone: a page of its own over the whole screen, with Back at the top. It
// opens straight on the form for the fan's own Instagram while their seat has none, and under it
// the fans of their category who show theirs, in a list that scrolls.
function igSheet(p) {
  return matesBlock(p, { cats: state.venue.catById, direct: true })
    || '<p class="fine">Instagram on your seat comes with a paid 3D pass. Add yours, then find the fans sitting in your category.</p>';
}
function paintIg(p, on) {
  const box = $('#ig-panel'), chip = $('#ig-chip'), stage = $('#stage');
  stage?.classList.toggle('ig-open', on);
  chip?.setAttribute('aria-expanded', String(on));
  if (!box) return;
  box.hidden = !on;
  if (!on) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="ig-bar"><button class="sq" type="button" data-ig-close aria-label="Back">${icon('i-back')}</button><h2>Instagram</h2></div>
    <div class="ig-body">${igSheet(p)}</div>`;
  fillMatesList(box, {
    passId: p.id, fans: (mates.data?.fans || []).filter(f => !f.mine),
    blockOf: id => seatOf(id)?.secName, onOpen: f => { state.tour.igOpen = false; showFanOnMap(f); },
  });
}

// The choices, shown in the panel in place of the step while the fan sets them.
function numberingSheet(p, s) {
  const v = state.venue, n = numberingOf(v, p), from = numberingSource(v, p);
  const opt = (key, value, label, hint = '', id = '') => `<button type="button" class="num-opt" data-num="${key}:${value}" aria-pressed="${n[key] === value}"${hint ? ` title="${hint}"` : ''}${id ? ` data-id="${id}"` : ''}>${label}</button>`;
  const body = from === 'pick' ? `
      <div class="fine num-lead">You put your seat where you know it is. Your ticket still reads ${esc(mineText(s))}.</div>
      <div class="num-foot"><button class="link" type="button" data-tour="unpick">Go back to the seat numbers</button></div>`
    : `
      <div class="fine num-lead">${from === 'event' ? `Your seat follows the latest numbering from ${esc(v.place.name)}, but plans can change on the day. If yours is different, set it here.` : 'We place your seat from the promoter’s plan. Numbering at the venue can differ, and plans can change on the day. If yours is different, set it here.'}</div>
      <div class="num-row" role="group" aria-label="Where seat 1 is"><span>Seat 1</span>${opt('seats', 'left', 'Left end')}${opt('seats', 'right', 'Right end')}</div>
      <div class="num-row" role="group" aria-label="Odd and even numbers from the middle of the row"><span>Odd, even</span>${opt('seats', 'odd-left', 'Odd left', '1, 3, 5 to the left of the middle; 2, 4, 6 to the right')}${opt('seats', 'odd-right', 'Odd right', '1, 3, 5 to the right of the middle; 2, 4, 6 to the left')}</div>
      <div class="num-row" role="group" aria-label="Where row A is"><span>Row A</span>${opt('rows', 'front', 'Front')}${opt('rows', 'back', 'Back', '', 'Belakang')}</div>
      <div class="num-row" role="group" aria-label="Row letters"><span>Letters</span>${opt('letters', 'all', 'A to Z')}${opt('letters', 'no-io', 'No I or O', 'The rows go H, J and N, P')}</div>
      <div class="num-foot"><span>Still not right?</span> <button class="link" type="button" data-tour="pickseat">Tap your seat yourself</button></div>`;
  return `<div class="num-sheet" role="group" aria-labelledby="num-title">
      <div class="num-head"><b id="num-title" tabindex="-1">If your seat is elsewhere</b><button class="btn btn-coral btn-sm num-done" type="button" data-tour="numclose">Done</button></div>
      ${body}
    </div>`;
}

// What the view from the seat rests on, in a line: the seat may not be exactly where it shows,
// since promoters move seats on the day, and the choices under it (numberingControls) try the
// likely other places. A seat the fan set or tapped themselves says so instead.
function seatNote(p, s) {
  const v = state.venue, how = numberingSource(v, p);
  if (s.standing || how === 'pick') return '';
  const text = how === 'fan' ? 'Your seat follows the numbering you set. Promoters sometimes move seats on the day, so you can change it below.'
    // A show whose plan we have not modelled sits in a stand-in hall: its block is ours too.
    : !REAL_KEYS.includes(v.key) ? 'This hall is a stand-in for now, so your seat here is an estimate. Promoters also move seats on the day: try a few likely positions below.'
      : 'Your seat here may not be 100% exact: promoters sometimes move seats on the day. Try a few likely positions below.';
  return `<p class="fine seat-note">${esc(text)}</p>`;
}

function capture() {
  import('./capture.js').then(m => m.startCapture(state.scene, { title: state.venue?.meta?.title, seat: mineText(ticketSeat()) })).catch(() => toast('The camera could not start. Please try again.'));
}

// ---------------------------------------------------------------- landscape on a phone
//
// Where the browser can turn the screen (Android), the page goes full screen and locks to
// landscape. Where it cannot (an iPhone, or a phone with its rotation locked), the stage is
// drawn a quarter turn round (html.is-turned, css/mobile.css) so the fan turns the phone on
// its side; scene3d.js turns a finger's place back. Turning the phone itself to landscape
// with auto-rotate on needs neither, so the quarter turn comes off by itself then.
const PHONE = window.matchMedia?.('(pointer: coarse) and (max-width: 960px), (pointer: coarse) and (max-height: 500px)') || { matches: false };
const LANDSCAPE = window.matchMedia?.('(orientation: landscape)');
function bindRotate(btn) {
  if (!btn) return;
  const root = document.documentElement;
  const paint = () => {
    const on = root.classList.contains('is-turned') || !!document.fullscreenElement;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Back to portrait' : 'Rotate to landscape');
    btn.title = btn.getAttribute('aria-label');
    btn.querySelector('use')?.setAttribute('href', '#i-rotate');
  };
  const turn = on => { root.classList.toggle('is-turned', on); paint(); state.scene?.resize?.(); };
  btn.addEventListener('click', async () => {
    if (root.classList.contains('is-turned')) { turn(false); return; }
    if (document.fullscreenElement) { try { screen.orientation?.unlock?.(); await document.exitFullscreen(); } catch { /* left as it is */ } paint(); return; }
    if (LANDSCAPE?.matches) return;   // already on its side
    try {
      await root.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
      paint();
    } catch {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      turn(true);
    }
  });
  document.addEventListener('fullscreenchange', paint);
  LANDSCAPE?.addEventListener?.('change', () => { if (LANDSCAPE.matches && root.classList.contains('is-turned')) turn(false); });
  // Typing while turned: the phone's keyboard comes up along the upright screen's foot, across
  // the turned view, so the view comes back upright for the typing (chat, friend search, DM).
  document.addEventListener('focusin', e => {
    if (root.classList.contains('is-turned') && e.target.matches?.('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable]')) turn(false);
  });
  // Leaving the 3D view always comes back upright.
  addEventListener('hashchange', () => { if (root.classList.contains('is-turned')) turn(false); });
  paint();  inviteRotate(btn);
}

// The rotate button asks to be tapped (Organoo, 1 Jan 2027): once the fan sits down, the phone
// on it tips over to landscape and back with a soft coral ring, three times six seconds apart,
// and the first time a small "Rotate" label slides out beside it. Once the fan has used the
// button it never asks again; nor while the view is already wide; with reduced motion, only
// the label shows, once.
const ROTATE_SEEN = 'atvents-rotate-seen';
const rotateInvite = {};
function inviteRotate(btn) {
  const root = document.documentElement, stage = $('#stage');
  if (!stage) return;
  const seen = () => { try { return localStorage.getItem(ROTATE_SEEN) === '1'; } catch { return false; } };
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const wide = () => root.classList.contains('is-turned') || !!document.fullscreenElement || LANDSCAPE?.matches;
  let timers = [], played = false;
  // Only touching a class that is there: removing an absent one still rewrites the attribute,
  // which would wake the stage's observer below again and again.
  const off = (el, c) => { if (el.classList.contains(c)) el.classList.remove(c); };
  const stop = () => { timers.forEach(clearTimeout); timers = []; off(btn, 'is-inviting'); off(stage, 'rot-hint'); };
  btn.addEventListener('click', () => { try { localStorage.setItem(ROTATE_SEEN, '1'); } catch { /* private mode */ } stop(); });
  if (!btn.querySelector('.rot-tip')) btn.insertAdjacentHTML('beforeend', '<span class="rot-tip" aria-hidden="true">Rotate</span>');
  const play = k => {
    if (seen() || wide() || !stage.classList.contains('is-seat')) { stop(); return; }
    if (!still) {
      btn.classList.remove('is-inviting'); void btn.offsetWidth; btn.classList.add('is-inviting');
      timers.push(setTimeout(() => off(btn, 'is-inviting'), 1300));
    }
    if (k === 0) {
      stage.classList.add('rot-hint');
      timers.push(setTimeout(() => off(stage, 'rot-hint'), 3200));
    }
    if (!still && k < 2) timers.push(setTimeout(() => play(k + 1), 6000));
  };
  // Started with the live chat, when the camera has landed in the seat (sitDown), once a visit.
  rotateInvite.start = () => { if (!played && !seen()) { played = true; timers.push(setTimeout(() => play(0), 1800)); } };
  new MutationObserver(() => {
    if (stage.classList.contains('is-seat')) return;
    if (timers.length || btn.classList.contains('is-inviting') || stage.classList.contains('rot-hint')) stop();
  }).observe(stage, { attributes: true, attributeFilter: ['class'] });
}

// On a computer the buttons sit in the bar along the top (css/styles.css), either side of the
// tour's name in the middle, and a button's panel opens under that button.
const WIDE = window.matchMedia?.('(min-width: 961px)');
function placeTabs() {
  const stage = $('#stage'), chip = $('#app-chip'), tools = $('#tools');
  if (!stage || !chip || !tools) return;
  // Every button keeps its word when it can. The tour's name sits in the middle of the bar, or,
  // when one side has more buttons, in the middle of the room left between the two sides, cut
  // short if it must be. Only when even a short name would not fit do the buttons give up their
  // words: first the side that runs into it, then both.
  stage.classList.remove('is-tight', 'is-tight-l', 'is-tight-r');
  chip.style.left = ''; chip.style.maxWidth = '';
  if (!WIDE?.matches) return;
  const bar = chip.offsetParent || stage, MIN = 160, PAD = 12;
  const sides = () => {
    const t = bar.getBoundingClientRect(), mid = t.left + t.width / 2;
    let l = t.left, r = t.right;
    for (const b of tools.querySelectorAll(':scope > .tools-g > .sq, :scope > .tools-g > .zoom')) {
      if (b.offsetParent === null) continue;
      const x = b.getBoundingClientRect();
      if (Number(getComputedStyle(b).order) < 50) l = Math.max(l, x.right); else r = Math.min(r, x.left);
    }
    return { t, mid, l, r, over: tools.scrollWidth > tools.clientWidth + 1 };
  };
  const place = s => {
    const room = s.r - s.l - 2 * PAD;
    if (s.over || room < MIN) return false;
    const w = Math.min(chip.scrollWidth, room);
    if (w < chip.scrollWidth) chip.style.maxWidth = `${Math.floor(room)}px`;
    const c = Math.min(Math.max(s.mid, s.l + PAD + w / 2), s.r - PAD - w / 2);
    chip.style.left = `${Math.round(c - s.t.left)}px`;
    return true;
  };
  let s = sides();
  if (place(s)) { placeDrops(); return; }
  // Not even a short name fits: the side nearer to running into it gives up its words first.
  if (!s.over) {
    stage.classList.add(s.mid - s.l > s.r - s.mid ? 'is-tight-r' : 'is-tight-l');
    if (place(s = sides())) { placeDrops(); return; }
  }
  stage.classList.remove('is-tight-l', 'is-tight-r');
  stage.classList.add('is-tight');
  place(sides());
  placeDrops();
}
let tabsFrame = 0;
const queueTabs = () => { cancelAnimationFrame(tabsFrame); tabsFrame = requestAnimationFrame(placeTabs); };
// The camera's button is up there from the start of the tour (a phone shows it in the seat's
// row): a photo or video from the fan's own seat, so before the seat a tap sits them down first.
function syncCapture() {
  const b = $('#t-capture'), t = state.tour;
  if (b) b.hidden = !(t && !t.fan && !t.fanBlock);
  // Compare seats, for a Plus pass: a button in the bar along the top on a computer, on the
  // left beside Crowd (a phone has it in the panel, in the seat).
  syncCompareBtn();
}
function syncCompareBtn() {
  const c = $('#t-compare');
  if (!c) return;
  const p = state.tour ? tourPass() : pass();
  c.hidden = !(state.venue && p?.plan === 'plus' && p.status === 'confirmed');
  if (p) c.href = `#seats-${p.eventId}`;
  const on = !state.tour && !$('#compare')?.hidden;
  c.classList.toggle('is-on', on);
  c.setAttribute('aria-pressed', String(on));
}
function sitFor(what) {
  const s = state.tour && tourSeat();
  if (!s || !state.scene) return;
  state.tour.after = what;
  state.tour.numOpen = false;
  if (state.scene.mode === 'overview') state.scene.flyToSeat(s);
}
// The tour a fan left for Compare (bindTabs), and the way back to it once the tray closes.
let cmpFrom = null;
function backToTour() {
  if (state.tour || !cmpFrom || passes.get(cmpFrom)?.eventId !== state.venue?.eventId) return false;
  // Compare was a step forward from the tour's page (#tour-… to #seats-…), so a step back returns
  // there and the phone's own back button does not bring the view over the venue back again.
  history.back();
  return true;
}
function bindTabs() {
  // Compare seats from the tour: the fan's own seat goes in as A, so the tray opens over the
  // venue at once and asks only for the second seat (it used to open on nothing).
  document.addEventListener('click', e => {
    if (!e.target.closest('#t-compare, [data-cmp-go]') || state.view !== 'seats') return;
    const mine = ownSeat();
    if (state.tour) { if (mine) setCompare([mine.id]); cmpFrom = state.tour.id; return; }
    // Already over the venue: the button opens the tray with the fan's seat as A, or closes it.
    e.preventDefault();
    if (compareIds().length && backToTour()) return;
    if (compareIds().length) state.compare = [];
    else if (mine) setCompare([mine.id]);
    closePeek();
    paintCompare();
    syncCompareBtn();
    state.scene?.setMine(markedIds());
  }, true);
  // On a phone the top of the tour is Add Instagram: a page over the venue with the form for the
  // fan's own Instagram and every fan of the category who shows theirs, in a list that scrolls.
  $('#ig-chip')?.addEventListener('click', () => {
    const t = state.tour;
    if (!t) return;
    if (t.fan || t.fanBlock) clearFan();
    t.numOpen = false;
    t.mini = false;
    t.igOpen = !t.igOpen;
    paintTour();
  });
  $('#seat-chip')?.addEventListener('click', () => {
    const t = state.tour;
    if (!t) return;
    if (t.fan || t.fanBlock) clearFan();
    if (t.step === 3 && !tourSeat()?.standing) { t.igOpen = false; setNumOpen(!t.numOpen); return; }
    const s = tourSeat();
    if (s) { tourPick(s); sitDown(); }
  });
  $('#seats-back')?.addEventListener('click', e => { if (backToTour()) e.preventDefault(); });
  $('#t-capture')?.addEventListener('click', () => { if (state.tour && state.scene?.mode !== 'seat') sitFor('capture'); else capture(); });
  document.addEventListener('atv:sit', e => sitFor(e.detail));
  const watch = new MutationObserver(placeTabs);
  const tools = $('#tools');
  if (tools) watch.observe(tools, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  ['#access', '#set-panel', '#show-panel', '#eye-panel', '#pack-panel', '#find-panel'].forEach(p => { const el = $(p); if (el) watch.observe(el, { attributes: true, attributeFilter: ['hidden'] }); });
  const chip = $('#app-chip');
  if (window.ResizeObserver) { const ro = new ResizeObserver(queueTabs); [chip, tools, $('#app-side'), $('#access'), $('#set-panel'), $('#show-panel'), $('#eye-panel'), $('#pack-panel'), $('#find-panel')].forEach(el => el && ro.observe(el)); }
  window.addEventListener('resize', queueTabs);
  WIDE?.addEventListener?.('change', queueTabs);
}

// On a phone the tour's tools sit in the panel in the seat, four to a row, the way a phone's
// control centre groups them: the camera, Crowd, Chat and Compare first, then the setlist, show
// mode, eye height and directions. Before the seat the panel is My Category and My Seat alone,
// and there is no rail on the left in the tour (css/styles.css). The row's buttons
// stand in for the rail's (which keep the state and open the panels) and copy how those look:
// on, locked, playing or hidden. Compare is a link of its own, for a Plus pass.
const DOCK = { crowd: '#t-crowd', chat: '#chat-btn', find: '#find-btn', dm: '#dm-btn', set: '#set-btn', show: '#show-btn', eye: '#eye-btn', access: '#t-access', pack: '#pack-btn' };
const TILE = { crowd: ['i-people', 'Crowd'], chat: ['i-livechat', 'Chat'], find: ['i-search', 'Find friends'], dm: ['i-send', 'Messages'], set: ['i-music', 'Setlist'], show: ['i-show', 'Show'], eye: ['i-eye', 'Height'], access: ['i-pin', 'Directions'], pack: ['i-bag', 'Checklist'] };
const SEAT_TOOLS = ['capture', 'crowd', 'chat', 'find', 'dm', 'set', 'show', 'eye', 'access', 'pack'];
function dock(keys = ['set', 'show', 'eye', 'access', 'pack'], p = null) {
  const tile = key => {
    if (key === 'capture') return `<button class="dock-b is-capture" type="button" data-tour="capture" aria-label="Capture this moment: a photo or video of your view"><span class="dock-ic">${icon('i-camera')}</span><span class="dock-t" aria-hidden="true">Capture</span></button>`;
    if (key === '|') return '<i class="dock-sep" aria-hidden="true"></i>';
    if (key === 'numopen') return `<button class="dock-b is-pos" type="button" data-tour="numopen" aria-label="See other seat position options"><span class="dock-ic">${icon('i-seat')}</span><span class="dock-t" aria-hidden="true">Seat position</span></button>`;
    if (key === 'again') return `<button class="dock-b is-venue" type="button" data-tour="again" aria-label="See the whole venue"><span class="dock-ic">${icon('i-venue')}</span><span class="dock-t" aria-hidden="true">Whole venue</span></button>`;
    const [ic, label] = TILE[key];
    return `<button class="dock-b is-${key}" type="button" data-dock="${key}"><span class="dock-ic">${icon(ic)}<span class="sq-lock" aria-hidden="true">${icon('i-lock')}</span>${key === 'chat' || key === 'dm' ? '<span class="chat-badge" aria-hidden="true" hidden></span>' : ''}</span><span class="dock-t" aria-hidden="true">${label}</span></button>`;
  };
  return `<div class="dock" role="group" aria-label="Seat tools">${keys.map(tile).join('')}</div>`;
}
function syncDock() {
  const row = $('#app-side .dock');
  if (!row) return;
  row.querySelectorAll('[data-dock]').forEach(b => {
    const o = $(DOCK[b.dataset.dock]);
    if (!o) { b.hidden = true; return; }
    b.hidden = o.hidden;
    // Show mode is Match mode at a match: the row takes the button's own name.
    const t = o.querySelector('.sq-t'), bt = b.querySelector('.dock-t');
    if (t && bt && bt.textContent !== t.textContent) bt.textContent = t.textContent;
    const u = o.querySelector(':scope > svg use'), bu = b.querySelector('.dock-ic > svg use');
    if (u && bu && bu.getAttribute('href') !== u.getAttribute('href')) bu.setAttribute('href', u.getAttribute('href'));
    for (const c of ['is-on', 'is-locked', 'is-playing']) b.classList.toggle(c, o.classList.contains(c));
    const badge = o.querySelector('.chat-badge'), bb = b.querySelector('.chat-badge');
    if (badge && bb) { bb.hidden = badge.hidden; bb.textContent = badge.textContent; }
    for (const a of ['aria-expanded', 'aria-pressed', 'aria-label']) { const val = o.getAttribute(a); if (val === null) b.removeAttribute(a); else b.setAttribute(a, val); }
  });
}
function bindDock() {
  const watch = new MutationObserver(syncDock);
  Object.values(DOCK).forEach(sel => { const o = $(sel); if (o) watch.observe(o, { attributes: true, attributeFilter: ['class', 'hidden', 'aria-expanded', 'aria-pressed', 'aria-label'] }); });
  const badge = $('#chat-btn .chat-badge');
  if (badge) watch.observe(badge, { attributes: true, childList: true, characterData: true, subtree: true });
  $('#app-side').addEventListener('click', e => {
    const key = e.target.closest('[data-dock]')?.dataset.dock;
    if (key) $(DOCK[key])?.click();
    // The side dock shows icons alone: a tap shows the tool's name beside it for a moment.
    const b = e.target.closest('.is-dock .dock-b');
    if (b) { b.classList.remove('is-tap'); void b.offsetWidth; b.classList.add('is-tap'); clearTimeout(b._tap); b._tap = setTimeout(() => b.classList.remove('is-tap'), 1300); }
    // A tool picked from the corner's column closes the column, so the view is clear again;
    // once the tool is closed the column comes back by itself (dockReturn). A tool that opens
    // nothing (Crowd, a locked tool's note) leaves the column as it is.
    if (b && state.tour?.dockOpen) {
      const t = state.tour;
      t.dockReturn = true;
      setTimeout(() => {
        if (state.tour !== t || !t.dockReturn || !$('#app-side').classList.contains('is-dock')) return;
        if (toolOpen()) setDockOpen(false); else t.dockReturn = false;
      }, 450);
    }
  });
  // Every tool's sheet, the friend's card and the camera: when the last of them closes, the
  // column that a tool closed opens again.
  const back = new MutationObserver(() => {
    clearTimeout(back.timer);
    // A moment's wait, so a tool that hands over to another (Find friends to a friend's card,
    // a card to Messages) does not open the column in between.
    back.timer = setTimeout(() => {
      const t = state.tour;
      if (!t?.dockReturn || t.dockOpen || toolOpen()) return;
      t.dockReturn = false;
      if ($('#app-side').classList.contains('is-dock') && $('#stage').classList.contains('is-seat')) setDockOpen(true);
    }, 300);
  });
  for (const el of [...dockSheets(), $('#stage')]) back.observe(el, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
  back.observe($('#stage'), { childList: true });
}
// The tools column in the corner, open or closed.
function setDockOpen(open) {
  const t = state.tour, side = $('#app-side');
  if (t) t.dockOpen = open;
  side.classList.toggle('is-open', open);
  side.querySelector('.dock-toggle')?.setAttribute('aria-expanded', String(open));
}
// What a tool opens: the panels its rail button controls, a friend's card, the camera.
const dockSheets = () => [...new Set(Object.values(DOCK).map(sel => $(sel)?.getAttribute('aria-controls')).filter(Boolean))].map(id => document.getElementById(id)).concat($('#fan-card')).filter(Boolean);
function toolOpen() {
  if ($('#stage')?.classList.contains('is-fanfocus') || document.querySelector('#stage > .cap')) return true;
  return dockSheets().some(el => !el.hidden && getComputedStyle(el).display !== 'none');
}

// The top of the tour on a phone: the fan's seat as their ticket reads (category, then section,
// row and seat), where Add Instagram used to be. The Instagram is asked once, in the checkout.
function paintSeatChip(p, s, cat) {
  const chip = $('#seat-chip');
  if (!chip) return;
  const name = cat?.name || '', id = lang === 'id';
  const t = p.ticket ? parseLabel(p.ticket) : null;
  const sec = t?.sec || '', row = t ? t.row : s.rowName || s.row, num = t ? t.num : s.num;
  const parts = [name];
  // A short section from the ticket (113, B) reads with the rest; a long one would crowd it out.
  if (sec && sec.length <= 6 && sec.toLowerCase() !== name.toLowerCase()) parts.push(`${id ? 'Sek' : 'Sec'} ${sec}`);
  if (s.standing) { const w = mineText(s); if (w && !w.toLowerCase().startsWith(name.toLowerCase())) parts.push(w); }
  else {
    if (row) parts.push(`${id ? 'Baris' : 'Row'} ${row}`);
    if (num) parts.push(`${id ? 'Kursi' : 'Seat'} ${num}`);
  }
  const text = parts.filter(Boolean).join(' · ');
  const label = chip.querySelector('.seat-chip-t');
  if (label && label.textContent !== text) label.textContent = text;
  chip.setAttribute('aria-label', `${id ? 'Kursimu' : 'Your seat'}: ${text}`);
}

function paintTour() {
  const p = tourPass(), v = state.venue, s = ticketSeat();
  syncFind();
  syncDm();
  if (!p || !s) return;
  const cat = v.catById[p.cat], step = state.tour.step, e = v.meta;
  syncCapture();
  paintSeatChip(p, s, cat);
  paintIg(p, false);
  if (state.tour.numOpen && step >= 2 && !state.tour.picking && !s.standing) {
    $('#app-side').classList.remove('is-mini', 'is-dock');
    $('#stage')?.classList.remove('has-dock');
    $('#app-side').innerHTML = numberingSheet(p, s);
    if (state.tour.numIn) { $('#app-side .num-sheet').classList.add('is-in'); state.tour.numIn = false; }
    renderCats();
    state.scene?.setMine(markedIds());
    return;
  }
  // A slim head in place of a stepper: back one step on the left, fold the panel away on the
  // right. Folded, the panel is only this head, so the venue fills the screen.
  const mini = !!state.tour.mini, t = state.tour;
  const canBack = step > 2 || !!t.picking || (step === 2 && !!t.framed) || !!t.fanBlock || !!t.fan, canNext = step === 2 && !t.picking && !t.fanBlock;
  const where = t.fan ? t.fan.name : t.fanBlock ? (state.venue.seats.find(x => x.sec === t.fanBlock)?.secName || '') : step === 1 ? v.place.name : step === 2 && state.tour.picking ? 'Tap your seat' : step === 2 ? cat.name : 'Your view';
  const bar = `<div class="tour-head">
      <button class="th-btn" type="button" data-tour="prev" aria-label="Back to the step before" title="Back to the step before"${canBack ? '' : ' disabled'}>${icon('i-back')}</button>
      <button class="th-btn" type="button" data-tour="next" aria-label="Next step" title="Next step"${canNext ? '' : ' disabled'}>${icon('i-arrow')}</button>
      <span class="th-step">${mini ? `<b>${esc(where)}</b>` : ''}</span>
      <button class="th-btn th-min" type="button" data-tour="mini" aria-expanded="${!mini}" aria-label="${mini ? 'Show the panel' : 'Minimise the panel'}" title="${mini ? 'Show the panel' : 'Minimise the panel'}">${icon('i-down')}</button>
    </div>`;
  // On a phone, in the seat: the live chat takes the foot of the screen from the left, and the
  // tools wait in one round glass button in the corner right of it. A tap opens them upward in a
  // glass column (icons only, the open ones in a coral circle); another tap, or a tool, closes
  // it. The seat itself is named in the chip at the top (paintSeatChip).
  const side = $('#app-side'), phoneDock = !WIDE?.matches && step === 3 && !t.fan && !t.fanBlock && !t.picking;
  side.classList.toggle('is-dock', phoneDock);
  $('#stage')?.classList.toggle('has-dock', phoneDock);
  side.classList.toggle('is-open', phoneDock && !!t.dockOpen);
  if (phoneDock) {
    side.classList.remove('is-mini');
    // No Whole venue at the foot of the column (Organoo, 31 Dec 2026): the back arrow at the
    // top leaves the seat.
    side.innerHTML = dock([...SEAT_TOOLS, ...(s.standing ? [] : ['|', 'numopen'])], p)
      + `<button class="dock-toggle" type="button" data-tour="dockopen" aria-expanded="${!!t.dockOpen}" aria-label="Seat tools">${icon('i-tools')}${icon('i-x')}<i class="dock-on" aria-hidden="true"></i><span class="chat-badge dm-badge" hidden></span></button>`;
    syncDock();
    renderCats();
    state.scene?.setMine(markedIds());
    return;
  }
  if (mini) {
    $('#app-side').innerHTML = bar;
    $('#app-side').classList.add('is-mini');
    renderCats();
    state.scene?.setMine(markedIds());
    return;
  }
  $('#app-side').classList.remove('is-mini');
  const body = step === 1 ? `
      <h2>${esc(v.place.name)}</h2>
      <p>This is the whole venue for ${esc(e.title)}. Your ticket is <b>${esc(cat.name)}</b>: tap it below, or tap one of its seats.</p>${plusHint(p)}
      <div class="row-btns"><button class="btn btn-coral btn-sm" type="button" data-tour="cat"><i class="cat-dot" style="background:${esc(cat.color)}"></i>${esc(cat.name)} ${icon('i-arrow')}</button></div>`
    : step === 2 && state.tour.picking ? `
      <h2>Tap your seat</h2>
      <p class="fine">Tap the seat you know is yours, in <b>${esc(s.secName)}</b>. Pinch or scroll to zoom in.</p>
      <div class="row-btns"><button class="btn btn-line btn-sm" type="button" data-tour="pickcancel">Cancel</button></div>`
    : t.fanBlock ? `
      <p class="fine">${t.fan ? `<b>${esc(t.fan.name)}</b> sits in ${esc(seatText(seatOf(t.fan.seat) || s))}. They light up green in the crowd.` : `<b>${esc(state.venue.seats.find(x => x.sec === t.fanBlock)?.secName || '')}</b>: tap a name to see their seat.`}</p>
      <div class="row-btns"><button class="btn btn-coral btn-sm" type="button" data-tour="seat">Back to my seat ${icon('i-seat')}</button></div>`
    : step === 2 ? `
      <p>Your seat is marked in coral: <b>${esc(mineText(s))}</b>. Tap it to sit down.</p>${plusHint(p).replace('<p class="fine">', '<p class="fine tour-extra">')}
      <div class="row-btns"><button class="btn btn-coral btn-sm" type="button" data-tour="framecat"${t.framed ? ' aria-pressed="true"' : ''}>${icon('i-tag', 'lead')}<span class="btn-t">My Category</span></button><button class="btn btn-line btn-sm" type="button" data-tour="seat">${icon('i-seat', 'lead')}<span class="btn-t">My Seat</span></button></div>`
      : t.fan ? `
      <p class="fine"><b>${esc(t.fan.name)}</b> sits in ${esc(seatText(seatOf(t.fan.seat) || s))}. They light up green in the crowd.</p>
      <div class="row-btns"><button class="btn btn-coral btn-sm" type="button" data-tour="fanclear">Back to my view ${icon('i-seat')}</button></div>`
      : `
      <h2 class="tour-view-h">Your view</h2>
      <p><b>${esc(mineText(s))}</b>, ${esc(cat.name)}. Drag to look round.</p>
      ${seatNote(p, s)}
      ${numberingControls(p, s)}
      <div class="tour-end">
        <button class="tour-act is-capture" type="button" data-tour="capture">${icon('i-camera')}<b>Capture this moment</b><span>Photo or video of your view</span></button>
        <button class="tour-act" type="button" data-tour="again">${icon('i-venue')}<b>See the whole venue</b><span>Take the tour again</span></button>
      </div>`;
  // Seat mates (the Instagram profile on the seat) at the end of the tour, in the seat; on a phone
  // they are in the Add Instagram tab instead (paintIg).
  const matesHtml = (step === 3 && WIDE?.matches) || t.fanBlock ? matesBlock(p, { cats: v.catById, compact: !!t.fanBlock }) : '';
  // On a phone the tools come first in the seat, then the note on the seat's position and its choices (css hides the tools on a computer).
  const dockHtml = step === 3 && !t.fan && !t.fanBlock ? dock(SEAT_TOOLS, p) : '';
  $('#app-side').innerHTML = `${bar}${dockHtml}${body}${matesHtml}`;
  syncDock();
  if (matesHtml && state.scene) {
    fillMatesList($('#app-side'), {
      passId: `${p.id}|${t.fanBlock || ''}`, fans: (mates.data?.fans || []).filter(f => !f.mine && (!t.fanBlock || seatOf(f.seat)?.sec === t.fanBlock)),
      blockOf: id => seatOf(id)?.secName, onOpen: showFanOnMap, current: t.fan?.seat || '',
    });
  }
  renderCats();
  state.scene?.setMine(markedIds());
  paintMates();
}
