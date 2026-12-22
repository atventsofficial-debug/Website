// #tryon: Get show-ready (was Check your outfit). Looks for each kind of show (js/looks.js, STYLES), real people from the
// shops' own photos. Over the stage, a choice of who (everyone, women, men) and of the
// kind of show (a photo tile each; on a phone, from the address only) picks which looks walk;
// up to six of those looks walk a fashion-show runway in a dark hall: the one in front is lit at the end of the runway, the next
// two wait up it, smaller and dimmer, and the line moves on to the next look as the page scrolls
// down (the stage stays put meanwhile). A strip of light runs along each edge of the runway,
// brightest at the front. Tap the look in front to open it: it comes forward with a numbered
// dot on every piece the person wears, from the top down. On the right, In this look: the same
// pieces (js/outfits.js), each marked In the photo or Similar (the closest one we found when the
// exact piece is not sold), with the sizes the shop sells (and the one to take from the fan's
// height and weight, js/outfit-fit.js) and a button to the shop's page. Atvents sells nothing
// itself: every piece is bought on its shop's page, through the shop's affiliate link.
// #tryon-<style> opens the page on that kind of show (the concert pages link there).
import { SHOPS, buyLink, imgOf } from './outfits.js';
import { LOOKS, RUNWAY, photoOf, piecesOf, genderOf, looksFor, stylesFor, styleOf } from './looks.js';
import { sizeFor, sizesOf, bodySized } from './outfit-fit.js';
import { esc, icon, state, campaign } from './ui.js';
import { GEAR_CATS, gearOf, gearCat, shopeeHref, shopOf, packedKeys } from './gear.js';

const BODY_KEY = 'atv-outfit-body';
const LINKS = () => state.cfg?.shopLinks || {};
const CLICKS = 'atv-outfit-clicks';

// Who the looks are for: everyone, women (the looks with a hijab among them), men.
const WHO = [['all', 'everyone'], ['f', 'women'], ['m', 'men']];
const ui = { cat: 'outfit', at: 0, open: false, piece: '', fitFor: '', g: 'all', style: 'all', chosen: false, body: { height: '', weight: '', fit: 'regular' }, bound: false };
// The looks on the runway now, for the choice of who and kind of show.
let run = LOOKS.slice(0, RUNWAY);
let swiped = false, ticking = false;

const el = id => document.getElementById(id);
const rp = n => `Rp${Number(n).toLocaleString('id-ID')}`;
const two = n => String(n).padStart(2, '0');
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => matchMedia('(max-width: 760px)').matches;
const look = () => run[ui.at];
const pieceById = id => LOOKS.flatMap(piecesOf).find(p => p.o.id === id)?.o || null;

// ---------------------------------------------------------------- render

// style: the kind of show from the address (#tryon-<style>), or '' for all of them.
export function renderTryOn(style = '') {
  const root = el('tl-root');
  if (!root) return;
  if (!ui.bound) {
    try { Object.assign(ui.body, JSON.parse(localStorage.getItem(BODY_KEY) || '{}')); } catch { /* ignore */ }
    root.innerHTML = shell();
    bind(root);
    ui.bound = true;
    // The light on the look in front flickers on the first time the page opens.
    const stage = el('tl-stage');
    stage.classList.add('is-intro');
    setTimeout(() => stage.classList.remove('is-intro'), 1600);
  }
  // #tryon-<kind> opens one of the other kinds of things to bring (js/gear.js).
  const cat = gearCat(style) ? style : 'outfit';
  const want = cat === 'outfit' && styleOf(style) ? style : 'all';
  if (!ui.chosen || want !== ui.style || cat !== ui.cat) { ui.chosen = true; choose({ style: want, cat }); } else paint();
  follow();
}

// A new choice of who or kind of show: its looks take the runway, from the first, and the
// address follows (#tryon-<style>) so the page can be shared as it is.
function choose(next) {
  Object.assign(ui, next);
  if (ui.style !== 'all' && !looksFor(ui.g, ui.style).length) ui.style = 'all';
  run = ui.cat === 'outfit' ? looksFor(ui.g, ui.style).slice(0, RUNWAY) : gearOf(ui.cat).map(g => ({ name: g.name, gear: g }));
  ui.at = 0;
  ui.open = false;
  ui.piece = '';
  ui.fitFor = '';
  el('tl-root').style.setProperty('--tl-n', String(run.length));
  el('tl-run').innerHTML = runHtml();
  paintFilters();
  paint();
  const hash = ui.cat !== 'outfit' ? (ui.cat === 'gadget' ? '#gear' : `#gear-${ui.cat}`) : ui.style === 'all' ? '#tryon' : `#tryon-${ui.style}`;
  if (location.hash !== hash) history.replaceState(history.state, '', hash);
}

function shell() {
  return `<div class="tl-sticky">
    <div class="tl-stage" id="tl-stage" tabindex="-1">
      <div class="tl-scene" aria-hidden="true">${runway()}</div>
      <div class="tl-head">
        <div class="tl-cats" id="tl-cats" role="group" aria-label="What to get ready">${GEAR_CATS.map(c => `<button type="button" data-cat="${c.id}">${esc(c.label)}</button>`).join('')}</div>
        <h1 id="tl-title">Dress for the show</h1>
        <p id="tl-lede">Looks for each kind of show, put together from Zalora and Blibli and worn by real people. Scroll to bring the next one forward, tap one to see every piece.</p>
        <div class="tl-filters" id="tl-filters">
          <p class="tl-for" id="tl-who" role="group" aria-label="Who"><span>For</span>${WHO.map(([g, label]) => `<button type="button" data-g="${g}">${label}</button>`).join('')}</p>
          <ol class="tl-tiles" id="tl-chips" aria-label="Kind of show"></ol>
        </div>
      </div>
      <div class="tl-lookhead" aria-live="polite">
        <p class="tl-kicker" id="tl-kicker"></p>
        <h2 id="tl-name"></h2>
      </div>
      <button type="button" class="tl-x" id="tl-close" aria-label="Back to the runway">${icon('i-x')}</button>
      <ul class="tl-run" id="tl-run"></ul>
      <div class="tl-openbar"><p class="tl-tap">Tap a dot to see the piece</p></div>
      <div class="tl-bag" id="tl-bag" hidden></div>
      <div class="tl-prog" id="tl-prog">
        <button type="button" class="tl-prev" id="tl-prev" aria-label="Previous look">${icon('i-back')}</button>
        <div class="tl-segs" id="tl-segs" role="group" aria-label="Looks"></div>
      </div>
    </div>
    <aside class="tl-side" aria-label="In this look">
      <div class="tl-side-head"><h2 id="tl-sidetitle">In this look</h2><span id="tl-npieces"></span></div>
      <ol class="tl-pieces" id="tl-pieces"></ol>
      <div class="tl-foot" id="tl-foot">
        <p class="tl-total"><span id="tl-whole"></span><b id="tl-sum"></b></p>
        <p class="tl-like" id="tl-like" hidden>Similar: the exact piece in the photo is not sold now, so this is the closest one we found at an official store.</p>
        <p class="tl-aff">Each piece is bought on its shop’s own page. Some links earn us a commission; the price stays the same. <a href="#disclosure">How we earn</a></p>
      </div>
    </aside>
  </div>`;
}

// The looks on the runway, each with a numbered dot on every piece it wears.
function runHtml() {
  if (ui.cat !== 'outfit') return run.map((l, i) => `<li class="tl-look is-gear" data-i="${i}">
      <button type="button" class="tl-fig" data-look="${i}" aria-label="${two(i + 1)}: ${esc(l.name)}">
        <img src="assets/packing/${l.gear.pic}.webp" alt="" width="240" height="240" draggable="false" decoding="async">
      </button>
      <span class="tl-stand" aria-hidden="true"></span>
      <img class="tl-mirror" src="assets/packing/${l.gear.pic}.webp" alt="" width="240" height="240" draggable="false" decoding="async">
    </li>`).join('');
  return run.map((l, i) => `<li class="tl-look" data-i="${i}" style="aspect-ratio:${l.size[0]} / ${l.size[1]}">
      <button type="button" class="tl-fig" data-look="${i}" aria-label="Look ${two(i + 1)}: ${esc(l.name)}" style="--photo:url('${new URL(photoOf(l), document.baseURI).href}')">
        <img src="${photoOf(l)}" alt="" width="${l.size[0]}" height="${l.size[1]}" draggable="false" decoding="async">
        <span class="tl-shade"></span>
      </button>
      <img class="tl-mirror" src="${photoOf(l)}" alt="" width="${l.size[0]}" height="${l.size[1]}" draggable="false" decoding="async">
      ${l.pins.map((p, n) => `<button type="button" class="tl-pin" data-pin="${esc(p.item)}" style="left:${p.x * 100}%;top:${p.y * 100}%"><b>${n + 1}</b><span>${esc(pieceById(p.item)?.name || '')}</span></button>`).join('')}
    </li>`).join('');
}

const absUrl = path => `url('${new URL(path, document.baseURI).href}')`;

// Who, as a line of words, and the kinds of show as photo tiles, each with its first look (every
// show: the first three side by side) and how many looks it has for that choice of who; the ones
// not chosen wait in grey. A phone has no room for the tiles over the stage, so there the kind of
// show comes from the address (#tryon-<style>, as the concert pages link).
function paintFilters() {
  const c = gearCat(ui.cat);
  el('tl-cats').querySelectorAll('[data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === ui.cat)));
  el('tl-filters').hidden = !!c;
  el('tl-cats').hidden = !c;
  el('tl-title').textContent = c ? c.title : 'Dress for the show';
  el('tl-lede').textContent = c ? c.lede : 'Looks for each kind of show, put together from Zalora and Blibli and worn by real people. Scroll to bring the next one forward, tap one to see every piece.';
  el('tl-root').classList.toggle('is-gear', !!c);
  if (c) return;
  el('tl-who').querySelectorAll('[data-g]').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.g === ui.g)); b.hidden = !looksFor(b.dataset.g).length; });
  const every = looksFor(ui.g);
  const rows = [{ id: 'all', label: 'Every show', looks: every }, ...stylesFor(ui.g).map(s => ({ ...s, looks: looksFor(ui.g, s.id) }))];
  el('tl-chips').innerHTML = rows.map(s => {
    const pics = (s.id === 'all' ? s.looks.slice(0, 3) : s.looks.slice(0, 1)).map((l, n) => `--p${n + 1}:${absUrl(photoOf(l))}`).join(';');
    return `<li><button type="button" class="tl-tile${s.id === 'all' ? ' is-all' : ''}" data-style="${s.id}" aria-pressed="${s.id === ui.style}" style="${esc(pics)}">
      <span class="tl-tile-pic"></span><span class="tl-tile-tx"><span>${esc(s.label)}</span><b>${s.looks.length}</b></span></button></li>`;
  }).join('');
}

// ---------------------------------------------------------------- the runway

// The runway running back to a soft light at the far end, a strip of light along each edge,
// brightest at the front, with a soft glow round it.
function runway() {
  const g = (id, stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="1000">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
  return `<svg class="tl-walk" viewBox="0 0 1000 1000" preserveAspectRatio="none">
    <defs>
      <radialGradient id="tl-wk-end"><stop offset="0" stop-color="#dfe6ff" stop-opacity=".3"/><stop offset=".5" stop-color="#dfe6ff" stop-opacity=".08"/><stop offset="1" stop-color="#dfe6ff" stop-opacity="0"/></radialGradient>
      ${g('tl-wk-floor', [[0, '#1f2026'], [0.45, '#15161a'], [1, '#0f0f12']])}
      ${g('tl-wk-led', [[0, '#e8eeff', 0.06], [0.5, '#e8eeff', 0.5], [1, '#e8eeff', 0.95]])}
    </defs>
    <ellipse class="end" cx="500" cy="300" rx="260" ry="170" fill="url(#tl-wk-end)"/>
    <path class="walk" d="M452 300H548L910 1000H90Z" fill="url(#tl-wk-floor)"/>
    <path class="glow" d="M452 300L90 1000M548 300L910 1000" stroke="url(#tl-wk-led)"/>
    <path class="edge" d="M452 300L90 1000M548 300L910 1000" stroke="url(#tl-wk-led)"/>
  </svg>`;
}

function paint() {
  paintRun();
  paintSegs();
  paintSide();
}

// Where each look stands: in front, then one, two and three places up the runway, with
// [across, size, blur, opacity, how far back, how much of the light reaches it]; the ones that
// have walked leave to the left. On a phone only the next one waits.
const QUEUE = [[0, 1, 0, 1, 0, 1], [13, 0.46, 0.8, 1, 56, 0.45], [-9, 0.32, 1.6, 0.9, 74, 0.3], [4, 0.24, 2.4, 0, 84, 0.2]];
const GONE = [-46, 0.9, 2, 0, 0, 0.4];
function paintRun() {
  const small = phone();
  el('tl-stage').classList.toggle('is-open', ui.open);
  document.querySelectorAll('.tl-look').forEach(li => {
    const i = +li.dataset.i;
    const d = i - ui.at;
    const [x, s, b, o, y, l] = d < 0 ? GONE : QUEUE[Math.min(3, d)];
    const front = d === 0;
    li.style.setProperty('--x', String(x));
    li.style.setProperty('--s', String(ui.open && front ? 1.08 : s));
    li.style.setProperty('--b', `${ui.open && !front ? 8 : b}px`);
    li.style.setProperty('--o', String((ui.open && !front) || (small && d > 1) ? 0 : o));
    li.style.setProperty('--y', String(y));
    li.style.setProperty('--l', String(l));
    li.style.zIndex = String(10 - Math.abs(d));
    li.classList.toggle('is-front', front);
    li.querySelector('.tl-fig').tabIndex = (d === 0 || Math.abs(d) === 1) && !ui.open ? 0 : -1;
  });
  el('tl-prev').disabled = ui.at === 0;
  el('tl-kicker').textContent = ui.cat === 'outfit' ? `Look ${two(ui.at + 1)}` : `${gearCat(ui.cat).label} · ${two(ui.at + 1)}`;
  el('tl-name').textContent = look().name;
  paintBag();
  document.querySelectorAll('.tl-pin').forEach(p => p.classList.toggle('is-on', p.dataset.pin === ui.piece));
}

function paintSegs() {
  el('tl-segs').innerHTML = run.map((l, i) => `<button type="button" class="tl-seg${i === ui.at ? ' is-at' : i < ui.at ? ' is-done' : ''}" data-go="${i}" aria-current="${i === ui.at}">
      <span class="tl-bar"><i></i></span><span class="tl-seg-tx">${two(i + 1)}${i === ui.at ? ` <b>${esc(l.name)}</b>` : ''}</span>
    </button>`).join('');
}

// Every piece the person wears, from the top down, numbered like the dots on the photo.
function paintSide() {
  if (ui.cat !== 'outfit') { paintGearSide(); return; }
  el('tl-sidetitle').textContent = 'In this look';
  el('tl-foot').hidden = false;
  const list = piecesOf(look()), g = genderOf(look());
  el('tl-npieces').textContent = `${list.length} pieces`;
  el('tl-whole').textContent = `Whole look · ${list.length} pieces`;
  el('tl-sum').textContent = rp(list.reduce((n, p) => n + (p.o.price || 0), 0));
  el('tl-like').hidden = !list.some(p => p.like);
  el('tl-pieces').innerHTML = list.map(({ o, pin, like }) => {
    const open = ui.piece === o.id, sizes = sizesOf(o, g);
    const fit = suggested(o, g), shop = esc(SHOPS[o.shop]?.name || 'the shop');
    return `<li class="tl-piece${open ? ' is-open' : ''}">
      <button type="button" class="tl-row" data-piece="${esc(o.id)}" aria-expanded="${open}">
        <span class="tl-pic"><img src="${esc(imgOf(o))}" alt="" width="160" height="160" loading="lazy" referrerpolicy="no-referrer"><b class="tl-num">${pin}</b></span>
        <span class="tl-tx"><em>${esc(o.brand)}</em><b>${esc(o.name)}</b><small>${esc(o.color)} · ${rp(o.price)}</small><i class="${like ? 'is-like' : 'is-exact'}">${like ? 'Similar' : 'In the photo'}</i></span>
        <span class="tl-plus">${icon(open ? 'i-minus' : 'i-plus')}</span>
      </button>
      ${open ? `<div class="tl-more">
        ${sizes.length ? `<p class="tl-lbl">Size${fit ? ` <span>· we’d take ${esc(fit)}</span>` : ''}</p>
        <ul class="tl-sizes" aria-label="Sizes at the shop">${sizes.map(s => `<li class="tl-size${s === fit ? ' is-fit' : ''}" data-size="${esc(s)}">${esc(s)}</li>`).join('')}</ul>` : '<p class="tl-lbl">Size <span>· see the chart on the shop page</span></p>'}
        ${bodySized(o) ? fitForm(o) : ''}
        <a class="tl-buy" href="${esc(shopHref(o))}" target="_blank" rel="sponsored noopener" data-shop="${esc(o.id)}"><span>${o.url ? `Shop on ${shop}` : `Find it on ${shop}`}</span>${icon('i-out')}</a>
        ${o.url ? '' : `<p class="tl-gone">Its page at ${shop} is gone, so this searches the shop for it.</p>`}
      </div>` : ''}
    </li>`;
  }).join('');
}

// The kind of thing on the runway, each item with whether it is packed (ticked in a concert's
// checklist in the 3D Pass) and a button to find it on Shopee.
function paintGearSide() {
  const list = gearOf(ui.cat), have = packedKeys(), now = look()?.gear?.id;
  el('tl-sidetitle').textContent = gearCat(ui.cat).label;
  el('tl-npieces').textContent = list.length === 1 ? '1 item' : `${list.length} items`;
  el('tl-foot').hidden = true;
  el('tl-pieces').innerHTML = list.map((g, i) => {
    const open = ui.piece === g.id || (!ui.piece && g.id === now), packed = have.has(g.pack);
    return `<li class="tl-piece tl-gear${open ? ' is-open' : ''}">
      <button type="button" class="tl-row" data-piece="${esc(g.id)}" aria-expanded="${open}">
        <span class="tl-pic"><img src="assets/packing/${g.pic}.webp" alt="" width="160" height="160" loading="lazy"><b class="tl-num">${i + 1}</b></span>
        <span class="tl-tx"><b>${esc(g.name)}</b><small>${esc(g.why)}</small><i class="${packed ? 'is-exact' : 'is-like'}">${packed ? 'Packed' : 'Still to get'}</i></span>
        <span class="tl-plus">${icon(open ? 'i-minus' : 'i-plus')}</span>
      </button>
      ${open ? `<div class="tl-more">
        <a class="tl-buy" href="${esc(shopeeHref(g, LINKS(), { sub: `g-${clickId()}`, src: campaign()?.src || 'gear' }))}" target="_blank" rel="sponsored noopener" data-shop="${esc(g.id)}"><span>Find it on ${esc(shopOf(g, LINKS()))}</span>${icon('i-out')}</a>
        <p class="tl-gone">Prices and sellers are on ${esc(shopOf(g, LINKS()))}. Pick an official store where there is one.</p>
      </div>` : ''}
    </li>`;
  }).join('');
}

// Your bag: how much of the whole list is packed, from the checklist in the 3D Pass.
function paintBag() {
  const bag = el('tl-bag');
  if (!bag) return;
  const all = gearOf('gadget').concat(gearOf('comfort'), gearOf('merch')), have = packedKeys();
  const done = all.filter(g => have.has(g.pack)).length;
  bag.hidden = ui.cat === 'outfit' || ui.open;
  bag.innerHTML = `<span class="tl-bag-ic">${icon('i-bag')}</span><span class="tl-bag-tx"><b>Your bag</b><small>${have.size ? `${done} of ${all.length} packed` : 'Tick it off in your 3D Pass checklist'}</small></span>
    <span class="tl-bag-dots">${all.map(g => {
      const pic = `<img src="assets/packing/${g.pic}.webp" alt="${esc(g.name)}" width="240" height="240" loading="lazy">`;
      // Packed: green. Not yet: a tap finds it on the shop.
      return have.has(g.pack) ? `<span class="tl-bag-it is-in" title="${esc(g.name)}: packed">${pic}</span>`
        : `<a class="tl-bag-it" href="${esc(shopeeHref(g, LINKS(), { sub: `g-${clickId()}`, src: campaign()?.src || 'gear' }))}" target="_blank" rel="sponsored noopener" data-shop="${esc(g.id)}" title="${esc(g.name)}: find it on ${esc(shopOf(g, LINKS()))}">${pic}<em>${esc(shopOf(g, LINKS()))}</em></a>`;
    }).join('')}</span>
    <a class="tl-bag-go" href="#passes">Checklist ${icon('i-arrow')}</a>`;
}

// The size the fan's height and weight give for this piece, once they have told us.
function suggested(o, g) {
  if (!bodySized(o) || !ui.body.height || !ui.body.weight) return '';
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

// ---------------------------------------------------------------- the runway moving on

// The runway walks with the page. The page is as tall as one stage plus one step of scrolling
// per look (css: .tl); the stage stays put while it scrolls (.tl-sticky), each look holds the
// front for its step, and its bar fills as the fan scrolls through it.
// On a phone the page scrolls inside <body>, not the window (css/mobile.css).
const scroller = () => (getComputedStyle(document.documentElement).overflowY === 'hidden' ? document.body : document.scrollingElement);
function track() {
  const root = el('tl-root'), box = root.firstElementChild;
  const r = root.getBoundingClientRect(), top = parseFloat(getComputedStyle(box).top) || 0;
  return { y: top - r.top, step: (r.height - box.offsetHeight) / run.length, start: scroller().scrollTop + r.top - top };
}
function follow() {
  if (document.body.dataset.view !== 'tryon') return;
  const { y, step } = track();
  if (!(step > 0)) return;
  const t = Math.min(run.length - 0.001, Math.max(0, y / step)), i = Math.floor(t);
  el('tl-stage').style.setProperty('--p', (t - i).toFixed(3));
  if (i === ui.at) return;
  // Scrolling on to another look puts away the open one first.
  ui.open = false;
  go(i);
}
const onScroll = () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { ticking = false; follow(); });
};
// The buttons, a swipe and the arrow keys scroll the page to the look; the scrolling moves it.
function walkTo(i) {
  i = Math.max(0, Math.min(run.length - 1, i));
  const { step, start } = track();
  scroller().scrollTo({ top: start + i * step + 2, behavior: still() ? 'auto' : 'smooth' });
}

// After a new choice, back to the first look if the page had scrolled on past it.
function toTrack() {
  const { start } = track();
  if (scroller().scrollTop > start + 4) scroller().scrollTo({ top: start, behavior: 'auto' });
}

function go(i) {
  ui.at = i;
  ui.piece = '';
  ui.fitFor = '';
  paintRun();
  paintSegs();
  paintSide();
}

function openLook() {
  ui.open = true;
  ui.piece = look().gear ? look().gear.id : piecesOf(look())[0]?.o.id || '';
  paintRun();
  paintSide();
  el('tl-close').focus({ preventScroll: true });
}
function closeLook() {
  ui.open = false;
  paintRun();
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
    if (t.closest('#tl-close')) { closeLook(); return; }
    const cat = t.closest('[data-cat]');
    if (cat) { if (cat.dataset.cat !== ui.cat) { choose({ cat: cat.dataset.cat, style: 'all' }); toTrack(); } return; }
    const who = t.closest('[data-g]');
    if (who) { if (who.dataset.g !== ui.g) { choose({ g: who.dataset.g }); toTrack(); } return; }
    const style = t.closest('[data-style]');
    if (style) { if (style.dataset.style !== ui.style) { choose({ style: style.dataset.style }); toTrack(); } return; }
    if (t.closest('#tl-prev')) { walkTo(ui.at - 1); return; }
    const seg = t.closest('[data-go]');
    if (seg) { walkTo(+seg.dataset.go); return; }
    const fig = t.closest('[data-look]');
    if (fig) {
      const i = +fig.dataset.look;
      if (i === ui.at) { if (!ui.open) openLook(); } else walkTo(i);
      return;
    }
    const pin = t.closest('[data-pin]');
    if (pin) { ui.piece = pin.dataset.pin; paintRun(); paintSide(); return; }
    const row = t.closest('[data-piece]');
    if (row) { ui.piece = ui.piece === row.dataset.piece ? '' : row.dataset.piece; ui.fitFor = ''; paintRun(); paintSide(); return; }
    const fit = t.closest('[data-fit]');
    if (fit) { ui.fitFor = ui.fitFor === fit.dataset.fit ? '' : fit.dataset.fit; paintSide(); el('tl-fit')?.querySelector('input')?.focus(); }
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
  stage.addEventListener('pointerdown', e => { if (!ui.open && !e.target.closest('.tl-tiles')) x0 = e.clientX; });
  stage.addEventListener('pointerup', e => {
    if (x0 == null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) { swiped = true; setTimeout(() => { swiped = false; }, 0); walkTo(ui.at + (dx < 0 ? 1 : -1)); }
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (ui.open) closeLook();
      return;
    }
    if (ui.open || e.target.closest('input, select, .tl-side')) return;
    if (e.key === 'ArrowRight') walkTo(ui.at + 1);
    if (e.key === 'ArrowLeft') walkTo(ui.at - 1);
  });
  // Scrolling the window or <body>; capture, as a scroll inside an element does not bubble.
  document.addEventListener('scroll', onScroll, { passive: true, capture: true });
  window.addEventListener('resize', onScroll, { passive: true });
  matchMedia('(max-width: 760px)').addEventListener?.('change', () => paintRun());
}

// Leaving the page: the open look is put away.
export function stopTryOn() {
  if (ui.open && el('tl-stage')) closeLook();
}
