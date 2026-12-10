// #tryon: try an outfit on in front of the camera. The catalog is on the left (Men / Women,
// then Tops, Outerwear, Hats), the camera on the right. Drag a piece onto yourself (or tap it):
// the camera's picture is taken at that moment and goes to the Worker (worker/tryon.mjs), which
// has an image AI put the garment on and sends the picture back. Another piece goes on top of
// the last picture, so a cap and a jacket can be worn together; "Back to camera" starts again.
// Each piece has a Shop button: the shop's page through its affiliate link (js/outfits.js).
//
// Pieces with a 3D model (`model` in js/outfits.js) go on live instead, on the fan's own device:
// the model follows the body in the camera picture (js/tryon3d.js), with no server and no AI
// to pay for. Its "AI photo" button then has the free AI (js/tryon-free.js) dress the camera
// picture in the real piece: a photo, cloth worn on the body, in about half a minute. The other
// pieces use Anywear.
//
// Until the Worker has a paid AI key it answers { demo: true }. The page then uses the free
// open-source model on Hugging Face straight from the browser (js/tryon-free.js). When that is
// out of free time, busy, or the piece is a hat, the page lays the drawing over the photo
// itself, marked as a preview, so the flow still works end to end.
import { CATS, SHOPS, catsFor, outfit, outfitsFor, buyLink, imgOf } from './outfits.js';
import { $, esc, icon, state, toast, campaign, bindSubscribe } from './ui.js';
import { FREE_SPACE, FreeError, freeFits, freeTryOn } from './tryon-free.js';

// The live try-on is locked (coming soon) until Anywear's queue or a paid key works. The rack
// and the shop links stay open: tapping a piece shows it under the box with its Shop button.
const LOCKED = false;
// false: only Anywear does the try-on; the old camera and free AI path stay off.
const LIVE_FALLBACK = false;

const G_KEY = 'atv-outfit-g';
const CLICKS = 'atv-outfit-clicks';
const MAX_SIDE = 1024;

const ui = { g: 'm', cat: 'all', bound: false };
const cam = { stream: null, mode: 'off', base: null, photo: null, item: null, worn: [], ghosts: [], via: '', freeFails: 0, busy: false, t: 0 };
// via: '' ask the Worker first · 'free' the Hugging Face model · 'preview' drawings only

const el = id => document.getElementById(id);

// ---------------------------------------------------------------- render

// Anywear (anywear.decart.ai): a live camera try-on that puts a Try-On button on each piece in
// the rack. Loaded only from this page; the stylesheet hides it on every other page.
const ANYWEAR = 'https://anywear.decart.ai/widget/latest/anywear.js?domain=atvents.com';
function anywear() {
  if (!document.querySelector('script[data-anywear]')) {
    const s = document.createElement('script');
    s.src = ANYWEAR; s.async = true; s.dataset.anywear = '';
    document.body.appendChild(s);
  }
}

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
  if (!LOCKED) anywear();
  root.toggleAttribute('data-locked', LOCKED);
  queueMicrotask(() => { bindCats(); catsEdge(); });
  if (!ui.bound) {
    try { const g = localStorage.getItem(G_KEY); if (g === 'm' || g === 'f') ui.g = g; } catch { /* ignore */ }
    root.innerHTML = shell();
    bind(root);
    ui.bound = true;
  }
  paintShop();
  paintStage();
}

function shell() {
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
      <div class="to-stage" id="to-stage" data-mode="off">
        <video id="to-video" playsinline muted autoplay></video>
        <img class="to-shot" id="to-shot" alt="">
        <div class="to-ghosts" id="to-ghosts" aria-hidden="true"></div>
        <div class="to-scan" aria-hidden="true"></div>
        <div class="to-off" id="to-off">
          <span class="to-off-ic">${icon('i-camera')}</span>
${LOCKED ? `<div class="to-soon">
          <span class="soon-tag">Coming soon</span>
          <b>See it on you, live</b>
          <p>Trying pieces on with your camera opens soon. Leave your email and we write once, when it does.</p>
          <form class="news-field" id="tryon-form" novalidate>
            <input name="email" type="email" required autocomplete="email" placeholder="you@example.com" aria-label="Email">
            <button class="btn btn-coral" type="submit">Notify me</button>
            <p class="form-msg" id="tryon-msg" role="status" hidden></p>
          </form>
          </div>
          <p class="to-err" id="to-err" role="alert" hidden></p>` : `<b>See it on you</b>
          <p>Pick a piece from the rack, then turn on your camera.</p>
          <button class="btn btn-coral" type="button" id="to-start">Turn on camera</button>
          <p class="to-err" id="to-err" role="alert" hidden></p>`}
        </div>
        <div class="to-drop" aria-hidden="true"><span>Drop it on you</span></div>
        <p class="to-hint" id="to-hint">Tap a piece to try it on</p>
        <div class="to-busy" id="to-busy" role="status" aria-live="polite">
          <img id="to-busy-img" alt="">
          <b>Changing your outfit…</b>
          <small id="to-busy-t">Hold still</small>
        </div>
        <div class="to-tools" id="to-tools">
          <button type="button" class="to-tool" id="to-reset">${icon('i-back')}<span>Back to camera</span></button>
          <button type="button" class="to-tool" id="to-hold" aria-label="Hold to see the photo before">${icon('i-compare')}<span>Hold: before</span></button>
          <button type="button" class="to-tool to-tool-ai" id="to-real">${icon('i-camera')}<span>AI photo</span></button>
          <button type="button" class="to-tool" id="to-save">${icon('i-download')}<span>Save</span></button>
        </div>
        <span class="to-badge" id="to-badge" hidden>Preview · the AI picture is not ready, try again in a moment</span>
      </div>
      <div class="to-wear" id="to-wear" hidden></div>
    </div>`;
}

function paintShop() {
  document.querySelectorAll('.to-seg [data-g]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.g === ui.g)));
  const cats = catsFor(ui.g).map(c => c.id);
  if (!cats.includes(ui.cat)) ui.cat = 'all';
  document.querySelectorAll('.to-cat').forEach(b => { b.hidden = !cats.includes(b.dataset.cat); b.setAttribute('aria-pressed', String(b.dataset.cat === ui.cat)); });
  catsEdge();
  el('to-grid').innerHTML = outfitsFor(ui.g, ui.cat).map(o => `<li>
      <button type="button" class="to-item${cam.worn.includes(o.id) ? ' is-on' : ''}" data-item="${o.id}" aria-label="${LOCKED ? 'Pick' : 'Try on'}: ${esc([o.brand, o.name].filter(Boolean).join(' '))}, ${esc(o.color)}">
        <span class="to-pic"><img src="${esc(imgOf(o))}" alt="" loading="lazy" width="320" height="320" draggable="false" referrerpolicy="no-referrer">${o.model ? '<span class="to-3dtag">Live 3D</span>' : ''}</span>
        <span class="to-item-tx">${o.brand ? `<em>${esc(o.brand)}</em>` : ''}<b>${esc(o.name)}</b><small>${esc(o.color)} · ${esc(SHOPS[o.shop]?.name || '')}</small>${o.price ? `<span class="to-price">Rp${Number(o.price).toLocaleString('id-ID')}</span>` : ''}</span>
      </button>
    </li>`).join('');
}

function paintStage() {
  const s = el('to-stage');
  if (!s) return;
  s.dataset.mode = cam.mode;
  s.classList.toggle('is-busy', cam.busy);
  s.classList.toggle('is-photo', !cam.stream && !!cam.photo);
  el('to-badge').hidden = !(cam.ghosts.length && cam.mode === 'result');
  const shot = el('to-shot');
  const showShot = cam.mode === 'result' || cam.busy || (!cam.stream && cam.photo);
  shot.hidden = !showShot;
  if (showShot) {
    const src = cam.busy ? cam.base : cam.mode === 'result' ? cam.result : cam.photo;
    if (src && shot.getAttribute('src') !== src) shot.src = src;
  }
  el('to-ghosts').hidden = !(cam.ghosts.length && cam.mode === 'result');
  paintWear();
  document.querySelectorAll('.to-item').forEach(b => b.classList.toggle('is-on', cam.worn.includes(b.dataset.item)));
}

// Under the camera: what is on, each with its shop button.
function paintWear() {
  const box = el('to-wear');
  const on = cam.worn.map(outfit).filter(Boolean);
  box.hidden = !on.length;
  if (!on.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<p class="eyebrow">${LOCKED ? 'Your pick' : 'You’re wearing'}</p><ul>${on.map(o => `<li>
      <img src="${esc(imgOf(o))}" alt="" width="64" height="64" referrerpolicy="no-referrer">
      <span class="to-wear-tx"><b>${esc([o.brand, o.name].filter(Boolean).join(' '))}</b><small>${esc(o.color)}${o.price ? ` · Rp${Number(o.price).toLocaleString('id-ID')}` : ''}</small></span>
      <a class="btn btn-coral btn-sm" href="${esc(shopHref(o))}" target="_blank" rel="sponsored noopener" data-shop="${o.id}">Shop on ${esc(SHOPS[o.shop]?.name || 'the shop')}</a>
    </li>`).join('')}</ul>`;
}

// ---------------------------------------------------------------- shop links

const clickId = () => [...crypto.getRandomValues(new Uint8Array(9))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
function shopHref(o) {
  return buyLink(o, { links: state.cfg.shopLinks || {}, sub: `o-${clickId()}`, src: campaign()?.src || 'tryon' });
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
    const g = e.target.closest('[data-g]');
    if (g) { ui.g = g.dataset.g; try { localStorage.setItem(G_KEY, ui.g); } catch { /* ignore */ } paintShop(); return; }
    const c = e.target.closest('[data-cat]');
    if (c) { ui.cat = c.dataset.cat; paintShop(); return; }
    const shop = e.target.closest('[data-shop]');
    if (shop) { recordShop(shop.dataset.shop, shop.href); return; }
    const item = e.target.closest('.to-item');
    if (item && !drag.moved) tryItem(item.dataset.item);
  });
  if (LOCKED) bindSubscribe(el('tryon-form'), { kind: 'tryon', done: 'You’re on the list. We write once, when try-on opens.' }, el('tryon-msg'));
  el('to-start')?.addEventListener('click', () => { const first = document.querySelector('.to-item[data-item]'); if (first) tryItem(first.dataset.item); });
  el('to-file')?.addEventListener('change', e => { const f = e.target.files?.[0]; if (f) usePhoto(f); e.target.value = ''; });
  el('to-reset').addEventListener('click', backToCamera);
  el('to-save').addEventListener('click', save);
  el('to-real').addEventListener('click', liveReal);
  const hold = el('to-hold');
  const before = on => { if (cam.mode !== 'result') return; el('to-shot').src = on ? cam.first : cam.result; el('to-stage').classList.toggle('is-before', on); el('to-ghosts').hidden = on || !cam.ghosts.length; };
  hold.addEventListener('pointerdown', () => before(true));
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => hold.addEventListener(t, () => before(false)));
  if (!LOCKED) bindDrag(root);
}

// Drag with the mouse or a pen: the piece follows the pointer and goes on when it is let go
// over the camera. On a touch screen the grid has to scroll, so a tap puts it on.
const drag = { id: '', ghost: null, x: 0, y: 0, moved: false };
function bindDrag(root) {
  root.addEventListener('pointerdown', e => {
    const item = e.target.closest('.to-item');
    if (!item || e.pointerType === 'touch' || e.button !== 0) return;
    drag.id = item.dataset.item; drag.x = e.clientX; drag.y = e.clientY; drag.moved = false;
  });
  window.addEventListener('pointermove', e => {
    if (!drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.ghost = document.createElement('img');
      drag.ghost.className = 'to-flying';
      drag.ghost.src = imgOf(outfit(drag.id) || { id: drag.id });
      drag.ghost.alt = '';
      document.body.append(drag.ghost);
      document.body.classList.add('to-dragging');
    }
    drag.ghost.style.transform = `translate(${e.clientX - 56}px, ${e.clientY - 56}px)`;
    el('to-stage').classList.toggle('is-over', overStage(e));
  });
  window.addEventListener('pointerup', e => {
    if (!drag.id) return;
    const id = drag.id, moved = drag.moved, hit = overStage(e);
    drag.id = '';
    drag.ghost?.remove(); drag.ghost = null;
    document.body.classList.remove('to-dragging');
    el('to-stage')?.classList.remove('is-over');
    if (moved && hit) tryItem(id);
    // The click that follows a drag is not a tap.
    if (moved) setTimeout(() => { drag.moved = false; }, 0);
  });
}
const overStage = e => { const r = el('to-stage').getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };

// ---------------------------------------------------------------- camera

async function startCamera() {
  const err = el('to-err');
  err.hidden = true;
  if (!navigator.mediaDevices?.getUserMedia) { showErr('This browser cannot open the camera here. Use a photo instead.'); return; }
  try {
    cam.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
  } catch (e) {
    showErr(e?.name === 'NotAllowedError'
      ? 'The camera is blocked. Allow it in the address bar, or use a photo instead.'
      : 'No camera was found. Use a photo instead.');
    return;
  }
  const v = el('to-video');
  v.srcObject = cam.stream;
  await v.play().catch(() => {});
  cam.photo = null;
  cam.mode = 'live';
  paintStage();
}
function showErr(msg) { const err = el('to-err'); err.textContent = msg; err.hidden = false; }

export function stopTryOn() {
  awClose();
  liveOff();
  cam.stream?.getTracks().forEach(t => t.stop());
  cam.stream = null;
  const v = el('to-video');
  if (v) v.srcObject = null;
  if (cam.mode === 'live' && !cam.photo) cam.mode = 'off';
}

// A photo from the device instead of the camera: shown as the "live" picture.
async function usePhoto(file) {
  if (!/^image\//.test(file.type)) return showErr('That file is not a photo.');
  const img = await loadImage(URL.createObjectURL(file)).catch(() => null);
  if (!img) return showErr('That photo could not be opened.');
  cam.photo = toJpeg(img, false);
  cam.mode = 'live';
  cam.worn = [];
  cam.ghosts = [];
  paintStage();
}

const loadImage = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

// The picture as the fan sees it (the camera mirrored, like a mirror), at most MAX_SIDE.
function toJpeg(source, mirror) {
  const w = source.videoWidth || source.naturalWidth, h = source.videoHeight || source.naturalHeight;
  const k = Math.min(1, MAX_SIDE / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d');
  if (mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.86);
}

function backToCamera() {
  if (live.on) { liveOff(); cam.worn = []; paintStage(); return; }
  if (aw.open) { awClose(); cam.worn = []; cam.mode = cam.stream || cam.photo ? 'live' : 'off'; paintStage(); return; }
  cam.worn = [];
  cam.ghosts = [];
  cam.result = cam.first = cam.base = null;
  cam.mode = cam.stream || cam.photo ? 'live' : 'off';
  el('to-ghosts').innerHTML = '';
  el('to-stage').classList.remove('is-before');
  paintStage();
}

function save() {
  const href = live.on ? liveShot() : cam.result;
  if (!href) return;
  const a = document.createElement('a');
  a.href = href;
  a.download = `atvents-outfit-${cam.worn.join('-') || 'look'}.jpg`;
  document.body.append(a); a.click(); a.remove();
}

// ---------------------------------------------------------------- try on

async function tryItem(id) {
  if (LOCKED) { cam.worn = [id]; paintStage(); el('to-wear')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
  const o = outfit(id);
  if (!o || cam.busy) return;
  if (o.model) return tryLive(o);
  if (live.on) { liveOff(); cam.worn = []; paintStage(); }
  // The live try-on is Anywear's. Never fall back to the old free AI (it no longer answers):
  // wait for Anywear to load, and say so if it does not.
  if (!LIVE_FALLBACK) {
    if (await awWait() && awOpen(id)) return;
    showErr('The try-on is still loading. Check your connection and tap the piece again.');
    return;
  }
  if (awReady() && awOpen(id)) return;
  if (cam.mode === 'off') {
    toast('Turn on your camera first, or use a photo.');
    el('to-start')?.focus();
    return;
  }
  // On top of the picture already made, or a new one from the camera.
  let base;
  if (cam.mode === 'result' && cam.result) {
    base = toJpeg(await loadImage(cam.result), false);
  } else if (cam.stream) {
    const v = el('to-video');
    if (!v.videoWidth) return;
    base = toJpeg(v, true);
  } else {
    base = cam.photo;
  }
  if (cam.mode !== 'result') { cam.first = base; cam.worn = []; cam.ghosts = []; el('to-ghosts').innerHTML = ''; }
  // Same category again: the new piece takes the old one's place.
  cam.worn = cam.worn.filter(w => outfit(w)?.cat !== o.cat);
  cam.ghosts = cam.ghosts.filter(w => outfit(w)?.cat !== o.cat);
  cam.base = base;
  cam.busy = true;
  // On a phone the catalog is under the camera: bring the camera back into sight.
  const stage = el('to-stage');
  if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
  el('to-busy-img').src = imgOf(o);
  paintStage();
  const t0 = Date.now();
  const slow = () => cam.via === 'free' ? 'free AI · can take up to a minute' : 'usually under 15s';
  const tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); el('to-busy-t').textContent = s < 3 ? 'Hold still' : `${s}s · ${slow()}`; }, 500);
  try {
    let image = null;
    if (!cam.via) {
      const r = await fetch('api/tryon', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ item: o.id, photo: base }) });
      const data = await r.json().catch(() => ({}));
      const noAi = (r.status === 503 && data.demo) || r.status === 404 || r.status === 405 || !(r.headers.get('content-type') || '').includes('json');   // 404/405: static hosting, no Worker
      if (r.ok && data.image) image = data.image;
      else if (noAi) cam.via = freeSpace() ? 'free' : 'preview';
      else throw new Error(data.error || 'The outfit could not be changed. Try again.');
    }
    if (!image && cam.via === 'free' && freeFits(o)) {
      try {
        image = await freeTryOn({ photo: base, cat: o.cat, garment: new URL(imgOf(o, true), location.href).href, flat: !o.img || !!o.flat, space: freeSpace() });
        cam.freeFails = 0;
      } catch (e) {
        if (!(e instanceof FreeError)) throw e;
        if (e.kind === 'quota') { cam.via = 'preview'; toast('The free AI is used up for today. Showing a preview instead.'); }
        else if (e.kind === 'busy') toast('The free AI is busy right now. Showing a preview instead.');
        else {
          // Hugging Face often reports an empty free allowance as a bare error: after two in a
          // row, stop asking for this visit.
          if (++cam.freeFails >= 2) cam.via = 'preview';
          toast('The free AI could not do this one. Showing a preview instead.');
        }
      }
    }
    if (image) {
      cam.result = image;
    } else {
      // Preview: the drawing over the picture so far.
      await new Promise(r => setTimeout(r, 600));
      cam.result = cam.mode === 'result' && cam.result ? cam.result : cam.first;
      cam.ghosts.push(o.id);
    }
    cam.worn.push(o.id);
    paintGhosts();
    cam.mode = 'result';
  } catch (e) {
    toast(e.message || 'The outfit could not be changed. Try again.');
  } finally {
    clearInterval(tick);
    cam.busy = false;
    paintStage();
  }
}

// The Hugging Face demo to use for free try-ons; '' turns the free route off.
function freeSpace() {
  const v = state.cfg?.tryonSpace;
  return v === undefined ? FREE_SPACE : v;
}

// The preview without AI: the drawings laid over the photo where the piece would sit.
function paintGhosts() {
  el('to-ghosts').innerHTML = cam.ghosts.map(outfit).filter(Boolean).sort((a, b) => order(a) - order(b))
    .map(o => o.img
      // A shop product has no drawn cut-out: its picture is pinned to the photo as a small card.
      ? `<img class="to-pin" src="${esc(imgOf(o))}" alt="" referrerpolicy="no-referrer">`
      : `<img class="to-ghost to-ghost-${o.cat}" src="assets/outfit/cut/${o.id}.svg" alt="">`).join('');
  el('to-ghosts').querySelectorAll('img').forEach(i => i.addEventListener('error', () => i.remove(), { once: true }));
}
const order = o => ({ top: 0, outer: 1, hat: 2 }[o.cat] ?? 0);

// ---------------------------------------------------------------- Anywear in the camera box
//
// Anywear's widget (loaded above) puts its own Try-On button on each card and opens its live
// camera in a floating panel. Here its buttons are hidden and pressed for the fan when a piece is
// tapped or dragged on, and its panel is laid exactly over our camera box, without its title bar
// (css/styles.css, html[data-aw-open]). Its camera runs inside its own frame, so ours stays off.

const aw = { open: false, raf: 0 };
const awRoot = () => document.getElementById('__decart-tryon-widget');
const awButton = id => document.querySelector(`.to-item[data-item="${CSS.escape(id)}"] .vton-btn`);
const awFrame = () => awRoot()?.querySelector('iframe');
// On phones Anywear puts a Try-On button on each card. On desktop it has no card buttons: its
// panel (or its pill, when minimised) takes the garment picture by message instead.
function awReady() { return !!awRoot() && (!!document.querySelector('.to-item .vton-btn') || !!awFrame() || !!document.getElementById('__decart-pill-btn')); }

function awFrameReady() {
  return new Promise(done => {
    let f = awFrame();
    if (f) return done(f);
    document.getElementById('__decart-pill-btn')?.click();
    const t0 = Date.now();
    const look = () => {
      f = awFrame();
      if (f) {
        const go = () => done(f);
        f.addEventListener('load', () => setTimeout(go, 300), { once: true });
        return setTimeout(go, 2500); // in case it loaded before we listened
      }
      if (Date.now() - t0 > 4000) return done(null);
      setTimeout(look, 100);
    };
    look();
  });
}

function awSend(id) {
  const img = document.querySelector(`.to-item[data-item="${CSS.escape(id)}"] img`);
  const url = img && (img.currentSrc || img.src);
  if (!url || !/^https?:/.test(url)) return false;
  awFrameReady().then(f => f?.contentWindow?.postMessage({
    type: 'DECART_IMAGE_BTN_CLICK', url, imgNaturalW: img.naturalWidth, imgNaturalH: img.naturalHeight,
  }, 'https://anywear.decart.ai'));
  return true;
}

async function awWait(ms = 8000) {
  anywear();
  const t0 = Date.now();
  while (!awReady() && Date.now() - t0 < ms) await new Promise(r => setTimeout(r, 200));
  return awReady();
}

function awOpen(id) {
  const btn = awButton(id);
  if (!btn && !awFrame() && !document.getElementById('__decart-pill-btn')) return false;
  // Our own camera off: Anywear's frame opens the camera itself.
  cam.stream?.getTracks().forEach(t => t.stop());
  cam.stream = null;
  if (btn) btn.click();
  else if (!awSend(id)) return false;
  const err = el('to-err'); if (err) err.hidden = true;
  document.documentElement.setAttribute('data-aw-open', '');
  aw.open = true;
  cam.worn = [id];
  cam.mode = 'aw';
  const stage = el('to-stage');
  if (stage && stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
  awPlace();
  paintStage();
  return true;
}

function awClose() {
  if (!aw.open) return;
  aw.open = false;
  cancelAnimationFrame(aw.raf);
  aw.raf = 0;
  document.documentElement.removeAttribute('data-aw-open');
  // Anywear's own close (the "–" in its title bar), so its camera stops too.
  const root = awRoot();
  [...(root?.querySelectorAll(':scope > button') || [])].find(b => getComputedStyle(b).display !== 'none')?.click();
}

// Keeps the panel on the camera box while the page scrolls or the window changes size.
function awPlace() {
  aw.raf = 0;
  if (!aw.open) return;
  const root = awRoot(), stage = el('to-stage');
  if (root && stage) {
    if (!root.querySelector('.aw-close')) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'aw-close'; b.textContent = 'Close';
      b.addEventListener('click', backToCamera);
      root.append(b);
    }
    const r = stage.getBoundingClientRect();
    const set = (k, v) => root.style.setProperty(k, v, 'important');
    set('top', `${r.top}px`); set('left', `${r.left}px`);
    set('width', `${r.width}px`); set('height', `${r.height}px`);
    set('right', 'auto'); set('bottom', 'auto');
  }
  aw.raf = requestAnimationFrame(awPlace);
}

// ---------------------------------------------------------------- live 3D

// The 3D try-on (js/tryon3d.js) draws the camera picture and the piece on its own canvas over
// the stage; the video element stays underneath, hidden, as its source.
const live = { eng: null, loading: null, stream: null, on: false };

async function tryLive(o) {
  if (aw.open) awClose();
  if (!cam.stream) {
    await startCamera();
    if (!cam.stream) return;
  }
  const stage = el('to-stage');
  if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
  cam.worn = [o.id];
  cam.mode = 'live';
  live.on = true;
  stage.classList.add('is-3d');
  paintStage();
  liveHint('loading');
  try {
    live.loading ||= import('./tryon3d.js').then(async ({ Live3D }) => {
      const eng = new Live3D(stage, { onState: liveHint });
      await eng.load();
      return eng;
    });
    live.eng = await live.loading;
    const v = el('to-video');
    if (!v.videoWidth) await new Promise(r => v.addEventListener('loadeddata', r, { once: true }));
    if (live.stream !== cam.stream) { live.eng.setVideo(v); live.stream = cam.stream; }
    await live.eng.wear({ ...o.model, src: new URL(o.model.src, location.href).href });
    if (!live.on || !cam.worn.includes(o.id)) return;
    live.eng.start();
    liveHint(live.eng.tracked ? 'tracking' : 'searching');
  } catch {
    live.loading = null;
    live.eng = null;
    liveOff();
    cam.worn = [];
    paintStage();
    showErr('The live 3D try-on could not start on this device. Try another browser.');
  }
}

function liveOff() {
  live.on = false;
  live.eng?.stop();
  live.eng?.takeOff();
  el('to-stage')?.classList.remove('is-3d');
  const h = el('to-hint');
  if (h) h.textContent = 'Tap a piece to try it on';
}

function liveHint(state) {
  const h = el('to-hint');
  if (!h || !live.on) return;
  h.textContent = state === 'loading' ? 'Loading the 3D try-on…'
    : state === 'searching' ? 'Step back so your shoulders and arms are in the picture'
    : 'Move, turn around: it moves with you';
}

// The picture as the fan sees it: mirrored, like the stage.
function liveShot() {
  const src = live.eng?.canvas;
  if (!src) return null;
  live.eng.snapshot();
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d');
  g.translate(c.width, 0); g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c.toDataURL('image/jpeg', 0.9);
}

// The live 3D piece shows how it moves; the AI photo shows it truly worn. The camera picture
// (without the 3D piece) and the shop's picture of the piece go to the free AI from the fan's
// own browser; the answer is shown as the result, like the other try-ons.
async function liveReal() {
  const o = outfit(cam.worn[0]);
  const v = el('to-video');
  if (!live.on || !o || cam.busy || !v.videoWidth) return;
  const space = freeSpace();
  if (!space || !freeFits(o)) { toast('The AI photo is not available for this piece.'); return; }
  const base = toJpeg(v, true);
  cam.base = base;
  cam.busy = true;
  el('to-busy-img').src = imgOf(o);
  paintStage();
  const t0 = Date.now();
  const tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); el('to-busy-t').textContent = s < 3 ? 'Hold still' : `${s}s · free AI, up to a minute`; }, 500);
  try {
    const image = await freeTryOn({ photo: base, cat: o.cat, garment: new URL(imgOf(o, true), location.href).href, flat: !o.img || !!o.flat, space });
    liveOff();
    cam.first = base;
    cam.result = image;
    cam.ghosts = [];
    cam.mode = 'result';
  } catch (e) {
    toast(e instanceof FreeError && e.kind === 'quota' ? 'The free AI is used up for today on this device. The live 3D stays on.'
      : e instanceof FreeError && e.kind === 'busy' ? 'The free AI is busy right now. Try again in a moment.'
      : 'The AI photo could not be made. Try again.');
  } finally {
    clearInterval(tick);
    cam.busy = false;
    paintStage();
  }
}
