// The 3D models of the rack's pieces (js/tryon.js shows them, turning, in 360°). Each piece
// can have a few poses, each its own file: assets/outfit3d/<id>.glb for the first, and
// assets/outfit3d/<id>-<pose>.glb for the others. The models are made from the shop's picture
// with an open-source image-to-3D model (TRELLIS or TripoSR, MIT), by scripts/outfit-3d.md.
//
//   id: [pose, …]   the first pose's file has no suffix
export const POSES = {
  stand: 'Standing',
  walk: 'Walking',
  side: 'Side',
};

export const MODELS = {
};

export const posesOf = id => MODELS[id] || [];
export const modelUrl = (id, pose) => {
  const list = posesOf(id);
  if (!list.length) return '';
  const p = list.includes(pose) ? pose : list[0];
  return `assets/outfit3d/${id}${p === list[0] ? '' : `-${p}`}.glb`;
};
