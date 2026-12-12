// #tryon: Try the look. Six looks, real people from the shops' own photos (js/looks.js), wait
// their turn in the dark; the one in front is lit, the ones behind are smaller, softer and
// dimmer, and the line moves on to the next look by itself. Three ways to stage it, picked with
// the switch at the bottom while we choose one (STYLES): a concert stage with a lighting rig,
// a follow spot and the crowd in front; a fashion-show catwalk running back into the room; and
// the same dark stage with the look's pieces on a paper ticket. Tap the look in front to open it: it comes
// forward with a numbered dot on each piece in the photo, and Turn around shows the shop's own
// photos of the same person from the side and the back (js/looks.js, turn). On the right, In this look: its
// pieces (js/outfits.js), each with the sizes the shop sells (and the one to take from the fan's
// height and weight, js/outfit-fit.js), its 3D model turning in 360° where there is one
// (js/outfit-3d.js, js/outfit-viewer.js) and a button to the shop's page. Atvents sells nothing
// itself: every piece is bought on its shop's page, through the shop's affiliate link.
import { SHOPS, buyLink, imgOf } from './outfits.js';
import { LOOKS, photoOf, turnOf, piecesOf, genderOf } from './looks.js';
import { sizeFor, sizesOf } from './outfit-fit.js';
import { has3d, modelUrl } from './outfit-3d.js';
import { esc, icon, state, campaign } from './ui.js';

const BODY_KEY = 'atv-outfit-body';
const CLICKS = 'atv-outfit-clicks';
// How long each look stays in front before the runway moves on, and how long it waits after
// the fan touched it.
const STEP = 5000, IDLE = 12000;

const STYLES = [['panggung', 'Stage'], ['catwalk', 'Catwalk'], ['tiket', 'Ticket']];
const STYLE_KEY = 'atv-tl-style';
const SIDES = { front: 'Front view', side: 'Side view', back: 'Back view' };
const ui = { at: 0, open: false, turn: -1, piece: '', fitFor: '', style: 'panggung', body: { height: '', weight: '', fit: 'regular' }, bound: false };
let timer = 0, viewer = null, viewerLoading = null, toastTimer = 0, swiped = false;

const el = id => document.getElementById(id);
const rp = n => `Rp${Number(n).toLocaleString('id-ID')}`;
const two = n => String(n).padStart(2, '0');
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => matchMedia('(max-width: 760px)').matches;
const look = () => LOOKS[ui.at];
const pieceById = id => LOOKS.flatMap(piecesOf).find(p => p.o.id === id)?.o || null;

// ---------------------------------------------------------------- render

export function renderTryOn() {
  const root = el('tl-root');
  if (!root) return;
  if (!ui.bound) {
    try { Object.assign(ui.body, JSON.parse(localStorage.getItem(BODY_KEY) || '{}')); } catch { /* ignore */ }
    const asked = new URLSearchParams(location.search).get('gaya');
    let kept = '';
    try { kept = localStorage.getItem(STYLE_KEY) || ''; } catch { /* ignore */ }
    ui.style = STYLES.some(([k]) => k === asked) ? asked : STYLES.some(([k]) => k === kept) ? kept : 'panggung';
    root.dataset.style = ui.style;
    root.innerHTML = shell();
    bind(root);
    ui.bound = true;
    // The spot flickers on the first time the page opens.
    const stage = el('tl-stage');
    stage.classList.add('is-intro');
    setTimeout(() => stage.classList.remove('is-intro'), 1600);
  }
  paint();
  play();
}

function shell() {
  return `<div class="tl-stage" id="tl-stage" tabindex="-1">
      <div class="tl-scene" aria-hidden="true">${rig()}${catwalk()}<span class="tl-lamp"></span><span class="tl-beam"></span></div>
      <div class="tl-head">
        <h1>Dress for the show</h1>
        <p>Six looks put together from Zalora and Blibli, worn by real people. Tap one to see every piece and where to get it.</p>
      </div>
      <div class="tl-lookhead" aria-live="polite">
        <p class="tl-kicker" id="tl-kicker"></p>
        <h2 id="tl-name"></h2>
      </div>
      <button type="button" class="tl-x" id="tl-close" aria-label="Back to the runway">${icon('i-x')}</button>
      <ul class="tl-run" id="tl-run">${LOOKS.map((l, i) => `<li class="tl-look" data-i="${i}" style="aspect-ratio:${l.size[0]} / ${l.size[1]}">
          <button type="button" class="tl-fig" data-look="${i}" aria-label="Look ${two(i + 1)}: ${esc(l.name)}" style="--photo:url('${photoOf(l)}')">
            <img src="${photoOf(l)}" alt="" width="${l.size[0]}" height="${l.size[1]}" draggable="false" decoding="async">
            <span class="tl-shade"></span>
          </button>
          <img class="tl-mirror" src="${photoOf(l)}" alt="" width="${l.size[0]}" height="${l.size[1]}" draggable="false" decoding="async">
          ${l.pins.map((p, n) => `<button type="button" class="tl-pin" data-pin="${esc(p.item)}" style="left:${p.x * 100}%;top:${p.y * 100}%"><b>${n + 1}</b><span>${esc(pieceById(p.item)?.name || '')}</span></button>`).join('')}
        </li>`).join('')}</ul>
      ${crowd()}
      <div class="tl-openbar"><p class="tl-tap">Tap a dot to see the piece</p><button type="button" class="tl-turnbtn" id="tl-turnbtn">${icon('i-turn')}Turn around</button></div>
      <div class="tl-turn" id="tl-turn" hidden>
        <div class="tl-turn-fig" id="tl-turn-fig"></div>
        <p class="tl-turn-note">Drag to turn · the shop’s own photos</p>
        <div class="tl-turn-bar" id="tl-turn-bar" role="group" aria-label="Side"></div>
        <button type="button" class="tl-x tl-xturn" id="tl-closeturn" aria-label="Back to the look">${icon('i-x')}</button>
      </div>
      <div class="tl-3d" id="tl-3d" hidden>
        <div class="tl-canvas" id="tl-canvas" aria-hidden="true"></div>
        <span class="tl-360">360°</span>
        <p class="tl-hint">${icon('i-turn')}<span>Drag to turn it all the way round</span></p>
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
      <div class="tl-ticket-head"><p id="tl-tkno"></p><h2 id="tl-tkname"></h2></div>
      <div class="tl-side-head"><h2>In this look</h2><span id="tl-npieces"></span></div>
      <ol class="tl-pieces" id="tl-pieces"></ol>
      <div class="tl-foot">
        <p class="tl-total"><span id="tl-whole"></span><b id="tl-sum"></b></p>
        <a class="tl-golook" id="tl-golook" target="_blank" rel="sponsored noopener">Shop the piece in the photo ${icon('i-out')}</a>
        <p class="tl-aff">Each piece is bought on its shop’s own page. Some links earn us a commission; the price stays the same. <a href="#disclosure">How we earn</a></p>
      </div>
    </aside>
    <nav class="tl-switch" aria-label="Version">${STYLES.map(([k, name], n) => `<button type="button" data-style="${k}" aria-pressed="${k === ui.style}"><b>${n + 1}</b>${name}</button>`).join('')}</nav>`;
}

// ---------------------------------------------------------------- the scenery

// The same people in the crowd every time: a small seeded random.
function seeded(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f1 = n => n.toFixed(1);

// Stage: the lighting truss across the top, its fixtures off but the one over the look in front.
function rig() {
  let lattice = '', lamps = '';
  for (let x = 0; x <= 1600; x += 28) lattice += `M${x} 10L${x + 14} 34L${x + 28} 10`;
  for (let x = 40; x <= 1560; x += 128) {
    if (Math.abs(x - 800) < 120) continue;
    lamps += `<g transform="translate(${x} 34)"><rect x="-3" y="0" width="6" height="7" rx="1"/><path d="M-10 7h20l-3 18h-14z"/><circle cx="0" cy="25" r="6" class="lens"/></g>`;
  }
  return `<svg class="tl-rig" viewBox="0 0 1600 64" preserveAspectRatio="xMidYMin slice"><path class="chord" d="M0 10H1600M0 34H1600"/><path class="lattice" d="${lattice}"/>${lamps}</svg>`;
}

// Catwalk: the runway running back to the door the models come out of, lights along its edges,
// the front row seated either side, and the lighting bar overhead.
function catwalk() {
  const rnd = seeded(11);
  const L = t => 440 - 330 * t, R = t => 560 + 330 * t, Y = t => 300 + 700 * t;
  let lights = '', seats = '', bar = '';
  for (let i = 0; i <= 26; i++) {
    const t = (i / 26) ** 1.7, r = 1.2 + 4.2 * t;
    lights += `<ellipse cx="${f1(L(t) + 4 + 6 * t)}" cy="${f1(Y(t))}" rx="${f1(r * 0.8)}" ry="${f1(r * 0.5)}"/><ellipse cx="${f1(R(t) - 4 - 6 * t)}" cy="${f1(Y(t))}" rx="${f1(r * 0.8)}" ry="${f1(r * 0.5)}"/>`;
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 1; i <= 22; i++) {
      const t = (i / 22) ** 1.5, r = 3 + 15 * t, off = (36 + row * 52) * (0.25 + t);
      const y = Y(t) - r * 1.6 - row * 10 * t;
      const j = (rnd() - 0.5) * 6 * t;
      seats += `<circle cx="${f1(L(t) - off + j)}" cy="${f1(y)}" r="${f1(r)}"/><circle cx="${f1(R(t) + off - j)}" cy="${f1(y)}" r="${f1(r)}"/>`;
    }
  }
  for (let x = 30; x < 1000; x += 47) bar += `<circle cx="${x}" cy="22" r="3"/>`;
  return `<svg class="tl-walk" viewBox="0 0 1000 1000" preserveAspectRatio="none">
    <defs><linearGradient id="tl-walkfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26262b"/><stop offset=".35" stop-color="#141417"/><stop offset="1" stop-color="#0d0d0f"/></linearGradient>
    <radialGradient id="tl-door" cx=".5" cy=".9" r=".5"><stop offset="0" stop-color="#f4f6ff" stop-opacity=".95"/><stop offset=".6" stop-color="#c9d2ea" stop-opacity=".35"/><stop offset="1" stop-color="#c9d2ea" stop-opacity="0"/></radialGradient></defs>
    <rect class="door-glow" x="340" y="60" width="320" height="280" fill="url(#tl-door)"/>
    <rect class="door" x="476" y="186" width="48" height="114"/>
    <path class="walk" d="M440 300L560 300L890 1000L110 1000Z" fill="url(#tl-walkfill)"/>
    <path class="edge" d="M440 300L110 1000M560 300L890 1000"/>
    <g class="lights">${lights}</g><g class="seats">${seats}</g><g class="bar">${bar}</g>
  </svg>`;
}

// Stage: the crowd in front, out of focus, a few phones up.
function crowd() {
  const rnd = seeded(7);
  let body = '', phones = '';
  for (let x = -30; x < 1240; x += 30 + rnd() * 22) {
    const h = 64 + rnd() * 26, r = 14 + rnd() * 5;
    body += `<ellipse cx="${f1(x)}" cy="${f1(h)}" rx="${f1(r * 0.86)}" ry="${f1(r)}"/><path d="M${f1(x - r * 2.6)} 150C${f1(x - r * 2.4)} ${f1(h + r * 1.4)} ${f1(x - r)} ${f1(h + r * 0.9)} ${f1(x)} ${f1(h + r * 0.9)}S${f1(x + r * 2.4)} ${f1(h + r * 1.4)} ${f1(x + r * 2.6)} 150Z"/>`;
    if (rnd() < 0.11) {
      const top = 14 + rnd() * 18, side = rnd() < 0.5 ? -1 : 1, hx = x + side * r * 1.6;
      body += `<path d="M${f1(x + side * r * 1.2)} ${f1(h + r * 1.2)}L${f1(hx)} ${f1(top + 22)}" class="arm"/>`;
      phones += `<rect x="${f1(hx - 6)}" y="${f1(top)}" width="12" height="21" rx="2"/><rect class="screen" x="${f1(hx - 4.5)}" y="${f1(top + 1.6)}" width="9" height="17" rx="1"/>`;
    }
  }
  return `<svg class="tl-crowd" viewBox="0 0 1200 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="tl-crowdfill" gradientUnits="userSpaceOnUse" x1="0" y1="44" x2="0" y2="132"><stop offset="0" stop-color="#1e1816"/><stop offset=".4" stop-color="#090706"/><stop offset="1" stop-color="#040303"/></linearGradient></defs><g class="ppl">${body}</g><g class="phone">${phones}</g></svg>`;
}

function paint() {
  paintRun();
  paintSegs();
  paintSide();
}

// Where each look stands: in front, then one, two and three places back on either side, with
// [across, size, blur, opacity, how far back, how much of the light reaches it]. On a phone the
// ones behind stand to the right only. On the catwalk they wait in line up the runway instead,
// and the ones that have walked leave to the left.
const SPOTS = [[0, 1, 0, 1, 0, 1], [27, 0.8, 0.4, 1, 4, 0.34], [43, 0.66, 2.2, 0.9, 9, 0.22], [54, 0.56, 4.5, 0.7, 13, 0.15]];
const QUEUE = [[0, 1, 0, 1, 0, 1], [13, 0.46, 0.8, 1, 56, 0.45], [-9, 0.32, 1.6, 0.9, 74, 0.3], [4, 0.24, 2.4, 0, 84, 0.2]];
const GONE = [-46, 0.9, 2, 0, 0, 0.4];
function paintRun() {
  const n = LOOKS.length, small = phone();
  el('tl-stage').classList.toggle('is-open', ui.open);
  document.querySelectorAll('.tl-look').forEach(li => {
    const i = +li.dataset.i;
    let d = ((i - ui.at) % n + n) % n;
    if (d > n / 2) d -= n;
    const walk = ui.style === 'catwalk';
    const [x, s, b, o, y, l] = walk ? (d < 0 ? GONE : QUEUE[Math.min(3, d)]) : SPOTS[Math.min(3, Math.abs(d))];
    const side = small || walk ? 1 : Math.sign(d) || 1;
    const front = d === 0;
    li.style.setProperty('--x', `${small && !walk ? x * 0.85 + (front ? -14 : 8) : side * x}`);
    li.style.setProperty('--s', String(ui.open && front ? 1.08 : s));
    li.style.setProperty('--b', `${ui.open && !front ? 8 : b}px`);
    li.style.setProperty('--o', String((ui.open && !front) || (small && d < 0) || (small && walk && d > 1) ? 0 : o));
    li.style.setProperty('--y', String(y));
    li.style.setProperty('--l', String(l));
    li.style.zIndex = String(10 - Math.abs(d));
    li.classList.toggle('is-front', front);
    li.querySelector('.tl-fig').tabIndex = (d === 0 || Math.abs(d) === 1) && !ui.open ? 0 : -1;
  });
  el('tl-stage').style.setProperty('--fx', small && ui.style !== 'catwalk' ? '-14' : '0');
  el('tl-turnbtn').hidden = !look().turn;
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
  el('tl-tkno').textContent = `Look ${two(ui.at + 1)} of ${two(LOOKS.length)}`;
  el('tl-tkname').textContent = look().name;
  el('tl-whole').textContent = `Whole look · ${list.length} pieces`;
  el('tl-sum').textContent = rp(list.reduce((n, p) => n + (p.o.price || 0), 0));
  // The big button goes to the piece in the photo, the one the look is about.
  const main = list.find(p => p.pin)?.o || list[0].o, cta = el('tl-golook');
  cta.href = shopHref(main);
  cta.dataset.shop = main.id;
  el('tl-pieces').innerHTML = list.map(({ o, pin }) => {
    const open = ui.piece === o.id, sizes = sizesOf(o, g);
    const fit = suggested(o, g);
    return `<li class="tl-piece${open ? ' is-open' : ''}">
      <button type="button" class="tl-row" data-piece="${esc(o.id)}" aria-expanded="${open}">
        <span class="tl-pic"><img src="${esc(imgOf(o))}" alt="" width="160" height="160" loading="lazy" referrerpolicy="no-referrer">${pin ? `<b class="tl-num">${pin}</b>` : ''}</span>
        <span class="tl-tx"><em>${esc(o.brand)}</em><b>${esc(o.name)}</b><small>${esc(o.color)} · ${rp(o.price)}</small><i>${pin ? 'In the photo' : 'Goes with it'}</i></span>
        <span class="tl-plus">${icon(open ? 'i-minus' : 'i-plus')}</span>
      </button>
      ${open ? `<div class="tl-more">
        <p class="tl-lbl">Size${fit ? ` <span>· we’d take ${esc(fit)}</span>` : ''}</p>
        <ul class="tl-sizes" aria-label="Sizes at the shop">${sizes.map(s => `<li class="tl-size${s === fit ? ' is-fit' : ''}" data-size="${esc(s)}">${esc(s)}</li>`).join('')}</ul>
        ${sizes.length > 1 ? fitForm(o) : ''}
        <a class="tl-buy" href="${esc(shopHref(o))}" target="_blank" rel="sponsored noopener" data-shop="${esc(o.id)}"><span>Shop on ${esc(SHOPS[o.shop]?.name || 'the shop')}</span>${icon('i-out')}</a>
        ${has3d(o.id) ? `<div class="tl-links"><button type="button" class="tl-link" data-3d="${esc(o.id)}">${icon('i-cube')}See it in 3D</button></div>` : ''}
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
  const stage = el('tl-stage');
  stage.classList.remove('is-cue');
  void stage.offsetWidth;
  stage.classList.add('is-cue');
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
  closeTurn();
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

// Turn around: the look in front, close up, from each side the shop photographed it.
function openTurn() {
  const l = look();
  if (!l.turn) return;
  const [w, h] = l.turn.size;
  const fig = el('tl-turn-fig');
  fig.style.setProperty('--ar', String(w / h));
  fig.innerHTML = l.turn.sides.map((s, i) => `<img src="${turnOf(l, s)}" alt="${esc(l.name)}, ${SIDES[s].toLowerCase()}" width="${w}" height="${h}" draggable="false" decoding="async"${i ? ' loading="lazy"' : ' class="is-on"'}>`).join('');
  el('tl-turn-bar').innerHTML = l.turn.sides.map((s, i) => `<button type="button" data-turn="${i}" aria-pressed="${i === 0}">${SIDES[s]}</button>`).join('');
  ui.turn = 0;
  el('tl-turn').hidden = false;
  el('tl-stage').classList.add('is-turning');
  play();
  el('tl-closeturn').focus({ preventScroll: true });
}
function turnTo(i, dir) {
  const imgs = [...el('tl-turn-fig').children], n = imgs.length;
  i = (i % n + n) % n;
  if (i === ui.turn || !n) return;
  const from = imgs[ui.turn], to = imgs[i];
  imgs.forEach(im => { if (im !== from && im !== to) im.className = ''; });
  from.style.setProperty('--d', String(dir));
  to.style.setProperty('--d', String(dir));
  from.className = 'is-out';
  to.className = 'is-on';
  ui.turn = i;
  el('tl-turn-bar').querySelectorAll('[data-turn]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.turn === i)));
}
function closeTurn() {
  if (ui.turn < 0) return;
  ui.turn = -1;
  el('tl-turn').hidden = true;
  el('tl-stage').classList.remove('is-turning');
  el('tl-turnbtn').focus({ preventScroll: true });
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
    const sw = t.closest('.tl-switch [data-style]');
    if (sw) {
      ui.style = sw.dataset.style;
      root.dataset.style = ui.style;
      try { localStorage.setItem(STYLE_KEY, ui.style); } catch { /* ignore */ }
      root.querySelectorAll('.tl-switch [data-style]').forEach(b => b.setAttribute('aria-pressed', String(b === sw)));
      paintRun();
      return;
    }
    const shop = t.closest('[data-shop]');
    if (shop) { recordShop(shop.dataset.shop, shop.href); return; }
    if (t.closest('#tl-close3d')) { close3d(); return; }
    if (t.closest('#tl-turnbtn')) { openTurn(); return; }
    if (t.closest('#tl-closeturn')) { closeTurn(); return; }
    const side = t.closest('[data-turn]');
    if (side) { turnTo(+side.dataset.turn, +side.dataset.turn > ui.turn ? -1 : 1); return; }
    if (t.closest('#tl-close')) { closeLook(); return; }
    if (t.closest('#tl-prev')) { go(ui.at - 1); touched(); return; }
    const seg = t.closest('[data-go]');
    if (seg) { ui.open = false; closeTurn(); go(+seg.dataset.go); touched(); return; }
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
    const fit = t.closest('[data-fit]');
    if (fit) { ui.fitFor = ui.fitFor === fit.dataset.fit ? '' : fit.dataset.fit; paintSide(); el('tl-fit')?.querySelector('input')?.focus(); return; }
    const d3 = t.closest('[data-3d]');
    if (d3) open3d(d3.dataset['3d']);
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
  stage.addEventListener('pointerdown', e => { if (el('tl-3d').hidden && !ui.open && ui.turn < 0) x0 = e.clientX; });
  stage.addEventListener('pointerup', e => {
    if (x0 == null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 40) { swiped = true; setTimeout(() => { swiped = false; }, 0); go(ui.at + (dx < 0 ? 1 : -1)); touched(); }
  });
  // Drag across the close-up to turn the look: a side every 64 pixels.
  const turnBox = el('tl-turn');
  let tx = null;
  turnBox.addEventListener('pointerdown', e => { if (!e.target.closest('button')) tx = e.clientX; });
  turnBox.addEventListener('pointermove', e => {
    if (tx == null) return;
    const dx = e.clientX - tx;
    if (Math.abs(dx) < 64) return;
    turnTo(ui.turn + (dx < 0 ? 1 : -1), Math.sign(dx));
    tx = e.clientX;
  });
  const endTurn = () => { tx = null; };
  turnBox.addEventListener('pointerup', endTurn);
  turnBox.addEventListener('pointercancel', endTurn);
  turnBox.addEventListener('pointerleave', endTurn);
  stage.addEventListener('mouseenter', () => { clearTimeout(timer); stage.classList.remove('is-playing'); });
  stage.addEventListener('mouseleave', () => play());
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!el('tl-3d').hidden) close3d();
      else if (ui.turn >= 0) closeTurn();
      else if (ui.open) closeLook();
      return;
    }
    if (ui.turn >= 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.target.closest('input, select, .tl-side')) { turnTo(ui.turn + (e.key === 'ArrowRight' ? 1 : -1), e.key === 'ArrowRight' ? -1 : 1); return; }
    if (ui.open || !el('tl-3d').hidden || e.target.closest('input, select, .tl-side')) return;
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
  if (el('tl-turn')) closeTurn();
}
