# 3D models of the outfit rack

The rack on `/#tryon` shows a turning 3D model for the pieces listed in `js/outfit-3d.js`.
The models are made from the shop's own pictures with TRELLIS (Microsoft, MIT licence) on a
free Google Colab GPU.

1. Open `atvents_3d_colab.ipynb` in Colab (GitHub tab), pick a T4 GPU and runtime version
   2026.01 (Python 3.12), then Runtime → Run all. The install takes about 15 minutes and the
   42 pieces about one minute each. Cell 6 shows them all in a gallery you can turn.
2. Cell 7 zips them (`atvents-3d.zip`, about 55 MB) and downloads it.
3. Look at every model from four sides and drop the broken ones: a sleeve that came off, a
   smeared face, a back that came out much darker than the front.
4. Shrink each kept file (about 1.6 MB → 150 KB) and put it in `assets/outfit3d/<id>.glb`:

   ```
   npx @gltf-transform/cli@4 optimize in.glb assets/outfit3d/<id>.glb \
     --compress meshopt --texture-compress webp --texture-size 1024
   ```

5. Add `'<id>': ['stand']` to `MODELS` in `js/outfit-3d.js` (`js/outfit-viewer.js` already
   reads meshopt files). `npm test` checks that every listed file is there and packed.
