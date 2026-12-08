import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './sim-shared.css';
import { createStudioEnvironment } from '../three/StudioEnvironment.js';
import { EyeAnatomy3D } from '../three/EyeAnatomy3D.js';
import { OpticalBench3D } from '../three/OpticalBench3D.js';

const PRESETS = {
  myopia2: { targetSphere: -2.0, targetCylinder: 0, targetAdd: 0, axialLengthMm: 25.0, pdMm: 64, irisColor: '#4a2e1b', irisAccent: '#8a5a2b' },
  myopia4: { targetSphere: -4.0, targetCylinder: 0, targetAdd: 0, axialLengthMm: 26.2, pdMm: 64, irisColor: '#3d2817', irisAccent: '#78502e' },
  hyper2: { targetSphere: 2.0, targetCylinder: 0, targetAdd: 1.0, axialLengthMm: 22.9, pdMm: 62, irisColor: '#3a2416', irisAccent: '#6b472d' },
  hyper3: { targetSphere: 3.0, targetCylinder: 0, targetAdd: 1.0, axialLengthMm: 22.4, pdMm: 62, irisColor: '#365446', irisAccent: '#6ca184' }
};

const state = {
  presetKey: 'myopia2',
  powerD: 0,
  lensMounted: true,
  ior: 1.5,
  coating: 'ar'
};

const canvas = document.getElementById('sim-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
createStudioEnvironment(renderer, scene);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(-1.35, 1.55, 5.1);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 2.4;
controls.maxDistance = 9.0;
controls.target.set(-1.15, -0.1, 0);

const eye3D = new EyeAnatomy3D();
scene.add(eye3D.group);

const bench = new OpticalBench3D();
scene.add(bench.group);

function syncBench() {
  const cust = PRESETS[state.presetKey];
  eye3D.setCustomerParams(cust);

  bench.updateCorrectiveLensGeometry(
    state.powerD,
    0,
    0,
    state.ior,
    state.coating,
    state.lensMounted
  );

  const res = bench.updateRays(
    cust,
    { sphere: state.powerD, cylinder: 0, axis: 0, add: 0, pd: cust.pdMm },
    eye3D.getRetinaWorldX(),
    state.lensMounted,
    true
  );

  eye3D.setFoveaFocusQuality(res.focusQuality);

  const label = state.powerD > 0 ? `+${state.powerD.toFixed(1)} D` : `${state.powerD.toFixed(1)} D`;
  document.getElementById('val-power').textContent = state.lensMounted ? label : 'Off';

  const statusEl = document.getElementById('bench-status');
  const diff = Math.abs((state.lensMounted ? state.powerD : 0) - cust.targetSphere);
  const isLocked = diff < 0.05;
  statusEl.className = `status-banner ${isLocked ? 'good' : ''}`;
  if (isLocked) {
    statusEl.textContent = `🎯 20/20 Focus Locked! ${label} bends rays cleanly onto the fovea.`;
  } else {
    const targetLabel = cust.targetSphere > 0 ? `+${cust.targetSphere.toFixed(1)} D` : `${cust.targetSphere.toFixed(1)} D`;
    statusEl.textContent = `Target Rx: ${targetLabel}. Slide power to align the glowing focal sphere onto the retina!`;
  }
}

document.querySelectorAll('[data-rx]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-rx]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.presetKey = btn.dataset.rx;
    syncBench();
  });
});

document.getElementById('btn-lens-on').addEventListener('click', (e) => {
  state.lensMounted = true;
  e.target.classList.add('active');
  document.getElementById('btn-lens-off').classList.remove('active');
  syncBench();
});

document.getElementById('btn-lens-off').addEventListener('click', (e) => {
  state.lensMounted = false;
  e.target.classList.add('active');
  document.getElementById('btn-lens-on').classList.remove('active');
  syncBench();
});

document.getElementById('slider-power').addEventListener('input', (e) => {
  state.powerD = parseFloat(e.target.value);
  if (!state.lensMounted) {
    state.lensMounted = true;
    document.getElementById('btn-lens-on').classList.add('active');
    document.getElementById('btn-lens-off').classList.remove('active');
  }
  syncBench();
});

document.querySelectorAll('[data-ior]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-ior]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.ior = parseFloat(btn.dataset.ior);
    syncBench();
  });
});

document.querySelectorAll('[data-coat]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-coat]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.coating = btn.dataset.coat;
    syncBench();
  });
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

syncBench();

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
