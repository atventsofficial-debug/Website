// Advanced mode: the people round your seat as real, textured, animated humans.
//
// The ordinary crowd (crowd3d.js) is one body shape coloured per person, posed on the GPU, so
// tens of thousands of people cost almost nothing. Advanced mode keeps it for the far stands
// and swaps the nearest few dozen people in front of the seat for real characters: textured
// faces, hair, clothes and hands, each skinned to a full skeleton and moved by motion-captured
// clips (clapping, cheering, waving a light stick). They are loaded only when advanced mode is
// switched on (assets/crowd/real/, about 6 MB for all of them, most of it textures).
//
// The characters and clips are Mixamo's (Adobe): free for use in products, built offline into
// small files (scripts/real-crowd/README.md). Bone names are stored without Mixamo's prefix
// ("Hips", "RightHand"), so every clip plays on every character.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const BASE = 'assets/crowd/real/';
const V = 2;
const SEAT_HIPS = 0.5;
// Women and men, so a row reads as a real mix of people.
export const REAL_PEOPLE = ['Sophie', 'James', 'Megan', 'Adam', 'Louise', 'Joe', 'Jody', 'Leonard', 'Elizabeth', 'Bryce', 'Martha', 'Brian'];

// What people do once the show is on: a clip for the body, and for `stick` the right arm
// raised over it holding a light stick (aimed each frame, so it reads on every character).
// Everyone stands: in advanced mode the house is on its feet for the show, as at a real one.
export const MOVES = [
  { clip: 'Happy_Idle', w: 4, stick: true },
  { clip: 'Neutral_Idle', w: 3, stick: true },
  { clip: 'Unarmed_Idle_01', w: 2, stick: true },
  { clip: 'Excited', w: 2, stick: true },
  { clip: 'Clapping', w: 3 },
  { clip: 'Victory_Idle', w: 1 },
  { clip: 'Shake_Fist', w: 1 },
  { clip: 'Waving', w: 1 },
  { clip: 'Neutral_Idle', w: 1 },
];
// Seated (the show panel's Everyone: Seated): the same, in a seat (assets/crowd/real/seated.json,
// shorter clips at 12 frames a second, loaded with the rest).
export const SEATED_MOVES = [
  { clip: 'Sitting_Idle', w: 4, stick: true },
  { clip: 'Sitting_Clap', w: 3 },
  { clip: 'Sitting_Thumbs_Up', w: 1, stick: true },
];
export const MOVE_CLIPS = [...new Set(MOVES.map(m => m.clip))];
export const SEATED_CLIPS = [...new Set(SEATED_MOVES.map(m => m.clip))];

let lib = null;

// The clips were captured on one skeleton; every character's bones rest a little differently
// (other lengths, other local axes). So a clip is moved over in world space: each bone turns
// away from its own rest exactly as the source bone turned away from the source's rest, which
// is right as long as both rest the same way (Mixamo's T-pose). Done once per character and
// clip, the first time that pair is asked for.
function sourceFrames(json) {
  const rest = json.rest, idx = new Map(rest.map((r, i) => [r[0], i]));
  const parent = rest.map(r => (r[1] == null ? -1 : idx.get(r[1])));
  const restQ = rest.map(r => new THREE.Quaternion(r[2], r[3], r[4], r[5]));
  const restW = [];
  restQ.forEach((q, i) => { restW[i] = parent[i] < 0 ? q.clone() : restW[parent[i]].clone().multiply(q); });
  const restInv = restW.map(q => q.clone().invert());
  const clips = new Map();
  for (const [name, c] of Object.entries(json.clips)) {
    const n = Math.max(1, Math.round(c.d * json.fps) + 1);
    const times = Array.from({ length: n }, (_, f) => Math.min(c.d, f / json.fps));
    const local = rest.map((r, i) => times.map(() => restQ[i]));
    let hips = null;
    for (const [bone, path, ts, vals] of c.tracks) {
      if (path === 'translation') { hips = { ts, vals }; continue; }
      const i = idx.get(bone);
      if (i == null) continue;
      local[i] = times.map((t, f) => {
        const k = ts.length === 1 ? 0 : Math.min(ts.length - 1, f);
        return new THREE.Quaternion(vals[k * 4], vals[k * 4 + 1], vals[k * 4 + 2], vals[k * 4 + 3]);
      });
    }
    // per frame, per bone: the source's world turn away from its rest (D = W * restW^-1)
    const delta = times.map((t, f) => {
      const W = [], D = [];
      for (let i = 0; i < rest.length; i++) {
        W[i] = parent[i] < 0 ? local[i][f].clone() : W[parent[i]].clone().multiply(local[i][f]);
        D[i] = W[i].clone().multiply(restInv[i]);
      }
      return D;
    });
    clips.set(name, { name, d: c.d, times, delta, hips, srcHipsY: rest[0][6] });
  }
  return { rest, parent, clips };
}

function retarget(src, clip, body, hipsY) {
  const bones = new Map();
  body.traverse(o => { if (o.isBone) bones.set(o.name, o); });
  const { rest, parent } = src;
  const restW = [], have = [];
  // the character's own rest, in world terms
  rest.forEach((r, i) => {
    const b = bones.get(r[0]);
    have[i] = !!b;
    const q = b ? b.quaternion : new THREE.Quaternion();
    restW[i] = parent[i] < 0 ? q.clone() : restW[parent[i]].clone().multiply(q);
  });
  const tracks = [];
  const vals = rest.map(() => new Float32Array(clip.times.length * 4));
  const W = [], inv = new THREE.Quaternion();
  clip.delta.forEach((D, f) => {
    for (let i = 0; i < rest.length; i++) {
      W[i] = D[i].clone().multiply(restW[i]);
      const l = parent[i] < 0 ? W[i] : inv.copy(W[parent[i]]).invert().multiply(W[i]);
      vals[i].set([l.x, l.y, l.z, l.w], f * 4);
    }
  });
  rest.forEach((r, i) => { if (have[i]) tracks.push(new THREE.QuaternionKeyframeTrack(`${r[0]}.quaternion`, clip.times, vals[i])); });
  if (clip.hips) {
    const k = hipsY / clip.srcHipsY, h = clip.hips;
    tracks.push(new THREE.VectorKeyframeTrack('Hips.position', h.ts.length === 1 ? [0] : h.ts, h.vals.map(x => x * k)));
  }
  return new THREE.AnimationClip(clip.name, clip.d, tracks);
}

// One character's version of a clip, made the first time it is asked for.
export function clipFor(name, clipName) {
  const p = lib?.people.get(name), c = lib?.src?.clips.get(clipName);
  if (!p || !c) return null;
  p.clips ||= new Map();
  if (!p.clips.has(clipName)) p.clips.set(clipName, retarget(c.src || lib.src, c, p.root, p.hipsY));
  return p.clips.get(clipName);
}

// Loads the clips and the characters, a few at a time; `onPerson(name)` as each arrives, so
// the first ones can stand in while the rest load. Resolves with everything.
export function loadRealPeople(onPerson = null) {
  if (lib) { if (onPerson) lib.ready.then(() => lib.people.forEach((_, n) => onPerson(n))); return lib.ready; }
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  lib = { people: new Map(), clips: null };
  const clips = Promise.all([
    fetch(`${BASE}moves.json?v=${V}`).then(r => r.json()),
    fetch(`${BASE}seated.json?v=${V}`).then(r => r.json()).catch(() => null),
  ]).then(([j, sj]) => {
    lib.src = sourceFrames(j);
    lib.clips = lib.src.clips;
    // The seated clips keep their own source skeleton (retarget reads it from the clip).
    // Their hips stay put (the clips were captured over a chair at another height): the body
    // is set down so the hips rest on the seat instead (place).
    if (sj) { const ss = sourceFrames(sj); for (const [k, c] of ss.clips) lib.clips.set(k, { ...c, src: ss, hips: null }); }
  });
  const one = name => new Promise(res => loader.load(`${BASE}${name}.glb?v=${V}`, g => {
    const root = g.scene;
    let hipsY = 1;
    root.traverse(o => {
      if (o.isBone && o.name === 'Hips') hipsY = o.position.y;
      if (o.isMesh) {
        o.frustumCulled = false;
        o.castShadow = false;
        const m = o.material;
        m.envMapIntensity = 0.18;
        m.roughness = 0.75;
        m.metalness = 0;
        if (m.map) m.map.anisotropy = 4;
      }
    });
    lib.people.set(name, { root, hipsY });
    clips.then(() => onPerson?.(name));
    res();
  }, undefined, () => res()));
  lib.ready = clips.then(async () => {
    const queue = [...REAL_PEOPLE];
    const workers = Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); });
    await Promise.all(workers);
    return lib;
  });
  return lib.ready;
}

// A light stick: a pale grip and a frosted head that glows (the bloom pass picks it up).
let stickGeo = null;
function stickMesh(head) {
  stickGeo ||= {
    grip: new THREE.CylinderGeometry(0.014, 0.017, 0.16, 10).translate(0, 0.0, 0),
    head: new THREE.CylinderGeometry(0.03, 0.026, 0.07, 18).translate(0, 0.11, 0),
  };
  const g = new THREE.Group();
  g.add(new THREE.Mesh(stickGeo.grip, new THREE.MeshStandardMaterial({ color: '#e4e4ea', roughness: 0.35 })));
  g.add(new THREE.Mesh(stickGeo.head, head));
  return g;
}

// Each person's own look, so twelve characters make a crowd that never repeats: the clothes
// turned to another colour (the hue rotated, lighter or darker), the skin warmer or paler
// (most of a Jakarta crowd is tan to brown), the hair near black, brown or dyed. The skin is
// told apart from the clothes in the texture by its colour (warm, middling saturation), so
// it stays skin whatever the clothes become. One shader for everyone, its numbers per person.
const LOOK_GLSL = {
  head: `uniform float uHue; uniform float uVal; uniform float uSat; uniform vec3 uSkin; uniform vec3 uHair; uniform float uIsHair;
    vec3 atvHue(vec3 c, float a) {
      const mat3 toY = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
      const mat3 toR = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
      vec3 y = toY * c; float h = atan(y.z, y.y) + a, ch = length(y.yz);
      return max(toR * vec3(y.x, ch * cos(h), ch * sin(h)), 0.0);
    }`,
  body: `{
      vec3 c = diffuseColor.rgb;
      if (uIsHair > 0.5) {
        float l = dot(c, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = uHair * (0.55 + 2.4 * l);
      } else {
        vec3 g = sqrt(c);
        float mx = max(g.r, max(g.g, g.b)), mn = min(g.r, min(g.g, g.b));
        float sat = (mx - mn) / max(mx, 1e-3);
        float skin = step(g.b, g.g) * step(g.g, g.r) * smoothstep(0.06, 0.16, sat) * (1.0 - smoothstep(0.6, 0.75, sat))
          * smoothstep(0.1, 0.2, g.r) * smoothstep(0.01, 0.04, g.r - g.g) * (1.0 - smoothstep(0.97, 1.0, g.g / max(g.r, 1e-3)));
        vec3 cl = atvHue(c, uHue);
        float lc = dot(cl, vec3(0.3, 0.59, 0.11));
        cl = mix(vec3(lc), cl, uSat) * uVal;
        diffuseColor.rgb = mix(cl, c * uSkin, skin);
      }
    }`,
};
const SKINS = [[1, 1, 1], [0.93, 0.84, 0.74], [0.86, 0.72, 0.58], [0.78, 0.62, 0.48], [0.68, 0.52, 0.4], [0.9, 0.78, 0.66]];
const HAIRS = ['#1a1512', '#221a15', '#2a1f17', '#3a281b', '#1e1916', '#4a3323', '#6a4528', '#7a2e24', '#8a6a45', '#171515'];
function lookFor(r) {
  const keep = r() < 0.25;
  return {
    hue: keep ? 0 : (r() - 0.5) * Math.PI * 2,
    val: keep ? 1 : 0.55 + r() * 0.65,
    sat: keep ? 1 : 0.55 + r() * 0.75,
    skin: SKINS[Math.floor(r() * SKINS.length)],
    hair: new THREE.Color(HAIRS[Math.floor(r() * HAIRS.length)]),
  };
}
function dressUp(body, look) {
  body.traverse(o => {
    if (!o.isMesh) return;
    const src = o.material;
    const m = src.clone();
    const hair = /hair|lash|brow/i.test(src.name);
    const u = { uHue: { value: look.hue }, uVal: { value: look.val }, uSat: { value: look.sat }, uSkin: { value: new THREE.Vector3(...look.skin) }, uHair: { value: look.hair }, uIsHair: { value: hair ? 1 : 0 } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.fragmentShader = LOOK_GLSL.head + '\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + LOOK_GLSL.body);
    };
    m.customProgramCacheKey = () => 'atv-real-look';
    o.material = m;
  });
}

const pickW = (list, r) => {
  let t = list.reduce((a, m) => a + m.w, 0) * r;
  for (const m of list) { t -= m.w; if (t <= 0) return m; }
  return list[list.length - 1];
};

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();

// Turns `bone` so the line from it to `child` points along `dir` (world).
function aim(bone, child, dir) {
  bone.getWorldPosition(_a);
  child.getWorldPosition(_b);
  _c.subVectors(_b, _a).normalize();
  _q.setFromUnitVectors(_c, dir);
  bone.getWorldQuaternion(_q2);
  _q2.premultiply(_q);
  bone.parent.getWorldQuaternion(_q).invert();
  bone.quaternion.copy(_q.multiply(_q2));
  bone.updateMatrixWorld(true);
}

// The real people in one scene. `place(list)`: [{ x, y, z, yaw, seed }] (y: the floor under
// their feet); everyone else stays in the ordinary crowd.
export class RealCrowd {
  constructor(scene, { stickColor = '#d8c8ff' } = {}) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'real-crowd';
    scene.add(this.group);
    this.people = [];
    this.headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(stickColor).multiplyScalar(1.05), toneMapped: false });
    this.time = 0;
  }

  setStickColor(c) { this.headMat.color.set(c).multiplyScalar(1.25); }

  place(list, { seated = false } = {}) {
    this.clear();
    if (!lib?.clips) return;
    const names = [...lib.people.keys()];
    if (!names.length) return;
    // The list comes nearest first: going round every character in turn (in an order of its
    // own for each seat) keeps the same face from standing twice in the first rows.
    let o = (list[0]?.seed || 1) * 7;
    const order = names.map(n => [n, ((o = (o * 16807) % 2147483647) / 2147483647)]).sort((a, b) => a[1] - b[1]).map(a => a[0]);
    list.forEach((p, i) => {
      let s = (p.seed * 9301 + 49297) % 2147483647 || 1;
      const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      r(); r();
      const name = order[i % order.length];
      const src = lib.people.get(name);
      const body = cloneSkinned(src.root);
      dressUp(body, lookFor(r));
      const move = pickW(seated ? SEATED_MOVES : MOVES, r());
      const clip = clipFor(name, move.clip);
      body.position.set(p.x, p.y, p.z);
      // Mixamo people face +z; the venue's people face -z turned by yaw.
      body.rotation.y = p.yaw + Math.PI + (r() - 0.5) * 0.3;
      const h = 0.95 + r() * 0.09;
      body.scale.setScalar(h);
      // Seated: the hips on the pan, about half a metre up.
      if (seated) body.position.y = p.y + SEAT_HIPS - src.hipsY * h;
      const mixer = new THREE.AnimationMixer(body);
      if (clip) {
        const a = mixer.clipAction(clip);
        a.time = r() * clip.duration;
        a.timeScale = 0.85 + r() * 0.3;
        a.play();
      }
      const person = { body, mixer, phase: r() * Math.PI * 2, tempo: 1.6 + r() * 0.5, lean: (r() - 0.3) * 0.5, reach: 0.15 + r() * 0.35 };
      if (move.stick) {
        const bones = {};
        body.traverse(o => { if (o.isBone) bones[o.name] = o; });
        if (bones.RightArm && bones.RightForeArm && bones.RightHand) {
          person.arm = bones;
          person.stick = stickMesh(this.headMat);
          this.group.add(person.stick);
        }
      }
      this.group.add(body);
      this.people.push(person);
    });
  }

  // Per frame: the clips move on (at most 30 times a second), then the raised arms are aimed
  // over them, swaying to the beat, and each light stick follows its hand.
  update(dt) {
    this._acc = (this._acc || 0) + dt;
    this.time += dt;
    if (this._acc < 1 / 30) return;
    const step = this._acc;
    this._acc = 0;
    const t = this.time;
    for (const p of this.people) {
      p.mixer.update(step);
      if (!p.arm) continue;
      p.body.updateMatrixWorld(true);
      const { RightArm: sh, RightForeArm: el, RightHand: hd } = p.arm;
      // The body's own axes: forward (towards the stage), right.
      _m.extractRotation(p.body.matrixWorld);
      const fwd = _d.set(0, 0, 1).applyMatrix4(_m);
      const right = new THREE.Vector3(-1, 0, 0).applyMatrix4(_m);
      const sway = Math.sin(t * p.tempo + p.phase);
      const up = new THREE.Vector3().copy(UP).multiplyScalar(1)
        .addScaledVector(fwd, p.reach + 0.08 * Math.sin(t * p.tempo * 2 + p.phase))
        .addScaledVector(right, 0.12 + p.lean * 0.4 + sway * 0.32).normalize();
      aim(sh, el, up);
      const fore = up.clone().addScaledVector(fwd, 0.18).addScaledVector(right, sway * 0.12).normalize();
      aim(el, hd, fore);
      hd.getWorldPosition(_a);
      p.stick.position.copy(_a).addScaledVector(fore, 0.07);
      p.stick.quaternion.setFromUnitVectors(UP, fore);
    }
  }

  setVisible(on) { this.group.visible = on; }

  clear() {
    for (const p of this.people) {
      p.mixer.stopAllAction();
      this.group.remove(p.body);
      p.body.traverse(o => { if (o.isMesh) o.material.dispose(); });
      if (p.stick) this.group.remove(p.stick);
    }
    this.people = [];
  }

  dispose() {
    this.clear();
    this.headMat.dispose();
    this.scene.remove(this.group);
  }
}
