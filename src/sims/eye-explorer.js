import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './sim-shared.css';
import { createStudioEnvironment } from '../three/StudioEnvironment.js';
import { EyeAnatomy3D } from '../three/EyeAnatomy3D.js';
import { attachSimScoreWidget } from '../utils/SimScoreWidget.js';

const CONDITIONS = {
  normal: {
    axialLengthMm: 24.0,
    irisColor: '#2f5d7c',
    irisAccent: '#63b3ed',
    noteTitle: 'Normal Vision (Emmetropia · 24.0 mm)',
    noteBody: 'Incoming light rays refract through the Cornea and Crystalline Lens to converge precisely on the Retina Fovea.'
  },
  myopia: {
    axialLengthMm: 25.6,
    irisColor: '#3d2817',
    irisAccent: '#8a5a2b',
    noteTitle: 'Myopia — Elongated Eye (25.6 mm)',
    noteBody: 'Longer axial length causes light rays to converge in front of the retina, blurring distant objects.'
  },
  hyperopia: {
    axialLengthMm: 22.4,
    irisColor: '#2c5e4f',
    irisAccent: '#52b788',
    noteTitle: 'Hypermetropia — Short Eye (22.4 mm)',
    noteBody: 'Shorter axial length leaves the focal convergence behind the retina unless the lens accommodates extra power.'
  }
};

const STAGES = {
  explore: {
    title: 'Step 1 · Explore the Human Eye',
    body: 'Rotate to inspect the glossy transparent Cornea, textured Iris, dynamic Pupil, white vascular Sclera, extraocular muscles, and Optic Nerve.',
    nextLabel: 'Next: Open Eye Cutaway →',
    nextStage: 'cutaway',
    cameraPos: new THREE.Vector3(-2.45, 0.45, 3.25),
    target: new THREE.Vector3(0.05, 0.0, 0.0),
    showCond: false
  },
  cutaway: {
    title: 'Step 2 · Anatomical Cutaway',
    body: 'Reveals internal layers: outer Sclera, vascular Choroid, light-sensing Retina & Fovea, Ciliary Body, Zonules, and Crystalline Lens.',
    nextLabel: 'Next: Reassemble Full Eye →',
    nextStage: 'full',
    cameraPos: new THREE.Vector3(-0.55, 0.42, 3.55),
    target: new THREE.Vector3(0.05, 0.0, 0.0),
    showCond: false
  },
  full: {
    title: 'Step 3 · Complete Full Eye',
    body: 'All internal chambers seated inside the intact eyeball. Toggle Labels anytime or continue to animate real-time light refraction.',
    nextLabel: 'Next: Light Vision Animation →',
    nextStage: 'animate',
    cameraPos: new THREE.Vector3(-2.25, 0.44, 3.38),
    target: new THREE.Vector3(0.05, 0.0, 0.0),
    showCond: false
  },
  animate: {
    title: 'Step 4 · Light Refraction & Focus',
    body: 'Watch photons travel through the Cornea, dynamic Pupil, and flexing Crystalline Lens onto the Retina. Compare Normal, Myopia & Hypermetropia.',
    nextLabel: '↻ Restart Flow (Explore Eye)',
    nextStage: 'explore',
    cameraPos: new THREE.Vector3(-0.18, 0.28, 3.92),
    target: new THREE.Vector3(-0.15, 0.0, 0.0),
    showCond: true
  }
};

const canvas = document.getElementById('sim-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
createStudioEnvironment(renderer, scene);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.copy(STAGES.explore.cameraPos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 1.9;
controls.maxDistance = 6.2;
controls.target.copy(STAGES.explore.target);

const eye3D = new EyeAnatomy3D();
eye3D.setCustomerParams(CONDITIONS.normal);
eye3D.setAccommodation(0.22);
eye3D.setPupilDilation(0.35);
scene.add(eye3D.group);

let currentStage = 'explore';
let currentCond = 'normal';
let labelsVisible = false;
let userTouchedLabels = false;
let camLerpActive = false;
let desiredCamPos = STAGES.explore.cameraPos.clone();
let desiredTarget = STAGES.explore.target.clone();

const inspectorBox = document.getElementById('inspector-box');
const condSection = document.getElementById('cond-section');
const btnLabels = document.getElementById('btn-labels');
const btnNextStage = document.getElementById('btn-next-stage');
const labelsSvg = document.getElementById('labels-svg');
const labelsLayer = document.getElementById('labels-layer');

const scoreWidget = attachSimScoreWidget({ gameId: 'eye-explorer' });
const visitedStages = new Set(['explore']);
const inspectedParts = new Set();
const testedConds = new Set(['normal']);
let usedLabelsBonus = false;

function recomputeEyeScore() {
  const stagePts = visitedStages.size * 150; // up to 600
  const labelPts = usedLabelsBonus ? 100 : 0; // up to 100
  const partPts = Math.min(4, inspectedParts.size) * 50; // up to 200
  const condPts = Math.min(2, Math.max(0, testedConds.size - 1)) * 50; // up to 100
  const total = Math.min(1000, stagePts + labelPts + partPts + condPts);
  scoreWidget.updateMetrics({
    score: total,
    accuracyPct: Math.round(total / 10),
    netProfit: 0
  });
}

let labelNodes = [];

function setInspector(title, body) {
  inspectorBox.innerHTML = `<strong>${title}</strong><p>${body}</p>`;
}

function updateLabelsButton() {
  btnLabels.textContent = labelsVisible ? '🏷️ Labels: ON' : '🏷️ Labels: OFF';
  btnLabels.classList.toggle('active', labelsVisible);
}

function rebuildLabelElements() {
  labelsLayer.innerHTML = '';
  labelsSvg.innerHTML = '';
  labelNodes = [];

  if (!labelsVisible) return;

  const anchors = eye3D.getPartAnchors();
  anchors.forEach((anchor) => {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'eye-label-pill';
    pill.dataset.part = anchor.id;
    pill.innerHTML = `<span class="eye-label-title">${anchor.label}</span><span class="eye-label-sub">${anchor.sub}</span>`;
    pill.addEventListener('click', () => {
      eye3D.highlightPart(anchor.id);
      inspectedParts.add(anchor.id);
      recomputeEyeScore();
      const partMesh = eye3D.parts[anchor.id];
      if (partMesh?.userData?.title) {
        setInspector(partMesh.userData.title, partMesh.userData.subtitle);
      }
      labelNodes.forEach((n) => n.pill.classList.toggle('active', n.anchor.id === anchor.id));
    });

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('stroke', '#0f766e');
    line.setAttribute('stroke-width', '1.6');
    line.setAttribute('stroke-dasharray', '3 2');
    line.setAttribute('opacity', '0.75');

    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', '4');
    dot.setAttribute('fill', '#0f766e');
    dot.setAttribute('stroke', '#ffffff');
    dot.setAttribute('stroke-width', '1.5');

    labelsSvg.appendChild(line);
    labelsSvg.appendChild(dot);
    labelsLayer.appendChild(pill);
    labelNodes.push({ anchor, pill, line, dot });
  });
}

function updateProjectedLabels() {
  if (!labelsVisible || labelNodes.length === 0) return;

  const w = window.innerWidth;
  const h = window.innerHeight;
  const eyeCenter = new THREE.Vector3(0, 0, 0).project(camera);
  const cx = (eyeCenter.x * 0.5 + 0.5) * w;
  const cy = (-eyeCenter.y * 0.5 + 0.5) * h;

  const liveAnchors = eye3D.getPartAnchors();
  const anchorById = Object.fromEntries(liveAnchors.map((a) => [a.id, a]));

  const placedY = { left: [], right: [] };

  labelNodes.forEach(({ anchor, pill, line, dot }) => {
    const live = anchorById[anchor.id];
    if (!live) return;

    const proj = live.worldPos.clone().project(camera);
    const sx = (proj.x * 0.5 + 0.5) * w;
    const sy = (-proj.y * 0.5 + 0.5) * h;

    // Fan labels outward away from the eye globe so they stay crystal clear
    let dx = sx - cx;
    let dy = sy - cy;
    const dist = Math.hypot(dx, dy) || 1;
    dx /= dist;
    dy /= dist;

    const isMobile = w <= 820;
    const spreadX = isMobile ? 52 : 96;
    const spreadY = isMobile ? 44 : 72;

    let lx = sx + dx * spreadX;
    let ly = sy + dy * spreadY;

    if (!isMobile) {
      if (live.side === 'left') lx = Math.min(lx, cx - 175);
      else if (live.side === 'right') lx = Math.max(lx, cx + 175);
      else if (live.side === 'top') ly = Math.min(ly, cy - 165);
      else if (live.side === 'bottom') ly = Math.max(ly, cy + 165);
    }

    const minX = isMobile ? 62 : 95;
    const maxX = isMobile ? Math.max(minX + 20, w - 62) : Math.max(200, w - 350);
    const minY = isMobile ? 96 : 92;
    const maxY = isMobile ? Math.max(minY + 40, h - 255) : h - 105;

    // Keep within viewport margins away from top bar and side/bottom panel
    lx = THREE.MathUtils.clamp(lx, minX, maxX);
    ly = THREE.MathUtils.clamp(ly, minY, maxY);

    const bucket = lx < cx ? placedY.left : placedY.right;
    const minGap = isMobile ? 36 : 46;
    for (const prevY of bucket) {
      if (Math.abs(ly - prevY) < minGap) {
        ly = prevY + (ly >= prevY ? minGap + 2 : -(minGap + 2));
        ly = THREE.MathUtils.clamp(ly, minY, maxY);
      }
    }
    bucket.push(ly);

    pill.style.left = `${lx}px`;
    pill.style.top = `${ly}px`;

    line.setAttribute('x1', sx.toFixed(1));
    line.setAttribute('y1', sy.toFixed(1));
    line.setAttribute('x2', lx.toFixed(1));
    line.setAttribute('y2', ly.toFixed(1));
    dot.setAttribute('cx', sx.toFixed(1));
    dot.setAttribute('cy', sy.toFixed(1));
  });
}

function setStage(stageKey) {
  const cfg = STAGES[stageKey];
  if (!cfg) return;
  currentStage = stageKey;
  visitedStages.add(stageKey);
  if (stageKey === 'cutaway') usedLabelsBonus = true;
  recomputeEyeScore();

  document.querySelectorAll('[data-stage]').forEach((b) => {
    b.classList.toggle('active', b.dataset.stage === stageKey);
  });

  if (stageKey === 'explore') {
    eye3D.setTranslucentFull(false);
    eye3D.setCutaway(false);
    eye3D.setRayAnimation(false);
    if (!userTouchedLabels) labelsVisible = false;
  } else if (stageKey === 'cutaway') {
    eye3D.setTranslucentFull(false);
    eye3D.setCutaway(true);
    eye3D.setRayAnimation(false);
    if (!userTouchedLabels) labelsVisible = true;
  } else if (stageKey === 'full') {
    eye3D.setTranslucentFull(false);
    eye3D.setCutaway(false);
    eye3D.setRayAnimation(false);
    if (!userTouchedLabels) labelsVisible = false;
  } else if (stageKey === 'animate') {
    eye3D.setTranslucentFull(true);
    if (!userTouchedLabels) labelsVisible = false;
  }

  desiredCamPos.copy(cfg.cameraPos);
  desiredTarget.copy(cfg.target);
  camLerpActive = true;

  condSection.style.display = cfg.showCond ? 'block' : 'none';
  btnNextStage.textContent = cfg.nextLabel;
  setInspector(cfg.title, cfg.body);
  updateLabelsButton();
  rebuildLabelElements();
}

// Raycast clicking on 3D structures
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPt = { x: 0, y: 0 };

canvas.addEventListener('pointerdown', (e) => {
  downPt = { x: e.clientX, y: e.clientY };
  camLerpActive = false;
});

canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 6) return;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(eye3D.interactables, false).filter((h) => h.object.visible);
  if (hits.length > 0) {
    const info = hits[0].object.userData;
    if (info?.partId) {
      eye3D.highlightPart(info.partId);
      inspectedParts.add(info.partId);
      recomputeEyeScore();
      setInspector(info.title, info.subtitle);
      labelNodes.forEach((n) => n.pill.classList.toggle('active', n.anchor.id === info.partId));
    }
  }
});

// UI controls
document.querySelectorAll('[data-stage]').forEach((btn) => {
  btn.addEventListener('click', () => setStage(btn.dataset.stage));
});

btnNextStage.addEventListener('click', () => {
  setStage(STAGES[currentStage].nextStage);
});

btnLabels.addEventListener('click', () => {
  userTouchedLabels = true;
  labelsVisible = !labelsVisible;
  if (labelsVisible) {
    usedLabelsBonus = true;
    recomputeEyeScore();
  }
  updateLabelsButton();
  rebuildLabelElements();
});

document.getElementById('btn-reset').addEventListener('click', () => {
  const cfg = STAGES[currentStage];
  desiredCamPos.copy(cfg.cameraPos);
  desiredTarget.copy(cfg.target);
  camLerpActive = true;
  eye3D.highlightPart(null);
  labelNodes.forEach((n) => n.pill.classList.remove('active'));
  setInspector(cfg.title, cfg.body);
});

document.querySelectorAll('[data-cond]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const condKey = btn.dataset.cond;
    const cond = CONDITIONS[condKey];
    if (!cond) return;
    currentCond = condKey;
    testedConds.add(condKey);
    recomputeEyeScore();
    document.querySelectorAll('[data-cond]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    eye3D.setCustomerParams(cond);
    setInspector(cond.noteTitle, cond.noteBody);
  });
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Start clean in Stage 1 (Explore Human Eye)
setStage('explore');

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  if (camLerpActive) {
    camera.position.lerp(desiredCamPos, 0.08);
    controls.target.lerp(desiredTarget, 0.08);
    if (camera.position.distanceTo(desiredCamPos) < 0.015) {
      camLerpActive = false;
    }
  }

  if (currentStage === 'animate') {
    eye3D.group.rotation.y = Math.sin(t * 0.35) * 0.04;
    const pulse = 0.5 + Math.sin(t * 1.4) * 0.5;
    eye3D.setPupilDilation(0.25 + pulse * 0.38);
    eye3D.setAccommodation(currentCond === 'hyperopia' ? 0.35 + pulse * 0.5 : 0.15 + pulse * 0.25);
    eye3D.setRayAnimation(true, currentCond, t);
  } else {
    eye3D.group.rotation.y = Math.sin(t * 0.3) * 0.09;
    eye3D.setPupilDilation(0.32 + Math.sin(t * 0.9) * 0.08);
    eye3D.setAccommodation(0.22);
  }

  controls.update();
  updateProjectedLabels();
  renderer.render(scene, camera);
}
animate();
