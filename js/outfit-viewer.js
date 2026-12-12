// The 3D view of one piece (js/tryon.js): its model (a .glb from js/outfit-3d.js) on a soft
// floor, turning slowly on its own; drag to turn it all the way round, pinch or scroll to come
// closer. three.js, already in the bundle for the seat views.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export function createViewer(box) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  box.append(renderer.domElement);

  const scene = new THREE.Scene();
  // A soft room around the piece, so dark cloth still shows its folds and shine.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 50);
  camera.position.set(0, 0.15, 3.2);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3330, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2.5, 3, 2.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2d0, 1.1);
  rim.position.set(-3, 1.5, -2.5);
  scene.add(rim);
  // A soft round shadow under the piece.
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.45)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.62;
  scene.add(floor);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 1.6;
  controls.maxDistance = 5;
  controls.minPolarAngle = Math.PI * 0.18;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.6;
  controls.target.set(0, 0, 0);
  // A hand on the piece stops it turning on its own, until a few seconds after.
  let idle = 0;
  controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(idle); });
  controls.addEventListener('end', () => { idle = setTimeout(() => { controls.autoRotate = true; }, 4000); });

  // The files are packed with meshopt (gltf-transform optimize, see js/outfit-3d.js).
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let model = null, raf = 0, alive = true, ask = 0;

  const size = () => {
    const w = box.clientWidth || 1, h = box.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size);
  ro.observe(box);
  size();

  const frame = () => {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    controls.update();
    renderer.render(scene, camera);
  };
  frame();

  const drop = () => {
    if (!model) return;
    scene.remove(model);
    model.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.dispose(); }); });
    model = null;
  };

  return {
    // Shows the model at url. Resolves when it is on, rejects when it could not be loaded.
    async show(url) {
      const n = ++ask;
      const gltf = await loader.loadAsync(url);
      if (n !== ask || !alive) return;
      drop();
      model = gltf.scene;
      // Centred on the floor and the same height whatever the file's own units.
      const b = new THREE.Box3().setFromObject(model), s = new THREE.Vector3();
      b.getSize(s);
      const k = 1.25 / Math.max(s.x, s.y, s.z, 1e-6);
      model.scale.setScalar(k);
      const b2 = new THREE.Box3().setFromObject(model), mid = new THREE.Vector3();
      b2.getCenter(mid);
      model.position.sub(mid);
      floor.position.y = -(b2.max.y - b2.min.y) / 2 - 0.01;
      scene.add(model);
      controls.reset();
    },
    clear() { ask++; drop(); },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(idle);
      ro.disconnect();
      drop();
      controls.dispose();
      scene.environment?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
