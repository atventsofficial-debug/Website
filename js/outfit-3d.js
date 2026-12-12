// The 3D models of the rack's pieces (js/tryon.js shows them, turning, in 360°). Each piece
// can have a few poses, each its own file: assets/outfit3d/<id>.glb for the first, and
// assets/outfit3d/<id>-<pose>.glb for the others. The models are made from the shop's picture
// with an open-source image-to-3D model (TRELLIS, MIT) on a free Colab GPU, by
// scripts/outfit-3d/atvents_3d_colab.ipynb, then shrunk with gltf-transform (meshopt + WebP).
// Pieces whose model came out broken (a lost sleeve, a smeared face, a dark made-up back) are
// left out and keep only their photos.
//
//   id: [pose, …]   the first pose's file has no suffix
export const POSES = {
  stand: 'Standing',
  walk: 'Walking',
  side: 'Side',
};

export const MODELS = {
  'aape-stripe-varsity': ['stand'],
  'adidas-satin-sst': ['stand'],
  'adidas-sst-baby-tee': ['stand'],
  'balmain-band-tee': ['stand'],
  'boss-derrel-cap': ['stand'],
  'cardinal-classic-leather': ['stand'],
  'cardinal-oversize-black': ['stand'],
  'desigual-space-corset': ['stand'],
  'gap-denim-corset': ['stand'],
  'harley-flying-eagle': ['stand'],
  'hm-gazani-red': ['stand'],
  'hm-mirabel-black': ['stand'],
  'hm-paola-wrap': ['stand'],
  'hm-vivvi-black': ['stand'],
  'levis-relaxed-trucker-dark': ['stand'],
  'levis-trucker-women': ['stand'],
  'mango-corset-straps': ['stand'],
  'mango-quilted-leather': ['stand'],
  'mlb-ny-varsity': ['stand'],
  'newera-dodgers-9seventy': ['stand'],
  'newera-yankees-camel': ['stand'],
  'newera-yankees-red': ['stand'],
  'on-merino-beanie': ['stand'],
  'roster-bomber-black': ['stand'],
  'tommy-mix-varsity': ['stand'],
  'tommy-script-bucket': ['stand'],
  'wimiu-lace-bustier': ['stand'],
};

export const posesOf = id => MODELS[id] || [];
export const modelUrl = (id, pose) => {
  const list = posesOf(id);
  if (!list.length) return '';
  const p = list.includes(pose) ? pose : list[0];
  return `assets/outfit3d/${id}${p === list[0] ? '' : `-${p}`}.glb`;
};
