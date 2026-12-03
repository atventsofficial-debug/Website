// Walk mode: the fan walks a person of their own from a gate of the venue to their seat,
// as in a game. Desktop: W/S or the up and down arrows walk, A/D or left and right turn, Shift
// runs, dragging looks round, a click on the floor walks there. Phone: a stick at the bottom
// left, a drag elsewhere looks round, a tap on the floor walks there. Arrows on the floor lead
// to the seat the whole way, and "Walk me there" takes the fan there on its own.
//
// The venue's map (gates, concourse, stair cores, aisles, the festival pens' fences, the
// field's tunnel) comes from walknav.js and is drawn here the first time walk mode opens.
// Loaded only when walk mode is opened (SeatScene.startWalk).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildNav, startFor, followPath, handStep, unstick, headsInto, LAYERS } from './walknav.js';
import { lang } from './i18n.js';
import { walkerMesh } from './crowd3d.js';

const WALK = 3.0, RUN = 6.2, TURN = 2.1;   // metres and radians a second
const EYE = 1.55;                            // where the camera looks: about the person's neck
const id = () => lang === 'id';
const font = (px, wt = 800) => `${wt} ${px}px "Inter", "Helvetica Neue", Arial, sans-serif`;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const yawOf = (dx, dz) => Math.atan2(-dx, -dz);   // facing (dx, dz), as seats do (seatgeo.js)

function box(w, h, d, x = 0, y = 0, z = 0) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }

function signTexture(lines, { bg = '#14151a', fg = '#ffffff', accent = '#ffc45c', w = 512, h = 160 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = accent; g.fillRect(0, h - 10, w, 10);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
  const [a, b] = lines;
  let size = b ? 70 : 84;
  g.font = font(size);
  while (g.measureText(a).width > w - 36 && size > 24) { size -= 4; g.font = font(size); }
  g.fillText(a, w / 2, b ? h * 0.38 : h * 0.47);
  if (b) {
    let s2 = 34;
    g.font = font(s2, 600);
    while (g.measureText(b).width > w - 36 && s2 > 16) { s2 -= 2; g.font = font(s2, 600); }
    g.globalAlpha = 0.85; g.fillText(b, w / 2, h * 0.76); g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A sign on both faces of a board.
function sign(lines, w, h, opts) {
  const tex = signTexture(lines, opts);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.z = s * 0.06;
    if (s < 0) m.rotation.y = Math.PI;
    g.add(m);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.1), new THREE.MeshStandardMaterial({ color: '#0d0e12', roughness: 0.6 }));
  g.add(board);
  return g;
}

// ------------------------------------------------------------------ the person

function person(shirt = '#ec5446') {
  const skin = new THREE.MeshStandardMaterial({ color: '#c68f6b', roughness: 0.7 });
  const top = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.65 });
  const pants = new THREE.MeshStandardMaterial({ color: '#20232c', roughness: 0.8 });
  const shoe = new THREE.MeshStandardMaterial({ color: '#f1f1ee', roughness: 0.5 });
  const hair = new THREE.MeshStandardMaterial({ color: '#1b1612', roughness: 0.9 });
  const g = new THREE.Group();
  const limb = (r, len, mat) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat); m.position.y = -len / 2 - r * 0.5; return m; };
  const legs = [-1, 1].map(s => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.1, 0.9, 0);
    hip.add(limb(0.08, 0.66, pants));
    const foot = new THREE.Mesh(box(0.13, 0.08, 0.26, 0, -0.86, -0.05), shoe);
    hip.add(foot);
    g.add(hip);
    return hip;
  });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.4, 4, 12), top);
  torso.position.y = 1.24;
  torso.scale.set(1, 1, 0.72);
  g.add(torso);
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group();
    sh.position.set(s * 0.24, 1.46, 0);
    sh.add(limb(0.058, 0.48, top));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), skin);
    hand.position.y = -0.62;
    sh.add(hand);
    sh.rotation.z = s * 0.08;
    g.add(sh);
    return sh;
  });
  const head = new THREE.Group();
  head.position.y = 1.72;
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 14), skin));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.126, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  cap.position.y = 0.012;
  head.add(cap);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 8), skin);
  neck.position.y = 1.58;
  g.add(head, neck);
  // A tote bag over one shoulder, so the person reads as a fan on the way in.
  const bag = new THREE.Mesh(box(0.06, 0.3, 0.26), new THREE.MeshStandardMaterial({ color: '#f2ede3', roughness: 0.9 }));
  bag.position.set(0.26, 1.06, 0.02);
  g.add(bag);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.noShadow = false; } });
  return { g, legs, arms, head };
}

// ------------------------------------------------------------------ the venue's walk map, drawn

function dress(nav, sc) {
  const g = new THREE.Group();
  g.name = 'walk-dressing';
  const concrete = new THREE.MeshStandardMaterial({ color: '#8d8b86', roughness: 0.92 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2b30', roughness: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: '#a7abb2', roughness: 0.35, metalness: 0.75 });
  const glow = new THREE.MeshBasicMaterial({ color: '#fff4d6', toneMapped: false });
  const add = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };

  // The concourse round a stadium: paving between the stands and the gates.
  if (!nav.hall) {
    const segs = 240, pos = [], idx = [], uv = [];
    for (let i = 0; i <= segs; i++) {
      const a = i / segs * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
      const r = nav.radius(nav.cx + ux * 50, nav.cz + uz * 50);
      for (const [k, d] of [[0, r + 1.5], [1, r + nav.ring + 1]]) {
        pos.push(nav.cx + ux * d, 0.03, nav.cz + uz * d);
        uv.push(i / segs * 320, k * (nav.ring / 2));
      }
    }
    for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // Granite pavers, each its own shade, with dark joints, wear and a few stains; a relief
    // map from the same canvas so the joints catch the light.
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const x = c.getContext('2d');
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    x.fillStyle = '#3c3b39'; x.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) {
      const off = j % 2 ? 64 : 0, v = 96 + Math.floor(rnd() * 26);
      x.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
      for (const dx of [0, -512]) x.fillRect(i * 128 + off + dx + 2, j * 64 + 2, 124, 60);
    }
    for (let k = 0; k < 2600; k++) { const a = rnd() * 0.08; x.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.7})`; x.fillRect(rnd() * 512, rnd() * 512, 2, 2); }
    for (let k = 0; k < 6; k++) { const g2 = x.createRadialGradient(0, 0, 2, 0, 0, 30 + rnd() * 40); g2.addColorStop(0, 'rgba(20,18,15,0.18)'); g2.addColorStop(1, 'rgba(20,18,15,0)'); x.save(); x.translate(rnd() * 512, rnd() * 512); x.fillStyle = g2; x.fillRect(-80, -80, 160, 160); x.restore(); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    const pave = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: 0.6, roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
    pave.material.map.repeat.set(0.5, 0.5); bump.repeat.set(0.5, 0.5);
    add(pave, false);
    // A yellow tactile guide strip round the concourse, as on Jakarta's public paving.
    {
      const sp = [], si = [];
      for (let i = 0; i <= segs; i++) {
        const a = i / segs * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a), r = nav.radius(nav.cx + ux * 50, nav.cz + uz * 50) + nav.ring * 0.62;
        sp.push(nav.cx + ux * r, 0.045, nav.cz + uz * r, nav.cx + ux * (r + 0.4), 0.045, nav.cz + uz * (r + 0.4));
      }
      for (let i = 0; i < segs; i++) { const a = i * 2; si.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
      sg.setIndex(si); sg.computeVertexNormals();
      add(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#d9b21f', roughness: 0.7, side: THREE.DoubleSide })), false);
    }
    // Lamp posts round its outer edge.
    const lampGeo = mergeGeometries([new THREE.CylinderGeometry(0.08, 0.1, 6, 8).translate(0, 3, 0), box(0.9, 0.12, 0.3, 0.35, 6, 0)]);
    const headGeo = box(0.5, 0.06, 0.24, 0.55, 5.93, 0);
    const n = 48, posts = new THREE.InstancedMesh(lampGeo, steel, n), heads = new THREE.InstancedMesh(headGeo, glow, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a), r = nav.radius(nav.cx + ux * 50, nav.cz + uz * 50) + nav.ring;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(uz, -ux));
      m.compose(new THREE.Vector3(nav.cx + ux * r, 0, nav.cz + uz * r), q, s);
      posts.setMatrixAt(i, m); heads.setMatrixAt(i, m);
    }
    add(posts); add(heads, false);
  }

  // Gates: an arch with its number, turnstiles across it.
  for (const gt of nav.gates) {
    const w = nav.hall ? 3.4 : 7, hgt = nav.hall ? 3.2 : 4.6;
    const gate = new THREE.Group();
    for (const s of [-1, 1]) gate.add(new THREE.Mesh(box(0.4, hgt, 0.4, s * (w / 2 + 0.2), hgt / 2, 0), dark));
    gate.add(new THREE.Mesh(box(w + 0.8, 0.25, 0.5, 0, hgt + 0.12, 0), dark));
    const board = sign([`${id() ? 'PINTU' : 'GATE'} ${gt.n}`, id() ? 'Scan tiket di sini' : 'Ticket scan'], w * 0.8, w * 0.25, { accent: '#ec5446' });
    board.position.set(0, hgt + 0.3 + w * 0.125, 0);
    gate.add(board);
    if (!nav.hall) for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      gate.add(new THREE.Mesh(box(0.22, 1.0, 1.1, k * 1.3, 0.5, 0), steel));
      gate.add(new THREE.Mesh(box(0.9, 0.05, 0.05, k * 1.3 + 0.55, 0.95, 0), steel));
    }
    gate.position.set(gt.x, 0, gt.z);
    gate.rotation.y = yawOf(gt.fx, gt.fz);
    gate.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.add(gate);
  }

  // Stair cores: a concrete tower with a lit stairwell, a door at the bottom, and a portal at
  // the top where the stairs come out onto the walkway behind the block.
  for (const c of nav.cores) {
    if (c.dead) continue;
    const s = c.size, H = c.H + 3.2;
    const tower = new THREE.Group();
    tower.add(add(new THREE.Mesh(box(s, H, s, 0, H / 2, 0), concrete)));
    // The stairwell's window, lit.
    tower.add(new THREE.Mesh(box(0.5, H - 2.6, s + 0.04, 0, H / 2 + 0.6, 0), glow));
    tower.position.set(c.x, 0, c.z);
    tower.rotation.y = Math.atan2(c.nx, c.nz);
    g.add(tower);
    const tier = c.tier ? `${id() ? 'TRIBUN' : 'TIER'} ${c.tier}` : '';
    const label = [id() ? 'TANGGA ↑' : 'STAIRS ↑', [tier, c.name].filter(Boolean).join(' · ')];
    const door = new THREE.Group();
    door.add(new THREE.Mesh(box(1.5, 2.3, 0.12, 0, 1.15, 0), new THREE.MeshBasicMaterial({ color: '#07080b' })));
    const b1 = sign(label, 2.6, 0.8, { accent: '#2dd4bf' });
    b1.position.set(0, 2.9, 0.1);
    door.add(b1);
    const bx = c.bottom.x - c.bottom.fx * 0.65, bz = c.bottom.z - c.bottom.fz * 0.65;
    door.position.set(bx, 0, bz);
    door.rotation.y = Math.atan2(c.bottom.fx, c.bottom.fz);
    g.add(door);
    // The top: a frame over the stairs' head on the walkway.
    const topF = new THREE.Group();
    for (const sx of [-1, 1]) topF.add(new THREE.Mesh(box(0.14, 2.4, 0.14, sx * 0.9, 1.2, 0), steel));
    const b2 = sign([id() ? 'TANGGA ↓' : 'STAIRS ↓', id() ? 'Ke pintu keluar' : 'To the exits'], 2.0, 0.6, { accent: '#2dd4bf' });
    b2.position.set(0, 2.7, 0);
    topF.add(b2);
    topF.position.set(c.top.x, c.top.y, c.top.z);
    topF.rotation.y = Math.atan2(c.top.fx || c.nx, c.top.fz || c.nz);
    g.add(topF);
  }

  // The walkway behind each block's back row, with a rail on its outer edge.
  const slabs = [], rails = [];
  for (const b of nav.blocks) {
    const tx = -b.nz, tz = b.nx;
    let u0 = Infinity, u1 = -Infinity;
    for (const s of b.list) { const u = (s.x - b.x) * tx + (s.z - b.z) * tz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); }
    const w = u1 - u0 + 1.6, d = nav.pd;
    // Only where the map has a walkway there (a block straight behind it has none).
    const mx = b.x + b.nx * (0.45 + d / 2) + tx * (u0 + u1) / 2, mz = b.z + b.nz * (0.45 + d / 2) + tz * (u0 + u1) / 2;
    const c = nav.cellOf(mx, mz);
    if (c < 0 || !nav.plat[c]) continue;
    const yaw = Math.atan2(tx, tz);
    const slab = box(w, 0.5, d, 0, b.H - 0.25, 0).rotateY(yaw).translate(mx, 0, mz);
    slabs.push(slab);
    // Columns under its outer edge, where they stand on open ground.
    if (b.H > 2.4) for (let u = -w / 2 + 0.6; u <= w / 2 - 0.6; u += Math.max(3, (w - 1.2) / Math.max(1, Math.round((w - 1.2) / 6)))) {
      const px = mx + tx * u + b.nx * (d / 2 - 0.35), pz = mz + tz * u + b.nz * (d / 2 - 0.35), pc = nav.cellOf(px, pz);
      if (pc >= 0 && nav.h[pc * LAYERS] === 0) slabs.push(box(0.4, b.H - 0.5, 0.4, 0, (b.H - 0.5) / 2, 0).translate(px, 0, pz));
    }
    const rail = box(w, 1.05, 0.06, 0, b.H + 0.52, 0).rotateY(yaw).translate(mx + b.nx * d / 2, 0, mz + b.nz * d / 2);
    rails.push(rail);
  }
  if (slabs.length) add(new THREE.Mesh(mergeGeometries(slabs), concrete));
  if (rails.length) add(new THREE.Mesh(mergeGeometries(rails), new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.45 })), false);

  // The aisles: a yellow edge on each step.
  {
    const cells = [];
    for (let c = 0; c < nav.N; c++) if (nav.aisle[c]) {
      for (let k = 0; k < LAYERS; k++) { const v = nav.h[c * LAYERS + k]; if (v > 0.3) { cells.push([c, v]); break; } }
    }
    if (cells.length) {
      const mesh = new THREE.InstancedMesh(box(0.42, 0.03, 0.42), new THREE.MeshStandardMaterial({ color: '#f6c445', roughness: 0.6, emissive: '#3a2a00' }), cells.length);
      const m = new THREE.Matrix4();
      cells.forEach(([c, v], i) => { const [x, z] = nav.centre(c); m.makeTranslation(x, v + 0.02, z); mesh.setMatrixAt(i, m); });
      add(mesh, false);
    }
  }

  // Kiosks.
  const KIOSK = {
    wc: { c: '#2563eb', t: ['TOILET', id() ? 'Pria · Wanita' : 'Men · Women'] },
    food: { c: '#d97706', t: [id() ? 'MAKAN & MINUM' : 'FOOD & DRINK', id() ? 'Air mineral · Snack' : 'Water · Snacks'] },
    merch: { c: '#7c3aed', t: ['MERCH', id() ? 'Official merchandise' : 'Official merchandise'] },
    aid: { c: '#dc2626', t: [id() ? 'P3K' : 'FIRST AID', id() ? 'Tim medis' : 'Medical team'] },
  };
  for (const k of nav.kiosks) {
    const K = KIOSK[k.kind], s = k.small ? 0.65 : 1;
    const kiosk = new THREE.Group();
    const body = new THREE.Mesh(box(4 * s, 2.6, 2.4 * s, 0, 1.3, 0), new THREE.MeshStandardMaterial({ color: '#e9e6df', roughness: 0.8 }));
    kiosk.add(body);
    kiosk.add(new THREE.Mesh(box(4.4 * s, 0.14, 3.2 * s, 0, 2.7, 0.35 * s), new THREE.MeshStandardMaterial({ color: K.c, roughness: 0.6 })));
    kiosk.add(new THREE.Mesh(box(3.6 * s, 0.9, 0.5, 0, 0.45, 1.3 * s), dark));
    const board = sign(K.t, 3.6 * s, 1.0 * s, { bg: K.c, accent: '#ffffff' });
    board.position.set(0, 3.35, 0.4 * s);
    kiosk.add(board);
    kiosk.position.set(k.x, 0, k.z);
    kiosk.rotation.y = Math.atan2(k.fx, k.fz);
    kiosk.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.add(kiosk);
  }

  // The festival pens' fences, one barrier panel a metre, with the pen's name at its opening.
  {
    const panel = mergeGeometries([box(0.98, 0.05, 0.05, 0, 1.12, 0), box(0.04, 1.12, 0.04, -0.47, 0.56, 0), box(0.96, 0.85, 0.02, 0, 0.6, 0), box(0.06, 0.04, 0.8, -0.47, 0.02, 0.35)]);
    const spots = [];
    for (const p of nav.pens) {
      const { bx0: x0, bx1: x1, bz0: z0, bz1: z1 } = p;
      const sides = { z0: [x0, z0, x1, z0], z1: [x0, z1, x1, z1], x0: [x0, z0, x0, z1], x1: [x1, z0, x1, z1] };
      for (const [side, [ax, az, bx, bz]] of Object.entries(sides)) {
        const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len));
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
          if (!nav.fenceAt(p, side, x, z)) continue;
          spots.push([x, z, side[0] === 'x' ? Math.PI / 2 : 0]);
        }
      }
      const side = p.open, along = side[0] === 'x';
      for (const door of p.doors) {
        const board = sign([p.name.toUpperCase(), id() ? 'Masuk di sini' : 'Entry'], 2.6, 0.7, { accent: '#ffc45c' });
        board.position.set(door.x, 2.4, door.z);
        board.rotation.y = along ? Math.PI / 2 : 0;
        for (const sx of [-1, 1]) {
          const post = new THREE.Mesh(box(0.1, 2.6, 0.1), steel);
          post.position.set(door.x + (along ? 0 : sx * 1.4), 1.3, door.z + (along ? sx * 1.4 : 0));
          g.add(post);
        }
        g.add(board);
      }
    }
    if (spots.length) {
      const mesh = new THREE.InstancedMesh(panel, steel, spots.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
      spots.forEach(([x, z, r], i) => { q.setFromAxisAngle(up, r); m.compose(new THREE.Vector3(x, 0, z), q, s); mesh.setMatrixAt(i, m); });
      add(mesh);
    }
  }

  // The field's tunnel under the stands.
  for (const t of nav.tunnels) {
    const len = Math.hypot(t.x1 - t.x0, t.z1 - t.z0), yaw = Math.atan2(t.x1 - t.x0, t.z1 - t.z0);
    const tun = new THREE.Group();
    for (const s of [-1, 1]) tun.add(new THREE.Mesh(box(0.3, 2.9, len, s * (t.w / 2 + 0.15), 1.45, 0), concrete));
    tun.add(new THREE.Mesh(box(t.w + 0.6, 0.3, len, 0, 3.0, 0), concrete));
    for (let k = -len / 2 + 2; k < len / 2; k += 4) tun.add(new THREE.Mesh(box(0.3, 0.05, 1.4, 0, 2.84, k), glow));
    for (const e of [-1, 1]) {
      const b = sign([id() ? 'LAPANGAN' : 'FIELD', id() ? 'Area festival' : 'Festival floor'], 2.4, 0.7, { accent: '#ffc45c' });
      b.position.set(0, 3.6, e * len / 2);
      tun.add(b);
    }
    tun.position.set((t.x0 + t.x1) / 2, 0, (t.z0 + t.z1) / 2);
    tun.rotation.y = yaw;
    tun.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
    g.add(tun);
  }

  bake(g);
  sc.scene.add(g);
  return g;
}

// The dressing is hundreds of small parts (gates, cores, kiosks, sign boards, the tunnel), each
// a draw of its own: on a phone that doubled the draws of the whole view. Parts that look the
// same (one material, the same shadows) become one mesh, in place; what had a picture of its
// own (each sign's face) stays as it is. `userData.box` marks those built from boxes, which the
// camera keeps in front of it (occluders).
function bake(g) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), groups = new Map();
  g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    const mt = o.material, geo = o.geometry, isBox = geo.type === 'BoxGeometry';
    const look = mt.map ? mt.uuid : [mt.type, mt.color?.getHex(), mt.emissive?.getHex(), mt.roughness, mt.metalness, mt.transparent, mt.opacity, mt.toneMapped, mt.side].join('|');
    const key = [look, isBox, o.castShadow, o.receiveShadow, Object.keys(geo.attributes).sort().join(','), !!geo.index].join('|');
    let e = groups.get(key);
    if (!e) groups.set(key, e = { mat: mt, isBox, cast: o.castShadow, recv: o.receiveShadow, parts: [] });
    e.parts.push(o);
  });
  for (const e of groups.values()) {
    if (e.parts.length < 2) { if (e.parts[0]) e.parts[0].userData.box = e.isBox; continue; }
    const geos = e.parts.map(o => o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)));
    const merged = mergeGeometries(geos);
    geos.forEach(x => x.dispose());
    if (!merged) continue;
    for (const o of e.parts) {
      o.parent.remove(o);
      o.geometry.dispose();
      if (o.material !== e.mat && !e.parts.some(p => p !== o && p.parent && p.material === o.material)) o.material.dispose();
    }
    const m = new THREE.Mesh(merged, e.mat);
    m.castShadow = e.cast; m.receiveShadow = e.recv; m.userData.box = e.isBox;
    g.add(m);
  }
}

// ------------------------------------------------------------------ walk mode

// The walking map of a venue for a seat, kept for the venue's last two seats: building it
// takes the better part of a second on a phone for a stadium, and a fan walks to the same
// seat again and again.
const NAVS = new WeakMap();
function navFor(venue, seat) {
  const list = NAVS.get(venue) || [];
  let hit = list.find(e => e.id === seat.id);
  if (!hit) {
    hit = { id: seat.id, nav: buildNav(venue, { mine: seat }) };
    list.unshift(hit);
    list.length = Math.min(list.length, 2);
    NAVS.set(venue, list);
  }
  return hit.nav;
}

export class WalkMode {
  constructor(sc, venue, seat, { onArrive, onExit } = {}) {
    this.sc = sc;
    this.venue = venue;
    this.seat = seat;
    this.cb = { onArrive, onExit };
    this.nav = navFor(venue, seat);
    this.dressing = dress(this.nav, sc);
    const gate = this.gate = startFor(this.nav, seat);
    this.pos = new THREE.Vector3(gate.x + gate.fx * 1.6, 0, gate.z + gate.fz * 1.6);
    this.ground = 0;
    this.yaw = yawOf(gate.fx, gate.fz);
    this.camYaw = this.yaw;
    this.camPitch = 0.32;
    this.dist = sc.small ? 5.2 : 4.6;
    this.keys = new Set();
    this.stick = { x: 0, y: 0 };
    this.speed = 0;
    this.phase = 0;
    this.lookAt = 0;     // when the fan last looked round by hand
    this.auto = null;    // { pts, i } while walking on its own
    this.route = null;   // the path to the seat, for the arrows
    this.arrived = false;
    this.fade = null;

    const me = person();
    this.me = me;
    me.g.position.copy(this.pos);
    sc.scene.add(me.g);
    // The person is a real human body, the same as the crowd's (crowd3d.js), once it has
    // loaded; the stand-in above shows until then.
    this.body = walkerMesh();
    this.body.group.scale.setScalar(1.04);
    this.body.ready.then(() => {
      if (this.disposed) return;
      me.g.children.forEach(c => { c.visible = false; });
      me.g.add(this.body.group);
      me.real = true;
    }).catch(() => {});
    this._seatMarker();
    this._arrows();
    this._hud();
    this._bind();
    this._plan(true);
    // Face the way in from the first step.
    if (this.route?.[1]) this.yaw = this.camYaw = yawOf(this.route[1].x - this.pos.x, this.route[1].z - this.pos.z);
    // What the camera keeps in front of it: the gates, cores, kiosks and tunnels drawn here.
    this.occluders = [];
    this.dressing.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.userData.box) this.occluders.push(o); });
    this.ray = new THREE.Raycaster();
    // The fan's own seat is empty until they sit in it.
    const i = venue.seatById?.get(seat.id);
    if (i != null) { this.seatIndex = i; sc._occupy?.(i, true); }
    sc.setLabels?.(false);
    this._place(0);
  }

  // ---------- the seat, the arrows ----------

  _seatMarker() {
    const s = this.seat, g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ec5446', transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    beam.position.y = 20;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.6, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 4), new THREE.MeshBasicMaterial({ color: '#ec5446', toneMapped: false }));
    pin.rotation.x = Math.PI;
    pin.position.y = 2.6;
    g.add(beam, ring, pin);
    g.position.set(s.x, s.y, s.z);
    this.sc.scene.add(g);
    this.marker = { g, ring, pin };
  }

  _arrows() {
    const sh = new THREE.Shape();
    sh.moveTo(-0.42, -0.22); sh.lineTo(0, 0.16); sh.lineTo(0.42, -0.22); sh.lineTo(0.42, 0.06); sh.lineTo(0, 0.44); sh.lineTo(-0.42, 0.06); sh.closePath();
    const geo = new THREE.ShapeGeometry(sh);
    geo.rotateX(-Math.PI / 2);   // flat, pointing to -z
    const mat = new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    this.arrowMax = 36;
    const mesh = new THREE.InstancedMesh(geo, mat, this.arrowMax);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.count = 0;
    this.sc.scene.add(mesh);
    this.arrowMesh = mesh;
  }

  // The way from where the fan stands to the seat. `force`: whatever the timing.
  _plan(force = false) {
    const now = performance.now();
    if (!force && now - (this._planAt || 0) < 1200) return;
    this._planAt = now;
    const pts = this.nav.path({ x: this.pos.x, y: this.ground, z: this.pos.z }, { x: this.seat.x, y: this.seat.y, z: this.seat.z });
    this.route = pts && pts.length > 1 ? pts : null;
    this.routeFrom = this.pos.clone();
  }

  // How far the fan is from the route (metres, flat) and the index of the stretch they are on.
  _onRoute() {
    const r = this.route;
    if (!r) return { d: Infinity, i: 0, t: 0 };
    let best = { d: Infinity, i: 0, t: 0 };
    for (let i = 0; i < r.length - 1; i++) {
      if (r[i].core) continue;
      const a = r[i], b = r[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((this.pos.x - a.x) * dx + (this.pos.z - a.z) * dz) / l2));
      const d = Math.hypot(this.pos.x - a.x - dx * t, this.pos.z - a.z - dz * t) + Math.abs(this.ground - (a.y + (b.y - a.y) * t)) * 2;
      if (d < best.d) best = { d, i, t };
    }
    return best;
  }

  _paintArrows(time) {
    const r = this.route, mesh = this.arrowMesh;
    if (!r || this.arrived) { mesh.count = 0; this.metres = 0; return; }
    const at = this._onRoute();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
    let n = 0, gap = 1.5, offset = (time * 1.4) % gap;
    let left = 0;
    // Remaining length, a stair core counted as its climb.
    for (let i = at.i; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
      left += r[i].core ? Math.abs(b.y - a.y) * 1.6 : (i === at.i ? L * (1 - at.t) : L);
    }
    this.metres = left;
    let d = -offset;
    for (let i = at.i; i < r.length - 1 && n < this.arrowMax; i++) {
      const a = r[i], b = r[i + 1];
      if (a.core) { d = -offset; continue; }
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      const t0 = i === at.i ? at.t * L : 0;
      if (d < t0) d = t0 + ((d - t0) % gap + gap) % gap;
      const yaw = yawOf(b.x - a.x, b.z - a.z);
      q.setFromAxisAngle(up, yaw);
      while (d < L && n < this.arrowMax) {
        const t = d / L, y = a.y + (b.y - a.y) * t;
        p.set(a.x + (b.x - a.x) * t, y + 0.08, a.z + (b.z - a.z) * t);
        // Fade the first one in near the fan's feet.
        const k = Math.min(1, Math.max(0.35, (d - t0 + 0.4) / 1.5));
        s.setScalar(k);
        m.compose(p, q, s);
        mesh.setMatrixAt(n++, m);
        d += gap;
      }
      d -= L;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- on the screen ----------

  _hud() {
    const s = this.seat, el = document.createElement('div');
    el.className = 'walk-hud';
    const where = s.standing ? s.secName : `${s.secName} · Row ${s.row} · Seat ${s.num}`;
    const coarse = matchMedia('(pointer: coarse)').matches;
    el.innerHTML = `
      <div class="walk-top">
        <div class="walk-goal"><span class="walk-eyebrow">Walk to your seat</span><b>${esc(where)}</b><span class="walk-from">From Gate ${this.gate.n}</span></div>
        <div class="walk-dist"><b class="mono" data-w="metres">–</b><span>m to go</span></div>
        <button class="sq walk-x" type="button" data-w="exit" aria-label="Leave walk mode" title="Leave walk mode"><svg><use href="#i-x"/></svg></button>
      </div>
      <p class="walk-hint">${coarse ? 'Use the stick to walk, drag to look round, tap the floor to walk there.' : 'W or ↑ to walk, A D or ← → to turn, Shift to run. Drag to look round, click the floor to walk there.'}</p>
      <div class="walk-stick" aria-hidden="true"><i></i></div>
      <div class="walk-actions">
        <button class="btn btn-coral btn-sm" type="button" data-w="auto">Walk me there</button>
      </div>
      <div class="walk-arrive panel" hidden>
        <p class="eyebrow">You made it</p>
        <h3>This is your seat</h3>
        <p class="walk-arrive-t">${esc(where)}</p>
        <div class="walk-arrive-b"><button class="btn btn-coral btn-sm" type="button" data-w="sit">Sit down and see the stage</button><button class="btn btn-line btn-sm" type="button" data-w="more">Keep walking</button></div>
      </div>
      <div class="walk-fade"><p></p></div>`;
    this.sc.container.appendChild(el);
    this.hud = el;
    this.$metres = el.querySelector('[data-w="metres"]');
    this.$fade = el.querySelector('.walk-fade');
    this.$arrive = el.querySelector('.walk-arrive');
    this.$auto = el.querySelector('[data-w="auto"]');
    // The hint goes once the fan has started (or after a while).
    const hint = el.querySelector('.walk-hint');
    this._hintOff = () => hint.classList.add('is-gone');
    setTimeout(this._hintOff, matchMedia("(pointer: coarse)").matches ? 7000 : 12000);
    el.addEventListener('click', e => {
      const act = e.target.closest('[data-w]')?.dataset.w;
      if (act === 'exit') this.cb.onExit?.();
      if (act === 'auto') { if (this.auto) this._stopAuto(); else this._autoTo({ x: this.seat.x, y: this.seat.y, z: this.seat.z }); }
      if (act === 'sit') this.cb.onArrive?.(this.seat);
      if (act === 'more') { this.$arrive.hidden = true; this.arrivedShown = true; }
    });
  }

  _bind() {
    const el = this.sc.renderer.domElement, stickEl = this.hud.querySelector('.walk-stick'), knob = stickEl.querySelector('i');
    const typing = e => e.target?.closest?.('input, textarea, select, [contenteditable]');
    const KEYS = { KeyW: 1, KeyS: 1, KeyA: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, ShiftLeft: 1, ShiftRight: 1 };
    const kd = e => {
      if (typing(e)) return;
      if (e.code === 'Escape') { this.cb.onExit?.(); return; }
      if (!KEYS[e.code]) return;
      e.preventDefault();
      this.keys.add(e.code);
      if (!e.code.startsWith('Shift')) this._stopAuto();
    };
    const ku = e => this.keys.delete(e.code);
    const blur = () => this.keys.clear();
    // Looking round and tapping the floor, on the canvas.
    let drag = null;
    const down = e => {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: this.camYaw, pitch: this.camPitch, t: performance.now(), moved: 0 };
      el.setPointerCapture?.(e.pointerId);
    };
    const move = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      if (drag.moved < 6) return;
      this.camYaw = drag.yaw - dx * 0.006;
      this.camPitch = THREE.MathUtils.clamp(drag.pitch + dy * 0.004, -0.15, 1.2);
      this.lookAt = performance.now();
    };
    const up = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const quick = performance.now() - drag.t < 450 && drag.moved < 8;
      drag = null;
      if (!quick) return;
      const r = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, this.sc.camera);
      const o = ray.ray.origin, d = ray.ray.direction;
      const hit = this.nav.pick(o.x, o.y, o.z, d.x, d.y, d.z);
      if (hit) this._autoTo(hit, true);
    };
    const wheel = e => { e.preventDefault(); this.dist = THREE.MathUtils.clamp(this.dist + e.deltaY * 0.01, 2.2, 14); };
    // The stick.
    let st = null;
    const sdown = e => { st = { id: e.pointerId }; stickEl.setPointerCapture?.(e.pointerId); smove(e); this._stopAuto(); e.preventDefault(); };
    const smove = e => {
      if (!st || e.pointerId !== st.id) return;
      const r = stickEl.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      this.stick = { x, y: -y };
      knob.style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`;
    };
    const sup = e => { if (!st || e.pointerId !== st.id) return; st = null; this.stick = { x: 0, y: 0 }; knob.style.transform = ''; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    stickEl.addEventListener('pointerdown', sdown);
    stickEl.addEventListener('pointermove', smove);
    stickEl.addEventListener('pointerup', sup);
    stickEl.addEventListener('pointercancel', sup);
    this._unbind = () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
    };
  }

  // ---------- walking on its own ----------

  _autoTo(to, marker = false) {
    const pts = this.nav.path({ x: this.pos.x, y: this.ground, z: this.pos.z }, to);
    if (!pts || pts.length < 2) return;
    this.auto = { pts, i: 1, to };
    this.$auto.textContent = 'Stop';
    if (marker) this._tapMark(pts[pts.length - 1]);
  }

  _stopAuto() {
    if (!this.auto) return;
    this.auto = null;
    this.$auto.textContent = 'Walk me there';
  }

  _tapMark(p) {
    if (!this.tap) {
      this.tap = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.4, 28), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      this.tap.rotation.x = -Math.PI / 2;
      this.sc.scene.add(this.tap);
    }
    this.tap.position.set(p.x, p.y + 0.06, p.z);
    this.tap.userData.at = performance.now();
    this.tap.visible = true;
  }

  // Through a stair core: a short fade while the person takes the stairs.
  _takeStairs(core, up) {
    const to = up ? core.top : core.bottom;
    const away = up ? [-(core.top.fx || core.nx), -(core.top.fz || core.nz)] : [core.bottom.fx, core.bottom.fz];
    // Out on the far door's own cell of the walking grid (walknav.js links the core there), so
    // the person stands on the floor the way on starts from, not just off it in a stand or a void.
    const node = up ? core.b : core.a, at = node >= 0 ? this.nav.posOf(node) : { x: to.x + away[0] * 0.8, y: to.y, z: to.z + away[1] * 0.8 };
    this.fade = { t: 0, done: false, to: at, yaw: yawOf(away[0], away[1]), core };
    const tier = core.tier ? `Tier ${core.tier}` : '';   // i18n-id.js PATTERNS
    this.$fade.querySelector('p').textContent = up ? `Up the stairs${tier ? ` to ${tier}` : ''}…` : 'Down the stairs…';
    this.$fade.classList.add('is-on');
  }

  // ---------- the frame ----------

  update(_dt, time) {
    const nav = this.nav;
    // Its own clock: the scene caps a frame at 50 ms, which would slow the walk on a slow phone.
    const now = performance.now();
    const dt = Math.min(0.25, Math.max(0, (now - (this._last ?? now)) / 1000));
    this._last = now;
    // The stairs' fade: out, move, in.
    if (this.fade) {
      const f = this.fade;
      f.t += dt;
      if (f.t > 0.45 && !f.done) {
        f.done = true;
        this.pos.set(f.to.x, f.to.y, f.to.z);
        this.ground = f.to.y;
        this.yaw = this.camYaw = f.yaw;
        this._cool = f.core;
        // Carry on from the far door: the way from here, found again.
        if (this.auto) { const to = this.auto.to; this.auto = null; this._autoTo(to); if (!this.auto) this.$auto.textContent = 'Walk me there'; }
        this._plan(true);
      }
      if (f.t > 0.9) { this.fade = null; this.$fade.classList.remove('is-on'); }
      this._place(dt, time);
      return;
    }

    // What the fan asks: keys, the stick, or walking on its own.
    let fwd = 0, side = 0, turn = 0;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) fwd += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) fwd -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) turn += 1;
    if (k.has('KeyD') || k.has('ArrowRight')) turn -= 1;
    const run = k.has('ShiftLeft') || k.has('ShiftRight');
    if (turn) { this.camYaw += turn * TURN * dt; if (!fwd) { this.yaw = this.camYaw; } }
    let mx = 0, mz = 0, want = 0;
    const cf = [-Math.sin(this.camYaw), -Math.cos(this.camYaw)], cr = [-cf[1], cf[0]];
    if (fwd || this.stick.x || this.stick.y) {
      const sx = this.stick.x, sy = this.stick.y + fwd;
      mx = cf[0] * sy + cr[0] * sx; mz = cf[1] * sy + cr[1] * sx;
      const l = Math.hypot(mx, mz);
      if (l > 0.01) { want = Math.min(1, l) * (run || Math.hypot(this.stick.x, this.stick.y) > 0.95 ? RUN : WALK); mx /= l; mz /= l; }
      if (fwd < 0 && !this.stick.y && !this.stick.x) want = WALK * 0.6;
    } else if (this.auto) {
      want = WALK * 1.15;
    }
    this.speed += (want - this.speed) * Math.min(1, dt * 8);
    let movedAuto = false;
    if (this.auto && !fwd && !this.stick.x && !this.stick.y) {
      // On its own, the person walks the path itself: it goes round every corner and through
      // every door, so nothing catches them (they used to aim at each point in a straight line
      // and could stop against a wall on the way).
      const p = { x: this.pos.x, z: this.pos.z, y: this.ground };
      const r = followPath(this.nav, this.auto, p, Math.max(0.02, this.speed) * dt);
      this.pos.x = p.x; this.pos.z = p.z; this.ground = p.y;
      if (r.dir) this.yaw += wrap(yawOf(r.dir[0], r.dir[1]) - this.yaw) * Math.min(1, dt * 10);
      if (r.core) this._takeStairs(r.core, r.up);
      else if (r.done) {
        // The end of the path: the last steps to the seat itself, where the grid's cell is off it.
        const to = this.auto.to, d = Math.hypot(to.x - this.pos.x, to.z - this.pos.z);
        if (d > 0.05 && d < 1.5 && Math.abs((to.y ?? this.ground) - this.ground) < 0.8) this.auto.pts.push({ x: to.x, y: to.y ?? this.ground, z: to.z });
        else this._stopAuto();
      }
      movedAuto = true;
    }
    if (want && !this.auto && this.speed > 1) this._hintOff?.();
    const hand = this.hand || (this.hand = {});
    hand.x = this.pos.x; hand.z = this.pos.z; hand.y = this.ground;
    if (!movedAuto) unstick(nav, hand);
    if (!movedAuto && this.speed > 0.05 && (mx || mz)) {
      // Facing: towards the step, easing round.
      const target = yawOf(mx, mz);
      const back = fwd < 0 && !this.stick.y && !this.stick.x;
      if (!back) this.yaw += wrap(target - this.yaw) * Math.min(1, dt * 10);
      // Straight on, along the arrows, or sliding along the wall (walknav.js handStep).
      const r = handStep(nav, hand, this.route, mx, mz, this.speed * dt, dt);
      if (!r.core && !r.moved) this.speed *= 0.5;
      this.pos.x = hand.x; this.pos.z = hand.z; this.ground = hand.y;
      if (r.core) this._takeStairs(r.core, r.up);
    } else if (!movedAuto) { this.pos.x = hand.x; this.pos.z = hand.z; this.ground = hand.y; }
    if (!(mx || mz)) { hand.stall = 0; hand.stallAt = null; }
    // The camera swings round behind a fan steering with the stick or walking on their own.
    if (this.speed > 0.05 && (mx || mz || movedAuto)) {
      const tight = this._ceiling(this.pos.x, this.pos.z, this.ground);
      if (performance.now() - this.lookAt > 1500 && !turn && (tight || this.auto || this.stick.x || this.stick.y)) {
        this.camYaw += wrap(this.yaw - this.camYaw) * Math.min(1, dt * (tight ? 5 : this.auto ? 1.6 : 1.1));
      }
    }
    // A stair core's door, walked into by hand.
    if (!this.auto) {
      for (const c of nav.cores) {
        if (c.dead || c === this._cool) continue;
        const atBottom = Math.hypot(this.pos.x - c.bottom.x, this.pos.z - c.bottom.z) < 0.75 && Math.abs(this.ground - c.bottom.y) < 0.6;
        const atTop = Math.hypot(this.pos.x - c.top.x, this.pos.z - c.top.z) < 0.6 && Math.abs(this.ground - c.top.y) < 0.6;
        // Only walking in: passing a door along the concourse does not take the stairs.
        if ((atBottom || atTop) && this.speed > 0.4 && (mx || mz) && (headsInto(c, atBottom ? c.bottom : c.top, mx, mz) || this.route?.some(q => q.core === c))) { this._takeStairs(c, atBottom); break; }
      }
      if (this._cool) {
        const c = this._cool;
        if (Math.min(Math.hypot(this.pos.x - c.bottom.x, this.pos.z - c.bottom.z), Math.hypot(this.pos.x - c.top.x, this.pos.z - c.top.z)) > 1.6) this._cool = null;
      }
    }
    // Back on the route? Otherwise find the way again.
    const on = this._onRoute();
    if (on.d > 2.5) this._plan();
    // At the seat.
    const atSeat = Math.hypot(this.pos.x - this.seat.x, this.pos.z - this.seat.z) < 1.0 && Math.abs(this.ground - this.seat.y) < 0.8;
    if (atSeat && !this.arrived) {
      this.arrived = true;
      this._stopAuto();
      if (!this.arrivedShown) this.$arrive.hidden = false;
    } else if (!atSeat && this.arrived && Math.hypot(this.pos.x - this.seat.x, this.pos.z - this.seat.z) > 3) {
      this.arrived = false;
    }
    this._place(dt, time);
  }

  // The person, the camera and the markers, for this frame.
  _place(dt, time = 0) {
    const me = this.me, p = this.pos;
    // The body follows the floor's height a little behind (steps, not a lift).
    const by = me.g.position.y;
    me.g.position.set(p.x, dt ? by + (this.ground - by) * Math.min(1, dt * 12) : this.ground, p.z);
    me.g.rotation.y = this.yaw;
    const sp = Math.min(1, this.speed / WALK);
    this.phase += dt * (2.2 + this.speed * 1.55);
    const sw = Math.sin(this.phase) * 0.62 * sp;
    me.legs[0].rotation.x = sw; me.legs[1].rotation.x = -sw;
    me.arms[0].rotation.x = -sw * 0.8; me.arms[1].rotation.x = sw * 0.8;
    me.g.children.forEach(c => { if (c.isMesh) c.position.y = c.userData.y0 ?? (c.userData.y0 = c.position.y); });
    me.head.position.y = 1.72 + Math.abs(Math.cos(this.phase)) * 0.025 * sp;
    if (me.real) {
      this.body.set(this.phase, sp);
      // A little bob at each step.
      this.body.group.position.y = Math.abs(Math.cos(this.phase)) * 0.03 * sp;
    }

    // Third person: behind and above, closer under a roof or a stand.
    const cam = this.sc.camera;
    const under = this._ceiling(p.x, p.z, this.ground);
    const dist = under ? Math.min(this.dist, 1.9) : this.dist;
    const pitch = under ? Math.min(this.camPitch, 0.12) : this.camPitch;
    const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw);
    const target = new THREE.Vector3(p.x, me.g.position.y + EYE, p.z);
    const want = new THREE.Vector3(target.x - fx * dist * Math.cos(pitch), target.y + dist * Math.sin(pitch) + 0.35, target.z - fz * dist * Math.cos(pitch));
    // Keep the camera out of the stand behind (above the floor under it).
    // Nothing of ours between the person and the camera.
    if (this.occluders.length) {
      const dir = want.clone().sub(target), len = dir.length();
      this.ray.set(target, dir.divideScalar(len));
      this.ray.far = len;
      const hit = this.ray.intersectObjects(this.occluders, false)[0];
      if (hit) want.copy(target).addScaledVector(this.ray.ray.direction, Math.max(0.8, hit.distance - 0.35));
    }
    const floor = this._floorUnder(want.x, want.z, want.y);
    if (floor != null && want.y < floor + 1.0) want.y = floor + 1.0;
    if (!this._camInit || !dt) { cam.position.copy(want); this._camInit = true; }
    else cam.position.lerp(want, Math.min(1, dt * 7));
    cam.lookAt(target);
    if (Math.abs(cam.fov - 60) > 0.1) { cam.fov += (60 - cam.fov) * Math.min(1, (dt || 1) * 6); cam.updateProjectionMatrix(); }

    // Markers.
    const mk = this.marker;
    mk.pin.position.y = 2.6 + Math.sin(time * 3) * 0.15;
    mk.pin.rotation.y = time * 1.5;
    mk.ring.scale.setScalar(1 + 0.2 * Math.sin(time * 4));
    if (this.tap?.visible) {
      const age = (performance.now() - this.tap.userData.at) / 900;
      this.tap.material.opacity = Math.max(0, 1 - age);
      this.tap.scale.setScalar(1 + age);
      if (age > 1) this.tap.visible = false;
    }
    this._paintArrows(time);
    if (this.$metres) {
      const m = Math.round(this.metres || 0);
      if (m !== this._m) { this._m = m; this.$metres.textContent = this.arrived ? '0' : String(m); }
    }
  }

  // Is there a floor (a stand, a walkway) overhead here, low enough to matter?
  _ceiling(x, z, y) {
    const c = this.nav.cellOf(x, z);
    if (c < 0) return false;
    for (let k = 0; k < LAYERS; k++) { const v = this.nav.h[c * LAYERS + k]; if (v > y + 1.6 && v < y + 9) return true; }
    // Inside the field's tunnel.
    return this.nav.tunnels.some(t => {
      const dx = t.x1 - t.x0, dz = t.z1 - t.z0, l2 = dx * dx + dz * dz;
      const u = ((x - t.x0) * dx + (z - t.z0) * dz) / l2;
      return u > 0 && u < 1 && Math.hypot(x - t.x0 - dx * u, z - t.z0 - dz * u) < t.w / 2 + 0.3;
    });
  }

  _floorUnder(x, z, y) {
    const c = this.nav.cellOf(x, z);
    if (c < 0) return null;
    let best = null;
    for (let k = 0; k < LAYERS; k++) { const v = this.nav.h[c * LAYERS + k]; if (!Number.isNaN(v) && v < y + 1.2 && (best == null || v > best)) best = v; }
    return best;
  }

  dispose() {
    this.disposed = true;
    this._unbind?.();
    this.body?.dispose();
    const sc = this.sc;
    for (const o of [this.me.g, this.marker.g, this.arrowMesh, this.tap, this.dressing].filter(Boolean)) {
      sc.scene?.remove(o);
      o.traverse?.(m => { if (m.isMesh) { m.geometry?.dispose(); [].concat(m.material).forEach(x => { x?.map?.dispose(); x?.dispose?.(); }); } });
    }
    this.hud?.remove();
    if (this.seatIndex != null) sc._occupy?.(this.seatIndex, false);
    sc.setLabels?.(true);
  }
}

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
