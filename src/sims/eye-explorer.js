import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './sim-shared.css';
import { createStudioEnvironment } from '../three/StudioEnvironment.js';
import { EyeAnatomy3D } from '../three/EyeAnatomy3D.js';
import { LensDefectsLabs } from './LensDefectsLabs.js';
import { isLockedPlayerSession } from '../utils/LeaderboardClient.js';

// No scoring on 3D Human Eye Explorer; preserve session lock when shared via isolated player link
if (isLockedPlayerSession()) {
  const backBtn = document.querySelector('.portal-link-btn');
  if (backBtn) backBtn.remove();
  try {
    window.history.pushState({ eyeLock: true }, '');
    window.addEventListener('popstate', () => {
      try {
        window.history.pushState({ eyeLock: true }, '');
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
}

const CONDITIONS = {
  normal: {
    axialLengthMm: 24.0,
    irisColor: '#2f5d7c',
    irisAccent: '#63b3ed',
    noteTitle: 'Normal Vision (Emmetropia · 24.0 mm)',
    noteBody:
      'Incoming parallel light rays refract through the Cornea and Crystalline Lens to converge precisely on the Retina Fovea.'
  },
  myopia: {
    axialLengthMm: 25.6,
    irisColor: '#3d2817',
    irisAccent: '#8a5a2b',
    lensSign: -1,
    lensName: 'Concave (−) Diverging Lens',
    exactMag: 2.0,
    noteTitle: 'Myopia — Elongated Eye (25.6 mm)',
    noteBody:
      'Longer eyeball causes distant light rays to converge too early in front of the retina, blurring distant objects.'
  },
  hyperopia: {
    axialLengthMm: 22.4,
    irisColor: '#2c5e4f',
    irisAccent: '#52b788',
    lensSign: 1,
    lensName: 'Convex (+) Converging Lens',
    exactMag: 2.0,
    noteTitle: 'Hypermetropia — Short Eye (22.4 mm)',
    noteBody:
      'Shorter eyeball leaves the focal convergence point behind the retina, blurring close-up reading.'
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
    body: 'Watch photons travel through the Cornea, Pupil, and Crystalline Lens onto the Retina. Select Myopia or Hypermetropia to explore corrective lenses!',
    nextLabel: 'Next: Types of Lenses →',
    nextStage: 'lenses',
    cameraPos: new THREE.Vector3(-0.18, 0.28, 3.92),
    target: new THREE.Vector3(-0.15, 0.0, 0.0),
    showCond: true
  },
  lenses: {
    title: 'Step 5 · Types of Lenses',
    body: 'Compare converging Convex (+) and diverging Concave (−) lenses side by side.',
    nextLabel: 'Next: Correcting Eye Defects →',
    nextStage: 'defects',
    cameraPos: new THREE.Vector3(-0.18, 0.28, 3.92),
    target: new THREE.Vector3(-0.15, 0.0, 0.0),
    showCond: false
  },
  defects: {
    title: 'Step 6 · Correcting Eye Defects',
    body: 'Test Myopia and Hypermetropia with No lens, Concave, or Convex lenses.',
    nextLabel: '↻ Restart Flow (Explore Eye)',
    nextStage: 'explore',
    cameraPos: new THREE.Vector3(-0.18, 0.28, 3.92),
    target: new THREE.Vector3(-0.15, 0.0, 0.0),
    showCond: false
  }
};

const LENS_EXPLORE_CAM = {
  cameraPos: new THREE.Vector3(0.06, 0.28, 4.62),
  target: new THREE.Vector3(0.06, -0.06, 0.0)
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
controls.maxDistance = 12.0;
controls.target.copy(STAGES.explore.target);

const eye3D = new EyeAnatomy3D();
eye3D.setCustomerParams(CONDITIONS.normal);
eye3D.setAccommodation(0.22);
eye3D.setPupilDilation(0.35);
scene.add(eye3D.group);

let currentStage = 'explore';
let currentCond = 'normal';
let lensExploreOpen = false;
let correctivePowerMag = 0; // 0..3.0 D magnitude

let labelsVisible = false;
let userTouchedLabels = false;
let camLerpActive = false;
let desiredCamPos = STAGES.explore.cameraPos.clone();
let desiredTarget = STAGES.explore.target.clone();

const simHud = document.getElementById('sim-hud');
const simSidePanel = document.querySelector('.sim-side-panel');
const btnReset = document.getElementById('btn-reset');
const inspectorBox = document.getElementById('inspector-box');
const condSection = document.getElementById('cond-section');
const btnLabels = document.getElementById('btn-labels');
const btnNextStage = document.getElementById('btn-next-stage');
const labelsSvg = document.getElementById('labels-svg');
const labelsLayer = document.getElementById('labels-layer');
const floatingLensTag = document.getElementById('floating-lens-tag');
const opticsLabs = new LensDefectsLabs(document.getElementById('optics-labs-layer'));

const btnExploreLens = document.getElementById('btn-explore-lens');
const lensExplorerCard = document.getElementById('lens-explorer-card');
const lensTypeBadge = document.getElementById('lens-type-badge');
const lensPowerReadout = document.getElementById('lens-power-readout');
const lensPresetRow = document.getElementById('lens-preset-row');
const inpCorrPower = document.getElementById('inp-corr-power');
const sliderMaxLbl = document.getElementById('slider-max-lbl');
const lensRayStatus = document.getElementById('lens-ray-status');

let labelNodes = [];

function getSignedCorrectivePower() {
  if (currentStage !== 'animate' || !lensExploreOpen || currentCond === 'normal') {
    return 0;
  }
  const sign = CONDITIONS[currentCond]?.lensSign || 0;
  return sign * correctivePowerMag;
}

function formatDiopter(val) {
  if (Math.abs(val) < 0.05) return '0.0 D (No Lens)';
  return `${val > 0 ? '+' : '−'}${Math.abs(val).toFixed(1)} D`;
}

function setInspector(title, body) {
  inspectorBox.innerHTML = `<strong>${title}</strong><p>${body}</p>`;
}

function updateLabelsButton() {
  btnLabels.textContent = labelsVisible ? '🏷️ Labels: ON' : '🏷️ Labels: OFF';
  btnLabels.classList.toggle('active', labelsVisible);
}

function describeRayConvergence(condKey, mag) {
  if (condKey === 'myopia') {
    if (mag < 0.05) {
      return {
        tone: 'warn',
        text: 'No Lens (0.0 D): Parallel rays converge in front of the retina and cross, creating a blurred spread on the retina.'
      };
    }
    if (Math.abs(mag - 2.0) < 0.08) {
      return {
        tone: 'good',
        text: '✓ Exact Rx (−2.0 D): Concave lens diverges incoming rays at the exact angle so Cornea + Lens converge them cleanly onto the Retina Fovea!'
      };
    }
    if (mag < 2.0) {
      return {
        tone: 'warn',
        text: `Under-corrected (−${mag.toFixed(1)} D): Concave lens diverges rays slightly, moving convergence closer—but rays still meet in front of the retina.`
      };
    }
    return {
      tone: 'warn',
      text: `Over-corrected (−${mag.toFixed(1)} D): Stronger concave power diverges rays too much, pushing convergence behind the retina.`
    };
  }

  // Hypermetropia
  if (mag < 0.05) {
    return {
      tone: 'warn',
      text: 'No Lens (0.0 D): Near light rays lack converging power, so their focal point falls behind the retina.'
    };
  }
  if (Math.abs(mag - 2.0) < 0.08) {
    return {
      tone: 'good',
      text: '✓ Exact Rx (+2.0 D): Convex lens pre-converges rays inward before the Cornea so all rays meet sharply on the Retina Fovea!'
    };
  }
  if (mag < 2.0) {
    return {
      tone: 'warn',
      text: `Under-corrected (+${mag.toFixed(1)} D): Convex lens bends rays inward partway, pulling focus closer—but still behind the retina.`
    };
  }
  return {
    tone: 'warn',
    text: `Over-corrected (+${mag.toFixed(1)} D): Excess convex power bends rays too early, pulling convergence in front of the retina.`
  };
}

function renderLensExplorerUI() {
  if (currentStage !== 'animate' || currentCond === 'normal') {
    btnExploreLens.classList.add('hidden');
    lensExplorerCard.classList.add('hidden');
    return;
  }

  const cond = CONDITIONS[currentCond];
  const signChar = cond.lensSign < 0 ? '−' : '+';

  if (!lensExploreOpen) {
    btnExploreLens.classList.remove('hidden');
    lensExplorerCard.classList.add('hidden');
    return;
  }

  btnExploreLens.classList.add('hidden');
  lensExplorerCard.classList.remove('hidden');

  lensTypeBadge.textContent = cond.lensName;
  lensTypeBadge.className = `lens-type-badge ${currentCond}`;
  sliderMaxLbl.textContent = `${signChar}3.0 D`;
  inpCorrPower.value = String(correctivePowerMag);

  const signed = getSignedCorrectivePower();
  lensPowerReadout.textContent = formatDiopter(signed);

  const presets = [
    { mag: 0, label: 'No Lens' },
    { mag: 1.0, label: `${signChar}1.0 D` },
    { mag: 2.0, label: `${signChar}2.0 D ✓` },
    { mag: 3.0, label: `${signChar}3.0 D` }
  ];

  lensPresetRow.innerHTML = presets
    .map(
      (p) => `
      <button
        type="button"
        class="lens-preset-chip ${Math.abs(correctivePowerMag - p.mag) < 0.08 ? 'active' : ''}"
        data-preset-mag="${p.mag}"
      >${p.label}</button>
    `
    )
    .join('');

  lensPresetRow.querySelectorAll('[data-preset-mag]').forEach((chip) => {
    chip.addEventListener('click', () => {
      correctivePowerMag = parseFloat(chip.dataset.presetMag);
      renderLensExplorerUI();
    });
  });

  const info = describeRayConvergence(currentCond, correctivePowerMag);
  lensRayStatus.className = `lens-ray-status ${info.tone}`;
  lensRayStatus.textContent = info.text;
}

function updateFloatingLensTag() {
  const signed = getSignedCorrectivePower();
  if (Math.abs(signed) < 0.1) {
    floatingLensTag.classList.add('hidden');
    return;
  }
  const anchor = eye3D.getCorrectiveLensWorldAnchor();
  if (!anchor) {
    floatingLensTag.classList.add('hidden');
    return;
  }

  const proj = anchor.clone().project(camera);
  const x = (proj.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-proj.y * 0.5 + 0.5) * window.innerHeight;

  floatingLensTag.style.left = `${THREE.MathUtils.clamp(x, 75, window.innerWidth - 95)}px`;
  floatingLensTag.style.top = `${THREE.MathUtils.clamp(y, 76, window.innerHeight - 160)}px`;
  floatingLensTag.className = `floating-lens-tag ${signed < 0 ? 'concave' : 'convex'}`;
  floatingLensTag.innerHTML = `
    <strong>${signed < 0 ? 'Concave (−) Lens' : 'Convex (+) Lens'}</strong>
    <span>Power: ${signed > 0 ? '+' : '−'}${Math.abs(signed).toFixed(1)} D · ${
      signed < 0 ? 'Diverges Rays' : 'Converges Rays'
    }</span>
  `;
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

  const topRect = document.querySelector('.sim-top-bar')?.getBoundingClientRect();
  const flowRect = document.querySelector('.flow-bar')?.getBoundingClientRect();
  const sideRect = document.querySelector('.sim-side-panel')?.getBoundingClientRect();
  const isNarrow = w <= 820;
  const isCompactLandscape = h <= 560;
  const isMobile = isNarrow || isCompactLandscape;

  const minEdgeX = 8;
  const maxEdgeX = isNarrow
    ? w - 8
    : sideRect
      ? Math.max(160, sideRect.left - 10)
      : w - 340;
  const minY = (topRect ? topRect.bottom : 58) + 18;
  const rawBottom = flowRect ? flowRect.top - 18 : h - 105;
  const maxY = isNarrow && sideRect
    ? Math.max(minY + 40, Math.min(rawBottom, sideRect.top - 18))
    : Math.max(minY + 40, rawBottom);

  const liveAnchors = eye3D.getPartAnchors();
  const anchorById = Object.fromEntries(liveAnchors.map((a) => [a.id, a]));
  const pending = { left: [], right: [] };

  labelNodes.forEach(({ anchor, pill, line, dot }) => {
    const live = anchorById[anchor.id];
    if (!live) return;

    const proj = live.worldPos.clone().project(camera);
    const sx = (proj.x * 0.5 + 0.5) * w;
    const sy = (-proj.y * 0.5 + 0.5) * h;

    let dx = sx - cx;
    let dy = sy - cy;
    const dist = Math.hypot(dx, dy) || 1;
    dx /= dist;
    dy /= dist;

    const spreadX = isMobile ? 54 : 96;
    const spreadY = isMobile ? 38 : 72;

    let lx = sx + dx * spreadX;
    let ly = sy + dy * spreadY;

    if (!isMobile) {
      if (live.side === 'left') lx = Math.min(lx, cx - 175);
      else if (live.side === 'right') lx = Math.max(lx, cx + 175);
      else if (live.side === 'top') ly = Math.min(ly, cy - 165);
      else if (live.side === 'bottom') ly = Math.max(ly, cy + 165);
    }

    const halfW = (pill.offsetWidth || 84) * 0.5;
    const halfH = (pill.offsetHeight || 22) * 0.5;
    lx = THREE.MathUtils.clamp(lx, minEdgeX + halfW, Math.max(minEdgeX + halfW, maxEdgeX - halfW));
    ly = THREE.MathUtils.clamp(ly, minY + halfH, Math.max(minY + halfH, maxY - halfH));

    const sideKey = lx < cx ? 'left' : 'right';
    pending[sideKey].push({ pill, line, dot, sx, sy, lx, ly, halfW, halfH });
  });

  ['left', 'right'].forEach((sideKey) => {
    const arr = pending[sideKey].sort((a, b) => a.ly - b.ly);
    for (let i = 1; i < arr.length; i++) {
      const gap = arr[i - 1].halfH + arr[i].halfH + 8;
      if (arr[i].ly < arr[i - 1].ly + gap) {
        arr[i].ly = Math.min(maxY - arr[i].halfH, arr[i - 1].ly + gap);
      }
    }
    for (let i = arr.length - 2; i >= 0; i--) {
      const gap = arr[i].halfH + arr[i + 1].halfH + 8;
      if (arr[i].ly > arr[i + 1].ly - gap) {
        arr[i].ly = Math.max(minY + arr[i].halfH, arr[i + 1].ly - gap);
      }
    }
  });

  // Ensure no left pill overlaps horizontally with any right pill at similar vertical band
  pending.left.forEach((lItem) => {
    pending.right.forEach((rItem) => {
      const vOverlap = Math.abs(lItem.ly - rItem.ly) < lItem.halfH + rItem.halfH + 6;
      const hOverlap = lItem.lx + lItem.halfW + 6 > rItem.lx - rItem.halfW;
      if (vOverlap && hOverlap) {
        lItem.lx = Math.max(minEdgeX + lItem.halfW, lItem.lx - 18);
        rItem.lx = Math.min(maxEdgeX - rItem.halfW, rItem.lx + 18);
      }
    });
  });

  [...pending.left, ...pending.right].forEach(({ pill, line, dot, sx, sy, lx, ly }) => {
    pill.style.left = `${lx.toFixed(1)}px`;
    pill.style.top = `${ly.toFixed(1)}px`;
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
  const isLabTab = stageKey === 'lenses' || stageKey === 'defects';

  if (stageKey !== 'animate') {
    lensExploreOpen = false;
    correctivePowerMag = 0;
    floatingLensTag.classList.add('hidden');
  }

  document.querySelectorAll('[data-stage]').forEach((b) => {
    b.classList.toggle('active', b.dataset.stage === stageKey);
  });

  if (isLabTab) {
    eye3D.setRayAnimation(false);
    opticsLabs.setMode(stageKey);
    simHud?.classList.add('labs-mode');
    simSidePanel?.classList.add('hidden');
    btnLabels.classList.add('hidden');
    btnReset.classList.add('hidden');
    labelsSvg.classList.add('hidden');
    labelsLayer.classList.add('hidden');
    return;
  }

  opticsLabs.setMode(null);
  simHud?.classList.remove('labs-mode');
  simSidePanel?.classList.remove('hidden');
  btnLabels.classList.remove('hidden');
  btnReset.classList.remove('hidden');
  labelsSvg.classList.remove('hidden');
  labelsLayer.classList.remove('hidden');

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

  desiredCamPos.copy(getEffectiveCamPos(cfg.cameraPos));
  desiredTarget.copy(cfg.target);
  camLerpActive = true;

  condSection.style.display = cfg.showCond ? 'block' : 'none';
  btnNextStage.textContent = cfg.nextLabel;
  setInspector(cfg.title, cfg.body);
  updateLabelsButton();
  rebuildLabelElements();
  renderLensExplorerUI();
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
  const hits = raycaster
    .intersectObjects(eye3D.interactables, false)
    .filter((h) => h.object.visible && (!h.object.parent || h.object.parent.visible));
  if (hits.length > 0) {
    const info = hits[0].object.userData;
    if (info?.partId) {
      eye3D.highlightPart(info.partId);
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
  updateLabelsButton();
  rebuildLabelElements();
});

document.getElementById('btn-reset').addEventListener('click', () => {
  const cfg = lensExploreOpen && currentStage === 'animate' ? LENS_EXPLORE_CAM : STAGES[currentStage];
  desiredCamPos.copy(getEffectiveCamPos(cfg.cameraPos));
  desiredTarget.copy(cfg.target);
  camLerpActive = true;
  eye3D.highlightPart(null);
  labelNodes.forEach((n) => n.pill.classList.remove('active'));
  setInspector(STAGES[currentStage].title, STAGES[currentStage].body);
});

document.querySelectorAll('[data-cond]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const condKey = btn.dataset.cond;
    const cond = CONDITIONS[condKey];
    if (!cond) return;
    currentCond = condKey;
    // Reset to uncorrected view first so the student sees the eye defect, then clicks "Let's explore this more"
    lensExploreOpen = false;
    correctivePowerMag = 0;

    document.querySelectorAll('[data-cond]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    eye3D.setCustomerParams(cond);
    setInspector(cond.noteTitle, cond.noteBody);

    desiredCamPos.copy(getEffectiveCamPos(STAGES.animate.cameraPos));
    desiredTarget.copy(STAGES.animate.target);
    camLerpActive = true;
    renderLensExplorerUI();
  });
});

btnExploreLens.addEventListener('click', () => {
  if (currentCond === 'normal') return;
  const cond = CONDITIONS[currentCond];
  lensExploreOpen = true;
  correctivePowerMag = cond.exactMag || 2.0;

  desiredCamPos.copy(getEffectiveCamPos(LENS_EXPLORE_CAM.cameraPos));
  desiredTarget.copy(LENS_EXPLORE_CAM.target);
  camLerpActive = true;

  setInspector(
    `${cond.lensName} Correction`,
    currentCond === 'myopia'
      ? 'Adjust the Concave (−) lens power in front of the eye to watch how diverging light rays shift convergence onto the Retina.'
      : 'Adjust the Convex (+) lens power in front of the eye to watch how converging light rays pull focus forward onto the Retina.'
  );
  renderLensExplorerUI();
});

inpCorrPower.addEventListener('input', (e) => {
  correctivePowerMag = parseFloat(e.target.value) || 0;
  renderLensExplorerUI();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  const cfg = lensExploreOpen && currentStage === 'animate' ? LENS_EXPLORE_CAM : STAGES[currentStage];
  if (cfg) {
    desiredCamPos.copy(getEffectiveCamPos(cfg.cameraPos));
    camLerpActive = true;
  }
});

setStage('explore');
camera.position.copy(desiredCamPos);

function getEffectiveCamPos(baseVec) {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect >= 0.95) return baseVec.clone();
  const mult = Math.min(2.6, 1.25 / Math.max(0.4, aspect));
  return baseVec.clone().multiplyScalar(mult);
}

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
    const signedPower = getSignedCorrectivePower();
    eye3D.group.rotation.y = Math.sin(t * 0.35) * (Math.abs(signedPower) > 0.05 ? 0.018 : 0.04);
    const pulse = 0.5 + Math.sin(t * 1.4) * 0.5;
    eye3D.setPupilDilation(0.25 + pulse * 0.32);
    eye3D.setAccommodation(
      currentCond === 'hyperopia' && Math.abs(signedPower) < 0.1 ? 0.35 + pulse * 0.45 : 0.18 + pulse * 0.18
    );
    eye3D.setRayAnimation(true, currentCond, t, signedPower);
    updateFloatingLensTag();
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
