// Venue architecture for each template: rooms, stages, rigs, pitch, roofs.
// Builders receive the SeatScene as `ctx` and register:
//   ctx.mood(target, key, houseValue, liveValue)  values that blend from "house lights on"
//                                                 (seat map) to "show mode" (seat view)
//   ctx.onTick(fn)                                per-frame animation
//   ctx.cutaway(obj)                              hidden on the map so seats stay visible
//   ctx.keyLight                                  the shadow-casting light
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { superPoint, formatRpShort, getVenue, GBK_GATES } from './layouts.js';
import { lang } from './i18n.js';
import { IMAGES } from './media.js';
import { themeOf } from './themes.js';
import { MADYA, jisEnd } from './realvenues.js';
import { buildArenaDetail, concreteNormalMap } from './arena-detail.js';
import { stageKit } from './stagekit.js';

// ------------------------------------------------------------------ helpers

export function box(w, h, d, x = 0, y = 0, z = 0, rx = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  return g;
}

// Letter-spaced caps for screen artwork.
const spaced = t => t.split('').join(' ').replace(/   /g, '   ');

// mergeGeometries needs matching attributes: drop UVs and indices.
function clean(g) {
  const n = g.index ? g.toNonIndexed() : g;
  if (n.attributes.uv) n.deleteAttribute('uv');
  return n;
}

function merge(list) {
  // Re-index after merging: instanced seats and crowd are vertex-bound on weak GPUs.
  return mergeVertices(mergeGeometries(list.map(clean)));
}

// Points a downward-facing beam/cone (built along -y) at a world target.
function aim(obj, target) {
  const dir = new THREE.Vector3().subVectors(target, obj.position).normalize();
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
}

function rbox(w, h, d, r, seg, x = 0, y = 0, z = 0, rx = 0) {
  const g = new RoundedBoxGeometry(w, h, d, seg, r);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  return g;
}

function canvasTex(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// Speckled grime for concrete and floors, so large surfaces don't read as flat CG.
let grimeTex;
function grime() {
  if (grimeTex) return grimeTex;
  grimeTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d8d8d6'; g.fillRect(0, 0, w, h);
    const img = g.getImageData(0, 0, w, h);
    let s = 9;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 200 + r() * 55 - (r() < 0.02 ? 60 : 0);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = n;
    }
    g.putImageData(img, 0, 0);
  }, { repeat: [1, 1] });
  return grimeTex;
}

export const mats = {
  concrete: () => new THREE.MeshStandardMaterial({ color: '#9a9994', map: grime(), roughness: 0.95 }),
  darkConcrete: () => new THREE.MeshStandardMaterial({ color: '#55565a', map: grime(), roughness: 0.95 }),
  steel: () => new THREE.MeshStandardMaterial({ color: '#b8bcc2', metalness: 0.85, roughness: 0.32 }),
  blackMetal: () => new THREE.MeshStandardMaterial({ color: '#16171a', metalness: 0.5, roughness: 0.45 }),
  matteBlack: () => new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.8 }),
  glass: () => new THREE.MeshStandardMaterial({ color: '#c9d4dc', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.2, depthWrite: false }),
};

// Ground layers a few millimetres apart (grass, track, lines, the deck over the pitch) fight
// over the same pixels from afar. Pushed back by k steps, the lower layer always loses.
const below = (mat, k) => Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: k, polygonOffsetUnits: k });
// At a concert the whole field is under the floor covering, out to the foot of the stands: no
// grass, track or lines show anywhere. The stadium's own ground (laid in metres) gets the deck's
// material (stadiumShow, `ctx.fieldCover`), its grime texture shared, tiled at the deck's scale.
function fieldCover(ctx, k) {
  const m = below(ctx.fieldCover.clone(), k);
  m.map = ctx.fieldCover.map.clone();
  m.map.repeat.set(1 / 5.25, 1 / 4.9);
  return m;
}

// A vertical strip that follows a superellipse.
export function ribbon({ rx, rz, p, y0, y1, from = 0, to = Math.PI * 2, segs = 180, cx = 0, cz = 0, uRepeat = 24 }) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const [x, z] = superPoint(from + (to - from) * i / segs, rx, rz, p);
    pos.push(cx + x, y0, cz + z, cx + x, y1, cz + z);
    uv.push(i / segs * uRepeat, 0, i / segs * uRepeat, 1);
    if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Surface between two superellipses (roofs, concourse slabs).
export function loft(a, b, segs = 180) {
  const pos = [], uv = [], idx = [];
  const from = a.from ?? 0, to = a.to ?? Math.PI * 2;
  for (let i = 0; i <= segs; i++) {
    const t = from + (to - from) * i / segs;
    const [x0, z0] = superPoint(t, a.rx, a.rz, a.p);
    const [x1, z1] = superPoint(t, b.rx, b.rz, b.p);
    pos.push(x0, a.y, z0, x1, b.y, z1);
    uv.push(i / segs * 40, 0, i / segs * 40, 1);
    if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function instanceAlong(geo, mat, points, { y = 0, look = null } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, points.length);
  const o = new THREE.Object3D();
  points.forEach((p, i) => {
    o.position.set(p[0], p[1] ?? y, p[2]);
    o.rotation.set(0, p[3] ?? 0, 0);
    if (look) o.lookAt(look);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  });
  return mesh;
}

// Box truss: four chords plus zig-zag lacing, the stock aluminium rig at every show.
function trussGeometry(length, size = 0.42) {
  const parts = [];
  const r = 0.025, h = size / 2;
  for (const [y, z] of [[h, h], [h, -h], [-h, h], [-h, -h]]) {
    const c = new THREE.CylinderGeometry(r, r, length, 5);
    c.rotateZ(Math.PI / 2);
    c.translate(0, y, z);
    parts.push(c);
  }
  const n = Math.max(2, Math.round(length / size));
  const step = length / n;
  const diag = Math.hypot(step, size);
  for (let i = 0; i < n; i++) {
    const x = -length / 2 + (i + 0.5) * step;
    for (const [face, sgn] of [[h, 1], [-h, -1]]) {
      const d = new THREE.CylinderGeometry(r * 0.6, r * 0.6, diag, 4);
      d.rotateZ(Math.atan2(step, size) * (i % 2 ? 1 : -1));
      d.translate(x, 0, face);
      parts.push(d);
      const d2 = new THREE.CylinderGeometry(r * 0.6, r * 0.6, diag, 4);
      d2.rotateX(Math.PI / 2);
      d2.rotateY(Math.atan2(step, size) * (i % 2 ? 1 : -1) * sgn);
      d2.translate(x, face, 0);
      parts.push(d2);
    }
  }
  return merge(parts);
}

// Soft volumetric beam: fades along its length and towards its edges. `userData.beam`
// lets a scene soften all of them (SeatScene.showFrom).
function beamMaterial(color) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0.0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    // Clamped: on the cone's long, thin triangles the interpolated values can overshoot. One
    // such pixel went past what the bloom's half-float buffers hold, and the bloom spread it
    // into a black box over the picture.
    fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform float uOpacity;
      void main(){ float along = pow(clamp(vUv.y, 0.0, 1.0), 1.6); float edge = pow(min(abs(dot(vN, vV)), 1.0), 1.4);
        gl_FragColor = vec4(uColor, along * edge * uOpacity); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  m.userData.beam = true;
  return m;
}

function beam(color, length, radius) {
  const g = new THREE.CylinderGeometry(0.08, radius, length, 28, 1, true);
  g.translate(0, -length / 2, 0);
  return new THREE.Mesh(g, beamMaterial(color));
}

// LED screen: content shader with an optional texture (logo, scoreboard) composited on top.
function screenMaterial({ a = '#1b1f2e', b = '#c9a27a', c = '#f2efe9', tex = null, pixel = 140 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uLevel: { value: 1 },
      uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uC: { value: new THREE.Color(c) },
      uTex: { value: tex }, uHasTex: { value: tex ? 1 : 0 }, uPix: { value: pixel },
      // A video over it all (screenvideo.js): how far faded in, and its gamma.
      uVid: { value: null }, uVidOn: { value: 0 }, uVidG: { value: 2.2 },
    },
    // aRatio: a panel's own shape, so a 16:9 video fills it unstretched.
    vertexShader: 'attribute float aRatio; varying float vRatio; varying vec2 vUv; void main(){ vUv = uv; vRatio = aRatio; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; varying float vRatio; uniform sampler2D uVid; uniform float uVidOn, uVidG; uniform float uTime, uLevel, uHasTex, uPix; uniform vec3 uA, uB, uC; uniform sampler2D uTex;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      void main(){
        vec2 p = vUv;
        float g = smoothstep(0.0, 1.0, p.y + 0.15 * sin(p.x * 3.0 + uTime * 0.35));
        vec3 col = mix(uA, uB, g * 0.85);
        float streak = smoothstep(0.02, 0.0, abs(fract(p.y * 3.0 - uTime * 0.08) - 0.5) - 0.46);
        col += uC * streak * 0.25;
        if (uHasTex > 0.5) { vec4 t = texture2D(uTex, p); col = mix(col, t.rgb, t.a); }
        if (uVidOn > 0.0) {
          float r = vRatio > 0.0 ? vRatio / 1.7778 : 1.0;
          vec2 q = (p - 0.5) * vec2(min(r, 1.0), min(1.0 / r, 1.0)) + 0.5;
          col = mix(col, pow(texture2D(uVid, q).rgb, vec3(uVidG)) * 0.62 * max(uLevel, 2.0) / uLevel, uVidOn);   // as bright with the house lights on
        }
        vec2 cell = fract(p * vec2(uPix * 1.8, uPix));
        float led = smoothstep(0.0, 0.18, cell.x) * smoothstep(1.0, 0.82, cell.x) * smoothstep(0.0, 0.18, cell.y) * smoothstep(1.0, 0.82, cell.y);
        // Cells finer than a few pixels would break up into a moire: they melt into their average.
        led = mix(0.72, led, smoothstep(0.45, 0.15, fwidth(p.y * uPix)));
        col *= 0.75 + 0.25 * led;
        col *= 0.96 + 0.04 * hash(floor(p * uPix) + floor(uTime * 8.0));
        gl_FragColor = vec4(col * uLevel, 1.0);
      }`,
    toneMapped: false,
  });
}

function textTexture(w, h, draw) {
  return canvasTex(w, h, (g, W, H) => { g.clearRect(0, 0, W, H); draw(g, W, H); });
}

// Tour artwork for LED walls: the name shrinks until it fits, so long names stay whole.
function logoTexture(brand) {
  return textTexture(1024, 512, (g, w, h) => {
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.textAlign = 'center';
    let size = 118;
    do { g.font = `300 ${size}px "Urbanist", "Helvetica Neue", Arial, sans-serif`; size -= 4; } while (size > 40 && g.measureText(brand.wall).width > w * 0.9);
    g.fillText(brand.wall, w / 2, h / 2 - 10);
    g.font = '500 30px "Urbanist", "Helvetica Neue", Arial, sans-serif';
    g.fillText(spaced(brand.sub), w / 2, h / 2 + 60);
  });
}

// ------------------------------------------------------------------ the show's poster

// A concert with its own artwork shows it on the stage screens. The image is fetched before
// the venue is built (SeatScene.load), so the first frame already has it; without it the
// screens show the tour name. `meta`: the concert (an entry of EVENTS).
const posters = new Map(), posterImgs = new Map();
const posterSrc = meta => IMAGES[meta?.image]?.src || '';

export function preparePoster(meta) {
  const src = posterSrc(meta);
  if (!src) return null;
  if (!posters.has(src)) {
    posters.set(src, new Promise(resolve => {
      const img = new Image();
      img.onload = () => { posterImgs.set(src, img); resolve(img); };
      img.onerror = () => { posters.delete(src); resolve(null); };
      img.src = src;
    }));
  }
  // A slow image never holds the venue back for long.
  return Promise.race([posters.get(src), new Promise(r => setTimeout(r, 4000))]);
}

// The poster on a screen of the given shape: whole, as large as it fits, over a dark soft
// copy of itself (drawn tiny, then stretched) that fills the rest. A light poster is dimmed
// to about the brightness of a dark one, or the bloom turns the screen into a white glare.
function posterTexture(img, aspect) {
  return canvasTex(1024, Math.round(1024 / aspect), (g, w, h) => {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const soft = document.createElement('canvas');
    soft.width = 24; soft.height = Math.max(6, Math.round(24 / aspect));
    const k = Math.max(soft.width / iw, soft.height / ih);
    soft.getContext('2d').drawImage(img, (soft.width - iw * k) / 2, (soft.height - ih * k) / 2, iw * k, ih * k);
    g.imageSmoothingQuality = 'high';
    g.drawImage(soft, 0, 0, w, h);
    g.fillStyle = 'rgba(0, 0, 0, 0.5)';
    g.fillRect(0, 0, w, h);
    const f = Math.min(w / iw, h / ih);
    g.drawImage(img, (w - iw * f) / 2, (h - ih * f) / 2, iw * f, ih * f);
    const light = meanLight(soft);
    if (light > POSTER_LIGHT) {
      g.fillStyle = `rgba(0, 0, 0, ${1 - POSTER_LIGHT / light})`;
      g.fillRect(0, 0, w, h);
    }
  });
}

// Mean lightness (0 to 1) of a small canvas; 0 when the browser will not read it back.
const POSTER_LIGHT = 0.22;
function meanLight(c) {
  try {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    return sum / (d.length / 4) / 255;
  } catch { return 0; }
}

// Artwork for a venue's screens, one texture per screen shape: the poster once it has
// loaded, else the tour name. Each is marked with its screen's shape, so another show's
// poster can take its place (posterArt, SeatScene.setPoster).
function screenArt(brand, venue) {
  const img = posterImgs.get(posterSrc(venue.meta));
  const made = new Map();
  return aspect => {
    const key = aspect.toFixed(2);
    if (!made.has(key)) {
      const t = img ? posterTexture(img, aspect) : logoTexture(brand);
      t.userData.screen = aspect;
      made.set(key, t);
    }
    return made.get(key);
  };
}

// A show's poster for a screen of that shape, once preparePoster has fetched it; else null.
export function posterArt(meta, aspect) {
  const img = posterImgs.get(posterSrc(meta));
  if (!img) return null;
  const t = posterTexture(img, aspect);
  t.userData.screen = aspect;
  return t;
}

// Scrolling LED band (ad boards, ribbon boards).
function bandTexture(words, { bg = '#0b0b0d', fg = '#ffffff', accent = '#d21f2f' } = {}) {
  const t = canvasTex(2048, 64, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.font = '600 38px "Urbanist", "Helvetica Neue", Arial, sans-serif';
    g.textBaseline = 'middle';
    let x = 20, i = 0;
    while (x < w) {
      const word = words[i % words.length];
      g.fillStyle = i % 3 === 1 ? accent : fg;
      g.fillText(word, x, h / 2 + 2);
      x += g.measureText(word).width + 90;
      i++;
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function crowdBarrier(length) {
  const parts = [];
  const n = Math.round(length / 1.0);
  for (let i = 0; i < n; i++) {
    const x = -length / 2 + (i + 0.5) * (length / n);
    parts.push(box(0.98, 0.05, 0.05, x, 1.15, 0), box(0.04, 1.15, 0.04, x - 0.47, 0.58, 0), box(0.98, 0.9, 0.02, x, 0.6, 0.02));
    parts.push(box(0.06, 0.04, 0.9, x - 0.47, 0.02, 0.4));
  }
  return merge(parts);
}

function curtain(width, height, folds = 14) {
  const g = new THREE.PlaneGeometry(width, height, folds * 6, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / width) * folds * Math.PI * 2) * 0.12);
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ concert

// The concert stage in metres: Indonesia Arena's 36 m deck by default, or the hall's own.
// `k` scales the screens, trusses and lights drawn for the 36 m stage; the band's risers
// stand `riserZ` back from the front edge as they do there.
export function concertStage(venue) {
  const st = venue.hall?.stage;
  const w = st?.w ?? 36, k = w / 36;
  const front = st?.front ?? -34, d = st?.d ?? 13 * k, h = st?.h ?? 1.8;
  return { w, d, h, front, k, riserZ: front - d * 10 / 13 };
}

// A hall's stands (realvenues.js): under each tier's rows a raked concrete slab, closed at its
// two ends, a front wall with a glass balustrade, and between two tiers a concourse.
function hallStands(scene, hall, frontMat) {
  const slab = mats.darkConcrete();
  slab.side = THREE.DoubleSide;
  const at = (t, r, T, y) => {
    const [x, z] = superPoint(t, T.rx0 + r * T.gap, T.rz0 + r * T.gap, hall.p);
    return [hall.cx + x, y, hall.cz + z];
  };
  for (const [from, to] of hall.segments) {
    hall.tiers.forEach((T, ti) => {
      const last = T.rows - 1, below = 0.14 + T.rise / 2;
      const yF = T.baseY - below, yB = T.baseY + last * T.rise - below;
      // The rake: from half a row in front of the first row to half a row behind the last.
      const a = { rx: T.rx0 - T.gap / 2, rz: T.rz0 - T.gap / 2, p: hall.p, y: yF - T.rise / 2, from, to };
      const b = { rx: T.rx0 + (last + 0.5) * T.gap, rz: T.rz0 + (last + 0.5) * T.gap, p: hall.p, y: yB + T.rise / 2, from, to };
      scene.add(new THREE.Mesh(loft(a, b), slab));
      // Its back wall down to the floor, and the two ends.
      scene.add(new THREE.Mesh(ribbon({ cx: hall.cx, cz: hall.cz, p: hall.p, from, to, rx: b.rx, rz: b.rz, y0: 0, y1: b.y }), slab));
      for (const t of [from, to]) {
        const p0 = at(t, -0.5, T, 0), p1 = at(t, -0.5, T, a.y), p2 = at(t, last + 0.5, T, b.y), p3 = at(t, last + 0.5, T, 0);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([...p0, ...p1, ...p2, ...p0, ...p2, ...p3], 3));
        g.computeVertexNormals();
        scene.add(new THREE.Mesh(g, slab));
      }
      // Front wall and balustrade.
      const fr = { cx: hall.cx, cz: hall.cz, p: hall.p, from, to, rx: T.rx0 - 0.6, rz: T.rz0 - 0.6 };
      scene.add(new THREE.Mesh(ribbon({ ...fr, y0: ti ? T.baseY - 3 : 0, y1: T.baseY + 0.1 }), frontMat));
      scene.add(new THREE.Mesh(ribbon({ ...fr, y0: T.baseY + 0.1, y1: T.baseY + 1.0 }), mats.glass()));
      // A walkway from the tier below to this tier's front wall.
      const prev = hall.tiers[ti - 1];
      if (prev) {
        const y = prev.baseY + (prev.rows - 1) * prev.rise + 0.02;
        scene.add(new THREE.Mesh(loft(
          { rx: prev.rx0 + (prev.rows - 0.5) * prev.gap, rz: prev.rz0 + (prev.rows - 0.5) * prev.gap, p: hall.p, y, from, to },
          { rx: T.rx0 - 0.6, rz: T.rz0 - 0.6, p: hall.p, y, from, to }), slab));
      }
    });
  }
}

export function buildConcert(ctx, venue) {
  const brand = { wall: 'NADA SENJA', sub: 'LIVE · ARENA TOUR 2026', band: ['NADA SENJA LIVE', 'ARENA TOUR 2026', 'NUSANTARA ARENA', 'ENJOY THE SHOW'], ...venue.branding };
  const { scene } = ctx, theme = themeOf(venue);
  ctx.setAtmosphere({ house: '#3a3b40', live: '#050608', fogNear: [90, 50], fogFar: [220, 150], exposure: [1.0, 1.05] });

  const hemi = new THREE.HemisphereLight('#f3f1ec', '#3c3b38', 1);
  ctx.mood(hemi, 'intensity', 1.1, 0.05);
  scene.add(hemi);
  const key = ctx.addKeyLight({ pos: [18, 44, 26], target: [0, 0, -6], half: 60, house: 2.2, live: 0.05 });
  key.color.set('#fff6ea');

  // Hall shell: dark acoustic walls, concrete floor. Indonesia Arena's by default; GBK's
  // smaller halls (realvenues.js) bring their own room, stands and stage.
  const HALL = venue.hall, R = HALL?.room;
  const W = R?.W ?? 108, D = R?.D ?? 120, H = R?.H ?? 44, CZ = R?.CZ ?? -4;
  const wallMat = new THREE.MeshStandardMaterial({ color: '#2b2c30', roughness: 0.95, side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wallMat);
  room.position.set(0, H / 2 - 0.02, CZ);
  room.receiveShadow = true;
  scene.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: '#4a4a4c', map: grime(), roughness: 0.42, metalness: 0.05 }));
  floor.material.map = grime().clone(); floor.material.map.repeat.set(12, 12); floor.material.map.needsUpdate = true;
  if (ctx.realistic) {
    // Polished concrete with relief, and the shading the tiers, the stage and the seat blocks
    // cast on the floor, baked in Blender (Cycles ambient occlusion) from this same model.
    floor.material.normalMap = concreteNormalMap().clone();
    floor.material.normalMap.repeat.set(30, 30);
    floor.material.normalScale.set(0.35, 0.35);
    if (!HALL) new THREE.TextureLoader().load(`assets/venues/${venue.aoKey || venue.key}-floor-ao.jpg`, t => {
      t.flipY = false;
      floor.material.aoMap = t;
      floor.material.aoMapIntensity = 1;
      floor.material.needsUpdate = true;
    });
  }
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = CZ;
  floor.receiveShadow = true;
  scene.add(floor);
  // The floor blocks in their categories' colours, with their names, on the map.
  floorZones(ctx, venue);
  {
    const st = concertStage(venue);
    floorDressing(ctx, venue, { stage: [0, st.front], foh: venue.fohZ === false ? null : [0, venue.fohZ ?? 15], steel: mats.steel() });
  }

  // Roof grid of trusses and house lights.
  const steel = mats.steel();
  const roofTruss = trussGeometry(D * 0.94, 0.9);
  const nx = Math.floor((W / 2 - 4) / 14), nz = Math.round((D - 20) / 12.5) + 1;
  for (let i = -nx; i <= nx; i++) {
    const t = new THREE.Mesh(roofTruss, mats.blackMetal());
    t.rotation.y = Math.PI / 2;
    t.position.set(i * 14, H - 3, CZ);
    scene.add(t);
    ctx.cutaway(t); // the map camera flies at roof height
  }
  const lampGeo = new THREE.CylinderGeometry(0.45, 0.6, 0.6, 12);
  const lampMat = new THREE.MeshStandardMaterial({ color: '#202124', emissive: '#fff1d6', emissiveIntensity: 1 });
  ctx.mood(lampMat, 'emissiveIntensity', 2.2, 0.05);
  const lampPts = [];
  for (let i = -nx; i <= nx; i++) for (let j = 0; j < nz; j++) lampPts.push([i * 14, H - 3.8, CZ - D / 2 + 10 + j * 12.5]);
  const lamps = instanceAlong(lampGeo, lampMat, lampPts);
  scene.add(lamps);
  ctx.cutaway(lamps);

  // Stage: the deck, its risers and any catwalk in metres (performers stand on them); the
  // screens, trusses and lights in a rig drawn for Indonesia Arena's 36 m stage and scaled to
  // this one (S.k), standing on its deck.
  const S = concertStage(venue);
  const rig = new THREE.Group();
  rig.scale.setScalar(S.k);
  rig.position.set(0, S.h - 1.8 * S.k, S.front + 34 * S.k);
  scene.add(rig);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(S.w, S.h, S.d), new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.3 }));
  deck.position.set(0, S.h / 2, S.front - S.d / 2);
  deck.receiveShadow = deck.castShadow = true;
  scene.add(deck);
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h), new THREE.MeshStandardMaterial({ color: '#111113', roughness: 0.9 }));
  skirt.position.set(0, S.h / 2, S.front + 0.01);
  scene.add(skirt);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(S.w, 0.04, 0.06), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
  lip.position.set(0, S.h + 0.02, S.front);
  scene.add(lip);
  // A catwalk from the middle of the stage into the floor, where the show's plan has one.
  const walk = venue.stage?.catwalk;
  if (walk) {
    const cw = new THREE.Mesh(new THREE.BoxGeometry(walk.w, S.h, walk.len), deck.material);
    cw.position.set(0, S.h / 2, S.front + walk.len / 2);
    cw.receiveShadow = cw.castShadow = true;
    scene.add(cw);
    for (const sx of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, walk.len), lip.material);
      edge.position.set(sx * walk.w / 2, S.h + 0.02, S.front + walk.len / 2);
      scene.add(edge);
    }
    const tip = new THREE.Mesh(new THREE.BoxGeometry(walk.w, 0.04, 0.06), lip.material);
    tip.position.set(0, S.h + 0.02, S.front + walk.len);
    scene.add(tip);
    // A round island stage at its end, where the plan has one.
    if (walk.island) {
      const r = walk.island, isl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, S.h, 40), deck.material);
      isl.position.set(0, S.h / 2, S.front + walk.len + r - 0.5);
      isl.receiveShadow = isl.castShadow = true;
      scene.add(isl);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 4, 64), lip.material);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, S.h + 0.02, S.front + walk.len + r - 0.5);
      scene.add(ring);
    }
  }
  // Risers for the band.
  for (const [x, w] of [[-8, 5], [0, 6], [8, 5]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w * S.k, 0.6, 3), mats.matteBlack());
    r.position.set(x * S.k, S.h + 0.3, S.riserZ);
    r.castShadow = r.receiveShadow = true;
    scene.add(r);
  }
  // Drum kit stand-in and mic stands, when the show has no line-up of its own (crowd3d.js Band
  // brings the real gear for each member).
  const kit = new THREE.Group();
  kit.visible = !venue.lineup?.length;
  [[0, 0.45], [-0.8, 0.35], [0.8, 0.35], [-0.4, 0.3], [0.4, 0.3]].forEach(([x, r], i) => {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, i ? 0.25 : 0.55, 20), new THREE.MeshStandardMaterial({ color: i ? '#d9d7d2' : '#1a1a1d', roughness: 0.4 }));
    d.rotation.x = i ? 0.3 : Math.PI / 2;
    d.position.set(x, i ? 0.9 : 0.5, i ? -0.3 : 0);
    kit.add(d);
  });
  kit.position.set(0, S.h + 0.6, S.riserZ);
  scene.add(kit);
  for (const x of venue.lineup?.length ? [] : [-6, 0, 6]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), mats.blackMetal());
    m.position.set(x * S.k, S.h + 0.8, S.front - 2.5);
    scene.add(m);
  }

  // Video wall and IMAG screens with the show's poster, or the tour name.
  const art = screenArt(brand, venue);
  const wallMatLed = screenMaterial({ ...theme.screen, tex: art(30 / 13), pixel: 120 });
  ctx.mood(wallMatLed.uniforms.uLevel, 'value', 0.7, 1.05);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 13), wallMatLed);
  wall.position.set(0, 9.2, -46.6);
  rig.add(wall);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(30.6, 13.6, 0.5), mats.matteBlack());
  frame.position.set(0, 9.2, -46.9);
  rig.add(frame);
  for (const sx of [-1, 1]) {
    const imag = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.06), screenMaterial({ ...theme.screen, tex: art(9 / 5.06), pixel: 60 }));
    ctx.mood(imag.material.uniforms.uLevel, 'value', 0.7, 1.35);
    imag.position.set(sx * 24, 11, -38);
    imag.rotation.y = -sx * 0.32;
    rig.add(imag);
    ctx.onTick(t => { imag.material.uniforms.uTime.value = t; });
    const back = new THREE.Mesh(new THREE.BoxGeometry(9.4, 5.4, 0.3), mats.matteBlack());
    back.position.copy(imag.position).add(new THREE.Vector3(sx * 0.05, 0, -0.17));
    back.rotation.y = imag.rotation.y;
    rig.add(back);
    // Line arrays: twelve cabinets curving down, flown left and right of the stage.
    for (let k = 0; k < 12; k++) {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.42, 0.9), mats.matteBlack());
      cab.position.set(sx * 19.2, 16.5 - k * 0.44, -35.6 + Math.pow(k / 11, 2) * 0.6);
      cab.rotation.x = Math.pow(k / 11, 2) * 0.5;
      cab.castShadow = true;
      rig.add(cab);
    }
  }

  // Ground-supported truss towers and the lighting rig.
  const span = new THREE.Mesh(trussGeometry(38, 0.5), steel);
  span.position.set(0, 17.6, -36);
  rig.add(span);
  const back = new THREE.Mesh(trussGeometry(38, 0.5), steel);
  back.position.set(0, 19, -45.5);
  rig.add(back);
  for (const sx of [-1, 1]) for (const z of [-36, -45.5]) {
    const tower = new THREE.Mesh(trussGeometry(z === -36 ? 17.6 : 19, 0.5), steel);
    tower.rotation.z = Math.PI / 2;
    tower.position.set(sx * 18.8, (z === -36 ? 17.6 : 19) / 2, z);
    rig.add(tower);
  }
  const beamColors = theme.beams;
  const beams = [];
  const headGeo = merge([box(0.45, 0.35, 0.45, 0, 0.15, 0), new THREE.CylinderGeometry(0.2, 0.24, 0.45, 12).translate(0, -0.2, 0)]);
  for (let i = 0; i < 12; i++) {
    const x = -16.5 + i * 3;
    const head = new THREE.Mesh(headGeo, mats.matteBlack());
    head.position.set(x, 17.0, -36);
    rig.add(head);
    const b = beam(beamColors[i % beamColors.length], 34, 2.6);
    b.position.set(x, 16.7, -36);
    rig.add(b);
    ctx.mood(b.material.uniforms.uOpacity, 'value', 0.0, 0.32);
    beams.push(b);
  }
  // Real stage lighting, in the rig: a smaller rig's lights sit closer, so they shine less
  // (k to the power of each light's decay keeps the light on the deck as it is at full size).
  const wash = new THREE.SpotLight(theme.wash, 1, 70 * S.k, 0.55, 0.6, 1.2);
  wash.position.set(0, 24, -20);
  wash.target.position.set(0, 2, -42);
  ctx.mood(wash, 'intensity', 0, 2600 * S.k ** 1.2);
  rig.add(wash, wash.target);
  const back1 = new THREE.PointLight(theme.glow, 1, 40 * S.k, 1.5);
  back1.position.set(0, 14, -44);
  ctx.mood(back1, 'intensity', 0, 260 * S.k ** 1.5);
  rig.add(back1);
  const audience = new THREE.HemisphereLight('#3a3f5c', '#000000', 1);
  ctx.mood(audience, 'intensity', 0, 0.35);
  scene.add(audience);
  // Light spilling off the stage onto the crowd, pulsing gently with the music: the backs of
  // heads stay dark, shoulders and the tiers facing the stage catch it.
  const spill = new THREE.SpotLight('#ffcf9e', 1, 120 * S.k, 1.05, 0.9, 1.4);
  spill.position.set(0, 15, -33);
  spill.target.position.set(0, 3, 12);
  const spillRig = { base: 0 };
  ctx.mood(spillRig, 'base', 0, 1300 * S.k ** 1.4);
  rig.add(spill, spill.target);
  ctx.onTick(t => { spill.intensity = spillRig.base * (0.85 + 0.15 * Math.max(0, Math.sin(t * 118 / 60 * Math.PI * 2))); });

  // Barricade and front-of-house mix position.
  const barrierLen = venue.stage?.barrier || 30;
  if (walk) {
    // Round the catwalk: the front line either side of it, its two sides and its tip.
    const gap = walk.w / 2 + 1.2, side = (barrierLen / 2 - gap);
    for (const sx of [-1, 1]) {
      const front = new THREE.Mesh(crowdBarrier(side), mats.steel());
      front.position.set(sx * (gap + side / 2), 0, S.front + 2.6);
      const along = new THREE.Mesh(crowdBarrier(walk.len - 1.4), mats.steel());
      along.rotation.y = Math.PI / 2;
      along.position.set(sx * gap, 0, S.front + 2.6 + (walk.len - 1.4) / 2);
      scene.add(front, along);
    }
    const end = new THREE.Mesh(crowdBarrier(gap * 2), mats.steel());
    end.position.set(0, 0, S.front + walk.len + 1.2);
    scene.add(end);
  } else {
    const barrier = new THREE.Mesh(crowdBarrier(barrierLen), mats.steel());
    barrier.position.set(0, 0, S.front + 2.6);
    scene.add(barrier);
  }
  // The production round the deck: subs and fills, flown subs and out-fills, the pit with its
  // security, a camera crane, wings, monitor world, the show's own look, and front of house
  // (stagekit.js). A plan without a sound desk on it (fohZ: false) gets none.
  stageKit(ctx, venue, {
    x: 0, z: S.front, fx: 0, fz: 1, w: S.w, d: S.d, h: S.h,
    top: S.h + 17.2 * S.k, hang: 19.2 * S.k, barrier: [2.6, barrierLen],
    foh: venue.fohZ === false ? null : [0, venue.fohZ ?? 15],   // behind the last floor row
    catwalk: walk, theme,
    screen: (w, h, pixel) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMaterial({ ...theme.screen, tex: art(w / h), pixel }));
      ctx.mood(m.material.uniforms.uLevel, 'value', 0.7, 1.35);
      return m;
    },
    beam,
  });

  // Tier front walls with glass balustrade and a ribbon board on the upper tier.
  const front = new THREE.MeshStandardMaterial({ color: '#3b3c40', map: grime(), roughness: 0.9, side: THREE.DoubleSide });
  showWash(ctx, [[front, 1.1], [wallMat, 0.9]]);
  let bandTex = null;
  if (HALL) hallStands(scene, HALL, front);
  else {
    const opts = { cx: 0, cz: -10, p: 0.62, from: -38 * Math.PI / 180, to: 218 * Math.PI / 180 };
    scene.add(new THREE.Mesh(ribbon({ ...opts, rx: 23.4, rz: 29.4, y0: 0, y1: 1.7 }), front));
    scene.add(new THREE.Mesh(ribbon({ ...opts, rx: 23.4, rz: 29.4, y0: 1.7, y1: 2.7 }), mats.glass()));
    scene.add(new THREE.Mesh(ribbon({ ...opts, rx: 36.8, rz: 42.8, y0: 6.9, y1: 9.9 }), front));
    scene.add(new THREE.Mesh(ribbon({ ...opts, rx: 36.8, rz: 42.8, y0: 9.9, y1: 10.9 }), mats.glass()));
    bandTex = bandTexture(brand.band, { fg: '#f4f1ea', accent: '#d9b48a' });
    bandTex.repeat.set(6, 1);
    const band = new THREE.Mesh(ribbon({ ...opts, rx: 36.75, rz: 42.75, y0: 8.6, y1: 9.5, uRepeat: 1 }), new THREE.MeshBasicMaterial({ map: bandTex, toneMapped: false, side: THREE.DoubleSide }));
    scene.add(band);
  }

  if (ctx.realistic) buildArenaDetail(ctx, venue);

  ctx.onTick((t, dt) => {
    wallMatLed.uniforms.uTime.value = t;
    if (bandTex) bandTex.offset.x = (bandTex.offset.x + dt * 0.01) % 1;
    beams.forEach((b, i) => {
      b.rotation.z = Math.sin(t * 0.45 + i * 0.7) * 0.42;
      b.rotation.x = 0.42 + Math.sin(t * 0.33 + i * 1.3) * 0.22;
    });
  });
}

// ------------------------------------------------------------------ cinema

// The screen glow is a rect-area light, whose lookup tables weigh about 300 KB. They are
// fetched only when a cinema is opened.
let areaLights = false;
export async function prepareVenue(kind) {
  if (kind !== 'cinema' || areaLights) return;
  const { RectAreaLightUniformsLib } = await import('three/addons/lights/RectAreaLightUniformsLib.js');
  RectAreaLightUniformsLib.init();
  areaLights = true;
}

export function buildCinema(ctx, venue) {
  const { scene } = ctx;
  if (!areaLights) throw new Error('call prepareVenue("cinema") first');
  ctx.setAtmosphere({ house: '#121012', live: '#040304', exposure: [1.0, 1.1] });

  // A studio from XXI's seat map carries its own room (cinemas.js); the demo has this one.
  const R = venue.room || {};
  const W = R.W || 18.6, D = R.D || 27, H = R.H || 10, CZ = R.CZ ?? -2.5;
  const SW = R.screenW || 16.4, SH = R.screenH || 6.86, SY = R.screenY || 5.3, SZ = R.screenZ ?? -15.6;
  const back = R.back ?? CZ + D / 2;
  // Acoustic wall panels.
  const panels = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#2a2224'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) {
      const grd = g.createLinearGradient(x, 0, x + 64, 0);
      grd.addColorStop(0, '#231c1e'); grd.addColorStop(0.5, '#33292b'); grd.addColorStop(1, '#1d1718');
      g.fillStyle = grd; g.fillRect(x + 2, 0, 60, h);
    }
  }, { repeat: [8, 1] });
  const room = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), new THREE.MeshStandardMaterial({ map: panels, roughness: 0.95, side: THREE.BackSide }));
  room.position.set(0, H / 2, CZ);
  room.receiveShadow = true;
  scene.add(room);
  const carpet = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a141b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60},${20 + Math.random() * 20},${30},0.25)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, { repeat: [10, 14] });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: carpet, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.01, CZ);
  floor.receiveShadow = true;
  scene.add(floor);

  // Screen, masking and the light it throws on the audience.
  const movie = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLevel: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uTime, uLevel;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n(p); p *= 2.0; a *= 0.5; } return v; }
      void main(){
        vec2 p = vUv; float hz = 0.4;
        vec3 sky = mix(vec3(1.0,0.62,0.36), vec3(0.18,0.2,0.36), smoothstep(hz, 1.0, p.y));
        float cl = fbm(vec2(p.x * 3.0 + uTime * 0.02, p.y * 6.0));
        sky = mix(sky, vec3(0.95,0.7,0.6), smoothstep(0.55, 0.8, cl) * smoothstep(hz, 0.9, p.y) * 0.6);
        vec3 sea = mix(vec3(0.03,0.04,0.08), vec3(0.45,0.26,0.2), smoothstep(0.0, hz, p.y));
        sea += vec3(1.0,0.6,0.3) * smoothstep(0.06, 0.0, abs(p.x - 0.55)) * fbm(vec2(p.x*40.0, p.y*80.0 - uTime)) * 0.6 * step(p.y, hz);
        vec3 col = p.y > hz ? sky : sea;
        col += vec3(1.0,0.75,0.45) * smoothstep(0.09, 0.0, length((p - vec2(0.55, hz + 0.08)) * vec2(2.4, 1.0)));
        col *= 0.9 + 0.1 * h(p * 400.0 + uTime);
        col *= smoothstep(0.0, 0.25, p.x) * smoothstep(1.0, 0.75, p.x) * 0.35 + 0.65;
        gl_FragColor = vec4(col * uLevel, 1.0);
      }`,
    toneMapped: false,
  });
  ctx.mood(movie.uniforms.uLevel, 'value', 0.45, 1.0);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), movie);
  screen.position.set(0, SY, SZ);
  scene.add(screen);
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: '#050505', roughness: 1 }));
  mask.position.set(0, H / 2, SZ - 0.1);
  scene.add(mask);
  const stage = new THREE.Mesh(new THREE.BoxGeometry(W, 0.9, 1.4), mats.matteBlack());
  stage.position.set(0, 0.45, SZ + 0.5);
  scene.add(stage);
  for (const sx of [-1, 1]) {
    const c = new THREE.Mesh(curtain(Math.max(1, Math.min(2.2, (W - SW) / 2)), Math.min(8.8, H - 1.2)), new THREE.MeshStandardMaterial({ color: '#5a0d18', roughness: 0.85, side: THREE.DoubleSide }));
    c.position.set(sx * (W / 2 - Math.max(0.5, Math.min(1.1, (W - SW) / 4))), Math.min(4.8, (H - 0.4) / 2), SZ + 0.3);
    scene.add(c);
  }
  const screenLight = new THREE.RectAreaLight('#ffc89a', 1, SW, SH);
  screenLight.position.set(0, SY, SZ + 0.2);
  screenLight.lookAt(0, 3, 10);
  ctx.mood(screenLight, 'intensity', 0.6, 4.5);
  scene.add(screenLight);

  // Red LED lines on the side walls, as in the reference.
  const red = new THREE.MeshStandardMaterial({ color: '#2a0004', emissive: '#ff1e3c', emissiveIntensity: 2.2 });
  for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 7), red);
    s.position.set(sx * (W / 2 - 0.04), 2.2 + i * 0.95, SZ + Math.min(4.4, D * 0.3));
    s.rotation.x = (i - 3) * 0.05;
    scene.add(s);
  }
  // Ceiling: small downlights (house) and pin-prick stars.
  const down = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ffe6c4', emissiveIntensity: 1 });
  ctx.mood(down, 'emissiveIntensity', 2.5, 0.15);
  const pts = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) pts.push([(i - 2) * (W - 4.6) / 4, H - 0.05, SZ + 3.6 + j * (back - SZ - 5) / 5]);
  scene.add(instanceAlong(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16), down, pts));
  const houseKey = ctx.addKeyLight({ pos: [3, 18, 8], target: [0, 0, -2], half: 16, house: 1.6, live: 0.0 });
  houseKey.color.set('#ffe9cf');
  const hemi = new THREE.HemisphereLight('#ffe8d6', '#2a1416', 1);
  ctx.mood(hemi, 'intensity', 0.9, 0.04);
  scene.add(hemi);

  // Aisle step lights.
  const amber = new THREE.MeshStandardMaterial({ color: '#2a1a05', emissive: '#ffb547', emissiveIntensity: 2 });
  const steps = R.steps ? R.steps.slice() : [];
  if (!R.steps) for (let r = 0; r < 14; r++) for (const x of [-3.95, 3.95, -8.6, 8.6]) steps.push([x, Math.max(0, r - 2) * 0.36 + 0.03, -7.2 + r * 1.12 - 0.55]);
  if (steps.length) scene.add(instanceAlong(new THREE.BoxGeometry(0.5, 0.03, 0.03), amber, steps));
  // Stadium risers wall to wall under the raked rows, aisles and cross aisles included.
  if (R.risers?.length) {
    const riserMat = new THREE.MeshStandardMaterial({ map: carpet, roughness: 1 });
    const rs = R.risers, d = rs.length > 1 ? rs[1][0] - rs[0][0] : 1;
    for (const [z, y] of rs) {
      if (y <= 0) continue;
      // The last line's riser runs on to the back wall.
      const deep = z === rs[rs.length - 1][0] ? Math.max(d, back - z + d / 2) : d;
      const box = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, y, deep), riserMat);
      box.position.set(0, y / 2, z - d / 2 + deep / 2);
      box.receiveShadow = true;
      scene.add(box);
    }
  }
  // Exit signs.
  const exitTex = textTexture(256, 96, (g, w, h) => {
    g.fillStyle = '#0d7a3e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = '700 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', w / 2, h / 2 + 2);
  });
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: exitTex, toneMapped: false }));
    e.position.set(sx * (W / 2 - 0.02), Math.min(7.4, H - 1), back - 2);
    e.rotation.y = -sx * Math.PI / 2;
    scene.add(e);
  }
  if (ctx.realistic) cinemaDetail(ctx, { W, H, D, CZ, SW, SH, SY, SZ, back, steps });
  ctx.onTick(t => { movie.uniforms.uTime.value = t; });
}

// What a real studio has round its seats, as the concert arena has its stairs and lights
// (arena-detail.js): the projector's beam through the air from the booth's port to the
// screen, the surround speakers down the side walls and across the back, warm sconces that
// dim with the house lights, and a handrail beside each run of aisle steps.
function cinemaDetail(ctx, { W, H, D, CZ, SW, SH, SY, SZ, back, steps }) {
  const { scene } = ctx;
  // The booth's port high in the back wall, lit from behind.
  const portY = Math.min(H - 1.2, SY + SH / 2 + 1.6);
  const port = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.6), new THREE.MeshBasicMaterial({ color: '#cfe0ff', toneMapped: false }));
  port.position.set(0, portY, back - 0.03);
  port.rotation.y = Math.PI;
  ctx.mood({ set v(k) { port.material.color.setRGB(0.25 + 1.2 * k, 0.28 + 1.3 * k, 0.35 + 1.5 * k); } }, 'v', 0, 1);
  scene.add(port);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 0.12), mats.matteBlack());
  frame.position.set(0, portY, back - 0.02);
  scene.add(frame);
  // The beam: a cone from the port that opens out to the picture's width and height.
  const from = new THREE.Vector3(0, portY, back - 0.1), to = new THREE.Vector3(0, SY, SZ + 0.05);
  const L = from.distanceTo(to);
  const g = new THREE.CylinderGeometry(0.05, 1, L, 40, 1, true);
  g.scale(SW / 2 * 0.98, 1, SH / 2 * 0.98);
  g.translate(0, -L / 2, 0);
  const projector = new THREE.Mesh(g, beamMaterial('#c4d4ff'));
  projector.position.copy(from);
  aim(projector, to);
  projector.renderOrder = 2;
  ctx.mood(projector.material.uniforms.uOpacity, 'value', 0, 0.075);
  scene.add(projector);
  // Surround speakers: black cabinets angled down to the seats.
  const cab = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.6, metalness: 0.15 });
  const spk = [];
  const run = Math.max(4, back - SZ - 6), n = Math.max(3, Math.round(run / 3.2));
  for (const sx of [-1, 1]) for (let i = 0; i < n; i++) spk.push({ p: [sx * (W / 2 - 0.22), H - 2.4, SZ + 6 + (i * run) / (n - 1)], ry: -sx * Math.PI / 2 });
  for (let i = 0; i < 4; i++) spk.push({ p: [(i - 1.5) * (W / 5), H - 2.4, back - 0.22], ry: Math.PI });
  for (const { p, ry } of spk) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.34), cab);
    b.position.set(...p);
    b.rotation.set(0, ry, 0);
    b.rotateX(-0.22);
    scene.add(b);
  }
  // Sconces between the speakers: warm wash up the wall in the house lights, a glow in the film.
  const warm = new THREE.MeshStandardMaterial({ color: '#2a1a0c', emissive: '#ffcf96', emissiveIntensity: 1 });
  ctx.mood(warm, 'emissiveIntensity', 2.2, 0.25);
  const sconces = [];
  for (const sx of [-1, 1]) for (let i = 0; i < n - 1; i++) sconces.push([sx * (W / 2 - 0.08), 2.7, SZ + 6 + ((i + 0.5) * run) / (n - 1)]);
  scene.add(instanceAlong(new THREE.BoxGeometry(0.12, 0.32, 0.5), warm, sconces));
  // A handrail beside each run of aisle steps (the lights mark where the steps are).
  if (steps?.length) {
    const cols = new Map();
    for (const [x, y, z] of steps) { const k = Math.round(x * 4); if (!cols.has(k)) cols.set(k, []); cols.get(k).push([x, y, z]); }
    const rail = new THREE.MeshStandardMaterial({ color: '#b9bcc2', metalness: 0.85, roughness: 0.3 });
    for (const pts of cols.values()) {
      if (pts.length < 4) continue;
      pts.sort((a, b) => a[2] - b[2]);
      // On the wall side of the aisle: towards the nearer side wall, by a hand's width.
      const off = Math.sign(pts[0][0] || 1) * 0.32;
      const tops = pts.filter(p => p[1] > 0.2).map(([x, y, z]) => new THREE.Vector3(x + off, y + 0.86, z));
      for (let i = 0; i < tops.length; i++) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.86, 8), rail);
        post.position.copy(tops[i]).y -= 0.43;
        scene.add(post);
        if (!i) continue;
        const a = tops[i - 1], b = tops[i], len = a.distanceTo(b);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 8), rail);
        bar.position.copy(a).add(b).multiplyScalar(0.5);
        bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        scene.add(bar);
      }
    }
  }
}

// A hard court with its run-off, lines, net and umpire's chair, along x. 23.77 x 10.97 m
// inside a 36.6 x 18.3 m surround; the logo is painted behind each baseline.
function tennisCourt(scene, brand) {
  const L = 23.77, Wd = 10.97, S = 8.23, SL = 6.4;
  const tex = canvasTex(2048, 1024, (g, w, h) => {
    const k = w / 36.6, X = x => w / 2 + x * k, Z = z => h / 2 + z * k;
    g.fillStyle = '#2c5f8a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f7fb6'; g.fillRect(X(-L / 2), Z(-Wd / 2), L * k, Wd * k);
    g.strokeStyle = '#ffffff'; g.lineWidth = 0.05 * k;
    g.strokeRect(X(-L / 2), Z(-Wd / 2), L * k, Wd * k);
    g.strokeRect(X(-L / 2), Z(-S / 2), L * k, S * k);
    g.beginPath();
    g.moveTo(X(-SL), Z(-S / 2)); g.lineTo(X(-SL), Z(S / 2));
    g.moveTo(X(SL), Z(-S / 2)); g.lineTo(X(SL), Z(S / 2));
    g.moveTo(X(-SL), Z(0)); g.lineTo(X(SL), Z(0));
    g.moveTo(X(-L / 2), Z(0)); g.lineTo(X(-L / 2 + 0.15), Z(0));
    g.moveTo(X(L / 2), Z(0)); g.lineTo(X(L / 2 - 0.15), Z(0));
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `500 ${0.9 * k}px "Urbanist", "Helvetica Neue", Arial, sans-serif`;
    for (const sgn of [-1, 1]) { g.save(); g.translate(X(sgn * (L / 2 + 3.2)), Z(0)); g.rotate(sgn * Math.PI / 2); g.fillText(brand.mark, 0, 0); g.restore(); }
  });
  const court = new THREE.Mesh(new THREE.PlaneGeometry(36.6, 18.3), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }));
  court.rotation.x = -Math.PI / 2;
  court.position.y = 0.02;
  court.receiveShadow = true;
  scene.add(court);
  // The net between two posts, a little outside the doubles lines.
  const postMat = new THREE.MeshStandardMaterial({ color: '#1d2a36', roughness: 0.5, metalness: 0.4 });
  for (const z of [-6.4, 6.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.07, 10), postMat);
    post.position.set(0, 0.535, z);
    post.castShadow = true;
    scene.add(post);
  }
  const mesh = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(20,20,22,1)'; g.lineWidth = 3;
    g.strokeRect(0, 0, w, h);
  }, { repeat: [120, 9] });
  const net = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 0.95), new THREE.MeshStandardMaterial({ map: mesh, alphaTest: 0.3, side: THREE.DoubleSide, color: '#222' }));
  net.rotation.y = Math.PI / 2;
  net.position.set(0, 0.5, 0);
  scene.add(net);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 12.8), new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.6 }));
  tape.position.set(0, 0.96, 0);
  scene.add(tape);
  // The umpire's high chair at the net on the south side: legs, a ladder, the platform with
  // its skirt; the players' chairs either side under parasols, with towel boxes and coolers.
  const dark = new THREE.MeshStandardMaterial({ color: '#16232f', roughness: 0.6 });
  const skirt = new THREE.MeshStandardMaterial({ color: '#1f5a3e', roughness: 0.7 });
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; scene.add(m); return m; };
  const legs = [];
  for (const [u, v] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) legs.push(new THREE.BoxGeometry(0.06, 1.8, 0.06).translate(u, 0.9, 7.2 + v));
  for (let k = 0; k < 6; k++) legs.push(new THREE.BoxGeometry(0.7, 0.04, 0.05).translate(0, 0.3 + k * 0.3, 7.55));
  add(mergeGeometries(legs), dark);
  add(new THREE.BoxGeometry(0.9, 0.5, 0.9).translate(0, 1.95, 7.2), skirt);
  add(new THREE.BoxGeometry(0.6, 0.6, 0.08).translate(0, 2.5, 7.55), dark);
  for (const x of [-2.4, 2.4]) {
    for (const u of [-0.45, 0.45]) {
      add(new THREE.BoxGeometry(0.55, 0.08, 0.5).translate(x + u, 0.48, 7.5), dark);
      add(new THREE.BoxGeometry(0.55, 0.6, 0.06).translate(x + u, 0.78, 7.74), dark);
    }
    add(new THREE.BoxGeometry(0.5, 0.45, 0.4).translate(x + 1.1 * Math.sign(x), 0.23, 7.5), new THREE.MeshStandardMaterial({ color: '#e8ecef', roughness: 0.5 }));
    const umb = add(new THREE.ConeGeometry(1.1, 0.35, 12, 1, true).translate(x, 2.25, 7.5), new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.7, side: THREE.DoubleSide }));
    umb.castShadow = false;
    add(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6).translate(x, 1.1, 7.5), dark);
  }
  // Sponsor boards behind each baseline and low boards along the sides, and a speed board in
  // the back corners: a court's look on television.
  const boardTex = bandTexture([brand.mark, brand.title || brand.mark, 'LIVE ON ATVENTS'], { bg: '#0b2436', fg: '#ffffff', accent: '#7fd3ff' });
  boardTex.repeat.set(1, 1);
  const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, emissive: '#ffffff', emissiveMap: boardTex, emissiveIntensity: 0.25, roughness: 0.6 });
  for (const sx of [-1, 1]) {
    const b = add(new THREE.BoxGeometry(0.12, 1.1, 16), [boardMat, boardMat, dark, dark, dark, dark]);
    b.position.set(sx * 18.2, 0.55, 0);
    const speed = textTexture(512, 192, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = '600 46px Arial'; g.fillText('SERVE SPEED', w / 2, 62);
      g.fillStyle = '#ffe14a'; g.font = '800 92px Arial'; g.fillText(sx > 0 ? '198 km/h' : '184 km/h', w / 2, 160);
    });
    const sm = screenMaterial({ a: '#03070c', b: '#0b2436', c: '#bfe6ff', tex: speed, pixel: 60 });
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.82), sm);
    sp.position.set(sx * 18.1, 1.65, -6.6);
    sp.rotation.y = -sx * Math.PI / 2;
    scene.add(sp, new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 2.35).translate(sx * 18.17, 1.65, -6.6), dark));
  }
  for (const sz of [-1, 1]) {
    const b = add(new THREE.BoxGeometry(30, 0.55, 0.08), [dark, dark, dark, dark, boardMat, boardMat]);
    b.position.set(0, 0.28, sz * 9.2);
  }
}

// The people in the middle (crowd3d.js Cast): two fighters circling each other on the
// canvas with the referee a step away, or two players on the baselines and the umpire up
// in the chair. `at` moves them each frame; pace 0 stands, 1 runs.
const turnTo = (o, yaw, k) => { o.yaw += Math.atan2(Math.sin(yaw - o.yaw), Math.cos(yaw - o.yaw)) * k; };
function cageCast(ring = null) {
  // In a roped ring the canvas is higher and square, so the three keep inside the ropes; the
  // judges, the commentators and the TV camera crews work round it (ring.crew).
  const CANVAS = ring ? ring.canvas : 1.11, lim = ring ? ring.half - 0.6 : 9;
  const people = [
    { shirt: '#b97c55', skin: '#b97c55', pants: '#c8102e', bare: true, heavy: 0.15 },
    { shirt: '#8d5a3b', skin: '#8d5a3b', pants: '#1d4fa0', bare: true, heavy: 0.2 },
    { shirt: ring?.ropes ? '#f2f2f0' : '#1a1a1c', pants: '#1a1a1c' },
    ...(ring?.crew || []).map(c => c.who),
  ];
  const last = people.map(() => null);
  const clamp = v => Math.max(-lim, Math.min(lim, v));
  return {
    people,
    at: (t, dt, out) => {
      // The pair circles round a point that drifts over the canvas, closing in and backing off.
      const cx = Math.sin(t * 0.21) * 1.4, cz = Math.cos(t * 0.17) * 1.2;
      const a = t * 0.55 + Math.sin(t * 0.9) * 0.4, r = 1.05 + 0.35 * Math.sin(t * 1.3);
      const ref = ring?.ropes ? 2.2 : 3.1;
      const spots = [
        [cx + Math.sin(a) * r, cz + Math.cos(a) * r],
        [cx - Math.sin(a) * r, cz - Math.cos(a) * r],
        [cx + Math.sin(a + 1.9) * ref, cz + Math.cos(a + 1.9) * ref],
      ].map(([x, z]) => [clamp(x), clamp(z)]);
      // The crew stay put, each turned to the ring (a camera operator follows the fight).
      (ring?.crew || []).forEach((c, i) => {
        const o = out[3 + i];
        o.x = c.at[0]; o.y = c.at[1]; o.z = c.at[2]; o.pace = 0;
        o.yaw = Math.atan2(cx - c.at[0], cz - c.at[2]) + (c.who.seated ? 0 : Math.sin(t * 0.3 + i) * 0.15);
      });
      spots.forEach(([x, z], k) => {
        const o = out[k], was = last[k];
        const v = was && dt > 0 ? Math.hypot(x - was[0], z - was[1]) / dt : 0;
        last[k] = [x, z];
        o.x = x; o.y = CANVAS; o.z = z;
        // Each fighter faces the other; the referee watches both.
        const [tx, tz] = k === 0 ? spots[1] : k === 1 ? spots[0] : [cx, cz];
        o.yaw = Math.atan2(tx - x, tz - z);
        o.pace += (Math.min(0.55, v / 3) - o.pace) * Math.min(1, dt * 4);
      });
    },
  };
}
function tennisCast() {
  const people = [
    { shirt: '#f4f4f2', pants: '#f4f4f2', cap: '#f4f4f2' },
    { shirt: '#1f4a6b', pants: '#16232f' },
    { shirt: '#22324a', pants: '#3a3f4a', seated: true },
  ];
  // Line judges on chairs at the corners and at the net's far end, ball kids crouched at
  // the net and standing at the back corners.
  const still = [
    ...[[-11.9, -7.6], [11.9, -7.6], [-11.9, 7.9], [11.9, 7.9], [-16.8, 3], [16.8, -3]].map(([x, z]) => ({ at: [x, 0.5, z], who: { shirt: '#22324a', pants: '#e8e8e4', seated: true, cap: '#22324a' } })),
    ...[[0.4, -6.9], [1.0, 6.4], [-16.9, -7.9], [-16.9, 7.9], [16.9, -7.9], [16.9, 7.9]].map(([x, z]) => ({ at: [x, 0.02, z], who: { shirt: '#2a7fb8', pants: '#1a2a3a', cap: '#2a7fb8' } })),
  ];
  people.push(...still.map(s => s.who));
  return {
    people,
    at: (t, dt, out) => {
      // A rally: the ball crosses every 1.6 s, each player runs to where it lands and back.
      for (const k of [0, 1]) {
        const o = out[k], side = k ? 1 : -1;
        const z = Math.sin(t * 0.62 * Math.PI + k * 1.3) * 3.4 + Math.sin(t * 0.21 + k) * 0.8;
        const x = side * (12.4 + Math.sin(t * 0.37 + k * 2) * 0.9);
        const v = dt > 0 ? Math.hypot(x - o.x, z - o.z) / dt : 0;
        o.x = x; o.y = 0.02; o.z = z;
        turnTo(o, Math.atan2(-side, (o.z > 0 ? -0.15 : 0.15) * side), Math.min(1, dt * 4));
        o.pace += (Math.min(1, v / 5) - o.pace) * Math.min(1, dt * 4);
      }
      const u = out[2];
      u.x = 0; u.y = 2.2; u.z = 7.2; u.pace = 0;
      // The umpire follows the ball with a turn of the shoulders.
      u.yaw = Math.PI + Math.sin(t * 0.62 * Math.PI) * 0.5;
      still.forEach((p, i) => {
        const o = out[3 + i];
        o.x = p.at[0]; o.y = p.at[1]; o.z = p.at[2]; o.pace = 0;
        o.yaw = Math.atan2(-p.at[0], -p.at[2]) + Math.sin(t * 0.62 * Math.PI) * 0.25;
      });
    },
  };
}

// ------------------------------------------------------------------ combat


// A broadcast camera on its tripod, lens towards -z, standing on y = 0.
function tvCameraGeo(h = 1.75) {
  const g = [new THREE.BoxGeometry(0.28, 0.32, 0.62).translate(0, h, 0), new THREE.CylinderGeometry(0.09, 0.09, 0.22, 10).rotateX(Math.PI / 2).translate(0, h, -0.4),
    new THREE.BoxGeometry(0.22, 0.16, 0.2).translate(0, h + 0.22, 0.1)];
  for (let i = 0; i < 3; i++) { const a = i * 2.1; g.push(rod(new THREE.Vector3(0, h - 0.2, 0), new THREE.Vector3(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45), 0.02)); }
  return mergeGeometries(g.map(x => (x.index ? x.toNonIndexed() : x)));
}

// A surface between two superellipse arcs (rx, rz, y at each edge) from angle t0 to t1:
// sloped to close a tier's block, upright for a box front.
function arcBand(t0, t1, p, a, b, segs = 24) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = t0 + (t1 - t0) * i / segs;
    const [ax, az] = superPoint(t, a.rx, a.rz, p), [bx, bz] = superPoint(t, b.rx, b.rz, p);
    pos.push(ax, a.y, az, bx, b.y, bz);
    uv.push(i / segs, 0, i / segs, 1);
    if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// The parts of a full bowl with no seats on sale (venue.tiers, realvenues.js BYON), where the
// promoter's plan puts them: the seats it leaves grey under black drapes, as an arena closes
// blocks it does not sell, bare concrete treads in its aisles, and the VIP Lounge boxes in the
// upper tier's corners, glass fronts lit from inside.
function tierClosures(ctx, venue) {
  // An event's venue is its template's listing, without what the seat layout works out:
  // that comes with the template's seats.
  const T = venue.tiers.closed?.length ? venue.tiers : getVenue(venue.key).tiers, { scene } = ctx;
  const drape = new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.92,
    map: canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) { g.fillStyle = `rgba(255,255,255,${0.025 + 0.02 * Math.sin(x * 0.7)})`; g.fillRect(x, 0, 3, h); }
    }) });
  const o3 = new THREE.Object3D();
  // One box per place: [x, y, z, yaw, width, depth] six numbers each; `top` above the seat's
  // level (a drape over the seat, or the tread alone), down to `below` under it.
  const boxes = (list, mat, top) => {
    const n = list.length / 6;
    if (!n) return;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n);
    for (let k = 0; k < n; k++) {
      const [x, y, z, yaw, w, d] = list.slice(k * 6, k * 6 + 6), th = Math.min(y, 0.9);
      o3.position.set(x, y + (top - th) / 2, z);
      o3.rotation.set(0, yaw, 0);
      o3.scale.set(w + 0.04, th + top, d + 0.02);
      o3.updateMatrix();
      mesh.setMatrixAt(k, o3.matrix);
    }
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  boxes(T.closed || [], drape, 0.75);
  boxes(T.aisles || [], mats.concrete(), 0);
  const glow = new THREE.MeshStandardMaterial({ color: '#1a1712', emissive: '#ffcf8a', emissiveIntensity: 1, roughness: 0.3, side: THREE.DoubleSide });
  ctx.mood(glow, 'emissiveIntensity', 0.35, 0.55);
  const U = T.upper, gz = (U.rz1 - U.rz0) / (U.rows - 1), gx = (U.rx1 - U.rx0) / (U.rows - 1);
  const parts = { glow: [], glass: [], slab: [] };
  for (const { t0, t1, r0, r1 } of T.lounges || []) {
    // A lounge: a floor over its rows, a glass front with warm light behind, a back wall.
    const p = U.p0 + (U.p1 - U.p0) * r0 / (U.rows - 1);
    const at = r => ({ rx: U.rx0 + r * gx, rz: U.rz0 + r * gz });
    const f = at(r0 - 0.6), bk = at(r1 + 0.5), y0 = U.baseY + r0 * U.rise - 0.3, y1 = U.baseY + r1 * U.rise + 2.4;
    parts.slab.push(arcBand(t0, t1, p, { ...f, y: y0 }, { ...bk, y: y0 }));
    parts.slab.push(arcBand(t0, t1, p, { ...f, y: y1 }, { ...bk, y: y1 }));
    parts.glow.push(arcBand(t0, t1, p, { ...bk, y: y0 }, { ...bk, y: y1 }));
    parts.glass.push(arcBand(t0, t1, p, { ...f, y: y0 }, { ...f, y: y1 }));
  }
  const add = (list, mat) => { if (list.length) scene.add(new THREE.Mesh(mergeGeometries(list), mat)); };
  // The lounges' floors and roofs in warm stone, beige as on the plan.
  add(parts.slab, new THREE.MeshStandardMaterial({ color: '#8c816d', roughness: 0.8, side: THREE.DoubleSide }));
  add(parts.glow, glow);
  add(parts.glass, mats.glass());
}

// A boxing or kickboxing ring (venue.ring 'ropes'): a raised platform with a printed skirt,
// the canvas and its apron, four corner posts with pads (red, blue and two neutral white),
// four ropes on each side tied by spacer straps, and steps at the two fighters' corners.
const RING = { half: 3.9, canvas: 1.21, post: 3.62, ropes: [0.45, 0.8, 1.15, 1.5] };
function ropeRing(ctx, brand, accent) {
  const { scene } = ctx, H = RING.half, C = RING.canvas, P = RING.post;
  const skirt = canvasTex(1024, 128, (g, w, h) => {
    g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, w, h);
    g.fillStyle = accent; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
    g.fillStyle = '#f4f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 64px "Urbanist", "Helvetica Neue", Arial, sans-serif';
    g.fillText(brand.mark, w * 0.25, h / 2); g.fillText(brand.mark, w * 0.75, h / 2);
    g.font = '600 26px Arial'; g.fillStyle = '#c9c4b8'; g.fillText(spaced(brand.sub), w / 2, h / 2);
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2 * H, C - 0.06, 2 * H), [
    new THREE.MeshStandardMaterial({ map: skirt, roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: skirt, roughness: 0.7 }),
    mats.matteBlack(), mats.matteBlack(),
    new THREE.MeshStandardMaterial({ map: skirt, roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: skirt, roughness: 0.7 }),
  ]);
  base.position.y = (C - 0.06) / 2;
  base.castShadow = base.receiveShadow = true;
  scene.add(base);
  const canvas = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#1d2433'; g.fillRect(0, 0, w, h);
    // The apron outside the ropes, a shade darker, and the fighters' corners.
    const a = w * (H - P) / (2 * H);
    g.fillStyle = '#141924'; g.fillRect(0, 0, w, a); g.fillRect(0, h - a, w, a); g.fillRect(0, 0, a, h); g.fillRect(w - a, 0, a, h);
    g.fillStyle = 'rgba(200,16,46,0.55)'; g.beginPath(); g.moveTo(a, h - a); g.lineTo(a + 150, h - a); g.lineTo(a, h - a - 150); g.fill();
    g.fillStyle = 'rgba(29,79,160,0.6)'; g.beginPath(); g.moveTo(w - a, a); g.lineTo(w - a - 150, a); g.lineTo(w - a, a + 150); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 170px "Urbanist", "Helvetica Neue", Arial, sans-serif'; g.fillText(brand.mark, w / 2, h / 2 - 30);
    g.font = '600 40px "Urbanist", Arial, sans-serif'; g.fillStyle = accent; g.fillText(spaced(brand.sub), w / 2, h / 2 + 90);
    g.font = '600 30px Arial'; g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 4; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(i * Math.PI / 2); g.fillText(brand.hall, 0, -w / 2 + a + 60); g.restore(); }
  });
  canvas.anisotropy = 8;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(2 * H, 2 * H), new THREE.MeshStandardMaterial({ map: canvas, roughness: 0.88 }));
  top.rotation.x = -Math.PI / 2;
  top.position.y = C;
  top.receiveShadow = true;
  scene.add(top);
  // Posts and corner pads.
  const corners = [[-P, P, '#c8102e'], [P, -P, '#1d4fa0'], [P, P, '#efefec'], [-P, -P, '#efefec']];
  const postMat = mats.blackMetal();
  for (const [x, z, col] of corners) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.75, 10), postMat);
    post.position.set(x, C + 0.86, z);
    post.castShadow = true;
    scene.add(post);
    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.28, 1.3, 0.28, 3, 0.06), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
    pad.position.set(x - Math.sign(x) * 0.12, C + 0.98, z - Math.sign(z) * 0.12);
    pad.rotation.y = Math.PI / 4;
    pad.castShadow = true;
    scene.add(pad);
  }
  // Ropes, the top one in the show's colour, and the spacer straps.
  const ropeGeo = [[], []];
  RING.ropes.forEach((h, i) => {
    const y = C + h, k = i === RING.ropes.length - 1 ? 1 : 0;
    for (const [a, b] of [[[-P, -P], [P, -P]], [[P, -P], [P, P]], [[P, P], [-P, P]], [[-P, P], [-P, -P]]]) {
      ropeGeo[k].push(rod(new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3(b[0], y, b[1]), 0.034));
    }
  });
  scene.add(new THREE.Mesh(mergeGeometries(ropeGeo[0]), new THREE.MeshStandardMaterial({ color: '#b9b9b4', roughness: 0.7 })));
  scene.add(new THREE.Mesh(mergeGeometries(ropeGeo[1]), new THREE.MeshStandardMaterial({ color: accent, roughness: 0.45 })));
  const straps = [];
  for (const [x, z, ry] of [[0, -P, 0], [0, P, 0], [-P, 0, Math.PI / 2], [P, 0, Math.PI / 2]]) {
    for (const u of [-1.2, 1.2]) {
      const g = new THREE.BoxGeometry(0.1, RING.ropes[3] - RING.ropes[0] + 0.08, 0.05);
      g.rotateY(ry);
      g.translate(ry ? x : x + u, C + (RING.ropes[0] + RING.ropes[3]) / 2, ry ? z + u : z);
      straps.push(g);
    }
  }
  scene.add(new THREE.Mesh(mergeGeometries(straps), new THREE.MeshStandardMaterial({ color: '#d8d8d4', roughness: 0.6 })));
  // Steps up to the red and blue corners, and a stool and bucket below each.
  const steel = mats.blackMetal();
  for (const [x, z] of [[-1, 1], [1, -1]]) {
    const g = [];
    for (let i = 0; i < 4; i++) g.push(new THREE.BoxGeometry(0.9, 0.3 * (i + 1), 0.32).translate(0, 0.15 * (i + 1), 0.32 * (3 - i)));
    const st = new THREE.Mesh(mergeGeometries(g), steel);
    st.position.set(x * (H + 0.2), 0, z * (H + 0.2));
    st.rotation.y = Math.atan2(x, z) + Math.PI;
    st.position.add(new THREE.Vector3(x, 0, z).multiplyScalar(0.55));
    st.castShadow = true;
    scene.add(st);
  }
  return RING;
}

// What stands round a fight night's ring: the judges' tables on three sides and the
// commentary desk on the fourth, TV cameras on the corners, and the fighters' walkway from
// the tunnel (venue.tiers.walk) with LED edges, barriers and the walk-out arch with its screen.
function ringside(ctx, venue, brand, accent) {
  const { scene } = ctx, H = RING.half;
  const desk = new THREE.MeshStandardMaterial({ color: '#141417', roughness: 0.55 });
  const front = canvasTex(512, 64, (g, w, h) => {
    g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, w, h); g.fillStyle = accent; g.fillRect(0, h - 6, w, 6);
    g.fillStyle = '#f4f1ea'; g.font = '700 30px "Urbanist", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(brand.mark, w / 2, h / 2 - 2);
  });
  const frontMat = new THREE.MeshStandardMaterial({ map: front, emissive: '#ffffff', emissiveMap: front, emissiveIntensity: 0.35, roughness: 0.6 });
  const crew = [];
  // The judges' tables sit off the middle of their sides, so the front row sees past them.
  const tables = [[0, -(H + 0.45), 0, 3], [H + 0.45, 2.2, Math.PI / 2, 1], [-(H + 0.45), -3.0, -Math.PI / 2, 1], [2.2, H + 0.45, Math.PI, 1]];
  tables.forEach(([x, z, ry, n], k) => {
    const w = k === 0 ? 4.2 : 1.6;
    const t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.76, 0.7), [desk, desk, desk, desk, frontMat, desk]);
    t.position.set(x, 0.38, z);
    t.rotation.y = ry;
    t.castShadow = true;
    scene.add(t);
    // People behind each table, seated facing the ring (the commentators on the long table).
    const back = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(-0.6);
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 1.2;
      const side = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)).multiplyScalar(u);
      crew.push({ at: [x + back.x + side.x, 0.5, z + back.z + side.z], who: { shirt: k === 0 ? '#16181d' : '#f0f0ee', pants: '#1a1a1c', seated: true } });
    }
  });
  // TV cameras on tripods at three corners, an operator at each.
  const camMat = mats.matteBlack();
  for (const [x, z] of [[H + 0.85, H + 0.85], [-(H + 0.85), -(H + 0.85)]]) {
    const cam = new THREE.Mesh(tvCameraGeo(), camMat);
    cam.position.set(x, 0, z);
    cam.rotation.y = Math.atan2(-x, -z) + Math.PI;
    scene.add(cam);
    const l = Math.hypot(x, z);
    crew.push({ at: [x + x / l * 0.55, 0.02, z + z / l * 0.55], who: { shirt: '#202226', pants: '#202226', cap: '#111' } });
  }
  // The walkway from the tunnel to the red corner.
  const walk = venue.tiers?.walk;
  if (walk) {
    const deckMat = new THREE.MeshStandardMaterial({ color: '#0e0e10', roughness: 0.35, metalness: 0.2 });
    const led = new THREE.MeshStandardMaterial({ color: '#111', emissive: accent, emissiveIntensity: 1 });
    ctx.mood(led, 'emissiveIntensity', 1.2, 2.6);
    let yaw = 0, bx = 0, bz = 0;
    // One straight run per leg of the walkway, each a little longer so the turns close.
    for (let i = 1; i < walk.length; i++) {
      const [ax, az] = walk[i - 1];
      [bx, bz] = walk[i];
      const len = Math.hypot(bx - ax, bz - az) + (i < walk.length - 1 ? 1.2 : 0);
      yaw = Math.atan2(bx - ax, bz - az);
      const mid = [(ax + bx) / 2 + Math.sin(yaw) * (i < walk.length - 1 ? 0.6 : 0), (az + bz) / 2 + Math.cos(yaw) * (i < walk.length - 1 ? 0.6 : 0)];
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, len), deckMat);
      deck.position.set(mid[0], 0.15, mid[1]);
      deck.rotation.y = yaw;
      deck.receiveShadow = true;
      scene.add(deck);
      const edges = [], rails = [];
      for (const sd of [-1, 1]) {
        edges.push(new THREE.BoxGeometry(0.08, 0.06, len).translate(sd * 1.02, 0.31, 0));
        for (let d = -len / 2 + 0.8; d < len / 2; d += 2.4) rails.push(new THREE.BoxGeometry(0.06, 1.05, 0.06).translate(sd * 1.1, 0.52, d));
        rails.push(new THREE.BoxGeometry(0.05, 0.05, len - 1).translate(sd * 1.1, 1.04, 0));
      }
      const e = new THREE.Mesh(mergeGeometries(edges), led), r = new THREE.Mesh(mergeGeometries(rails), mats.steel());
      for (const m of [e, r]) { m.position.set(mid[0], 0, mid[1]); m.rotation.y = yaw; scene.add(m); }
    }
    // The walk-out arch with a screen over it, at the tunnel.
    const sb = textTexture(1024, 384, (g, w, h) => {
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 150px "Urbanist", Arial, sans-serif'; g.fillText(brand.mark, w / 2, h / 2 - 30);
      g.font = '600 46px Arial'; g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillText(spaced(brand.sub), w / 2, h / 2 + 95);
    });
    const scr = screenMaterial({ a: '#08090c', b: '#3a0a0e', c: '#ffd2a0', tex: sb, pixel: 90 });
    ctx.mood(scr.uniforms.uLevel, 'value', 0.9, 1.3);
    const arch = new THREE.Group();
    const frame = mergeGeometries([new THREE.BoxGeometry(0.5, 4.6, 0.5).translate(-2.4, 2.3, 0), new THREE.BoxGeometry(0.5, 4.6, 0.5).translate(2.4, 2.3, 0), new THREE.BoxGeometry(5.3, 0.4, 0.5).translate(0, 4.6, 0)]);
    arch.add(new THREE.Mesh(frame, mats.matteBlack()));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.4), scr);
    screen.position.set(0, 6.1, 0.28);
    arch.add(screen, new THREE.Mesh(new THREE.BoxGeometry(6.6, 2.6, 0.4).translate(0, 6.1, 0), mats.matteBlack()));
    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.08, 0.08).translate(0, 4.38, 0.26), led);
    arch.add(glowStrip);
    arch.position.set(bx, 0, bz);
    arch.rotation.y = yaw + Math.PI;
    scene.add(arch);
    ctx.onTick(t => { scr.uniforms.uTime.value = t; });
  }
  return crew;
}

export function buildCombat(ctx, venue) {
  const brand = { mark: 'GARUDA', sub: 'FIGHT NIGHT 12', hall: 'SATRIA HALL', title: 'GARUDA FIGHT NIGHT 12', ...venue.branding };
  const { scene } = ctx;
  ctx.setAtmosphere({ house: '#34353a', live: '#040405', fogNear: [70, 40], fogFar: [190, 130], exposure: [1.0, 1.1] });
  const hemi = new THREE.HemisphereLight('#f2f0ea', '#33322f', 1);
  ctx.mood(hemi, 'intensity', 1.05, 0.04);
  scene.add(hemi);
  ctx.addKeyLight({ pos: [16, 44, 20], target: [0, 0, 0], half: 50, house: 2.0, live: 0.0 });

  // A compact venue is a studio: smaller, lower hall, no upper tier.
  const compact = venue.compact, ropes = venue.ring === 'ropes';
  const accent = venue.meta?.theme ? themeOf(venue).band : '#e23a3a';
  // A real hall gives its own size (venue.shell); else a square room round the bowl.
  const W = venue.shell?.w || (compact ? 52 : 104), D = venue.shell?.d || W, H = venue.shell?.h || (compact ? 20 : 44);
  const lampStep = compact ? 7 : venue.shell ? 16 : 13;
  const room = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), new THREE.MeshStandardMaterial({ color: '#28292d', roughness: 0.95, side: THREE.BackSide }));
  room.position.y = H / 2 - 0.02;
  scene.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: '#2f3034', roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  if (ctx.realistic) {
    // Sealed concrete with relief and a little wear, as in the concert arena, and the stairs,
    // rails, step lights and exits of a real hall in the stands.
    floor.material.map = grime().clone(); floor.material.map.repeat.set(W / 9, W / 9); floor.material.map.needsUpdate = true;
    floor.material.normalMap = concreteNormalMap().clone();
    floor.material.normalMap.repeat.set(W / 3.5, W / 3.5);
    floor.material.normalScale.set(0.35, 0.35);
    buildArenaDetail(ctx, venue, { stage: false });
  }
  const lampMat = new THREE.MeshStandardMaterial({ color: '#202124', emissive: '#fff1d6', emissiveIntensity: 1 });
  ctx.mood(lampMat, 'emissiveIntensity', compact ? 0.8 : 2.2, 0.03);
  // The studio's lamps sit flush with its low ceiling, smaller and dimmer, so they do
  // not bloom across the view from the overview camera just above them.
  const lampPts = [], lampY = compact ? H - 0.4 : H - 3.8;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.abs(i) > 1 || Math.abs(j) > 1) lampPts.push([i * lampStep, lampY, j * lampStep]);
  scene.add(instanceAlong(compact ? new THREE.CylinderGeometry(0.26, 0.34, 0.3, 12) : new THREE.CylinderGeometry(0.45, 0.6, 0.6, 12), lampMat, lampPts));

  // A tennis court (venue.court) in place of the cage; else the octagon.
  let crew = [];
  if (venue.court === 'tennis') tennisCourt(scene, brand);
  else if (ropes) {
    ropeRing(ctx, brand, accent);
    crew = ringside(ctx, venue, brand, accent);
  } else {
    // Octagon: printed canvas, skirt, padded posts and chain-link fence.
    const mat = canvasTex(1024, 1024, (g, w, h) => {
      g.fillStyle = '#c8c6be'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d6d3cb'; g.lineWidth = 3;
      g.beginPath(); g.arc(w / 2, h / 2, 330, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#16171a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '300 92px "Urbanist", "Helvetica Neue", Arial, sans-serif';
      g.fillText(brand.mark, w / 2, h / 2 - 34);
      g.font = '500 34px "Urbanist", "Helvetica Neue", Arial, sans-serif';
      g.fillText(spaced(brand.sub), w / 2, h / 2 + 46);
      g.font = '500 26px Arial'; g.fillStyle = '#9a978f';
      for (let i = 0; i < 8; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(i * Math.PI / 4 + Math.PI / 8); g.fillText(brand.hall, 0, -410); g.restore(); }
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(5.35, 5.5, 1.1, 8), new THREE.MeshStandardMaterial({ color: '#111114', roughness: 0.6 }));
    base.rotation.y = Math.PI / 8;
    base.position.y = 0.55;
    base.castShadow = base.receiveShadow = true;
    scene.add(base);
    const top = new THREE.Mesh(new THREE.CircleGeometry(5.3, 8), new THREE.MeshStandardMaterial({ map: mat, roughness: 0.85 }));
    top.rotation.x = -Math.PI / 2;
    top.rotation.z = Math.PI / 8;
    top.position.y = 1.11;
    top.receiveShadow = true;
    scene.add(top);
    const link = canvasTex(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(25,25,28,1)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w / 2, 0); g.lineTo(w, h / 2); g.lineTo(w / 2, h); g.closePath(); g.stroke();
    }, { repeat: [26, 10] });
    const fenceMat = new THREE.MeshStandardMaterial({ map: link, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.4, color: '#2a2a2e' });
    const padMat = new THREE.MeshStandardMaterial({ color: '#111113', roughness: 0.55 });
    const r = 5.2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8, a2 = a + Math.PI / 4;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.1, 10), padMat);
      post.position.set(Math.cos(a) * r, 2.15, Math.sin(a) * r);
      post.castShadow = true;
      scene.add(post);
      const mid = new THREE.Vector3((Math.cos(a) + Math.cos(a2)) * r / 2, 2.15, (Math.sin(a) + Math.sin(a2)) * r / 2);
      const len = 2 * r * Math.sin(Math.PI / 8);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.85), fenceMat);
      panel.position.copy(mid);
      panel.lookAt(0, 2.15, 0);
      panel.castShadow = true;
      scene.add(panel);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, len, 10), padMat);
      pad.position.set(mid.x, 3.15, mid.z);
      pad.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a2) - Math.cos(a), 0, Math.sin(a2) - Math.sin(a)).normalize());
      scene.add(pad);
    }
    // Judges' tables.
    for (const [x, z, ry] of [[0, 6.4, 0], [6.4, 0, Math.PI / 2], [-6.4, 0, -Math.PI / 2]]) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 0.7), new THREE.MeshStandardMaterial({ color: '#1a1a1d', roughness: 0.6 }));
      t.position.set(x, 0.4, z);
      t.rotation.y = ry;
      t.castShadow = true;
      scene.add(t);
      // A judge behind each table, watching the cage.
      const l = Math.hypot(x, z);
      crew.push({ at: [x + x / l * 0.75, 0.5, z + z / l * 0.75], who: { shirt: '#16181d', pants: '#1a1a1c', seated: true } });
    }
    // TV cameras at two of the cage's corners, an operator at each.
    for (const [x, z] of [[5.6, -5.6], [-5.6, -5.6]]) {
      const cam = new THREE.Mesh(tvCameraGeo(), mats.matteBlack());
      cam.position.set(x, 0, z);
      cam.rotation.y = Math.atan2(-x, -z) + Math.PI;
      scene.add(cam);
      crew.push({ at: [x * 1.12, 0.02, z * 1.12], who: { shirt: '#202226', pants: '#202226', cap: '#111' } });
    }
  }

  // Square lighting truss over the cage with downlights.
  // Over a ring in a big hall the rig hangs higher, so the cameras on the floor see over it.
  const steel = mats.steel(), rigY = venue.shell ? 13 : 12;
  for (const [x, z, ry] of [[0, -7, 0], [0, 7, 0], [-7, 0, Math.PI / 2], [7, 0, Math.PI / 2]]) {
    const t = new THREE.Mesh(trussGeometry(14.4, 0.5), steel);
    t.position.set(x, rigY, z);
    t.rotation.y = ry;
    scene.add(t);
  }
  const par = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#fff8ea', emissiveIntensity: 1 });
  ctx.mood(par, 'emissiveIntensity', 0.4, 4);
  const parPts = [];
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { parPts.push([i * 2, rigY - 0.4, s * 7]); parPts.push([s * 7, rigY - 0.4, i * 2]); }
  scene.add(instanceAlong(new THREE.CylinderGeometry(0.18, 0.22, 0.4, 10), par, parPts));
  const cageLight = new THREE.SpotLight('#fff6e8', 1, 40, 0.6, 0.45, 1.3);
  cageLight.position.set(0, rigY + 1, 0);
  cageLight.target.position.set(0, 1, 0);
  cageLight.castShadow = true;
  cageLight.shadow.mapSize.set(1024, 1024);
  ctx.mood(cageLight, 'intensity', 260, 420);
  scene.add(cageLight, cageLight.target);
  const beams = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const b = beam('#fff3dd', 13, ropes || compact ? 2.6 : 3.8);
    b.position.set(Math.cos(a) * 5, rigY, Math.sin(a) * 5);
    aim(b, new THREE.Vector3(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5));
    ctx.mood(b.material.uniforms.uOpacity, 'value', 0.0, ropes || compact ? 0.08 : 0.16);
    scene.add(b);
    beams.push(b);
  }
  const fill = new THREE.HemisphereLight('#4a4c5c', '#000', 1);
  ctx.mood(fill, 'intensity', 0, 0.3);
  scene.add(fill);
  if (ctx.realistic) ctx.castSpec = venue.court === 'tennis' ? tennisCast() : cageCast(ropes ? { ...RING, ropes: true, crew } : { half: 99, canvas: 1.11, crew });

  // Centre-hung scoreboard.
  const sb = textTexture(1024, 576, (g, w, h) => {
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.textAlign = 'center';
    const [top, big] = venue.court === 'tennis' ? ['SET 2', '4 – 3'] : ['ROUND 2', '3:42'];
    g.font = '300 96px "Urbanist", Arial, sans-serif'; g.fillText(top, w / 2, 210);
    g.font = '500 150px "Urbanist", Arial, sans-serif'; g.fillText(big, w / 2, 400);
    g.font = '500 34px Arial'; g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillText(brand.title, w / 2, 500);
  });
  const sbMat = screenMaterial({ a: '#08090c', b: '#2a1012', c: '#ff6b6b', tex: sb, pixel: 70 });
  ctx.mood(sbMat.uniforms.uLevel, 'value', 0.8, 1.2);
  const cube = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.94), sbMat);
    const a = (i / 4) * Math.PI * 2;
    s.position.set(Math.sin(a) * 3.52, 0, Math.cos(a) * 3.52);
    s.rotation.y = a;
    cube.add(s);
  }
  cube.add(new THREE.Mesh(new THREE.BoxGeometry(7, 4.3, 7), mats.matteBlack()));
  // An arena's centre-hung screen is bigger and higher.
  if (venue.shell) cube.scale.setScalar(1.25);
  cube.position.set(0, compact ? 16.5 : venue.shell ? 26 : 19.5, 0);
  scene.add(cube);

  const wallMat = new THREE.MeshStandardMaterial({ color: '#3a3b40', map: grime(), roughness: 0.9, side: THREE.DoubleSide });
  // The walls follow the bowl: round for a cage, longer than wide round a tennis court.
  const lw = venue.walls?.lower || { rx: 15, rz: 15 }, uw = venue.walls?.upper || { rx: 29.4, rz: 29.4 };
  const wp = venue.walls?.p ?? (venue.walls ? 0.6 : 0.55);
  const lp = lw.p ?? wp, up = uw.p ?? wp;
  scene.add(new THREE.Mesh(ribbon({ rx: lw.rx, rz: lw.rz, p: lp, y0: 0, y1: 1.6 }), wallMat));
  scene.add(new THREE.Mesh(ribbon({ rx: lw.rx, rz: lw.rz, p: lp, y0: 1.6, y1: 2.5 }), mats.glass()));
  // The ad band runs along the upper tier's front, or in a studio along the wall behind the stand.
  // A taller hall gives its upper tier's front its own height (uw.y, the top of the wall).
  const dy = (uw.y ?? 10.2) - 10.2;
  const band = compact ? { rx: 20.4, rz: 20.4, y0: 4.2, y1: 5.0 } : { rx: uw.rx - 0.05, rz: uw.rz - 0.05, y0: 9.1 + dy, y1: 9.9 + dy };
  if (compact) scene.add(new THREE.Mesh(ribbon({ rx: 20.45, rz: 20.45, p: 0.55, y0: 0, y1: 7 }), wallMat));
  else scene.add(new THREE.Mesh(ribbon({ rx: uw.rx, rz: uw.rz, p: up, y0: 7, y1: 10.2 + dy }), wallMat));
  const bandTex = bandTexture([brand.title, brand.hall, 'LIVE ON ATVENTS', venue.court ? 'CENTRE COURT' : 'MAIN CARD'], { fg: '#f4f1ea', accent });
  bandTex.repeat.set(compact ? 3 : 5, 1);
  scene.add(new THREE.Mesh(ribbon({ rx: band.rx, rz: band.rz, p: compact ? wp : up, y0: band.y0, y1: band.y1, uRepeat: 1 }), new THREE.MeshBasicMaterial({ map: bandTex, toneMapped: false, side: THREE.DoubleSide })));
  if (!compact) scene.add(new THREE.Mesh(ribbon({ rx: uw.rx, rz: uw.rz, p: up, y0: 10.2 + dy, y1: 11.1 + dy }), mats.glass()));

  if (venue.tiers) {
    tierClosures(ctx, venue);
    // An LED ribbon along the first tier's front, in the show's colour, as arenas run on a fight night.
    const ledMat = new THREE.MeshBasicMaterial({ map: bandTex, toneMapped: false, side: THREE.DoubleSide });
    scene.add(new THREE.Mesh(ribbon({ rx: lw.rx - 0.04, rz: lw.rz - 0.04, p: lp, y0: 0.75, y1: 1.45, uRepeat: 1 }), ledMat));
  }
  ctx.onTick((t, dt) => {
    sbMat.uniforms.uTime.value = t;
    cube.rotation.y = t * 0.05;
    bandTex.offset.x = (bandTex.offset.x + dt * 0.012) % 1;
  });
}

// ------------------------------------------------------------------ stadium

// Football by day; with `venue.show` ('end' or 'round') the same bowl hosts a night
// concert: the pitch is covered, and a touring stage stands at one end or in the middle.
export function buildStadium(ctx, venue) {
  const show = venue.show;
  const brand = show
    ? { wall: 'LIVE', sub: 'STADIUM SHOW', band: ['LIVE'], ...venue.branding }
    : { home: 'ELANG FC', away: 'BANTENG UTD', ...venue.branding };
  const { scene } = ctx;
  // A match is played at night under the floodlights (as in the Stadium 2034 reference): a
  // dark sky with the city's glow, the pitch lit white from the roof. `venue.day` keeps the
  // afternoon match.
  const night = !show && !venue.day;
  // GBK is drawn at its real size, half as big again as the other bowls.
  const big = venue.arch === 'gbk';
  // GBK's roof is a ring open over the field, so its sky shows: the afternoon fans arrive in
  // with the house lights up, night once the show's lights come on.
  if (show) ctx.setAtmosphere({ house: '#2a2c33', live: '#040506', fogNear: big ? [420, 360] : [260, 220], fogFar: big ? [1350, 1050] : [900, 700], exposure: [1.0, 1.05], sky: big });
  else if (night) ctx.setAtmosphere({ house: '#0a101c', live: '#060a12', fogNear: [260, 220], fogFar: [900, 760], exposure: [0.78, 1.1], sky: true });
  else ctx.setAtmosphere({ house: '#c9cdd3', live: '#9aa3b4', fogNear: [220, 200], fogFar: [700, 600], exposure: [1.0, 0.95], sky: true });

  if (night) scene.add(nightSky());
  else if (!show) scene.add(daySky());
  else if (big) {
    const sky = daySky();
    ctx.mood(sky.material.uniforms.uNight, 'value', 0, 1);
    scene.add(sky);
  }
  const hemi = new THREE.HemisphereLight(night ? '#b9cff5' : '#dfe8ff', night ? '#1d2a22' : '#5b5a4c', 1);
  ctx.mood(hemi, 'intensity', show ? 1.15 : night ? 0.62 : 1.25, show ? 0.05 : night ? 0.62 : 1.0);
  scene.add(hemi);
  // By night the key light is the floodlights: high over the pitch, cool white.
  const sun = ctx.addKeyLight({ pos: night ? [-30, 140, -50] : big ? [-130, 100, -170] : [-90, 70, -120], target: [0, 0, 0], half: big ? 170 : 110, house: show ? 2.2 : night ? 1.8 : 2.6, live: show ? 0.03 : night ? 2.6 : 2.4, size: 4096 });
  sun.color.set(show ? '#f1f3ff' : night ? '#f2f6ff' : '#ffe8cc');
  if (show) {
    const fill = new THREE.HemisphereLight('#3a3f5c', '#000000', 1);
    ctx.mood(fill, 'intensity', 0, 0.35);
    scene.add(fill);
  }

  // The ground outside: well under the grass, track and deck, and behind them in depth too.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), below(new THREE.MeshStandardMaterial({ color: show ? '#3a3a3c' : night ? '#23262a' : '#6c6b66', map: grime(), roughness: 1 }), 8));
  ground.material.map = grime().clone(); ground.material.map.repeat.set(80, 80); ground.material.map.needsUpdate = true;
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.2;
  ground.receiveShadow = true;
  scene.add(ground);
  ctx.ground = ground;
  if (!venue.arch) {
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(122, 86), new THREE.MeshStandardMaterial({ color: show ? '#2c2d30' : night ? '#2f6a35' : '#3f7a3e', roughness: 1 }));
    apron.rotation.x = -Math.PI / 2;
    apron.receiveShadow = true;
    scene.add(apron);
  }

  const tick = show ? stadiumShow(ctx, venue, brand) : football(ctx, brand, venue, night);
  const arch = { madya: madyaStadium, jis: jisStadium, gbk: gbkStadium }[venue.arch] || (venue.tiers ? threeTierBowl : standsAndRoof);
  arch(ctx, venue, brand, show, night);
  if (night) matchNight(ctx, venue);
  // Aisle stairs, rails, step lights and exits in the stands, as in the concert arena.
  if (ctx.realistic) buildArenaDetail(ctx, venue, { stage: false, day: !show });
  ctx.onTick(tick);
}

function daySky() {
  return new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: new THREE.Vector3(-0.55, 0.22, -0.8).normalize() }, uNight: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 uSun; uniform float uNight;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * n(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(vP); float y = max(d.y, 0.0);
        vec3 top = vec3(0.30, 0.43, 0.66), mid = vec3(0.67, 0.74, 0.84), low = vec3(0.93, 0.83, 0.74);
        vec3 col = mix(low, mid, smoothstep(0.0, 0.18, y)); col = mix(col, top, smoothstep(0.18, 0.7, y));
        vec2 uv = d.xz / (d.y + 0.12) * 1.6;
        float c = fbm(uv * 0.9);
        float cover = smoothstep(0.48, 0.8, c) * smoothstep(0.02, 0.2, y);
        col = mix(col, mix(vec3(1.0), vec3(0.78,0.8,0.86), smoothstep(0.6, 0.9, c)), cover * 0.85);
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.85, 0.6) * (pow(s, 600.0) * 4.0 + pow(s, 8.0) * 0.25);
        if (d.y < 0.0) col = mix(low, vec3(0.42,0.43,0.45), smoothstep(0.0, -0.1, d.y));
        // Fading to night (uNight, for a show once its lights come on): the city's glow low down.
        vec3 dark = mix(vec3(0.12, 0.08, 0.07), vec3(0.016, 0.02, 0.035), smoothstep(0.0, 0.3, y));
        col = mix(col, dark, uNight);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
}

// The night over a match: deep blue overhead, the city's orange glow low on the horizon,
// a few stars.
function nightSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vP); float y = max(d.y, 0.0);
        vec3 col = mix(vec3(0.16, 0.11, 0.09), vec3(0.035, 0.05, 0.1), smoothstep(0.0, 0.16, y));
        col = mix(col, vec3(0.008, 0.012, 0.03), smoothstep(0.16, 0.7, y));
        vec2 g = floor(d.xz / (d.y + 0.05) * 220.0);
        col += vec3(0.8, 0.85, 1.0) * step(0.9985, h(g)) * smoothstep(0.15, 0.5, y) * 0.8;
        if (d.y < 0.0) col = vec3(0.05, 0.045, 0.04);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
}

// A strip of hospitality boxes seen from the pitch: warm lit rooms behind glass, mullions,
// a few people standing at the window. One box per repeat.
let boxTex;
function boxWindows() {
  if (boxTex) return boxTex;
  boxTex = canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#16181c'; g.fillRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 10, 0, h - 14);
    grd.addColorStop(0, '#ffe3b0'); grd.addColorStop(0.45, '#f3b86a'); grd.addColorStop(1, '#8a5a2c');
    g.fillStyle = grd; g.fillRect(8, 12, w - 16, h - 26);
    g.fillStyle = 'rgba(255,248,230,0.9)'; g.fillRect(8, 12, w - 16, 5);
    for (let i = 0; i < 7; i++) {
      const x = 22 + Math.random() * (w - 44), tall = 28 + Math.random() * 14;
      g.fillStyle = 'rgba(20,14,10,0.85)'; g.beginPath(); g.arc(x, h - 14 - tall, 4.5, 0, Math.PI * 2); g.fill();
      g.fillRect(x - 5, h - 14 - tall + 4, 10, tall - 4);
    }
    g.fillStyle = '#0d0e11';
    for (let x = 8; x <= w - 8; x += (w - 16) / 4) g.fillRect(x - 1.5, 12, 3, h - 26);
    g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
    g.fillStyle = 'rgba(120,200,255,0.18)'; g.fillRect(8, h - 16, w - 16, 3);
  });
  boxTex.wrapS = THREE.RepeatWrapping;
  return boxTex;
}

// With the house lights out a building is not black: the stage, the screens and the crowd's
// lights wash its roof and concrete. The wash comes from over the middle of the floor, so it
// falls on what faces the show and fades with the distance, and the roof keeps its beams and
// the stands their edges. [material, how strongly]. No light is added: it is worked out in the
// material's own shader.
function showWash(ctx, list) {
  for (const [m, k] of list) {
    m.emissive = new THREE.Color('#8a90ad');
    m.emissiveIntensity = 0;
    m.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 toShow = (viewMatrix * vec4(0., 9., 0., 1.)).xyz + vViewPosition;
          float far = length(toShow);
          totalEmissiveRadiance *= diffuseColor.rgb * (0.3 + abs(dot(normal, toShow / far))) / (0.62 + far * far / 26000.); }`);
    };
    m.customProgramCacheKey = () => 'atv-wash-1';
    ctx.mood(m, 'emissiveIntensity', 0, k);
  }
}

// The sky boxes: the same windows with the lights off and nobody in. No seats are sold in them
// for the shows here, so they must not look taken.
let darkBoxTex;
function darkWindows() {
  if (darkBoxTex) return darkBoxTex;
  darkBoxTex = canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#0b0c0f'; g.fillRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 10, w * 0.4, h);
    grd.addColorStop(0, '#2a3038'); grd.addColorStop(0.5, '#171b21'); grd.addColorStop(1, '#101317');
    g.fillStyle = grd; g.fillRect(8, 12, w - 16, h - 26);
    g.fillStyle = '#0b0c0f';
    for (let x = 8; x <= w - 8; x += (w - 16) / 4) g.fillRect(x - 1.5, 12, 3, h - 26);
  });
  darkBoxTex.wrapS = THREE.RepeatWrapping;
  return darkBoxTex;
}

// The light of a night match, as in the Stadium 2034 reference: glowing green LED strips
// along each tier's front edge, a ring of lamps round the roof's inner edge with beams
// through the haze down onto the pitch, and the home end's flags waving in the stands.
function matchNight(ctx, venue) {
  const { scene } = ctx;
  const led = new THREE.MeshBasicMaterial({ color: '#2cff9a', toneMapped: false, side: THREE.DoubleSide });
  ctx.mood({ set v(k) { led.color.setRGB(0.12 + 0.12 * k, 0.9 + 0.5 * k, 0.45 + 0.25 * k); } }, 'v', 0, 1);
  const strip = (rx, rz, y, arc = {}) => scene.add(new THREE.Mesh(ribbon({ rx, rz, p: 0.5, y0: y, y1: y + 0.32, ...arc }), led));
  if (!venue.tiers && !venue.arch) {
    strip(60.65, 42.65, 1.42);
    strip(72.55, 54.55, 6.8);
    for (const [f, t] of venue.uppers || []) strip(75.5, 57.5, 9.62, { from: f * Math.PI / 180, to: t * Math.PI / 180 });
    strip(70.05, 52.05, 28.55);
  }
  // Roof lamps: a ring of small, very bright fittings on the inner edge of the roof.
  const lampMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  lampMat.color.setScalar(2.2);
  const lamps = [], beams = [];
  const N = 220, RX = venue.tiers ? 66 : 70, RZ = venue.tiers ? 50 : 52, Y = venue.tiers ? 33 : 28.4;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2, [x, z] = superPoint(t, RX - 0.3, RZ - 0.3, 0.5);
    lamps.push([x, Y, z]);
  }
  scene.add(instanceAlong(new THREE.BoxGeometry(0.7, 0.35, 0.7), lampMat, lamps));
  // Beams through the haze: wide, faint cones from groups of lamps to the pitch.
  for (let i = 0; i < 18; i++) {
    const t = (i / 18) * Math.PI * 2 + 0.09, [x, z] = superPoint(t, RX - 0.5, RZ - 0.5, 0.5);
    const b = beam('#e6f0ff', Math.hypot(x * 0.55, Y, z * 0.55) + 4, 9);
    b.position.set(x, Y, z);
    aim(b, new THREE.Vector3(x * 0.45, 0, z * 0.45));
    ctx.mood(b.material.uniforms.uOpacity, 'value', 0.05, 0.07);
    scene.add(b);
    beams.push(b);
  }
  // Flags in the home end and along the sides: green and white, waving.
  const seats = venue.seats || [];
  if (seats.length) {
    const flagTex = canvasTex(64, 40, (g, w, h) => {
      g.fillStyle = '#0e7a3f'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, w * 0.34, h);
      g.beginPath(); g.arc(w * 0.66, h / 2, 8, 0, Math.PI * 2); g.fill();
    });
    const geo = new THREE.PlaneGeometry(1.3, 0.8, 6, 1);
    geo.translate(0.65, 2.6, 0);
    const mat = new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.8 });
    const wave = { value: 0 };
    mat.onBeforeCompile = sh => {
      sh.uniforms.uWave = wave;
      sh.vertexShader = 'uniform float uWave;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = 0.;
        #ifdef USE_INSTANCING
        ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.3;
        #endif
        transformed.z += sin(uWave * 5. + transformed.x * 4. + ph) * 0.12 * (transformed.x / 1.3);
        // Never a flag right in front of the camera: from a seat it would fill the view.
        #ifdef USE_INSTANCING
        if (distance((modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz, cameraPosition) < 9.) transformed = vec3(0.);
        #endif`);
    };
    mat.customProgramCacheKey = () => 'atv-flag-1';
    let seed = 41;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const picks = [];
    for (let i = 0; i < 260; i++) picks.push(seats[Math.floor(rnd() * seats.length)]);
    const flags = new THREE.InstancedMesh(geo, mat, picks.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    picks.forEach((st, k) => {
      q.setFromAxisAngle(up, st.yaw + Math.PI / 2 + (rnd() - 0.5) * 0.8);
      m.compose(new THREE.Vector3(st.x, st.y, st.z), q, one);
      flags.setMatrixAt(k, m);
    });
    // A pole for each.
    const poleMat = new THREE.MeshBasicMaterial({ color: '#202020' });
    poleMat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        if (distance((modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz, cameraPosition) < 9.) transformed = vec3(0.);
        #endif`);
    };
    poleMat.customProgramCacheKey = () => 'atv-pole-1';
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 4).translate(0, 2.2, 0), poleMat, picks.length);
    picks.forEach((st, k) => { flags.getMatrixAt(k, m); poles.setMatrixAt(k, m); });
    scene.add(flags, poles);
    ctx.onTick(t => { wave.value = t; });
  }
}

// Pitch, goals, players and dugouts. Returns the per-frame animation.
function football(ctx, brand, venue = {}, night = false) {
  const { scene } = ctx;
  // The pitch as on a broadcast: a natural deep green, not a lawn-mower green; mowing bands
  // that differ by a few percent and change with the viewing angle; fine grain from the
  // blades; wear in the goalmouths, at the penalty spots and down the middle; 12 cm lines,
  // a shade off white, with the corner arcs. Drawn at 30 px a metre so the lines hold.
  const pitchTex = canvasTex(3150, 2040, (g, w, h) => {
    const sx = w / 105, sz = h / 68;
    const band = night ? ['#427c30', '#3a722a'] : ['#4a863c', '#417b35'];
    for (let i = 0; i < 18; i++) { g.fillStyle = band[i % 2]; g.fillRect(i * w / 18, 0, w / 18 + 1, h); }
    // A faint cross-cut, as the groundsmen mow both ways before a match.
    for (let j = 0; j < 12; j++) { g.fillStyle = j % 2 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.022)'; g.fillRect(0, j * h / 12, w, h / 12 + 1); }
    // Wear: the goalmouths, the spots and the centre, lighter and a little brown.
    const wear = (x, y, rx, ry, a) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, rx);
      gr.addColorStop(0, `rgba(150,140,90,${a})`); gr.addColorStop(1, 'rgba(150,140,90,0)');
      g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = gr; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore();
    };
    for (const side of [0, 1]) {
      const gx = side ? w - 2.5 * sx : 2.5 * sx;
      wear(gx, h / 2, 5 * sx, 4.5 * sz, 0.32);
      wear(side ? w - 11 * sx : 11 * sx, h / 2, 2.2 * sx, 2 * sz, 0.22);
      wear(side ? w - 18 * sx : 18 * sx, h / 2, 9 * sx, 12 * sz, 0.08);
    }
    wear(w / 2, h / 2, 14 * sx, 9 * sz, 0.07);
    // Grain from the blades, finer than a pixel stripe at a time.
    const img = g.getImageData(0, 0, w, h), d = img.data;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < d.length; i += 4) {
      const k = (rnd() - 0.5) * 18 + (rnd() < 0.04 ? -14 : 0);
      d[i] += k * 0.8; d[i + 1] += k; d[i + 2] += k * 0.45;
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = 'rgba(240,243,236,0.92)'; g.lineWidth = 0.12 * sx;
    const m = 0.06 * sx;
    g.strokeRect(m, m, w - 2 * m, h - 2 * m);
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 9.15 * sx, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(240,243,236,0.92)'; g.beginPath(); g.arc(w / 2, h / 2, 0.15 * sx, 0, Math.PI * 2); g.fill();
    for (const side of [0, 1]) {
      g.strokeRect(side ? w - 16.5 * sx : m, h / 2 - 20.16 * sz, 16.5 * sx - m, 40.32 * sz);
      g.strokeRect(side ? w - 5.5 * sx : m, h / 2 - 9.16 * sz, 5.5 * sx - m, 18.32 * sz);
      g.beginPath(); g.arc(side ? w - 11 * sx : 11 * sx, h / 2, 9.15 * sx, side ? Math.PI * 0.705 : -Math.PI * 0.295, side ? Math.PI * 1.295 : Math.PI * 0.295); g.stroke();
      g.beginPath(); g.arc(side ? w - 11 * sx : 11 * sx, h / 2, 0.12 * sx, 0, Math.PI * 2); g.fill();
    }
    // Corner arcs, a metre round each flag.
    for (const [cx, cy, a0] of [[0, 0, 0], [w, 0, Math.PI / 2], [w, h, Math.PI], [0, h, -Math.PI / 2]]) {
      g.beginPath(); g.arc(cx, cy, sx, a0, a0 + Math.PI / 2); g.stroke();
    }
  });
  pitchTex.anisotropy = 16;
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(105, 68), new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.92, color: night ? '#e6efe2' : '#ffffff' }));
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.02;
  pitch.receiveShadow = true;
  scene.add(pitch);

  // Goals with nets.
  const net = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }, { repeat: [20, 8] });
  const netMat = new THREE.MeshStandardMaterial({ map: net, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide });
  const white = new THREE.MeshStandardMaterial({ color: '#f6f6f4', roughness: 0.4 });
  for (const sx of [-1, 1]) {
    const gx = sx * 52.5;
    const goal = new THREE.Group();
    for (const z of [-3.66, 3.66]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.44, 10), white); p.position.set(0, 1.22, z); goal.add(p); }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.44, 10), white); bar.rotation.x = Math.PI / 2; bar.position.y = 2.44; goal.add(bar);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.44), netMat); back.position.set(sx * 2, 1.22, 0); back.rotation.y = Math.PI / 2; goal.add(back);
    const roofN = new THREE.Mesh(new THREE.PlaneGeometry(2, 7.32), netMat); roofN.rotation.x = -Math.PI / 2; roofN.position.set(sx, 2.44, 0); goal.add(roofN);
    for (const z of [-3.66, 3.66]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.44), netMat); s.position.set(sx, 1.22, z); goal.add(s); }
    goal.position.x = gx;
    goal.traverse(o => { o.castShadow = true; });
    scene.add(goal);
  }
  // Players, referee, ball.
  const playerGeo = merge([
    new THREE.CapsuleGeometry(0.2, 0.55, 4, 8).translate(0, 1.25, 0),
    new THREE.SphereGeometry(0.12, 10, 8).translate(0, 1.75, 0),
    new THREE.CapsuleGeometry(0.09, 0.7, 3, 6).translate(-0.1, 0.45, 0),
    new THREE.CapsuleGeometry(0.09, 0.7, 3, 6).translate(0.1, 0.45, 0),
  ]);
  const kits = [new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: '#f2f2f0', roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.7 })];
  // Home in red, away in white, each keeper in a colour of their own, the referee in black.
  const KIT = [night ? { shirt: '#0e7a3f', pants: '#f4f4f2' } : { shirt: '#c8102e', pants: '#f4f4f2' }, { shirt: '#f2f2f0', pants: night ? '#0e5a30' : '#1b2a4a' }, { shirt: '#1a1a1c', pants: '#1a1a1c' }];
  const KEEPER = [{ shirt: '#2fbf5a', pants: '#14301e' }, { shirt: '#f2b51d', pants: '#2b2b2e' }];
  const players = [];
  const form = [[-48, 0], [-34, -18], [-36, -6], [-36, 6], [-34, 18], [-20, -12], [-22, 0], [-20, 12], [-8, -20], [-6, 0], [-8, 20]];
  // Real people from the crowd's body when the scene draws the live crowd (crowd3d.js Cast);
  // the plain figures otherwise. Either way the tick below moves the same objects.
  const real = ctx.realistic;
  for (let i = 0; i < 23; i++) {
    const team = i === 22 ? 2 : i % 2;
    const [fx, fz] = i === 22 ? [4, 6] : form[Math.floor(i / 2)];
    const p = real ? new THREE.Object3D() : new THREE.Mesh(playerGeo, kits[team]);
    p.castShadow = true;
    p.userData = { bx: team === 1 ? -fx : fx, bz: fz * (team === 1 ? -1 : 1), ph: i * 1.7, pace: 0 };
    p.position.set(p.userData.bx, 0, p.userData.bz);
    if (!real) scene.add(p);
    players.push(p);
  }
  const crew = pitchside(ctx, brand, KIT, night);
  if (real) {
    ctx.castSpec = {
      people: [...players.map((_, i) => (i === 22 ? KIT[2] : i < 2 ? KEEPER[i] : KIT[i % 2])), ...crew.map(c => c.who)],
      at: (t, dt, out) => {
        players.forEach((p, k) => {
          const o = out[k];
          o.x = p.position.x; o.y = 0.02; o.z = p.position.z; o.yaw = p.rotation.y; o.pace = p.userData.pace;
        });
        // The people round the pitch stay where they are; a coach turns with the play.
        crew.forEach((c, i) => {
          const o = out[players.length + i];
          o.x = c.at[0]; o.y = c.at[1]; o.z = c.at[2]; o.pace = 0;
          o.yaw = c.yaw + (c.follow ? Math.sin(t * 0.13) * 0.6 : 0);
        });
      },
    };
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), white);
  ball.castShadow = true;
  scene.add(ball);

  return (t, dt) => {
    const bx = Math.sin(t * 0.13) * 30, bz = Math.sin(t * 0.21) * 18;
    ball.position.set(bx, 0.11, bz);
    players.forEach(p => {
      const u = p.userData;
      const tx = u.bx * 0.6 + bx * 0.4 + Math.sin(t * 0.5 + u.ph) * 3, tz = u.bz * 0.7 + bz * 0.3 + Math.cos(t * 0.4 + u.ph) * 2;
      const dx = tx - p.position.x, dz = tz - p.position.z;
      p.position.x += dx * Math.min(1, dt * 0.8); p.position.z += dz * Math.min(1, dt * 0.8);
      // Turning eases round rather than snapping, and the stride follows the speed (m/s).
      const want = Math.atan2(dx, dz), d = Math.atan2(Math.sin(want - p.rotation.y), Math.cos(want - p.rotation.y));
      p.rotation.y += d * Math.min(1, dt * 5);
      const speed = Math.hypot(dx, dz) * 0.8;
      p.userData.pace += (Math.min(1, speed / 4.5) - p.userData.pace) * Math.min(1, dt * 3);
    });
  };
}


// What stands round a football pitch on a match night, from photos of grounds on matchday:
// corner flags, the two dugouts with their bucket seats under a clear canopy either side of
// halfway, the technical areas marked in front of them, the tunnel at halfway, the fourth
// official, photographers kneeling along the goal lines, stewards facing the stands, and TV
// cameras at the corners. Returns the people (crowd3d.js Cast) to place: { at, yaw, who }.
function pitchside(ctx, brand, KIT, night) {
  const { scene } = ctx, crew = [];
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); if (cast) m.castShadow = true; scene.add(m); return m; };
  // Corner flags: a sprung pole and a flag that flutters.
  const flagMat = new THREE.MeshStandardMaterial({ color: night ? '#f2d21b' : '#e0262e', side: THREE.DoubleSide, roughness: 0.7 });
  const poles = [], flags = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    poles.push(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6).translate(sx * 52.5, 0.75, sz * 34));
    const f = add(new THREE.PlaneGeometry(0.45, 0.32, 4, 1), flagMat);
    f.position.set(sx * 52.5 + 0.23, 1.33, sz * 34);
    flags.push(f);
  }
  add(mergeGeometries(poles), new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.5 }));
  // The dugouts: a dark back, two rows of bucket seats in the team's colour, a clear roof.
  const Z = 37.4, canopy = new THREE.MeshStandardMaterial({ color: '#dfe7ee', transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const frame = mats.blackMetal(), backMat = new THREE.MeshStandardMaterial({ color: '#15181c', roughness: 0.7 });
  const seat = new THREE.SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI).scale(1, 0.9, 1);
  [-1, 1].forEach((sx, team) => {
    const x0 = sx * 10.5, kit = KIT[team];
    const seatMat = new THREE.MeshStandardMaterial({ color: kit.shirt, roughness: 0.4 });
    const seats = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
      seats.push(seat.clone().translate(x0 + (i - 4) * 0.82, 0.62 + r * 0.32, Z + 0.55 + r * 0.8));
      seats.push(new THREE.BoxGeometry(0.5, 0.55, 0.08).translate(x0 + (i - 4) * 0.82, 0.92 + r * 0.32, Z + 0.86 + r * 0.8));
    }
    add(mergeGeometries(seats.map(g => (g.index ? g.toNonIndexed() : g))), seatMat);
    add(new THREE.BoxGeometry(8, 0.3, 2).translate(x0, 0.15, Z + 0.9), backMat);
    add(new THREE.BoxGeometry(8, 0.32, 1).translate(x0, 0.46, Z + 1.4), backMat);
    add(new THREE.BoxGeometry(8, 2.3, 0.12).translate(x0, 1.15, Z + 1.95), backMat);
    // The canopy curves from the back wall over the seats to the front.
    const arc = new THREE.CylinderGeometry(2.0, 2.0, 8, 18, 1, true, -Math.PI / 2, Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 1.05, 1).translate(x0, 0.25, Z + 1.95);
    add(arc, canopy, false);
    for (const u of [-3.9, 3.9]) add(new THREE.BoxGeometry(0.06, 2.3, 0.06).translate(x0 + u, 1.15, Z + 0.05), frame);
    // The coach on the edge of the technical area, and the bench.
    crew.push({ at: [x0 + sx * 2.5, 0.02, 35.3], yaw: Math.PI, follow: true, who: { shirt: '#14161a', pants: '#14161a' } });
    for (let i = 0; i < 5; i++) crew.push({ at: [x0 + (i - 2) * 1.64 + 0.4, 0.66, Z + 0.55], yaw: Math.PI, who: { shirt: i ? kit.shirt : '#1f2329', pants: '#1a1d22', seated: true } });
  });
  // The technical areas and the tunnel's walk, marked on the grass beyond the touchline.
  const lines = [];
  for (const sx of [-1, 1]) {
    const x0 = sx * 10.5;
    lines.push(new THREE.PlaneGeometry(0.08, 2.4).rotateX(-Math.PI / 2).translate(x0 - 5, 0.03, 35.4));
    lines.push(new THREE.PlaneGeometry(0.08, 2.4).rotateX(-Math.PI / 2).translate(x0 + 5, 0.03, 35.4));
    lines.push(new THREE.PlaneGeometry(10, 0.08).rotateX(-Math.PI / 2).translate(x0, 0.03, 35.0));
  }
  add(mergeGeometries(lines), new THREE.MeshBasicMaterial({ color: '#f2f2ee', transparent: true, opacity: 0.85 }), false);
  // The tunnel at halfway: a telescopic canopy out to the touchline.
  const tunnel = new THREE.CylinderGeometry(1.5, 1.5, 3.8, 18, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0.6, 38.1);
  add(tunnel, new THREE.MeshStandardMaterial({ color: night ? '#0e5a30' : '#20262e', roughness: 0.55, side: THREE.DoubleSide }));
  const ribs = [];
  for (let k = 0; k < 4; k++) ribs.push(new THREE.TorusGeometry(1.52, 0.04, 6, 18, Math.PI).translate(0, 0.6, 36.3 + k * 1.2));
  add(mergeGeometries(ribs), frame);
  // The fourth official between the dugouts, by the board.
  crew.push({ at: [0, 0.02, 35.2], yaw: Math.PI, follow: true, who: { shirt: '#1a1a1c', pants: '#1a1a1c' } });
  add(new THREE.BoxGeometry(0.9, 0.75, 0.5).translate(1.2, 0.38, 35.9), backMat);
  // Photographers kneel along the goal lines either side of the goal, in their bibs.
  for (const sx of [-1, 1]) for (const zz of [-22, -18, -14, -10, 10, 14, 18, 22]) {
    crew.push({ at: [sx * 54.6, 0.32, zz + (zz > 0 ? 1 : -1) * 0.4 * Math.sin(zz)], yaw: sx > 0 ? -Math.PI / 2 : Math.PI / 2, who: { shirt: '#ff7a1a', pants: '#202226', seated: true, cap: zz % 8 ? null : '#111' } });
  }
  // Stewards in hi-vis round the front of the stands, facing the crowd.
  for (let i = 0; i < 28; i++) {
    const t = (i + 0.5) / 28 * Math.PI * 2;
    const [x, z] = superPoint(t, 56.6, 38.9, 0.42);
    if (Math.abs(x) < 16 && z > 0) continue;  // the dugouts and the tunnel
    crew.push({ at: [x, 0.02, z], yaw: Math.atan2(x, z), who: { shirt: '#d7f52a', pants: '#1c1f24' } });
  }
  // TV cameras at the corners and at halfway on the far side, each with its operator.
  const camMat = mats.matteBlack();
  for (const [x, z] of [[54.5, -30], [-54.5, -30], [54.5, 30], [-54.5, 30], [0, -36.3], [-24, -36.3], [24, -36.3]]) {
    const cam = add(tvCameraGeo(), camMat);
    const yaw = Math.atan2(-x, -z) + Math.PI;
    cam.position.set(x, 0, z);
    cam.rotation.y = yaw;
    const l = Math.hypot(x, z);
    crew.push({ at: [x + x / l * 0.7, 0.02, z + z / l * 0.7], yaw: Math.atan2(-x, -z), who: { shirt: '#22252b', pants: '#22252b' } });
  }
  ctx.onTick(t => flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 2.3 + i) * 0.35; }));
  return crew;
}

// The stadium's name for its LED boards: the real venue's, or the demo ground's.
const groundName = venue => (venue.place?.name || 'Gelora Samudra').toUpperCase();

// LED boards round the pitch, or along the part of it `range` gives (from, to in radians).
// They face the pitch; from the nearest stand one sees their plain black backs, not the
// words the wrong way round. Returns their texture, which the caller scrolls.
function pitchBoards(scene, words, accent, range = {}) {
  const tex = bandTexture(words, { bg: '#0a0a0c', fg: '#ffffff', accent });
  tex.repeat.set(10, 1);
  const geo = ribbon({ rx: 57.5, rz: 39.5, p: 0.42, y0: 0, y1: 0.95, uRepeat: 1, ...range });
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
  scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.8, side: THREE.BackSide })));
  return tex;
}

function lampGridTexture() {
  return canvasTex(256, 192, (g, w, h) => {
    g.fillStyle = '#4a4b4f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) {
      const grd = g.createRadialGradient(16 + i * 32, 16 + j * 32, 0, 16 + i * 32, 16 + j * 32, 14);
      grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.6, '#fff6dc'); grd.addColorStop(1, '#4a4b4f');
      g.fillStyle = grd; g.fillRect(i * 32, j * 32, 32, 32);
    }
  });
}

// Scoreboard artwork for the big screens.
function scoreTexture(brand) {
  // A stadium screen's score strip: the clock, each side's name on its colour, the score.
  return textTexture(1024, 400, (g, w, h) => {
    g.fillStyle = '#07090c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0e7a3f'; g.fillRect(70, 120, 330, 110);
    g.fillStyle = '#f2f2f0'; g.fillRect(624, 120, 330, 110);
    g.fillStyle = '#16181d'; g.fillRect(400, 120, 224, 110);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 54px "Urbanist", Arial, sans-serif';
    g.fillStyle = '#ffffff'; g.fillText(brand.home, 235, 176);
    g.fillStyle = '#111317'; g.fillText(brand.away, 789, 176);
    g.fillStyle = '#ffffff'; g.font = '800 72px "Urbanist", Arial, sans-serif'; g.fillText('1 – 0', 512, 178);
    g.font = '600 44px Arial'; g.fillStyle = '#ffd84a'; g.fillText("34:12", 512, 300);
  });
}

// Pitch-side boards, tiers, facade, roof, floodlights and the end screens.
function standsAndRoof(ctx, venue, brand, show, night = false) {
  const { scene } = ctx;
  const ground = groundName(venue);
  const adTex = pitchBoards(scene, show ? brand.band : [brand.home, 'NUSANTARA AIR', 'KOPI SENJA', 'BANK SAMUDRA', ground], show ? '#ec5446' : night ? '#19d27a' : '#e21e35');

  const concrete = new THREE.MeshStandardMaterial({ color: night ? '#6a6d72' : '#a5a49f', map: grime(), roughness: 0.95, side: THREE.DoubleSide });
  scene.add(new THREE.Mesh(ribbon({ rx: 60.6, rz: 42.6, p: 0.5, y0: 0, y1: 1.6 }), concrete));
  scene.add(new THREE.Mesh(loft({ rx: 72.6, rz: 54.6, p: 0.5, y: 7.1 }, { rx: 76.2, rz: 58.2, p: 0.5, y: 7.1 }), concrete));
  // By night the wall under each upper tier is a row of lit hospitality boxes.
  const boxes = night ? new THREE.MeshBasicMaterial({ map: boxWindows(), toneMapped: false, side: THREE.DoubleSide }) : null;
  for (const [f, t] of venue.uppers) {
    const arc = { from: f * Math.PI / 180, to: t * Math.PI / 180 };
    if (boxes) {
      const g = ribbon({ rx: 75.6, rz: 57.6, p: 0.5, y0: 7.1, y1: 9.6, uRepeat: 1, ...arc });
      const m = boxes.clone(); m.map = boxes.map.clone(); m.map.repeat.set(Math.round((t - f) / 3.2), 1); m.map.needsUpdate = true;
      scene.add(new THREE.Mesh(g, m));
    } else scene.add(new THREE.Mesh(ribbon({ rx: 75.6, rz: 57.6, p: 0.5, y0: 7.1, y1: 9.6, ...arc }), concrete));
    scene.add(new THREE.Mesh(ribbon({ rx: 75.55, rz: 57.55, p: 0.5, y0: 9.6, y1: 10.4, ...arc }), mats.glass()));
  }
  // Outer facade, cantilever roof with ribs, red LED fascia (as in the stadium reference).
  const facade = new THREE.Mesh(ribbon({ rx: 88, rz: 70, p: 0.5, y0: 0, y1: 25, uRepeat: 90 }), new THREE.MeshStandardMaterial({ color: night ? '#2a2e35' : '#d9dadc', roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide }));
  facade.castShadow = true;
  scene.add(facade);
  const roofMat = new THREE.MeshStandardMaterial({ color: night ? '#9a8e7c' : '#e9eaec', roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide });
  if (show) showWash(ctx, [[roofMat, 0.3], [concrete, 0.24]]);
  const roof = new THREE.Mesh(loft({ rx: 70, rz: 52, p: 0.5, y: 30.5 }, { rx: 90, rz: 72, p: 0.5, y: 25 }), roofMat);
  roof.castShadow = true;
  scene.add(roof);
  const ribs = [];
  for (let i = 0; i < 72; i++) {
    const t = (i / 72) * Math.PI * 2;
    const [x0, z0] = superPoint(t, 70, 52, 0.5), [x1, z1] = superPoint(t, 90, 72, 0.5);
    const len = Math.hypot(x1 - x0, z1 - z0, 5.5);
    ribs.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, len, yaw: Math.atan2(x1 - x0, z1 - z0) });
  }
  const ribMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 1.2, 1), mats.steel(), ribs.length);
  const o3 = new THREE.Object3D();
  ribs.forEach((r, i) => {
    o3.position.set(r.x, 27.1, r.z); o3.rotation.set(0, r.yaw, 0); o3.rotateX(-Math.atan2(5.5, Math.hypot(20, 20)) * 0.8);
    o3.scale.set(1, 1, r.len); o3.updateMatrix(); ribMesh.setMatrixAt(i, o3.matrix);
  });
  scene.add(ribMesh);
  const fasciaTex = show
    ? bandTexture(brand.band, { bg: '#0b0b0d', fg: '#ffffff', accent: '#ec5446' })
    : bandTexture([ground, brand.home, 'MATCHDAY', 'WELCOME'], night ? { bg: '#0b6b3a', fg: '#eafff2', accent: '#7dffb8' } : { bg: '#c8102e', fg: '#ffffff', accent: '#ffe1e5' });
  fasciaTex.repeat.set(8, 1);
  const fascia = new THREE.Mesh(ribbon({ rx: 70, rz: 52, p: 0.5, y0: 28.9, y1: 30.6, uRepeat: 1 }), new THREE.MeshBasicMaterial({ map: fasciaTex, toneMapped: false, side: THREE.DoubleSide }));
  scene.add(fascia);
  ctx.cutaway(roof); ctx.cutaway(ribMesh); ctx.cutaway(fascia); ctx.cutaway(facade);

  // Floodlight masts with lamp grids.
  const lampGrid = lampGridTexture();
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const mx = sx * 84, mz = sz * 66;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.4, 50, 14), new THREE.MeshStandardMaterial({ color: '#eceef0', roughness: 0.5 }));
    mast.position.set(mx, 25, mz);
    mast.castShadow = true;
    scene.add(mast);
    const head = new THREE.Group();
    head.add(new THREE.Mesh(new THREE.BoxGeometry(10, 7.5, 1.2), new THREE.MeshStandardMaterial({ color: '#8a4b25', roughness: 0.6 })));
    const lamps = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 7), new THREE.MeshBasicMaterial({ map: lampGrid, toneMapped: false }));
    lamps.position.z = 0.62;
    head.add(lamps);
    head.position.set(mx, 52, mz);
    head.lookAt(0, 0, 0);
    scene.add(head);
  }
  // Big screens at both ends: the score, or the show's poster at a concert.
  const score = show ? screenArt(brand, venue)(22 / 8.6) : scoreTexture(brand);
  for (const sx of [-1, 1]) {
    if (show === 'end' && sx < 0) continue;   // behind the stage
    const m = show ? screenMaterial({ a: '#0e1018', b: '#7a4a35', c: '#ffd9b0', tex: score, pixel: 80 }) : screenMaterial({ a: '#040506', b: '#0a0d12', c: '#1b2430', tex: score, pixel: 110 });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(22, 8.6), m);
    s.position.set(sx * 82, 26, 0);
    s.rotation.y = -sx * Math.PI / 2;
    // The screen's housing, a black frame round it.
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.6, 23), mats.matteBlack());
    box.position.set(sx * 82.5, 26, 0);
    scene.add(s, box);
    ctx.onTick(t => { m.uniforms.uTime.value = t; });
  }

  ctx.onTick((t, dt) => {
    adTex.offset.x = (adTex.offset.x + dt * 0.02) % 1;
    fasciaTex.offset.x = (fasciaTex.offset.x - dt * 0.006) % 1;
  });
}

// ------------------------------------------------------------------ Stadion Madya GBK

// A running track's outline at radius r (two straights and two bends), as points (x, z)
// going round once.
function trackLoop(half, r, segs) {
  const pts = [];
  for (let i = 0; i <= segs; i++) { const a = -Math.PI / 2 + (Math.PI * i) / segs; pts.push([half + r * Math.cos(a), r * Math.sin(a)]); }
  for (let i = 0; i <= segs; i++) { const a = Math.PI / 2 + (Math.PI * i) / segs; pts.push([-half + r * Math.cos(a), r * Math.sin(a)]); }
  return pts;
}
// The flat band between two track outlines, facing up.
function trackRing(half, r0, r1, segs = 48) {
  const a = trackLoop(half, r0, segs), b = trackLoop(half, r1, segs), n = a.length, pos = [], idx = [];
  for (let i = 0; i < n; i++) pos.push(a[i][0], 0, a[i][1], b[i][0], 0, b[i][1]);
  for (let i = 0; i < n; i++) { const k = i * 2, l = ((i + 1) % n) * 2; idx.push(k, l, k + 1, k + 1, l, l + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// The ground inside a track outline, facing up.
function trackDisc(half, r, segs = 48) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(trackLoop(half, r, segs).map(([x, z]) => new THREE.Vector2(x, -z))));
  g.rotateX(-Math.PI / 2);
  return g;
}

// A solid of constant section along x, from x0 to x1: `pts` are [z, y] corners in order.
function prismX(pts, x0, x1) {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  g.translate(x0, 0, 0);
  return g;
}

// A floodlight tower: a lattice mast and a head of lamps turned to the field.
function floodTower(scene, x, z, h, look = [0, 0, 0]) {
  const mast = new THREE.Mesh(trussGeometry(h, 1.1), mats.steel());
  mast.rotation.z = Math.PI / 2;
  mast.position.set(x, h / 2, z);
  scene.add(mast);
  const head = new THREE.Group();
  head.add(new THREE.Mesh(new THREE.BoxGeometry(9, 6, 1), mats.blackMetal()));
  const lamps = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 5.6), new THREE.MeshBasicMaterial({ map: lampGridTexture(), toneMapped: false }));
  lamps.position.z = 0.52;
  head.add(lamps);
  head.position.set(x, h + 2, z);
  head.lookAt(...look);
  scene.add(head);
  return [mast, head];
}

// Stadion Madya: the red track and its lane lines round the field, the two grandstands on
// the straights (a stepped concrete raker, a back wall, and a flat roof hung from a row of
// raked steel masts), the covered walkway round the north bend that joins them, and four
// floodlight towers. https://en.wikipedia.org/wiki/Gelora_Bung_Karno_Madya_Stadium
function madyaStadium(ctx, venue, brand, show) {
  const { scene } = ctx, M = MADYA, half = M.straight / 2;
  const outer = M.bend + M.lanes * M.lane;
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); scene.add(m); return m; };

  // Track, lane lines, the infield and the apron round it; at a concert one floor over them all.
  if (show) add(trackDisc(half, outer + 6.5), fieldCover(ctx, 4));
  else {
  add(trackRing(half, outer, outer + 6.5), below(new THREE.MeshStandardMaterial({ color: show ? '#4a4b4f' : '#8d8c86', map: grime(), roughness: 1 }), 4));
  add(trackRing(half, M.bend, outer), below(new THREE.MeshStandardMaterial({ color: '#b04a35', roughness: 0.92 }), 3)).position.y = 0.01;
  const lines = [];
  for (let k = 0; k <= M.lanes; k++) {
    const r = M.bend + k * M.lane;
    lines.push(trackRing(half, r - 0.03, r + 0.03, 32));
  }
  add(mergeGeometries(lines), below(new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: 0.9 }), 2)).position.y = 0.02;
  add(trackDisc(half, M.bend), below(new THREE.MeshStandardMaterial({ color: '#4d7f3a', roughness: 1 }), 4)).position.y = 0.005;
  }

  // The grandstands. Rows run from the front row back; the raker sits just under the seats.
  const concrete = new THREE.MeshStandardMaterial({ color: '#b3b2ac', map: grime(), roughness: 0.95 });
  const white = new THREE.MeshStandardMaterial({ color: '#e8e9eb', roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide });
  const under = new THREE.MeshStandardMaterial({ color: '#5d6066', roughness: 0.8, side: THREE.DoubleSide });
  if (show) showWash(ctx, [[concrete, 0.24], [white, 0.2], [under, 0.6]]);
  const len = M.blocks * (M.blockSeats * M.spacing + M.aisle) + 3, x0 = -len / 2, x1 = len / 2;
  const front = M.standFront - M.rowDepth / 2, back = M.standFront + (M.rows - 0.5) * M.rowDepth;
  const top = M.baseY + (M.rows - 1) * M.rise;
  const roofs = [];
  for (const sz of [1, -1]) {
    const z = v => sz * v;
    const raker = [[front - 0.3, 0], [front - 0.3, 1.25], [front, M.baseY - 0.42], [back, top - 0.42], [back + 0.6, top + 1.1], [back + 0.6, 0]];
    // Solid, and casting its shadow: the seats' own shadows would show through it.
    add(prismX(sz > 0 ? raker : raker.map(([a, b]) => [-a, b]).reverse(), x0, x1), concrete).castShadow = true;
    // Back wall with its windows, and the concourse block under the stand.
    add(box(len, 3.2, 0.4, 0, top + 2.6, z(back + 0.8)), white);
    add(box(len, top - 0.4, 6, 0, (top - 0.4) / 2, z(back + 3.6)), under).castShadow = true;
    // The roof: a flat plate from behind the back wall to just past the front row, hung
    // from raked masts along the back.
    const roofBack = back + 4, roofFront = front - 2.5, yBack = top + 9.5, yFront = top + 8.2;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(len + 4, 0.35, roofBack - roofFront), white);
    plate.position.set(0, (yBack + yFront) / 2, z((roofBack + roofFront) / 2));
    plate.rotation.x = sz * Math.atan2(yBack - yFront, roofBack - roofFront);
    plate.castShadow = true;
    scene.add(plate);
    const masts = [], ties = [];
    for (let i = 0; i <= 15; i++) {
      const x = x0 - 1 + i * (len + 2) / 15;
      masts.push(box(0.5, yBack + 6, 0.5, x, (yBack + 6) / 2, z(roofBack - 0.6)));
      // A tie from the mast head down to the roof's front edge.
      const a = new THREE.Vector3(x, yBack + 6, z(roofBack - 0.6)), b = new THREE.Vector3(x, yFront + 0.3, z(roofFront + 0.6));
      const g = new THREE.BoxGeometry(0.22, 0.22, a.distanceTo(b));
      const o = new THREE.Object3D();
      o.position.copy(a).add(b).multiplyScalar(0.5);
      o.lookAt(b);
      o.updateMatrix();
      g.applyMatrix4(o.matrix);
      ties.push(g);
    }
    const steel = add(mergeGeometries([...masts, ...ties]), mats.steel());
    roofs.push(plate, steel);
  }

  // The covered walkway round the north bend, joining the two stands.
  const walkR = outer + 9, bend = { from: -Math.PI / 2, to: Math.PI / 2 };
  const arcGeo = (r, h, y) => {
    const g = new THREE.CylinderGeometry(r, r, h, 48, 1, true, Math.PI / 2 + bend.from, bend.to - bend.from);
    g.translate(half, y, 0);
    return g;
  };
  add(arcGeo(walkR + 4, 4.2, 2.1), white);
  add(arcGeo(walkR, 1.1, 0.55), concrete);
  const walkRoof = new THREE.RingGeometry(walkR - 0.5, walkR + 4.4, 48, 1, bend.from, bend.to - bend.from);
  walkRoof.rotateX(-Math.PI / 2);
  walkRoof.translate(half, 4.3, 0);
  roofs.push(add(walkRoof, white));

  // Floodlight towers by the four corners.
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    roofs.push(...floodTower(scene, sx * (half + 26), sz * (back + 9), 44, [sx * 12, 0, sz * 6]));
  }

  // LED boards on the fronts of the stands: the show's name, or the stadium's.
  const words = show ? brand.band : [groundName(venue), 'GELORA BUNG KARNO', 'JAKARTA'];
  const tex = bandTexture(words, { bg: themeOf(venue).bandBg || '#0a0a0c', fg: '#ffffff', accent: themeOf(venue).band });
  tex.repeat.set(5, 1);
  for (const sz of [1, -1]) {
    const board = add(new THREE.PlaneGeometry(len - 4, 0.9), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    board.position.set(0, 0.75, sz * (front - 0.33));
    board.rotation.y = sz > 0 ? Math.PI : 0;   // facing the field
  }
  roofs.forEach(m => ctx.cutaway(m));
  ctx.onTick((t, dt) => { tex.offset.x = (tex.offset.x + dt * 0.02) % 1; });
}

// ------------------------------------------------------------------ Gelora Bung Karno Main Stadium

// A flat ellipse (or superellipse) on the ground.
function ellipseDisc(rx, rz, p = 1, segs = 180) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const [x, z] = superPoint((i / segs) * Math.PI * 2, rx, rz, p);
    pts.push(new THREE.Vector2(x, -z));
  }
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts));
  g.rotateX(-Math.PI / 2);
  return g;
}

// A sloping strip between two rings, each with its own stretch of angles.
function slopeStrip(a, ya, a0, a1, b, yb, b0, b1, segs = 40) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs, [x0, z0] = superPoint(a0 + (a1 - a0) * f, a.rx, a.rz, a.p), [x1, z1] = superPoint(b0 + (b1 - b0) * f, b.rx, b.rz, b.p);
    pos.push(x0, ya, z0, x1, yb, z1);
    uv.push(f * 10, 0, f * 10, 1);
    if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// GBK's vehicle gates, after photos of the stadium: a cut in the front half of the lower
// tier with sloping walls and a rail up both sides, a coloured beam with a rail across its back,
// and the road running on under the stand and out through the back wall of the galleries. Built once across
// local x with +z the way out, and drawn at each gate.
function gbkGates(ctx, gates, { gh, gd, way, clear, out, top, concrete, shade, white }) {
  const end = out + 0.4, beamTop = top(gd) + 0.25;
  const walls = [], dark = [], rails = [];
  for (const s of [-1, 1]) {
    // The side of the cut, its top following the rows, and the rail on it.
    const shape = new THREE.Shape([[-0.4, 0], [gd, 0], [gd, top(gd)], [-0.4, top(-0.4)]].map(([a, b]) => new THREE.Vector2(a, b)));
    const side = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false });
    side.rotateY(-Math.PI / 2);
    side.translate(s > 0 ? gh + 0.3 : -gh, 0, 0);
    walls.push(side);
    const run = Math.hypot(gd, top(gd) - top(0)), rx = -Math.atan2(top(gd) - top(0), gd), my = (top(0) + top(gd)) / 2;
    for (const h of [0.55, 1.05]) rails.push(box(0.06, 0.06, run, s * (gh + 0.15), my + h, gd / 2, rx));
    for (let k = 0; k <= 8; k++) rails.push(box(0.06, 1.05, 0.06, s * (gh + 0.15), top(gd * k / 8) + 0.52, gd * k / 8));
    // Beside the passage at the back of the cut, and the passage's own walls.
    walls.push(box(gh - way, clear, 0.35, s * (gh + way) / 2, clear / 2, gd));
    dark.push(box(0.3, clear, end - gd, s * (way + 0.15), clear / 2, (gd + end) / 2));
  }
  dark.push(box(way * 2 + 0.6, 0.25, end - gd, 0, clear + 0.12, (gd + end) / 2));
  for (const h of [0.55, 1.05]) rails.push(box(gh * 2, 0.06, 0.06, 0, beamTop + h, gd));
  for (let k = 0; k <= 8; k++) rails.push(box(0.06, 1.05, 0.06, gh * (k / 4 - 1), beamTop + 0.52, gd));
  const beam = box(gh * 2, beamTop - clear, 0.5, 0, (beamTop + clear) / 2, gd - 0.1);
  // Outside, the road narrows to pass between two pairs of columns.
  const road = mergeGeometries([box(way * 2, 0.03, end, 0, 0.03, end / 2), box(5.6, 0.03, 22, 0, 0.03, end + 11)]);
  const plain = list => mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }));
  const o = new THREE.Object3D();
  for (const [geo, mat] of [
    [plain(walls), concrete], [plain(dark), shade], [plain(rails), white],
    [road, new THREE.MeshStandardMaterial({ color: '#4a4b4e', roughness: 0.95 })],
  ]) {
    const mesh = new THREE.InstancedMesh(geo, mat, gates.length);
    gates.forEach((q, i) => {
      o.position.set(q.x, 0, q.z);
      o.rotation.set(0, Math.atan2(q.nx, q.nz), 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.computeBoundingSphere();
    ctx.scene.add(mesh);
  }
  // Each beam in its gate's colour, still told apart with the house lights out.
  for (const q of gates) {
    const mat = new THREE.MeshStandardMaterial({ color: q.color, roughness: 0.6, emissive: q.color, emissiveIntensity: 0 });
    ctx.mood(mat, 'emissiveIntensity', 0, 0.35);
    const mesh = new THREE.Mesh(beam, mat);
    mesh.position.set(q.x, 0, q.z);
    mesh.rotation.y = Math.atan2(q.nx, q.nz);
    ctx.scene.add(mesh);
  }
}

// Jakarta's towers round GBK, over the far roof in fans' photos: most of them on the Sudirman
// and SCBD side (round +z and -x here, as the photos from zone 10 and CAT 3 face), fewer and
// lower the other way.
function citySkyline() {
  let seed = 23;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const boxes = [], cols = [];
  const col = new THREE.Color();
  for (let i = 0; i < 320; i++) {
    const t = rnd() * Math.PI * 2, dense = Math.max(0, Math.cos((t - 2.3) * 0.9));
    if (rnd() > 0.2 + 0.8 * dense) continue;
    const r = 950 + rnd() * 600, h = 20 + rnd() * (30 + 190 * dense * dense), w = 18 + rnd() * 30, d = 18 + rnd() * 30;
    boxes.push(new THREE.BoxGeometry(w, h, d).rotateY(rnd() * Math.PI).translate(Math.cos(t) * r, h / 2 - 2, Math.sin(t) * r));
    col.setHSL(0.58 + rnd() * 0.04, 0.06 + rnd() * 0.08, 0.14 + rnd() * 0.16);
    cols.push(col.clone());
  }
  const g = mergeGeometries(boxes.map((b, k) => {
    const q = b.toNonIndexed(), c = new Float32Array(q.attributes.position.count * 3);
    for (let j = 0; j < c.length; j += 3) { c[j] = cols[k].r; c[j + 1] = cols[k].g; c[j + 2] = cols[k].b; }
    q.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return q;
  }));
  // Clear of the fog, which is the stadium's own haze; the lights still dim them at night.
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1, fog: false }));
}

// GBK from its measured plan (layouts.js GBK, venue.gbk): the red running track round the field
// and its apron out to the stands; the lower tier rising from a low wall; the upper tier over
// the back of it, its white front lit with the show's name and the concourse wall under it; the
// stadium's outer wall; the 96 pairs of columns round the outside; and the ring roof (the "temu
// gelang") on its 96 ribs, 66 m deep and open over the field, its space frame reaching on past
// the sheeting. Every ring is an ellipse at a distance out from the lower tier's front row, as
// the seats are.
function gbkStadium(ctx, venue, brand, show) {
  const { scene } = ctx, G = venue.gbk, { lower, upper, roof, track, p } = G, theme = themeOf(venue);
  scene.add(citySkyline());
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); scene.add(m); return m; };
  const ring = off => ({ rx: lower.rx0 + off, rz: lower.rz0 + off, p });
  const band = (off, y0, y1, mat, uRepeat) => add(ribbon({ ...ring(off), y0, y1, ...(uRepeat ? { uRepeat } : {}) }), mat);
  const slab = (o0, y0, o1, y1, mat) => add(loft({ ...ring(o0), y: y0 }, { ...ring(o1), y: y1 }), mat);
  // Each tier's front and back edges (out from the lower front row) and the height of its last row.
  const up0 = upper.rx0 - lower.rx0;
  const lf = -lower.gap / 2, lb = (lower.rows - 0.5) * lower.gap, lt = lower.baseY + (lower.rows - 1) * lower.rise;
  // The upper tier's rows: how far out and how high each stands, with its cross aisle (`walk`).
  const W = upper.walk, uOff = i => up0 + i * upper.gap + (W && i >= W.after ? W.deep : 0);
  const uY = i => upper.baseY + i * upper.rise + (W && i >= W.after ? W.up : 0);
  const uf = up0 - upper.gap / 2, ub = uOff(upper.rows - 1) + upper.gap / 2, ut = uY(upper.rows - 1);
  const soffit = 2.4;
  // The back wall of the open galleries outside, under the upper tier.
  const wall = ub - 7;
  // The gates (layouts.js GBK_GATES), and the ring at a distance out with
  // the gates left open, `half` metres either side of each: the angles of the stretches between.
  const { half: gh, depth: gd, way, clear } = G.gate;
  const gates = GBK_GATES.map(q => ({ ...q, t: Math.atan2(q.z / lower.rz0, q.x / lower.rx0) })).sort((a, b) => a.t - b.t);
  const between = (off, half) => {
    const { rx, rz } = ring(off);
    // Where the gate's side, u metres along the row, crosses the ring.
    const cross = (q, u) => {
      let t = Math.atan2(q.z / rz, q.x / rx);
      for (let k = 0; k < 12; k++) {
        const x = rx * Math.cos(t), z = rz * Math.sin(t);
        const miss = u - ((z - q.z) * q.nx - (x - q.x) * q.nz);
        t += miss / (rz * Math.cos(t) * q.nx + rx * Math.sin(t) * q.nz);
      }
      return t;
    };
    return gates.map((q, k) => {
      const n = gates[(k + 1) % gates.length];
      return [cross(q, half), cross(n, -half) + (k === gates.length - 1 ? Math.PI * 2 : 0)];
    });
  };
  const openBand = (off, y0, y1, mat, half, uRepeat = 24) => between(off, half).forEach(([from, to]) =>
    add(ribbon({ ...ring(off), y0, y1, from, to, segs: 48, uRepeat: uRepeat * (to - from) / (Math.PI * 2) }), mat));
  // Height of the upper tier's underside at a distance out.
  const underAt = off => upper.baseY - soffit + (off - uf) / (ub - uf) * (ut - upper.baseY);

  const concrete = new THREE.MeshStandardMaterial({ color: '#a9a8a3', map: grime(), roughness: 0.95, side: THREE.DoubleSide });
  const shade = new THREE.MeshStandardMaterial({ color: '#6f706f', map: grime(), roughness: 0.95, side: THREE.DoubleSide });
  const white = new THREE.MeshStandardMaterial({ color: '#e9eaec', roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide });

  // The field: the apron and the track, the infield grass. At a concert the apron is the floor
  // covering, laid over the whole field, and the track and grass are not drawn.
  const apron = add(ellipseDisc(lower.rx0 + lf, lower.rz0 + lf, p), show ? fieldCover(ctx, 4) : below(new THREE.MeshStandardMaterial({ color: '#8f3f31', map: grime(), roughness: 0.95 }), 4));
  apron.position.y = 0.004;
  if (!show) add(trackRing(track.half, track.r0, track.r1), below(new THREE.MeshStandardMaterial({ color: '#b04a35', roughness: 0.92 }), 3)).position.y = 0.01;
  // Between the track and each long stand, a ditch sunk 2 m with a white rail on the field's side
  // and a bridge in the middle, after photos: cut through the apron and the ground under it.
  const ditch = [], ditchRail = [], cuts = [];
  for (const m of [-Math.PI / 2, Math.PI / 2]) for (const [a, b] of [[-0.6, -0.035], [0.035, 0.6]]) {
    const from = m + a, to = m + b, segs = 24, D0 = -3.7, D1 = -0.75, edge = [];
    const at = (off, k) => superPoint(from + (to - from) * k / segs, ring(off).rx, ring(off).rz, p);
    for (let k = 0; k <= segs; k++) edge.push(at(D0, k));
    for (let k = segs; k >= 0; k--) edge.push(at(D1, k));
    cuts.push(edge);
    ditch.push(loft({ ...ring(D0), y: -2, from, to }, { ...ring(D1), y: -2 }, segs));
    for (const off of [D0, D1]) ditch.push(ribbon({ ...ring(off), y0: -2, y1: 0.004, from, to, segs }));
    for (const k of [0, segs]) {
      const [x0, z0] = at(D0, k), [x1, z1] = at(D1, k), g = new THREE.PlaneGeometry(1, 1), v = [x0, 0, z0, x1, 0, z1, x0, -2, z0, x1, -2, z1];
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
      ditch.push(g);
    }
    for (const y of [0.55, 1.05]) ditchRail.push(ribbon({ ...ring(D0 - 0.15), y0: y - 0.03, y1: y + 0.03, from, to, segs }));
    for (let k = 0; k <= segs; k++) { const [x, z] = at(D0 - 0.15, k); ditchRail.push(box(0.06, 1.05, 0.06, x, 0.52, z)); }
  }
  const holed = pts => {
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    shape.holes = cuts.map(c => new THREE.Path(c.map(([x, z]) => new THREE.Vector2(x, -z))));
    return new THREE.ShapeGeometry(shape);
  };
  const rim = Array.from({ length: 180 }, (_, i) => superPoint(i / 90 * Math.PI, lower.rx0 + lf, lower.rz0 + lf, p));
  apron.geometry.dispose(); apron.geometry = holed(rim).rotateX(-Math.PI / 2);
  if (ctx.ground) {
    const g = holed([[-700, -700], [700, -700], [700, 700], [-700, 700]]), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1400 + 0.5, uv.getY(i) / 1400 + 0.5);
    ctx.ground.geometry.dispose(); ctx.ground.geometry = g;
  }
  const flat = g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; };
  add(mergeGeometries(ditch.map(flat)), concrete);
  add(mergeGeometries(ditchRail.map(flat)), white);
  if (!show) {
    const lines = [];
    for (let k = 0; k <= 8; k++) { const r = track.r0 + k * (track.r1 - track.r0) / 8; lines.push(trackRing(track.half, r - 0.03, r + 0.03, 32)); }
    add(mergeGeometries(lines), below(new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: 0.9 }), 2)).position.y = 0.02;
    add(trackDisc(track.half, track.r0), below(new THREE.MeshStandardMaterial({ color: '#4d7f3a', roughness: 1 }), 3)).position.y = 0.006;
  }

  // The lower tier: the wall at its front with an LED band, and the raker its treads stand on.
  openBand(lf - 0.06, 0, lower.baseY + 0.7, white, gh);
  const words = show ? brand.band : [groundName(venue), 'GELORA BUNG KARNO', 'JAKARTA'];
  const tex = bandTexture(words, { bg: theme.bandBg || '#0b0b0d', fg: '#ffffff', accent: theme.band });
  tex.repeat.set(14, 1);
  const led = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });   // facing the field
  openBand(lf - 0.12, 0.35, 1.25, led, gh, 1);
  // The raker: whole behind the gates' beams, and in stretches between the gates in front.
  const rakeAt = off => lower.baseY - 0.9 + (off - lf) / (lb - lf) * (lt - lower.baseY);
  slab(gd, rakeAt(gd), lb, lt - 0.9, concrete).castShadow = true;
  const STRIPS = 4;   // a gate's sides are straight, the rows round: short strips keep to both
  const rake = [];
  for (let k = 0; k < STRIPS; k++) {
    const o0 = lf + (gd - lf) * k / STRIPS, o1 = lf + (gd - lf) * (k + 1) / STRIPS;
    const a = between(o0, gh), b = between(o1, gh);
    a.forEach(([f0, t0], n) => rake.push(slopeStrip(ring(o0), rakeAt(o0), f0, t0, ring(o1), rakeAt(o1), ...b[n])));
  }
  add(mergeGeometries(rake), concrete);
  // Stands nobody sells (behind an end stage, straight opposite it): black covers over the rows,
  // the gates in them left open.
  if (venue.closed) {
    const cover = new THREE.MeshStandardMaterial({ color: '#121315', roughness: 0.92, side: THREE.DoubleSide });
    const [low, high] = venue.closed, sheets = [], at = off => rakeAt(off) + 0.95, TAU = Math.PI * 2;
    const both = ([a0, a1], c0, c1) => [-TAU, 0, TAU].map(d => [Math.max(a0, c0 + d), Math.min(a1, c1 + d)]).filter(([a, b]) => b - a > 0.004);
    for (const [c0, c1] of low) {
      sheets.push(slopeStrip(ring(gd), at(gd), c0, c1, ring(lb), at(lb), c0, c1));
      for (let k = 0; k < STRIPS; k++) {
        const o0 = lf + (gd - lf) * k / STRIPS, o1 = lf + (gd - lf) * (k + 1) / STRIPS, a = between(o0, gh), b = between(o1, gh);
        a.forEach((r, n) => { const f = both(r, c0, c1), g = both(b[n], c0, c1); f.forEach((q, i) => g[i] && sheets.push(slopeStrip(ring(o0), at(o0), ...q, ring(o1), at(o1), ...g[i]))); });
      }
    }
    for (const [c0, c1] of high) sheets.push(slopeStrip(ring(uf), upper.baseY + 0.05, c0, c1, ring(ub), ut + 0.05, c0, c1));
    add(mergeGeometries(sheets), cover);
  }
  gbkGates(ctx, gates, { gh, gd, way, clear, out: wall, top: off => rakeAt(off) + 0.95, concrete, shade, white });
  // Behind its last row, the wall up to the upper tier's underside, where the concourse is.
  band(lb + 0.05, lt - 0.9, underAt(lb) + 0.05, shade);

  // The upper tier: its raker, the underside seen from the lower tier, its white front with the
  // show's name along it, and the wall behind its last row.
  if (W) {
    // The walkway along the tier's front (`walk`), a step down from row 1, then the rows; at its
    // front edge a low wall and on it a mesh fence on posts with a rail at top and bottom, as
    // fans' photos from CAT 3 show.
    // Row 1's tread is at baseY; the walkway a step under it.
    const w1 = uOff(0) - upper.gap / 2, floor = upper.baseY - 0.4, wallTop = floor + 0.35, rail = 0.75;
    slab(uf, floor, w1, floor, concrete).castShadow = true;
    slab(w1, upper.baseY - 0.9, ub, ut - 0.9, concrete).castShadow = true;
    slab(uf - 0.15, wallTop, uf + 0.1, wallTop, white);
    band(uf + 0.1, floor, wallTop, white);
    const steelMat = new THREE.MeshStandardMaterial({ color: '#4a4d52', roughness: 0.55, metalness: 0.5, side: THREE.DoubleSide });
    const fo = uf - 0.02, mesh = canvasTex(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(70,72,78,0.9)'; g.lineWidth = 2;
      for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 8, 0); g.lineTo(i * 8, h); g.moveTo(0, i * 8); g.lineTo(w, i * 8); g.stroke(); }
    });
    mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping;
    const { rx, rz } = ring(fo), around = Math.PI * (3 * (rx + rz) - Math.sqrt((3 * rx + rz) * (rx + 3 * rz)));
    mesh.repeat.set(Math.round(around / 0.5), 2);
    add(ribbon({ ...ring(fo), y0: wallTop + 0.05, y1: wallTop + rail, segs: 360, uRepeat: 1 }), new THREE.MeshStandardMaterial({ map: mesh, color: '#9a9ea6', transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, roughness: 0.8 }));
    const tube = (y, h) => ribbon({ ...ring(fo), y0: y - h / 2, y1: y + h / 2, segs: 360 });
    const posts = [], n = Math.round(around / 3);
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2, [x, z] = superPoint(t, rx, rz, p);
      posts.push(new THREE.BoxGeometry(0.08, rail, 0.08).translate(x, wallTop + rail / 2, z));
    }
    add(mergeGeometries([tube(wallTop + rail, 0.08), tube(wallTop + 0.08, 0.06), ...posts].map(g => g.index ? g.toNonIndexed() : g)), steelMat);
  } else slab(uf, upper.baseY - 0.9, ub, ut - 0.9, concrete).castShadow = true;
  slab(uf - 0.15, upper.baseY - soffit, ub + 0.1, ut - soffit, shade);
  // Its white front (up to the low wall under the fence, where there is one) and the LED band on it.
  const frontTop = W ? upper.baseY - 0.05 : upper.baseY + 0.85, ledTop = W ? upper.baseY - 0.55 : upper.baseY - 0.95;
  band(uf - 0.15, upper.baseY - soffit - 0.05, frontTop, white);
  const tex2 = tex.clone(); tex2.repeat.set(16, 1); tex2.needsUpdate = true;
  band(uf - 0.22, ledTop - 0.95, ledTop, new THREE.MeshBasicMaterial({ map: tex2, toneMapped: false }), 1);
  band(ub + 0.05, ut - 0.9, ut + 2.4, concrete);
  // The outside, after photos: open galleries under the upper tier, each a floor with a white
  // edge and a rail, behind white piers that lean out from the ground to the top of the stand.
  const skinMat = new THREE.MeshStandardMaterial({ color: '#8d8b86', map: grime(), roughness: 0.9, side: THREE.DoubleSide });
  openBand(wall, 0, clear, skinMat, way, 120);
  band(wall, clear, underAt(wall), skinMat, 120).castShadow = true;
  const head = ut - soffit, edgeAt = y => ub - 4 + 4.1 * y / head;
  const galleries = [], edges = [];
  for (const y of [5.1, 10.7, 16.3]) {
    const e = ring(edgeAt(y));
    galleries.push(loft({ ...ring(wall), y }, { ...e, y }));
    edges.push(ribbon({ ...e, y0: y - 0.55, y1: y + 0.2 }), ribbon({ ...e, y0: y + 0.62, y1: y + 0.7 }), ribbon({ ...e, y0: y + 1.1, y1: y + 1.2 }));
  }
  edges.push(ribbon({ ...ring(ub + 0.14), y0: head - 0.9, y1: ut + 0.7 }));
  add(mergeGeometries(galleries), shade);
  add(mergeGeometries(edges), white);

  // The ring roof, its ribs and its inner edge.
  const [irx, irz] = roof.inner, [orx, orz] = roof.outer;
  const roofMat = new THREE.MeshStandardMaterial({ color: '#dcdedf', roughness: 0.6, metalness: 0.25, side: THREE.DoubleSide });
  const top = add(loft({ rx: irx, rz: irz, p, y: roof.innerY }, { rx: orx, rz: orz, p, y: roof.outerY }), roofMat);
  top.castShadow = true;
  const fascia = add(ribbon({ rx: irx, rz: irz, p, y0: roof.innerY - 1.6, y1: roof.innerY + 0.1 }), mats.blackMetal());
  // Seen from the stands, as in fans' photos: dark sheeting overhead and under it the space frame,
  // two layers of pale steel in triangles, the lower one set half a bay off, reaching on past the
  // sheeting (roof.frame) open to the sky, with a girder along its edge.
  const [frx, frz] = roof.frame || roof.inner, DEPTH = 2.6;
  const frameParts = [];
  // Dark sheeting over the frame's outer part too, which leaves its last bays open.
  frameParts.push(add(loft({ rx: frx + 5, rz: frz + 5, p, y: roof.innerY - 0.2 }, { rx: orx, rz: orz, p, y: roof.outerY - 0.2 }), new THREE.MeshStandardMaterial({ color: '#3a3d42', roughness: 0.8, metalness: 0.2, side: THREE.DoubleSide })));
  const frame = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 9;
    g.strokeRect(0, 0, w, h);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  });
  frame.wrapS = frame.wrapT = THREE.RepeatWrapping;
  frame.repeat.set(6, 24);
  for (const [dy, off] of [[0.5, 0], [DEPTH, 0.5]]) {
    const t = frame.clone(); t.offset.set(off, off); t.needsUpdate = true;
    frameParts.push(add(loft({ rx: frx, rz: frz, p, y: roof.innerY - dy }, { rx: orx, rz: orz, p, y: roof.outerY - dy }), new THREE.MeshStandardMaterial({ map: t, color: '#8f9399', alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 })));
  }
  const girder = new THREE.MeshStandardMaterial({ color: '#b9bcc1', roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
  frameParts.push(add(ribbon({ rx: frx, rz: frz, p, y0: roof.innerY - DEPTH - 0.3, y1: roof.innerY - 0.3, segs: 360, uRepeat: 1 }), girder));
  // At a concert, the show's truss hung from the frame's edge all round, its lamps under it, and
  // clusters of delay speakers.
  if (show) {
    const ty = roof.innerY - DEPTH - 3.2, tr = { rx: frx + 1.2, rz: frz + 1.2, p, segs: 360, uRepeat: 1 }, parts = [];
    for (const d of [-0.3, 0.3]) parts.push(ribbon({ ...tr, rx: tr.rx + d, rz: tr.rz + d, y0: ty, y1: ty + 0.55 }));
    const around = Math.PI * (3 * (tr.rx + tr.rz) - Math.sqrt((3 * tr.rx + tr.rz) * (tr.rx + 3 * tr.rz)));
    for (let i = 0, n = Math.round(around / 3.5); i < n; i++) {
      const [x, z] = superPoint(i / n * Math.PI * 2, tr.rx, tr.rz, p);
      parts.push(new THREE.BoxGeometry(0.35, 0.45, 0.35).translate(x, ty - 0.25, z));
      if (i % 12 === 0) parts.push(new THREE.BoxGeometry(0.05, roof.innerY - DEPTH - ty, 0.05).translate(x, (ty + roof.innerY - DEPTH) / 2, z));
    }
    for (let i = 0; i < 12; i++) {
      const t = (i + 0.5) / 12 * Math.PI * 2, [x, z] = superPoint(t, tr.rx - 2, tr.rz - 2, p);
      parts.push(new THREE.BoxGeometry(0.8, 3, 0.8).rotateY(-t).translate(x, ty - 2.6, z));
      parts.push(new THREE.BoxGeometry(0.05, 1.1, 0.05).translate(x, ty - 0.55, z));
    }
    frameParts.push(add(mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)), mats.blackMetal()));
  }
  const ribMat = mats.steel();
  const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 1.6, 1), ribMat, roof.ribs);
  const o3 = new THREE.Object3D();
  for (let i = 0; i < roof.ribs; i++) {
    const t = (i / roof.ribs) * Math.PI * 2;
    const [x0, z0] = superPoint(t, irx, irz, p), [x1, z1] = superPoint(t, orx, orz, p);
    const len = Math.hypot(x1 - x0, z1 - z0);
    o3.position.set((x0 + x1) / 2, (roof.innerY + roof.outerY) / 2 - 0.9, (z0 + z1) / 2);
    o3.rotation.set(0, Math.atan2(x1 - x0, z1 - z0), 0);
    o3.rotateX(Math.atan2(roof.innerY - roof.outerY, len));
    o3.scale.set(1, 1, len);
    o3.updateMatrix();
    ribs.setMatrixAt(i, o3.matrix);
  }
  ribs.castShadow = true;
  scene.add(ribs);
  // The columns: a pair under each rib, 18 m in from the roof's outer edge.
  const open = new Set(gates.map(q => q.rib));   // the pair a gate's road runs through
  const [crx, crz] = G.columns, colTop = roof.outerY + (roof.innerY - roof.outerY) * 18 / 66;
  const cols = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.55, colTop, 10).translate(0, colTop / 2, 0), white, roof.ribs * 2);
  for (let i = 0; i < roof.ribs; i++) {
    const t = (i / roof.ribs) * Math.PI * 2, [x, z] = superPoint(t, crx, crz, p);
    const tx = -crx * Math.sin(t), tz = crz * Math.cos(t), tl = Math.hypot(tx, tz);
    for (const k of [0, 1]) {
      const s = k ? 0.8 : -0.8;
      o3.position.set(x + tx / tl * s, 0, z + tz / tl * s);
      o3.rotation.set(0, 0, 0);
      o3.scale.setScalar(open.has(i) ? 0 : 1);
      o3.updateMatrix();
      cols.setMatrixAt(i * 2 + k, o3.matrix);
    }
  }
  cols.castShadow = true;
  scene.add(cols);
  // The piers, one behind each pair of columns.
  const piers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 1, 1.5), white, roof.ribs);
  const foot = ring(edgeAt(0)), crown = ring(edgeAt(head));
  const a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), out3 = new THREE.Vector3(), side3 = new THREE.Vector3(), m4 = new THREE.Matrix4();
  for (let i = 0; i < roof.ribs; i++) {
    const t = (i / roof.ribs) * Math.PI * 2, [x, z] = superPoint(t, crx, crz, p);
    const onRing = (e, y, v) => { const q = Math.atan2(z / e.rz, x / e.rx); return v.set(e.rx * Math.cos(q), y, e.rz * Math.sin(q)); };
    onRing(foot, 0, a3); onRing(crown, head, b3);
    const up = b3.clone().sub(a3), len = up.length();
    up.divideScalar(len);
    side3.set(-crx * Math.sin(t), 0, crz * Math.cos(t)).normalize();
    side3.addScaledVector(up, -side3.dot(up)).normalize();
    out3.crossVectors(side3, up);
    m4.makeBasis(side3, up.clone().multiplyScalar(len), out3).setPosition(a3.add(b3).multiplyScalar(0.5));
    if (open.has(i)) m4.makeScale(0, 0, 0);
    piers.setMatrixAt(i, m4);
  }
  piers.castShadow = true;
  scene.add(piers);
  // Hidden on the map, so the stands show from above.
  [top, fascia, ribs, ...frameParts].forEach(m => ctx.cutaway(m));

  // The Royal Box in the middle of the west stand (-z, by zones 12 and 1): two floors of lit
  // rooms behind glass on the wall between the tiers, under a white canopy that stands out over
  // the lower tier with downlights in it and a glass-railed terrace on top, after photos of the
  // stadium. Of the four sky boxes, three are in the east stand (Detik, 12 January 2018); which
  // end of the west stand has the fourth is not in any source found. No seats are sold in them,
  // so the sky boxes are dark.
  const WEST = -Math.PI / 2, EAST = Math.PI / 2, boxY0 = lt - 0.55, boxY1 = Math.min(underAt(lb) - 0.2, boxY0 + 4.2);
  const frames = [], upright = (t, off, y0, y1, w) => {
    const [x, z] = superPoint(t, ring(off).rx, ring(off).rz, p);
    frames.push(new THREE.BoxGeometry(w, y1 - y0, w).translate(x, (y0 + y1) / 2, z));
  };
  const room = (from, to, lit) => {
    const mat = new THREE.MeshBasicMaterial({ map: lit ? boxWindows() : darkWindows(), toneMapped: false, side: THREE.DoubleSide });
    add(ribbon({ ...ring(lb - 0.05), y0: boxY0, y1: boxY1, from, to, uRepeat: Math.round((to - from) * lower.rx0 / 4.2) }), mat);
    add(ribbon({ ...ring(lb - 0.35), y0: boxY0 - 0.15, y1: boxY1 + 0.15, from, to }), mats.glass());
    for (const t of [from, to]) upright(t, lb - 0.3, boxY0 - 0.2, boxY1 + 0.2, 0.5);
  };
  const RB = 0.14;
  room(WEST - RB, WEST + RB, true);
  room(WEST + RB + 0.03, WEST + RB + 0.15, false);
  for (const k of [-1, 0, 1]) room(EAST + k * 0.16 - 0.06, EAST + k * 0.16 + 0.06, false);
  // The canopy: from under the upper tier's front out over the lower tier; the second floor's
  // windows stand on it, in front of the lit strip, kept below the front of the tier above: its
  // first row looks down over them to the whole floor. The canopy is high
  // enough that the last rows under it see as much of the stage's screens as the tier above lets them.
  const c0 = uf - 4.6, cy = upper.baseY - soffit + 0.85, arc = { from: WEST - RB, to: WEST + RB, segs: 24 };
  const plain = g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; };
  const plate = (o0, o1, y0, y1) => [
    loft({ ...ring(o0), y: y0, from: arc.from, to: arc.to }, { ...ring(o1), y: y0 }, arc.segs),
    loft({ ...ring(o0), y: y1, from: arc.from, to: arc.to }, { ...ring(o1), y: y1 }, arc.segs),
    ribbon({ ...ring(o0), y0, y1, ...arc }),
  ].map(plain);
  add(mergeGeometries([...plate(c0, uf - 0.1, cy, cy + 0.45), ...plate(uf - 0.5, uf - 0.1, upper.baseY + 0.3, upper.baseY + 0.45), plain(ribbon({ ...ring(uf - 0.4), y0: upper.baseY - soffit - 0.05, y1: cy, ...arc }))]), new THREE.MeshStandardMaterial({ color: '#f2f2ef', roughness: 0.6, side: THREE.DoubleSide }));
  add(ribbon({ ...ring(uf - 0.4), y0: cy + 0.45, y1: upper.baseY + 0.3, uRepeat: 9, ...arc }), new THREE.MeshBasicMaterial({ map: boxWindows(), toneMapped: false, side: THREE.DoubleSide }));
  add(ribbon({ ...ring(c0 + 0.15), y0: cy + 0.45, y1: cy + 1.4, ...arc }), mats.glass());
  for (const t of [WEST - RB, WEST + RB]) { upright(t, c0 + 0.3, cy, cy + 1.4, 0.2); upright(t, uf - 0.35, cy, upper.baseY + 0.45, 0.4); }
  const lamps = [];
  for (const off of [c0 + 1.2, c0 + 3.2]) for (let k = 0; k < 9; k++) {
    const [x, z] = superPoint(WEST - RB * 0.9 + RB * 1.8 * k / 8, ring(off).rx, ring(off).rz, p);
    lamps.push(new THREE.CircleGeometry(0.16, 10).rotateX(Math.PI / 2).translate(x, cy - 0.03, z));
  }
  add(mergeGeometries(lamps), new THREE.MeshBasicMaterial({ color: '#fff3dc', toneMapped: false }));
  // Its terrace, after a photo: two rows of red tip-up chairs between the glass front and the rail.
  const chairs = [];
  for (const [off, y] of [[c0 + 1.5, cy + 0.45], [c0 + 2.8, cy + 0.65]]) {
    const { rx, rz } = ring(off), n = Math.floor(2 * RB * rx / 0.75);
    for (let k = 0; k < n; k++) {
      const t = WEST - RB + 2 * RB * (k + 0.5) / n, [x, z] = superPoint(t, rx, rz, p);
      if (Math.abs(x) < 0.9) continue;   // the way down the middle
      const turn = Math.atan2(-x, -z);
      for (const c of [box(0.52, 0.1, 0.46, 0, 0.42, 0.05), box(0.52, 0.5, 0.09, 0, 0.7, -0.22)]) chairs.push(plain(c).rotateY(turn).translate(x, y, z));
    }
  }
  const chairMat = new THREE.MeshStandardMaterial({ color: '#a33a36', roughness: 0.7, emissive: '#a33a36', emissiveIntensity: 0 });
  ctx.mood(chairMat, 'emissiveIntensity', 0, 0.22);
  add(mergeGeometries(chairs), chairMat);
  add(mergeGeometries(frames), white);

  // A big screen hung under the roof's edge at each end, facing the field, clear of the upper
  // tier's sightlines. At a concert it shows what the stage screens show; at a match, the score.
  const SW = 26, SH = 8.4, sy = roof.innerY - 1.8 - SH / 2;
  const scrTex = show ? screenArt(brand, venue)(SW / SH) : scoreTexture(brand);
  const endMat = screenMaterial({ ...theme.screen, tex: scrTex, pixel: 90 });
  ctx.mood(endMat.uniforms.uLevel, 'value', 0.9, 2.0);
  if (show) ctx.videoScreens?.push(endMat);
  const faces = [], hulls = [];
  for (const s of [-1, 1]) {
    const x = s * (irx - 1.6);
    const f = new THREE.PlaneGeometry(SW, SH).rotateY(-s * Math.PI / 2).translate(x - s * 0.6, sy, 0);   // well clear of its casing: closer, the casing shows through from across the stadium
    f.setAttribute('aRatio', new THREE.Float32BufferAttribute(new Array(f.attributes.position.count).fill(SW / SH), 1));
    faces.push(f);
    hulls.push(new THREE.BoxGeometry(0.7, SH + 0.6, SW + 0.6).translate(x, sy, 0));
    for (const k of [-1, 1]) hulls.push(new THREE.BoxGeometry(0.18, roof.innerY - sy - SH / 2, 0.18).translate(x, (roof.innerY + sy + SH / 2) / 2, k * SW * 0.35));
  }
  const endScreens = add(mergeGeometries(faces), endMat), endHulls = add(mergeGeometries(hulls), mats.blackMetal());
  [endScreens, endHulls].forEach(m => ctx.cutaway(m));

  // With the house lights out the stadium is not black: the stage, the screens and the light
  // sticks wash the roof and the concrete, the aisle steps keep their lights and every way out
  // its green sign.
  showWash(ctx, [[roofMat, 0.32], [ribMat, 0.62], [concrete, 0.22], [shade, 0.32], [white, 0.2]]);
  // Step lights: a small warm light where each row meets an aisle, every other row.
  const steps = [];
  const rows = new Map();
  for (const s of venue.seats || []) {
    if (!s.tier) continue;
    const key = `${s.tier}:${Math.round(s.y * 10)}`;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(s);
  }
  for (const [key, row] of rows) {
    if (Math.round(row[0].y * 10) % 2) continue;
    row.sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));
    for (let k = 0; k < row.length; k++) {
      const a = row[k], b = row[(k + 1) % row.length], gap = Math.hypot(b.x - a.x, b.z - a.z);
      if (gap > 1.0 && gap < 4) steps.push([(a.x + b.x) / 2, a.y - 0.42, (a.z + b.z) / 2, Math.atan2(b.x - a.x, b.z - a.z)]);
    }
  }
  if (steps.length) {
    const stepMat = new THREE.MeshBasicMaterial({ color: '#ffb35c', toneMapped: false });
    ctx.mood(stepMat.color, 'r', 0.35, 1);
    ctx.mood(stepMat.color, 'g', 0.25, 0.7);
    ctx.mood(stepMat.color, 'b', 0.12, 0.36);
    scene.add(instanceAlong(new THREE.BoxGeometry(0.06, 0.07, 0.34), stepMat, steps));
  }
  // EXIT signs round the back of each tier, clear of the boxes.
  const exitTex = textTexture(256, 96, (g, w, h) => {
    g.fillStyle = '#0a7a3a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#eafff2'; g.font = '800 54px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('EXIT', w / 2, h / 2 + 3);
  });
  const exitMat = new THREE.MeshBasicMaterial({ map: exitTex, toneMapped: false, side: THREE.DoubleSide });
  const signs = [];
  for (const [off, y] of [[lb - 0.4, lt + 0.9], [ub - 0.4, ut + 1.4]]) {
    const { rx, rz } = ring(off);
    for (let i = 0; i < 32; i++) {
      const t = (i + 0.5) / 32 * Math.PI * 2;
      if (off < ub - 1 && [[WEST, 0.34], [EAST, 0.25]].some(([w, half]) => Math.abs(Math.atan2(Math.sin(t - w), Math.cos(t - w))) < half)) continue;
      const [x, z] = superPoint(t, rx, rz, p);
      signs.push(new THREE.PlaneGeometry(1.1, 0.42).lookAt(new THREE.Vector3(-x, 0, -z)).translate(x, y, z));
    }
  }
  add(mergeGeometries(signs), exitMat);

  ctx.onTick((t, dt) => {
    tex.offset.x = (tex.offset.x + dt * 0.02) % 1;
    tex2.offset.x = (tex2.offset.x - dt * 0.01) % 1;
    endMat.uniforms.uTime.value = t;
  });
}

// ------------------------------------------------------------------ Jakarta International Stadium

// A flat superellipse with rz = rx - 18, laid on the ground.
function superDisc(rx, p, segs = 180) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const [x, z] = superPoint((i / segs) * Math.PI * 2, rx, rx - 18, p);
    pts.push(new THREE.Vector2(x, -z));
  }
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts));
  g.rotateX(-Math.PI / 2);
  return g;
}

// A round bar from a to b.
function rod(a, b, r) {
  const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

// The height of JIS's roof trusses along x: an arch from the two ends up to the middle.
const archY = (x, span, yEnd, yMid) => yEnd + (yMid - yEnd) * (1 - (x / span) ** 2);

// One long roof truss, arched along x at z: two planes of chords, posts and diagonals,
// tied across.
function roofTruss(z, span, yEnd, yMid, depth = 5, width = 3.2) {
  const parts = [], n = 26;
  const node = (i, up, side) => {
    const x = -span + (2 * span * i) / n;
    return new THREE.Vector3(x, archY(x, span, yEnd, yMid) + (up ? depth : 0), z + side * width / 2);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      parts.push(rod(node(i, 0, side), node(i + 1, 0, side), 0.55), rod(node(i, 1, side), node(i + 1, 1, side), 0.55));
      parts.push(rod(node(i, 0, side), node(i, 1, side), 0.22));
      parts.push(i % 2 ? rod(node(i, 1, side), node(i + 1, 0, side), 0.2) : rod(node(i, 0, side), node(i + 1, 1, side), 0.2));
    }
    parts.push(rod(node(n, 0, side), node(n, 1, side), 0.22));
  }
  for (let i = 0; i <= n; i += 2) parts.push(rod(node(i, 0, -1), node(i, 0, 1), 0.18), rod(node(i, 1, -1), node(i, 1, 1), 0.18));
  return merge(parts);
}

// The skin: white fins over dark glass, with an orange line round the stadium.
function finTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#1a1f26'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e2e5e8' : '#f0f1f3'; g.fillRect(i * 32 + 5, 0, 22, h); }
    g.fillStyle = '#ef6a2a'; g.fillRect(0, Math.round(h * 0.6), w, 5);
  }, { repeat: [1, 1] });
}

// Jakarta International Stadium: three tiers all round a football pitch, the concourses and
// the glass boxes between them, a white skin of fins, and a roof over every seat round an
// opening the size of the pitch. Two long arched trusses span the opening from end to end:
// the roof that closes it slides along them, and stands open here, parked over the ends.
// At a concert the stands behind the stage are closed under black covers. `venue.tiers` is
// JIS (realvenues.js), the same numbers the seats are laid out with.
function jisStadium(ctx, venue, brand, show) {
  const { scene } = ctx, T = venue.tiers, p = T.p, theme = themeOf(venue);
  const tiers = [T.lower, T.middle, T.upper], [lower, middle, upper] = tiers;
  const front = t => t.rx0 - t.gap / 2, back = t => t.rx0 + (t.rows - 0.5) * t.gap, top = t => t.baseY + (t.rows - 1) * t.rise;
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); scene.add(m); return m; };
  const ring = r => ({ rx: r, rz: r - 18, p });
  const band = (r, y0, y1, range, mat, uRepeat) => add(ribbon({ ...ring(r), y0, y1, ...range, ...(uRepeat ? { uRepeat } : {}) }), mat);
  const slab = (r0, y0, r1, y1, range, mat) => add(loft({ ...ring(r0), y: y0, ...range }, { ...ring(r1), y: y1 }), mat);

  const concrete = new THREE.MeshStandardMaterial({ color: '#aaa9a4', map: grime(), roughness: 0.95, side: THREE.DoubleSide });
  const white = new THREE.MeshStandardMaterial({ color: '#eceef0', roughness: 0.5, metalness: 0.15, side: THREE.DoubleSide });
  const cover = new THREE.MeshStandardMaterial({ color: '#121315', roughness: 0.92, side: THREE.DoubleSide });
  const boxGlass = new THREE.MeshStandardMaterial({ color: '#1d242d', metalness: 0.4, roughness: 0.12, transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide });

  // Grass round the pitch (at a concert the floor covering), the pitch wall and the LED boards
  // (not behind an end stage).
  add(superDisc(front(lower) - 0.2, p), show ? fieldCover(ctx, 4) : below(new THREE.MeshStandardMaterial({ color: '#3f7a3e', roughness: 1 }), 4)).position.y = 0.004;
  band(front(lower) - 0.2, 0, lower.baseY - 0.1, {}, concrete);
  const words = show ? brand.band : [groundName(venue), 'JAKARTA', 'WELCOME'];
  const adTex = pitchBoards(scene, words, theme.band, show === 'end' ? { from: -Math.PI * 5 / 6, to: Math.PI * 5 / 6 } : {});

  // Each tier: the raker its treads stand on, and behind it a wall down to the floor below.
  const under = [0, top(lower), top(middle)];
  tiers.forEach((t, i) => {
    // Casting its shadow, so the seats' own shadows do not show through it.
    slab(front(t), t.baseY - 0.9, back(t), top(t) - 0.9, {}, concrete).castShadow = true;
    if (i < 2) band(back(t) + 0.05, under[i], top(t) + 1.1, {}, concrete).castShadow = true;
  });
  // The concourse between the lower and middle tiers, and the middle tier's front.
  slab(back(lower), top(lower), front(middle), top(lower), {}, concrete);
  band(front(middle) - 0.05, top(lower), middle.baseY + 0.95, {}, white);
  // The boxes between the middle and upper tiers, and the upper tier's front.
  const glassR = front(upper) - 0.35;
  slab(back(middle), top(middle), glassR, top(middle), {}, concrete);
  band(glassR, top(middle), upper.baseY - 1.4, {}, boxGlass);
  band(glassR, upper.baseY - 1.4, upper.baseY + 0.95, {}, white);
  // LED ribbons along the two tier fronts.
  const ribbonTex = bandTexture(words, { bg: theme.bandBg || '#0b0b0d', fg: '#ffffff', accent: theme.band });
  ribbonTex.repeat.set(9, 1);
  const led = new THREE.MeshBasicMaterial({ map: ribbonTex, toneMapped: false });   // facing the pitch
  band(front(middle) - 0.12, middle.baseY + 0.15, middle.baseY + 0.9, {}, led, 1);
  band(glassR - 0.07, upper.baseY + 0.12, upper.baseY + 0.88, {}, led, 1);

  // Behind an end stage the stands are closed: black covers over the rows nobody sells.
  if (show === 'end') {
    for (const t of tiers) {
      const e = jisEnd(t);
      slab(front(t), t.baseY + 0.05, back(t), top(t) + 0.05, { from: e, to: Math.PI * 2 - e }, cover);
    }
  }

  // Back wall, skin and roof: hidden on the map so the top rows stay in view.
  const eaves = 33.5, inner = 62, innerY = 42, outer = back(upper) + 5;
  const skin = new THREE.MeshStandardMaterial({ map: finTexture(), roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#f2f3f5', roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
  if (show) showWash(ctx, [[roofMat, 0.12], [concrete, 0.24], [white, 0.16], [skin, 0.14]]);
  const cut = [
    band(back(upper) + 0.1, top(upper) - 0.9, eaves, {}, concrete),
    band(outer, 0, eaves, {}, skin, 150),
    slab(inner, innerY, outer + 0.6, eaves, {}, roofMat),
  ];
  cut[0].castShadow = cut[2].castShadow = true;
  // Floodlights along the roof's inner edge, turned to the pitch.
  const lampPts = [];
  for (let i = 0; i < 64; i++) {
    const [x, z] = superPoint((i / 64) * Math.PI * 2, inner + 0.6, inner - 17.4, p);
    lampPts.push([x, innerY - 0.6, z]);
  }
  const lamps = instanceAlong(new THREE.PlaneGeometry(4.2, 1.5), new THREE.MeshBasicMaterial({ map: lampGridTexture(), toneMapped: false, side: THREE.DoubleSide }), lampPts, { look: new THREE.Vector3(0, 0, 0) });
  scene.add(lamps);
  // The two long trusses over the opening, and the roof that closes it, open: its panels
  // (translucent ETFE) parked over the two ends.
  const span = outer + 2, yEnd = eaves + 2, yMid = innerY + 10, tz = inner - 18;
  const trusses = add(mergeGeometries([roofTruss(tz, span, yEnd, yMid), roofTruss(-tz, span, yEnd, yMid)]), new THREE.MeshStandardMaterial({ color: '#f4f5f7', roughness: 0.45, metalness: 0.35 }));
  trusses.castShadow = true;
  const etfe = new THREE.MeshStandardMaterial({ color: '#eef3f7', roughness: 0.3, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  const panels = [];
  for (const sx of [-1, 1]) {
    const x0 = inner - 4, x1 = span - 4;
    const g = new THREE.PlaneGeometry(x1 - x0, tz * 2 - 3, 12, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(sx * (x0 + x1) / 2, 0, 0);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setY(k, archY(pos.getX(k), span, yEnd, yMid) + 0.4);
    g.computeVertexNormals();
    panels.push(add(g, etfe));
  }
  [...cut, lamps, trusses, ...panels].forEach(m => ctx.cutaway(m));

  // A screen over the back of the far end, under the roof: the show's poster, or the score.
  const art = show ? screenArt(brand, venue)(22 / 6.2) : scoreTexture(brand);
  const sm = screenMaterial({ ...(show ? theme.screen : { a: '#06080d', b: '#14213d', c: '#8fb3ff' }), tex: art, pixel: 80 });
  const scr = add(new THREE.PlaneGeometry(22, 6.2), sm);
  scr.position.set(back(upper) - 0.2, top(upper) + 4, 0);
  scr.rotation.y = -Math.PI / 2;
  const scrBack = add(box(22.4, 6.6, 0.5, 0, 0, 0), mats.matteBlack());
  scrBack.position.set(back(upper) + 0.1, top(upper) + 4, 0);
  scrBack.rotation.y = -Math.PI / 2;

  ctx.onTick((t, dt) => {
    sm.uniforms.uTime.value = t;
    adTex.offset.x = (adTex.offset.x + dt * 0.02) % 1;
    ribbonTex.offset.x = (ribbonTex.offset.x - dt * 0.01) % 1;
  });
}

// A real ground modelled from its seating plan (Tottenham Hotspur Stadium): three tiers on
// three sides, glass boxes between the middle and upper tiers, one tall tier behind the
// south goal, and a roof all round carrying the floodlights, with screens in the corners.
// The tiers' radii and heights come from the template (`venue.tiers`); every ring keeps
// rz = rx - 18, as the seats do.
function threeTierBowl(ctx, venue, brand) {
  const { scene } = ctx, T = venue.tiers, p = 0.5;
  const rad = d => d * Math.PI / 180;
  const sides = { from: rad(T.edge), to: rad(360 - T.edge) }, end = { from: rad(-T.edge), to: rad(T.edge) };
  // A tier's front and back edges (x radius) and the height of its last row.
  const front = t => t.rx0 - t.gap / 2, back = t => t.rx0 + (t.rows - 0.5) * t.gap, top = t => t.baseY + (t.rows - 1) * t.rise;
  const { south, lower, middle, upper } = T;
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); scene.add(m); return m; };
  const band = (r, y0, y1, range, mat, uRepeat) => add(ribbon({ rx: r, rz: r - 18, p, y0, y1, ...range, ...(uRepeat ? { uRepeat } : {}) }), mat);
  const slab = (r0, r1, y, range, mat) => add(loft({ rx: r0, rz: r0 - 18, p, y, ...range }, { rx: r1, rz: r1 - 18, p, y }), mat);

  const ground = groundName(venue);
  const adTex = pitchBoards(scene, [brand.home, 'NUSANTARA AIR', 'KOPI SENJA', 'BANK SAMUDRA', ground], '#e21e35');
  const concrete = new THREE.MeshStandardMaterial({ color: '#a5a49f', map: grime(), roughness: 0.95, side: THREE.DoubleSide });
  const white = new THREE.MeshStandardMaterial({ color: '#e6e7e9', roughness: 0.6, side: THREE.DoubleSide });
  const boxGlass = new THREE.MeshStandardMaterial({ color: '#1f2733', metalness: 0.4, roughness: 0.12, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  // LED ribbons along the tier fronts.
  const ribbonTex = bandTexture([ground, brand.home, 'MATCHDAY', 'WELCOME'], { bg: '#0d1733', fg: '#ffffff', accent: '#9db8ff' });
  ribbonTex.repeat.set(9, 1);
  const led = new THREE.MeshBasicMaterial({ map: ribbonTex, toneMapped: false, side: THREE.DoubleSide });

  band(60.6, 0, 1.6, {}, concrete);                                                  // pitch wall
  slab(back(lower), front(middle), top(lower), sides, concrete);                      // concourse behind the lower tier
  band(front(middle) - 0.05, top(lower), middle.baseY + 0.95, sides, white);          // middle tier front
  band(front(middle) - 0.1, middle.baseY + 0.15, middle.baseY + 0.9, sides, led, 1);
  slab(back(middle), back(upper), top(middle), sides, concrete);                      // floor of the boxes
  const glassR = front(upper) - 0.35;
  band(glassR, top(middle), upper.baseY - 1.6, sides, boxGlass);                      // glass fronts of the boxes
  band(glassR, upper.baseY - 1.6, upper.baseY + 0.95, sides, white);                  // upper tier front
  band(glassR - 0.05, upper.baseY + 0.1, upper.baseY + 0.85, sides, led, 1);

  // Upright walls on the two seams between the South Stand and the three-tier stands: the
  // top follows whichever side stands higher there, so neither stand shows its cut end.
  const surface = (t, r) => (r < front(t) || r > back(t) ? 0 : t.baseY + Math.max(0, (r - t.rx0) / t.gap) * t.rise);
  const seamTop = r => 1.1 + Math.max(0.5, surface(south, r), surface(lower, r), surface(middle, r), surface(upper, r),
    r > back(lower) && r < front(middle) ? top(lower) : 0, r > back(middle) && r < front(upper) ? upper.baseY : 0);
  for (const t of [end.from, end.to]) add(seamWall(t, 60.6, Math.max(back(upper), back(south)) + 0.1, seamTop, p), concrete);

  // Back walls, facade and roof: hidden on the map so the top rows stay in view.
  const eaves = 31.5, inner = 75;
  const cut = [
    band(back(upper) + 0.1, top(upper), eaves, sides, concrete),
    band(back(south) + 0.1, top(south), eaves, end, concrete),
    band(96.6, 0, eaves, {}, new THREE.MeshStandardMaterial({ color: '#d9dadc', roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide }), 90),
    add(loft({ rx: inner + 6, rz: inner - 12, p, y: 36.4 }, { rx: 97, rz: 79, p, y: eaves }), new THREE.MeshStandardMaterial({ color: '#e9eaec', roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide })),
    // the clear inner ring of the roof
    add(loft({ rx: inner, rz: inner - 18, p, y: 37.6 }, { rx: inner + 6, rz: inner - 12, p, y: 36.4 }), new THREE.MeshStandardMaterial({ color: '#f4f6f8', transparent: true, opacity: 0.5, roughness: 0.3, depthWrite: false, side: THREE.DoubleSide })),
  ];
  cut[0].castShadow = cut[1].castShadow = cut[3].castShadow = true;
  // Steel ribs from the inner edge to the eaves, and the floodlights along the inner edge.
  const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 1.2, 1), mats.steel(), 96);
  const lampPts = [];
  const o3 = new THREE.Object3D();
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * Math.PI * 2;
    const [x0, z0] = superPoint(t, inner, inner - 18, p), [x1, z1] = superPoint(t, 97, 79, p);
    o3.position.set((x0 + x1) / 2, (37.6 + eaves) / 2 - 0.4, (z0 + z1) / 2);
    o3.rotation.set(0, Math.atan2(x1 - x0, z1 - z0), 0);
    o3.rotateX(Math.atan2(37.6 - eaves, Math.hypot(x1 - x0, z1 - z0)));
    o3.scale.set(1, 1, Math.hypot(x1 - x0, z1 - z0, 37.6 - eaves));
    o3.updateMatrix();
    ribs.setMatrixAt(i, o3.matrix);
    if (i % 2) lampPts.push([x0 * 1.01, 36.6, z0 * 1.01]);
  }
  scene.add(ribs);
  const lamps = instanceAlong(new THREE.PlaneGeometry(4.2, 1.6), new THREE.MeshBasicMaterial({ map: lampGridTexture(), toneMapped: false, side: THREE.DoubleSide }), lampPts, { look: new THREE.Vector3(0, 0, 0) });
  scene.add(lamps);
  const fasciaTex = bandTexture([ground, brand.home, 'MATCHDAY', 'WELCOME'], { bg: '#0d1733', fg: '#ffffff', accent: '#9db8ff' });
  fasciaTex.repeat.set(8, 1);
  const fascia = band(inner - 0.05, 37.1, 38.6, {}, new THREE.MeshBasicMaterial({ map: fasciaTex, toneMapped: false, side: THREE.DoubleSide }), 1);
  [...cut, ribs, lamps, fascia].forEach(m => ctx.cutaway(m));

  // Screens under the roof in the four corners, showing the score.
  const score = scoreTexture(brand);
  for (const t of [45, 135, 225, 315]) {
    const [x, z] = superPoint(rad(t), inner + 2, inner - 16, p);
    const m = screenMaterial({ a: '#040506', b: '#0a0d12', c: '#1b2430', tex: score, pixel: 110 });
    const s = add(new THREE.PlaneGeometry(16, 6.25), m);
    s.position.set(x, 31.2, z);
    s.lookAt(0, 6, 0);
    ctx.onTick(tt => { m.uniforms.uTime.value = tt; });
  }

  ctx.onTick((t, dt) => {
    adTex.offset.x = (adTex.offset.x + dt * 0.02) % 1;
    ribbonTex.offset.x = (ribbonTex.offset.x - dt * 0.01) % 1;
    fasciaTex.offset.x = (fasciaTex.offset.x - dt * 0.006) % 1;
  });
}

// Upright wall along the straight line where a superellipse angle t meets every ring with
// rz = rx - 18, from x radius r0 to r1, its top at height h(r).
function seamWall(t, r0, r1, h, p) {
  const pos = [], uv = [], idx = [], n = Math.ceil((r1 - r0) / 0.5);
  for (let i = 0; i <= n; i++) {
    const r = r0 + (r1 - r0) * i / n, [x, z] = superPoint(t, r, r - 18, p);
    pos.push(x, 0, z, x, h(r), z);
    uv.push(i / 4, 0, i / 4, 1);
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ stadium shows

// Covered pitch and the stage for a stadium concert. Returns the per-frame animation.
function stadiumShow(ctx, venue, brand) {
  const { scene } = ctx, theme = themeOf(venue), stageX = venue.stageX ?? -40;
  const deckMat = new THREE.MeshStandardMaterial({ color: '#3b3c40', map: grime(), roughness: 0.75 });
  deckMat.map = grime().clone(); deckMat.map.repeat.set(20, 14); deckMat.map.needsUpdate = true;
  // The deck over the grass: the pitch, or at a real venue the standing floor and 2 m round it.
  let [cx0, cx1, cz] = [-52.5, 52.5, 34];
  // The floor: standing spots and chairs set out on the pitch (no tier).
  const floor = venue.arch && venue.seats.filter(s => s.standing || !s.tier);
  if (floor?.length) {
    cx0 = Math.min(...floor.map(s => s.x)) - 2; cx1 = Math.max(...floor.map(s => s.x)) + 2;
    cz = Math.max(...floor.map(s => Math.abs(s.z))) + 2;
    if (venue.gbk && venue.show === 'end') cx0 = stageX - 18;   // under the stage too: GBK's field is grass
  }
  // A plan that covers the whole field (stage.cover, its colour): the deck runs out to the
  // plan's edge all round, as the light grey flooring does at GBK for BTS.
  const wall2wall = venue.stage?.cover && venue.stage.field?.deck;
  if (wall2wall) {
    [cx1, cz] = venue.stage.field.deck; cx0 = -cx1;
    deckMat.color.set(venue.stage.cover);
  }
  ctx.fieldCover = deckMat;   // the stadium's ground under it, in the same covering (fieldCover)
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(cx1 - cx0, cz * 2), deckMat);
  cover.rotation.x = -Math.PI / 2;
  cover.position.set((cx0 + cx1) / 2, 0.02, 0);
  cover.receiveShadow = true;
  scene.add(cover);
  // ...and on over the grass and the track, out to the foot of the stands, as fans' photos show:
  // each stadium lays its own ground in this covering at a concert (fieldCover).
  // On the map, each floor block in its category's colour with its name on it (zoneColors).
  floorZones(ctx, venue);
  const art = screenArt(brand, venue);
  const screens = [];
  const screen = (w, h, pixel) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMaterial({ ...theme.screen, tex: art(w / h), pixel }));
    ctx.mood(m.material.uniforms.uLevel, 'value', 0.7, 1.35);
    screens.push(m.material);
    return m;
  };
  const beams = [];
  const beamAt = (parent, x, y, z, i) => {
    const b = beam(theme.beams[i % theme.beams.length], 46, 3.2);
    b.position.set(x, y, z);
    ctx.mood(b.material.uniforms.uOpacity, 'value', 0.0, 0.3);
    parent.add(b);
    beams.push(b);
  };
  const steel = mats.steel();
  let spin = null;

  if (venue.show === 'end') {
    // Built facing +z with its front edge at z = 0, then turned to face the field from the west end.
    const g = new THREE.Group();
    const W = 52, D = 16;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(W, 2.2, D), new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.3 }));
    deck.position.set(0, 1.1, -D / 2);
    deck.castShadow = deck.receiveShadow = true;
    g.add(deck);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(W, 0.05, 0.08), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
    lip.position.set(0, 2.22, 0);
    g.add(lip);
    // Walkways out into the field and a B-stage, where the show's plan has them: in the
    // stage's own frame, x across it and z out from its front edge.
    for (const t of venue.stage?.thrust || []) {
      const len = Math.hypot(t.x1 - t.x0, t.z1 - t.z0), h = t.h ?? 2.0;
      const walk = new THREE.Mesh(new THREE.BoxGeometry(t.w, h, len), deck.material);
      walk.position.set((t.x0 + t.x1) / 2, h / 2, (t.z0 + t.z1) / 2);
      walk.rotation.y = Math.atan2(t.x1 - t.x0, t.z1 - t.z0);
      walk.castShadow = walk.receiveShadow = true;
      g.add(walk);
      for (const side of [-1, 1]) {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, len), lip.material);
        edge.position.set(side * t.w / 2, h / 2 + 0.03, 0);
        walk.add(edge);
      }
    }
    for (const b of venue.stage?.bstage || []) {
      const h = b.h ?? 2.0;
      // `sides`: a prism with that many corners, w across and d deep (4 a diamond, 6 a hexagon
      // pointing to and from the stage).
      // `poly`: a flat outline of [x, z] corners in the stage's frame (an apron), raised h.
      if (b.poly) {
        const shape = new THREE.Shape(b.poly.map(([x, z]) => new THREE.Vector2(x, -z)));
        const apron = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), deck.material);
        apron.castShadow = apron.receiveShadow = true;
        g.add(apron);
        continue;
      }
      const geo = b.sides ? new THREE.CylinderGeometry(0.5, 0.5, h, b.sides) : b.round ? new THREE.CylinderGeometry(b.w / 2, b.w / 2, h, 8) : new THREE.BoxGeometry(b.w, h, b.d);
      const plat = new THREE.Mesh(geo, deck.material);
      if (b.sides) plat.scale.set(b.w, 1, b.d);
      plat.position.set(b.x, h / 2, b.z);
      if (b.rot) plat.rotation.y = b.rot;
      plat.castShadow = plat.receiveShadow = true;
      g.add(plat);
    }
    const wall = screen(40, 16, 120);
    wall.position.set(0, 12, -D + 0.6);
    g.add(wall);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(41, 17, 0.6), mats.matteBlack());
    frame.position.set(0, 12, -D + 0.2);
    g.add(frame);
    for (const sx of [-1, 1]) {
      const imag = screen(13, 7.3, 60);
      imag.position.set(sx * 33, 15, -3);
      imag.rotation.y = -sx * 0.3;
      g.add(imag);
      const back = new THREE.Mesh(new THREE.BoxGeometry(13.4, 7.7, 0.4), mats.matteBlack());
      back.position.copy(imag.position).add(new THREE.Vector3(0, 0, -0.25));
      back.rotation.y = imag.rotation.y;
      g.add(back);
      for (let k = 0; k < 14; k++) {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.1), mats.matteBlack());
        cab.position.set(sx * 24, 23 - k * 0.52, -0.5 + Math.pow(k / 13, 2) * 0.8);
        cab.rotation.x = Math.pow(k / 13, 2) * 0.5;
        g.add(cab);
      }
      // Roof towers.
      for (const z of [-1, -D + 1]) {
        const tower = new THREE.Mesh(trussGeometry(26, 0.6), steel);
        tower.rotation.z = Math.PI / 2;
        tower.position.set(sx * (W / 2 - 1), 13, z);
        g.add(tower);
      }
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 0.6, D + 2), mats.matteBlack());
    roof.position.set(0, 26.3, -D / 2);
    g.add(roof);
    for (const z of [-1, -D + 1]) {
      const span = new THREE.Mesh(trussGeometry(W, 0.6), steel);
      span.position.set(0, 25.6, z);
      g.add(span);
    }
    for (let i = 0; i < 16; i++) beamAt(g, -22.5 + i * 3, 25, -1, i);
    const wash = new THREE.SpotLight(theme.wash, 1, 90, 0.6, 0.6, 1.2);
    wash.position.set(0, 30, 22);
    wash.target.position.set(0, 2, -8);
    ctx.mood(wash, 'intensity', 0, 4200);
    g.add(wash, wash.target);
    const backLight = new THREE.PointLight(theme.glow, 1, 60, 1.5);
    backLight.position.set(0, 16, -12);
    ctx.mood(backLight, 'intensity', 0, 420);
    g.add(backLight);
    g.rotation.y = Math.PI / 2;
    g.position.set(stageX, 0, 0);
    scene.add(g);
    stageKit(ctx, venue, {
      x: stageX, z: 0, fx: 1, fz: 0, w: W, d: D, h: 2.2, top: 26, hang: 24,
      barrier: [1.6, venue.stage?.barrier || 56], foh: venue.foh || null, theme, beam,
      screen: (w, h, pixel) => screen(w, h, pixel),
    });
    const barrier = new THREE.Mesh(crowdBarrier(venue.stage?.barrier || 56), mats.steel());
    barrier.rotation.y = Math.PI / 2;
    barrier.position.set(stageX + 1.6, 0, 0);
    scene.add(barrier);
    // Delay towers down the field, where the show's plan has them (d out from the stage's
    // front edge, z across), else halfway down either side of the crowd; and the sound desk.
    if (venue.arch) {
      for (const [d, z] of venue.towers || [[52, -31.5], [52, 31.5]]) {
        const tower = new THREE.Mesh(trussGeometry(16, 0.5), steel);
        tower.rotation.z = Math.PI / 2;
        tower.position.set(stageX + d, 8, z);
        scene.add(tower);
        for (let k = 0; k < 8; k++) {
          const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.42, 0.9), mats.matteBlack());
          cab.position.set(stageX + d - 0.8, 15 - k * 0.44, z);
          cab.rotation.y = Math.PI / 2;
          scene.add(cab);
        }
      }
    }
    // A pen in front of the stage (VVIP), railed off on its other three sides.
    if (venue.pen) {
      const { x, halfW, halfD } = venue.pen;
      const rail = (len, px, pz, ry) => { const b = new THREE.Mesh(crowdBarrier(len), steel); b.position.set(px, 0, pz); b.rotation.y = ry; scene.add(b); };
      rail(halfW * 2, x + halfD, 0, Math.PI / 2);
      for (const sz of [-1, 1]) rail(halfD * 2, x, sz * halfW, 0);
    }
    // The sound desk is stagekit.js's front of house.
    floorDressing(ctx, venue, { stage: [stageX, 0], foh: venue.foh, steel });
  } else {
    if (venue.stage?.arm) spin = roundStage(ctx, venue, { screen, beamAt, steel, theme });
    else {
    // 360-degree centre stage: round deck, a four-sided screen cube and a ring of lights above.
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.8, 2, 48), new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.3 }));
    deck.position.y = 1;
    deck.castShadow = deck.receiveShadow = true;
    scene.add(deck);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(9.62, 0.05, 6, 96), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 2.02;
    scene.add(rim);
    const cube = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const sc = screen(15, 8.4, 90);
      const a = (i / 4) * Math.PI * 2;
      sc.position.set(Math.sin(a) * 7.55, 0, Math.cos(a) * 7.55);
      sc.rotation.y = a;
      cube.add(sc);
    }
    cube.add(new THREE.Mesh(new THREE.BoxGeometry(15, 8.8, 15), mats.matteBlack()));
    cube.position.y = 24;
    scene.add(cube);
    spin = cube;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(14, 0.45, 8, 96), steel);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 31;
    scene.add(ring);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      beamAt(scene, Math.sin(a) * 14, 30.6, Math.cos(a) * 14, i);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4 + 0.125) * Math.PI * 2;
      for (let k = 0; k < 12; k++) {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.1), mats.matteBlack());
        cab.position.set(Math.sin(a) * 12, 26 - k * 0.52, Math.cos(a) * 12);
        cab.rotation.y = a;
        scene.add(cab);
      }
    }
    for (const [x, z, ry] of [[-11.2, 0, Math.PI / 2], [11.2, 0, Math.PI / 2], [0, -11.2, 0], [0, 11.2, 0]]) {
      const barrier = new THREE.Mesh(crowdBarrier(19), mats.steel());
      barrier.rotation.y = ry;
      barrier.position.set(x, 0, z);
      scene.add(barrier);
    }
    const wash = new THREE.SpotLight(theme.wash, 1, 90, 0.5, 0.6, 1.2);
    wash.position.set(0, 46, 0);
    wash.target.position.set(0, 2, 0);
    ctx.mood(wash, 'intensity', 0, 4200);
    scene.add(wash, wash.target);
    const glow = new THREE.PointLight(theme.glow, 1, 50, 1.5);
    glow.position.set(0, 18, 0);
    ctx.mood(glow, 'intensity', 0, 380);
    scene.add(glow);
    }
  }

  return t => {
    screens.forEach(m => { m.uniforms.uTime.value = t; });
    if (spin) spin.rotation.y = t * 0.05;
    beams.forEach((b, i) => {
      b.rotation.z = Math.sin(t * 0.45 + i * 0.7) * 0.42;
      b.rotation.x = 0.42 + Math.sin(t * 0.33 + i * 1.3) * 0.22;
    });
  };
}

// ------------------------------------------------------------------ floor plan on the map

// Each floor block (seats or standing spots off the tiers) drawn on the map in its category's
// colour, row by row so the block keeps its real outline (stepped edges, aisles), with the
// block's name in big letters over it, upright to the people in it looking at the stage.
// Shown from above only: scene3d.js hides ctx.zoneFloors from a seat.
function floorZones(ctx, venue) {
  if (!venue.zoneColors) return;
  const floor = venue.seats.filter(s => !s.tier);
  if (!floor.length) return;
  const secs = new Map();
  for (const s of floor) {
    if (!secs.has(s.sec)) secs.set(s.sec, { name: s.secName || s.sec, cat: s.cat, yaw: s.yaw, rows: new Map(), cats: new Map() });
    const b = secs.get(s.sec);
    b.cats.set(s.cat, (b.cats.get(s.cat) || 0) + 1);
    if (!b.rows.has(s.row)) b.rows.set(s.row, []);
    b.rows.get(s.row).push(s);
  }
  const out = [];
  for (const [sec, b] of secs) {
    const cat = [...b.cats].sort((p, q) => q[1] - p[1])[0][0];
    // Facing f (towards the stage) and across r, from the block's first seat.
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), rx = -fz, rz = fx;
    const strips = [];
    let y = 0, minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const row of b.rows.values()) {
      const w = row[0].width || 0.56, depth = row[0].rowDepth || 0.9;
      const pts = row.map(s => ({ u: s.x * rx + s.z * rz, v: s.x * fx + s.z * fz })).sort((p, q) => p.u - q.u);
      const v = pts.reduce((a, p) => a + p.v, 0) / pts.length;
      y = Math.max(y, row[0].y);
      // A gap wider than two seats is an aisle: the strip breaks there.
      let start = pts[0].u, prev = pts[0].u;
      const flush = end => {
        const len = end - start + w, mid = (start + end) / 2;
        const g = new THREE.PlaneGeometry(len, depth * 1.02);
        g.rotateX(-Math.PI / 2);
        g.rotateY(b.yaw);
        g.translate(rx * mid + fx * v, 0, rz * mid + fz * v);
        strips.push(g);
      };
      for (let k = 1; k < pts.length; k++) {
        if (pts[k].u - prev > w * 2.2) { flush(prev); start = pts[k].u; }
        prev = pts[k].u;
      }
      flush(prev);
      minU = Math.min(minU, pts[0].u - w / 2); maxU = Math.max(maxU, prev + w / 2);
      minV = Math.min(minV, v - depth / 2); maxV = Math.max(maxV, v + depth / 2);
    }
    const color = venue.catById[cat]?.color || '#888888';
    const mat = below(new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: true, opacity: 0.5, depthWrite: false }), -2);
    const m = new THREE.Mesh(mergeGeometries(strips), mat);
    strips.forEach(g => g.dispose());
    m.position.y = y + 0.04;
    m.userData.cat = cat;
    ctx.scene.add(m);
    out.push(m);
    // The name, over the heads of the crowd, across the block's middle.
    const across = maxU - minU, deep = maxV - minV;
    if (across < 4 || deep < 3) continue;
    // Two lines: the block's name, and under it what a fan wants next: the price and how many
    // seats (or spots) it holds, or that it is sold out, so the map answers "where can I sit
    // and what does it cost" without opening the list.
    const words = b.name.toUpperCase();
    const c = venue.catById[cat], id = lang === 'id';
    const count = [...b.rows.values()].reduce((a, r) => a + r.length, 0);
    const sold = venue.meta?.soldOut?.includes(cat);
    const unit = floor.find(q => q.sec === sec)?.standing ? (id ? 'tempat berdiri' : 'standing') : (id ? 'kursi' : 'seats');
    const info = sold ? (id ? 'HABIS TERJUAL' : 'SOLD OUT') : `${c?.price ? (id ? `Rp ${+(c.price / 1e6).toFixed(2)} jt`.replace('.', ',') : formatRpShort(c.price)) + '  ·  ' : ''}${count.toLocaleString(id ? 'id-ID' : 'en-US')} ${unit}`;
    const TW = 1024, TH = 288;
    const tex = textTexture(TW, TH, (g, w, h) => {
      let size = 150;
      const font = (px, wt = 800) => `${wt} ${px}px "Inter", "Helvetica Neue", Arial, sans-serif`;
      g.font = font(size);
      while (g.measureText(words).width > w - 40 && size > 40) { size -= 6; g.font = font(size); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = size * 0.2; g.strokeStyle = 'rgba(12,12,16,0.92)';
      g.strokeText(words, w / 2, h * 0.36);
      g.fillStyle = '#ffffff';
      g.fillText(words, w / 2, h * 0.36);
      // The info line on a pill in the category's colour (dark when sold out).
      const small = Math.round(size * 0.52);
      g.font = font(small, 700);
      const pw = g.measureText(info).width + small * 1.2, ph = small * 1.5, px = (w - pw) / 2, py = h * 0.78 - ph / 2;
      g.fillStyle = sold ? 'rgba(20,20,24,0.92)' : (c?.color || '#888888');
      g.beginPath(); g.roundRect(px, py, pw, ph, ph / 2); g.fill();
      g.lineWidth = 4; g.strokeStyle = 'rgba(12,12,16,0.85)'; g.stroke();
      g.fillStyle = sold ? '#ff6b6b' : '#111114';
      g.fillText(info, w / 2, h * 0.78 + 2);
    });
    const lw = Math.min(across * 0.85, deep * 2.6, 40), lh = lw * TH / TW;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.95 }));
    label.rotation.order = 'YXZ';
    // Upright to the people in the block; turned round where that would read upside down
    // from the map's usual side (the camera starts south, at +z).
    label.rotation.set(-Math.PI / 2, fz > 0.3 ? b.yaw + Math.PI : b.yaw, 0);
    const mu = (minU + maxU) / 2, mv = (minV + maxV) / 2;
    label.position.set(rx * mu + fx * mv, y + 2.7, rz * mu + fz * mv);
    label.renderOrder = 5;
    label.userData = { cat, label: true };
    (ctx.floorNamed ||= new Set()).add(sec);
    ctx.scene.add(label);
    out.push(label);
  }
  ctx.zoneFloors = [...(ctx.zoneFloors || []), ...out];
}

// A pavilion over the main stage after Gyeonghoeru, the royal banquet hall the ARIRANG stage
// takes its look from: red-lacquered columns round the towers, a band of dancheong (the
// painted green and red beams under a Korean roof), and a hipped roof of dark tiles whose
// eaves sweep up at the corners, with a ridge on top. Built over the truss roof, which still
// carries the lights and speakers under it.
function pavilion(ctx, S, R, ROOF) {
  const { scene } = ctx, H = S.half;
  const red = new THREE.MeshStandardMaterial({ color: '#8e1b1b', roughness: 0.55 });
  for (const [px, pz] of S.posts) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, ROOF - 0.6, 16), red);
    col.position.set(px, (ROOF - 0.6) / 2, pz);
    col.castShadow = true;
    scene.add(col);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.6, 16), mats.concrete());
    base.position.set(px, 0.3, pz);
    scene.add(base);
  }
  // Dancheong: a frieze round all four sides just under the eaves.
  const dan = canvasTex(1024, 128, (g, w, h) => {
    g.fillStyle = '#1f6b52'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c23a2b'; g.fillRect(0, h * 0.72, w, h * 0.28);
    for (let i = 0; i < 16; i++) {
      const x = (i + 0.5) * w / 16;
      g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(x, h * 0.38, h * 0.22, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2b4c9b'; g.beginPath(); g.arc(x, h * 0.38, h * 0.12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(x, h * 0.38, h * 0.05, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [3, 1] });
  const span = R * 2 + 1.6;
  for (const [x, z, ry] of [[0, R + 0.8, 0], [0, -R - 0.8, 0], [R + 0.8, 0, Math.PI / 2], [-R - 0.8, 0, Math.PI / 2]]) {
    const beamM = new THREE.Mesh(new THREE.BoxGeometry(span, 1.4, 0.5), [mats.matteBlack(), mats.matteBlack(), mats.matteBlack(), mats.matteBlack(), new THREE.MeshStandardMaterial({ map: dan, roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: dan, roughness: 0.7 })]);
    beamM.position.set(x, ROOF + 0.9, z);
    beamM.rotation.y = ry;
    scene.add(beamM);
  }
  // The eaves: a wide skirt of tiles, flat in the middle of each side and sweeping up to the
  // corners, the way a Korean roof's line curves.
  const E = R + 3.5, n = 48;
  const eave = new THREE.PlaneGeometry(E * 2, E * 2, n, n);
  eave.rotateX(-Math.PI / 2);
  const pos = eave.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const m = Math.max(Math.abs(x), Math.abs(z)) / E;
    const corner = (Math.abs(x) / E) * (Math.abs(z) / E);
    pos.setY(i, (1 - m) * 2.4 + Math.pow(corner, 3) * 2.8);
  }
  eave.computeVertexNormals();
  const tiles = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2d2f33'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#3a3c41' : '#25272b'; g.fillRect(i * w / 16, 0, w / 32, h); }
  }, { repeat: [24, 24] });
  const roofMat = new THREE.MeshStandardMaterial({ map: tiles, color: '#9aa0a8', roughness: 0.8, side: THREE.DoubleSide });
  const skirt = new THREE.Mesh(eave, roofMat);
  skirt.position.y = ROOF + 1.6;
  skirt.castShadow = true;
  scene.add(skirt);
  // The hipped roof above, and its ridge.
  const hip = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.5, (R - 1) * Math.SQRT2, 3.6, 4, 1), roofMat);
  hip.rotation.y = Math.PI / 4;
  hip.position.y = ROOF + 1.6 + 2.4 + 1.8 - 0.3;
  hip.castShadow = true;
  scene.add(hip);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(R * 0.72 * 2, 0.7, 0.9), new THREE.MeshStandardMaterial({ color: '#1c1d20', roughness: 0.6 }));
  ridge.position.y = hip.position.y + 2.0;
  scene.add(ridge);
  // LED flags on poles round the stage (the ARIRANG segment's flags), lit on the night.
  const flagMat = new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide, map: canvasTex(128, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.5, '#ff4058'); grd.addColorStop(1, '#2b5bd7');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }) });
  ctx.mood(flagMat.color, 'r', 0.35, 1); ctx.mood(flagMat.color, 'g', 0.35, 1); ctx.mood(flagMat.color, 'b', 0.35, 1);
  for (const [x, z] of [[-H + 2, H + 0.6], [H - 2, H + 0.6], [-H + 2, -H - 0.6], [H - 2, -H - 0.6], [H + 0.6, -H + 2], [H + 0.6, H - 2], [-H - 0.6, -H + 2], [-H - 0.6, H - 2]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7, 8), mats.steel());
    pole.position.set(x, 1.9 + 3.5, z);
    scene.add(pole);
    // Facing out from the stage, hung beside its pole.
    const l = Math.hypot(x, z), ox = x / l, oz = z / l;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.6), flagMat);
    flag.position.set(x + oz * 0.6, 1.9 + 5.4, z - ox * 0.6);
    flag.rotation.y = Math.atan2(ox, oz);
    scene.add(flag);
  }
}

// BTS's 360 stage (venue.stage, layouts.js BTS_STAGE): a square main stage with a round lift,
// four runways out along the diagonals to end stages with steps down, barriers along them,
// eight truss towers round the main stage holding a square roof of truss, moving heads and
// line arrays hung from it, the screen cube in the middle, and delay towers in the field.
// Returns the cube, which turns slowly.
// Merged LED fascia: a dark wall of LED tiles with ribbons of light flowing along it.
function ribbonMaterial(colors) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLevel: { value: 1 }, uA: { value: new THREE.Color(colors[0]) }, uB: { value: new THREE.Color(colors[1]) }, uC: { value: new THREE.Color(colors[2]) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    // vUv.x runs in metres along the wall, vUv.y from its foot (0) to its top (1).
    fragmentShader: `varying vec2 vUv; uniform float uTime, uLevel; uniform vec3 uA, uB, uC;
      float band(float y, float at, float w){ return smoothstep(w, 0.0, abs(y - at)); }
      void main(){
        float x = vUv.x, y = vUv.y, t = uTime * 0.6;
        vec3 col = vec3(0.012, 0.012, 0.018);
        col += uA * band(y, 0.38 + 0.22 * sin(x * 0.42 - t) + 0.08 * sin(x * 1.1 + t * 0.7), 0.20);
        col += uB * band(y, 0.55 + 0.24 * sin(x * 0.31 + t * 0.8 + 1.7), 0.11) * 0.9;
        col += uC * band(y, 0.62 + 0.20 * sin(x * 0.55 - t * 1.2 + 3.1), 0.06);
        col += uC * smoothstep(0.93, 0.97, y);
        vec2 seam = abs(fract(vec2(x, y * 1.4)) - 0.5);
        col *= 1.0 - 0.35 * smoothstep(0.47, 0.5, max(seam.x, seam.y));
        gl_FragColor = vec4(col * uLevel, 1.0);
      }`,
    side: THREE.DoubleSide, toneMapped: false,
  });
}

// A row of stage flames, all in one draw: crossed cards that leap for a second and a half
// every twelve, and only on the night (`uLevel` follows the mood).
function stageFlames(ctx, spots, y, height = 5) {
  const card = new THREE.PlaneGeometry(1.5, height).translate(0, height / 2, 0);
  const geo = mergeGeometries([card, card.clone().rotateY(Math.PI / 2)]);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLevel: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying float vSeed;
      void main(){ vUv = uv; vSeed = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying float vSeed; uniform float uTime, uLevel;
      void main(){
        float t = mod(uTime, 12.0), burst = smoothstep(8.0, 8.25, t) * smoothstep(9.6, 9.1, t) * uLevel;
        if (burst < 0.01) discard;
        float y = vUv.y / burst;
        float sway = 0.10 * sin(y * 7.0 - uTime * 11.0 + vSeed) + 0.05 * sin(y * 15.0 - uTime * 17.0 + vSeed * 2.0);
        float w = 0.24 * sqrt(clamp(y * 5.0, 0.0, 1.0)) * (1.0 - y);
        float a = smoothstep(w, w * 0.25, abs(vUv.x - 0.5 + sway * y)) * smoothstep(1.0, 0.6, y);
        gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.5), vec3(1.0, 0.28, 0.04), clamp(y * 1.3, 0.0, 1.0)), a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  ctx.mood(mat.uniforms.uLevel, 'value', 0, 1);
  const im = new THREE.InstancedMesh(geo, mat, spots.length);
  spots.forEach(([x, z], i) => im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z)));
  ctx.scene.add(im);
  ctx.onTick(t => { mat.uniforms.uTime.value = t; });
}

// The big screens over a 360 stage, after the tour's own rig as photographed in Goyang and
// London (2026) and fans' photos of the Jakarta show (Day 1, from CAT 1 zone 2 row 39, zone 10
// row 42, and square on to a long side): on each side a flat screen in the middle and two that
// swing out to the corner, so from above the outline sweeps to four points like the eaves of a
// Korean roof. At each corner a truss tower straddles the runway (S.screens.out metres along
// it), its legs in the gap between the runway and its barrier so no chair moves, and rises past
// the roof; two white light bars run down its face.
function stageScreens(ctx, S, { screen, steel, led, roof }) {
  const { scene } = ctx, { out, z: cz, x: cx, halfZ, halfX, h, y } = S.screens;
  const L = Math.hypot(...S.arm.tip), ux = S.arm.tip[0] / L, uz = S.arm.tip[1] / L;
  const corner = [ux * out, uz * out], [kx, kz] = corner;
  // Every screen as its two ends seen from outside, left to right: wide ones for the long
  // sides (z), narrower for the short ones (x).
  const wide = [], tall = [];
  for (const s of [1, -1]) {
    const P = (x, z) => [x * s, z * s];
    wide.push([P(-kx, kz), P(-halfZ, cz)], [P(-halfZ, cz), P(halfZ, cz)], [P(halfZ, cz), P(kx, kz)]);
    tall.push([P(kx, kz), P(cx, halfX)], [P(cx, halfX), P(cx, -halfX)], [P(cx, -halfX), P(kx, -kz)]);
  }
  const backs = [], strips = [], trusses = [], lamps = [];
  const place = (g, a, b, y0, off = 0) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], w = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
    // Out of the panel, to the viewer's side.
    const nx = -dz / w, nz = dx / w;
    return g.rotateY(ry).translate((a[0] + b[0]) / 2 + nx * off, y0, (a[1] + b[1]) / 2 + nz * off);
  };
  const face = w => {
    const g = new THREE.PlaneGeometry(w, h);
    return g.setAttribute('aRatio', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(w / h), 1));
  };
  for (const [panels, pixel] of [[wide, 90], [tall, 70]]) {
    const faces = [];
    panels.forEach(([a, b]) => {
      const w = Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.15;
      faces.push(place(face(w), a, b, y, 0.05));
      // They show on their inner side as well, for the rows close to the stage.
      faces.push(place(face(w), b, a, y, 0.75));
      backs.push(place(new THREE.BoxGeometry(w, h + 0.3, 0.6), a, b, y, -0.32));
      strips.push(place(new THREE.BoxGeometry(w, 0.12, 0.12), a, b, y - h / 2 - 0.25, 0.05));
      // The roof's edge truss along the top of every screen.
      trusses.push(place(trussGeometry(w, 0.7), a, b, roof, -0.35));
      const n = Math.round(w / 2.4);
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n;
        lamps.push([a[0] + (b[0] - a[0]) * f, y + h / 2 + 0.45, a[1] + (b[1] - a[1]) * f]);
      }
    });
    const [a, b] = panels[1];
    const m = screen(Math.hypot(b[0] - a[0], b[1] - a[1]), h, pixel);
    // Brighter than a hall's screen: these are what the far stands watch.
    ctx.mood(m.material.uniforms.uLevel, 'value', 0.9, 2.0);
    m.geometry.dispose();
    m.geometry = mergeGeometries(faces);
    ctx.videoScreens?.push(m.material);
    scene.add(m);
  }
  // The corner towers over the runways, a head of truss on top, their light bars, and truss
  // from the roof's middle frame out to each corner and to the ends of each flat screen.
  const MAST = roof + 2.6, tubes = [], legs = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const cxx = kx * sx, czz = kz * sz, px = uz * sz, pz = -ux * sx, off = S.arm.w / 2 + 0.52;
    const tx = cxx + ux * sx * 0.7, tz = czz + uz * sz * 0.7;
    for (const side of [-1, 1]) {
      const x = tx + px * side * off, z = tz + pz * side * off;
      legs.push(trussGeometry(MAST, 0.75).rotateZ(Math.PI / 2).rotateY(Math.atan2(ux * sx, uz * sz)).translate(x, MAST / 2, z));
      // A white bar down the face of each leg, on the side the fans look at it from.
      tubes.push(box(0.12, h + 3, 0.12, x + ux * sx * 0.5, y - 0.5, z + uz * sz * 0.5));
    }
    for (const yy of [roof, MAST - 0.4]) legs.push(trussGeometry(off * 2 + 1, 0.75).rotateY(Math.atan2(-pz, px)).translate(tx, yy, tz));
    legs.push(trussGeometry(2.6, 2.6).rotateY(Math.atan2(-pz, px)).translate(tx, MAST - 1.6, tz));
    const fx = (S.half + 1) * sx, fz = (S.half + 1) * sz;
    const len = Math.hypot(cxx - fx, czz - fz);
    legs.push(trussGeometry(len, 0.6).rotateY(Math.atan2(-(czz - fz), cxx - fx)).translate((cxx + fx) / 2, roof, (czz + fz) / 2));
  }
  for (const s of [-1, 1]) {
    for (const z of [-halfX, halfX]) legs.push(trussGeometry(cx - S.half - 1, 0.6).translate(s * (cx + S.half + 1) / 2, roof, z));
    for (const x of [-halfZ, halfZ]) legs.push(trussGeometry(cz - S.half - 1, 0.6).rotateY(Math.PI / 2).translate(x, roof, s * (cz + S.half + 1) / 2));
  }
  const rig = new THREE.Mesh(merge([...legs, ...trusses]), steel);
  rig.castShadow = true;
  scene.add(rig, new THREE.Mesh(merge(backs), mats.matteBlack()), new THREE.Mesh(merge(strips), led.white), new THREE.Mesh(merge(tubes), led.white));
  // A row of lamps along the top of the screens, white and the show's colour in turn.
  const bulb = new THREE.SphereGeometry(0.2, 8, 6);
  for (const [k, mat] of [[0, led.white], [1, led.tint]]) {
    const at = lamps.filter((_, i) => i % 2 === k), im = new THREE.InstancedMesh(bulb, mat, at.length);
    at.forEach((p, i) => im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p)));
    scene.add(im);
  }
  return corner;
}

function roundStage(ctx, venue, { screen, beamAt, steel, theme }) {
  const { scene } = ctx, S = venue.stage, H = S.half, A = S.arm, TOP = 1.9;
  const deckMat = new THREE.MeshStandardMaterial({ color: '#111116', roughness: 0.35, metalness: 0.2 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  const carpetMat = new THREE.MeshStandardMaterial({ color: '#8e1420', roughness: 0.95 });
  // The stage's own light strips: the plan's colour (S.led), else the show's glow.
  const lit = S.led || theme.glow || '#9d7bff';
  const tint = new THREE.MeshBasicMaterial({ color: lit, toneMapped: false });
  const add = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };
  const edge = (len, x, z, ry, y = TOP + 0.02) => { const e = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.08), glowMat); e.position.set(x, y, z); e.rotation.y = ry; scene.add(e); };

  // Main stage, its lit edge and the floor's markings: two rings round the lift and spokes.
  add(new THREE.Mesh(box(H * 2, TOP, H * 2, 0, TOP / 2, 0), deckMat));
  for (const [x, z, ry] of [[0, H, 0], [0, -H, 0], [H, 0, Math.PI / 2], [-H, 0, Math.PI / 2]]) edge(H * 2, x, z, ry);
  const marks = canvasTex(2048, 2048, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const c = w / 2, k = w / (H * 2);
    // The deck's LED tiles, a metre each.
    g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 2;
    for (let i = 1; i < H * 2; i++) { g.beginPath(); g.moveTo(i * k, 0); g.lineTo(i * k, h); g.moveTo(0, i * k); g.lineTo(w, i * k); g.stroke(); }
    const arc = (r, a0, a1, width, style) => { g.strokeStyle = style; g.lineWidth = width * k; g.beginPath(); g.arc(c, c, r * k, a0, a1); g.stroke(); };
    if (S.ring) {
      // The round floor fans' photos show from the upper tier: a grey disc filling the body,
      // rings round the lift, a cross through the middle and spokes out to the rim.
      const R0 = H - 0.6;
      g.fillStyle = 'rgba(120,122,130,0.55)'; g.beginPath(); g.arc(c, c, R0 * k, 0, Math.PI * 2); g.fill();
      for (const [r, wd, a] of [[R0, 0.16, 0.9], [R0 - 0.9, 0.06, 0.5], [S.lift + 3.2, 0.1, 0.75], [S.lift + 0.45, 0.12, 0.9]]) arc(r, 0, Math.PI * 2, wd, `rgba(235,235,240,${a})`);
      g.strokeStyle = 'rgba(235,235,240,0.6)'; g.lineWidth = 0.08 * k;
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2, r0 = i % 4 ? S.lift + 3.2 : 0.6;
        g.beginPath(); g.moveTo(c + Math.cos(a) * r0 * k, c + Math.sin(a) * r0 * k); g.lineTo(c + Math.cos(a) * R0 * k, c + Math.sin(a) * R0 * k); g.stroke();
      }
      return;
    }
    // Rings out from the lift: a white one, a broken band in the show's colour, a dial of
    // short strokes and a thin outer ring.
    arc(S.lift + 0.45, 0, Math.PI * 2, 0.14, 'rgba(255,255,255,0.95)');
    for (let i = 0; i < 24; i++) arc(S.lift + 1.5, (i + 0.12) / 24 * Math.PI * 2, (i + 0.88) / 24 * Math.PI * 2, 0.7, i % 2 ? 'rgba(255,255,255,0.32)' : lit);
    for (let i = 0; i < 72; i++) arc(S.lift + 2.7, (i / 72) * Math.PI * 2, (i / 72 + 0.004) * Math.PI * 2, i % 6 ? 0.5 : 1.0, 'rgba(255,255,255,0.85)');
    arc(S.lift + 3.6, 0, Math.PI * 2, 0.07, 'rgba(255,255,255,0.8)');
    // Rays from the rings out to the runways, along each arm's line.
    const aa = Math.atan2(A.tip[1], A.tip[0]);
    for (const a of [aa, Math.PI - aa, Math.PI + aa, -aa]) for (const d of [-0.14, -0.07, 0, 0.07, 0.14]) {
      const r0 = S.lift + 4.1, r1 = r0 + 3.4 - Math.abs(d) * 9;
      g.strokeStyle = d ? 'rgba(255,255,255,0.55)' : lit; g.lineWidth = 0.18 * k;
      g.beginPath(); g.moveTo(c + Math.cos(a + d) * r0 * k, c + Math.sin(a + d) * r0 * k); g.lineTo(c + Math.cos(a + d) * r1 * k, c + Math.sin(a + d) * r1 * k); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 0.08 * k;
    g.strokeRect(0.6 * k, 0.6 * k, w - 1.2 * k, h - 1.2 * k);
  });
  const deckTop = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2), new THREE.MeshBasicMaterial({ map: marks, transparent: true, depthWrite: false, toneMapped: false }));
  deckTop.rotation.x = -Math.PI / 2;
  deckTop.position.y = TOP + 0.015;
  scene.add(deckTop);
  // The lift, painted with a taegeuk where the show's design has one (S.flag): the red and
  // blue swirl of the Korean flag, which the ARIRANG stage floor takes up.
  const liftSide = new THREE.MeshStandardMaterial({ color: '#1b1a24', roughness: 0.25, metalness: 0.3 });
  const liftTop = S.flag ? new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(1024, 1024, (g, w) => {
    const c = w / 2, r = w / 2 - 4;
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#c60c30'; g.beginPath(); g.arc(c, c, r, Math.PI, 0); g.fill();
    g.fillStyle = '#003478'; g.beginPath(); g.arc(c, c, r, 0, Math.PI); g.fill();
    g.fillStyle = '#c60c30'; g.beginPath(); g.arc(c - r / 2, c, r / 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#003478'; g.beginPath(); g.arc(c + r / 2, c, r / 2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#f4f1ea'; g.lineWidth = 10; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke();
  }) }) : liftSide;
  const lift = add(new THREE.Mesh(new THREE.CylinderGeometry(S.lift, S.lift, 0.3, 64), [liftSide, liftTop, liftSide]));
  if (S.flag) {
    lift.rotation.y = -Math.PI / 4;
    for (const c of 'rgb') ctx.mood(liftTop.color, c, 0.45, 0.8);
  }
  lift.position.y = TOP + 0.05;
  const liftRim = new THREE.Mesh(new THREE.TorusGeometry(S.lift, 0.06, 6, 96), tint);
  liftRim.rotation.x = Math.PI / 2;
  liftRim.position.y = TOP + 0.21;
  scene.add(liftRim);

  // The X's four arms, from the middle of the body out to their tips, with steps down at each
  // tip, lit edges, light strips along their sides and barriers along both sides; where the plan
  // has one (S.end), a platform across each arm and a narrower runway on to the floor's edge.
  const strips = [], studs = [], walls = [], runway = [];
  // A stretch of LED fascia, its texture running in metres along it.
  const wall = (len, h, x, y, z, ry) => {
    const g = new THREE.PlaneGeometry(len, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len);
    walls.push(g.rotateY(ry).translate(x, y, z));
  };
  const rail = (len, x, z, ry) => { const b = new THREE.Mesh(crowdBarrier(len), steel); b.position.set(x, 0, z); b.rotation.y = ry; scene.add(b); };
  // A box, strip, LED wall or barrier between two points given as (along, across) the arm.
  const seg = (u, p, a0, c0, a1, c1) => {
    const x0 = u[0] * a0 + p[0] * c0, z0 = u[1] * a0 + p[1] * c0, x1 = u[0] * a1 + p[0] * c1, z1 = u[1] * a1 + p[1] * c1;
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, len: Math.hypot(x1 - x0, z1 - z0), ry: Math.atan2(-(z1 - z0), x1 - x0) };
  };
  const E = S.end;
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const tx = A.tip[0] * sx, tz = A.tip[1] * sz, L = Math.hypot(tx, tz);
    const ux = tx / L, uz = tz / L, px = uz, pz = -ux, ry = Math.atan2(ux, uz), U = [ux, uz], P = [px, pz];
    // The arm's own deck runs out to its platform where the plan has one (S.end), else to the tip.
    const LA = E ? E.at - E.deep / 2 : L;
    const arm = add(new THREE.Mesh(new THREE.BoxGeometry(A.w, TOP, LA), deckMat));
    arm.position.set(ux * LA / 2, TOP / 2, uz * LA / 2);
    arm.rotation.y = ry;
    // LED panels down the arm: chevrons running out to the tip, lit on the night.
    const led = new THREE.PlaneGeometry(A.w * 0.62, LA * 0.5);
    led.rotateX(-Math.PI / 2).rotateY(ry + Math.PI).translate(ux * LA * 0.62, TOP + 0.012, uz * LA * 0.62);
    runway.push(led);
    // Where the arm leaves the square body: its edges and barriers start there.
    const t0 = (H + 0.3) / Math.max(Math.abs(ux), Math.abs(uz)) / L, fEnd = LA / L, len = L * (fEnd - t0), mid = (t0 + fEnd) / 2;
    for (const side of [-1, 1]) {
      const ox = px * side * A.w / 2, oz = pz * side * A.w / 2;
      // A bright strip along the edge, tread lights inside it, and the LED wall below.
      strips.push(new THREE.BoxGeometry(0.16, 0.06, len).rotateY(ry).translate(tx * mid + ox * 0.97, TOP + 0.02, tz * mid + oz * 0.97));
      wall(len, 1.5, tx * mid + ox * 1.01, TOP - 0.85, tz * mid + oz * 1.01, ry + Math.PI / 2);
      for (let d = 1.5; d < len - 1; d += 3) {
        const f = t0 + d / L;
        studs.push(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 8).translate(tx * f + ox * 0.8, TOP + 0.02, tz * f + oz * 0.8));
      }
      const off = A.w / 2 + 1.0;
      rail(len - 1.5, tx * mid + px * side * off, tz * mid + pz * side * off, ry + Math.PI / 2);
    }
    if (E) {
      // The platform across the arm and the runway on from it, the same black deck, lit round
      // their edges, with LED fascia below and barriers a metre off.
      const a0 = E.at - E.deep / 2, a1 = E.at + E.deep / 2, c = E.across / 2, r = E.runW / 2, aEnd = E.run;
      const plat = add(new THREE.Mesh(new THREE.BoxGeometry(E.across, TOP, E.deep), deckMat));
      plat.position.set(ux * E.at, TOP / 2, uz * E.at);
      plat.rotation.y = ry;
      // On from the platform's outer face the runway is a ramp sloping down to the floor, as
      // fans' photos show it: a wedge under a ribbed grey walkway, with no steps at its end.
      const rampLen = aEnd - a1, slope = Math.hypot(rampLen, TOP);
      const wedge = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, TOP), new THREE.Vector2(rampLen, 0)]);
      add(new THREE.Mesh(new THREE.ExtrudeGeometry(wedge, { depth: E.runW, bevelEnabled: false })
        .translate(a1, 0, -E.runW / 2).rotateY(Math.atan2(-uz, ux)), deckMat));
      const ribs = canvasTex(64, 256, (g, w, h) => {
        g.fillStyle = '#6b6d74'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#4a4c53';
        for (let i = 0; i < 8; i++) g.fillRect(0, i * h / 8, w, h / 40);
      }, { repeat: [1, Math.round(slope / 0.9)] });
      const walk = new THREE.Mesh(new THREE.PlaneGeometry(E.runW, slope), new THREE.MeshStandardMaterial({ map: ribs, roughness: 0.8 }));
      walk.rotation.order = 'YXZ';
      walk.rotation.set(-Math.PI / 2 + Math.atan2(TOP, rampLen), ry, 0);
      walk.position.set(ux * (a1 + aEnd) / 2, TOP / 2 + 0.02, uz * (a1 + aEnd) / 2);
      walk.receiveShadow = true;
      scene.add(walk);
      // `na`, `nc`: the way out of the deck there, so the fascia stands just off its face.
      const trim = (A0, C0, A1, C1, na, nc) => {
        const q = seg(U, P, A0 + na * 0.03, C0 + nc * 0.03, A1 + na * 0.03, C1 + nc * 0.03);
        strips.push(new THREE.BoxGeometry(q.len, 0.06, 0.16).rotateY(q.ry).translate(q.x, TOP + 0.02, q.z));
        wall(q.len, 1.5, q.x, TOP - 0.85, q.z, q.ry);
      };
      // The platform's outline: the arm comes in through its inner face, the ramp leaves
      // through the outer.
      for (const k of [-1, 1]) {
        trim(a0, k * c, a1, k * c, 0, k);
        trim(a0, k * A.w / 2, a0, k * c, -1, 0);
        trim(a1, k * r, a1, k * c, 1, 0);
      }
      const fence = (A0, C0, A1, C1) => { const q = seg(U, P, A0, C0, A1, C1); rail(q.len, q.x, q.z, q.ry); };
      const o = 1.0, gapAt = r + 2.2;
      for (const k of [-1, 1]) {
        fence(a0 - o, k * (A.w / 2 + o), a0 - o, k * (c + o));
        fence(a0 - o, k * (c + o), a1 + o, k * (c + o));
        fence(a1 + o, k * (gapAt + 1.0), a1 + o, k * (c + o));
        // Along the ramp to its foot, where the lane's own barriers take over (fieldPlan).
        fence(a1 + o, k * (r + o), aEnd + 1.6, k * (r + o));
        // Steps down to the floor from the platform's outer face, either side of the runway.
        for (let s2 = 0; s2 < 3; s2++) {
          const h = TOP * (3 - s2) / 4, d = a1 + 0.25 + s2 * 0.5, w = 1.6;
          const step = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.5), deckMat));
          step.position.set(ux * d + px * k * gapAt, h / 2, uz * d + pz * k * gapAt);
          step.rotation.y = ry;
        }
      }
    } else edge(A.w, tx, tz, ry + Math.PI / 2);
    // On the platform (or the arm's last stretch): the flag's trigram for this corner, or a lit ring.
    const at = E ? E.at / L : 0.86, mx = tx * at, mz = tz * at, size = A.w * 0.8;
    if (S.flag) {
      // geon (three whole bars), gon (three broken), gam (broken, whole, broken), ri (whole,
      // broken, whole), each on the corner where the flag carries it.
      const tri = { '-1,-1': [1, 1, 1], '1,1': [0, 0, 0], '1,-1': [0, 1, 0], '-1,1': [1, 0, 1] }[`${sx},${sz}`];
      const tex = textTexture(512, 512, (g, w) => {
        g.fillStyle = '#f4f1ea';
        tri.forEach((whole, k) => {
          const y = w * (0.3 + k * 0.2) - w * 0.06;
          if (whole) g.fillRect(w * 0.18, y, w * 0.64, w * 0.12);
          else { g.fillRect(w * 0.18, y, w * 0.28, w * 0.12); g.fillRect(w * 0.54, y, w * 0.28, w * 0.12); }
        });
      });
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
      mark.rotation.order = 'YXZ';
      mark.rotation.set(-Math.PI / 2, ry + Math.PI / 2, 0);
      mark.position.set(mx, TOP + 0.03, mz);
      scene.add(mark);
    } else if (!E) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(size * 0.4, 0.05, 6, 64), glowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(mx, TOP + 0.03, mz);
      scene.add(ring);
    }
    // A small lift near the tip, or in the middle of the platform across it, ringed in light
    // (crowd3d.js groupPlan stands members on it).
    const lk = E ? E.at / L : 0.955;
    const tipLift = add(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.12, 40), new THREE.MeshStandardMaterial({ color: '#1b1a24', roughness: 0.3 })));
    tipLift.position.set(tx * lk, TOP + 0.04, tz * lk);
    const tipRim = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.05, 6, 48), tint);
    tipRim.rotation.x = Math.PI / 2;
    tipRim.position.set(tx * lk, TOP + 0.11, tz * lk);
    scene.add(tipRim);
    // Steps down at the arm's own tip, where no ramp carries on from it.
    if (!E) for (let k = 0; k < 3; k++) {
      const h = TOP * (3 - k) / 4, d = L + 0.25 + k * 0.5;
      const step = add(new THREE.Mesh(new THREE.BoxGeometry(A.w * 0.6, h, 0.5), deckMat));
      step.position.set(ux * d, h / 2, uz * d);
      step.rotation.y = ry;
    }
    // From the ramp's foot on, the lane to the floor gate is laid with red carpet.
    if (E && S.field?.deck) {
      const [DX, DZ] = S.field.deck, from = E.run + 0.1;
      const to = L + Math.min((DX - 1.5 - Math.abs(tx)) / Math.abs(ux), (DZ - 1.5 - Math.abs(tz)) / Math.abs(uz));
      if (to > from) {
        const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, to - from), carpetMat);
        carpet.rotation.order = 'YXZ';
        carpet.rotation.set(-Math.PI / 2, ry, 0);
        carpet.position.set(ux * (from + to) / 2, 0.07, uz * (from + to) / 2);
        carpet.receiveShadow = true;
        scene.add(carpet);
      }
    }
  }
  // The body's own four LED walls, and everything lit so far in one draw a material.
  for (const [x, z, ry] of [[0, H + 0.03, 0], [0, -H - 0.03, Math.PI], [H + 0.03, 0, Math.PI / 2], [-H - 0.03, 0, -Math.PI / 2]]) wall(H * 2, 1.75, x, TOP - 0.92, z, ry);
  const ribbons = ribbonMaterial([lit, '#ffb84a', '#ffffff']);
  ctx.mood(ribbons.uniforms.uLevel, 'value', 0.45, 1.05);
  const chev = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#0b0b0f'; g.fillRect(0, 0, w, h);
    g.lineJoin = 'miter';
    for (const [y, width, style] of [[0.62, 30, '#ffffff'], [0.86, 12, lit]]) {
      g.strokeStyle = style; g.lineWidth = width;
      g.beginPath(); g.moveTo(w * 0.06, h * y); g.lineTo(w / 2, h * (y - 0.3)); g.lineTo(w * 0.94, h * y); g.stroke();
    }
  }, { repeat: [1, Math.round(Math.hypot(...A.tip) / 5)] });
  const chevMat = new THREE.MeshBasicMaterial({ map: chev, toneMapped: false });
  for (const c of 'rgb') ctx.mood(chevMat.color, c, 0.35, 0.8);
  scene.add(new THREE.Mesh(mergeGeometries(walls), ribbons), new THREE.Mesh(mergeGeometries(runway), chevMat), new THREE.Mesh(merge(strips), glowMat), new THREE.Mesh(merge(studs), tint));
  ctx.onTick(t => { ribbons.uniforms.uTime.value = t; chev.offset.y = -(t * 0.35) % 1; });
  // On the ground between the body and its barrier, a row of subs a side; on the deck's edge
  // the monitor wedges and, between them, the flame units.
  const subs = [], wedges = [], jets = [];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, on = i % 2 ? [-3.6, 0, 3.6] : [-9, -3, 3, 9];
    const at = (u, d, y) => new THREE.Matrix4().makeRotationY(a).setPosition(Math.sin(a) * d + Math.cos(a) * u, y, Math.cos(a) * d - Math.sin(a) * u);
    for (let k = -2; k <= 2; k++) subs.push(at(k * 1.35, H + 0.45, 0.3));
    for (const u of i % 2 ? [-1.8, 1.8] : [-6, 0, 6]) wedges.push(at(u, H - 0.45, TOP + 0.02));
    for (const u of on) jets.push(at(u, H - 0.3, TOP));
  }
  const kit = (geo, list) => { const m = new THREE.InstancedMesh(geo, mats.matteBlack(), list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); scene.add(m); };
  kit(new THREE.BoxGeometry(1.25, 0.6, 0.7), subs);
  const wedge = new THREE.CylinderGeometry(0.34, 0.34, 0.75, 3).rotateZ(Math.PI / 2);
  kit(wedge.translate(0, 0.17, 0), wedges);
  kit(box(0.34, 0.24, 0.34, 0, 0.12, 0), jets);
  stageFlames(ctx, jets.map(m => [m.elements[12], m.elements[14]]), TOP + 0.24);
  // Barriers along the body's four sides, between the arms.
  const sideLen = 2 * (H - A.w / 2 - 1.2);
  for (const [x, z, ry] of [[0, H + 1.0, 0], [0, -H - 1.0, 0], [H + 1.0, 0, Math.PI / 2], [-H - 1.0, 0, Math.PI / 2]]) rail(sideLen, x, z, ry);

  // The towers holding the roof, from the plan's numbers (S.posts).
  const ROOF = S.roof || 27, R = H + 1;
  const towerGeo = trussGeometry(ROOF, 0.8);
  for (const [px, pz] of S.posts) {
    const t = new THREE.Mesh(towerGeo, steel);
    t.rotation.z = Math.PI / 2;
    t.position.set(px, ROOF / 2, pz);
    t.castShadow = true;
    scene.add(t);
    scene.add(new THREE.Mesh(box(1.4, 0.2, 1.4, px, 0.1, pz), mats.blackMetal()));
  }
  // The roof: a square frame of truss, cross members, and an inner ring of truss.
  const frame = trussGeometry(R * 2 + 1, 0.9), inner = trussGeometry(R * 1.2, 0.6);
  for (const y of [ROOF]) {
    for (const [x, z, ry] of [[0, R, 0], [0, -R, 0], [R, 0, Math.PI / 2], [-R, 0, Math.PI / 2], [0, 0, 0], [0, 0, Math.PI / 2]]) {
      const t = new THREE.Mesh(frame, mats.blackMetal()); t.position.set(x, y, z); t.rotation.y = ry; t.castShadow = true; scene.add(t);
    }
    for (const [x, z, ry] of [[0, R * 0.6, 0], [0, -R * 0.6, 0], [R * 0.6, 0, Math.PI / 2], [-R * 0.6, 0, Math.PI / 2]]) {
      const t = new THREE.Mesh(inner, mats.blackMetal()); t.position.set(x, y - 0.9, z); t.rotation.y = ry; scene.add(t);
    }
  }
  // Moving heads all round the frame, every other one throwing a beam.
  const head = merge([box(0.5, 0.35, 0.4, 0, -0.2, 0), new THREE.CylinderGeometry(0.2, 0.2, 0.42, 10).rotateX(Math.PI / 2).translate(0, -0.6, 0)]);
  const heads = [];
  const per = 9;
  let n = 0;
  for (const [x0, z0, dx, dz] of [[-R, R, 1, 0], [R, R, 0, -1], [R, -R, -1, 0], [-R, -R, 0, 1]]) {
    for (let k = 0; k < per; k++) {
      const x = x0 + dx * (k + 0.5) * (R * 2 / per), z = z0 + dz * (k + 0.5) * (R * 2 / per);
      heads.push(new THREE.Matrix4().makeTranslation(x, ROOF - 0.45, z));
      if (k % 2 === 0) beamAt(scene, x, ROOF - 1, z, n++);
    }
  }
  const im = new THREE.InstancedMesh(head, mats.matteBlack(), heads.length);
  heads.forEach((mtx, i) => im.setMatrixAt(i, mtx));
  scene.add(im);
  // The big screens round the roof, and line arrays: one hung either side of each corner tower.
  const corner = stageScreens(ctx, S, { screen, steel, led: { white: glowMat, tint }, roof: ROOF });
  const cab = new THREE.BoxGeometry(1.4, 0.48, 1.0);
  const hang = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const mid = Math.atan2(corner[0] * sx, corner[1] * sz);
    for (const turn of [-1, 1]) {
      const a = mid + turn * 0.5, side = venue.stage.arm.w / 2 + 1.9, x0 = corner[0] * sx + Math.sin(mid) * 0.7 + Math.cos(mid) * turn * side, z0 = corner[1] * sz + Math.cos(mid) * 0.7 - Math.sin(mid) * turn * side;
      for (let k = 0; k < 14; k++) {
        const out = Math.pow(k / 13, 2) * 0.7;
        hang.push(new THREE.Matrix4().compose(
          new THREE.Vector3(x0 + Math.sin(a) * out, ROOF - 1 - k * 0.5, z0 + Math.cos(a) * out),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.pow(k / 13, 2) * 0.5, a, 0, 'YXZ')),
          new THREE.Vector3(1, 1, 1)));
      }
    }
  }
  const arrays = new THREE.InstancedMesh(cab, mats.matteBlack(), hang.length);
  hang.forEach((m, i) => arrays.setMatrixAt(i, m));
  arrays.castShadow = true;
  scene.add(arrays);

  if (S.korean) pavilion(ctx, S, R, ROOF);

  // Under the roof a round truss over the lift, lit on both edges, with lamps looking in.
  const halo = new THREE.Group(), HR = S.lift + 0.8;
  for (const [r, y, mat, w] of [[HR, 0, steel, 0.16], [HR + 0.55, 0, steel, 0.1], [HR + 0.28, -0.2, glowMat, 0.09], [HR - 0.3, 0.2, tint, 0.07]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, w, 6, 72).rotateX(Math.PI / 2), mat);
    ring.position.y = y;
    halo.add(ring);
  }
  const eyes = new THREE.InstancedMesh(head, mats.matteBlack(), 16);
  for (let i = 0; i < 16; i++) eyes.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.sin(i / 8 * Math.PI) * HR, -0.2, Math.cos(i / 8 * Math.PI) * HR));
  halo.add(eyes);
  halo.position.y = ROOF - 4;
  scene.add(halo);

  // FOH desks on the field, as on the plan: a covered riser with the consoles under it.
  for (const [fx, fz] of S.foh || []) {
    const desk = new THREE.Group();
    desk.add(new THREE.Mesh(box(7.2, 1.0, 5.2, 0, 0.5, 0), mats.darkConcrete()));
    desk.add(new THREE.Mesh(box(7.6, 0.12, 5.6, 0, 3.6, 0), mats.matteBlack()));
    for (const [cx, cz] of [[-3.6, -2.6], [3.6, -2.6], [-3.6, 2.6], [3.6, 2.6]]) desk.add(new THREE.Mesh(box(0.12, 2.6, 0.12, cx, 2.3, cz), steel));
    desk.add(new THREE.Mesh(box(6, 0.5, 1.4, 0, 1.25, 0.6 * Math.sign(-fz)), mats.blackMetal()));
    desk.position.set(fx, 0, fz);
    scene.add(desk);
  }
  // Production at both ends of the field: a camera and delay riser with a tower of speakers
  // either side, facing the stage.
  for (const [x, z] of S.production || []) {
    const face = Math.atan2(-x, -z);
    const riser = new THREE.Mesh(box(4, 2.4, 12, x, 1.2, z), mats.darkConcrete());
    scene.add(riser);
    for (const dz of [-7.5, 7.5]) {
      const t = new THREE.Mesh(trussGeometry(16, 0.5), steel);
      t.rotation.z = Math.PI / 2;
      t.position.set(x, 8, z + dz);
      scene.add(t);
      for (let k = 0; k < 8; k++) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.42, 0.9), mats.matteBlack());
        c.position.set(x - Math.sign(x) * 0.6, 15 - k * 0.44, z + dz);
        c.rotation.y = face;
        scene.add(c);
      }
    }
  }

  if (S.field) fieldPlan(ctx, S, steel);

  const wash = new THREE.SpotLight(theme.wash, 1, 90, 0.55, 0.6, 1.2);
  wash.position.set(0, 46, 0);
  wash.target.position.set(0, 2, 0);
  ctx.mood(wash, 'intensity', 0, 4200);
  scene.add(wash, wash.target);
  const glow = new THREE.PointLight(theme.glow, 1, 60, 1.5);
  glow.position.set(0, 14, 0);
  ctx.mood(glow, 'intensity', 0, 420);
  scene.add(glow);
  return halo;
}

const planFont = (px, wt = 800) => `${wt} ${px}px "Inter", "Helvetica Neue", Arial, sans-serif`;

// The floor of an end-stage show drawn like the X stage's field: each block's barrier as a
// dashed line, the lanes the floor walks in by from the back with a gate on each, and the
// sound desk named. Worked out in the stage's frame (u across, v from the stage out), so the
// same code serves a stadium with the stage at the west end and a hall with it at the north.
function floorDressing(ctx, venue, { stage, foh, steel, gates = 2, lane = 3 }) {
  const floor = venue.seats.filter(s => s.standing || !s.tier);
  if (floor.length < 40) return;
  const id = lang === 'id';
  const cx = floor.reduce((a, s) => a + s.x, 0) / floor.length, cz = floor.reduce((a, s) => a + s.z, 0) / floor.length;
  let fx = cx - stage[0], fz = cz - stage[1];
  // Straight out from the stage's front, whichever axis the stage faces.
  if (Math.abs(fx) > Math.abs(fz)) { fx = Math.sign(fx); fz = 0; } else { fz = Math.sign(fz); fx = 0; }
  const rx = fz, rz = -fx;
  const U = (x, z) => (x - stage[0]) * rx + (z - stage[1]) * rz, V = (x, z) => (x - stage[0]) * fx + (z - stage[1]) * fz;
  const secs = new Map();
  for (const s of floor) {
    const u = U(s.x, s.z), v = V(s.x, s.z), b = secs.get(s.sec) || { u0: u, u1: u, v0: v, v1: v };
    b.u0 = Math.min(b.u0, u); b.u1 = Math.max(b.u1, u); b.v0 = Math.min(b.v0, v); b.v1 = Math.max(b.v1, v);
    secs.set(s.sec, b);
  }
  const all = [...secs.values()];
  const u0 = Math.min(...all.map(b => b.u0)), u1 = Math.max(...all.map(b => b.u1));
  const v0 = Math.min(...all.map(b => b.v0)), v1 = Math.max(...all.map(b => b.v1));
  const span = u1 - u0, room = lane + 5;
  const PU0 = u0 - 6, PU1 = u1 + 6, PV0 = v0 - 2, PV1 = v1 + room + 2;
  const K = 20, W = Math.round((PU1 - PU0) * K), H = Math.round((PV1 - PV0) * K);
  const P = (u, v) => [(u - PU0) * K, (v - PV0) * K];
  const gateU = gates === 1 ? [(u0 + u1) / 2] : [u0 + span * 0.22, u1 - span * 0.22];
  // Keep a gate off the sound desk where one stands behind the floor.
  const fohU = foh ? U(...foh) : null, fohV = foh ? V(...foh) : null;
  const lanesU = gateU.map(u => (fohU != null && Math.abs(u - fohU) < 7 && fohV > v1 - 2 && fohV < v1 + room + 4) ? u + Math.sign(u - fohU || 1) * 7 : u);
  const tex = canvasTex(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    g.setLineDash([36, 20]); g.lineWidth = 7; g.strokeStyle = 'rgba(255,196,92,0.85)';
    for (const b of all) {
      const [x0, y0] = P(b.u0 - 0.7, b.v0 - 0.7), [x1, y1] = P(b.u1 + 0.7, b.v1 + 0.7);
      g.beginPath(); g.roundRect(x0, y0, x1 - x0, y1 - y0, 14); g.stroke();
    }
    g.setLineDash([]);
    const w = lane * K;
    for (const u of lanesU) {
      const [lx, ly0] = P(u, v1 + 1.2), [, ly1] = P(u, v1 + room);
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(lx - w / 2, ly0, w, ly1 - ly0);
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(lx - w / 2, ly0, 4, ly1 - ly0); g.fillRect(lx + w / 2 - 4, ly0, 4, ly1 - ly0);
      g.strokeStyle = 'rgba(255,196,92,0.95)'; g.lineWidth = 8; g.lineJoin = 'round';
      for (let y = ly0 + 1.4 * K; y < ly1 - 0.4 * K; y += 2.4 * K) {
        g.beginPath(); g.moveTo(lx - w * 0.3, y + 0.4 * K); g.lineTo(lx, y - 0.3 * K); g.lineTo(lx + w * 0.3, y + 0.4 * K); g.stroke();
      }
    }
    if (foh) {
      const [x, y] = P(fohU, fohV);
      g.save(); g.translate(x, y + 5.2 * K);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.font = planFont(1.3 * K); g.lineWidth = 0.28 * K; g.strokeStyle = 'rgba(10,10,14,0.9)';
      g.strokeText('FOH', 0, 0); g.fillStyle = '#ffffff'; g.fillText('FOH', 0, 0);
      const sub = id ? 'MEJA SOUND & LIGHTING' : 'SOUND & LIGHTING DESK';
      g.font = planFont(0.6 * K, 600); g.lineWidth = 0.14 * K; g.strokeText(sub, 0, 0.95 * K); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText(sub, 0, 0.95 * K);
      g.restore();
    }
  });
  const y = Math.max(0, Math.min(...floor.map(s => s.y ?? 0))) + 0.05;
  const mat = below(new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.55 }), -1);
  // The painted lines are for finding your way in the house lights; with the show on they go.
  ctx.mood(mat, 'opacity', 1, 0);
  ctx.mood(mat, 'emissiveIntensity', 0.55, 0);
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(PU1 - PU0, PV1 - PV0), mat);
  ctx.onTick(() => { plan.visible = mat.opacity > 0.01; });
  plan.rotation.order = 'YXZ';
  // Local x is u; the canvas's top (local +y before the turn) is towards the stage.
  plan.rotation.set(-Math.PI / 2, Math.atan2(fx, fz), 0);
  const mu = (PU0 + PU1) / 2, mv = (PV0 + PV1) / 2;
  plan.position.set(stage[0] + rx * mu + fx * mv, y, stage[1] + rz * mu + fz * mv);
  plan.receiveShadow = true;
  ctx.scene.add(plan);
  // No gate frames or GATE signs on the floor: at a show the floor is covered and they read as clutter.
}

// The field round an X stage where the plan sells nothing, drawn so it reads as part of the
// show rather than empty: the barrier line round the blocks, a lane from each corner gate out
// past the arm tips with chevrons towards the stage, hatching on what is crew-only, and the
// FOH and production areas named on the deck. One painted texture over the deck (no gate
// frames or GATE signs).
function fieldPlan(ctx, S, steel) {
  const { scene } = ctx, F = S.field, [DX, DZ] = F.deck, [BX, BZ] = F.barrier, id = lang === 'id';
  const K = Math.min(24, 2520 / (DX * 2)), W = Math.round(DX * 2 * K), Hh = Math.round(DZ * 2 * K);
  const P = (x, z) => [(x + DX) * K, (z + DZ) * K];
  const [tx, tz] = S.arm.tip, len = Math.hypot(tx, tz), ux = tx / len, uz = tz / len;
  // Each lane runs out along its arm from just past the tip to the deck's edge.
  const lanes = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz], i) => {
    const dx = ux * sx, dz = uz * sz;
    const t1 = Math.min((DX - 1.5 - Math.abs(tx)) / ux, (DZ - 1.5 - Math.abs(tz)) / uz);
    // From just past the tip, or from where the plan's blocks end (F.laneFrom, out from the middle).
    const t0 = F.laneFrom ? F.laneFrom - len : 4;
    return { n: [2, 1, 3, 4][i], dx, dz, a: [tx * sx + dx * t0, tz * sz + dz * t0], b: [tx * sx + dx * t1, tz * sz + dz * t1] };
  });
  const font = (px, wt = 800) => `${wt} ${px}px "Inter", "Helvetica Neue", Arial, sans-serif`;
  const tex = canvasTex(W, Hh, (g) => {
    g.clearRect(0, 0, W, Hh);
    // Crew-only hatching outside the barrier.
    // The barrier: an ellipse, or a rectangle with rounded corners where the plan has one.
    const fence = () => {
      if (F.corner) { const [x0, z0] = P(-BX, -BZ); g.roundRect(x0, z0, BX * 2 * K, BZ * 2 * K, F.corner * K); }
      else g.ellipse(...P(0, 0), BX * K, BZ * K, 0, 0, Math.PI * 2);
    };
    g.save();
    g.beginPath(); g.rect(0, 0, W, Hh);
    fence();
    g.clip('evenodd');
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 6;
    for (let x = -Hh; x < W; x += 34) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + Hh, Hh); g.stroke(); }
    g.restore();
    // The barrier line round the blocks.
    g.setLineDash([46, 26]); g.lineWidth = 9; g.strokeStyle = 'rgba(255,196,92,0.85)';
    g.beginPath(); fence(); g.stroke();
    g.setLineDash([]);
    // Lanes: a lighter band with white edges and chevrons pointing in.
    for (const L of lanes) {
      const [ax, az] = P(...L.a), [bx, bz] = P(...L.b), w = F.lane * K, l = Math.hypot(bx - ax, bz - az);
      g.save(); g.translate(bx, bz); g.rotate(Math.atan2(az - bz, ax - bx));
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, -w / 2, l, w);
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(0, -w / 2, l, 5); g.fillRect(0, w / 2 - 5, l, 5);
      g.strokeStyle = 'rgba(255,196,92,0.95)'; g.lineWidth = 10; g.lineJoin = 'round';
      for (let d = 2.4 * K; d < l - K; d += 3.2 * K) {
        g.beginPath(); g.moveTo(d - 0.5 * K, -w * 0.3); g.lineTo(d + 0.3 * K, 0); g.lineTo(d - 0.5 * K, w * 0.3); g.stroke();
      }
      g.restore();
    }
    // Names on the deck, upright from the south stand where the map starts.
    const say = (text, x, z, px, { rot = 0, color = '#ffffff', sub } = {}) => {
      g.save(); g.translate(...P(x, z)); g.rotate(rot);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.font = font(px); g.lineWidth = px * 0.22; g.strokeStyle = 'rgba(10,10,14,0.9)';
      const y = sub ? -px * 0.3 : 0;
      g.strokeText(text, 0, y); g.fillStyle = color; g.fillText(text, 0, y);
      if (sub) { g.font = font(px * 0.5, 600); g.lineWidth = px * 0.12; g.strokeText(sub, 0, px * 0.5); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillText(sub, 0, px * 0.5); }
      g.restore();
    };
    const crew = id ? 'AREA TEKNIS · TIDAK DIJUAL' : 'CREW ONLY · NOT ON SALE';
    for (const [fx, fz] of S.foh || []) say('FOH', fx - 9, fz + Math.sign(fz) * 0.2, 1.4 * K, { sub: id ? 'MEJA SOUND & LIGHTING' : 'SOUND & LIGHTING DESK' });
    for (const [px] of S.production || []) say(id ? 'PRODUKSI' : 'PRODUCTION', px - Math.sign(px) * 4, 0, 1.5 * K, { rot: Math.sign(px) * Math.PI / 2, sub: crew });
  });
  const mat = below(new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.55 }), -1);
  // The painted lines are for finding your way in the house lights; with the show on they go.
  ctx.mood(mat, 'opacity', 1, 0);
  ctx.mood(mat, 'emissiveIntensity', 0.55, 0);
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(DX * 2, DZ * 2), mat);
  ctx.onTick(() => { plan.visible = mat.opacity > 0.01; });
  plan.rotation.x = -Math.PI / 2;
  plan.position.y = 0.05;
  plan.receiveShadow = true;
  scene.add(plan);
  for (const L of lanes) {
    const [x, z] = L.b;
    // Barriers down both sides of the lane, from the foot of the arm's steps to the gate: the
    // artists' way to the stage, kept clear of the blocks either side (layouts.js btsClear).
    // Where a runway carries on past the arm's tip (S.end), from the foot of its steps.
    const from = S.end ? Math.max(0, S.end.run + 1.6 - (F.laneFrom || 0)) : 0;
    const ax = L.a[0] + L.dx * from, az = L.a[1] + L.dz * from, len = Math.hypot(x - ax, z - az) - 1.2, ry = Math.atan2(L.dx, L.dz) + Math.PI / 2;
    const mx = ax + L.dx * len / 2, mz = az + L.dz * len / 2, off = F.lane / 2 + 0.3;
    for (const side of [1, -1]) {
      const rail = new THREE.Mesh(crowdBarrier(len), steel);
      rail.position.set(mx + L.dz * side * off, 0, mz - L.dx * side * off);
      rail.rotation.y = ry + (side > 0 ? 0 : Math.PI);
      scene.add(rail);
    }
  }
}

// ------------------------------------------------------------------ seats & crowd geometry

// Seats face -z; backrest on +z.
// Flip-up arena seat (the moulded plastic seats of Indonesia Arena's tiers): a contoured back
// and a seat pan on a hinge, between two painted steel standards bolted to the tread. Vertex
// colour tells plastic (white, tinted per seat) from steel; `aPan` marks the pan, which the
// seat material folds up about SEAT_HINGE when nobody sits there.
export const SEAT_HINGE = { y: 0.415, z: 0.1 };
function surfaceGrid(nu, nv, at, flip = false) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu * 2 - 1, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// A shell from a centre surface: front and back faces `th` apart, and a rim joining them.
function shellPanel(nu, nv, at, th, flipFront) {
  const front = surfaceGrid(nu, nv, at, flipFront);
  const off = (u, v) => {
    const p = new THREE.Vector3(...at(u, v));
    const du = new THREE.Vector3(...at(Math.min(1, u + 0.01), v)).sub(new THREE.Vector3(...at(Math.max(-1, u - 0.01), v)));
    const dv = new THREE.Vector3(...at(u, Math.min(1, v + 0.01))).sub(new THREE.Vector3(...at(u, Math.max(0, v - 0.01))));
    const n = du.cross(dv).normalize().multiplyScalar(flipFront ? -th : th);
    return p.sub(n).toArray();
  };
  const back = surfaceGrid(nu, nv, off, !flipFront);
  // The rim: a strip round the outline, from the front face to the back face.
  const ring = [];
  for (let i = 0; i <= nu; i++) ring.push([i / nu * 2 - 1, 0]);
  for (let j = 1; j <= nv; j++) ring.push([1, j / nv]);
  for (let i = nu - 1; i >= 0; i--) ring.push([i / nu * 2 - 1, 1]);
  for (let j = nv - 1; j >= 1; j--) ring.push([-1, j / nv]);
  const pos = [];
  for (let k = 0; k < ring.length; k++) {
    const [u0, v0] = ring[k], [u1, v1] = ring[(k + 1) % ring.length];
    const a = at(u0, v0), b = at(u1, v1), c = off(u0, v0), d = off(u1, v1);
    pos.push(...(flipFront ? [...a, ...b, ...c, ...b, ...d, ...c] : [...a, ...c, ...b, ...b, ...c, ...d]));
  }
  const rim = new THREE.BufferGeometry();
  rim.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rim.computeVertexNormals();
  return [front, back, rim];
}
function tag(g, rgb, pan) {
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n).fill(rgb).flat(), 3));
  g.setAttribute('aPan', new THREE.Float32BufferAttribute(new Array(n).fill(pan), 1));
  return g;
}
// `lite`: the same seat from fewer facets. An arena draws over 13,000 of these, and the full
// seat's 828 triangles each (11 million in all) held a laptop at 20 frames a second;
// lite is about 110, and under its sitter it looks the same.
function flipUpSeat({ lite = false } = {}) {
  const plastic = [1, 1, 1], steel = [0.32, 0.33, 0.35], H = SEAT_HINGE;
  // Back: reclined, with lumbar support, its sides curving round the sitter, an arched top.
  const back = shellPanel(lite ? 3 : 10, lite ? 2 : 8, (u, v) => {
    const y = 0.47 + 0.39 * v - 0.028 * u ** 4 * v ** 3;
    const z = 0.165 + 0.075 * v - 0.016 * Math.sin(Math.PI * Math.min(1, v * 1.25)) - 0.032 * u * u;
    return [u * (0.226 - 0.012 * v), y, z];
  }, 0.022, false);
  // Seat pan: dished, the front edge rolled down (the waterfall), sides turned up a little.
  const pan = shellPanel(lite ? 3 : 10, lite ? 2 : 7, (u, v) => {
    const zf = -0.27 + (H.z - 0.008 + 0.27) * v;
    const roll = v < 0.12 ? -0.03 * (1 - v / 0.12) ** 2 : 0;
    const y = H.y + 0.02 + 0.016 * (1 - v) - 0.01 * Math.sin(Math.PI * v) + 0.009 * u * u + roll;
    return [u * 0.222, y, zf];
  }, 0.03, true);
  // Standards: steel plates from the tread up to the hinge and the back's foot.
  const std = [];
  // Lite: each standard a plain steel slab (12 triangles against the profile's 32).
  if (lite) for (const sx of [-1, 1]) std.push(tag(box(0.016, 0.6, 0.24, sx * 0.262, 0.3, -0.07), steel, 0));
  else for (const sx of [-1, 1]) {
    const sh = new THREE.Shape();
    const P = [[-0.05, 0], [0.2, 0], [0.205, 0.04], [0.19, 0.6], [0.15, 0.62], [0.13, 0.47], [0.04, 0.43], [-0.03, 0.4], [-0.06, 0.05]];
    P.forEach(([z, y], i) => (i ? sh.lineTo(-z, y) : sh.moveTo(-z, y)));
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.016, bevelEnabled: false, curveSegments: 1 });
    g.rotateY(Math.PI / 2).translate(sx * 0.262 - 0.008, 0, 0);
    std.push(tag(g.toNonIndexed(), steel, 0));
  }
  // The bar the back and the pan hang on.
  const bar = new THREE.CylinderGeometry(0.012, 0.012, 0.5, lite ? 4 : 6).rotateZ(Math.PI / 2).translate(0, H.y, H.z + 0.02);
  return merge([
    ...back.map(g => tag(g, plastic, 0)),
    ...pan.map(g => tag(g, plastic, 1)),
    ...std,
    tag(bar, steel, 0),
  ]);
}

// Advanced mode, the seats round the fan. GBK (since its 2018 renovation) and JIS both have
// individual tip-up seats, as Indonesia Arena: a back on steel standards and a pan that folds
// up against it when nobody sits. The house is on its feet in advanced mode, so the pans are
// folded up here once, on the CPU (the same fold as the seat shader's).
export function stadiumSeatHD({ folded = true } = {}) {
  const g = flipUpSeat({ lite: false });
  if (!folded) { g.deleteAttribute('aPan'); return g; }
  const P = g.attributes.position, N = g.attributes.normal, pan = g.attributes.aPan;
  const c = Math.cos(1.42), s = Math.sin(1.42), hy = SEAT_HINGE.y, hz = SEAT_HINGE.z;
  for (let i = 0; i < P.count; i++) {
    if (pan.getX(i) < 0.5) continue;
    const y = P.getY(i) - hy, z = P.getZ(i) - hz;
    P.setXYZ(i, P.getX(i), hy + c * y - s * z, hz + s * y + c * z);
    const ny = N.getY(i), nz = N.getZ(i);
    N.setXYZ(i, N.getX(i), c * ny - s * nz, s * ny + c * nz);
  }
  g.deleteAttribute('aPan');
  return g;
}

// Advanced mode, the chairs on the floor close to the fan: the loose folding chairs a concert
// sets out on the pitch, linked in rows. A steel tube frame (front legs running up into the
// back posts, back legs splayed), a moulded seat and a curved backrest. About 400 triangles.
export function floorChairHD() {
  const steel = [0.16, 0.16, 0.17], plastic = [1, 1, 1], under = [0.7, 0.7, 0.7];
  const tube = (x0, y0, z0, x1, y1, z1, r = 0.011) => {
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), d = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r, r, d.length(), 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return tag(g, steel, 0);
  };
  const parts = [];
  for (const sx of [-1, 1]) {
    const x = sx * 0.2;
    parts.push(tube(x, 0, -0.2, x, 0.44, -0.16), tube(x, 0.44, -0.16, x, 0.9, 0.16));   // front leg into the back post
    parts.push(tube(x, 0, 0.24, x, 0.44, -0.02));                                          // back leg, crossing under the seat
    parts.push(tube(x, 0.43, -0.2, x, 0.43, 0.14, 0.009));                                  // seat rail
  }
  parts.push(tube(-0.2, 0.05, 0.24, 0.2, 0.05, 0.24, 0.009), tube(-0.2, 0.3, -0.18, 0.2, 0.3, -0.18, 0.009));
  const seat = shellPanel(8, 6, (u, v) => [u * 0.205, 0.455 - 0.01 * Math.sin(Math.PI * v) + 0.006 * u * u - (v < 0.1 ? 0.012 * (1 - v / 0.1) : 0), -0.2 + 0.34 * v], 0.02, true);
  const back = shellPanel(8, 5, (u, v) => [u * 0.205, 0.66 + 0.22 * v, 0.1 + 0.05 * v - 0.03 * u * u], 0.016, false);
  parts.push(...seat.map((g, k) => tag(g, k === 1 ? under : plastic, 0)), ...back.map((g, k) => tag(g, k === 1 ? under : plastic, 0)));
  const g = merge(parts);
  g.deleteAttribute('aPan');
  return g;
}

// The same chair from further off, for every other chair on the floor: seat, back and the
// two side frames as plain slabs (48 triangles).
export function floorChairLite() {
  const steel = [0.16, 0.16, 0.17], plastic = [1, 1, 1];
  const g = merge([
    tag(box(0.42, 0.03, 0.36, 0, 0.45, -0.03), plastic, 0),
    tag(box(0.42, 0.24, 0.025, 0, 0.78, 0.13, -0.12), plastic, 0),
    tag(box(0.02, 0.9, 0.42, -0.2, 0.45, 0.02), steel, 0),
    tag(box(0.02, 0.9, 0.42, 0.2, 0.45, 0.02), steel, 0),
  ]);
  g.deleteAttribute('aPan');
  return g;
}

// `lite` (phones): the stadium shell with a three-point profile and no stem, about a third
// of the triangles. Tens of thousands of seats are drawn, most under a person, so on a
// phone the difference is felt in every frame and not seen.
// `far`: a stadium shell for the light mode, where a seat is mostly hidden by its sitter: the
// pan and the back as flat cards (6 triangles against the lite shell's 28). Shells only.
export function seatGeometry(style, { lite = false, far = false } = {}) {
  if (style === 'flipup') return flipUpSeat({ lite });
  if (far && style === 'shell') return farShellSeat();
  if (style === 'cinema') {
    return merge([
      rbox(0.54, 0.16, 0.5, 0.06, 3, 0, 0.44, -0.04),
      rbox(0.56, 0.78, 0.16, 0.07, 3, 0, 0.84, 0.22, -0.14),
      rbox(0.08, 0.2, 0.56, 0.035, 2, -0.31, 0.62, 0),
      rbox(0.08, 0.2, 0.56, 0.035, 2, 0.31, 0.62, 0),
      box(0.07, 0.58, 0.42, -0.31, 0.29, 0.02),
      box(0.07, 0.58, 0.42, 0.31, 0.29, 0.02),
    ]);
  }
  if (style === 'theater') {
    return merge([
      box(0.48, 0.12, 0.44, 0, 0.44, -0.04, 0.08),
      box(0.5, 0.6, 0.1, 0, 0.8, 0.2, -0.12),
      box(0.05, 0.62, 0.44, -0.27, 0.31, 0.02),
      box(0.05, 0.62, 0.44, 0.27, 0.31, 0.02),
    ]);
  }
  // Moulded plastic stadium shell: an L-shaped profile extruded across the seat width.
  const pts = lite ? [[-0.21, 0.4], [0.12, 0.44], [0.2, 0.58], [0.235, 0.8]]
    : [[-0.21, 0.4], [-0.1, 0.425], [0.08, 0.43], [0.15, 0.46], [0.19, 0.55], [0.22, 0.7], [0.235, 0.8]];
  const th = 0.028;
  const outer = [], inner = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const l = Math.hypot(nx, ny); nx /= l; ny /= l;
    outer.push([p[0] + nx * th, p[1] + ny * th]);
    inner.push([p[0] - nx * th, p[1] - ny * th]);
  });
  const shape = new THREE.Shape();
  // Shape x = -z so that after rotateY(+90°) the seat faces -z.
  outer.forEach(([z, y], i) => (i ? shape.lineTo(-z, y) : shape.moveTo(-z, y)));
  inner.reverse().forEach(([z, y]) => shape.lineTo(-z, y));
  shape.closePath();
  const shell = new THREE.ExtrudeGeometry(shape, { depth: 0.44, bevelEnabled: false, curveSegments: 1 });
  shell.rotateY(Math.PI / 2);
  shell.translate(-0.22, 0, 0);
  return lite ? shell : merge([shell, box(0.06, 0.4, 0.06, 0, 0.2, 0.1)]);
}

function farShellSeat() {
  const x = 0.22, y0 = 0.42, y1 = 0.8, zf = -0.21, zb = 0.22;
  // Pan (facing up), the back's front (facing the stage, -z) and its rear (+z).
  const quads = [
    [[-x, y0, zf], [x, y0, zf], [x, y0, zb], [-x, y0, zb], [0, 1, 0]],
    [[-x, y0, zb], [x, y0, zb], [x, y1, zb], [-x, y1, zb], [0, 0, -1]],
    [[x, y0, zb], [-x, y0, zb], [-x, y1, zb], [x, y1, zb], [0, 0, 1]],
  ];
  const pos = [], nor = [], idx = [];
  for (const [a, b, c, d, n] of quads) {
    const o = pos.length / 3;
    for (const v of [a, b, c, d]) { pos.push(...v); nor.push(...n); }
    // Wound so the face's front is the side its normal points to.
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0) idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    else idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx);
  return g;
}

export function crowdGeometries() {
  const torso = new THREE.CapsuleGeometry(0.17, 0.36, 2, 7);
  torso.scale(1.18, 1, 0.72);
  torso.translate(0, 0.86, 0.06);
  const armL = new THREE.CapsuleGeometry(0.055, 0.42, 1, 4).rotateX(-0.5).translate(-0.24, 0.72, -0.05);
  const armR = armL.clone().translate(0.48, 0, 0);
  const thighs = box(0.36, 0.15, 0.44, 0, 0.53, -0.18);
  const shins = box(0.3, 0.42, 0.12, 0, 0.24, -0.4);
  const neck = new THREE.CylinderGeometry(0.05, 0.06, 0.1, 5, 1, true).translate(0, 1.13, 0.04);
  const body = merge([torso, armL, armR, thighs, shins, neck]);
  const head = new THREE.SphereGeometry(0.105, 8, 6);
  head.scale(0.9, 1.1, 1);
  head.translate(0, 1.26, 0.02);
  // Hair cap: upper and back of the skull, so the crowd reads correctly from behind.
  const hair = new THREE.SphereGeometry(0.112, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.55);
  hair.scale(0.92, 1.1, 1.05);
  hair.rotateX(0.5);
  hair.translate(0, 1.27, 0.03);
  const raised = merge([
    new THREE.CapsuleGeometry(0.05, 0.5, 2, 5).rotateZ(0.25).translate(-0.27, 1.32, 0.02),
    new THREE.CapsuleGeometry(0.05, 0.5, 2, 5).rotateZ(-0.25).translate(0.27, 1.32, 0.02),
  ]);
  // Standing: the same upper body, placed 0.42 m higher by its instance, with straight legs
  // reaching back down to the floor.
  const legs = [-0.09, 0.09].map(x => new THREE.CapsuleGeometry(0.075, 0.78, 2, 6).translate(x, 0.05, 0.04));
  const stand = merge([torso.clone(), armL.clone(), armR.clone(), neck.clone(), ...legs]);
  return { body, stand, head, hair, raised };
}
