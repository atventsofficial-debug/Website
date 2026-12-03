// The production round an end stage, so each show's stage reads as a real one and not the
// same box every time: subs along the front of the deck and front fills on its lip, flown
// subs and out-fills beside the main hangs, a photo pit with security in it, a camera crane,
// production wings with scaff and scrim at the sides, monitor world and road cases on the
// deck, and at front of house a covered control position with its desks, racks and a camera
// riser. On top, each show has a look of its own (LOOKS): an LED arch, angled LED wings, LED
// pillars, stepped LED risers, truss pods or a halo, from the show's genre and staging.
// Illustrations, not the tour's own drawings.
//
// Everything is built in the stage's own frame: x across the stage, z out towards the crowd
// with the deck's front edge at z = 0, y up from the floor.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// The look of each show, by its event id (a prefix is enough: both Big Bang nights match).
export const LOOKS = {
  'evt-gnr': 'pods',            // stadium rock: lighting pods over a wide deck
  'evt-mcr': 'columns',         // gothic: tall LED pillars
  'evt-5sos': 'wings',          // pop-rock arena: angled LED wings
  'evt-boyz2men': 'arch',       // ballads: an LED arch framing the band
  'evt-nflying': 'pods',
  'evt-bigbang': 'tiered',      // K-pop: stepped LED risers for the group
  'evt-enhypen': 'tiered',
  'evt-boynextdoor': 'tiered',
  'evt-jkt48': 'tiered',
  'evt-nancy': 'arch',
  'evt-maroon5': 'ring',        // a halo of light over the stage
  'evt-thescript': 'columns',
  'evt-m2m': 'wings',
  'evt-simpleplan': 'pods',
  'evt-westlife': 'golden',     // warm blinder columns angled either side, a golden glow
  'evt-bocelli': 'arch',
};
const ALL = ['wings', 'arch', 'columns', 'tiered', 'pods', 'ring', 'golden'];

export function lookOf(venue) {
  const id = venue.meta?.id || venue.eventId || venue.key || '';
  const hit = Object.keys(LOOKS).find(k => id.startsWith(k));
  if (hit) return LOOKS[hit];
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ALL[h % ALL.length];
}

// A speaker's grille, drawn once.
let grille = null;
function grilleTexture() {
  if (grille) return grille;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#1b1c20'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#2c2e33';
  for (let y = 2; y < 64; y += 5) for (let x = (y % 10 ? 2 : 4.5); x < 64; x += 5) { g.beginPath(); g.arc(x, y, 1.3, 0, Math.PI * 2); g.fill(); }
  grille = new THREE.CanvasTexture(c);
  grille.wrapS = grille.wrapT = THREE.RepeatWrapping;
  grille.colorSpace = THREE.SRGBColorSpace;
  return grille;
}

// opts: { x, z, fx, fz } the deck's front middle and the way it faces; w, d, h the deck; top
// the rig's height; hang the main hangs' distance from the middle; barrier the barricade's
// distance out and length [z, len]; foh the sound desk [x, z] in the world, or null; theme;
// screen(w, h, pixel) an LED screen in the show's art; beam(color, length, radius).
export function stageKit(ctx, venue, o) {
  const { scene } = ctx;
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  g.rotation.y = Math.atan2(o.fx, o.fz);
  scene.add(g);
  const { w, d, h, top, hang } = o;
  const theme = o.theme || {};
  const black = new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.7 });
  const grill = new THREE.MeshStandardMaterial({ color: '#ffffff', map: grilleTexture().clone(), roughness: 0.8 });
  grill.map.needsUpdate = true;
  const steel = new THREE.MeshStandardMaterial({ color: '#9ea3aa', roughness: 0.35, metalness: 0.8 });
  const caseMat = new THREE.MeshStandardMaterial({ color: '#202126', roughness: 0.55, metalness: 0.2 });
  const glow = new THREE.MeshStandardMaterial({ color: '#111', emissive: new THREE.Color(theme.glow || '#ff9d5c'), emissiveIntensity: 1.6, roughness: 0.5 });
  ctx.mood(glow, 'emissiveIntensity', 0.6, 2.4);
  const screenGlow = new THREE.MeshBasicMaterial({ color: '#9fc6ff', toneMapped: false });
  // The fine dressing (haze, the rig's heads, the crane, the pit's security, backline) goes in
  // a group of its own that the scene draws at its top quality only (SeatScene.detail).
  const fine = new THREE.Group();
  g.add(fine);
  ctx.detail?.(fine);
  const add = (geos, mat, cast = true, to = g) => {
    if (!geos.length) return null;
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.castShadow = cast; m.receiveShadow = true;
    to.add(m);
    return m;
  };
  const toLocal = (x, z) => {
    const dx = x - o.x, dz = z - o.z, rx = o.fz, rz = -o.fx;
    return [dx * rx + dz * rz, dx * o.fx + dz * o.fz];
  };

  // ---- sound
  // Subs along the front of the deck, in the pit, in pairs with a gap; front fills on the lip.
  const subs = [], fills = [], cases = [];
  const nSub = Math.max(4, Math.floor(w * 0.62 / 1.3));
  for (let i = 0; i < nSub; i++) {
    const x = (i - (nSub - 1) / 2) * 1.3 * (w * 0.75 / (nSub * 1.3));
    if (o.catwalk && Math.abs(x) < o.catwalk.w / 2 + 1.2) continue;
    subs.push(box(1.15, 0.72, 0.85, x * 1.25, 0.36, 0.5));
    subs.push(box(1.15, 0.72, 0.85, x * 1.25, 1.08, 0.5));
  }
  for (let x = -w / 2 + 3; x <= w / 2 - 3; x += Math.max(3.5, w / 7)) {
    if (o.catwalk && Math.abs(x) < o.catwalk.w / 2 + 0.6) continue;
    fills.push(box(0.55, 0.3, 0.38, x, h + 0.17, -0.35).rotateX(-0.25).translate(0, 0, 0));
  }
  // Flown subs behind each main hang, and out-fill hangs turned out to the sides.
  for (const s of [-1, 1]) {
    for (let k = 0; k < 8; k++) subs.push(box(1.3, 0.62, 1.15, s * (hang + 2.1), top - 3.2 - k * 0.64, -1.2));
    for (let k = 0; k < 9; k++) {
      const cab = box(1.2, 0.4, 0.85, 0, -k * 0.42, Math.pow(k / 8, 2) * 0.5).rotateX(Math.pow(k / 8, 2) * 0.45);
      cab.rotateY(-s * 0.5).translate(s * (hang + 5.2), top - 3.4, -0.6);
      fills.push(cab);
    }
    // Bumpers and motors over each flown stack.
    cases.push(box(1.6, 0.2, 1.4, s * (hang + 2.1), top - 2.75, -1.2), box(0.1, 2.6, 0.1, s * (hang + 2.1), top - 1.4, -1.2));
  }
  add(subs, grill);
  add(fills, black);

  // ---- the pit: rubber matting, security in hi-vis facing the crowd.
  const [bz, blen] = o.barrier;
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(blen, bz), new THREE.MeshStandardMaterial({ color: '#17181b', roughness: 0.95 }));
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(0, 0.025, bz / 2);
  mat.receiveShadow = true;
  g.add(mat);
  {
    const n = Math.max(6, Math.round(blen / 5));
    const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.9, 4, 8).translate(0, 0.85, 0), new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.8 }), n);
    const vest = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.225, 0.215, 0.5, 10).translate(0, 1.15, 0), new THREE.MeshStandardMaterial({ color: '#d9f22a', emissive: '#4c5a00', roughness: 0.6 }), n);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 10, 8).translate(0, 1.66, 0), new THREE.MeshStandardMaterial({ color: '#b5835f', roughness: 0.7 }), n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (blen - 3) / Math.max(1, n - 1) + (i % 2 ? 0.4 : -0.3);
      m.makeTranslation(x, 0, bz - 0.7);
      body.setMatrixAt(i, m); vest.setMatrixAt(i, m); head.setMatrixAt(i, m);
    }
    for (const im of [body, vest, head]) { im.castShadow = true; fine.add(im); }
  }

  // ---- a camera crane by the barricade, on the stage's left.
  {
    const crane = new THREE.Group();
    crane.add(new THREE.Mesh(box(1.4, 0.4, 1.4, 0, 0.2, 0), caseMat));
    crane.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.6, 10).translate(0, 1.7, 0), steel));
    const arm = new THREE.Group();
    arm.position.y = 3.0;
    arm.rotation.z = 0.32;
    arm.add(new THREE.Mesh(box(9, 0.22, 0.22, 2.2, 0, 0), steel));
    arm.add(new THREE.Mesh(box(0.8, 0.8, 0.6, -2.4, -0.3, 0), caseMat));   // counterweight
    const cam = new THREE.Mesh(box(0.6, 0.45, 0.4, 6.6, -0.35, 0), caseMat);
    arm.add(cam);
    arm.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.35, 12).rotateZ(Math.PI / 2).translate(6.95, -0.35, 0), black));
    crane.add(arm);
    crane.position.set(-Math.min(blen / 2 - 3, w / 2 - 2), 0, bz + 4.2);
    crane.rotation.y = -0.9;
    crane.traverse(m => { if (m.isMesh) m.castShadow = true; });
    fine.add(crane);
    ctx.onTick(t => { arm.rotation.y = Math.sin(t * 0.18) * 0.6; arm.rotation.z = 0.28 + Math.sin(t * 0.23) * 0.08; });
  }

  // ---- production wings: scaff towers with black scrim either side of the deck.
  {
    const scaff = [], scrim = [];
    const ww = Math.min(7, w * 0.16), H = top * 0.6;
    for (const s of [-1, 1]) {
      const x0 = s * (w / 2 + 0.6), x1 = s * (w / 2 + 0.6 + ww);
      for (const x of [x0, (x0 + x1) / 2, x1]) for (const z of [-d + 0.5, -d / 2, -0.4]) scaff.push(box(0.08, H, 0.08, x, H / 2, z));
      for (let y = 2; y < H; y += 2) for (const z of [-d + 0.5, -0.4]) scaff.push(box(ww, 0.06, 0.06, (x0 + x1) / 2, y, z));
      scrim.push(box(ww + 0.2, 4.2, 0.05, (x0 + x1) / 2, 2.1, -0.1));   // a skirt of scrim; the scaff stays open above
      // Diagonal bracing, the way real scaff is tied.
      for (let y = 0; y < H - 2; y += 4) for (const z of [-d + 0.5, -0.4]) {
        const len = Math.hypot(ww, 4);
        scaff.push(box(len, 0.05, 0.05).rotateZ(s * Math.atan2(4, ww)).translate((x0 + x1) / 2, y + 2, z));
      }
      // Side-stage lights: a ladder of heads on the downstage scaff.
      for (let y = 2.5; y < H - 1; y += 2.2) cases.push(box(0.4, 0.35, 0.35, x0 - s * 0.1, y, 0.05));
    }
    add(scaff, steel);
    const scr = add(scrim, new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 1 }), false);
    if (scr) scr.userData.noShadow = true;
  }

  // ---- on the deck: monitor world on the stage's right, road cases upstage, a drum riser's
  // spill of cable trays.
  {
    const mx = w / 2 - 2.4, mz = -d + 2.6;
    cases.push(box(2.2, 0.95, 0.9, mx, h + 0.47, mz), box(0.9, 1.8, 0.7, mx + 1.6, h + 0.9, mz - 0.4), box(0.9, 1.8, 0.7, mx - 1.6, h + 0.9, mz - 0.4));
    for (let i = 0; i < 6; i++) cases.push(box(1.2, 0.9, 0.7, -w / 2 + 1.4 + (i % 3) * 1.3, h + 0.45 + Math.floor(i / 3) * 0.9, -d + 0.8));
    add(cases, caseMat);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), screenGlow);
    scr.position.set(mx, h + 1.0, mz + 0.46);
    scr.rotation.x = -0.5;
    g.add(scr);
  }

  // ---- the show's own look.
  // ---- backline: wedge monitors along the downstage edge, amp stacks and a drum riser upstage.
  {
    const wedges = [], amps = [];
    const nW = Math.max(4, Math.round(w / 5));
    for (let i = 0; i < nW; i++) {
      const x = (i - (nW - 1) / 2) * (w * 0.7 / Math.max(1, nW - 1));
      if (o.catwalk && Math.abs(x) < o.catwalk.w / 2 + 0.4) continue;
      wedges.push(box(0.7, 0.34, 0.5, x, h + 0.17, -0.9).rotateX(0).translate(0, 0, 0));
    }
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
      const x = sx * (w * 0.28 + k * 0.9);
      amps.push(box(0.8, 0.8, 0.4, x, h + 0.4, -d + 3.2), box(0.8, 0.8, 0.4, x, h + 1.2, -d + 3.2), box(0.8, 0.32, 0.4, x, h + 1.76, -d + 3.2));
    }
    add(wedges, grill, true, fine);
    add(amps, grill, true, fine);
  }

  // ---- the lighting rig: rows of moving heads under the roof trusses and a line of floor
  // fixtures upstage, their lenses lit in the show's colours once the house lights go down.
  {
    const heads = [], lenses = [];
    const rows = [[top - 1.6, -1.5], [top - 1.6, -d * 0.5], [top - 1.6, -d + 1.5]];
    for (const [y, z] of rows) for (let x = -w / 2 + 1.5; x <= w / 2 - 1.5; x += 1.8) {
      heads.push(box(0.36, 0.22, 0.36, x, y, z), box(0.08, 0.5, 0.36, x - 0.2, y - 0.3, z), box(0.08, 0.5, 0.36, x + 0.2, y - 0.3, z), box(0.3, 0.4, 0.34, x, y - 0.48, z));
      lenses.push(new THREE.CircleGeometry(0.12, 12).rotateX(Math.PI / 2).translate(x, y - 0.69, z));
    }
    for (let x = -w / 2 + 2; x <= w / 2 - 2; x += 2.4) {
      heads.push(box(0.5, 0.3, 0.4, x, h + 0.15, -d + 0.8));
      lenses.push(new THREE.CircleGeometry(0.13, 12).rotateX(-Math.PI / 2 + 0.6).translate(x, h + 0.32, -d + 0.86));
    }
    add(heads, black, true, fine);
    const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.wash || '#fff2d8'), toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide });
    ctx.mood(lensMat, 'opacity', 0.08, 1);
    add(lenses, lensMat, false, fine);
  }

  // ---- haze: the light hangs in the air over the deck once the show is on.
  {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x2 = c.getContext('2d'), gr = x2.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x2.fillStyle = gr; x2.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    const haze = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(theme.glow || '#ffb37a'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    ctx.mood(haze, 'opacity', 0, 0.32);
    const puffs = [];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, top * 0.7), haze);
      m.position.set((i - 3) * w * 0.14, h + top * 0.32, -d * (0.2 + 0.1 * (i % 3)));
      m.renderOrder = 2;
      fine.add(m);
      puffs.push(m);
    }
    // Low smoke rolling on the deck.
    const low = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.1, 3), haze);
    low.position.set(0, h + 0.8, -0.6);
    fine.add(low);
    ctx.onTick(t => puffs.forEach((m, i) => { m.position.x = (i - 3) * w * 0.14 + Math.sin(t * 0.05 + i) * 2; m.material.opacity; }));
  }

  const look = o.look || lookOf(venue);
  const screens = [];
  const screen = (sw, sh, pixel = 60) => { const m = o.screen(sw, sh, pixel); screens.push(m); return m; };
  if (look === 'wings') {
    for (const s of [-1, 1]) {
      const sw = w * 0.3, sh = top * 0.45;
      const m = screen(sw, sh, 70);
      m.position.set(s * (w / 2 + sw * 0.32), h + sh / 2 + 2.5, -d * 0.4);
      m.rotation.y = -s * 0.55;
      g.add(m);
      const back = new THREE.Mesh(box(sw + 0.4, sh + 0.4, 0.3), black);
      back.position.copy(m.position).add(new THREE.Vector3(0, 0, -0.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), -s * 0.55));
      back.rotation.y = m.rotation.y;
      g.add(back);
    }
  } else if (look === 'arch') {
    const R = w * 0.44;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(R, 0.55, 8, 72, Math.PI), glow);
    arch.position.set(0, h, -d + 1.6);
    g.add(arch);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(R * 0.82, 0.22, 6, 64, Math.PI), glow);
    inner.position.set(0, h, -d + 2.4);
    g.add(inner);
    ctx.onTick(t => { glow.emissiveIntensity = (glow.userData.base ?? (glow.userData.base = glow.emissiveIntensity)) * (0.85 + 0.15 * Math.sin(t * 1.3)); });
  } else if (look === 'columns') {
    const n = 6, cw = Math.min(2.4, w / 12), ch = top * 0.7;
    for (let i = 0; i < n; i++) {
      const m = screen(cw, ch, 50);
      m.position.set((i - (n - 1) / 2) * (w * 0.8 / (n - 1)), h + ch / 2, -d + 1.0 + (i % 2) * 1.2);
      g.add(m);
      const back = new THREE.Mesh(box(cw + 0.3, ch + 0.3, 0.3, m.position.x, m.position.y, m.position.z - 0.2), black);
      g.add(back);
    }
  } else if (look === 'tiered') {
    const tw = w * 0.72, risers = [];
    const fronts = [];
    for (let k = 0; k < 3; k++) {
      const rh = 0.6 * (k + 1), z = -d + 1 + (2 - k) * 1.5;
      risers.push(box(tw - k * 3, rh, 1.5, 0, h + rh / 2, z - 0.75));
      fronts.push(box(tw - k * 3, 0.06, 0.02, 0, h + rh - 0.05, z + 0.01));
    }
    add(risers, black);
    add(fronts, glow, false);
    // Stairs up the middle.
    const steps = [];
    for (let k = 0; k < 9; k++) steps.push(box(2.2, 0.2 * (k + 1), 0.5, 0, h + 0.1 * (k + 1), -d + 5.5 - k * 0.5));
    add(steps, black);
  } else if (look === 'pods') {
    // Video on the deck's fascia, under the band, the way a big rock show runs it.
    const fas = screen(w * 0.9, Math.max(0.8, h - 0.4), 40);
    fas.position.set(0, h / 2, 0.03);
    g.add(fas);
    const ring = new THREE.TorusGeometry(2.2, 0.16, 6, 6);
    ring.rotateX(Math.PI / 2);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const pod = new THREE.Group();
      const x = (i - (n - 1) / 2) * (w * 0.8 / (n - 1)), y = top - 4.5 - (i % 2) * 1.6, z = -d * 0.45 + (i % 2 ? 2 : -1);
      pod.position.set(x, y, z);
      pod.add(new THREE.Mesh(ring, steel));
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * Math.PI * 2, head = new THREE.Mesh(box(0.35, 0.4, 0.35), black);
        head.position.set(Math.cos(a) * 2.2, -0.35, Math.sin(a) * 2.2);
        pod.add(head);
      }
      pod.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, top - y).translate(0, (top - y) / 2, 0), steel));
      if (o.beam) {
        const b = o.beam((theme.beams || ['#ffffff'])[i % (theme.beams?.length || 1)], 30, 2.2);
        b.position.y = -0.5;
        ctx.mood(b.material.uniforms.uOpacity, 'value', 0, 0.26);
        pod.add(b);
        ctx.onTick(t => { b.rotation.z = Math.sin(t * 0.5 + i) * 0.5; b.rotation.x = 0.3 + Math.sin(t * 0.37 + i * 2) * 0.25; });
      }
      g.add(pod);
      ctx.onTick(t => { pod.rotation.y = t * 0.15 * (i % 2 ? 1 : -1); });
    }
  } else if (look === 'golden') {
    // Warm blinder columns, angled in a fan either side of the band, and a gold line along
    // the deck's edge.
    const gold = new THREE.MeshStandardMaterial({ color: '#2a2016', emissive: new THREE.Color('#ffc46b'), emissiveIntensity: 1.4, roughness: 0.4 });
    ctx.mood(gold, 'emissiveIntensity', 0.4, 2.8);
    const cols = [], cells = [];
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
      const x = sx * (w * 0.18 + k * w * 0.075), ch = top * (0.75 - k * 0.08), lean = sx * (0.08 + k * 0.05);
      cols.push(box(0.5, ch, 0.4).translate(0, ch / 2, 0).rotateZ(-lean).translate(x, h, -d + 1.2 + k * 0.4));
      for (let j = 0; j < Math.floor(ch / 1.1); j++) cells.push(box(0.36, 0.36, 0.06).translate(0, 0.6 + j * 1.1, 0.23).rotateZ(-lean).translate(x, h, -d + 1.2 + k * 0.4));
    }
    add(cols, black);
    add(cells, gold, false);
  } else if (look === 'ring') {
    const R = Math.min(w * 0.32, 14);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(R, 0.45, 10, 96), glow);
    halo.position.set(0, top - 5, -d * 0.45);
    halo.rotation.x = Math.PI / 2 - 0.35;
    g.add(halo);
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(R * 0.7, 0.2, 8, 80), glow);
    halo2.position.copy(halo.position).y -= 1.4;
    halo2.rotation.x = halo.rotation.x;
    g.add(halo2);
    ctx.onTick(t => { halo.rotation.z = t * 0.12; halo2.rotation.z = -t * 0.18; });
  }
  ctx.onTick(t => { for (const m of screens) m.material.uniforms.uTime.value = t; });

  // ---- front of house: the covered control position, racks, and a camera riser before it.
  if (o.foh) {
    const [lx, lz] = toLocal(o.foh[0], o.foh[1]);
    const f = new THREE.Group();
    f.position.set(lx, 0, lz);
    const parts = [], fence = [];
    // A tented roof on four legs over the desk.
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 1.6, 4, 1).rotateY(Math.PI / 4).translate(0, 4.9, 0), new THREE.MeshStandardMaterial({ color: '#1a1b1f', roughness: 0.85 }));
    roof.scale.set(1, 1, 0.8);
    f.add(roof);
    for (const [x, z] of [[-3.8, -2.9], [3.8, -2.9], [-3.8, 2.9], [3.8, 2.9]]) parts.push(box(0.12, 4.1, 0.12, x, 2.05, z));
    // Two desks (sound, lighting) facing the stage, with their screens lit; racks behind.
    for (const s of [-1, 1]) {
      parts.push(box(2.6, 0.95, 1.0, s * 1.6, 0.98, -0.6));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), screenGlow);
      scr.position.set(s * 1.6, 1.68, -0.95);
      scr.rotation.y = Math.PI;
      scr.rotation.x = 0.35;
      f.add(scr);
    }
    for (let i = 0; i < 4; i++) parts.push(box(0.7, 1.9, 0.8, -2.4 + i * 1.6, 1.45, 1.6));
    parts.push(box(8, 0.5, 6.2, 0, 0.25, 0));   // the riser
    // Waist-high fence round it, open at the back.
    for (const [x0, z0, x1, z1] of [[-4.3, -3.3, 4.3, -3.3], [-4.3, -3.3, -4.3, 3.3], [4.3, -3.3, 4.3, 3.3]]) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      fence.push(box(len, 1.1, 0.06).rotateY(Math.atan2(z1 - z0, x1 - x0) === 0 ? 0 : Math.PI / 2).translate((x0 + x1) / 2, 0.55, (z0 + z1) / 2));
    }
    const fm = new THREE.Mesh(mergeGeometries(parts), caseMat);
    fm.castShadow = fm.receiveShadow = true;
    f.add(fm);
    f.add(new THREE.Mesh(mergeGeometries(fence), steel));
    // The camera riser just in front of it, towards the stage: two cameras on heads.
    const riser = new THREE.Group();
    riser.position.set(0, 0, -5.6);
    riser.add(new THREE.Mesh(box(4.4, 1.6, 2.2, 0, 0.8, 0), caseMat));
    for (const s of [-1, 1]) {
      riser.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6).translate(s * 1.1, 2.2, 0), steel));
      riser.add(new THREE.Mesh(box(0.45, 0.4, 0.9, s * 1.1, 2.95, -0.1), caseMat));
      riser.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.6, 12).rotateX(Math.PI / 2).translate(s * 1.1, 2.95, -0.75), black));
    }
    riser.traverse(m => { if (m.isMesh) m.castShadow = true; });
    f.add(riser);
    // Facing the stage.
    f.rotation.y = Math.atan2(-lx, -lz) + Math.PI;
    g.add(f);
  }
  g.traverse(m => { if (m.isMesh && m.castShadow === undefined) m.castShadow = true; });
  return { group: g, look };
}
