// #tryon: Try the look. Looks for each kind of show (js/looks.js, STYLES), real people from the
// shops' own photos. Over the stage, a choice of who (everyone, women, Muslimah, men) and of the
// kind of show picks which looks walk;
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

const BODY_KEY = 'atv-outfit-body';
const CLICKS = 'atv-outfit-clicks';

// Who the looks are for: everyone, women (Muslimah looks too), Muslimah looks only, men.
const WHO = [['all', 'everyone'], ['f', 'women'], ['hijab', 'muslimah'], ['m', 'men']];
const ui = { at: 0, open: false, piece: '', fitFor: '', g: 'all', style: 'all', chosen: false, body: { height: '', weight: '', fit: 'regular' }, bound: false };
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
  const want = styleOf(style) ? style : 'all';
  if (!ui.chosen || want !== ui.style) { ui.chosen = true; choose({ style: want }); } else paint();
  follow();
}

// A new choice of who or kind of show: its looks take the runway, from the first, and the
// address follows (#tryon-<style>) so the page can be shared as it is.
function choose(next) {
  Object.assign(ui, next);
  if (ui.style !== 'all' && !looksFor(ui.g, ui.style).length) ui.style = 'all';
  run = looksFor(ui.g, ui.style).slice(0, RUNWAY);
  ui.at = 0;
  ui.open = false;
  ui.piece = '';
  ui.fitFor = '';
  el('tl-root').style.setProperty('--tl-n', String(run.length));
  el('tl-run').innerHTML = runHtml();
  paintFilters();
  paint();
  const hash = ui.style === 'all' ? '#tryon' : `#tryon-${ui.style}`;
  if (location.hash !== hash) history.replaceState(history.state, '', hash);
}

function shell() {
  return `<div class="tl-sticky">
    <div class="tl-stage" id="tl-stage" tabindex="-1" data-m="${DESIGN === 'k' ? MOB : ''}">
      <div class="tl-scene" aria-hidden="true">${runway()}</div>
      <div class="tl-head" data-v="${DESIGN}">
        <h1>Dress for the show</h1>
        <p>Looks for each kind of show, put together from Zalora and Blibli and worn by real people. Scroll to bring the next one forward, tap one to see every piece.</p>
        <div class="tl-filters">
          <p class="tl-for" id="tl-who" role="group" aria-label="Who"><span>For</span>${WHO.map(([g, label]) => `<button type="button" data-g="${g}">${label}</button>`).join('')}</p>
          <div class="tl-set" data-v="${DESIGN}">
            <p class="tl-set-cap"><span>Setlist</span><span>looks</span></p>
            ${DESIGN === 'k' ? '<button type="button" class="tl-pick" id="tl-pick" aria-expanded="false" aria-controls="tl-sheet"></button>' : ''}
            <ol class="tl-setlist" id="tl-chips" aria-label="Kind of show"></ol>
          </div>
        </div>
      </div>
      ${DESIGN === 'k' ? `<div class="tl-sheet" id="tl-sheet" aria-hidden="true" inert>
        <button type="button" class="tl-sheet-bg" data-sheet="close" tabindex="-1" aria-label="Close"></button>
        <div class="tl-sheet-card" role="dialog" aria-label="Kind of show">
          <p class="tl-sheet-head"><span>Choose a kind of show</span><button type="button" class="tl-sheet-x" data-sheet="close" aria-label="Close">${icon('i-x')}</button></p>
          <ol class="tl-tiles" id="tl-chips-sheet"></ol>
        </div>
      </div>` : ''}
      <div class="tl-lookhead" aria-live="polite">
        <p class="tl-kicker" id="tl-kicker"></p>
        <h2 id="tl-name"></h2>
      </div>
      <button type="button" class="tl-x" id="tl-close" aria-label="Back to the runway">${icon('i-x')}</button>
      <ul class="tl-run" id="tl-run"></ul>
      <div class="tl-openbar"><p class="tl-tap">Tap a dot to see the piece</p></div>
      <div class="tl-prog" id="tl-prog">
        <button type="button" class="tl-prev" id="tl-prev" aria-label="Previous look">${icon('i-back')}</button>
        <div class="tl-segs" id="tl-segs" role="group" aria-label="Looks"></div>
      </div>
    </div>
    <aside class="tl-side" aria-label="In this look">
      <div class="tl-side-head"><h2>In this look</h2><span id="tl-npieces"></span></div>
      <ol class="tl-pieces" id="tl-pieces"></ol>
      <div class="tl-foot">
        <p class="tl-total"><span id="tl-whole"></span><b id="tl-sum"></b></p>
        <p class="tl-like" id="tl-like" hidden>Similar: the exact piece in the photo is not sold now, so this is the closest one we found at an official store.</p>
        <p class="tl-aff">Each piece is bought on its shop’s own page. Some links earn us a commission; the price stays the same. <a href="#disclosure">How we earn</a></p>
      </div>
    </aside>
  </div>`;
}

// The looks on the runway, each with a numbered dot on every piece it wears.
function runHtml() {
  return run.map((l, i) => `<li class="tl-look" data-i="${i}" style="aspect-ratio:${l.size[0]} / ${l.size[1]}">
      <button type="button" class="tl-fig" data-look="${i}" aria-label="Look ${two(i + 1)}: ${esc(l.name)}" style="--photo:url('${new URL(photoOf(l), document.baseURI).href}')">
        <img src="${photoOf(l)}" alt="" width="${l.size[0]}" height="${l.size[1]}" draggable="false" decoding="async">
        <span class="tl-shade"></span>
      </button>
      <img class="tl-mirror" src="${photoOf(l)}" alt="" width="${l.size[0]}" height="${l.size[1]}" draggable="false" decoding="async">
      ${l.pins.map((p, n) => `<button type="button" class="tl-pin" data-pin="${esc(p.item)}" style="left:${p.x * 100}%;top:${p.y * 100}%"><b>${n + 1}</b><span>${esc(pieceById(p.item)?.name || '')}</span></button>`).join('')}
    </li>`).join('');
}

// Design options for the choice of kind of show, to pick from on the preview (?f=a, b, c or d):
//   a  setlist: numbered like the songs of the night, each with its count
//   b  tickets: a ticket stub per kind of show, the chosen one on paper
//   c  line-up: the names set like a festival poster, bigger the more looks they have
//   d  faces: a round photo of each kind's first look, like story highlights
//   e  wristbands: a festival wristband per kind of show, the chosen one in colour
//   f  mixer: a fader per kind of show, set to how many looks it has; the chosen one lit
//   g  stage screen: one LED panel naming the kind of show, arrows and dots to change it
//   h  vinyl: a record sleeve per kind of show with its first look; the chosen record slides out
//   i  title: the title goes on with the chosen kind of show, the others in a line under it
//   j  index: the names large, the chosen one lit with a photo of its first look
//   k  tiles: a photo tile per kind of show, the chosen one in colour
//   l  line-up: each kind of show with its looks standing in a row
const DESIGN = (() => { try { const f = new URLSearchParams(location.search).get('f') || ''; return /^[a-l]$/.test(f) ? f : 'a'; } catch { return 'a'; } })();
// On a phone, design k has three layouts (?m=1-3): 1 big cards in a row over the stage, 2 the
// cards along the foot of the stage, 3 the chosen kind on one card that opens every card in a sheet.
const MOB = (() => { try { const m = new URLSearchParams(location.search).get('m') || ''; return /^[1-3]$/.test(m) ? m : '1'; } catch { return '1'; } })();
const absUrl = path => new URL(path, document.baseURI).href;

// Who, as a line of words, and the kinds of show, each with how many looks it has for that
// choice of who.
function paintFilters() {
  el('tl-who').querySelectorAll('[data-g]').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.g === ui.g)); b.hidden = !looksFor(b.dataset.g).length; });
  const every = looksFor(ui.g);
  const rows = [{ id: 'all', label: 'Every show', n: every.length, lead: null, looks: every }, ...stylesFor(ui.g).map(s => {
    const list = looksFor(ui.g, s.id);
    return { ...s, n: list.length, lead: list[0], looks: list };
  })];
  const bg = l => `url('${absUrl(photoOf(l))}')`;
  const on = s => `data-style="${s.id}" aria-pressed="${s.id === ui.style}"`;
  const item = {
    a: (s, i) => `<button type="button" ${on(s)}><i>${two(i)}</i><span>${esc(s.label)}</span><b>${s.n}</b></button>`,
    b: s => `<button type="button" class="tl-stub" ${on(s)}><span>${esc(s.label)}</span><b>${s.n}</b></button>`,
    c: s => `<button type="button" ${on(s)} style="--n:${s.id === 'all' ? 0 : s.n}"><span>${esc(s.label)}</span><sup>${s.n}</sup></button>`,
    d: s => `<button type="button" ${on(s)}><span class="tl-face"${s.lead ? ` style="--photo:url('${absUrl(photoOf(s.lead))}')"` : ''}>${s.lead ? '' : `<b>${s.n}</b>`}</span><span>${esc(s.label)}</span>${s.lead ? `<small>${s.n}</small>` : ''}</button>`,
    e: s => `<button type="button" class="tl-band" ${on(s)}><span>${esc(s.label)}</span><b>${s.n}</b></button>`,
    f: s => `<button type="button" class="tl-ch" ${on(s)} style="--lv:${s.id === 'all' ? 1 : Math.min(1, s.n / RUNWAY)}"><b>${two(s.n)}</b><span class="tl-ch-track"><i></i></span><span>${esc(s.label)}</span></button>`,
    j: s => `<button type="button" ${on(s)}><span>${esc(s.label)}</span><sup>${s.n}</sup><span class="tl-ix-pic" style="--photo:${bg(s.looks[0])}"></span></button>`,
    k: s => `<button type="button" class="tl-tile${s.lead ? '' : ' is-all'}" ${on(s)} style="${s.lead ? `--p1:${bg(s.lead)}` : s.looks.slice(0, 3).map((l, n) => `--p${n + 1}:${bg(l)}`).join(';')}"><span class="tl-tile-pic"></span><span class="tl-tile-tx"><span>${esc(s.label)}</span><b>${s.n}</b></span></button>`,
    l: s => `<button type="button" ${on(s)}><span class="tl-lu-name">${esc(s.label)}</span><span class="tl-lu-strip">${s.looks.slice(0, RUNWAY).map(l => `<i style="--photo:${bg(l)}"></i>`).join('')}</span><b>${s.n}</b></button>`,
    h: s => `<button type="button" class="tl-vinyl" ${on(s)}><span class="tl-disc"></span><span class="tl-sleeve"${s.lead ? ` style="--photo:url('${absUrl(photoOf(s.lead))}')"` : ''}>${s.lead ? '' : `<b>${s.n}</b>`}</span><span class="tl-vlabel">${esc(s.label)}</span>${s.lead ? `<small>${s.n}</small>` : ''}</button>`,
  }[DESIGN];
  const box = el('tl-chips');
  box.className = { a: 'tl-setlist', b: 'tl-stubs', c: 'tl-bill', d: 'tl-faces', e: 'tl-bands', f: 'tl-mixer', g: 'tl-led', h: 'tl-vinyls', i: 'tl-say', j: 'tl-index', k: 'tl-tiles', l: 'tl-lineup' }[DESIGN];
  if (DESIGN === 'i') {
    // The title goes on with the chosen kind of show, in the accent; the others follow in a line.
    const cur = rows.find(s => s.id === ui.style) || rows[0];
    box.innerHTML = `<li class="tl-say-now"><span>${esc(cur.label)}</span><small>${cur.n} ${cur.n === 1 ? 'look' : 'looks'}</small></li>
      <li class="tl-say-alt"><span>or</span>${rows.filter(s => s !== cur).map(s => `<button type="button" ${on(s)}>${esc(s.label)}<sup>${s.n}</sup></button>`).join('')}</li>`;
    return;
  }
  if (DESIGN === 'g') {
    // One panel: the chosen kind of show in lights, arrows to the one before and after, a dot each.
    const i = Math.max(0, rows.findIndex(s => s.id === ui.style)), cur = rows[i];
    const prev = rows[(i - 1 + rows.length) % rows.length], next = rows[(i + 1) % rows.length];
    box.innerHTML = `<li class="tl-led-panel">
        <button type="button" class="tl-led-go" data-style="${prev.id}" aria-label="${esc(prev.label)}">${icon('i-back')}</button>
        <p class="tl-led-now"><small>Now showing</small><b>${esc(cur.label)}</b><span>${cur.n} ${cur.n === 1 ? 'look' : 'looks'}</span></p>
        <button type="button" class="tl-led-go is-next" data-style="${next.id}" aria-label="${esc(next.label)}">${icon('i-back')}</button>
      </li>
      <li class="tl-led-dots">${rows.map(s => `<button type="button" ${on(s)} aria-label="${esc(s.label)}"></button>`).join('')}</li>`;
    return;
  }
  box.innerHTML = rows.map((s, i) => `<li>${item(s, i)}</li>`).join('');
  if (DESIGN === 'k') {
    const cur = rows.find(s => s.id === ui.style) || rows[0];
    const pics = cur.lead ? `--p1:${bg(cur.lead)}` : cur.looks.slice(0, 3).map((l, n) => `--p${n + 1}:${bg(l)}`).join(';');
    el('tl-pick').innerHTML = `<span class="tl-pick-pic${cur.lead ? '' : ' is-all'}" style="${pics}"></span><span class="tl-pick-tx"><small>${cur.n} looks</small><b>${esc(cur.label)}</b></span><span class="tl-pick-go">Change</span>`;
    el('tl-chips-sheet').innerHTML = box.innerHTML;
    sheet(false);
  }
  // Where the row runs sideways (a phone), the chosen one is brought into it.
  const at = box.querySelector('[aria-pressed="true"]');
  if (at && box.scrollWidth > box.clientWidth) {
    const over = at.getBoundingClientRect().right - box.getBoundingClientRect().right + 24;
    if (over > 0) box.scrollLeft += over;
  }
}

// ---------------------------------------------------------------- the runway

// The runway running back to a soft light at the far end, a strip of light along each edge,
// brightest at the front, with a soft glow round it.
// The sheet of every kind of show (design k, phone layout 3).
function sheet(on) {
  const box = el('tl-sheet');
  if (!box) return;
  el('tl-stage').classList.toggle('is-sheet', on);
  el('tl-pick').setAttribute('aria-expanded', String(on));
  box.setAttribute('aria-hidden', String(!on));
  box.inert = !on;
}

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
  el('tl-kicker').textContent = `Look ${two(ui.at + 1)}`;
  el('tl-name').textContent = look().name;
  document.querySelectorAll('.tl-pin').forEach(p => p.classList.toggle('is-on', p.dataset.pin === ui.piece));
}

function paintSegs() {
  el('tl-segs').innerHTML = run.map((l, i) => `<button type="button" class="tl-seg${i === ui.at ? ' is-at' : i < ui.at ? ' is-done' : ''}" data-go="${i}" aria-current="${i === ui.at}">
      <span class="tl-bar"><i></i></span><span class="tl-seg-tx">${two(i + 1)}${i === ui.at ? ` <b>${esc(l.name)}</b>` : ''}</span>
    </button>`).join('');
}

// Every piece the person wears, from the top down, numbered like the dots on the photo.
function paintSide() {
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
  ui.piece = piecesOf(look())[0]?.o.id || '';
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
    const who = t.closest('[data-g]');
    if (who) { if (who.dataset.g !== ui.g) { choose({ g: who.dataset.g }); toTrack(); } return; }
    if (t.closest('#tl-pick')) { sheet(true); return; }
    if (t.closest('[data-sheet="close"]')) { sheet(false); return; }
    const style = t.closest('[data-style]');
    if (style) { if (style.dataset.style !== ui.style) { choose({ style: style.dataset.style }); toTrack(); } else sheet(false); return; }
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
  stage.addEventListener('pointerdown', e => { if (!ui.open && !e.target.closest('.tl-sheet, .tl-set')) x0 = e.clientX; });
  stage.addEventListener('pointerup', e => {
    if (x0 == null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) { swiped = true; setTimeout(() => { swiped = false; }, 0); walkTo(ui.at + (dx < 0 ? 1 : -1)); }
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (el('tl-stage').classList.contains('is-sheet')) sheet(false);
      else if (ui.open) closeLook();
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
