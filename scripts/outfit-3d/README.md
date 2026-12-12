# 3D models of the outfit rack

The rack on `/#tryon` shows a turning 3D model for the pieces listed in `js/outfit-3d.js`.
Every model is the garment on its own, never a person or a mannequin. They are made from the
shop's own photos of the piece alone with TRELLIS (Microsoft, MIT licence) on a free Google
Colab GPU.

1. Pick the photos. On each product page, take the photo of the piece alone from the front
   and, where the shop has one, from the back (not the photos of a model wearing it). Put
   their addresses in `ITEMS` (cell 4), front first. `crop` cuts off a caption or a hanger;
   `fill` keeps white parts of a piece on a plain white background (a white sleeve, a white tee).
2. Open `atvents_3d_colab.ipynb` in Colab (GitHub tab), pick a T4 GPU and runtime version
   2026.01 (Python 3.12), then Runtime → Run all. The install takes about 15 minutes, the
   cut-outs about 5, and each piece 2 to 3 minutes. Cell 7 shows them all in a gallery you
   can turn.
3. Cell 8 zips them (`atvents-3d.zip`) and downloads it.
4. Look at every model from four sides and drop the broken ones: a sleeve that came off, a
   back much darker than the piece. To try one again, delete its `.glb` in Drive, give it
   another seed in `SEED` (cell 6) and run cell 6 again.
5. Shrink each kept file and put it in `assets/outfit3d/<id>.glb`:

   ```
   npx @gltf-transform/cli@4 optimize in.glb assets/outfit3d/<id>.glb \
     --compress meshopt --texture-compress webp --texture-size 2048
   ```

6. Add `'<id>': ['stand']` to `MODELS` in `js/outfit-3d.js` (`js/outfit-viewer.js` already
   reads meshopt files). `npm test` checks that every listed file is there and packed.
