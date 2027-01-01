# Real crowd for Advanced 3D (js/realcrowd.js)

Advanced mode swaps the nearest people in front of the seat for real, textured, animated
humans. The files in `assets/crowd/real/` are built here from Mixamo (Adobe) characters and
clips, which Adobe licenses royalty free for use in products (not for resale as raw assets).

Source used (Dec 2026): the Hugging Face dataset `Leeoo/mixamo-rigs-clips` (`char/*.glb`,
`anim/*.glb`, Mixamo files converted with FBX2glTF).

Characters kept (realistic, everyday clothes): Adam, Brian, Bryce, Elizabeth, James, Jody, Joe,
Leonard, Louise, Martha, Megan, Sophie.

Clips: Happy_Idle, Neutral_Idle, Unarmed_Idle_01, Excited, Clapping, Victory_Idle,
Shake_Fist, Waving. The raised light-stick arm is aimed in code over the clip.

```sh
npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
# each character: ~9-14k triangles, 1024 px skin/clothes, 512 px hair and normals, webp, meshopt
node scripts/real-crowd/build-chars.mjs src/char/Sophie.glb assets/crowd/real/Sophie.glb
# all clips in one file, bones without the Mixamo prefix, fingers dropped, 20 fps
node scripts/real-crowd/build-anims.mjs assets/crowd/real/moves.json src/anim/{Happy_Idle,Neutral_Idle,Unarmed_Idle_01,Excited,Clapping,Victory_Idle,Shake_Fist,Waving}.glb
```

Bump `V` in js/realcrowd.js when the files change.

Seated clips (Everyone: Seated), shorter and at 12 fps, in their own file:

```sh
FPS=12 MAXD=6 node scripts/real-crowd/build-anims.mjs assets/crowd/real/seated.json src/anim/{Sitting_Idle,Sitting_Clap,Sitting_Thumbs_Up}.glb
```
