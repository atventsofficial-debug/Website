// All clips into one small JSON: { clips: { name: { d, tracks: [[bone, path, times[], values[]]] } } }
import { NodeIO } from '@gltf-transform/core';
import fs from 'node:fs';
const io = new NodeIO();
const FPS = +(process.env.FPS || 20), MAXD = +(process.env.MAXD || 1e9);
const out = { fps: FPS, rest: null, clips: {} };
for (const f of process.argv.slice(3)) {
  const doc = await io.read(f);
  const a = doc.getRoot().listAnimations()[0];
  if (!out.rest) {
    // The clips' own skeleton at rest, parents before children: [bone, parent, qx, qy, qz, qw, hipsY]
    out.rest = [];
    const walk = (n, parent) => {
      const name = n.getName().replace(/^.*:/, '');
      if (name !== 'RootNode' && !/Hand(Thumb|Index|Middle|Ring|Pinky)|_end$|HeadTop_End|Toe_End/.test(name)) out.rest.push([name, parent, ...n.getRotation().map(x => +x.toFixed(5)), +n.getTranslation()[1].toFixed(4)]);
      n.listChildren().forEach(c => walk(c, name === 'RootNode' ? null : name));
    };
    doc.getRoot().listScenes()[0].listChildren().forEach(n => walk(n, null));
  }
  const name = f.split('/').pop().replace('.glb', '');
  let d = 0; const tracks = [];
  for (const c of a.listChannels()) {
    const bone = c.getTargetNode().getName().replace(/^.*:/, ''), path = c.getTargetPath();
    if (path === 'scale' || /Hand(Thumb|Index|Middle|Ring|Pinky)/.test(bone)) continue;
    if (path === 'translation' && bone !== 'Hips') continue;
    const s = c.getSampler(), T = s.getInput().getArray(), V = s.getOutput().getArray(), k = path === 'rotation' ? 4 : 3;
    d = Math.max(d, Math.min(MAXD, T[T.length - 1]));
    // resample to 20 fps (nearest key; Mixamo exports at 30)
    const times = [], vals = [];
    let j = 0;
    for (let t = 0; t <= Math.min(MAXD, T[T.length - 1]) + 1e-6; t += 1 / FPS) {
      while (j < T.length - 1 && T[j + 1] <= t) j++;
      times.push(+t.toFixed(3));
      for (let q = 0; q < k; q++) vals.push(path === 'translation' && q !== 1 ? 0 : +V[j * k + q].toFixed(path === 'rotation' ? 4 : 3));
    }
    // a bone that never moves: one key
    const same = vals.every((v, i) => v === vals[i % k]);
    tracks.push([bone, path, same ? [0] : times, same ? vals.slice(0, k) : vals]);
  }
  out.clips[name] = { d: +d.toFixed(3), tracks };
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(Object.keys(out.clips).length, 'clips', (fs.statSync(process.argv[2]).size / 1024).toFixed(0), 'KB');
