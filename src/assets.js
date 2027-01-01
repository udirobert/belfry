import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let loader = null;
function getLoader() {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  return loader;
}

// Optional yaw/pitch fixes per model, tuned against the real files.
export const TWEAKS = {
  'harbor-skiff': { yaw: 0, pitch: 0, roll: 0 },
  'harbor-bell-hero': { yaw: 0, pitch: 0 },
  'tower-winch': { yaw: 0, pitch: 0 },
  'tower-pulley': { yaw: 0, pitch: 0 },
};

// Loads ./assets/models/<name>.glb and returns a normalised wrapper:
// centred on x/z, bottom at y=0, scaled so its largest extent (or height) is `size`.
export async function loadModel(name, { height = null, maxDim = null } = {}) {
  let gltf;
  try {
    gltf = await getLoader().loadAsync('./assets/models/' + name + '.glb');
  } catch (e) {
    console.warn('[assets] missing model', name, e?.message || e);
    return null;
  }
  const root = gltf.scene || gltf.scenes?.[0];
  if (!root) return null;
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3(); box.getSize(size);
  const centre = new THREE.Vector3(); box.getCenter(centre);
  let s = 1;
  if (height) s = height / Math.max(1e-4, size.y);
  else if (maxDim) s = maxDim / Math.max(1e-4, Math.max(size.x, size.y, size.z));
  const wrap = new THREE.Group();
  root.position.set(-centre.x, -box.min.y, -centre.z);
  const inner = new THREE.Group();
  inner.add(root);
  inner.scale.setScalar(s);
  wrap.add(inner);
  wrap.userData.inner = inner;
  wrap.userData.size = size.clone().multiplyScalar(s);
  return wrap;
}
