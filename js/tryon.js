// #tryon: Try the look. Six looks stand on a white runway, real people from the shops' own
// photos (js/looks.js); the one in front is sharp, the ones behind smaller and softer, and the
// runway moves on to the next look by itself. Tap the look in front to open it: it comes
// forward with a numbered dot on each piece in the photo. On the right, In this look: its
// pieces (js/outfits.js), each with its sizes (the size to take from the fan's height and
// weight, js/outfit-fit.js), Add to bag, its 3D model turning in 360° where there is one
// (js/outfit-3d.js, js/outfit-viewer.js) and the shop's page. The styling bag keeps what the fan
// picked, with the size, in this browser; each piece is bought on its shop's page through the
// shop's affiliate link.
import { SHOPS, buyLink, imgOf } from './outfits.js';
import { LOOKS, photoOf, piecesOf, genderOf } from './looks.js';
import { sizeFor, sizesOf } from './outfit-fit.js';
import { has3d, modelUrl } from './outfit-3d.js';
import { esc, icon, state, campaign } from './ui.js';

const BAG_KEY = 'atv-style-bag';
const BODY_KEY = 'atv-outfit-body';
const CLICKS = 'atv-outfit-clicks';
// How long each look stays in front before the runway moves on, and how long it waits after
// the fan touched it.
const STEP = 5000, IDLE = 12000;

const ui = { at: 0, open: false, piece: '', sizes: {}, fitFor: '', body: { height: '', weight: '', fit: 'regular' }, bound: false };
let timer = 0, viewer = null, viewerLoading = null, toastTimer = 0, swiped = false;

const el = id => document.getElementById(id);
const rp = n => `Rp${Number(n).toLocaleString('id-ID')}`;
const two = n => String(n).padStart(2, '0');
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => matchMedia('(max-width: 760px)').matches;
const look = () => LOOKS[ui.at];
const BAG_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

// ---------------------------------------------------------------- the bag

function readBag() {
  try { const v = JSON.parse(localStorage.getItem(BAG_KEY) || '[]'); return Array.isArray(v) ? v.filter(b => b && LOOKS.some(l => piecesOf(l).some(p => p.o.id === b.item))) : []; } catch { return []; }
}
function writeBag(list) {
  try { localStorage.setItem(BAG_KEY, JSON.stringify(list.slice(-40))); } catch { /* ignore */ }
}
// One line per piece: adding it again only changes its size.
function addToBag(id, size) {
  const list = readBag().filter(b => b.item !== id);
  list.push({ item: id, size: size || '', at: Date.now() });
  writeBag(list);
}
const pieceById = id => LOOKS.flatMap(piecesOf).find(p => p.o.id === id)?.o || null;

// ---------------------------------------------------------------- render

export function renderTryOn() {
  const root = el('tl-root');
  if (!root) return;
  if (!ui.bound) {
    try { Object.assign(ui.body, JSON.parse(localStorage.getItem(BODY_KEY) || '{}')); } catch { /* ignore */ }
    root.innerHTML = shell();
    bind(root);
    ui.bound = true;
  }
  paint();
  play();
}

function shell() {
  return `<div class="tl-stage" id="tl-stage" tabindex="-1">
      <div class="tl-head">
        <h1>Try the look.</h1>
        <p>Six looks for the show, head to toe. Tap a look, then a dot to see the piece.</p>
      </div>
      <div class="tl-lookhead" aria-live="polite">
        <p class="tl-kicker" id="tl-kicker"></p>
        <h2 id="tl-name"></h2>
      </div>
      <button type="button" class="tl-x" id="tl-close" aria-label="Back to the runway">${icon('i-x')}</button>
      <button type="button" class="tl-bagbtn" id="tl-bagbtn" aria-label="Styling bag">${BAG_ICON}<span id="tl-count">0</span></button>
      <ul class="tl-run" id="tl-run">${LOOKS.map((l, i) => `<li class="tl-look" data-i="${i}" style="aspect-ratio:${l.size[0]} / ${l.size[1]}">
          <button type="button" class="tl-fig" data-look="${i}" aria-label="Look ${two(i + 1)}: ${esc(l.name)}">
            <img src="${photoOf(l)}" alt="" width="${l.size[0]}" height="${l.size[1]}" draggable="false" decoding="async">
          </button>
          ${l.pins.map((p, n) => `<button type="button" class="tl-pin" data-pin="${esc(p.item)}" style="left:${p.x * 100}%;top:${p.y * 100}%"><b>${n + 1}</b><span>${esc(pieceById(p.item)?.name || '')}</span></button>`).join('')}
        </li>`).join('')}</ul>
      <p class="tl-tap">Tap a dot to shop the piece</p>
      <div class="tl-3d" id="tl-3d" hidden>
        <div class="tl-canvas" id="tl-canvas" aria-hidden="true"></div>
        <span class="tl-360">360°</span>
        <p class="tl-hint">${icon('i-reset')}<span>Drag to turn it all the way round</span></p>
        <div class="tl-loading" id="tl-loading" role="status" hidden><span></span>Loading the 3D model…</div>
        <button type="button" class="tl-x tl-x3d" id="tl-close3d" aria-label="Back to the look">${icon('i-x')}</button>
      </div>
      <div class="tl-prog" id="tl-prog">
        <button type="button" class="tl-prev" id="tl-prev" aria-label="Previous look">${icon('i-back')}</button>
        <div class="tl-segs" id="tl-segs" role="group" aria-label="Looks"></div>
      </div>
      <p class="tl-toast" id="tl-toast" role="status" hidden></p>
    </div>
    <aside class="tl-side" aria-label="In this look">
      <div class="tl-side-head"><h2>In this look</h2><span id="tl-npieces"></span></div>
      <ol class="tl-pieces" id="tl-pieces"></ol>
      <button type="button" class="tl-addlook" id="tl-addlook">Add the look to my bag ${icon('i-arrow')}</button>
    </aside>
    <div class="tl-bag" id="tl-bag" hidden>
      <div class="tl-bag-in" role="dialog" aria-label="Styling bag">
        <div class="tl-side-head"><h2>Styling bag</h2><button type="button" class="tl-x tl-x-bag" id="tl-bagclose" aria-label="Close">${icon('i-x')}</button></div>
        <ul class="tl-baglist" id="tl-baglist"></ul>
        <p class="tl-bagnote">Each piece is bought on its shop’s own page. Check the size chart there before you pay.</p>
      </div>
    </div>`;
}

function paint() {
  paintRun();
  paintSegs();
  paintSide();
  paintBag();
}

// Where each look stands: in front, then one, two and three places back on either side. On a
// phone the ones behind stand to the right only.
const SPOTS = [[0, 1, 0, 1, 0], [27, 0.8, 0.4, 1, 4], [43, 0.66, 2.2, 0.9, 9], [54, 0.56, 4.5, 0.55, 13]];
function paintRun() {
  const n = LOOKS.length, small = phone();
  el('tl-stage').classList.toggle('is-open', ui.open);
  document.querySelectorAll('.tl-look').forEach(li => {
    const i = +li.dataset.i;
    let d = ((i - ui.at) % n + n) % n;
    if (d > n / 2) d -= n;
    const [x, s, b, o, y] = SPOTS[Math.min(3, Math.abs(d))];
    const side = small ? 1 : Math.sign(d) || 1;
    const front = d === 0;
    li.style.setProperty('--x', `${small ? x * 0.85 + (front ? -14 : 8) : side * x}`);
    li.style.setProperty('--s', String(ui.open && front ? 1.08 : s));
    li.style.setProperty('--b', `${ui.open && !front ? 8 : b}px`);
    li.style.setProperty('--o', String((ui.open && !front) || (small && d < 0) ? 0 : o));
    li.style.setProperty('--y', String(y));
    li.style.zIndex = String(10 - Math.abs(d));
    li.classList.toggle('is-front', front);
    li.querySelector('.tl-fig').tabIndex = (d === 0 || Math.abs(d) === 1) && !ui.open ? 0 : -1;
  });
  el('tl-kicker').textContent = `Look ${two(ui.at + 1)}`;
  el('tl-name').textContent = look().name;
  document.querySelectorAll('.tl-pin').forEach(p => p.classList.toggle('is-on', p.dataset.pin === ui.piece));
}

function paintSegs() {
  el('tl-segs').innerHTML = LOOKS.map((l, i) => `<button type="button" class="tl-seg${i === ui.at ? ' is-at' : ''}" data-go="${i}" aria-current="${i === ui.at}">
      <span class="tl-bar"><i></i></span><span class="tl-seg-tx">${two(i + 1)}${i === ui.at ? ` <b>${esc(l.name)}</b>` : ''}</span>
    </button>`).join('');
}

function paintSide() {
  const list = piecesOf(look()), g = genderOf(look());
  el('tl-npieces').textContent = `${list.length} pieces`;
  el('tl-pieces').innerHTML = list.map(({ o, pin }) => {
    const open = ui.piece === o.id, sizes = sizesOf(o, g);
    const pick = ui.sizes[o.id] || (sizes.length === 1 ? sizes[0] : '');
    const fit = suggested(o, g);
    return `<li class="tl-piece${open ? ' is-open' : ''}">
      <button type="button" class="tl-row" data-piece="${esc(o.id)}" aria-expanded="${open}">
        <span class="tl-pic"><img src="${esc(imgOf(o))}" alt="" width="160" height="160" loading="lazy" referrerpolicy="no-referrer">${pin ? `<b class="tl-num">${pin}</b>` : ''}</span>
        <span class="tl-tx"><em>${esc(o.brand)}</em><b>${esc(o.name)}</b><small>${esc(o.color)} · ${rp(o.price)}</small><i>${pin ? 'In the photo' : 'Goes with it'}</i></span>
        <span class="tl-plus">${icon(open ? 'i-minus' : 'i-plus')}</span>
      </button>
      ${open ? `<div class="tl-more">
        <p class="tl-lbl">Size${fit ? ` <span>· we’d take ${esc(fit)}</span>` : ''}</p>
        <div class="tl-sizes" role="group" aria-label="Size">${sizes.map(s => `<button type="button" class="tl-size${s === pick ? ' is-on' : ''}${s === fit ? ' is-fit' : ''}" data-size="${esc(s)}" data-for="${esc(o.id)}" aria-pressed="${s === pick}">${esc(s)}</button>`).join('')}</div>
        ${sizes.length > 1 ? fitForm(o) : ''}
        <p class="tl-err" id="tl-err" role="alert" hidden>Pick a size first.</p>
        <button type="button" class="tl-add" data-add="${esc(o.id)}">Add to bag</button>
        <div class="tl-links">
          ${has3d(o.id) ? `<button type="button" class="tl-link" data-3d="${esc(o.id)}">${icon('i-cube')}See it in 3D</button>` : ''}
          <a class="tl-link" href="${esc(shopHref(o))}" target="_blank" rel="sponsored noopener" data-shop="${esc(o.id)}">Shop on ${esc(SHOPS[o.shop]?.name || 'the shop')} ${icon('i-out')}</a>
        </div>
      </div>` : ''}
    </li>`;
  }).join('');
}

// The size the fan's height and weight give for this piece, once they have told us.
function suggested(o, g) {
  if (o.cat === 'hat' || !ui.body.height || !ui.body.weight) return '';
  const s = sizeFor(o, { g, ...ui.body });
  return s.error ? '' : s.size;
}

function fitForm(o) {
  const b = ui.body, open = ui.fitFor === o.id;
  return `<button type="button" class="tl-fitlink" data-fit="${esc(o.id)}" aria-expanded="${open}">${b.height && b.weight ? 'Change my height and weight' : 'Not sure? Find my size'}</button>
    ${open ? `<form class="tl-fit" id="tl-fit" novalidate>
      <label><span>Height</span><input name="height" type="number" inputmode="numeric" min="120" max="230" placeholder="170" value="${esc(String(b.height || ''))}"><i>cm</i></label>
      <label><span>Weight</span><input name="weight" type="number" inputmode="numeric" min="30" max="250" placeholder="65" value="${esc(String(b.weight || ''))}"><i>kg</i></label>
      <label><span>Fit</span><select name="fit"><option value="regular"${b.fit !== 'loose' ? ' selected' : ''}>Regular</option><option value="loose"${b.fit === 'loose' ? ' selected' : ''}>Oversized</option></select></label>
    </form>` : ''}`;
}

function paintBag() {
  const list = readBag();
  el('tl-count').textContent = String(list.length);
  el('tl-bagbtn').classList.toggle('has', list.length > 0);
  el('tl-baglist').innerHTML = list.length ? list.map(b => {
    const o = pieceById(b.item);
    return `<li>
      <img src="${esc(imgOf(o))}" alt="" width="112" height="112" loading="lazy" referrerpolicy="no-referrer">
      <span class="tl-tx"><em>${esc(o.brand)}</em><b>${esc(o.name)}</b><small>${b.size === 'One size' ? 'One size' : b.size ? `Size ${esc(b.size)}` : 'Pick the size at the shop'} · ${rp(o.price)}</small></span>
      <a class="tl-shopbtn" href="${esc(shopHref(o))}" target="_blank" rel="sponsored noopener" data-shop="${esc(o.id)}">Shop on ${esc(SHOPS[o.shop]?.name || 'the shop')}</a>
      <button type="button" class="tl-rm" data-rm="${esc(o.id)}" aria-label="Take ${esc(o.name)} out of the bag">${icon('i-x')}</button>
    </li>`;
  }).join('') : '<li class="tl-empty">Nothing in your bag yet. Open a look and add the pieces you like.</li>';
}

function say(msg) {
  const t = el('tl-toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

// ---------------------------------------------------------------- the runway moving on

function play(wait = STEP) {
  clearTimeout(timer);
  const stage = el('tl-stage');
  const on = !ui.open && el('tl-3d').hidden && !still() && document.visibilityState !== 'hidden';
  stage.classList.toggle('is-playing', on && wait === STEP);
  if (!on) return;
  timer = setTimeout(() => { go(ui.at + 1); play(); }, wait);
}
// The fan took over: the runway waits a while before it moves on again.
const touched = () => { el('tl-stage').classList.remove('is-playing'); play(IDLE); };

function go(i) {
  ui.at = (i + LOOKS.length) % LOOKS.length;
  ui.piece = '';
  ui.fitFor = '';
  paintRun();
  paintSegs();
  paintSide();
}

function openLook() {
  ui.open = true;
  ui.piece = piecesOf(look())[0]?.o.id || '';
  paintRun();
  paintSide();
  play();
  el('tl-close').focus({ preventScroll: true });
}
function closeLook() {
  ui.open = false;
  paintRun();
  touched();
}

async function open3d(id) {
  const box = el('tl-3d'), load = el('tl-loading');
  box.hidden = false;
  load.hidden = false;
  play();
  try {
    if (!viewer) {
      viewerLoading ||= import('./outfit-viewer.js').then(m => m.createViewer(el('tl-canvas')));
      viewer = await viewerLoading;
    }
    await viewer.show(modelUrl(id));
  } catch {
    box.hidden = true;
    say('The 3D model did not load. Try again in a moment.');
  } finally {
    load.hidden = true;
  }
}
function close3d() {
  el('tl-3d').hidden = true;
  viewer?.clear();
  play();
}

// ---------------------------------------------------------------- shop links

const clickId = () => [...crypto.getRandomValues(new Uint8Array(9))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
function shopHref(o) {
  return buyLink(o, { links: state.cfg?.shopLinks || {}, sub: `o-${clickId()}`, src: campaign()?.src || 'tryon' });
}
function recordShop(id, href) {
  try {
    const list = JSON.parse(localStorage.getItem(CLICKS) || '[]');
    const sub = /aff_sub=([^&]+)/.exec(href)?.[1] || '';
    list.push({ item: id, sub: decodeURIComponent(sub), at: Date.now() });
    localStorage.setItem(CLICKS, JSON.stringify(list.slice(-100)));
  } catch { /* ignore */ }
}

// ---------------------------------------------------------------- events

function bind(root) {
  root.addEventListener('click', e => {
    if (swiped) { swiped = false; return; }
    const t = e.target;
    const shop = t.closest('[data-shop]');
    if (shop) { recordShop(shop.dataset.shop, shop.href); return; }
    if (t.closest('#tl-bagbtn')) { paintBag(); el('tl-bag').hidden = false; el('tl-bagclose').focus(); return; }
    if (t.closest('#tl-bagclose') || t === el('tl-bag')) { el('tl-bag').hidden = true; return; }
    const rm = t.closest('[data-rm]');
    if (rm) { writeBag(readBag().filter(b => b.item !== rm.dataset.rm)); paintBag(); return; }
    if (t.closest('#tl-close3d')) { close3d(); return; }
    if (t.closest('#tl-close')) { closeLook(); return; }
    if (t.closest('#tl-prev')) { go(ui.at - 1); touched(); return; }
    const seg = t.closest('[data-go]');
    if (seg) { ui.open = false; go(+seg.dataset.go); touched(); return; }
    const fig = t.closest('[data-look]');
    if (fig) {
      const i = +fig.dataset.look;
      if (i === ui.at) { if (!ui.open) openLook(); } else { go(i); touched(); }
      return;
    }
    const pin = t.closest('[data-pin]');
    if (pin) { ui.piece = pin.dataset.pin; paintRun(); paintSide(); return; }
    const row = t.closest('[data-piece]');
    if (row) { ui.piece = ui.piece === row.dataset.piece ? '' : row.dataset.piece; ui.fitFor = ''; paintRun(); paintSide(); if (!ui.open) touched(); return; }
    const size = t.closest('[data-size]');
    if (size) { ui.sizes[size.dataset.for] = size.dataset.size; paintSide(); return; }
    const fit = t.closest('[data-fit]');
    if (fit) { ui.fitFor = ui.fitFor === fit.dataset.fit ? '' : fit.dataset.fit; paintSide(); el('tl-fit')?.querySelector('input')?.focus(); return; }
    const add = t.closest('[data-add]');
    if (add) {
      const o = pieceById(add.dataset.add), sizes = sizesOf(o, genderOf(look()));
      const s = ui.sizes[o.id] || (sizes.length === 1 ? sizes[0] : '');
      if (!s) { el('tl-err').hidden = false; return; }
      addToBag(o.id, s);
      paintBag();
      say('Added to your styling bag');
      return;
    }
    const d3 = t.closest('[data-3d]');
    if (d3) { open3d(d3.dataset['3d']); return; }
    if (t.closest('#tl-addlook')) {
      const g = genderOf(look());
      for (const { o } of piecesOf(look())) {
        const sizes = sizesOf(o, g);
        addToBag(o.id, ui.sizes[o.id] || (sizes.length === 1 ? sizes[0] : suggested(o, g)));
      }
      paintBag();
      say('Look saved to your styling bag');
    }
  });
  // Height and weight: the size we'd take shows on the chips as they type.
  root.addEventListener('input', e => {
    const form = e.target.closest('#tl-fit');
    if (!form) return;
    const f = new FormData(form);
    ui.body = { height: String(f.get('height') || ''), weight: String(f.get('weight') || ''), fit: f.get('fit') === 'loose' ? 'loose' : 'regular' };
    try { localStorage.setItem(BODY_KEY, JSON.stringify(ui.body)); } catch { /* ignore */ }
    const g = genderOf(look()), o = pieceById(ui.fitFor), fit = o && suggested(o, g);
    document.querySelectorAll('.tl-size').forEach(b => b.classList.toggle('is-fit', b.dataset.size === fit));
    const lbl = form.closest('.tl-more')?.querySelector('.tl-lbl');
    if (lbl) lbl.innerHTML = `Size${fit ? ` <span>· we’d take ${esc(fit)}</span>` : ''}`;
  });
  root.addEventListener('submit', e => e.preventDefault());
  // Swipe the runway, and the arrow keys.
  const stage = el('tl-stage');
  let x0 = null;
  stage.addEventListener('pointerdown', e => { if (el('tl-3d').hidden && !ui.open) x0 = e.clientX; });
  stage.addEventListener('pointerup', e => {
    if (x0 == null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) { swiped = true; setTimeout(() => { swiped = false; }, 0); go(ui.at + (dx < 0 ? 1 : -1)); touched(); }
  });
  stage.addEventListener('mouseenter', () => { clearTimeout(timer); stage.classList.remove('is-playing'); });
  stage.addEventListener('mouseleave', () => play());
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!el('tl-bag').hidden) el('tl-bag').hidden = true;
      else if (!el('tl-3d').hidden) close3d();
      else if (ui.open) closeLook();
      return;
    }
    if (ui.open || !el('tl-3d').hidden || e.target.closest('input, select, .tl-side, .tl-bag')) return;
    if (e.key === 'ArrowRight') { go(ui.at + 1); touched(); }
    if (e.key === 'ArrowLeft') { go(ui.at - 1); touched(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.body.dataset.view === 'tryon') play(); });
  matchMedia('(max-width: 760px)').addEventListener?.('change', () => paintRun());
}

// Leaving the page: the runway stops and the 3D view stops drawing.
export function stopTryOn() {
  clearTimeout(timer);
  viewer?.dispose();
  viewer = null;
  viewerLoading = null;
  const box = el('tl-3d');
  if (box) box.hidden = true;
}
