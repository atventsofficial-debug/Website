// The live 3D try-on (#tryon, js/tryon.js): the piece is a rigged 3D model that moves with the
// fan in front of the camera, on their own device, with no server and no GPU to rent.
//
// Each camera frame:
//  1. MediaPipe's pose model finds the body (33 points on the picture, and the same points in
//     metres around the hips). The picture points place the joints exactly on the fan; the
//     metre points give their depth, so the piece turns with the body all the way round.
//  2. A One Euro filter takes the shake out of the points without adding lag, and the frame is
//     drawn from the same camera frame the points came from, so the piece never trails.
//  3. The model's bones are aimed at the joints (hips, three spine bones that share the twist,
//     the collarbones, upper arms and forearms); bone lengths follow the fan's own arms.
//  4. Folds: where an elbow bends, an arm hangs or the body twists, the cloth gathers. A small
//     height field in the shader pushes the surface in and out there and shades the valleys.
//  5. Hair, the face, and hands held in front of the body are cut from the camera picture
//     (MediaPipe's multiclass selfie segmenter) and laid back over the piece.
//  6. The light on the piece follows the room: its colour and side are read from the picture.
//
// Facing away: the segmenter sees no face, so the body's left and right are taken as swapped
// when the pose model has them the wrong way round, and the back of the piece is shown.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const MP_VERSION = '1.3.0';
export const ASSETS = {
  wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`,
  pose: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task',
  poseLite: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task',
  seg: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite',
};

// Landmarks (MediaPipe pose).
const NOSE = 0, L_SH = 11, R_SH = 12, L_EL = 13, R_EL = 14, L_WR = 15, R_WR = 16, L_IX = 19, R_IX = 20, L_HIP = 23, R_HIP = 24;
const USED = [NOSE, 7, 8, L_SH, R_SH, L_EL, R_EL, L_WR, R_WR, 17, 18, L_IX, R_IX, L_HIP, R_HIP];
const SWAP = { 7: 8, 8: 7, 11: 12, 12: 11, 13: 14, 14: 13, 15: 16, 16: 15, 17: 18, 18: 17, 19: 20, 20: 19, 23: 24, 24: 23 };
// Segmenter classes.
const HAIR = 1, SKIN = 2, FACE = 3;

const FOV = 52;            // a typical laptop or phone front camera, vertical
const SEG_W = 256;         // the segmenter's picture width
const ROOMY = 1.08;        // the piece a little wider than the shoulders: cloth over a body
const SEAT = 0.045;        // metres the piece sits below the shoulder joints

const isPhone = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

// ---------------------------------------------------------------- One Euro filter

class OneEuro {
  constructor(minCut = 1.2, beta = 0.6, dCut = 1.0) { this.minCut = minCut; this.beta = beta; this.dCut = dCut; this.x = null; this.dx = 0; this.t = 0; }
  static a(cut, dt) { const r = 2 * Math.PI * cut * dt; return r / (r + 1); }
  f(x, t) {
    if (this.x === null) { this.x = x; this.t = t; return x; }
    const dt = Math.max(1e-3, Math.min(0.2, t - this.t));
    this.t = t;
    const dx = (x - this.x) / dt;
    this.dx += OneEuro.a(this.dCut, dt) * (dx - this.dx);
    const cut = this.minCut + this.beta * Math.abs(this.dx);
    this.x += OneEuro.a(cut, dt) * (x - this.x);
    return this.x;
  }
  reset() { this.x = null; this.dx = 0; }
}

// ---------------------------------------------------------------- folds (shader)

// Height of the cloth's folds at a point of the model at rest (T-pose, metres, +X = left
// sleeve). Positive is out, negative is a valley. The same function runs in the vertex shader
// (the surface moves) and in the fragment shader (the light follows the slope).
const FOLDS = /* glsl */`
uniform float uBendL, uBendR, uDownL, uDownR, uTwist, uFold, uElbowX, uShX, uHemY;
float fHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fHash(i), fHash(i + vec3(1,0,0)), f.x), mix(fHash(i + vec3(0,1,0)), fHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(fHash(i + vec3(0,0,1)), fHash(i + vec3(1,0,1)), f.x), mix(fHash(i + vec3(0,1,1)), fHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// a fold: a soft ridge, sharper in its valley, with its phase and height wandering
float ridge(float ph) { float s = sin(ph); return s > 0.0 ? s * 0.8 : -pow(-s, 0.6); }
float foldH(vec3 p) {
  float a = abs(p.x);
  float left = step(0.0, p.x);
  float bend = mix(uBendR, uBendL, left);
  float down = mix(uDownR, uDownL, left);
  float n1 = fNoise(p * 9.0), n2 = fNoise(p * 23.0 + 7.0);
  float h = 0.0;
  float sleeve = smoothstep(uShX - 0.02, uShX + 0.04, a);
  // around the elbow: rings that gather as the arm bends, crooked and uneven
  float e = exp(-pow((a - uElbowX) / 0.08, 2.0)) * bend;
  h += sleeve * e * 0.010 * (0.5 + n2) * ridge(a * 150.0 + 5.0 * n1 + 2.0 * sin(p.y * 40.0 + p.z * 30.0));
  // at the cuff the sleeve stacks a little, more when the arm hangs
  float c = smoothstep(uElbowX + 0.10, uElbowX + 0.24, a) * (0.3 + 0.7 * down);
  h += sleeve * c * 0.004 * (0.4 + n2) * ridge(a * 190.0 + 6.0 * n1 + p.z * 20.0);
  // the hanging sleeve: long soft creases down its length
  h += sleeve * down * 0.0025 * (n1 - 0.5) * 2.0;
  // under the arm, diagonal pulls when the arm is down
  float pit = exp(-pow((a - uShX - 0.06) / 0.07, 2.0)) * down;
  h += pit * 0.006 * (0.4 + n1) * ridge((a + (p.y - 1.30) * 0.8) * 120.0 + 4.0 * n2);
  // the body: side folds under the arms, the hem drapes, a twist pulls long diagonals
  float body = 1.0 - sleeve;
  float side = smoothstep(uShX - 0.10, uShX - 0.01, a) * smoothstep(1.0, 1.30, p.y) * down;
  h += body * side * 0.003 * (0.3 + n1) * ridge(p.y * 70.0 - a * 40.0 + 4.0 * n2);
  float hem = smoothstep(uHemY + 0.22, uHemY + 0.03, p.y);
  h += body * hem * 0.0035 * (0.3 + n2) * ridge(p.x * 55.0 + 3.0 * n1);
  h += body * abs(uTwist) * 0.004 * (0.3 + n1) * ridge((p.y + sign(uTwist) * p.x * 0.8) * 60.0 + 3.0 * n2);
  // a soft drape everywhere, so no panel looks flat
  h += 0.0022 * (fNoise(p * 6.0 + 3.0) - 0.5);
  return h * uFold;
}`;

const PERTURB = /* glsl */`
vec3 foldNormal(vec3 pos, vec3 n, float h, float faceDirection) {
  vec3 dpx = dFdx(pos), dpy = dFdy(pos);
  vec2 dH = vec2(dFdx(h) / max(length(dpx), 1e-6), dFdy(h) / max(length(dpy), 1e-6));
  vec3 sx = normalize(dpx), sy = normalize(dpy);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * faceDirection;
  vec3 grad = sign(det) * (dH.x * r1 + dH.y * r2);
  return normalize(abs(det) * n - grad);
}`;

// ---------------------------------------------------------------- the engine

export class Live3D {
  constructor(stage, { assets = ASSETS, onState = () => {} } = {}) {
    this.stage = stage;
    this.assets = assets;
    this.onState = onState;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'to-3d';
    this.canvas.setAttribute('aria-hidden', 'true');
    stage.append(this.canvas);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.LinearToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 4 / 3, 0.05, 20);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(this.renderer), 0.04).texture;
    pm.dispose();
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x404040, 0.9);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.3);
    this.sun.position.set(0.5, 1, 1);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.filters = new Map();
    this.uniforms = {
      uBendL: { value: 0 }, uBendR: { value: 0 }, uDownL: { value: 1 }, uDownR: { value: 1 }, uTwist: { value: 0 },
      uFold: { value: 1 }, uElbowX: { value: 0.51 }, uShX: { value: 0.19 }, uHemY: { value: 0.82 },
    };
    this.maskData = null;
    this.face = { frac: 1, back: false, swap: false };
    this.frame = 0;
    this.running = false;
    this.model = null;
    this.tracked = false;
    this.phone = isPhone();
  }

  // ------------------------------------------------------------ setup

  async load() {
    if (this.pose) return;
    this.onState('loading');
    const { FilesetResolver, PoseLandmarker, ImageSegmenter } = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks(this.assets.wasm);
    const make = async (delegate) => Promise.all([
      PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: isPhone() ? this.assets.poseLite : this.assets.pose, delegate },
        runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      }),
      ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: this.assets.seg, delegate },
        runningMode: 'VIDEO', outputCategoryMask: true, outputConfidenceMasks: false,
      }),
    ]);
    try { [this.pose, this.seg] = await make('GPU'); } catch { [this.pose, this.seg] = await make('CPU'); }
  }

  // The video picture behind the piece, and the cut-out (hair, face, hands) in front of it.
  setVideo(video) {
    this.video = video;
    const w = video.videoWidth || 1280, h = video.videoHeight || 720;
    const k = Math.min(1, 1280 / Math.max(w, h));
    this.W = Math.round(w * k); this.H = Math.round(h * k);
    this.renderer.setSize(this.W, this.H, false);
    this.camera.aspect = this.W / this.H;
    this.camera.updateProjectionMatrix();
    this.f = (this.H / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    this.vtex?.dispose();
    this.vtex = new THREE.VideoTexture(video);
    this.vtex.colorSpace = THREE.SRGBColorSpace;
    this.segCanvas = document.createElement('canvas');
    this.segCanvas.width = SEG_W; this.segCanvas.height = Math.round(SEG_W * h / w);
    this.segCtx = this.segCanvas.getContext('2d', { willReadFrequently: true });
    const mw = this.segCanvas.width, mh = this.segCanvas.height;
    this.maskData = new Uint8Array(mw * mh * 4);
    this.maskSmooth = new Float32Array(mw * mh * 3);
    this.mtex?.dispose();
    this.mtex = new THREE.DataTexture(this.maskData, mw, mh, THREE.RGBAFormat);
    this.mtex.magFilter = this.mtex.minFilter = THREE.LinearFilter;
    this.mtex.needsUpdate = true;
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 16; this.lightCanvas.height = 12;
    this.lightCtx = this.lightCanvas.getContext('2d', { willReadFrequently: true });

    const quad = new THREE.PlaneGeometry(2, 2);
    const screenVS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    if (this.bg) this.scene.remove(this.bg, this.fg);
    this.bg = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      uniforms: { vid: { value: this.vtex } }, vertexShader: screenVS, depthWrite: false, depthTest: false,
      fragmentShader: 'uniform sampler2D vid; varying vec2 vUv;\nvoid main(){\ngl_FragColor = texture2D(vid, vUv);\n#include <colorspace_fragment>\n}',
    }));
    this.bg.renderOrder = -10; this.bg.frustumCulled = false;
    this.fgU = {
      vid: { value: this.vtex }, mask: { value: this.mtex }, aspect: { value: this.W / this.H },
      handA: { value: new THREE.Vector3(-9, -9, 0) }, handB: { value: new THREE.Vector3(-9, -9, 0) },
      on: { value: 0 },
    };
    this.fg = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      uniforms: this.fgU, vertexShader: screenVS, transparent: true, depthWrite: false, depthTest: false,
      fragmentShader: /* glsl */`
        uniform sampler2D vid, mask; uniform float aspect, on; uniform vec3 handA, handB; varying vec2 vUv;
        float hand(vec3 h, vec2 p) { return h.z * (1.0 - smoothstep(0.55, 1.0, length((p - h.xy) * vec2(aspect, 1.0)) / 0.075)); }
        void main(){
          vec4 m = texture2D(mask, vec2(vUv.x, 1.0 - vUv.y));
          vec2 p = vec2(vUv.x, 1.0 - vUv.y);
          float a = max(m.r, m.g);
          a = max(a, m.b * max(hand(handA, p), hand(handB, p)));
          a = smoothstep(0.35, 0.8, a) * on;
          gl_FragColor = vec4(texture2D(vid, vUv).rgb, a);
          #include <colorspace_fragment>
        }`,
    }));
    this.fg.renderOrder = 10; this.fg.frustumCulled = false;
    this.scene.add(this.bg, this.fg);
  }

  // ------------------------------------------------------------ the piece

  async wear(spec) {
    const key = JSON.stringify(spec);
    if (this.modelKey === key) return;
    this.modelKey = key;
    const gltf = this.cache?.[spec.src] || await new GLTFLoader().loadAsync(spec.src);
    (this.cache ||= {})[spec.src] = gltf;
    if (this.modelKey !== key) return;
    if (this.model) this.scene.remove(this.model.root);
    const root = gltf.scene; // one model at a time: reuse the loaded scene
    root.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material = this.clothMaterial(o.material, spec); } });
    this.scene.add(root);
    this.model = this.rig(root);
    this.model.root.visible = false;
  }

  takeOff() { if (this.model) { this.scene.remove(this.model.root); this.model = null; this.modelKey = ''; } }

  // The model's own material, with the folds and the colour of the piece from the catalog.
  clothMaterial(src, spec) {
    const base = src.userData.base || src;
    const m = base.clone();
    m.userData.base = base;
    m.envMapIntensity = 0.5;
    const name = base.name || '';
    // (the lining shows at the collar and the seams: the body's colour, a shade darker)
    const lining = spec.lining || (spec.body && `#${new THREE.Color(spec.body).multiplyScalar(0.7).getHexString()}`);
    const tint = /sleeve/i.test(name) ? spec.sleeve : /body/i.test(name) ? spec.body : /rib|collar/i.test(name) ? spec.rib : /lining/i.test(name) ? lining : null;
    const u = this.uniforms;
    const bias = /sleeve|rib|collar|metal|snap/i.test(name) ? 0.0008 : 0;
    const tintU = { uTint: { value: new THREE.Color(tint || '#ffffff') }, uTintOn: { value: tint ? 1 : 0 }, uMeanLum: { value: meanLum(m.map) } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u, tintU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${FOLDS}\nvarying vec3 vRest;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;\ntransformed += objectNormal * foldH(position);')
        // the sleeves win a few centimetres of depth over the body, so the body's sides never
        // poke through them where the skinning folds it under the arm
        .replace('#include <project_vertex>', `#include <project_vertex>\ngl_Position.z -= ${bias.toFixed(4)} * gl_Position.w;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\n${FOLDS}\n${PERTURB}\nvarying vec3 vRest;\nuniform vec3 uTint; uniform float uTintOn, uMeanLum;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float foldHv = foldH(vRest);
          if (uTintOn > 0.5) { float l = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = uTint * clamp(l / uMeanLum, 0.0, 1.6); }
          diffuseColor.rgb *= clamp(1.0 + foldHv * 14.0, 0.7, 1.08);`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = foldNormal(-vViewPosition, normal, foldHv, faceDirection);');
    };
    m.customProgramCacheKey = () => `fold-${tint ? 1 : 0}-${bias}`;
    return m;
  }

  // Bones by role, with their rest pose.
  rig(root) {
    const by = {};
    root.traverse(o => { if (o.isBone) by[o.name.replace(/^mixamorig:?/i, '').toLowerCase()] = o; });
    const pick = n => by[n] || null;
    const b = {
      hips: pick('hips'), spine: pick('spine'), spine1: pick('spine1'), spine2: pick('spine2'),
      lSh: pick('leftshoulder'), lArm: pick('leftarm'), lFore: pick('leftforearm'), lHand: pick('lefthand'),
      rSh: pick('rightshoulder'), rArm: pick('rightarm'), rFore: pick('rightforearm'), rHand: pick('righthand'),
    };
    root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
    for (const k in b) if (b[k] && !b[k].userData.rest) b[k].userData.rest = { q: b[k].quaternion.clone(), p: b[k].position.clone() };
    for (const k in b) if (b[k]) { b[k].quaternion.copy(b[k].userData.rest.q); b[k].position.copy(b[k].userData.rest.p); }
    root.updateMatrixWorld(true);
    const wp = o => o.getWorldPosition(new THREE.Vector3());
    const rest = {
      hip: wp(b.hips), lArm: wp(b.lArm), rArm: wp(b.rArm), lFore: wp(b.lFore), lHand: wp(b.lHand),
      hipQ: b.hips.getWorldQuaternion(new THREE.Quaternion()),
      s2Q: b.spine2.getWorldQuaternion(new THREE.Quaternion()),
      sQ: b.spine.getWorldQuaternion(new THREE.Quaternion()),
      s1Q: b.spine1.getWorldQuaternion(new THREE.Quaternion()),
    };
    rest.shW = rest.lArm.distanceTo(rest.rArm);
    rest.torso = (rest.lArm.y + rest.rArm.y) / 2 - rest.hip.y;
    this.uniforms.uShX.value = rest.lArm.x;
    this.uniforms.uElbowX.value = rest.lFore.x;
    let minY = Infinity;
    root.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); minY = Math.min(minY, o.geometry.boundingBox.min.y); } });
    this.uniforms.uHemY.value = minY;
    return { root, b, rest, scale: null, q: new THREE.Quaternion(), qs: new THREE.Quaternion() };
  }

  // ------------------------------------------------------------ the loop

  start() {
    if (this.running) return;
    this.running = true;
    const v = this.video;
    const tick = () => {
      if (!this.running) return;
      this.step();
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); else requestAnimationFrame(tick);
    };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); else requestAnimationFrame(tick);
  }

  stop() { this.running = false; }

  dispose() {
    this.stop();
    this.takeOff();
    this.pose?.close(); this.seg?.close();
    this.renderer.dispose();
    this.canvas.remove();
  }

  step() {
    const v = this.video;
    if (!v || v.readyState < 2 || !this.pose) return;
    const now = performance.now();
    const t = now / 1000;
    this.lastT = Math.max(now, (this.lastT || 0) + 1);
    let res = null;
    try { res = this.pose.detectForVideo(v, this.lastT); } catch { /* a frame the model could not read */ }
    if (!this.phone || this.frame % 2 === 0) this.segment(this.lastT);
    if (this.frame % 12 === 0) this.relight();
    this.frame++;
    const ok = this.track(res, t);
    if (this.model) this.model.root.visible = ok;
    this.fgU.on.value = ok && this.model ? 1 : 0;
    if (ok !== this.tracked) { this.tracked = ok; this.onState(ok ? 'tracking' : 'searching'); }
    this.renderer.render(this.scene, this.camera);
  }

  segment(ts) {
    const c = this.segCtx, cw = this.segCanvas.width, ch = this.segCanvas.height;
    c.drawImage(this.video, 0, 0, cw, ch);
    try {
      this.seg.segmentForVideo(this.segCanvas, ts, r => {
        const m = r.categoryMask?.getAsUint8Array();
        if (!m) return;
        const d = this.maskData, s = this.maskSmooth;
        let face = 0, person = 0;
        for (let i = 0, n = cw * ch; i < n; i++) {
          const k = m[i];
          if (k) person++;
          if (k === FACE) face++;
          const j = i * 3, o = i * 4;
          s[j] = s[j] * 0.2 + (k === HAIR ? 0.8 : 0);
          s[j + 1] = s[j + 1] * 0.2 + (k === FACE ? 0.8 : 0);
          s[j + 2] = s[j + 2] * 0.2 + (k === SKIN ? 0.8 : 0);
          d[o] = s[j] * 255; d[o + 1] = s[j + 1] * 255; d[o + 2] = s[j + 2] * 255; d[o + 3] = 255;
        }
        this.mtex.needsUpdate = true;
        this.face.frac = person ? face / person : 0;
        this.face.px = face;
      });
    } catch { /* skip this frame */ }
  }

  // The room's light: brightness and colour from the picture, the bright side as the sun.
  relight() {
    const c = this.lightCtx;
    c.drawImage(this.video, 0, 0, 16, 12);
    const d = c.getImageData(0, 0, 16, 12).data;
    const acc = (x0, x1, y0, y1) => {
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * 16 + x) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      return new THREE.Color(r / n / 255, g / n / 255, b / n / 255);
    };
    const all = acc(0, 16, 0, 12), top = acc(0, 16, 0, 6), bot = acc(0, 16, 6, 12), lft = acc(0, 8, 0, 12), rgt = acc(8, 16, 0, 12);
    const lum = col => col.r * 0.2126 + col.g * 0.7152 + col.b * 0.0722;
    const L = lum(all);
    const norm = col => { const l = Math.max(lum(col), 0.02); return col.clone().multiplyScalar(0.85 / l).lerp(new THREE.Color(1, 1, 1), 0.55); };
    this.hemi.color.lerp(norm(top), 0.5);
    this.hemi.groundColor.lerp(norm(bot).multiplyScalar(0.45), 0.5);
    const side = THREE.MathUtils.clamp((lum(lft) - lum(rgt)) * 4, -1, 1); // picture left = the fan's left
    this.sun.position.lerp(new THREE.Vector3(side * 1.2 + 0.1, 1.2, 1.4), 0.4);
    this.sun.color.lerp(norm(all), 0.5);
    // the camera already evens out its exposure; a dim room only takes a little off
    this.renderer.toneMappingExposure += (THREE.MathUtils.clamp(0.85 + (L - 0.45) * 0.4, 0.7, 1.0) - this.renderer.toneMappingExposure) * 0.4;
  }

  sm(key, x, t, minCut = 1.2, beta = 0.6) {
    let f = this.filters.get(key);
    if (!f) { f = new OneEuro(minCut, beta); this.filters.set(key, f); }
    return f.f(x, t);
  }

  // Pose → joints in the camera's space (metres). Returns false when there is no body.
  track(res, t) {
    const lm0 = res?.landmarks?.[0], wl0 = res?.worldLandmarks?.[0];
    if (!lm0 || !wl0) { this.lost = (this.lost || 0) + 1; if (this.lost > 8) this.filters.forEach(f => f.reset()); return this.lost <= 8 && this.joints != null; }
    if ((lm0[L_SH].visibility ?? 1) < 0.5 || (lm0[R_SH].visibility ?? 1) < 0.5) return false;
    this.lost = 0;
    const swap = this.face.swap;
    const at = i => swap && SWAP[i] != null ? SWAP[i] : i;
    const W = this.W, H = this.H, f = this.f;
    // depth of the hips from the body's size on the picture
    const px = i => ({ x: lm0[at(i)].x * W, y: lm0[at(i)].y * H });
    const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    const pairs = [[L_SH, R_SH], [L_HIP, R_HIP], [L_SH, L_HIP], [R_SH, R_HIP]];
    const ratios = pairs.map(([a, b]) => dist3(wl0[a], wl0[b]) / Math.max(dist2(px(a), px(b)), 1)).sort((a, b) => a - b);
    const D = this.sm('D', f * (ratios[1] + ratios[2]) / 2, t, 0.6, 0.02);
    const J = this.joints ||= {};
    for (const i of USED) {
      const s = at(i);
      const x = this.sm(`x${i}`, lm0[s].x, t, 1.5, 5), y = this.sm(`y${i}`, lm0[s].y, t, 1.5, 5), z = this.sm(`z${i}`, wl0[s].z, t, 0.8, 2);
      const d = D + z;
      const p = (J[i] ||= { p: new THREE.Vector3(), v: 0, u: 0, w: 0 });
      p.p.set((x * W - W / 2) * d / f, -(y * H - H / 2) * d / f, -d);
      p.v = lm0[s].visibility ?? 1; p.u = x; p.w = y;
    }
    this.facing();
    if (this.model) this.pose3d(t);
    return true;
  }

  // Facing the camera or away: the face's share of the body on the picture decides. When it
  // disagrees with the pose model's left and right, they are swapped from the next frame on.
  facing() {
    const J = this.joints;
    const left = J[L_SH].p.clone().sub(J[R_SH].p);
    const fwdZ = left.x; // forward = left × up (pose3d); with up about +Y its z is about left.x
    const fr = this.face.frac;
    const st = this.face;
    if (fr < 0.006) st.backN = (st.backN || 0) + 1; else st.backN = 0;
    if (fr > 0.02) st.frontN = (st.frontN || 0) + 1; else st.frontN = 0;
    if (st.backN > 6) st.back = true;
    if (st.frontN > 3) st.back = false;
    const square = Math.abs(left.x) > Math.abs(left.z) * 0.6; // not side-on
    if (square) {
      const wantFwd = st.back ? -1 : 1;
      if (Math.sign(fwdZ) !== wantFwd && Math.abs(fwdZ) > 0.05) { st.swap = !st.swap; this.filters.forEach(f => f.reset()); }
    }
  }

  pose3d(t) {
    const J = this.joints, M = this.model, { b, rest } = M;
    const P = i => J[i].p;
    const mid = (a, c) => P(a).clone().add(P(c)).multiplyScalar(0.5);
    const hip = mid(L_HIP, R_HIP), sh = mid(L_SH, R_SH);
    const up = sh.clone().sub(hip).normalize();
    const frame = (l) => {
      const x = l.clone().sub(up.clone().multiplyScalar(l.dot(up))).normalize();
      const z = new THREE.Vector3().crossVectors(x, up).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z));
    };
    const qHip = frame(P(L_HIP).clone().sub(P(R_HIP)));
    const qSh = frame(P(L_SH).clone().sub(P(R_SH)));
    // size: shoulder width, a touch more for the cloth
    const shW = P(L_SH).distanceTo(P(R_SH));
    const s = M.scale = M.scale == null ? shW / rest.shW : M.scale + (shW / rest.shW - M.scale) * 0.25;
    const root = M.root;
    root.scale.setScalar(s * ROOMY);
    root.quaternion.identity();
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);
    // hips: place and turn
    const setWorld = (bone, qWorld, restWorldQ) => {
      const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
      bone.quaternion.copy(pq.invert().multiply(qWorld.clone().multiply(restWorldQ)));
      bone.updateMatrixWorld(true);
    };
    const setWorldPos = (bone, pos) => {
      bone.position.copy(bone.parent.worldToLocal(pos.clone()));
      bone.updateMatrixWorld(true);
    };
    // The piece hangs from the shoulders, as cloth does: the spine keeps the model's length,
    // and the whole body is moved so the model's shoulder line meets the fan's. (The hips are
    // often below the picture, where the pose model only guesses them; they give the lean.)
    for (const bone of [b.lSh, b.rSh, b.lArm, b.rArm]) bone.position.copy(bone.userData.rest.p);
    setWorldPos(b.hips, hip);
    setWorld(b.hips, qHip, rest.hipQ);
    setWorld(b.spine, qHip.clone().slerp(qSh, 0.34), rest.sQ);
    setWorld(b.spine1, qHip.clone().slerp(qSh, 0.67), rest.s1Q);
    setWorld(b.spine2, qSh, rest.s2Q);
    const armMid = b.lArm.getWorldPosition(new THREE.Vector3()).add(b.rArm.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
    // (the shoulder points are the joints' centres; the cloth's seam sits a little lower on the model)
    setWorldPos(b.hips, b.hips.getWorldPosition(new THREE.Vector3()).add(sh.clone().sub(armMid)).addScaledVector(up, -SEAT * s));
    // the twist between hips and shoulders, for the folds
    const twist = new THREE.Quaternion().copy(qHip).invert().multiply(qSh);
    const tw = 2 * Math.atan2(twist.y, twist.w);
    this.uniforms.uTwist.value = THREE.MathUtils.clamp(this.sm('tw', tw, t, 1, 0.3) * 2.2, -1, 1);
    // arms
    const arm = (side, Sh, Arm, Fore, Hand, iS, iE, iW, iI) => {
      const vis = Math.min(J[iE].v, J[iW].v);
      let pE = P(iE), pW = P(iW);
      if (vis < 0.35) { // not seen: let the arm hang by the side
        const out = P(iS).clone().sub(sh).normalize().multiplyScalar(0.06 * s);
        pE = P(iS).clone().add(up.clone().multiplyScalar(-0.3 * s)).add(out);
        pW = pE.clone().add(up.clone().multiplyScalar(-0.26 * s)).add(out);
      }
      const dirU = pE.clone().sub(P(iS)).normalize();
      const dirF = pW.clone().sub(pE).normalize();
      // the collarbone takes a fifth of the arm's swing
      Sh.quaternion.copy(Sh.userData.rest.q);
      Sh.updateMatrixWorld(true);
      aim(Sh, dirU, 0.2, Arm.userData.rest.p);
      setWorldPos(Arm, P(iS));
      aim(Arm, dirU, 1, Fore.userData.rest.p);
      Fore.position.copy(Fore.userData.rest.p).setLength(P(iS).distanceTo(pE) / (s * ROOMY));
      Fore.updateMatrixWorld(true);
      aim(Fore, dirF, 1, Hand.userData.rest.p);
      Hand.position.copy(Hand.userData.rest.p).setLength(pE.distanceTo(pW) / (s * ROOMY));
      Hand.updateMatrixWorld(true);
      const bend = THREE.MathUtils.clamp((1 - dirU.dot(dirF)) / 1.4, 0, 1);
      const down = THREE.MathUtils.clamp((dirU.dot(up.clone().negate()) + 0.2) / 1.2, 0, 1);
      this.uniforms[side === 'L' ? 'uBendL' : 'uBendR'].value = this.sm(`b${side}`, bend, t, 1.5, 0.3);
      this.uniforms[side === 'L' ? 'uDownL' : 'uDownR'].value = this.sm(`d${side}`, down, t, 1.5, 0.3);
      // a hand in front of the body is laid over the piece
      // (picture space, y down, as the shader reads the mask)
      const hu = this.fgU[side === 'L' ? 'handA' : 'handB'].value;
      const front = J[iI].v > 0.4 && J[iI].p.z > hip.z + 0.06 * s;
      hu.set(J[iI].u, J[iI].w, front ? 1 : 0);
    };
    arm('L', b.lSh, b.lArm, b.lFore, b.lHand, L_SH, L_EL, L_WR, L_IX);
    arm('R', b.rSh, b.rArm, b.rFore, b.rHand, R_SH, R_EL, R_WR, R_IX);
  }

  snapshot(type = 'image/jpeg', q = 0.9) {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL(type, q);
  }
}

// Turn a bone (by `weight`) so its child, at `childLocal`, points along `dirWorld`.
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
function aim(bone, dirWorld, weight, childLocal) {
  const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const want = _v.copy(dirWorld).applyQuaternion(pq.clone().invert()).normalize();
  const now = _v2.copy(childLocal).normalize().applyQuaternion(bone.quaternion).normalize();
  _q.setFromUnitVectors(now, want);
  if (weight < 1) _q.slerp(new THREE.Quaternion(), 1 - weight);
  bone.quaternion.premultiply(_q);
  bone.updateMatrixWorld(true);
}

// The average brightness of a texture, so a tint keeps the cloth's own light and dark.
function meanLum(tex) {
  const img = tex?.image;
  if (!img) return 0.5;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) {
      const lin = k => { const x = d[i + k] / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
      s += 0.2126 * lin(0) + 0.7152 * lin(1) + 0.0722 * lin(2);
    }
    return Math.max(0.01, s / (d.length / 4));
  } catch { return 0.5; }
}
