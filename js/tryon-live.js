// The live try-on: the pieces stay on the fan as they move, with no image AI and no server.
// MediaPipe's pose model (Apache-2.0, runs on the device) finds the shoulders, hips and head in
// each camera frame, and each piece's picture, its white background taken out, is drawn there:
// tops and jackets from the shoulders down to the hips, dresses to the knees, hats on the head.
// The same works once on a photo. The camera picture never leaves the device.
//
// The model and its runtime come from jsDelivr and Google's model store the first time (about
// 15 MB, then cached by the browser); scripts/security-headers.mjs allows both.

const MP_VER = '1.3.0';
const MP = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';

let pose = null, loading = null;

// Loads the pose model once. Resolves to the landmarker, or throws when the device cannot run it.
export function loadPose() {
  if (pose) return Promise.resolve(pose);
  if (loading) return loading;
  loading = (async () => {
    const url = `${MP}/vision_bundle.mjs`;
    const { FilesetResolver, PoseLandmarker } = await import(/* webpackIgnore: true */ url);
    const files = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
    const make = delegate => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'VIDEO', numPoses: 1,
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    pose = await make('GPU').catch(() => make('CPU'));
    return pose;
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

// ---------------------------------------------------------------- the pieces' cut-outs

const cuts = new Map();

// A piece's picture without its white background, cropped to the piece. src must be same-origin
// (the shop's pictures come through the Worker, /api/outfit-img), or the pixels can't be read.
export function cutOut(src) {
  if (cuts.has(src)) return cuts.get(src);
  const p = new Promise((res, rej) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => res(cutFrom(img));
    img.onerror = rej;
    img.src = src;
  });
  cuts.set(src, p);
  p.catch(() => cuts.delete(src));
  return p;
}

// Flood fill from the edges through near-white, low-colour pixels: the studio background goes,
// a white tee inside its own outline and shadow stays.
export function cutFrom(img) {
  const k = Math.min(1, 640 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * k)), h = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h);
  clearBackground(d.data, w, h);
  g.putImageData(d, 0, 0);
  // Crop to what is left.
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d.data[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < x0 || y1 < y0) return c;
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

const isBg = (p, i) => {
  const r = p[i], g = p[i + 1], b = p[i + 2];
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  return lo > 214 && hi - lo < 26;
};

export function clearBackground(p, w, h) {
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => { const j = y * w + x; if (!seen[j] && isBg(p, j * 4)) { seen[j] = 1; stack.push(j); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const j = stack.pop(), x = j % w, y = (j / w) | 0;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  for (let j = 0; j < w * h; j++) {
    if (seen[j]) { p[j * 4 + 3] = 0; continue; }
    // A soft edge: a kept pixel next to the background is half see-through.
    const x = j % w, y = (j / w) | 0;
    if ((x > 0 && seen[j - 1]) || (x < w - 1 && seen[j + 1]) || (y > 0 && seen[j - w]) || (y < h - 1 && seen[j + w])) p[j * 4 + 3] = 140;
  }
}

// ---------------------------------------------------------------- where each piece goes

// The widest each kind of piece is drawn, against the shoulders' width (a flat-lay picture has
// the sleeves out to the sides).
const WIDTH = { top: 1.9, outer: 2.05, dress: 1.9 };
const ORDER = { top: 0, dress: 0, outer: 1, hat: 2 };
export const drawOrder = (a, b) => (ORDER[a.cat] ?? 0) - (ORDER[b.cat] ?? 0);

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// The body points in screen pixels, from the model's landmarks (0..1 of the frame).
// map turns a frame point into a screen point (cover fit, mirrored for the camera).
export function bodyFrom(lm, map) {
  if (!lm || lm.length < 25) return null;
  const P = i => ({ ...map(lm[i].x, lm[i].y), v: lm[i].visibility ?? 1 });
  let a = P(11), b = P(12);
  if (a.v < 0.3 || b.v < 0.3) return null;
  if (a.x > b.x) [a, b] = [b, a];
  const sw = dist(a, b);
  if (sw < 8) return null;
  const s = mid(a, b);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const ha = P(23), hb = P(24);
  const hips = ha.v > 0.3 && hb.v > 0.3 ? mid(ha, hb) : { x: s.x - Math.sin(angle) * sw * 1.35, y: s.y + Math.cos(angle) * sw * 1.35 };
  const ka = P(25), kb = P(26);
  const knees = ka.v > 0.3 && kb.v > 0.3 ? mid(ka, kb) : null;
  const ea = P(7), eb = P(8);
  const head = ea.v > 0.2 && eb.v > 0.2 ? { ...mid(ea, eb), w: dist(ea, eb) } : null;
  return { s, sw, angle, hips, torso: dist(s, hips), knees, head };
}

// Steadier from frame to frame: each new reading moves the last one part of the way.
export function smooth(prev, next, k = 0.55) {
  if (!prev || !next) return next;
  const m = (p, n) => (p && n ? { ...n, x: p.x + (n.x - p.x) * k, y: p.y + (n.y - p.y) * k, ...(n.w ? { w: p.w + (n.w - p.w) * k } : {}) } : n);
  return { ...next, s: m(prev.s, next.s), hips: m(prev.hips, next.hips), knees: m(prev.knees, next.knees), head: m(prev.head, next.head),
    sw: prev.sw + (next.sw - prev.sw) * k, angle: prev.angle + (next.angle - prev.angle) * k, torso: prev.torso + (next.torso - prev.torso) * k };
}

// Draws one piece on the body. g: the overlay's 2D context in screen pixels.
export function drawPiece(g, body, o, cut) {
  if (!body || !cut) return;
  const ar = cut.height / cut.width;
  g.save();
  if (o.cat === 'hat') {
    if (!body.head) { g.restore(); return; }
    const w = body.head.w * 2.3, h = w * ar;
    g.translate(body.head.x, body.head.y);
    g.rotate(body.angle);
    // The brim sits on the forehead, above the ears.
    g.drawImage(cut, -w / 2, -h - body.head.w * 0.28, w, h);
  } else {
    // Sized by length first (collar to hips, a dress to the knees), then kept no wider than
    // the arms can carry: a flat-lay picture is often as wide as it is long.
    const top = body.sw * 0.22;
    const reach = o.cat === 'dress' && body.knees ? dist(body.s, body.knees) * 1.02 : body.torso * (o.cat === 'outer' ? 1.08 : 1.0);
    const most = body.sw * (WIDTH[o.cat] || 2.0);
    const w = Math.min(most, Math.max(body.sw * 1.75, (reach + top) / ar));
    const h = w * ar;
    g.translate(body.s.x, body.s.y);
    g.rotate(body.angle);
    g.drawImage(cut, -w / 2, -top, w, h);
  }
  g.restore();
}

// Where a frame point lands on a box shown with object-fit: cover (or contain, for a photo).
export function coverMap(fw, fh, bw, bh, mirror, contain = false) {
  const k = (contain ? Math.min : Math.max)(bw / fw, bh / fh);
  const ox = (bw - fw * k) / 2, oy = (bh - fh * k) / 2;
  return (x, y) => { const sx = ox + x * fw * k; return { x: mirror ? bw - sx : sx, y: oy + y * fh * k }; };
}
