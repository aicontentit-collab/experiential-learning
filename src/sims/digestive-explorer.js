import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './sim-shared.css';
import './digestive-explorer.css';
import { createStudioEnvironment } from '../three/StudioEnvironment.js';
import { DigestiveAnatomy3D } from '../three/DigestiveAnatomy3D.js';
import { isLockedPlayerSession } from '../utils/LeaderboardClient.js';

// No scoring widget on 3D anatomy models; keep strict session lock when shared via isolated player link
if (isLockedPlayerSession()) {
  const backBtn = document.querySelector('.portal-link-btn');
  if (backBtn) backBtn.remove();
  try {
    window.history.pushState({ digestiveLock: true }, '');
    window.addEventListener('popstate', () => {
      try {
        window.history.pushState({ digestiveLock: true }, '');
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
}

const FOODS = {
  bread: {
    id: 'bread',
    name: 'Bread',
    emoji: '🍞',
    color: '#d99b52',
    innerColor: '#fef3c7',
    nutrients: { Carbs: 82, Protein: 24, Fats: 10, Fiber: 26, Water: 32 },
    tip: 'Rich in starch! Digestion starts right in the Mouth as Saliva Amylase turns starch into sweet maltose.'
  },
  apple: {
    id: 'apple',
    name: 'Apple',
    emoji: '🍎',
    color: '#dc2626',
    innerColor: '#fef08a',
    nutrients: { Carbs: 54, Protein: 6, Fats: 4, Fiber: 78, Water: 86 },
    tip: 'Packed with natural sugars, water, and plant fiber that keeps food moving smoothly through the Large Intestine!'
  },
  rice: {
    id: 'rice',
    name: 'Rice',
    emoji: '🍚',
    color: '#f8fafc',
    innerColor: '#e2e8f0',
    nutrients: { Carbs: 88, Protein: 16, Fats: 5, Fiber: 14, Water: 58 },
    tip: 'High-energy starch grains broken down by Mouth saliva and Pancreatic enzymes into Glucose fuel.'
  },
  vegetables: {
    id: 'vegetables',
    name: 'Vegetables',
    emoji: '🥦',
    color: '#16a34a',
    innerColor: '#bbf7d0',
    nutrients: { Carbs: 28, Protein: 22, Fats: 6, Fiber: 92, Water: 88 },
    tip: 'Loaded with vitamins, water, and tough plant fiber that helps form healthy stool in the Large Intestine.'
  },
  eggs: {
    id: 'eggs',
    name: 'Eggs',
    emoji: '🥚',
    color: '#facc15',
    innerColor: '#fef9c3',
    nutrients: { Carbs: 6, Protein: 90, Fats: 62, Fiber: 0, Water: 72 },
    tip: 'High in Protein & healthy Fats — Stomach Pepsin and Small Intestine Bile + Enzymes do the main work!'
  },
  chocolate: {
    id: 'chocolate',
    name: 'Chocolate',
    emoji: '🍫',
    color: '#5c2d16',
    innerColor: '#92400e',
    nutrients: { Carbs: 72, Protein: 16, Fats: 68, Fiber: 18, Water: 8 },
    tip: 'Contains fast sugars and cocoa fats that require Liver Bile in the Small Intestine to break into tiny droplets.'
  },
  chips: {
    id: 'chips',
    name: 'Chips',
    emoji: '🥔',
    color: '#eab308',
    innerColor: '#fef08a',
    nutrients: { Carbs: 68, Protein: 12, Fats: 76, Fiber: 16, Water: 6 },
    tip: 'Crunchy potato starch + cooking oil fats — needs extra chewing, saliva, and emerald Bile in the Small Intestine.'
  },
  milk: {
    id: 'milk',
    name: 'Milk',
    emoji: '🥛',
    color: '#e0f2fe',
    innerColor: '#ffffff',
    nutrients: { Carbs: 34, Protein: 46, Fats: 42, Fiber: 0, Water: 88 },
    tip: 'Liquid food with lactose sugar, protein, fat, and water — skips heavy chewing and digests rapidly!'
  }
};

const STAGE_ORDER = ['select', 'mouth', 'oesophagus', 'stomach', 'smallIntestine', 'largeIntestine'];

const STAGES = {
  select: {
    stepNum: 1,
    organId: null,
    durationSec: 10,
    title: 'Step 1 · Select Your Food',
    body: 'Pick any food below to feed our 3D human character. Every food travels the same anatomical digestive tract while enzymes target its Carbs, Proteins, and Fats!',
    nextLabel: '🍽️ Feed & Start in Mouth →',
    cameraPos: new THREE.Vector3(-0.65, 0.32, 7.15),
    target: new THREE.Vector3(0.45, 0.22, 0.0)
  },
  mouth: {
    stepNum: 2,
    organId: 'mouth',
    durationSec: 8.5,
    title: 'Step 2 · Mouth, Teeth & Saliva',
    body: 'Teeth mechanically chew the bite into smaller pieces while aqua Saliva sprays in, moistening food and starting chemical starch digestion with Amylase enzyme!',
    nextLabel: 'Next: Swallow into Oesophagus →',
    cameraPos: new THREE.Vector3(-0.48, 1.86, 2.08),
    target: new THREE.Vector3(0.22, 1.88, 0.12)
  },
  oesophagus: {
    stepNum: 3,
    organId: 'oesophagus',
    durationSec: 6.5,
    title: 'Step 3 · Oesophagus & Peristalsis',
    body: 'Watch wave-like muscular contractions called Peristalsis pinch tightly behind the food bolus to squeeze it down into the stomach! Slow down speed to inspect the wave.',
    nextLabel: 'Next: Enter Stomach →',
    cameraPos: new THREE.Vector3(-0.68, 1.28, 3.25),
    target: new THREE.Vector3(0.28, 1.20, 0.0)
  },
  stomach: {
    stepNum: 4,
    organId: 'stomach',
    durationSec: 9.0,
    title: 'Step 4 · Stomach Churning & Chyme',
    body: 'Muscular stomach walls contract and churn food with green-amber Gastric Juices (Hydrochloric Acid + Pepsin), transforming solid pieces into creamy liquid Chyme.',
    nextLabel: 'Next: Small Intestine & Villi →',
    cameraPos: new THREE.Vector3(-0.42, 0.44, 2.75),
    target: new THREE.Vector3(0.35, 0.28, 0.08)
  },
  smallIntestine: {
    stepNum: 5,
    organId: 'smallIntestine',
    durationSec: 12.0,
    title: 'Step 5 · Small Intestine (Digestion & Absorption)',
    body: 'Green Bile from the Liver & Gallbladder and golden Enzymes from the Pancreas flow in via ducts (food never enters those organs!), while Villi absorb nutrients into blood.',
    nextLabel: 'Next: Large Intestine →',
    cameraPos: new THREE.Vector3(-0.45, -0.22, 4.25),
    target: new THREE.Vector3(0.36, -0.34, 0.05)
  },
  largeIntestine: {
    stepNum: 6,
    organId: 'largeIntestine',
    durationSec: 11.0,
    title: 'Step 6 · Large Intestine, Water & Elimination',
    body: 'Sky-blue water droplets absorb back through the Colon walls to hydrate your body, while remaining fiber gradually compacts into stool and exits cleanly via the Rectum.',
    nextLabel: '↻ Choose Another Food',
    cameraPos: new THREE.Vector3(-0.38, -0.78, 4.05),
    target: new THREE.Vector3(0.36, -0.94, 0.02)
  }
};

const VILLI_MICRO_CAM = {
  cameraPos: new THREE.Vector3(0.12, 0.36, 4.35),
  target: new THREE.Vector3(0.36, -0.18, 0.0)
};

function computeResponsiveCamera(basePos, baseTarget) {
  const isMobile = window.innerWidth <= 820;
  if (!isMobile) {
    return {
      pos: basePos.clone(),
      target: baseTarget.clone()
    };
  }
  // On mobile, top header occupies ~95px and bottom UI occupies ~46vh, so pull back & center in the upper open canvas
  const dist = basePos.distanceTo(baseTarget);
  const pos = basePos.clone();
  const target = baseTarget.clone();
  target.x = 0.0;
  target.y -= dist * 0.10;
  pos.x *= 0.55;
  pos.y -= dist * 0.06;
  pos.z *= 1.38;
  return { pos, target };
}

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

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
const initCam = computeResponsiveCamera(STAGES.select.cameraPos, STAGES.select.target);
camera.position.copy(initCam.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 1.4;
controls.maxDistance = 11.0;
controls.target.copy(initCam.target);

const digestive3D = new DigestiveAnatomy3D();
scene.add(digestive3D.group);

// Simulation State
let currentStage = 'select';
let selectedFoodId = 'apple';
let compareOpen = false;
let compareFoodId = 'chips';

let isPlaying = true;
let simSpeed = 1.0;
let stageProgress = 0; // 0..1 within active stage

let bodyShellVisible = true;
let isolatedMode = false;
let labelsVisible = false;
let villiZoomActive = false;
let activeStomachPopup = 'acid'; // 'acid' | 'chyme'

let camLerpActive = false;
let desiredCamPos = initCam.pos.clone();
let desiredTarget = initCam.target.clone();

digestive3D.setFoodConfig(FOODS[selectedFoodId]);

// DOM Elements
const foodStatusStrip = document.getElementById('food-status-strip');
const inspectorBox = document.getElementById('inspector-box');
const stageActivityBox = document.getElementById('stage-activity-box');
const btnPrevStage = document.getElementById('btn-prev-stage');
const btnNextStage = document.getElementById('btn-next-stage');
const btnBodyShell = document.getElementById('btn-body-shell');
const btnIsolate = document.getElementById('btn-isolate');
const btnLabels = document.getElementById('btn-labels');
const btnReset = document.getElementById('btn-reset');
const labelsSvg = document.getElementById('labels-svg');
const labelsLayer = document.getElementById('labels-layer');

let labelNodes = [];
let progressFillEl = null;
let progressPctEl = null;

function setInspector(title, body) {
  inspectorBox.innerHTML = `<strong>${title}</strong><p>${body}</p>`;
}

function flyToCamera(basePos, baseTarget) {
  const framed = computeResponsiveCamera(basePos, baseTarget);
  desiredCamPos.copy(framed.pos);
  desiredTarget.copy(framed.target);
  camLerpActive = true;
}

function updateTopToggleButtons() {
  btnBodyShell.textContent = bodyShellVisible ? '👤 Body: ON' : '👤 Body: OFF';
  btnBodyShell.classList.toggle('active', bodyShellVisible);

  btnIsolate.textContent = isolatedMode ? '🎯 Isolate: ON' : '🎯 Isolate: OFF';
  btnIsolate.classList.toggle('active', isolatedMode);

  btnLabels.textContent = labelsVisible ? '🏷️ Labels: ON' : '🏷️ Labels: OFF';
  btnLabels.classList.toggle('active', labelsVisible);
}

function renderFoodStatusStrip() {
  const food = FOODS[selectedFoodId];
  foodStatusStrip.innerHTML = `
    <span class="active-food-pill">${food.emoji} ${food.name}</span>
    <span class="time-badge-pill" title="Real 24–36 hour digestion compressed into seconds">⏱️ Time-Compressed</span>
    ${
      currentStage !== 'select'
        ? `<button type="button" class="change-food-link" id="btn-quick-change-food">Change Food</button>`
        : ''
    }
  `;
  const quickBtn = document.getElementById('btn-quick-change-food');
  if (quickBtn) {
    quickBtn.addEventListener('click', () => setStage('select'));
  }
}

function buildPlaybackControlsHTML(speeds = [0.5, 1.0, 1.8]) {
  return `
    <div class="playback-row">
      <div class="speed-group">
        <button type="button" class="play-ctrl-btn" id="btn-play-pause">
          ${isPlaying ? '⏸ Pause' : '▶ Play'}
        </button>
        <button type="button" class="play-ctrl-btn" id="btn-replay-stage" title="Replay this stage">
          ↻ Replay
        </button>
      </div>
      <div class="speed-group" aria-label="Animation speed">
        ${speeds
          .map(
            (spd) => `
          <button
            type="button"
            class="play-ctrl-btn ${Math.abs(simSpeed - spd) < 0.05 ? 'active' : ''}"
            data-speed="${spd}"
          >${spd < 0.5 ? `🐢 ${spd}×` : `${spd}×`}</button>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

function bindPlaybackControls() {
  const playBtn = document.getElementById('btn-play-pause');
  if (playBtn) {
    playBtn.addEventListener('click', () => {
      isPlaying = !isPlaying;
      if (isPlaying && stageProgress >= 0.99) {
        stageProgress = 0;
      }
      renderStageActivity();
    });
  }

  const replayBtn = document.getElementById('btn-replay-stage');
  if (replayBtn) {
    replayBtn.addEventListener('click', () => {
      stageProgress = 0;
      isPlaying = true;
      renderStageActivity();
    });
  }

  stageActivityBox.querySelectorAll('[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      simSpeed = parseFloat(btn.dataset.speed) || 1.0;
      isPlaying = true;
      renderStageActivity();
    });
  });
}

function renderStageActivity() {
  progressFillEl = null;
  progressPctEl = null;
  const food = FOODS[selectedFoodId];

  /* STAGE 1: SELECT FOOD + COMPARE 2 FOODS */
  if (currentStage === 'select') {
    const foodB = FOODS[compareFoodId] || FOODS.chips;
    const nutKeys = ['Carbs', 'Protein', 'Fats', 'Fiber', 'Water'];

    stageActivityBox.innerHTML = `
      <div class="food-grid" role="listbox" aria-label="Choose food to digest">
        ${Object.values(FOODS)
          .map(
            (f) => `
          <button
            type="button"
            class="food-item-btn ${f.id === selectedFoodId ? 'active' : ''}"
            data-food-id="${f.id}"
          >
            <span class="food-emoji">${f.emoji}</span>
            <span class="food-name">${f.name}</span>
          </button>
        `
          )
          .join('')}
      </div>

      <div class="nutrient-card">
        <div class="nutrient-card-head">
          <span class="nutrient-card-title">${food.emoji} ${food.name} Nutrients</span>
          <button type="button" class="compare-toggle-btn ${compareOpen ? 'active' : ''}" id="btn-toggle-compare">
            ⚖️ ${compareOpen ? 'Hide Compare' : 'Compare 2 Foods'}
          </button>
        </div>

        ${
          compareOpen
            ? `
          <div class="compare-select-row">
            <span>Compare with:</span>
            <select id="sel-compare-food" aria-label="Second food to compare">
              ${Object.values(FOODS)
                .map(
                  (f) =>
                    `<option value="${f.id}" ${f.id === compareFoodId ? 'selected' : ''}>${f.emoji} ${f.name}</option>`
                )
                .join('')}
            </select>
          </div>
        `
            : ''
        }

        <div class="nut-bars-list">
          ${nutKeys
            .map((k) => {
              const v1 = food.nutrients[k];
              const v2 = foodB.nutrients[k];
              return `
                <div class="nut-bar-row">
                  <span>${k}</span>
                  <div class="nut-track ${compareOpen ? 'dual' : ''}">
                    <div class="nut-fill primary" style="width:${v1}%"></div>
                    ${compareOpen ? `<div class="nut-fill secondary" style="width:${v2}%"></div>` : ''}
                  </div>
                  <span>${v1}%</span>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="food-digest-tip">${food.tip}</div>
      </div>
    `;

    stageActivityBox.querySelectorAll('[data-food-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedFoodId = btn.dataset.foodId;
        digestive3D.setFoodConfig(FOODS[selectedFoodId]);
        renderFoodStatusStrip();
        renderStageActivity();
      });
    });

    document.getElementById('btn-toggle-compare').addEventListener('click', () => {
      compareOpen = !compareOpen;
      if (compareFoodId === selectedFoodId) {
        compareFoodId = selectedFoodId === 'apple' ? 'chips' : 'apple';
      }
      renderStageActivity();
    });

    const cmpSel = document.getElementById('sel-compare-food');
    if (cmpSel) {
      cmpSel.addEventListener('change', (e) => {
        compareFoodId = e.target.value;
        renderStageActivity();
      });
    }
    return;
  }

  /* STAGE 2: MOUTH — Interactive Chew Button + Saliva Amylase */
  if (currentStage === 'mouth') {
    const pct = Math.round(stageProgress * 100);
    stageActivityBox.innerHTML = `
      <button type="button" class="chew-action-btn" id="btn-chew-bite">
        🦷 Chew ${food.name} Bite! (+Breakdown)
      </button>

      <div class="stage-progress-card">
        <div class="stage-progress-head">
          <span>Chewing &amp; Saliva Mixing</span>
          <span id="stage-pct-lbl">${pct}%</span>
        </div>
        <div class="stage-progress-track">
          <div class="stage-progress-fill" id="stage-prog-fill" style="width:${pct}%"></div>
        </div>
      </div>

      <div class="science-legend-list">
        <div class="legend-item">
          <span class="legend-dot" style="background:#38bdf8;"></span>
          <span><strong>Saliva (Amylase):</strong> Moistens ${food.name} &amp; begins turning starch into simple sugars.</span>
        </div>
      </div>

      ${buildPlaybackControlsHTML([0.5, 1.0, 1.8])}
    `;

    progressFillEl = document.getElementById('stage-prog-fill');
    progressPctEl = document.getElementById('stage-pct-lbl');

    document.getElementById('btn-chew-bite').addEventListener('click', () => {
      digestive3D.triggerChewPulse();
      stageProgress = Math.min(1, stageProgress + 0.18);
      if (progressFillEl) progressFillEl.style.width = `${Math.round(stageProgress * 100)}%`;
      if (progressPctEl) progressPctEl.textContent = `${Math.round(stageProgress * 100)}%`;
    });

    bindPlaybackControls();
    return;
  }

  /* STAGE 3: OESOPHAGUS — Peristalsis Wave & Slow-Mo Speed Control */
  if (currentStage === 'oesophagus') {
    const pct = Math.round(stageProgress * 100);
    stageActivityBox.innerHTML = `
      <div class="stage-progress-card">
        <div class="stage-progress-head">
          <span>Peristalsis Muscular Wave</span>
          <span id="stage-pct-lbl">${pct}%</span>
        </div>
        <div class="stage-progress-track">
          <div class="stage-progress-fill" id="stage-prog-fill" style="width:${pct}%"></div>
        </div>
      </div>

      <div class="science-legend-list">
        <div class="legend-item">
          <span class="legend-dot" style="background:#c9565e;"></span>
          <span><strong>Peristalsis:</strong> Ring muscles squeeze behind the food bolus like toothpaste in a tube! Tap <strong>🐢 0.4×</strong> to watch in slow motion.</span>
        </div>
      </div>

      ${buildPlaybackControlsHTML([0.4, 1.0, 1.8])}
    `;

    progressFillEl = document.getElementById('stage-prog-fill');
    progressPctEl = document.getElementById('stage-pct-lbl');
    bindPlaybackControls();
    return;
  }

  /* STAGE 4: STOMACH — Gastric Acid Churning -> Liquid Chyme + Contextual Popups */
  if (currentStage === 'stomach') {
    const pct = Math.round(stageProgress * 100);
    const popupText =
      activeStomachPopup === 'acid'
        ? `Stomach walls secrete Hydrochloric Acid (kills germs) and Pepsin enzyme to break down proteins in ${food.name}!`
        : `Churning contractions mix ${food.name} with gastric juices until it turns into a golden, soup-like liquid called Chyme.`;

    stageActivityBox.innerHTML = `
      <div class="stage-progress-card">
        <div class="stage-progress-head">
          <span>Solid Food → Creamy Chyme</span>
          <span id="stage-pct-lbl">${pct}%</span>
        </div>
        <div class="stage-progress-track">
          <div class="stage-progress-fill" id="stage-prog-fill" style="width:${pct}%"></div>
        </div>
      </div>

      <div class="popup-chips-row">
        <button type="button" class="popup-chip-btn ${activeStomachPopup === 'acid' ? 'active' : ''}" data-stomach-pop="acid">
          🧪 Gastric Juices
        </button>
        <button type="button" class="popup-chip-btn ${activeStomachPopup === 'chyme' ? 'active' : ''}" data-stomach-pop="chyme">
          🥣 What is Chyme?
        </button>
      </div>
      <div class="context-popup-note">${popupText}</div>

      ${buildPlaybackControlsHTML([0.5, 1.0, 1.8])}
    `;

    progressFillEl = document.getElementById('stage-prog-fill');
    progressPctEl = document.getElementById('stage-pct-lbl');

    stageActivityBox.querySelectorAll('[data-stomach-pop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeStomachPopup = btn.dataset.stomachPop;
        renderStageActivity();
      });
    });

    bindPlaybackControls();
    return;
  }

  /* STAGE 5: SMALL INTESTINE — Bile/Pancreas Streams + 3D Microscopic Villi Zoom */
  if (currentStage === 'smallIntestine') {
    if (villiZoomActive) {
      stageActivityBox.innerHTML = `
        <div class="science-legend-list">
          <div class="legend-item">
            <span class="legend-dot" style="background:#facc15;"></span>
            <span><strong>Glucose (Gold) &amp; Amino Acids (Blue):</strong> Enter Red/Blue Blood Capillaries to fuel muscles, brain &amp; growth!</span>
          </div>
          <div class="legend-item">
            <span class="legend-dot" style="background:#4ade80;"></span>
            <span><strong>Fatty Acids (Green):</strong> Enter the golden Central Lacteal (lymph) to travel around the body.</span>
          </div>
        </div>

        ${buildPlaybackControlsHTML([0.5, 1.0, 1.8])}

        <button type="button" class="back-tract-btn" id="btn-exit-villi">
          ← Back to Full Digestive Tract
        </button>
      `;

      document.getElementById('btn-exit-villi').addEventListener('click', () => {
        setVilliZoom(false);
      });
      bindPlaybackControls();
      return;
    }

    const pct = Math.round(stageProgress * 100);
    stageActivityBox.innerHTML = `
      <div class="stage-progress-card">
        <div class="stage-progress-head">
          <span>Enzyme Digestion &amp; Absorption</span>
          <span id="stage-pct-lbl">${pct}%</span>
        </div>
        <div class="stage-progress-track">
          <div class="stage-progress-fill" id="stage-prog-fill" style="width:${pct}%"></div>
        </div>
      </div>

      <div class="science-legend-list">
        <div class="legend-item">
          <span class="legend-dot" style="background:#22c55e;"></span>
          <span><strong>Green Bile</strong> (Liver &amp; Gallbladder) breaks fat drops; <strong>Yellow Enzymes</strong> (Pancreas) finish digestion.</span>
        </div>
        <div class="legend-item">
          <span class="legend-dot" style="background:#facc15;"></span>
          <span><strong>Glowing Nutrients</strong> absorb into blood! <em>(Food never enters Liver or Pancreas.)</em></span>
        </div>
      </div>

      <button type="button" class="explore-more-btn" id="btn-zoom-villi" style="margin-top:2px;">
        🔬 Zoom Into Intestinal Villi →
      </button>

      ${buildPlaybackControlsHTML([0.5, 1.0, 1.8])}
    `;

    progressFillEl = document.getElementById('stage-prog-fill');
    progressPctEl = document.getElementById('stage-pct-lbl');

    document.getElementById('btn-zoom-villi').addEventListener('click', () => {
      setVilliZoom(true);
    });
    bindPlaybackControls();
    return;
  }

  /* STAGE 6: LARGE INTESTINE — Water Reabsorption & Safe Elimination */
  if (currentStage === 'largeIntestine') {
    const pct = Math.round(stageProgress * 100);
    stageActivityBox.innerHTML = `
      <div class="stage-progress-card">
        <div class="stage-progress-head">
          <span>Water Reabsorption &amp; Stool Formation</span>
          <span id="stage-pct-lbl">${pct}%</span>
        </div>
        <div class="stage-progress-track">
          <div class="stage-progress-fill" id="stage-prog-fill" style="width:${pct}%"></div>
        </div>
      </div>

      <div class="science-legend-list">
        <div class="legend-item">
          <span class="legend-dot" style="background:#38bdf8;"></span>
          <span><strong>Sky-Blue H₂O Orbs:</strong> Colon absorbs water back into your bloodstream.</span>
        </div>
        <div class="legend-item">
          <span class="legend-dot" style="background:#784421;"></span>
          <span><strong>Stool Elimination:</strong> Undigested fiber compacts and exits via Rectum &amp; Anus (real journey: ~24–36 hrs).</span>
        </div>
      </div>

      ${buildPlaybackControlsHTML([0.5, 1.0, 1.8])}
    `;

    progressFillEl = document.getElementById('stage-prog-fill');
    progressPctEl = document.getElementById('stage-pct-lbl');
    bindPlaybackControls();
  }
}

function setVilliZoom(enabled) {
  villiZoomActive = Boolean(enabled);
  digestive3D.setVilliMicroMode(villiZoomActive);
  digestive3D.highlightPart(null);

  if (villiZoomActive) {
    setInspector(
      'Microscopic Zoom · Intestinal Villi (300×)',
      'Finger-like Villi line the Small Intestine walls! Watch digested Glucose, Amino Acids, and Fatty Acids pass into Capillaries & Lacteals to nourish the whole body.'
    );
    flyToCamera(VILLI_MICRO_CAM.cameraPos, VILLI_MICRO_CAM.target);
  } else {
    const cfg = STAGES.smallIntestine;
    setInspector(cfg.title, cfg.body);
    flyToCamera(cfg.cameraPos, cfg.target);
  }

  rebuildLabelElements();
  renderStageActivity();
}

function rebuildLabelElements() {
  labelsLayer.innerHTML = '';
  labelsSvg.innerHTML = '';
  labelNodes = [];

  if (!labelsVisible) return;

  const anchors = digestive3D.getPartAnchors();
  anchors.forEach((anchor) => {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'eye-label-pill';
    pill.dataset.part = anchor.id;
    pill.innerHTML = `<span class="eye-label-title">${anchor.label}</span><span class="eye-label-sub">${anchor.sub}</span>`;

    pill.addEventListener('click', () => {
      if (!villiZoomActive) {
        digestive3D.highlightPart(anchor.id);
      }
      const partMesh = digestive3D.parts[anchor.id];
      if (partMesh?.userData?.title) {
        setInspector(partMesh.userData.title, partMesh.userData.subtitle);
      }
      labelNodes.forEach((n) => n.pill.classList.toggle('active', n.anchor.id === anchor.id));
    });

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('stroke', '#0f766e');
    line.setAttribute('stroke-width', '1.6');
    line.setAttribute('stroke-dasharray', '3 2');
    line.setAttribute('opacity', '0.78');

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
  const isMobile = w <= 820;

  const liveAnchors = digestive3D.getPartAnchors();
  const anchorById = Object.fromEntries(liveAnchors.map((a) => [a.id, a]));

  const minX = isMobile ? 64 : 96;
  const maxX = isMobile ? Math.max(minX + 40, w - 64) : Math.max(240, w - 390);
  const minY = isMobile ? 84 : 84;
  const maxY = isMobile ? Math.max(minY + 60, h - 295) : h - 92;
  const minGap = isMobile ? 32 : 44;

  // Project all nodes first, then group into left & right columns sorted vertically to avoid crossed leader lines
  const leftItems = [];
  const rightItems = [];

  labelNodes.forEach((node) => {
    const live = anchorById[node.anchor.id];
    if (!live) {
      node.pill.style.display = 'none';
      node.line.style.display = 'none';
      node.dot.style.display = 'none';
      return;
    }
    node.pill.style.display = '';
    node.line.style.display = '';
    node.dot.style.display = '';

    const proj = live.worldPos.clone().project(camera);
    const sx = (proj.x * 0.5 + 0.5) * w;
    const sy = (-proj.y * 0.5 + 0.5) * h;

    const item = { ...node, live, sx, sy };
    if (live.side === 'left') leftItems.push(item);
    else rightItems.push(item);
  });

  const placeColumn = (items, sideSign) => {
    items.sort((a, b) => a.sy - b.sy);
    let prevY = -999;

    items.forEach((item) => {
      const xOffset = isMobile ? 78 : 138;
      let lx = item.sx + sideSign * xOffset;
      if (!isMobile && item.live.side === 'top') {
        lx = item.sx;
      }
      lx = THREE.MathUtils.clamp(lx, minX, maxX);

      let ly = item.live.side === 'top' ? item.sy - 56 : item.sy;
      ly = THREE.MathUtils.clamp(ly, minY, maxY);
      if (ly - prevY < minGap) {
        ly = THREE.MathUtils.clamp(prevY + minGap, minY, maxY);
      }
      prevY = ly;

      item.pill.style.left = `${lx}px`;
      item.pill.style.top = `${ly}px`;

      item.line.setAttribute('x1', item.sx.toFixed(1));
      item.line.setAttribute('y1', item.sy.toFixed(1));
      item.line.setAttribute('x2', lx.toFixed(1));
      item.line.setAttribute('y2', ly.toFixed(1));
      item.dot.setAttribute('cx', item.sx.toFixed(1));
      item.dot.setAttribute('cy', item.sy.toFixed(1));
    });
  };

  placeColumn(leftItems, -1);
  placeColumn(rightItems, 1);
}

function setStage(stageKey) {
  const cfg = STAGES[stageKey];
  if (!cfg) return;

  currentStage = stageKey;
  stageProgress = 0;
  isPlaying = true;

  if (villiZoomActive) {
    villiZoomActive = false;
    digestive3D.setVilliMicroMode(false);
  }

  digestive3D.highlightPart(null);
  digestive3D.setActiveStageOrgan(cfg.organId);

  document.querySelectorAll('[data-stage]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.stage === stageKey);
  });

  const idx = STAGE_ORDER.indexOf(stageKey);
  if (idx > 0) {
    btnPrevStage.classList.remove('hidden');
  } else {
    btnPrevStage.classList.add('hidden');
  }
  btnNextStage.textContent = cfg.nextLabel;

  setInspector(cfg.title, cfg.body);
  flyToCamera(cfg.cameraPos, cfg.target);
  renderFoodStatusStrip();
  renderStageActivity();
  rebuildLabelElements();
}

// Raycast clicking on 3D Digestive Organs & Villi Structures
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPt = { x: 0, y: 0 };

canvas.addEventListener('pointerdown', (e) => {
  downPt = { x: e.clientX, y: e.clientY };
  camLerpActive = false;
});

function isAncestorVisible(obj) {
  let cur = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 6) return;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster
    .intersectObjects(digestive3D.interactables, false)
    .filter((h) => isAncestorVisible(h.object));

  if (hits.length > 0) {
    const info = hits[0].object.userData;
    if (info?.partId) {
      if (!villiZoomActive) {
        digestive3D.highlightPart(info.partId);
        if (isolatedMode) rebuildLabelElements();
      }
      setInspector(info.title, info.subtitle);
      labelNodes.forEach((n) => n.pill.classList.toggle('active', n.anchor.id === info.partId));
    }
  }
});

// Top Bar & Step Flow Controls
document.querySelectorAll('[data-stage]').forEach((btn) => {
  btn.addEventListener('click', () => setStage(btn.dataset.stage));
});

btnPrevStage.addEventListener('click', () => {
  if (villiZoomActive) {
    setVilliZoom(false);
    return;
  }
  const idx = STAGE_ORDER.indexOf(currentStage);
  if (idx > 0) {
    setStage(STAGE_ORDER[idx - 1]);
  }
});

btnNextStage.addEventListener('click', () => {
  const idx = STAGE_ORDER.indexOf(currentStage);
  const nextKey = STAGE_ORDER[(idx + 1) % STAGE_ORDER.length];
  setStage(nextKey);
});

btnBodyShell.addEventListener('click', () => {
  bodyShellVisible = !bodyShellVisible;
  digestive3D.setBodyShellVisible(bodyShellVisible);
  updateTopToggleButtons();
});

btnIsolate.addEventListener('click', () => {
  isolatedMode = !isolatedMode;
  digestive3D.setIsolatedMode(isolatedMode);
  updateTopToggleButtons();
  rebuildLabelElements();
});

btnLabels.addEventListener('click', () => {
  labelsVisible = !labelsVisible;
  updateTopToggleButtons();
  rebuildLabelElements();
});

btnReset.addEventListener('click', () => {
  digestive3D.highlightPart(null);
  labelNodes.forEach((n) => n.pill.classList.remove('active'));
  if (isolatedMode) rebuildLabelElements();

  if (villiZoomActive) {
    setInspector(
      'Microscopic Zoom · Intestinal Villi (300×)',
      'Finger-like Villi line the Small Intestine walls! Watch digested Glucose, Amino Acids, and Fatty Acids pass into Capillaries & Lacteals to nourish the whole body.'
    );
    flyToCamera(VILLI_MICRO_CAM.cameraPos, VILLI_MICRO_CAM.target);
  } else {
    const cfg = STAGES[currentStage];
    setInspector(cfg.title, cfg.body);
    flyToCamera(cfg.cameraPos, cfg.target);
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateTopToggleButtons();
setStage('select');

const clock = new THREE.Clock();
let prevTime = 0;

function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();
  const dt = Math.min(0.05, elapsed - prevTime);
  prevTime = elapsed;

  if (camLerpActive) {
    camera.position.lerp(desiredCamPos, 0.085);
    controls.target.lerp(desiredTarget, 0.085);
    if (camera.position.distanceTo(desiredCamPos) < 0.015) {
      camLerpActive = false;
    }
  }

  // Advance normalized stage progress cleanly & loop gently so students can observe continuously
  if (currentStage !== 'select' && isPlaying && !villiZoomActive) {
    const dur = STAGES[currentStage]?.durationSec || 8.0;
    stageProgress += (dt * simSpeed) / dur;
    if (stageProgress > 1.0) {
      stageProgress -= 1.0;
    }
    if (progressFillEl && progressPctEl) {
      const pct = Math.round(stageProgress * 100);
      progressFillEl.style.width = `${pct}%`;
      progressPctEl.textContent = `${pct}%`;
    }
  }

  digestive3D.update({
    stage: currentStage,
    stageProgress,
    time: elapsed,
    speed: isPlaying ? simSpeed : 0
  });

  controls.update();
  updateProjectedLabels();
  renderer.render(scene, camera);
}

animate();
