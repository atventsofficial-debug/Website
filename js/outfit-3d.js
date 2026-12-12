// The 3D models of the try-on's pieces (js/tryon.js shows them, turning, in 360°), one file
// each: assets/outfit3d/<id>.glb. The models are made from the shop's picture
// with an open-source image-to-3D model (TRELLIS, MIT) on a free Colab GPU, by
// scripts/outfit-3d/atvents_3d_colab.ipynb, then shrunk with gltf-transform (meshopt + WebP).
// Pieces whose model came out broken (a lost sleeve, a smeared face, a dark made-up back) are
// left out and keep only their photos.
export const MODELS = new Set([
  'aape-stripe-varsity',
  'adidas-satin-sst',
  'adidas-sst-baby-tee',
  'balmain-band-tee',
  'boss-derrel-cap',
  'cardinal-classic-leather',
  'cardinal-oversize-black',
  'desigual-space-corset',
  'gap-denim-corset',
  'harley-flying-eagle',
  'hm-gazani-red',
  'hm-mirabel-black',
  'hm-paola-wrap',
  'hm-vivvi-black',
  'levis-relaxed-trucker-dark',
  'levis-trucker-women',
  'mango-corset-straps',
  'mango-quilted-leather',
  'mlb-ny-varsity',
  'newera-dodgers-9seventy',
  'newera-yankees-camel',
  'newera-yankees-red',
  'on-merino-beanie',
  'roster-bomber-black',
  'tommy-mix-varsity',
  'tommy-script-bucket',
  'wimiu-lace-bustier',
]);

export const has3d = id => MODELS.has(id);
export const modelUrl = id => (MODELS.has(id) ? `assets/outfit3d/${id}.glb` : '');
