// The look of the 3D view in its light mode (level 0, every device by default), built from six
// game-rendering techniques kept cheap enough for a phone:
//
// - LiteLook: the frame drawn into a multisampled half-float buffer, then one small chain at a
//   quarter of the resolution and below: emissive bloom (whatever outshines white, as screens,
//   light sticks and beams do, glows), volumetric light (that glow streaked out from the stage's
//   lighting rig, as light through haze), and one full-size pass that tone-maps and colour-grades
//   the picture (a film curve, cool shadows and warm highlights once the show is on, saturation,
//   vignette and a little grain).
// - StageMirror: planar reflections on the stage's glossy deck. A second camera, mirrored in the
//   deck, draws only what gives light (screens, beams, lamps, the band) at a quarter of the
//   resolution; the deck reads it back, blurred by its own roughness and stronger at a grazing angle.
// - stageDust: procedural instancing. Thousands of motes of haze over the stage in one draw call,
//   each placed, drifting and twinkling from nothing but its instance number (no per-mote data).
// - deckMaps / brushedMaps: PBR textures made on the device (normal and roughness maps): a stage
//   deck of hardboard panels, worn smoother where people walk, and brushed metal for the trusses.
//
// ?look=off turns LiteLook, the mirror and the dust off (scene3d.js), for comparison.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

const shader = (fragmentShader, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false }));

// Full size to a quarter, bright parts only. Four bilinear taps one pixel off the centre average
// the whole 4 x 4 block. Clamped and NaN-free: one bad pixel spread by the blur would box the picture.
const PRE = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uPx; uniform float uThreshold; uniform float uKnee;
varying vec2 vUv;
vec3 tap(vec2 o) { vec3 c = texture2D(tSrc, vUv + o * uPx).rgb; return any(isnan(c)) ? vec3(0.) : min(c, vec3(8.)); }
void main() {
  vec3 c = 0.25 * (tap(vec2(-1., -1.)) + tap(vec2(1., -1.)) + tap(vec2(-1., 1.)) + tap(vec2(1., 1.)));
  float l = max(c.r, max(c.g, c.b));
  float soft = clamp(l - uThreshold + uKnee, 0., 2. * uKnee);
  soft = soft * soft / (4. * uKnee + 1e-4);
  gl_FragColor = vec4(c * max(soft, l - uThreshold) / max(l, 1e-4), 1.);
}`;

// Dual-filter (Kawase) blur: down halves the size, up doubles it and adds the level above.
const DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
void main() {
  vec2 h = uPx * 0.5;
  vec3 s = texture2D(tSrc, vUv).rgb * 4.;
  s += texture2D(tSrc, vUv - h).rgb + texture2D(tSrc, vUv + h).rgb;
  s += texture2D(tSrc, vUv + vec2(h.x, -h.y)).rgb + texture2D(tSrc, vUv - vec2(h.x, -h.y)).rgb;
  gl_FragColor = vec4(s / 8., 1.);
}`;
const UP = /* glsl */`
uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 uPx; varying vec2 vUv;
void main() {
  vec2 h = uPx * 0.5;
  vec3 s = texture2D(tSrc, vUv + vec2(-h.x * 2., 0.)).rgb + texture2D(tSrc, vUv + vec2(h.x * 2., 0.)).rgb;
  s += texture2D(tSrc, vUv + vec2(0., -h.y * 2.)).rgb + texture2D(tSrc, vUv + vec2(0., h.y * 2.)).rgb;
  s += (texture2D(tSrc, vUv + vec2(-h.x, h.y)).rgb + texture2D(tSrc, vUv + vec2(h.x, h.y)).rgb) * 2.;
  s += (texture2D(tSrc, vUv + vec2(-h.x, -h.y)).rgb + texture2D(tSrc, vUv + vec2(h.x, -h.y)).rgb) * 2.;
  gl_FragColor = vec4(s / 12. + texture2D(tAdd, vUv).rgb, 1.);
}`;

// Light through haze: the bright parts streaked towards the lighting rig's point on screen.
const SHAFT = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uLight; uniform float uAspect; uniform float uDecay; varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 d = (vUv - uLight) / 26.;
  vec2 uv = vUv - d * hash(vUv * 731.7);
  vec3 s = vec3(0.); float w = 1., sum = 0.;
  for (int i = 0; i < 26; i++) { s += texture2D(tSrc, uv).rgb * w; sum += w; w *= uDecay; uv -= d; }
  vec2 r = (vUv - uLight) * vec2(uAspect, 1.);
  gl_FragColor = vec4(s / sum * exp(-dot(r, r) * 0.9), 1.);
}`;

// Tone map (the renderer's own ACES curve and exposure), to sRGB, then the grade.
const FINAL = /* glsl */`
uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tShaft;
uniform float uBloom; uniform float uShaft; uniform float uExposure; uniform float uLive; uniform float uTime;
uniform vec3 uShadow; uniform vec3 uLight; uniform float uContrast; uniform float uSat; uniform float uVignette; uniform float uGrain;
uniform vec2 uRes;
varying vec2 vUv;
vec3 atvRRTFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 atvAces(vec3 c) {
  const mat3 IN = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 OUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  return clamp(OUT * atvRRTFit(IN * (c / 0.6)), 0., 1.);
}
vec3 toSRGB(vec3 c) { return mix(pow(c, vec3(1. / 2.4)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
  c = any(isnan(c)) ? vec3(0.) : max(c, vec3(0.));
  // The chain sums three levels: a third of it is the bloom at strength 1.
  c += texture2D(tBloom, vUv).rgb * (uBloom / 3.) + texture2D(tShaft, vUv).rgb * uShaft;
  c = toSRGB(atvAces(c * uExposure));
  // Film curve round mid-grey, then the split tone: cool shadows, warm highlights.
  c = clamp((c - 0.5) * uContrast + 0.5, 0., 1.);
  c = mix(c, c * c * (3. - 2. * c), 0.18 * uLive);
  float l = luma(c);
  c *= mix(uShadow, uLight, smoothstep(0.08, 0.7, l));
  c = mix(vec3(luma(c)), c, uSat);
  vec2 q = vUv - 0.5;
  c *= 1. - uVignette * smoothstep(0.18, 0.75, dot(q, q) * 2.2);
  c += (hash(vUv * uRes + fract(uTime * 7.3) * 91.7) - 0.5) * uGrain * (1. - l * 0.7);
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;

export class LiteLook {
  constructor(renderer, { small = false } = {}) {
    this.r = renderer;
    const hf = { type: THREE.HalfFloatType, depthBuffer: false };
    this.sceneRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 2 : 4 });
    this.pre = new THREE.WebGLRenderTarget(1, 1, hf);    // 1/4
    this.m1 = new THREE.WebGLRenderTarget(1, 1, hf);     // 1/8
    this.m2 = new THREE.WebGLRenderTarget(1, 1, hf);     // 1/16
    this.u1 = new THREE.WebGLRenderTarget(1, 1, hf);     // 1/8
    this.u0 = new THREE.WebGLRenderTarget(1, 1, hf);     // 1/4
    this.shaft = new THREE.WebGLRenderTarget(1, 1, hf);  // 1/4
    const px = () => ({ value: new THREE.Vector2() });
    this.qPre = shader(PRE, { tSrc: { value: null }, uPx: px(), uThreshold: { value: 2.0 }, uKnee: { value: 0.5 } });
    this.qDown = shader(DOWN, { tSrc: { value: null }, uPx: px() });
    this.qUp = shader(UP, { tSrc: { value: null }, tAdd: { value: null }, uPx: px() });
    this.qShaft = shader(SHAFT, { tSrc: { value: null }, uLight: { value: new THREE.Vector2(0.5, 0.8) }, uAspect: { value: 1 }, uDecay: { value: 0.955 } });
    this.u = {
      tScene: { value: this.sceneRT.texture }, tBloom: { value: this.u0.texture }, tShaft: { value: this.shaft.texture },
      uBloom: { value: 0.6 }, uShaft: { value: 0 }, uExposure: { value: 1 }, uLive: { value: 0 }, uTime: { value: 0 },
      uShadow: { value: new THREE.Vector3(1, 1, 1) }, uLight: { value: new THREE.Vector3(1, 1, 1) },
      uContrast: { value: 1.06 }, uSat: { value: 1.08 }, uVignette: { value: 0.32 }, uGrain: { value: 0.018 }, uRes: { value: new THREE.Vector2(1, 1) },
    };
    this.qFinal = shader(FINAL, this.u);
    this.size = new THREE.Vector2();
    this.w = 0; this.h = 0;
    this.tune = { bloom: 1, shaft: 1 };
  }

  _fit() {
    const s = this.r.getDrawingBufferSize(this.size);
    if (s.x === this.w && s.y === this.h) return;
    this.w = s.x; this.h = s.y;
    const q = (k) => [Math.max(1, Math.round(s.x / k)), Math.max(1, Math.round(s.y / k))];
    this.sceneRT.setSize(s.x, s.y);
    this.pre.setSize(...q(4)); this.u0.setSize(...q(4)); this.shaft.setSize(...q(4));
    this.m1.setSize(...q(8)); this.u1.setSize(...q(8));
    this.m2.setSize(...q(16));
    this.u.uRes.value.set(s.x, s.y);
  }

  _pass(quad, target) { this.r.setRenderTarget(target); quad.render(this.r); }

  // `light`: the lighting rig's point on screen (0..1), or null where it is behind the camera.
  render(scene, camera, { exposure = 1, live = 0, time = 0, bloom = 0.6, shaft = 0, light = null, shadow, highlight }) {
    this._fit();
    const r = this.r, auto = r.autoClear;
    r.setRenderTarget(this.sceneRT);
    r.autoClear = true;
    r.render(scene, camera);
    // Bloom chain.
    const P = this.qPre.material.uniforms;
    P.tSrc.value = this.sceneRT.texture; P.uPx.value.set(1 / this.w, 1 / this.h);
    this._pass(this.qPre, this.pre);
    const D = this.qDown.material.uniforms, U = this.qUp.material.uniforms;
    D.tSrc.value = this.pre.texture; D.uPx.value.set(1 / this.pre.width, 1 / this.pre.height); this._pass(this.qDown, this.m1);
    D.tSrc.value = this.m1.texture; D.uPx.value.set(1 / this.m1.width, 1 / this.m1.height); this._pass(this.qDown, this.m2);
    U.tSrc.value = this.m2.texture; U.tAdd.value = this.m1.texture; U.uPx.value.set(1 / this.m2.width, 1 / this.m2.height); this._pass(this.qUp, this.u1);
    U.tSrc.value = this.u1.texture; U.tAdd.value = this.pre.texture; U.uPx.value.set(1 / this.u1.width, 1 / this.u1.height); this._pass(this.qUp, this.u0);
    // Volumetric light.
    const on = shaft > 0.001 && light;
    if (on) {
      const S = this.qShaft.material.uniforms;
      S.tSrc.value = this.u1.texture; S.uLight.value.copy(light); S.uAspect.value = this.w / this.h;
      this._pass(this.qShaft, this.shaft);
    }
    const u = this.u;
    u.uBloom.value = bloom * this.tune.bloom; u.uShaft.value = on ? shaft * this.tune.shaft : 0; u.uExposure.value = exposure; u.uLive.value = live; u.uTime.value = time;
    // The grade comes in with the show's lights: neutral with the house lights up.
    u.uShadow.value.set(1, 1, 1).lerp(shadow || TINT.shadow, live);
    u.uLight.value.set(1, 1, 1).lerp(highlight || TINT.light, live);
    u.uContrast.value = 1.02 + 0.05 * live;
    u.uSat.value = 1.05 + 0.1 * live;
    this._pass(this.qFinal, null);
    r.autoClear = auto;
  }

  dispose() {
    for (const t of [this.sceneRT, this.pre, this.m1, this.m2, this.u1, this.u0, this.shaft]) t.dispose();
    for (const q of [this.qPre, this.qDown, this.qUp, this.qShaft, this.qFinal]) { q.material.dispose(); q.dispose(); }
  }
}

const TINT = { shadow: new THREE.Vector3(0.9, 0.97, 1.12), light: new THREE.Vector3(1.07, 1.0, 0.9) };

// ---------- planar reflections ----------

// The layer the mirror camera draws: what gives light (StageMirror.collect).
export const GLOW_LAYER = 3;

export class StageMirror {
  constructor(renderer, y, { small = false } = {}) {
    this.r = renderer;
    this.y = y;
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 0 : 2 });
    this.cam = new THREE.PerspectiveCamera();
    this.cam.layers.set(GLOW_LAYER);
    this.uniforms = { tMirror: { value: this.rt.texture }, uMirrorMat: { value: new THREE.Matrix4() }, uMirrorK: { value: 0 } };
    this.size = new THREE.Vector2();
    this._v = { a: new THREE.Vector3(), b: new THREE.Vector3(), n: new THREE.Vector3(0, 1, 0), p: new THREE.Vector3(0, y, 0), rot: new THREE.Matrix4() };
  }

  // Puts what gives light in the scene on GLOW_LAYER (as well as where it is).
  collect(scene, extra = []) {
    scene.traverse(o => {
      if (!o.isMesh && !o.isPoints) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      const glows = ms.some(m => m && (m.userData?.beam || m.userData?.glow
        || (m.isShaderMaterial && m.uniforms?.uPix)
        || (m.isMeshBasicMaterial && m.toneMapped === false)
        || (m.emissive && m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.05)));
      if (glows) o.layers.enable(GLOW_LAYER);
    });
    for (const g of extra) g?.traverse(o => o.layers.enable(GLOW_LAYER));
  }

  // Patches the deck's material to read the reflection back.
  patch(mat) {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = 'uniform mat4 uMirrorMat; varying vec4 vMirror;\n' + sh.vertexShader
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vMirror = uMirrorMat * modelMatrix * vec4(transformed, 1.0);');
      sh.fragmentShader = 'uniform sampler2D tMirror; uniform float uMirrorK; varying vec4 vMirror;\n' + sh.fragmentShader
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (uMirrorK > 0.001 && vMirror.w > 0.0) {
    // The normal map's bumps ripple the reflection; roughness blurs it and dims it.
    vec2 muv = vMirror.xy / vMirror.w + (normal.xy - nonPerturbedNormal.xy) * 0.05;
    float br = roughnessFactor * 0.022;
    vec3 refl = texture2D(tMirror, muv).rgb * 0.36;
    refl += (texture2D(tMirror, muv + vec2(br, 0.)).rgb + texture2D(tMirror, muv - vec2(br, 0.)).rgb
      + texture2D(tMirror, muv + vec2(0., br)).rgb + texture2D(tMirror, muv - vec2(0., br)).rgb) * 0.16;
    float facing = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
    float fres = 0.08 + 0.92 * pow(1. - facing, 4.);
    totalEmissiveRadiance += min(refl, vec3(24.)) * fres * (1. - 0.75 * roughnessFactor) * uMirrorK;
  }`);
    };
    mat.customProgramCacheKey = () => 'stage-mirror';
    mat.needsUpdate = true;
  }

  render(scene, camera, k) {
    const v = this._v, cam = this.cam;
    camera.getWorldPosition(v.a);
    this.uniforms.uMirrorK.value = v.a.y > this.y + 0.05 ? k : 0;
    if (this.uniforms.uMirrorK.value <= 0) return;
    const s = this.r.getDrawingBufferSize(this.size);
    const w = Math.max(1, Math.round(s.x / 4)), h = Math.max(1, Math.round(s.y / 4));
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    // Reflector.js's mirrored camera, about the plane y = this.y.
    const view = v.a.clone().sub(v.p).reflect(v.n).negate().add(v.p);
    v.rot.extractRotation(camera.matrixWorld);
    const look = v.b.set(0, 0, -1).applyMatrix4(v.rot).add(v.a);
    const target = v.p.clone().sub(look).reflect(v.n).negate().add(v.p);
    cam.position.copy(view);
    cam.up.set(0, 1, 0).applyMatrix4(v.rot).reflect(v.n);
    cam.lookAt(target);
    cam.near = camera.near; cam.far = camera.far;
    cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix);
    this.uniforms.uMirrorMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const r = this.r, prev = r.getRenderTarget(), shadows = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, cam);
    r.setRenderTarget(prev);
    r.shadowMap.autoUpdate = shadows;
  }

  dispose() { this.rt.dispose(); }
}

// ---------- procedural instancing ----------

// Haze motes over a stage: `box` = [cx, cy, cz, hx, hy, hz]. Every mote's place, drift, size and
// twinkle come from its instance number, so the geometry is one quad and there is no per-mote data.
export function stageDust(box, n, color = '#ffd2a8') {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLive: { value: 0 }, uBox: { value: new THREE.Vector3(...box.slice(0, 3)) }, uHalf: { value: new THREE.Vector3(...box.slice(3)) }, uColor: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */`
      uniform float uTime; uniform vec3 uBox; uniform vec3 uHalf;
      varying vec2 vQ; varying float vA;
      vec3 hash3(float n) { return fract(sin(vec3(n, n + 1.7, n + 3.1) * vec3(43758.5453, 22578.1459, 19642.3490))); }
      void main() {
        float id = float(gl_InstanceID);
        vec3 h = hash3(id * 0.731 + 0.17);
        vec3 h2 = hash3(id * 1.913 + 5.3);
        vec3 p = uBox + (h * 2. - 1.) * uHalf;
        // A slow wander: rising in the stage's heat, swaying, wrapping round inside the box.
        p.y = uBox.y - uHalf.y + mod(p.y - uBox.y + uHalf.y + uTime * (0.05 + 0.12 * h2.x), 2. * uHalf.y);
        p.x += sin(uTime * (0.2 + 0.3 * h2.y) + id) * 0.6;
        p.z += cos(uTime * (0.17 + 0.25 * h2.z) + id * 1.3) * 0.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float size = 0.018 + 0.05 * h2.x * h2.x;
        mv.xy += position.xy * size;
        vQ = position.xy;
        // Twinkle as each mote turns through the light, gone right in front of the lens and far off.
        float tw = pow(0.5 + 0.5 * sin(uTime * (0.8 + 2.2 * h2.z) + id * 3.7), 6.);
        float d = -mv.z;
        vA = (0.15 + 1.6 * tw) * smoothstep(1.5, 5., d) * (1. - smoothstep(60., 110., d));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uLive; varying vec2 vQ; varying float vA;
      void main() { float f = max(0., 1. - dot(vQ, vQ)); gl_FragColor = vec4(uColor * f * f * vA * (0.25 + 0.75 * uLive), 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  m.userData.glow = true;
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.userData.noShadow = true;
  mesh.renderOrder = 5;
  return mesh;
}

// ---------- PBR textures, made on the device ----------

function noiseField(size, seed, octaves) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const grid = [];
  const base = 8;
  for (let o = 0; o < octaves; o++) {
    const n = base << o, g = new Float32Array(n * n);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    grid.push([n, g]);
  }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0, a = 0.5, tot = 0;
    for (const [n, g] of grid) {
      const fx = x / size * n, fy = y / size * n, ix = Math.floor(fx), iy = Math.floor(fy);
      const tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (i, j) => g[((j % n) * n) + (i % n)];
      v += a * ((at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy);
      tot += a; a *= 0.5;
    }
    out[y * size + x] = v / tot;
  }
  return out;
}

function toTextures(size, height, rough, strength) {
  const nc = document.createElement('canvas'), rc = document.createElement('canvas');
  nc.width = nc.height = rc.width = rc.height = size;
  const ni = nc.getContext('2d').createImageData(size, size), ri = rc.getContext('2d').createImageData(size, size);
  const H = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    ni.data[i] = (-dx / l * 0.5 + 0.5) * 255; ni.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; ni.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; ni.data[i + 3] = 255;
    const r = Math.max(0, Math.min(1, rough[y * size + x])) * 255;
    ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = r; ri.data[i + 3] = 255;
  }
  nc.getContext('2d').putImageData(ni, 0, 0); rc.getContext('2d').putImageData(ri, 0, 0);
  const wrap = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  return { normalMap: wrap(nc), roughnessMap: wrap(rc) };
}

let deckSet = null, metalSet = null;

// A stage deck: 1.22 x 2.44 m hardboard panels (one texture = 4.88 m square: four across, two
// down), a fine grain, seams, and patches worn smoother (shinier) where people walk.
export function deckMaps() {
  if (deckSet) return deckSet;
  const S = 256, grain = noiseField(S, 7, 5), wear = noiseField(S, 31, 3);
  const h = new Float32Array(S * S), r = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, sx = (x % (S / 4)), sy = (y % (S / 2));
    const seam = (sx < 1 || sy < 1) ? -1 : 0;
    h[i] = grain[i] * 0.6 + seam * 0.8;
    const worn = Math.max(0, wear[i] - 0.45) * 2.2;
    r[i] = 0.62 - worn * 0.42 + (grain[i] - 0.5) * 0.12 + (seam ? 0.25 : 0);
  }
  deckSet = toTextures(S, h, r, 2.2);
  return deckSet;
}

// Brushed metal: fine streaks along the length (the texture's v).
export function brushedMaps() {
  if (metalSet) return metalSet;
  const S = 128, n = noiseField(S, 13, 4);
  const h = new Float32Array(S * S), r = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    let row = 0;
    for (let x = 0; x < S; x++) row += n[y * S + x];
    row /= S;
    for (let x = 0; x < S; x++) {
      const i = y * S + x, streak = (n[((y * 7) % S) * S + x] * 0.5 + row * 0.5);
      h[i] = streak * 0.4;
      r[i] = 0.28 + (streak - 0.5) * 0.3;
    }
  }
  metalSet = toTextures(S, h, r, 1.2);
  return metalSet;
}
