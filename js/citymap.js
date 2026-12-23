// Getting there, on the map (3D Pass Plus). The venue's neighbourhood drawn in Atvents' own
// night palette from OpenStreetMap (assets/maps/<area>.json, scripts/bake-maps.mjs): warm
// dark blocks with a lit edge, streets by weight, green, water and rail. Opening it pulls
// back from the venue to the streets round it. The stops (MRT, KRL, TransJakarta, bus,
// parking) sit on it as pins; with one picked the city dims and the walk to the venue's
// nearest door lights up in coral, a spark running along it to the venue.
// Map data © OpenStreetMap contributors (ODbL), credited on the map.
//
// Directions (js/seatplus.js, js/harih.js) draws it in 'spots' mode over satellite imagery:
// the area as it looks from above, bright, with every place round the venue as a pin; with
// one picked the photo dims a little and the walk there glows orange.
import { kindIcon } from './kindicons.js';
import { makeGraph, doorsOf, fromDoors, walkFrom, centroid } from './walk.js';
import { esc } from './ui.js';
import { CONFIG } from './config.js';

const AREA_OF = {
  'Gelora Bung Karno Main Stadium': 'gbk', 'Stadion Madya GBK': 'gbk', 'Indonesia Arena': 'gbk',
  'Istora Senayan GBK': 'gbk', 'Basket Hall GBK': 'gbk', 'Tennis Indoor GBK': 'gbk',
  'Jakarta International Stadium': 'jis', 'JIExpo Kemayoran': 'jiexpo',
  'ICE BSD City, Hall 5–6': 'icebsd', 'Graha UNESA': 'unesa',
};
export const mapAreaOf = place => AREA_OF[place] || null;

export const KINDS = [
  ['mrt', 'MRT', 'M'], ['krl', 'KRL', 'K'], ['lrt', 'LRT', 'L'],
  ['tj', 'TransJakarta', 'TJ'], ['bus', 'Bus', 'B'], ['parking', 'Parking', 'P'],
];
const KIND = Object.fromEntries(KINDS.map(([k, label, badge]) => [k, { label, badge }]));

// The palette: Atvents' night, not a street map's day.
const C = {
  ground: '#110e0d', green: '#18201a', water: '#0e1a21', park: '#1a1615',
  road: { foot: '#2a2320', service: '#2d2623', street: '#3a312c', main: '#54463d', major: '#6a574b' },
  rail: '#7a6658', block: '#231d1b', blockTall: '#2b2321', blockEdge: '#3b302c', shade: '#0b0908',
  venue: '#3b211d', coral: '#ec5446', coral2: '#ff7d6b',
};

// ---------------------------------------------------------------- the area

const areas = new Map();
export function loadArea(key) {
  if (!areas.has(key)) {
    areas.set(key, fetch(`assets/maps/${key}.json`)
      .then(r => { if (!r.ok) throw new Error(`map ${key}: ${r.status}`); return r.json(); })
      .then(prep)
      .catch(err => { areas.delete(key); throw err; }));
  }
  return areas.get(key);
}

function ringPath(arr, from = 0) {
  const p = new Path2D();
  p.moveTo(arr[from], arr[from + 1]);
  for (let i = from + 2; i < arr.length; i += 2) p.lineTo(arr[i], arr[i + 1]);
  p.closePath();
  return p;
}
function linePath(lines) {
  const p = new Path2D();
  for (const l of lines) { p.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) p.lineTo(l[i], l[i + 1]); }
  return p;
}

function prep(A) {
  const low = new Path2D(), tall = new Path2D();
  for (const b of A.buildings) (b[0] >= 18 ? tall : low).addPath(ringPath(b, 1));
  const polys = list => { const p = new Path2D(); for (const r of list) p.addPath(ringPath(r)); return p; };
  const G = makeGraph(A.graph);
  const venues = Object.fromEntries(Object.entries(A.venues).map(([place, v]) => [place, { ...v, path: ringPath(v.ring), c: centroid(v.ring) }]));
  return {
    ...A, G, venues, fields: new Map(),
    paths: {
      low, tall, green: polys(A.green), water: polys(A.water), park: polys(A.parking),
      rivers: linePath(A.rivers), rail: linePath(A.rail),
      roads: Object.fromEntries(Object.entries(A.roads).map(([k, v]) => [k, linePath(v)])),
    },
  };
}

// Every stop's walk to a venue, nearest first (one search from the venue's doors).
export function walksTo(A, place) {
  const v = A.venues[place];
  if (!v) return [];
  if (!A.fields.has(place)) A.fields.set(place, fromDoors(A.G, doorsOf(A.G, v.ring)));
  const field = A.fields.get(place);
  return A.stops.map((s, i) => ({ ...s, id: i, walk: walkFrom(A.G, field, [[s.x, s.y], ...(s.gates || [])]) }))
    .filter(s => s.walk).sort((a, b) => a.walk.metres - b.walk.metres);
}

// ---------------------------------------------------------------- the view

// ---------------------------------------------------------------- the satellite layer

// Esri World Imagery, in Web Mercator tiles of 256 px, credited on the map. With the site's
// ArcGIS Location Platform key the tiles come from the keyed basemap service (free tier).
const SAT = {
  url: (z, x, y) => CONFIG.esriKey
    ? `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?token=${CONFIG.esriKey}`
    : `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
  min: 12, max: 19,
  credit: 'Powered by <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> · Maxar, Earthstar Geographics',
};
export const SAT_URL = SAT.url;
const R_EARTH = 6378137, D2R = Math.PI / 180;
const tiles = new Map();
function tileOf(z, x, y, onload, ask = true) {
  const key = `${z}/${x}/${y}`;
  let t = tiles.get(key);
  if (!t && !ask) return { ok: false };
  if (!t) {
    const img = new Image();
    t = { img, ok: false };
    img.decoding = 'async';
    img.onload = () => { t.ok = true; t.onload?.(); };
    img.onerror = () => { t.bad = true; };
    img.src = SAT.url(z, x, y);
    tiles.set(key, t);
  }
  if (onload && !t.ok) t.onload = onload;
  return t;
}
// The map's metres (x east, y south of the area's centre) and latitude and longitude.
export function toLatLon(A, x, y) {
  const [lat0, lon0] = A.center;
  return [lat0 - y / R_EARTH / D2R, lon0 + x / (R_EARTH * Math.cos(lat0 * D2R)) / D2R];
}
function toXY(A, lat, lon) {
  const [lat0, lon0] = A.center;
  return [(lon - lon0) * D2R * R_EARTH * Math.cos(lat0 * D2R), (lat0 - lat) * D2R * R_EARTH];
}
// Tile numbers (fractional) for a latitude and longitude at a zoom, and back.
export const tileXY = (lat, lon, z) => [(lon + 180) / 360 * 2 ** z, (1 - Math.asinh(Math.tan(lat * D2R)) / Math.PI) / 2 * 2 ** z];
const tileLon = (tx, z) => tx / 2 ** z * 360 - 180;
const tileLat = (ty, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * ty / 2 ** z))) / D2R;

const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const still = () => !!calm?.matches;
// The smooth zoom-and-pan path (van Wijk and Nuij, as d3.interpolateZoom): from view a to b,
// pulling back as far as the distance asks and coming in again. Views are { x, y, s }.
function zoomPath(a, b, W) {
  const rho = Math.SQRT2, w0 = W / a.s, w1 = W / b.s, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
  let f, S;
  if (d2 < 1e-6) {
    S = Math.log(w1 / w0) / rho;
    f = t => ({ x: a.x + t * dx, y: a.y + t * dy, s: W / (w0 * Math.exp(rho * t * S)) });
  } else {
    const d1 = Math.sqrt(d2);
    const b0 = (w1 * w1 - w0 * w0 + 4 * d2) / (2 * w0 * 2 * d1), b1 = (w1 * w1 - w0 * w0 - 4 * d2) / (2 * w1 * 2 * d1);
    // log(√(b²+1) − b) is −asinh(b): the same, without the subtraction that rounds to zero (and
    // the log to −∞) when the flight is long next to the view, as on the map's first opening.
    const r0 = -Math.asinh(b0), r1 = -Math.asinh(b1);
    S = (r1 - r0) / rho;
    f = t => {
      const q = t * S, u = (w0 / (2 * d1)) * (Math.cosh(r0) * Math.tanh(rho * q + r0) - Math.sinh(r0));
      return { x: a.x + u * dx, y: a.y + u * dy, s: W / ((w0 * Math.cosh(r0)) / Math.cosh(rho * q + r0)) };
    };
  }
  f.S = Math.abs(S);
  return f;
}
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class CityMap {
  // mode 'spots': On the day (js/harih.js) — the places round the venue (toilets, prayer
  // rooms, gates, booths) as pins instead of the stops, set with setSpots.
  constructor(host, { onPick, onSpot, mode = 'stops' } = {}) {
    this.host = host;
    this.onPick = onPick;
    this.onSpot = onSpot;
    this.mode = mode;
    this.sat = mode === 'spots';
    this.spots = [];
    this.el = document.createElement('div');
    this.el.className = 'citymap';
    this.el.hidden = true;
    this.el.innerHTML = `<canvas class="cm-canvas cm-far" aria-hidden="true"></canvas><canvas class="cm-canvas cm-base" aria-hidden="true"></canvas><canvas class="cm-canvas cm-top" aria-hidden="true"></canvas>
      <div class="cm-pins"></div>
      <div class="cm-zoom"><button class="sq sq-sm" type="button" data-cm="in" aria-label="Zoom in"><svg><use href="#i-plus"/></svg></button><button class="sq sq-sm" type="button" data-cm="out" aria-label="Zoom out"><svg><use href="#i-minus"/></svg></button></div>
      <p class="cm-attr">${this.sat ? `${SAT.credit} · © ` : 'Map data © '}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors</p>`;
    this.el.classList.toggle('is-sat', this.sat);
    host.appendChild(this.el);
    // Two layers: the photo (or streets) below, drawn only when the view settles or tiles
    // arrive, and above it what moves every frame (the walk's glow, the pulse).
    this.canvas = this.el.querySelector('.cm-top');
    this.ctx = this.canvas.getContext('2d');
    // Browsers whose canvas has no filter (older Safari) brighten the photo with CSS instead.
    this.el.classList.toggle('cm-cssfilter', !('filter' in this.ctx));
    this.pins = this.el.querySelector('.cm-pins');
    this.base = this.el.querySelector('.cm-base');
    // Under a flight: one wide picture of everything the flight passes over, so pulling back
    // never shows an edge; hidden the rest of the time.
    this.far = this.el.querySelector('.cm-far');
    this.view = { x: 0, y: 0, s: 1 };
    this.route = null;
    this.dirty = true;
    this._frame = this._frame.bind(this);
    this._bind();
    this.ro = new ResizeObserver(() => { this._size(); this.dirty = true; });
    this.ro.observe(this.el);
  }

  // Opens on an area and a venue: from the venue filling the screen, back to the streets.
  async open(key, place) {
    this.area = await loadArea(key);
    this.place = place;
    this.venue = this.area.venues[place] || null;
    this.walks = walksTo(this.area, place);
    this.route = null;
    this.el.hidden = false;
    this._size();
    const c = this.venue ? this.venue.c : [0, 0];
    const span = this.venue ? this._span(this.venue.ring) : 200;
    const { w: rw, h: rh } = this._room(), room = Math.min(rw, rh);
    const from = { x: c[0], y: c[1], s: (room * 0.95) / span };
    const to = this.mode === 'spots' ? this._fitAround(c, 520) : this._fitAround(c, Math.max(420, ...this.walks.slice(0, 6).map(s => Math.hypot(s.x - c[0], s.y - c[1]) * 1.3)));
    this.view = { ...from };
    this._pinsBuild();
    this.el.classList.remove('is-in');
    requestAnimationFrame(() => this.el.classList.add('is-in'));
    this.flyTo(to, still() ? 0 : 1700);
    this._loop(true);
  }

  close() {
    this._stopFly();
    this.el.hidden = true;
    this.el.classList.remove('is-in');
    this.route = null;
    this._loop(false);
  }

  // The space the panel takes (beside it on a wide screen, below on a phone), kept clear: any
  // of left, top, right and bottom, in pixels.
  setInset(inset) { this.inset = { left: 0, top: 0, right: 0, bottom: 0, ...inset }; this.dirty = true; }

  // Picks a stop (by its id in walks) or none: the city dims, the walk lights up.
  pick(id) {
    const s = this.walks?.find(w => w.id === id) || null;
    this.route = s ? { stop: s, pts: s.walk.pts, len: this._len(s.walk.pts), t0: performance.now() } : null;
    this.dirty = true;
    this._pinsPaint();
    if (s) {
      // The whole walk, the stop itself and the venue in view.
      const xs = [s.x, ...s.walk.pts.map(p => p[0])], ys = [s.y, ...s.walk.pts.map(p => p[1])];
      if (this.venue) this.venue.ring.forEach((v, i) => (i % 2 ? ys : xs).push(v));
      this.flyTo(this._fitBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)), still() ? 0 : 900);
    }
  }

  // On the day: the places shown, and the one picked (by id) or none.
  // With `route`, the picked place's walk (its `walk.pts`) glows and the photo dims round it.
  setSpots(list, on = null, { route = false } = {}) {
    this.spots = list;
    this.spotOn = on;
    const p = on != null ? list.find(q => q.id === on) : null;
    const pts = route && p?.walk?.pts?.length > 1 ? p.walk.pts : null;
    this.route = pts ? { stop: { x: pts[0][0], y: pts[0][1] }, pts, len: this._len(pts), t0: performance.now() } : null;
    if (this.area) this._pinsBuild();
    this.dirty = true;
  }
  // The places of one tab in view, or the one picked brought to the middle.
  focusSpots(on = null) {
    const list = on != null ? this.spots.filter(p => p.id === on) : this.spots;
    if (!list.length || !this.area) return;
    // A walk lit: all of it, the place and the venue in view.
    if (on != null && this.route) {
      const xs = [list[0].x, ...this.route.pts.map(p => p[0])], ys = [list[0].y, ...this.route.pts.map(p => p[1])];
      if (this.venue) this.venue.ring.forEach((v, i) => (i % 2 ? ys : xs).push(v));
      this.flyTo(this._fitBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)), still() ? 0 : 900);
      return;
    }
    if (list.length === 1) { const [p] = list; this.flyTo(this._centreFor(p.x, p.y, Math.max(this.view.s, 1.1)), still() ? 0 : 700); return; }
    const xs = list.map(p => p.x), ys = list.map(p => p.y);
    if (this.venue) this.venue.ring.forEach((v, i) => (i % 2 ? ys : xs).push(v));
    this.flyTo(this._fitBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)), still() ? 0 : 800);
  }

  flyTo(to, ms) {
    const from = { ...this.view };
    if (!ms) { this.view = { ...to }; this.anim = null; this.dirty = true; return; }
    // The flight slides the photo drawn here instead of redrawing it every frame (see
    // _frame); what changed before it (a walk, its veil) is drawn first.
    this._stopFly();
    if (this.dirty || !this._baseView) { this._paintBase(performance.now()); this.dirty = false; }
    const a = { from, to, t0: performance.now(), ms, e: 0 };
    // A short hop (a zoom button) is a plain blend. Anything longer pulls back first and then
    // comes in, on the smooth zoom-and-pan path (van Wijk and Nuij), slower the further it goes.
    if (ms >= 600) {
      const path = zoomPath(from, to, this.W);
      a.path = path; a.ms = Math.max(ms, Math.min(2000, 450 + path.S * 520));
      // The wide picture: everything any frame of the flight shows, drawn once now.
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, low = Infinity, turn = 0;
      let ok = Number.isFinite(path.S);
      for (let i = 0; i <= 32 && ok; i++) { const v = path(i / 32); ok = v.s > 0 && Number.isFinite(v.s) && Number.isFinite(v.x) && Number.isFinite(v.y); }
      // A path that does not hold (or a picture far too wide to draw) flies as a plain blend.
      if (!ok) { delete a.path; a.ms = ms; this.anim = a; return; }
      for (let i = 0; i <= 32; i++) {
        const e = i / 32, v = path(e), hw = this.W / 2 / v.s, hh = this.H / 2 / v.s;
        x0 = Math.min(x0, v.x - hw); x1 = Math.max(x1, v.x + hw); y0 = Math.min(y0, v.y - hh); y1 = Math.max(y1, v.y + hh);
        if (v.s < low) { low = v.s; turn = e; }
      }
      a.farView = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, s: Math.min(this.W / (x1 - x0), this.H / (y1 - y0)) };
      // Where the far picture hands over to the sharp one of where it lands.
      a.turn = Math.min(0.7, Math.max(0.4, turn));
      // The tiles of the widest view and of where it lands are asked for now (drawn on the
      // hidden far layer), so each frame of the flight finds them here.
      this._drawOn(this.far, a.farView);
      this._drawOn(this.far, to);
      this.el.classList.add('cm-flying');
    }
    this.anim = a;
  }
  // Ends a flight early (a finger or the wheel on the map): the layers back as they were.
  _stopFly() {
    if (!this.anim?.farView) return;
    this.anim = null;
    this.base.style.opacity = '';
    this.far.style.visibility = 'hidden';
    this.el.classList.remove('cm-flying');
    this.dirty = true;
  }

  dispose() { this.close(); this.ro.disconnect(); this.el.remove(); }

  // ---------- geometry

  _size() {
    // 1.5 pixels to the point at most: the photo's tiles are picked for that density anyway,
    // and a Retina screen's full 2 is almost twice the pixels to fill every frame.
    const r = this.el.getBoundingClientRect(), dpr = Math.min(1.5, devicePixelRatio || 1);
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height); this.dpr = dpr;
    for (const c of [this.canvas, this.base, this.far]) {
      c.width = Math.round(this.W * dpr); c.height = Math.round(this.H * dpr);
      c.style.width = `${this.W}px`; c.style.height = `${this.H}px`;
    }
    this._baseView = null; this._veilKey = null;
    if (this._shifted) { this.base.style.transform = ''; this._shifted = false; }
    // A new size clears the canvases: in a flight the far picture is drawn again at once.
    if (this.anim?.farView && this.area) this._drawOn(this.far, this.anim.farView);
    this.inset ||= { left: 0, top: 0, right: 0, bottom: 0 };
  }
  _span(ring) { const xs = ring.filter((_, i) => i % 2 === 0), ys = ring.filter((_, i) => i % 2); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); }
  _len(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
  // The view centred on the clear part of the screen.
  _room() { const i = this.inset; return { w: this.W - i.left - i.right, h: this.H - i.top - i.bottom }; }
  _centreFor(cx, cy, s) { const i = this.inset; return { x: cx + (i.right - i.left) / 2 / s, y: cy + (i.bottom - i.top) / 2 / s, s }; }
  _fitAround(c, r) { const { w, h } = this._room(), room = Math.min(w, h) - 48; return this._centreFor(c[0], c[1], Math.max(0.08, room / (2 * r))); }
  _fitBox(x0, y0, x1, y1) {
    // Room for the pins' names, which hang to the right of their points.
    const pad = Math.min(96, this.W * 0.14), label = Math.min(130, this.W * 0.2), w = Math.max(60, x1 - x0), h = Math.max(60, y1 - y0);
    const room = this._room(), s = Math.max(0.08, Math.min((room.w - 2 * pad - label) / w, (room.h - 2 * pad) / h, 4));
    const v = this._centreFor((x0 + x1) / 2, (y0 + y1) / 2, s);
    v.x += label / 2 / s;
    return v;
  }
  toScreen(x, y) { const v = this.view; return [(x - v.x) * v.s + this.W / 2, (y - v.y) * v.s + this.H / 2]; }
  toWorld(px, py) { const v = this.view; return [(px - this.W / 2) / v.s + v.x, (py - this.H / 2) / v.s + v.y]; }
  _clamp() {
    const v = this.view, R = this.area?.r || 1500;
    v.s = Math.min(6, Math.max(0.08, v.s));
    v.x = Math.max(-R, Math.min(R, v.x)); v.y = Math.max(-R, Math.min(R, v.y));
  }

  // ---------- input

  _bind() {
    const ptrs = new Map();
    let last = null;
    this.el.addEventListener('pointerdown', e => {
      if (e.target.closest('button, a')) return;
      this.el.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      this._held = ptrs.size;
      this._stopFly();
      this.anim = null;
      last = null;
    });
    this.el.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      const pts = [...ptrs.values()];
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      const spread = pts.length > 1 ? Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) : 0;
      if (last && last.n === pts.length) {
        const v = this.view;
        if (spread && last.spread) this._zoomAt(cx, cy, spread / last.spread);
        v.x -= (cx - last.cx) / v.s; v.y -= (cy - last.cy) / v.s;
        this._clamp(); this.dirty = true;
      }
      last = { cx, cy, spread, n: pts.length };
    });
    const up = e => { ptrs.delete(e.pointerId); this._held = ptrs.size; last = null; };
    this.el.addEventListener('pointerup', up);
    this.el.addEventListener('pointercancel', up);
    this.el.addEventListener('wheel', e => {
      e.preventDefault();
      this.anim = null;
      this._wheelAt = performance.now();
      this._stopFly();
      this._zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0016));
    }, { passive: false });
    this.el.addEventListener('click', e => {
      const z = e.target.closest('[data-cm]')?.dataset.cm;
      if (z) { const r = this.el.getBoundingClientRect(), i = this.inset, room = this._room(); this._zoomAt(r.left + i.left + room.w / 2, r.top + i.top + room.h / 2, z === 'in' ? 1.6 : 1 / 1.6, true); return; }
      const pin = e.target.closest('[data-stop]');
      if (pin) this.onPick?.(+pin.dataset.stop);
      const spot = e.target.closest('[data-spot]');
      if (spot) this.onSpot?.(spot.dataset.spot);
    });
  }
  _zoomAt(clientX, clientY, k, animate = false) {
    const r = this.el.getBoundingClientRect(), px = clientX - r.left, py = clientY - r.top;
    const [wx, wy] = this.toWorld(px, py), v = this.view;
    const s = Math.min(6, Math.max(0.08, v.s * k));
    const to = { s, x: wx - (px - this.W / 2) / s, y: wy - (py - this.H / 2) / s };
    if (animate && !still()) this.flyTo(to, 320); else { this.view = to; this._clamp(); this.dirty = true; }
  }

  // ---------- pins

  _pinsBuild() {
    if (this.mode === 'spots') {
      const others = Object.entries(this.area.venues).filter(([p]) => p !== this.place);
      this.pins.innerHTML = this.spots.map(p => `<button class="cm-pin cm-spot${p.id === this.spotOn ? ' is-on' : ''}${p.sample ? ' is-sample' : ''}" type="button" data-spot="${esc(p.id)}" data-kind="${esc(p.kind)}" aria-pressed="${p.id === this.spotOn}"><b>${kindIcon(p.kind) || esc(p.badge)}</b><span>${esc(p.short || p.name)}</span></button>`).join('')
        + (this.venue ? `<span class="cm-venue is-main"><i></i><span>${esc(this.place)}</span></span>` : '')
        + others.map(([p]) => `<span class="cm-venue" data-place="${esc(p)}"><span>${esc(p)}</span></span>`).join('');
      this.pins.classList.toggle('has-route', this.spotOn != null);
      // Each pin with its place and how wide it is with its name (a guess from the name's
      // length, so nothing is measured): what _pinsPlace and _declutter work from.
      const byId = new Map(this.spots.map(p => [p.id, p]));
      this._spotPins = [...this.pins.querySelectorAll('.cm-spot')].map(el => {
        const p = byId.get(el.dataset.spot);
        return p && { el, p, w: 44 + 7 * (p.short || p.name || '').length, on: p.id === this.spotOn };
      }).filter(Boolean);
      this._declutAt = 0;
      return;
    }
    this._spotPins = null;
    const near = new Set();
    // The nearest few of each kind; the rest stay off the map to keep it calm.
    for (const [k] of KINDS) this.walks.filter(s => s.kind === k).slice(0, k === 'tj' || k === 'bus' ? 3 : 2).forEach(s => near.add(s.id));
    this.shown = this.walks.filter(s => near.has(s.id));
    const others = Object.entries(this.area.venues).filter(([p]) => p !== this.place);
    this.pins.innerHTML = this.shown.map(s => `<button class="cm-pin" type="button" data-stop="${s.id}" data-kind="${s.kind}"><b>${esc(KIND[s.kind].badge)}</b><span>${esc(s.name)}</span></button>`).join('')
      + (this.venue ? `<span class="cm-venue is-main"><i></i><span>${esc(this.place)}</span></span>` : '')
      + others.map(([p]) => `<span class="cm-venue" data-place="${esc(p)}"><span>${esc(p)}</span></span>`).join('');
    this._pinsPaint();
  }
  _pinsPaint() {
    if (this.mode === 'spots') return;
    const id = this.route?.stop.id;
    this.pins.classList.toggle('has-route', id != null);
    this.pins.querySelectorAll('.cm-pin').forEach(b => { const on = +b.dataset.stop === id; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  }
  // Every pin keeps its icon; a pin's name shows only where it covers no other pin's icon and
  // no name already shown, the picked place's first, then in the list's order (nearest first).
  // Places inside the stadium (a dozen round its ring) stand aside, icon and all, where another
  // icon already sits: zoomed out the stadium is a few dozen pixels across; zoomed in, or
  // picked, they show. The list keeps them all.
  _declutter() {
    const pins = this._spotPins || [];
    const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const placed = [];
    const seq = pins.map((q, i) => i).sort((a, b) => (pins[b].on - pins[a].on) || (!!pins[a].p.inside - !!pins[b].p.inside));
    for (const i of seq) {
      const q = pins[i];
      const gone = !q.on && !!q.p.inside && placed.some(([x, y]) => Math.hypot(x - q.x, y - q.y) < 24);
      if (!gone) placed.push([q.x, q.y]);
      if (q.gone !== gone) { q.gone = gone; q.el.classList.toggle('is-gone', gone); }
      q.icon = [q.x - 14, q.y - 14, q.x + 14, q.y + 14];
    }
    const icons = pins.filter(q => !q.gone).map(q => q.icon);
    const shown = [];
    const order = pins.map((q, i) => i).sort((a, b) => pins[b].on - pins[a].on);
    for (const i of order) {
      const q = pins[i];
      if (q.gone) continue;
      const name = [q.x + 14, q.y - 13, q.x - 14 + q.w, q.y + 13];
      const bare = !q.on && (shown.some(b => hit(name, b)) || icons.some(b => b !== q.icon && hit(name, b)));
      if (!bare) shown.push(name);
      if (q.bare !== bare) { q.bare = bare; q.el.classList.toggle('is-bare', bare); }
    }
    // The other venues' names (Stadion Madya, Basket Hall...) give way to the pins on them.
    for (const el of this.pins.querySelectorAll('.cm-venue[data-place]')) {
      if (el._x == null) continue;
      const w = (el._w ||= 20 + 7.4 * el.textContent.trim().length) / 2;
      const box = [el._x - w, el._y - 10, el._x + w, el._y + 10];
      const hidden = shown.some(b => hit(box, b)) || icons.some(b => hit(box, b));
      if (el._hit !== hidden) { el._hit = hidden; el.hidden = this.view.s < 0.5 || hidden; }
    }
  }
  _pinsPlace() {
    for (const q of this._spotPins || []) {
      const [x, y] = this.toScreen(q.p.x, q.p.y);
      q.x = x; q.y = y;
      q.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    // Names that would sit on other pins go, a few times a second while the map moves.
    const now = performance.now();
    if (this._spotPins && (!this._movingCls || now - (this._declutAt || 0) > 120)) { this._declutAt = now; this._declutter(); }
    for (const b of this.pins.querySelectorAll('.cm-pin:not(.cm-spot)')) {
      const s = this.walks.find(w => w.id === +b.dataset.stop);
      const [x, y] = this.toScreen(s.x, s.y);
      b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    const main = this.pins.querySelector('.cm-venue.is-main');
    if (main && this.venue) { const [x, y] = this.toScreen(...this.venue.c); main.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
    for (const el of this.pins.querySelectorAll('.cm-venue[data-place]')) {
      const v = this.area.venues[el.dataset.place], [x, y] = this.toScreen(...v.c);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el._x = x; el._y = y;
      el.hidden = this.view.s < 0.5 || !!el._hit;
    }
  }

  // ---------- drawing

  _loop(on) {
    cancelAnimationFrame(this.raf);
    if (on) this.raf = requestAnimationFrame(this._frame);
  }
  // Moving: a flight, a finger or the mouse on the map, or the wheel a moment ago.
  _moving(now) { return !!this.anim || this._held > 0 || now - (this._wheelAt || 0) < 180; }
  _frame(now) {
    if (this.el.hidden) return;
    if (this.anim) {
      const a = this.anim, { from, to, t0, ms } = a, e = ease(Math.min(1, (now - t0) / ms));
      let u = Math.min(1, (now - t0) / ms);
      a.e = e;
      if (a.path) { this.view = a.path(e); if (!(this.view.s > 0 && Number.isFinite(this.view.x + this.view.y + this.view.s))) { this.view = { ...to }; u = 1; } }
      else {
        // Zoom in a logarithmic blend, so it pulls back at an even rate.
        const ls = Math.log(from.s) + (Math.log(to.s) - Math.log(from.s)) * e;
        this.view = { s: Math.exp(ls), x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
      }
      this.dirty = true;
      if (u >= 1) { this.view = { ...to }; this.anim = null; if (a.farView) this._landed(a, now); }
    }
    const moving = this._moving(now);
    if (moving !== this._movingCls) { this._movingCls = moving; this.el.classList.toggle('is-moving', moving); if (!moving && this._spotPins) this._declutter(); }
    // Tiles that came in: one redraw for all that arrived in the last moment, not one each.
    if (this._tileDue && !moving && now - (this._tileAt || 0) > 160) { this._tileDue = false; this._tileAt = now; this.dirty = true; }
    if (this._shifted && !moving) this.dirty = true;
    // Between moves only the glow and the spark change: 30 frames a second is plenty for them.
    if (!this.dirty && now - (this._last || 0) < 32) { this.raf = requestAnimationFrame(this._frame); return; }
    this._last = now;
    if (this.dirty) {
      // On the move the photo drawn last slides and scales under the screen, no redraw: a
      // flight is redrawn where it lands, a drag or the wheel every quarter second or so.
      if (this.anim?.farView) this._flyDraw(now);
      else if (moving && this._baseView && (this.anim || now - this._baseAt < 240)) this._shiftBase();
      else this._paintBase(now);
      this._pinsPlace();
      this.dirty = false;
    }
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.route) this._drawRoute(now);
    else if (this.venue) this._drawPulse(now);
    this.raf = requestAnimationFrame(this._frame);
  }
  _paintBase(now) {
    this._drawBase();
    this._baseView = { ...this.view }; this._baseAt = now;
    if (this._shifted) { this.base.style.transform = ''; this._shifted = false; }
    this.base.style.opacity = '';
    if (this.far) this.far.style.visibility = 'hidden';
  }
  // A picture drawn for a view other than the one on screen (the far one, or where it lands).
  _drawOn(cv, view) {
    const keep = this.view;
    this.view = view; this._full = true;
    try { this._drawBase(cv); } finally { this.view = keep; this._full = false; }
  }
  // A layer drawn for view b, slid and scaled to sit right under the view on screen.
  _place(cv, b) {
    const v = this.view, k = v.s / b.s;
    const tx = (this.W / 2) * (1 - k) + (b.x - v.x) * v.s, ty = (this.H / 2) * (1 - k) + (b.y - v.y) * v.s;
    cv.style.transform = `matrix(${k}, 0, 0, ${k}, ${tx}, ${ty})`;
  }
  // In a flight: the far picture below; above it the sharp one where it took off, fading as
  // it pulls back, then the sharp one where it lands (drawn at the turn), fading in.
  _flyLayers(a, now) {
    if (this._tileDue && now - (this._tileAt || 0) > 200) {
      this._tileDue = false; this._tileAt = now;
      this._drawOn(this.far, a.farView);
      if (a.toDrawn) this._drawOn(this.base, a.to);
    }
    if (!this._baseView) { this._drawBase(); this._baseView = { ...this.view }; }
    if (!a.toDrawn && a.e >= a.turn) { this._drawOn(this.base, a.to); this._baseView = { ...a.to }; a.toDrawn = true; }
    this._place(this.far, a.farView);
    this._place(this.base, this._baseView); this._shifted = true;
    const sm = (lo, hi, x) => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
    this.base.style.opacity = String(a.toDrawn ? sm(a.turn, Math.min(0.96, a.turn + 0.28), a.e) : 1 - sm(0.02, a.turn * 0.85, a.e));
  }
  // Landed: the sharp picture of where it landed is already there; it is redrawn only if
  // tiles came in since.
  _landed(a, now) {
    this.el.classList.remove('cm-flying'); this.dirty = true;
    if (a.toDrawn && !this._tileDue) {
      this._baseView = { ...a.to }; this._baseAt = now;
      this.base.style.transform = ''; this._shifted = false;
      this.base.style.opacity = '';
      this.far.style.visibility = 'hidden';
    }
  }
  // A flight drawn frame by frame from the tiles already here (the far and landing ones were
  // asked for when it took off): one continuous zoom out and in, no picture slid or cropped.
  // The photo's brightening is a CSS filter for the flight and drawn in again where it lands.
  _flyDraw(now) {
    this._fly = true;
    try { this._drawBase(); } finally { this._fly = false; }
    this._baseView = { ...this.view }; this._baseAt = now;
    if (this._shifted) { this.base.style.transform = ''; this._shifted = false; }
    this.base.style.opacity = '';
  }
  _shiftBase() {
    const b = this._baseView, v = this.view, k = v.s / b.s;
    const tx = (this.W / 2) * (1 - k) + (b.x - v.x) * v.s, ty = (this.H / 2) * (1 - k) + (b.y - v.y) * v.s;
    this.base.style.transform = `matrix(${k}, 0, 0, ${k}, ${tx}, ${ty})`;
    this._shifted = true;
  }

  _world(c) {
    const v = this.view, d = this.dpr;
    c.setTransform(v.s * d, 0, 0, v.s * d, (this.W / 2 - v.x * v.s) * d, (this.H / 2 - v.y * v.s) * d);
  }

  _drawBase(cv = this.base) {
    const c = cv.getContext('2d'), A = this.area, px = 1 / this.view.s;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = C.ground; c.fillRect(0, 0, cv.width, cv.height);
    this._world(c);
    if (this.sat) this._drawSat(c);
    else this._drawStreets(c);
    // The other venues of the area, faint; this one in coral.
    for (const [p, ven] of Object.entries(A.venues)) {
      const me = p === this.place;
      if (!this.sat) { c.fillStyle = me ? C.venue : '#2a1e1b'; c.fill(ven.path); }
      c.strokeStyle = me ? C.coral : 'rgba(236, 84, 70, 0.35)'; c.lineWidth = (me ? 2.2 : 1.2) * px; c.stroke(ven.path);
    }
    if (this.route) this._drawVeil(c);
    // The photo brightened once, here, where it is drawn: as a CSS filter on the layer the
    // graphics card redid it every frame the picture slid during a flight.
    if (this.sat && 'filter' in c && !this._fly) {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
      c.filter = 'brightness(1.18) contrast(1.06) saturate(1.12)'; c.globalCompositeOperation = 'copy';
      c.drawImage(cv, 0, 0);
      c.restore();
    }
  }

  _drawStreets(c) {
    const P = this.area.paths, v = this.view, px = 1 / v.s;
    c.fillStyle = C.green; c.fill(P.green);
    c.fillStyle = C.park; c.fill(P.park);
    c.fillStyle = C.water; c.fill(P.water);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = C.water; c.lineWidth = Math.max(4, 3 * px); c.stroke(P.rivers);
    // Streets by weight, wider as you come in, never thinner than a hairline.
    const road = (k, metres, minPx) => { c.strokeStyle = C.road[k]; c.lineWidth = Math.max(metres, minPx * px); c.stroke(P.roads[k]); };
    road('foot', 2, 0.6); road('service', 4, 0.8); road('street', 7, 1.1); road('main', 13, 1.8); road('major', 18, 2.4);
    c.setLineDash([6 * px, 6 * px]); c.strokeStyle = C.rail; c.lineWidth = Math.max(2, 1.4 * px); c.stroke(P.rail); c.setLineDash([]);
    // Blocks: a shadow to the south-east, then the roof with a lit edge. Taller ones cast more.
    const shade = (path, m) => { c.save(); c.translate(m, m * 1.2); c.fillStyle = C.shade; c.fill(path); c.restore(); };
    if (v.s > 0.22) { shade(P.low, Math.max(1.5, 2 * px)); shade(P.tall, Math.max(4, 3 * px)); }
    c.fillStyle = C.block; c.fill(P.low);
    c.fillStyle = C.blockTall; c.fill(P.tall);
    if (v.s > 0.6) { c.strokeStyle = C.blockEdge; c.lineWidth = 0.8 * px; c.stroke(P.low); c.stroke(P.tall); }
  }

  // The photo from above: the tiles at the zoom whose pixels match the screen's, each drawn
  // from a coarser one already loaded until its own arrives.
  _drawSat(c) {
    const A = this.area, v = this.view, d = Math.min(1.5, this.dpr);
    const mpp = 156543.03 * Math.cos(A.center[0] * D2R);
    const z = Math.max(SAT.min, Math.min(SAT.max, Math.round(Math.log2(mpp * v.s * d))));
    const [wx0, wy0] = this.toWorld(0, 0), [wx1, wy1] = this.toWorld(this.W, this.H);
    const [la0, lo0] = toLatLon(A, wx0, wy0), [la1, lo1] = toLatLon(A, wx1, wy1);
    const [tx0, ty0] = tileXY(la0, lo0, z), [tx1, ty1] = tileXY(la1, lo1, z);
    // In flight the photo is drawn from the tiles already here; the ones it lands on are asked
    // for once it stops, so a jump across the city doesn't fetch every zoom on the way.
    const ask = !this.anim || this._full;
    const redraw = () => { this._tileDue = true; };
    const seam = 0.6 / v.s;
    for (let ty = Math.floor(ty0); ty <= Math.floor(ty1); ty++) {
      for (let tx = Math.floor(tx0); tx <= Math.floor(tx1); tx++) {
        const [ax, ay] = toXY(A, tileLat(ty, z), tileLon(tx, z)), [bx, by] = toXY(A, tileLat(ty + 1, z), tileLon(tx + 1, z));
        const w = bx - ax + seam, h = by - ay + seam;
        const t = tileOf(z, tx, ty, redraw, ask);
        if (t.ok) { c.drawImage(t.img, ax, ay, w, h); continue; }
        for (let k = 1; k <= 5 && z - k >= SAT.min; k++) {
          const pt = tileOf(z - k, tx >> k, ty >> k, redraw, ask && k === 5);
          if (!pt.ok) continue;
          const n = 2 ** k, size = 256 / n;
          c.drawImage(pt.img, (tx - ((tx >> k) << k)) * size, (ty - ((ty >> k) << k)) * size, size, size, ax, ay, w, h);
          break;
        }
      }
    }
  }

  // With a route: the city dims, apart from a soft corridor round the walk. Drawn at a quarter
  // of the size and blurred there, then stretched over the map: the same soft edge for far less.
  _drawVeil(c) {
    const px = 1 / this.view.s, q = 4, v = this.view, d = this.dpr / q;
    const veil = this._veil ||= document.createElement('canvas');
    const vw = Math.ceil(c.canvas.width / q), vh = Math.ceil(c.canvas.height / q);
    if (veil.width !== vw || veil.height !== vh) { veil.width = vw; veil.height = vh; }
    const g = veil.getContext('2d');
    // The veil only changes with the view and the walk: tiles coming in reuse it.
    const soft = !this.anim || this._full;
    const key = `${v.s},${v.x},${v.y},${vw},${vh},${soft ? 1 : 0}`;
    if (this._veilKey !== key || this._veilRoute !== this.route) {
      this._veilKey = key; this._veilRoute = this.route;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, vw, vh);
      g.fillStyle = this.sat ? 'rgba(8, 6, 6, 0.52)' : 'rgba(6, 4, 4, 0.6)'; g.fillRect(0, 0, veil.width, veil.height);
      g.globalCompositeOperation = 'destination-out';
      g.setTransform(v.s * d, 0, 0, v.s * d, (this.W / 2 - v.x * v.s) * d, (this.H / 2 - v.y * v.s) * d);
      // The soft edge once the map has landed; in flight the small canvas stretched is soft enough.
      g.filter = soft ? `blur(${Math.max(2, Math.round(26 * d))}px)` : 'none';
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = '#000'; g.lineWidth = Math.max(90, 80 * px);
      g.stroke(this._routePath());
      if (this.venue) { g.fillStyle = '#000'; g.fill(this.venue.path); }
      g.filter = 'none'; g.globalCompositeOperation = 'source-over';
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = true;
    c.drawImage(veil, 0, 0, c.canvas.width, c.canvas.height);
    this._world(c);
    if (this.venue) { c.strokeStyle = C.coral; c.lineWidth = 2.2 * px; c.stroke(this.venue.path); }
  }

  _routePath() {
    if (this.route._path) return this.route._path;
    const p = new Path2D(), pts = this.route.pts;
    p.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) p.lineTo(...pts[i]);
    return (this.route._path = p);
  }

  _drawRoute(now) {
    const c = this.ctx, px = 1 / this.view.s, path = this._routePath(), r = this.route;
    this._world(c);
    c.lineCap = 'round'; c.lineJoin = 'round';
    // Drawn in, then glowing: a wide soft coral, a brighter core, a white thread.
    const grow = still() ? 1 : Math.min(1, (now - r.t0) / 900);
    const L = r.len;
    c.setLineDash([L * grow, L]);
    const [glow, core] = this.sat ? ['rgba(255, 128, 32, 0.95)', '#ffa24a'] : ['rgba(236, 84, 70, 0.9)', C.coral2];
    // The glow as wide strokes fading out, cheap to draw every frame (no shadow blur).
    c.save(); c.strokeStyle = glow;
    for (const [w, a] of [[34, 0.1], [24, 0.16], [16, 0.28]]) { c.globalAlpha = a; c.lineWidth = w * px; c.stroke(path); }
    c.restore();
    c.strokeStyle = this.sat ? 'rgba(255, 128, 32, 0.6)' : 'rgba(236, 84, 70, 0.55)'; c.lineWidth = (this.sat ? 10 : 9) * px; c.stroke(path);
    c.strokeStyle = core; c.lineWidth = 4.5 * px; c.stroke(path);
    c.strokeStyle = 'rgba(255, 255, 255, 0.9)'; c.lineWidth = 1.4 * px; c.stroke(path);
    c.setLineDash([]);
    // A spark walking it, stop to door, every few seconds.
    if (grow >= 1) {
      const t = ((now - r.t0 - 900) / 1000 / Math.max(2.4, Math.min(6, L / 140))) % 1;
      const at = this._along(t * L);
      c.fillStyle = 'rgba(255, 255, 255, 0.25)'; c.beginPath(); c.arc(at[0], at[1], 10 * px, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(at[0], at[1], 4.2 * px, 0, Math.PI * 2); c.fill();
    }
    // Out of the station by its nearest exit: a dotted line from the platform to it.
    if (Math.hypot(r.stop.x - r.pts[0][0], r.stop.y - r.pts[0][1]) > 8) {
      c.setLineDash([3 * px, 5 * px]); c.strokeStyle = 'rgba(255, 255, 255, 0.7)'; c.lineWidth = 1.6 * px;
      c.beginPath(); c.moveTo(r.stop.x, r.stop.y); c.lineTo(...r.pts[0]); c.stroke(); c.setLineDash([]);
    }
    // The stop: a ring; the door: a pulse.
    const [sx, sy] = r.pts[0], [dx, dy] = r.pts[r.pts.length - 1], k = (now / 1000) % 1.4 / 1.4;
    c.strokeStyle = '#fff'; c.lineWidth = 2 * px; c.beginPath(); c.arc(sx, sy, 9 * px, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = this.sat ? `rgba(255, 162, 74, ${1 - k})` : `rgba(255, 125, 107, ${1 - k})`; c.lineWidth = 2.4 * px; c.beginPath(); c.arc(dx, dy, (6 + 22 * k) * px, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(dx, dy, 4.5 * px, 0, Math.PI * 2); c.fill();
  }

  _drawPulse(now) {
    const c = this.ctx, px = 1 / this.view.s, [x, y] = this.venue.c, k = (now / 1000) % 1.8 / 1.8;
    this._world(c);
    c.strokeStyle = `rgba(236, 84, 70, ${0.8 * (1 - k)})`; c.lineWidth = 2 * px;
    c.beginPath(); c.arc(x, y, this._span(this.venue.ring) * 0.55 + (40 * k) * px, 0, Math.PI * 2); c.stroke();
  }

  _along(d) {
    const pts = this.route.pts;
    for (let i = 1; i < pts.length; i++) {
      const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (d <= seg) { const f = seg ? d / seg : 0; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]; }
      d -= seg;
    }
    return pts[pts.length - 1];
  }
}
