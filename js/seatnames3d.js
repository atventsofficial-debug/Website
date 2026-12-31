// Names on seats in the 3D view (the checkout's "Show my name on my seat", js/seatname.js):
//
//   - Over the venue: one white pin per block with names in it (up to two avatars and +N), and
//     the fan's own seat as an orange "You · CAT 3" pin with a pulsing dot. A tap on a block
//     flies there and opens a small sheet: "<N> fans here", a round search button, NEAR YOU
//     (four avatars, with how far each sits from the fan's seat), and who just joined.
//   - From a seat: dark glass labels over the nearest fans ahead (six at most), a thin line
//     down to a dot on their seat, and a glass button on the left that shows or hides them.
//
// Light by design: the list is asked for once the 3D is open (GET /api/seat-names, cached a
// minute at the edge), never on the home page; at most 12 page elements sit over the canvas,
// made once per view and moved with transforms by the scene's own render loop, only when the
// camera has moved (SeatScene._placeOverlay); avatars load only when shown.
import { avatarSrc } from './seatname.js';
import { esc, icon } from './ui.js';

const LINE_H = 46;   // the glass label's line down to its dot (css: --line-h)
const MAX_OVERLAYS = 12, MAX_PINS = 10, MAX_GLASS = 6, NEAR = 4;
const CACHE_MS = 60000;
const cache = new Map();   // eventId -> { at, data }

// The concert's names, at most once a minute per page (the edge caches it a minute too).
export async function namesFor(store, eventId) {
  const hit = cache.get(eventId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  if (typeof store?.seatNames !== 'function') return { names: [], totals: {}, total: 0 };
  const data = await store.seatNames(eventId);
  const ok = data && Array.isArray(data.names) ? data : { names: [], totals: {}, total: 0 };
  cache.set(eventId, { at: Date.now(), data: ok });
  return ok;
}
export const forgetNames = eventId => cache.delete(eventId);

// Where a seat is from another one, as a fan would say it: "↑ 2 rows", "← 5 seats", or the
// block when it is elsewhere. `focus`: the stage, which "ahead" faces.
export function whereFrom(ref, s, focus) {
  if (!ref || !s) return s ? blockName(s) : '';
  if (s.sec !== ref.sec || s.standing || ref.standing) return blockName(s);
  const fx = (focus?.x ?? 0) - ref.x, fz = (focus?.z ?? 0) - ref.z;
  if (s.ri !== ref.ri && Number.isFinite(s.ri) && Number.isFinite(ref.ri)) {
    const rows = Math.abs(s.ri - ref.ri);
    const ahead = Math.hypot((focus?.x ?? 0) - s.x, (focus?.z ?? 0) - s.z) < Math.hypot(fx, fz);
    return `${ahead ? '↑' : '↓'} ${rows} row${rows === 1 ? '' : 's'}`;
  }
  const n = Math.abs((s.num || 0) - (ref.num || 0));
  if (!n) return blockName(s);
  // Facing the stage, the seat is to the right when it lies along (-fz, fx).
  const right = (-fz * (s.x - ref.x) + fx * (s.z - ref.z)) > 0;
  return `${right ? '→' : '←'} ${n} seat${n === 1 ? '' : 's'}`;
}
const blockName = s => s.secName || s.sec || '';

// ---------------------------------------------------------------- the view

let V = null;   // the open view: { sc, venue, ... }

// Starts the names for the venue open in `sc`. `ctx`: { eventId, title, store, own(), stage }
// where own() is the fan's own paid seat ({ seat, cat, avatar }) or null, and `stage` the
// element the sheet and the friends button go in.
export async function openNames(sc, ctx) {
  closeNames();
  if (!sc?.venue || !ctx?.eventId) return;
  const v = V = { sc, ctx, venue: sc.venue, mode: sc.mode, seat: null, labels: true, items: [], sheet: null, friends: null, data: null, open: null };
  let data;
  try { data = await namesFor(ctx.store, ctx.eventId); } catch { return; }
  if (V !== v || sc.disposed) return;
  v.data = data;
  build(v);
}

export function closeNames() {
  const v = V;
  V = null;
  if (!v) return;
  if (v.sc.overlay === v.overlay) v.sc.overlay = null;
  v.layer?.remove();
  v.sheet?.remove();
  v.friends?.remove();
}

// The camera's mode changed (viewer.js setMode): what shows follows it.
export function namesMode(mode, seat) {
  const v = V;
  if (!v) return;
  v.mode = mode;
  if (seat) v.seat = seat;
  if (mode !== 'overview') hideSheet(v);
  if (v.layer) paintItems(v);
}

// Find friends (js/findfriend.js): the names that match `q` (or, with none, the fans nearest the
// fan's own seat), each with where they sit from it. `null` while the names have not loaded.
export function friendsFor(q = '', max = 8) {
  const v = V;
  if (!v?.people) return null;
  const ref = v.own?.seat || v.seat || null, focus = v.sc.focus;
  const k = String(q).trim().toLowerCase().replace(/^@/, '');
  let list = v.people.filter(p => !ref || p.seat.id !== ref.id);
  if (k) list = list.filter(p => p.n.toLowerCase().includes(k)).sort((a, b) => a.n.toLowerCase().indexOf(k) - b.n.toLowerCase().indexOf(k));
  else if (ref) list = list.map(p => ({ p, d: Math.hypot(p.seat.x - ref.x, p.seat.y - ref.y, p.seat.z - ref.z) })).sort((a, b) => a.d - b.d).map(x => x.p);
  return {
    total: list.length,
    list: list.slice(0, max).map(p => ({ id: p.seat.id, name: p.n, avatar: avatarSrc(p.a), color: p.color, cat: v.venue.catById?.[p.seat.cat]?.name || '', sameCat: !!ref && p.seat.cat === ref.cat, where: whereFrom(ref, p.seat, focus) })),
  };
}
// The camera goes to a friend found by name, and their label stays on them until another is found.
export function goFriend(seatId) {
  const v = V;
  const p = v?.people?.find(x => x.seat.id === seatId);
  if (!p) return false;
  v.found = seatId;
  v.labels = true;
  turnTo(v, p);
  if (v.layer) paintItems(v);
  return true;
}

// The fan's own pass changed (paid, switched off in My Passes): the pins again.
export function namesRefresh({ refetch = false } = {}) {
  const v = V;
  if (!v) return;
  if (refetch) { forgetNames(v.ctx.eventId); openNames(v.sc, v.ctx); return; }
  if (v.layer) { v.own = ownOf(v); paintItems(v); }
}

function ownOf(v) {
  try { return v.ctx.own?.() || null; } catch { return null; }
}

function build(v) {
  const { venue, sc } = v;
  // Each name with its seat in the model; names whose seat is not in it are left out.
  v.people = [];
  for (const x of v.data.names) {
    const i = venue.seatById.get(x.s);
    if (i === undefined) continue;
    const s = venue.seats[i];
    v.people.push({ ...x, seat: s, color: venue.catById?.[s.cat]?.color || '#e8501e' });
  }
  v.own = ownOf(v);
  // One centre per block with names: the middle of its seats, over the highest one.
  const want = new Set(v.people.map(p => p.seat.sec));
  if (v.own?.seat) want.add(v.own.seat.sec);
  const at = new Map();
  for (const s of venue.seats) {
    if (!want.has(s.sec)) continue;
    const a = at.get(s.sec) || { x: 0, z: 0, y: -1e9, n: 0 };
    a.x += s.x; a.z += s.z; a.y = Math.max(a.y, s.y + (s.standing ? 1.6 : 0)); a.n++;
    at.set(s.sec, a);
  }
  v.blocks = new Map();
  for (const p of v.people) {
    const a = at.get(p.seat.sec);
    if (!a) continue;
    const b = v.blocks.get(p.seat.sec) || { sec: p.seat.sec, name: p.seat.secName, cat: p.seat.cat, x: a.x / a.n, y: a.y + 3.4, z: a.z / a.n, people: [] };
    b.people.push(p);
    v.blocks.set(p.seat.sec, b);
  }
  v.layer = document.createElement('div');
  v.layer.className = 'sn-layer';
  v.layer.addEventListener('pointerdown', e => { if (e.target.closest('.sn-o')) e.stopPropagation(); });
  v.layer.addEventListener('click', e => onTap(v, e));
  sc.container.appendChild(v.layer);
  v.overlay = { dirty: true, place: (cam, w, h) => place(v, cam, w, h), drop: () => { if (V === v) closeNames(); } };
  sc.overlay = v.overlay;
  paintItems(v);
}

// The page elements for the current mode, made once per change of mode, list or pass (never per
// frame): at most MAX_OVERLAYS.
function paintItems(v) {
  v.layer.textContent = '';
  v.items = [];
  hideFriends(v);
  if (v.mode === 'overview') overviewItems(v);
  else if (v.mode === 'seat') seatItems(v);
  for (const it of v.items) v.layer.appendChild(it.el);
  v.overlay.dirty = true;
}

const img = (n, cls = 'sn-img') => `<img class="${cls}" data-src="${esc(avatarSrc(n))}" alt="" decoding="async" width="40" height="40">`;

function overviewItems(v) {
  const own = v.own;
  const blocks = [...v.blocks.values()].sort((a, b) => b.people.length - a.people.length);
  const room = MAX_OVERLAYS - (own?.seat ? 2 : 0);
  // The fan's own block has one pin, their orange one: its other fans ride on it as +N, so a
  // white pin with their own name never sits under it.
  const ownSec = own?.seat ? own.seat.sec : null;
  const shownBlocks = blocks.filter(b => b.sec !== ownSec);
  for (const b of shownBlocks.slice(0, Math.min(MAX_PINS, room))) {
    const n = b.people.length, shown = b.people.slice(0, 2);
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `sn-o sn-pin${v.open?.sec === b.sec ? ' is-on' : ''}`;
    el.dataset.block = b.sec;
    el.setAttribute('aria-label', `${n} ${n === 1 ? 'fan' : 'fans'} in ${b.name}`);
    el.innerHTML = `<span class="sn-stack">${shown.map(p => img(p.a)).join('')}</span><b data-no-i18n>${n === 1 ? esc(shown[0].n) : n === 2 ? '2' : `+${n - 2}`}</b>`;
    v.items.push({ el, x: b.x, y: b.y, z: b.z });
  }
  const found = v.found && v.people.find(p => p.seat.id === v.found);
  if (found) foundItem(v, found);
  if (own?.seat) {
    const s = own.seat;
    const dot = document.createElement('span');
    dot.className = 'sn-o sn-dot is-pulse';
    dot.style.setProperty('--c', '#e8501e');
    v.items.push({ el: dot, x: s.x, y: s.y + (s.standing ? 1.7 : 1.15), z: s.z });
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'sn-o sn-pin sn-me';
    el.dataset.block = s.sec;
    el.dataset.me = '1';
    const mine = own.avatar || v.people.find(x => x.seat.id === s.id)?.a || 1;
    const others = (v.blocks.get(s.sec)?.people || []).filter(x => x.seat.id !== s.id).length;
    el.setAttribute('aria-label', others ? `You, and ${others} more ${others === 1 ? 'fan' : 'fans'} in ${s.secName || 'your block'}` : 'You');
    el.innerHTML = `<span class="sn-stack">${img(mine)}</span><b>You${own.cat ? ` · ${esc(own.cat)}` : ''}</b>${others ? `<small class="sn-more" data-no-i18n>+${others}</small>` : ''}`;
    v.items.push({ el, x: s.x, y: s.y + (s.standing ? 3.4 : 2.9), z: s.z });
  }
}

// From a seat: the nearest fans ahead, six at most, each a glass label and a dot.
function seatItems(v) {
  const ref = v.seat;
  if (!ref) return;
  const f = v.sc.focus || { x: 0, z: 0 };
  // Where the view from the seat looks: the camera's own forward, else towards the stage.
  const e = v.sc.camera?.matrixWorld?.elements;
  const fx = e ? -e[8] : f.x - ref.x, fz = e ? -e[10] : f.z - ref.z, fl = Math.hypot(fx, fz) || 1;
  const near = [];
  for (const p of v.people) {
    const s = p.seat;
    if (s.id === ref.id) continue;
    const dx = s.x - ref.x, dz = s.z - ref.z, d = Math.hypot(dx, dz, s.y - ref.y);
    // Ahead: in a cone of about 35° each side of where the view from the seat looks (a fan
    // right beside or behind is in NEAR YOU over the venue instead).
    const along = (dx * fx + dz * fz) / fl, side = Math.abs(dz * fx - dx * fz) / fl;
    if (along < 0.6 || side > along * 0.7 || d > 90) continue;
    near.push({ p, d });
  }
  near.sort((a, b) => a.d - b.d);
  const list = near.slice(0, MAX_GLASS);
  // A friend found by name (Find friends) always has their label, wherever they sit.
  const found = v.found && v.people.find(p => p.seat.id === v.found);
  if (found && found.seat.id !== ref.id && !list.some(x => x.p === found)) list.unshift({ p: found, d: 0 });
  v.near = list;
  if (!list.length) return;
  showFriends(v, list);
  if (!v.labels && !found) return;
  for (const { p } of list) {
    const s = p.seat, y = s.y + (s.standing ? 1.75 : 1.2);
    const dot = document.createElement('span');
    dot.className = 'sn-o sn-dot';
    dot.style.setProperty('--c', p.color);
    v.items.push({ el: dot, x: s.x, y, z: s.z });
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `sn-o sn-glass${p.seat.id === v.found ? ' is-found' : ''}`;
    el.dataset.seat = s.id;
    el.innerHTML = `${img(p.a)}<span class="sn-glass-t"><b data-no-i18n>${esc(p.n)}</b><small>${esc(whereFrom(ref, s, f) + (s.sec === ref.sec && s.ri !== ref.ri ? (whereFrom(ref, s, f).startsWith('↑') ? ' ahead' : ' behind') : ''))}</small></span>`;
    v.items.push({ el, x: s.x, y, z: s.z });
  }
}

// The friend found by name over the venue: their glass label and a dot on their seat.
function foundItem(v, p) {
  const s = p.seat, y = s.y + (s.standing ? 1.75 : 1.2);
  const dot = document.createElement('span');
  dot.className = 'sn-o sn-dot is-pulse';
  dot.style.setProperty('--c', p.color);
  v.items.push({ el: dot, x: s.x, y, z: s.z });
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'sn-o sn-glass is-found';
  el.dataset.seat = s.id;
  el.innerHTML = `${img(p.a)}<span class="sn-glass-t"><b data-no-i18n>${esc(p.n)}</b><small>${esc(blockName(s))}</small></span>`;
  v.items.push({ el, x: s.x, y, z: s.z });
}

function showFriends(v, list) {
  const host = v.ctx.stage;
  if (!host) return;
  if (!v.friends) {
    v.friends = document.createElement('button');
    v.friends.type = 'button';
    v.friends.className = 'sn-friends';
    v.friends.addEventListener('click', () => {
      v.labels = !v.labels;
      paintItems(v);
    });
    host.appendChild(v.friends);
  }
  v.friends.hidden = false;
  // On the left, clear of the view's tools: beside their column on a phone, under their bar on
  // a computer.
  const t = document.getElementById('tools')?.getBoundingClientRect(), h = host.getBoundingClientRect();
  // A phone in the seat (laid out like a live stream): the tools are in the left corner at the
  // foot and the chat at the right, so the button sits up top, under the back arrow.
  const top = host.classList.contains('has-dock') && document.querySelector('.app-top')?.getBoundingClientRect();
  if (top?.height) {
    v.friends.style.left = '';
    v.friends.style.top = `${Math.round(top.bottom - h.top + 10)}px`;
    v.friends.style.transform = 'none';
    v.friends.classList.add('is-top');
  } else if (t?.width) {
    v.friends.classList.remove('is-top');
    const col = t.height > t.width;
    v.friends.style.left = `${Math.round(col ? t.right - h.left + 10 : 14)}px`;
    v.friends.style.top = `${Math.round(col ? t.top - h.top + 4 : t.bottom - h.top + 12)}px`;
    v.friends.style.transform = 'none';
  }
  v.friends.setAttribute('aria-pressed', String(v.labels));
  v.friends.setAttribute('aria-label', `${v.labels ? 'Hide' : 'Show'} ${list.length} ${list.length === 1 ? 'friend' : 'friends'} near you`);
  v.friends.innerHTML = `<span class="sn-stack">${list.slice(0, 3).map(({ p }) => `<img class="sn-img" src="${esc(avatarSrc(p.a))}" alt="" width="26" height="26" decoding="async">`).join('')}</span>${list.length} ${list.length === 1 ? 'FRIEND' : 'FRIENDS'}`;
}
function hideFriends(v) { if (v.friends) v.friends.hidden = true; }

// Called by the scene's render loop when the camera moved: a transform per element, no layout.
function place(v, cam, w, h) {
  if (!v.items.length) return;
  cam.updateMatrixWorld?.();
  const m = mul(cam.projectionMatrix.elements, cam.matrixWorldInverse.elements);
  for (const it of v.items) {
    const cw = m[3] * it.x + m[7] * it.y + m[11] * it.z + m[15];
    let on = cw > 0.1;
    let sx = 0, sy = 0;
    if (on) {
      sx = ((m[0] * it.x + m[4] * it.y + m[8] * it.z + m[12]) / cw + 1) * w / 2;
      sy = (1 - (m[1] * it.x + m[5] * it.y + m[9] * it.z + m[13]) / cw) * h / 2;
      on = sx > -80 && sx < w + 80 && sy > -40 && sy < h + 120;
    }
    if (on !== it.on) {
      it.on = on;
      it.el.hidden = !on;
      // An avatar loads the first time it is on screen; the element's size is read once then,
      // so moving it later is a whole-pixel transform and nothing else (no layout per frame).
      if (on && !it.loaded) {
        it.loaded = true;
        it.el.querySelectorAll('img[data-src]').forEach(i => { i.src = i.dataset.src; i.removeAttribute('data-src'); });
        it.dx = -it.el.offsetWidth / 2;
        it.dy = it.el.classList.contains('sn-dot') ? -it.el.offsetHeight / 2 : -it.el.offsetHeight - (it.el.classList.contains('sn-glass') ? LINE_H : 7);
      }
    }
    if (on) {
      const x = Math.round(sx + it.dx), y = Math.round(sy + it.dy);
      if (x !== it.px || y !== it.py) { it.px = x; it.py = y; it.el.style.transform = `translate3d(${x}px,${y}px,0)`; }
    }
  }
}
// a × b for column-major 4×4 matrices (three.js elements).
function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}

// ---------------------------------------------------------------- taps and the sheet

function onTap(v, e) {
  const glass = e.target.closest('.sn-glass');
  if (glass) { const p = v.people.find(x => x.seat.id === glass.dataset.seat); if (p) turnTo(v, p); return; }
  const pin = e.target.closest('.sn-pin');
  if (!pin) return;
  const b = v.blocks.get(pin.dataset.block);
  if (v.mode === 'overview' && v.sc.mode === 'overview') {
    const seat = b?.people[0]?.seat || v.own?.seat;
    if (seat) v.sc.frameCategory(seat.cat, { sec: pin.dataset.block, seat });
  }
  openSheet(v, b || { sec: pin.dataset.block, name: v.own?.seat?.secName || '', cat: v.own?.seat?.cat, people: [] });
}

// The camera turns to a fan's seat: from above it flies close; from a seat the view turns.
function turnTo(v, p) {
  const sc = v.sc;
  if (sc.mode === 'seat') sc.lookToward(p.seat);
  else if (sc.mode === 'overview') sc.lookAtPerson(p.seat);
}

function openSheet(v, b) {
  const host = v.ctx.stage;
  if (!host) return;
  v.open = b;
  v.find = '';
  if (!v.sheet) {
    v.sheet = document.createElement('section');
    v.sheet.className = 'sn-sheet';
    v.sheet.setAttribute('role', 'dialog');
    v.sheet.setAttribute('aria-label', 'Fans who signed their seat');
    v.sheet.addEventListener('click', e => sheetTap(v, e));
    v.sheet.addEventListener('input', e => { if (e.target.matches('[data-sn-find]')) { v.find = e.target.value; paintNear(v); } });
    v.sheet.addEventListener('keydown', e => { if (e.key === 'Escape') hideSheet(v); });
    host.appendChild(v.sheet);
  }
  v.sheet.hidden = false;
  paintSheet(v);
  paintItems(v);
}
function hideSheet(v) {
  if (!v.sheet || v.sheet.hidden) return;
  v.sheet.hidden = true;
  v.open = null;
  if (v.layer && v.mode === 'overview') paintItems(v);
}

function paintSheet(v) {
  const b = v.open, n = b.people.length;
  const newest = b.people[0];
  v.sheet.innerHTML = `
    <button class="sn-x" type="button" data-sn="close" aria-label="Close">${icon('i-x')}</button>
    <div class="sn-sheet-h">
      <div><h3>${n} ${n === 1 ? 'fan' : 'fans'} here</h3><p>signed their seat for ${esc(v.ctx.title)}</p></div>
      <button class="sn-round" type="button" data-sn="find" aria-label="Find a fan by name">${icon('i-search')}</button>
    </div>
    <label class="sn-find" hidden><input type="search" data-sn-find placeholder="Find a name" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="14" aria-label="Find a fan by name"></label>
    <p class="sn-k" data-sn-k></p>
    <ul class="sn-near" data-sn-near></ul>
    ${newest ? `<div class="sn-new">${img(newest.a).replace('data-src', 'src')}<span><b data-no-i18n>${esc(newest.n)}</b> <span>just joined · ${esc(b.name)}</span></span><button class="sn-see" type="button" data-sn-see="${esc(newest.seat.id)}">See</button></div>` : ''}`;
  paintNear(v);
}

// NEAR YOU: the four fans nearest the fan's own seat (else in this block), or the names found.
function paintNear(v) {
  const box = v.sheet.querySelector('[data-sn-near]'), k = v.sheet.querySelector('[data-sn-k]');
  const ref = v.own?.seat || null, focus = v.sc.focus;
  const q = v.find.trim().toLowerCase().replace(/^@/, '');
  let list, label;
  if (q) {
    list = v.people.filter(p => p.n.toLowerCase().includes(q)).slice(0, NEAR);
    label = 'FOUND';
  } else if (ref) {
    list = v.people.filter(p => p.seat.id !== ref.id)
      .map(p => ({ p, d: Math.hypot(p.seat.x - ref.x, p.seat.y - ref.y, p.seat.z - ref.z) }))
      .sort((a, b) => a.d - b.d).slice(0, NEAR).map(x => x.p);
    label = 'NEAR YOU';
  } else {
    list = v.open.people.slice(0, NEAR);
    label = `IN ${(v.open.name || 'THIS BLOCK').toUpperCase()}`;
  }
  k.textContent = label;
  box.innerHTML = list.length ? list.map(p => `<li><button type="button" data-sn-see="${esc(p.seat.id)}"><span class="sn-ring" style="--c:${esc(p.color)}"><img class="sn-img" src="${esc(avatarSrc(p.a))}" alt="" width="52" height="52" decoding="async"></span><b data-no-i18n>${esc(p.n)}</b><small>${esc(whereFrom(ref, p.seat, focus))}</small></button></li>`).join('')
    : `<li class="sn-none">${q ? 'No fan by that name yet.' : 'No names here yet.'}</li>`;
}

function sheetTap(v, e) {
  const act = e.target.closest('[data-sn]')?.dataset.sn;
  if (act === 'close') { hideSheet(v); return; }
  if (act === 'find') {
    const f = v.sheet.querySelector('.sn-find');
    f.hidden = !f.hidden;
    if (!f.hidden) f.querySelector('input').focus();
    else { v.find = ''; f.querySelector('input').value = ''; paintNear(v); }
    return;
  }
  const see = e.target.closest('[data-sn-see]')?.dataset.snSee;
  if (see) {
    const p = v.people.find(x => x.seat.id === see);
    if (p) turnTo(v, p);
  }
}
