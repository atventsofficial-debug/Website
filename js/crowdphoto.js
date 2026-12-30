// A concert's crowd as photographs (?crowd=3d brings back the 3D figures): every person a cut-out photo of a real-looking
// fan, standing upright and turned to the camera round its own vertical axis, the back of the
// person when they face away from the camera, the front when they face it. One draw call and
// four corners a person, so it costs less than the light 3D figure; the photos come from one
// atlas (assets/crowd/photo-atlas.webp, rects in crowdphoto-atlas.js).
import * as THREE from 'three';
import { ATLAS } from './crowdphoto-atlas.js';

const VERT = /* glsl */`
attribute vec4 aSpot;   // x, y, z, yaw
attribute vec4 aWho;    // scale, seated, back photo, front photo
uniform vec4 uRect[${ATLAS.rects.length}]; uniform float uH[${ATLAS.rects.length}];
uniform vec3 uPick; uniform float uPickOn;
varying vec2 vUv; varying float vShade; varying float vPicked;
void main() {
  vec3 at = aSpot.xyz;
  vec3 toCam = cameraPosition - at;
  vec2 face = vec2(-sin(aSpot.w), -cos(aSpot.w));
  bool front = dot(face, toCam.xz) > 0.;
  int k = int(front ? aWho.w : aWho.z);
  vec4 r = uRect[k];
  // r: u0, v0 (bottom left), u1, v1. How wide the photo is for its height, in metres.
  float h = uH[k] * aWho.x;
  float asp = (r.z - r.x) / (r.w - r.y) * ${ATLAS.aspect.toFixed(4)};
  vec3 right = normalize(vec3(toCam.z, 0., -toCam.x) + 1e-5);
  // Feet on the floor; seated, the legs go down behind the seat in front.
  vec3 base = at + vec3(0., -0.42 * aWho.x - aWho.y * 0.5, 0.);
  // One fan picked from the list: a little bigger, lit green; everyone else fades back.
  vPicked = uPickOn * (1. - step(0.22, distance(at, uPick)));
  h *= 1. + 0.3 * vPicked;
  vec3 p = base + right * position.x * h * asp + vec3(0., position.y * h, 0.);
  vUv = vec2(mix(r.x, r.z, position.x + 0.5), mix(r.y, r.w, position.y));
  vShade = 0.92 + 0.16 * fract(sin(dot(at.xz, vec2(12.9898, 78.233))) * 43758.5);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const FRAG = /* glsl */`
uniform sampler2D uMap; uniform float uLive; uniform vec3 uTint; uniform float uPickOn;
varying vec2 vUv; varying float vShade; varying float vPicked;
void main() {
  vec4 t = texture2D(uMap, vUv);
  if (t.a < 0.5) discard;
  // House lights up: lit as photographed. Show on: the stage's coloured wash, dimmer.
  vec3 c = t.rgb * vShade * mix(vec3(1.), uTint * 0.72, uLive);
  float g = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(c, vec3(g * 0.2), uPickOn * (1. - vPicked) * 0.92);
  c = mix(c, vec3(0.3, 1.0, 0.35), vPicked * 0.55);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function photoCrowd(crowd) {
  const n = crowd.n, M = crowd.data.matrix, L = crowd.data.look;
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  geo.index = quad.index; geo.attributes.position = quad.attributes.position;
  const spot = new Float32Array(n * 4), who = new Float32Array(n * 4);
  const back = ATLAS.back, front = ATLAS.front;
  geo.setAttribute('aSpot', new THREE.InstancedBufferAttribute(spot, 4));
  geo.setAttribute('aWho', new THREE.InstancedBufferAttribute(who, 4));
  const tex = new THREE.TextureLoader().load(ATLAS.url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { uMap: { value: tex }, uLive: { value: 0 }, uTint: { value: new THREE.Color('#c9b8ff') }, uPick: { value: new THREE.Vector3() }, uPickOn: { value: 0 },
      uRect: { value: ATLAS.rects.map(r => new THREE.Vector4(...r)) }, uH: { value: ATLAS.heights } },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  const fill = (skip = null, hidden = -1) => {
    let j = 0;
    for (let k = 0; k < n; k++) {
      if (k === hidden || skip?.has(k)) continue;
      const o = k * 16, s = Math.hypot(M[o + 4], M[o + 5], M[o + 6]);
      spot.set([M[o + 12], M[o + 13], M[o + 14], Math.atan2(M[o + 8], M[o + 10])], j * 4);
      const seated = (Math.floor(L[k * 4]) & 16) ? 0 : 1;
      const h = (k * 2654435761) >>> 0;
      who.set([s, seated, back[h % back.length], front[(h >>> 8) % front.length]], j * 4);
      j++;
    }
    geo.instanceCount = j;
    geo.attributes.aSpot.needsUpdate = true;
    geo.attributes.aWho.needsUpdate = true;
  };
  fill();
  return { mesh, fill, uniforms: mat.uniforms, dispose() { geo.dispose(); mat.dispose(); tex.dispose(); } };
}
