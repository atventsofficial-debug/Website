import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplify, quantize, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const [src, out, targetTris = '9000', texSize = '1024'] = process.argv.slice(2);
const doc = await io.read(src);
const root = doc.getRoot();
root.listAnimations().forEach(a => a.dispose());
for (const n of root.listNodes()) n.setName(n.getName().replace(/^.*:/, ''));
for (const m of root.listMaterials()) {
  m.setAlphaMode(/hair|lash|brow/i.test(m.getName()) ? 'MASK' : 'OPAQUE');
  m.setAlphaCutoff(0.45);
  m.setMetallicFactor(0); m.setRoughnessFactor(0.72);
  m.getMetallicRoughnessTexture()?.dispose(); m.setMetallicRoughnessTexture(null);
  m.setOcclusionTexture(null); m.setEmissiveTexture(null); m.setEmissiveFactor([0, 0, 0]);
  m.setDoubleSided(/hair|lash/i.test(m.getName()));
}
await doc.transform(prune({ propertyTypes: ['Accessor', 'Material', 'Texture', 'Mesh'] }), dedup({ propertyTypes: ['Accessor', 'Material', 'Texture', 'Mesh'] }), weld());
const tris = () => root.listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((b, p) => b + (p.getIndices()?.getCount() || 0) / 3, 0), 0);
const t0 = tris();
const ratio = Math.min(1, +targetTris / t0);
if (ratio < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.02, lockBorder: true }));
// textures: skin/clothes 1024, hair and normals 512, all lossy webp (alpha too)
const normals = new Set(root.listMaterials().map(m => m.getNormalTexture()).filter(Boolean));
const hairs = new Set(root.listMaterials().filter(m => /hair|lash|brow/i.test(m.getName())).map(m => m.getBaseColorTexture()).filter(Boolean));
for (const t of root.listTextures()) {
  const size = normals.has(t) || hairs.has(t) ? 512 : +texSize;
  const img = await sharp(Buffer.from(t.getImage())).resize(size, size).webp({ quality: normals.has(t) ? 80 : 78, alphaQuality: 60, effort: 5 }).toBuffer();
  t.setImage(new Uint8Array(img)).setMimeType('image/webp').setURI(t.getURI().replace(/\.\w+$/, '.webp'));
}
await doc.transform(prune({ propertyTypes: ['Accessor', 'Material', 'Texture'] }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc);
console.log(src.split('/').pop(), Math.round(t0), '->', Math.round(tris()), (fs.statSync(out).size / 1024).toFixed(0) + 'KB');
