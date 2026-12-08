import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Bright, clean, high-graphic daylight PBR studio environment
 * with PMREM glass/cornea reflections, soft shadows, and transparent cyclorama backdrop.
 */
export function createStudioEnvironment(renderer, scene) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.035);
  scene.environment = envRT.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  // Transparent background so smooth CSS studio cyclorama gradient shows through
  scene.background = null;

  // Bright daylight softbox key light
  const keyLight = new THREE.DirectionalLight('#fffaf2', 2.35);
  keyLight.position.set(4.5, 7.5, 5.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.camera.left = -4;
  keyLight.shadow.camera.right = 4;
  keyLight.shadow.camera.top = 4;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);

  // Soft cool sky rim light for crisp cornea & lens highlights
  const rimLight = new THREE.DirectionalLight('#bae6fd', 1.45);
  rimLight.position.set(-5, 3.5, -4);
  scene.add(rimLight);

  // Warm bounce fill from below/front
  const hemi = new THREE.HemisphereLight('#ffffff', '#e7dac6', 0.95);
  scene.add(hemi);

  // Invisible shadow-catcher plane beneath the 3D eyeball for grounded depth
  const shadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.ShadowMaterial({ opacity: 0.14 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.set(0, -1.42, 0);
  shadowFloor.receiveShadow = true;
  scene.add(shadowFloor);

  return { keyLight, rimLight, hemi, shadowFloor };
}
