// #tryon: try an outfit on in front of the camera. The catalog is on the left (Men / Women,
// then the categories), the camera on the right. Drag a piece onto yourself (or tap it) and it
// goes on at once and stays on as you move: the pose model finds the shoulders, hips and head on
// the device and the piece's picture is drawn there (js/tryon-live.js). Tap it again to take it
// off; a top, a jacket and a hat can be worn together. Save keeps the picture with the outfit on.
// Each piece has a Shop button: the shop's page through its affiliate link (js/outfits.js).
//
// With the live AI switched on (DECART_API_KEY on the Worker), the camera goes to Decart's try-on
// model instead and comes back with the piece really on, for a minute a session (js/tryon-ai.js).
// Without it, or on a photo, the piece is drawn on the body on the device.
//
// When the device can't run the pose model, the page pins the pieces' pictures to the photo
// instead, marked as a preview, so the flow still works end to end.
import { CATS, SHOPS, catsFor, outfit, outfitsFor, buyLink, imgOf } from './outfits.js';
import { $, esc, icon, state, toast, campaign } from './ui.js';
import { loadPose, cutOut, bodyFrom, smooth, drawPiece, coverMap, drawOrder } from './tryon-live.js';

const G_KEY = 'atv-outfit-g';
const CLICKS = 'atv-outfit-clicks';
const MAX_SIDE = 1024;

const ui = { g: 'm', cat: 'all', bound: false };
const cam = { stream: null, mode: 'off', base: null, photo: null, item: null, worn: [], ghosts: [], via: '', busy: false, t: 0 };
// mode: off · live (camera or photo, nothing on) · ai (Decart redraws the camera with the piece on)
//   · ar (pieces drawn on the body, on the device) · result (a preview picture)
// via: '' the live try-on · 'preview' pictures pinned to a photo, when the device can't run it

const el = id => document.getElementById(id);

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
  if (!cam.aiAsked) { cam.aiAsked = true; fetch('api/tryon/live').then(r => r.json()).then(d => { cam.ai = !!d.on; }).catch(() => {}); }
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
        <video class="to-ai" id="to-ai" playsinline muted autoplay></video>
        <canvas class="to-ar" id="to-ar" aria-hidden="true"></canvas>
        <div class="to-ghosts" id="to-ghosts" aria-hidden="true"></div>
        <div class="to-scan" aria-hidden="true"></div>
        <div class="to-off" id="to-off">
          <span class="to-off-ic">${icon('i-camera')}</span>
          <b>See it on you</b>
          <p>Turn on your camera, then drag a piece off the rack onto yourself.</p>
          <button class="btn btn-coral" type="button" id="to-start">Turn on camera</button>
          <label class="to-upload">or <span>use a photo</span><input type="file" id="to-file" accept="image/*" hidden></label>
          <p class="to-err" id="to-err" role="alert" hidden></p>
        </div>
        <div class="to-drop" aria-hidden="true"><span>Drop it on you</span></div>
        <p class="to-hint" id="to-hint">Drag a piece onto yourself, or tap it</p>
        <p class="to-lost" id="to-lost">Step back so your shoulders are in the picture</p>
        <div class="to-busy" id="to-busy" role="status" aria-live="polite">
          <img id="to-busy-img" alt="">
          <b>Changing your outfit…</b>
          <small id="to-busy-t">Hold still</small>
        </div>
        <div class="to-tools" id="to-tools">
          <button type="button" class="to-tool" id="to-reset">${icon('i-back')}<span>Take it all off</span></button>
          <button type="button" class="to-tool" id="to-hold" aria-label="Hold to see the photo before">${icon('i-compare')}<span>Hold: before</span></button>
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
      <button type="button" class="to-item${cam.worn.includes(o.id) ? ' is-on' : ''}" data-item="${o.id}" aria-label="Try on: ${esc([o.brand, o.name].filter(Boolean).join(' '))}, ${esc(o.color)}">
        <span class="to-pic"><img src="${esc(imgOf(o))}" alt="" loading="lazy" width="320" height="320" draggable="false" referrerpolicy="no-referrer"></span>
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
  const badge = el('to-badge');
  if (cam.mode === 'ai' && ai.left != null) { badge.hidden = false; badge.textContent = `Live · ${Math.floor(ai.left / 60)}:${String(ai.left % 60).padStart(2, '0')} left`; }
  else { badge.hidden = !(cam.ghosts.length && cam.mode === 'result'); badge.textContent = 'Preview · the piece is pinned to your photo'; }
  const shot = el('to-shot');
  const showShot = cam.mode === 'result' || (cam.busy && cam.mode !== 'ar' && cam.base) || (!cam.stream && cam.photo);
  shot.hidden = !showShot;
  if (showShot) {
    const src = cam.busy && cam.mode !== 'ar' ? cam.base : cam.mode === 'result' ? cam.result : cam.photo;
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
  box.innerHTML = `<p class="eyebrow">You’re wearing</p><ul>${on.map(o => `<li>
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
  el('to-start').addEventListener('click', startCamera);
  el('to-file').addEventListener('change', e => { const f = e.target.files?.[0]; if (f) usePhoto(f); e.target.value = ''; });
  el('to-reset').addEventListener('click', backToCamera);
  el('to-save').addEventListener('click', save);
  const hold = el('to-hold');
  const before = on => { if (cam.mode === 'ar') { el('to-stage').classList.toggle('is-before', on); return; } if (cam.mode !== 'result') return; el('to-shot').src = on ? cam.first : cam.result; el('to-stage').classList.toggle('is-before', on); el('to-ghosts').hidden = on || !cam.ghosts.length; };
  hold.addEventListener('pointerdown', () => before(true));
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => hold.addEventListener(t, () => before(false)));
  bindDrag(root);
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
  stopAr();
  ai.session?.end('leave');
  cam.stream?.getTracks().forEach(t => t.stop());
  cam.stream = null;
  const v = el('to-video');
  if (v) v.srcObject = null;
  if ((cam.mode === 'live' || cam.mode === 'ar') && !cam.photo) { cam.mode = 'off'; cam.worn = []; }
}

// A photo from the device instead of the camera: shown as the "live" picture.
async function usePhoto(file) {
  if (!/^image\//.test(file.type)) return showErr('That file is not a photo.');
  const img = await loadImage(URL.createObjectURL(file)).catch(() => null);
  if (!img) return showErr('That photo could not be opened.');
  stopAr();
  live.lm = null;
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
  stopAr();
  ai.session?.end('user');
  cam.worn = [];
  cam.ghosts = [];
  cam.result = cam.first = cam.base = null;
  cam.mode = cam.stream || cam.photo ? 'live' : 'off';
  el('to-ghosts').innerHTML = '';
  el('to-stage').classList.remove('is-before');
  paintStage();
}

function save() {
  if (cam.mode === 'ar' || cam.mode === 'ai') cam.result = snapshot();
  if (!cam.result) return;
  const a = document.createElement('a');
  a.href = cam.result;
  a.download = `atvents-outfit-${cam.worn.join('-') || 'look'}.jpg`;
  document.body.append(a); a.click(); a.remove();
}

// ---------------------------------------------------------------- try on

async function tryItem(id) {
  const o = outfit(id);
  if (!o || cam.busy) return;
  if (cam.mode === 'off') {
    toast('Turn on your camera first, or use a photo.');
    el('to-start')?.focus();
    return;
  }
  if (cam.ai && cam.stream) return wearAi(o);
  if (cam.via !== 'preview') return wearLive(o);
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
  const slow = () => 'usually under 15s';
  const tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); el('to-busy-t').textContent = s < 3 ? 'Hold still' : `${s}s · ${slow()}`; }, 500);
  try {
    let image = null;
    if (!cam.via) {
      const r = await fetch('api/tryon', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ item: o.id, photo: base }) });
      const data = await r.json().catch(() => ({}));
      const noAi = (r.status === 503 && data.demo) || r.status === 404 || r.status === 405 || !(r.headers.get('content-type') || '').includes('json');   // 404/405: static hosting, no Worker
      if (r.ok && data.image) image = data.image;
      else if (noAi) cam.via = 'preview';
      else throw new Error(data.error || 'The outfit could not be changed. Try again.');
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

// ---------------------------------------------------------------- live try-on

const live = { raf: 0, lm: null, fw: 0, fh: 0, mirror: true, body: null, last: -1, cuts: new Map(), lost: false };
// The shops' pictures come through the Worker: their own servers don't let a page read the pixels.
const pieceSrc = o => o.img ? `api/outfit-img?id=${encodeURIComponent(o.id)}` : imgOf(o, true);

async function wearLive(o) {
  // Tap a piece that is on to take it off; a new one takes the place of the one of its kind.
  if (cam.worn.includes(o.id)) {
    cam.worn = cam.worn.filter(w => w !== o.id);
    if (!cam.worn.length) { stopAr(); cam.mode = 'live'; }
    paintStage();
    return;
  }
  const stage = el('to-stage');
  if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
  const first = !live.cuts.has(o.id) || !liveReady();
  if (first) {
    cam.busy = true;
    el('to-busy-img').src = imgOf(o);
    el('to-busy-t').textContent = liveReady() ? 'Putting it on' : 'Getting the try-on ready · only the first time';
    if (cam.mode !== 'ar') cam.mode = 'ar';
    paintStage();
  }
  try {
    await loadPose();
  } catch {
    cam.busy = false;
    cam.via = 'preview';
    cam.mode = cam.stream || cam.photo ? 'live' : 'off';
    paintStage();
    toast('This device cannot run the live try-on. Showing a preview instead.');
    return tryItem(o.id);
  }
  try {
    if (!live.cuts.has(o.id)) live.cuts.set(o.id, await cutOut(pieceSrc(o)));
  } catch {
    cam.busy = false;
    paintStage();
    toast('That piece did not load. Try another one.');
    return;
  }
  cam.worn = cam.worn.filter(w => outfit(w)?.cat !== o.cat);
  cam.worn.push(o.id);
  cam.busy = false;
  cam.mode = 'ar';
  paintStage();
  startAr();
}

let posed = null;
const liveReady = () => !!posed;

function startAr() {
  if (live.raf) return;
  loadPose().then(p => {
    posed = p;
    if (!cam.stream && cam.photo) {
      // A photo: found once.
      const img = el('to-shot');
      const run = () => {
        const r = p.detectForVideo(img, performance.now());
        live.lm = r.landmarks?.[0] || null; live.fw = img.naturalWidth; live.fh = img.naturalHeight; live.mirror = false; live.body = null;
      };
      if (img.complete && img.naturalWidth) run(); else img.addEventListener('load', run, { once: true });
    }
    live.raf = requestAnimationFrame(arLoop);
  }).catch(() => {});
}

export function stopAr() {
  if (live.raf) cancelAnimationFrame(live.raf);
  live.raf = 0;
  live.body = null;
  const c = el('to-ar');
  c?.getContext('2d').clearRect(0, 0, c.width, c.height);
}

function arLoop() {
  live.raf = 0;
  if (cam.mode !== 'ar' || !posed) return;
  const v = el('to-video');
  if (cam.stream && v.readyState >= 2 && v.currentTime !== live.last) {
    live.last = v.currentTime;
    try {
      const r = posed.detectForVideo(v, performance.now());
      live.lm = r.landmarks?.[0] || null; live.fw = v.videoWidth; live.fh = v.videoHeight; live.mirror = true;
    } catch { /* a frame the model skipped */ }
  }
  paintAr();
  live.raf = requestAnimationFrame(arLoop);
}

function paintAr() {
  const c = el('to-ar'), stage = el('to-stage');
  if (!c || !stage) return;
  const w = stage.clientWidth, h = stage.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const g = c.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  const now = live.lm && live.fw ? bodyFrom(live.lm, coverMap(live.fw, live.fh, w, h, live.mirror, !live.mirror)) : null;
  live.body = now ? (live.mirror ? smooth(live.body, now) : now) : null;
  const lost = !live.body;
  if (lost !== live.lost) { live.lost = lost; stage.classList.toggle('is-lost', lost); }
  if (lost) return;
  cam.worn.map(outfit).filter(Boolean).sort(drawOrder).forEach(o => drawPiece(g, live.body, o, live.cuts.get(o.id)));
}

// The picture with the outfit on, as the fan sees it, for Save.
function snapshot() {
  const stage = el('to-stage');
  const k = 2, W = stage.clientWidth * k, H = stage.clientHeight * k;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const isAi = cam.mode === 'ai';
  const src = isAi ? el('to-ai') : cam.stream ? el('to-video') : el('to-shot');
  const fw = src.videoWidth || src.naturalWidth, fh = src.videoHeight || src.naturalHeight;
  if (fw && fh) {
    const s = (cam.stream ? Math.max : Math.min)(W / fw, H / fh);
    if (!cam.stream) { g.fillStyle = '#141111'; g.fillRect(0, 0, W, H); }
    g.save();
    if (cam.stream && !isAi) { g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(src, (W - fw * s) / 2, (H - fh * s) / 2, fw * s, fh * s);
    g.restore();
  }
  if (!isAi) g.drawImage(el('to-ar'), 0, 0, W, H);
  return c.toDataURL('image/jpeg', 0.9);
}

// ---------------------------------------------------------------- live AI try-on

const ai = { session: null, starting: false, left: null };

async function wearAi(o) {
  if (ai.starting) return;
  const stage = el('to-stage');
  if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
  let garment;
  try {
    garment = await fetch(pieceSrc(o)).then(r => { if (!r.ok) throw new Error(); return r.blob(); });
  } catch { toast('That piece did not load. Try another one.'); return; }
  if (ai.session) {
    // A new piece in the same session: Decart swaps it in a moment.
    cam.worn = [o.id];
    paintStage();
    ai.session.set(garment, o).catch(() => toast('That piece did not go on. Try again.'));
    return;
  }
  ai.starting = true;
  cam.busy = true;
  el('to-busy-img').src = imgOf(o);
  el('to-busy-t').textContent = 'Starting the live try-on';
  paintStage();
  stopAr();
  const out = el('to-ai');
  try {
    const { startLive } = await import('./tryon-ai.js');
    ai.session = await startLive({
      stream: cam.stream, garment, o,
      onStream: s => { out.srcObject = s; out.play().catch(() => {}); },
      onTick: left => { ai.left = left; if (cam.mode === 'ai') paintStage(); },
      onEnd: reason => {
        ai.session = null; ai.left = null;
        out.srcObject = null;
        cam.worn = [];
        if (cam.mode === 'ai') cam.mode = cam.stream ? 'live' : 'off';
        paintStage();
        if (reason === 'time') toast('Your live try-on minute is up. Tap a piece to start again.');
        else if (reason === 'insufficient_credits') { cam.ai = false; toast('The live try-on is resting. Showing the quick try-on instead.'); }
        else if (reason !== 'user' && reason !== 'leave') toast('The live try-on stopped. Tap a piece to start again.');
      },
    });
    cam.worn = [o.id];
    cam.mode = 'ai';
  } catch (e) {
    ai.session = null;
    if (e?.demo) cam.ai = false;
    toast(e?.daily ? e.message : 'The live try-on did not start. Showing the quick try-on instead.');
    ai.starting = false;
    cam.busy = false;
    paintStage();
    return wearLive(o);
  }
  ai.starting = false;
  cam.busy = false;
  paintStage();
}
