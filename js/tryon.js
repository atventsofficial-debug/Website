// #tryon: the outfit rack. The catalog is on the left (Men / Women, then Tops, Outerwear,
// Dresses, Hats); on the right the piece picked, in 3D, turning on its own: drag to see it from
// every side, and switch between its poses (js/outfit-3d.js, js/outfit-viewer.js). The shop's
// own photos of a model wearing it are poses too (js/outfits.js, `on`); a piece with neither
// shows its shop picture. Under it: the size to take, from the
// fan's height, weight and fit, and the pieces from the rack that go with it (js/outfit-fit.js).
// Each piece has a Shop button: the shop's page through its affiliate link (js/outfits.js).
//
// It replaced the camera try-on (December 2026): the AI pictures from a fan's camera were not
// good enough to sell from.
import { CATS, SHOPS, OUTFITS, catsFor, outfit, outfitsFor, buyLink, imgOf, modelShots } from './outfits.js';
import { esc, icon, state, toast, campaign } from './ui.js';
import { POSES, posesOf, modelUrl } from './outfit-3d.js';
import { sizeFor, stylingFor } from './outfit-fit.js';

const G_KEY = 'atv-outfit-g';
const BODY_KEY = 'atv-outfit-body';
const CLICKS = 'atv-outfit-clicks';

const ui = { g: 'm', cat: 'all', item: '', pose: '', bound: false, body: { height: '', weight: '', fit: 'regular' } };
let viewer = null, viewerLoading = null;

const el = id => document.getElementById(id);
const rp = n => `Rp${Number(n).toLocaleString('id-ID')}`;
const title = o => [o.brand, o.name].filter(Boolean).join(' ');

// ---------------------------------------------------------------- render

// The category chips sit on one line; when they don't fit, they scroll sideways and a small
// arrow on the right shows there is more (a tap on it scrolls on).
function catsEdge() {
  const c = el('to-cats'), w = el('to-catwrap');
  if (!c || !w) return;
  w.classList.toggle('is-more', c.scrollLeft + c.clientWidth < c.scrollWidth - 2);
}
function bindCats() {
  const c = el('to-cats');
  if (!c || c.dataset.bound) return;
  c.dataset.bound = '1';
  c.addEventListener('scroll', catsEdge, { passive: true });
  window.addEventListener('resize', catsEdge, { passive: true });
  el('to-more').addEventListener('click', () => c.scrollBy({ left: c.clientWidth * 0.7, behavior: 'smooth' }));
}

export function renderTryOn() {
  const root = el('to-root');
  if (!root) return;
  queueMicrotask(() => { bindCats(); catsEdge(); });
  if (!ui.bound) {
    try { const g = localStorage.getItem(G_KEY); if (g === 'm' || g === 'f') ui.g = g; } catch { /* ignore */ }
    try { Object.assign(ui.body, JSON.parse(localStorage.getItem(BODY_KEY) || '{}')); } catch { /* ignore */ }
    root.innerHTML = shell();
    bind(root);
    ui.bound = true;
  }
  if (!ui.item || !visible(ui.item)) ui.item = outfitsFor(ui.g, ui.cat)[0]?.id || '';
  paintShop();
  paintStage();
}

const visible = id => outfitsFor(ui.g, ui.cat).some(o => o.id === id);

function shell() {
  const b = ui.body;
  return `<div class="to-shop">
      <div class="to-filters">
        <div class="to-seg" role="group" aria-label="Who it’s for">
          <button type="button" data-g="m">Men</button><button type="button" data-g="f">Women</button>
        </div>
        <div class="to-catwrap" id="to-catwrap">
          <div class="to-cats" id="to-cats" role="group" aria-label="Category">${CATS.map(c => `<button type="button" class="to-cat" data-cat="${c.id}">${esc(c.label)}</button>`).join('')}</div>
          <button type="button" class="to-more" id="to-more" aria-label="More categories" tabindex="-1"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
      </div>
      <ul class="to-grid" id="to-grid"></ul>
    </div>
    <div class="to-side">
      <div class="to-stage to-3d" id="to-stage">
        <div class="to-canvas" id="to-canvas" aria-hidden="true"></div>
        <img class="to-photo" id="to-photo" alt="" referrerpolicy="no-referrer" hidden>
        <span class="to-chip" id="to-chip" hidden></span>
        <div class="to-poses" id="to-poses" role="group" aria-label="Pose" hidden></div>
        <p class="to-hint" id="to-hint" hidden>${icon('i-reset')}<span>Drag to turn it all the way round</span></p>
        <div class="to-loading" id="to-loading" role="status" hidden><span></span>Loading the 3D model…</div>
      </div>
      <div class="to-wear" id="to-wear"></div>
      <form class="to-size" id="to-size" novalidate>
        <p class="eyebrow">Find your size</p>
        <div class="to-size-row">
          <label><span>Height</span><input name="height" type="number" inputmode="numeric" min="120" max="230" placeholder="170" value="${esc(String(b.height || ''))}"><i>cm</i></label>
          <label><span>Weight</span><input name="weight" type="number" inputmode="numeric" min="30" max="250" placeholder="65" value="${esc(String(b.weight || ''))}"><i>kg</i></label>
          <label><span>Fit</span><select name="fit"><option value="regular"${b.fit !== 'loose' ? ' selected' : ''}>Regular</option><option value="loose"${b.fit === 'loose' ? ' selected' : ''}>Oversized</option></select></label>
        </div>
        <p class="to-size-out" id="to-size-out" role="status" aria-live="polite"></p>
      </form>
      <div class="to-style" id="to-style"></div>
    </div>`;
}

function paintShop() {
  document.querySelectorAll('.to-seg [data-g]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.g === ui.g)));
  const cats = catsFor(ui.g).map(c => c.id);
  if (!cats.includes(ui.cat)) ui.cat = 'all';
  document.querySelectorAll('.to-cat').forEach(b => { b.hidden = !cats.includes(b.dataset.cat); b.setAttribute('aria-pressed', String(b.dataset.cat === ui.cat)); });
  catsEdge();
  el('to-grid').innerHTML = outfitsFor(ui.g, ui.cat).map(o => `<li>
      <button type="button" class="to-item${o.id === ui.item ? ' is-on' : ''}" data-item="${o.id}" aria-pressed="${o.id === ui.item}" aria-label="See in 3D: ${esc(title(o))}, ${esc(o.color)}">
        <span class="to-pic"><img src="${esc(imgOf(o))}" alt="" loading="lazy" width="320" height="320" draggable="false" referrerpolicy="no-referrer">${posesOf(o.id).length ? '<span class="to-3dtag">3D</span>' : modelShots(o).length ? '<span class="to-3dtag">Model</span>' : ''}</span>
        <span class="to-item-tx">${o.brand ? `<em>${esc(o.brand)}</em>` : ''}<b>${esc(o.name)}</b><small>${esc(o.color)} · ${esc(SHOPS[o.shop]?.name || '')}</small>${o.price ? `<span class="to-price">${rp(o.price)}</span>` : ''}</span>
      </button>
    </li>`).join('');
}

// What the box can show for a piece, in order: its 3D model in each pose, the shop's photos of
// a model wearing it, and the piece on its own.
function viewsOf(o) {
  if (!o) return [];
  const shots = modelShots(o);
  return [
    ...posesOf(o.id).map(p => ({ key: `3d:${p}`, label: `3D · ${POSES[p] || p}`, url: modelUrl(o.id, p) })),
    ...shots.map((src, i) => ({ key: `on:${i}`, label: shots.length > 1 ? `Model ${i + 1}` : 'On a model', src })),
    { key: 'item', label: 'Product', src: imgOf(o, true), item: true },
  ];
}

// The piece picked: in 3D when it has a model, on a model, or its own picture.
function paintStage() {
  const o = outfit(ui.item);
  document.querySelectorAll('.to-item').forEach(b => { const on = b.dataset.item === ui.item; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  const views = viewsOf(o);
  if (!views.some(v => v.key === ui.pose)) ui.pose = views[0]?.key || '';
  const view = views.find(v => v.key === ui.pose);
  const is3d = !!view?.url;
  const photo = el('to-photo');
  photo.hidden = is3d || !view;
  photo.classList.toggle('is-model', !!view && !view.url && !view.item);
  if (view && !is3d && photo.getAttribute('src') !== view.src) photo.src = view.src;
  el('to-canvas').hidden = !is3d;
  el('to-hint').hidden = !is3d;
  const chip = el('to-chip');
  chip.hidden = !is3d;
  chip.textContent = '360°';
  const pz = el('to-poses');
  pz.hidden = views.length < 2;
  pz.innerHTML = views.map(v => `<button type="button" data-pose="${esc(v.key)}" aria-pressed="${v.key === ui.pose}">${esc(v.label)}</button>`).join('');
  if (is3d) show3d(view.url);
  else viewer?.clear();
  paintWear(o);
  paintSize(o);
  paintStyle(o);
}

async function show3d(url) {
  const load = el('to-loading');
  load.hidden = false;
  try {
    if (!viewer) {
      viewerLoading ||= import('./outfit-viewer.js').then(m => m.createViewer(el('to-canvas')));
      viewer = await viewerLoading;
    }
    await viewer.show(url);
  } catch {
    toast('The 3D model did not load. Showing the picture instead.');
    const o = outfit(ui.item);
    if (o) { el('to-canvas').hidden = true; el('to-hint').hidden = true; const p = el('to-photo'); p.src = modelShots(o)[0] || imgOf(o, true); p.hidden = false; }
  } finally {
    load.hidden = true;
  }
}

function paintWear(o) {
  const box = el('to-wear');
  if (!o) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="to-wear-main">
      <span class="to-wear-tx"><em>${esc(o.brand || '')}</em><b>${esc(o.name)}</b><small>${esc(o.color)}${o.price ? ` · ${rp(o.price)}` : ''}</small></span>
      <a class="btn btn-coral btn-sm" href="${esc(shopHref(o))}" target="_blank" rel="sponsored noopener" data-shop="${o.id}">Shop on ${esc(SHOPS[o.shop]?.name || 'the shop')}</a>
    </div>`;
}

function paintSize(o) {
  const out = el('to-size-out');
  if (!out) return;
  const b = ui.body;
  if (o?.cat === 'hat') { const s = sizeFor(o); out.innerHTML = `<b>${esc(s.size)}</b> <span>${esc(s.note)}</span>`; return; }
  if (!b.height || !b.weight) { out.innerHTML = '<span>Add your height and weight to see the size to take.</span>'; return; }
  const s = sizeFor(o, { g: ui.g, ...b });
  out.innerHTML = s.error ? `<span class="is-err">${esc(s.error)}</span>` : `Take <b>${esc(s.size)}</b> <span>${esc(s.note)}</span>`;
}

function paintStyle(o) {
  const box = el('to-style');
  const list = o ? stylingFor(o, OUTFITS, { g: ui.g }) : [];
  if (!list.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<p class="eyebrow">Wear it with</p><ul>${list.map(p => `<li>
      <button type="button" class="to-style-pic" data-item="${p.id}" aria-label="See ${esc(title(p))} in 3D"><img src="${esc(imgOf(p))}" alt="" width="96" height="96" loading="lazy" referrerpolicy="no-referrer"></button>
      <span class="to-wear-tx"><b>${esc(title(p))}</b><small>${esc(p.color)}${p.price ? ` · ${rp(p.price)}` : ''}</small></span>
      <a class="btn btn-line btn-sm" href="${esc(shopHref(p))}" target="_blank" rel="sponsored noopener" data-shop="${p.id}">Shop</a>
    </li>`).join('')}</ul>`;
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

function pick(id) {
  if (!outfit(id)) return;
  if (ui.item !== id) ui.pose = '';
  ui.item = id;
  if (!visible(id)) { ui.cat = 'all'; paintShop(); }
  paintStage();
  const stage = el('to-stage');
  if (stage && stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function bind(root) {
  root.addEventListener('click', e => {
    const g = e.target.closest('[data-g]');
    if (g) { ui.g = g.dataset.g; try { localStorage.setItem(G_KEY, ui.g); } catch { /* ignore */ } renderTryOn(); return; }
    const c = e.target.closest('[data-cat]');
    if (c) { ui.cat = c.dataset.cat; renderTryOn(); return; }
    const shop = e.target.closest('[data-shop]');
    if (shop) { recordShop(shop.dataset.shop, shop.href); return; }
    const pose = e.target.closest('[data-pose]');
    if (pose) { ui.pose = pose.dataset.pose; paintStage(); return; }
    const item = e.target.closest('[data-item]');
    if (item) pick(item.dataset.item);
  });
  const form = el('to-size');
  const read = () => {
    const f = new FormData(form);
    ui.body = { height: String(f.get('height') || ''), weight: String(f.get('weight') || ''), fit: f.get('fit') === 'loose' ? 'loose' : 'regular' };
    try { localStorage.setItem(BODY_KEY, JSON.stringify(ui.body)); } catch { /* ignore */ }
    paintSize(outfit(ui.item));
  };
  form.addEventListener('input', read);
  form.addEventListener('submit', e => { e.preventDefault(); read(); });
}

// Leaving the page: the 3D view stops drawing.
export function stopTryOn() {
  viewer?.dispose();
  viewer = null;
  viewerLoading = null;
}
