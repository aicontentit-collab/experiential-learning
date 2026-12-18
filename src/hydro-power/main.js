import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './hydroPower.css';

import { HydroPhysicsEngine, createDefaultInputs } from './hydroPhysics.js';
import { HydroAudioEngine } from './hydroAudio.js';
import { HydroPlant3D } from './HydroPlant3D.js';
import {
  CAMERA_PRESETS,
  TOUR_STAGES,
  getTourTotalDuration,
  getTourStageStartTime,
  evaluateTourAtTime,
} from './hydroData.js';

const appEl = document.getElementById('hydro-app');
const stageEl = document.getElementById('hydro-stage');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingFill = document.getElementById('loading-fill');

// Left panel controls
const leftPanel = document.getElementById('left-panel');
const btnCollapsePanel = document.getElementById('btn-collapse-panel');
const btnExpandPanel = document.getElementById('btn-expand-panel');
const btnPlayTour = document.getElementById('btn-play-tour');
const btnTourPrev = document.getElementById('btn-tour-prev');
const btnTourNext = document.getElementById('btn-tour-next');
const btnTourRestart = document.getElementById('btn-tour-restart');
const presetGrid = document.getElementById('preset-grid');

// Sliders
const slCutaway = document.getElementById('sl-cutaway');
const slIntake = document.getElementById('sl-intake');
const slWicket = document.getElementById('sl-wicket');
const slSpillway = document.getElementById('sl-spillway');
const slInflow = document.getElementById('sl-inflow');
const valCutaway = document.getElementById('val-cutaway');
const valIntake = document.getElementById('val-intake');
const valWicket = document.getElementById('val-wicket');
const valSpillway = document.getElementById('val-spillway');
const valInflow = document.getElementById('val-inflow');

// Compact live meters & flood alert (left sidebar only)
const valReservoir = document.getElementById('val-reservoir');
const barReservoir = document.getElementById('bar-reservoir');
const valPressure = document.getElementById('val-pressure');
const barPressure = document.getElementById('bar-pressure');
const floodAlertBadge = document.getElementById('flood-alert-badge');

// Toggles
const chkHeatmap = document.getElementById('chk-heatmap');
const chkBreaker = document.getElementById('chk-breaker');
const chkChallenge = document.getElementById('chk-challenge');
const chkMute = document.getElementById('chk-mute');

// Actions
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');

// Bottom tour banner
const tourStepTitle = document.getElementById('tour-step-title');
const tourStatusPill = document.getElementById('tour-status-pill');
const tourSubtitle = document.getElementById('tour-subtitle');
const tourProgressBar = document.getElementById('tour-progress-bar');

// Core Simulation Engines
const physics = new HydroPhysicsEngine();
const audio = new HydroAudioEngine();
const inputs = createDefaultInputs();

let activePresetIdx = 0;
let tourActive = false;
let tourTimeSec = 0.0;
let tourStageIdx = 0;
let tourLocalProgress = 0.0;
const tourTotalDur = getTourTotalDuration();

const renderer3D = new HydroPlant3D(stageEl, {
  onUserInteract: () => {
    audio.unlock();
    if (tourActive) {
      tourActive = false;
      syncTourUI();
    }
  },
});

// Build Camera Preset buttons (2x3 grid)
const presetBtns = CAMERA_PRESETS.map((preset, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'preset-btn' + (idx === 0 ? ' active' : '');
  btn.textContent = preset.name;
  btn.title = preset.desc;
  btn.addEventListener('click', () => {
    audio.unlock();
    selectPreset(idx);
  });
  presetGrid.appendChild(btn);
  return btn;
});

// Build 8 clickable tour progress segments
const tourSegFills = TOUR_STAGES.map((stage, idx) => {
  const seg = document.createElement('button');
  seg.type = 'button';
  seg.className = 'tour-seg';
  seg.title = `Step ${idx + 1}: ${stage.title}`;
  seg.setAttribute('aria-label', `Jump to step ${idx + 1}: ${stage.title}`);
  const fill = document.createElement('span');
  fill.className = 'tour-seg-fill';
  seg.appendChild(fill);
  seg.addEventListener('click', () => {
    audio.unlock();
    jumpToTourStage(idx, false);
  });
  tourProgressBar.appendChild(seg);
  return { seg, fill };
});

function setPanelCollapsed(collapsed) {
  leftPanel.classList.toggle('collapsed', collapsed);
  btnExpandPanel.classList.toggle('hidden', !collapsed);
  appEl.classList.toggle('panel-collapsed', collapsed);
}

btnCollapsePanel.addEventListener('click', () => setPanelCollapsed(true));
btnExpandPanel.addEventListener('click', () => setPanelCollapsed(false));

function selectPreset(idx) {
  activePresetIdx = idx;
  tourActive = false;
  renderer3D.applyPreset(idx);
  presetBtns.forEach((b, i) => b.classList.toggle('active', i === idx));
  syncTourUI();
}

function jumpToTourStage(idx, autoPlay = false) {
  const clamped = Math.max(0, Math.min(TOUR_STAGES.length - 1, idx));
  tourStageIdx = clamped;
  tourTimeSec = getTourStageStartTime(clamped);
  tourLocalProgress = 0.0;
  tourActive = autoPlay;
  const pose = evaluateTourAtTime(tourTimeSec);
  renderer3D.setTourPose(pose.pos, pose.target, pose.cutaway, pose.heatmap);
  presetBtns.forEach((b) => b.classList.remove('active'));
  syncControlValues();
  syncTourUI();
}

function toggleTourPlay() {
  audio.unlock();
  if (!tourActive) {
    if (tourTimeSec >= tourTotalDur - 0.05) {
      tourTimeSec = 0.0;
      tourStageIdx = 0;
    }
    tourActive = true;
    const pose = evaluateTourAtTime(tourTimeSec);
    renderer3D.setTourPose(pose.pos, pose.target, pose.cutaway, pose.heatmap);
    presetBtns.forEach((b) => b.classList.remove('active'));
  } else {
    tourActive = false;
  }
  syncTourUI();
}

function syncTourUI() {
  const stage = TOUR_STAGES[tourStageIdx];
  tourStepTitle.textContent = `STEP ${tourStageIdx + 1} / ${TOUR_STAGES.length} • ${stage.title}`;
  tourSubtitle.textContent = stage.subtitle;

  if (tourActive) {
    btnPlayTour.textContent = '❚❚ Pause Tour (T)';
    btnPlayTour.classList.add('playing');
    tourStatusPill.textContent = '▶ PLAYING TOUR';
    tourStatusPill.classList.add('playing');
  } else {
    btnPlayTour.textContent = '▶ Play Full Tour (T)';
    btnPlayTour.classList.remove('playing');
    tourStatusPill.textContent = '❚❚ TOUR PAUSED';
    tourStatusPill.classList.remove('playing');
  }

  tourSegFills.forEach(({ seg, fill }, i) => {
    seg.classList.toggle('done', i < tourStageIdx);
    seg.classList.toggle('current', i === tourStageIdx);
    if (i < tourStageIdx) fill.style.width = '100%';
    else if (i === tourStageIdx) fill.style.width = `${Math.max(tourLocalProgress * 100, tourActive ? 4 : 18).toFixed(1)}%`;
    else fill.style.width = '0%';
  });
}

function syncControlValues() {
  slCutaway.value = renderer3D.cutaway.toFixed(2);
  valCutaway.textContent = `${Math.round(renderer3D.cutaway * 100)}%`;

  slIntake.value = inputs.intakeGate.toFixed(2);
  valIntake.textContent = `${Math.round(inputs.intakeGate * 100)}%`;

  slWicket.value = inputs.wicketGateTarget.toFixed(2);
  valWicket.textContent = `${(inputs.wicketGateTarget * 35.0).toFixed(1)}°`;

  slSpillway.value = inputs.spillwayGate.toFixed(2);
  valSpillway.textContent = `${Math.round(inputs.spillwayGate * 100)}%`;

  slInflow.value = Math.round(inputs.riverInflowM3s).toString();
  valInflow.textContent = `${Math.round(inputs.riverInflowM3s)} m³/s`;

  chkHeatmap.checked = renderer3D.heatmap > 0.5;
  chkBreaker.checked = inputs.gridBreakerClosed;
  chkChallenge.checked = inputs.challengeMode;
  chkMute.checked = audio.isMuted();

  syncLiveMeters();

  btnPause.textContent = inputs.paused ? 'Resume' : 'Pause';
  btnPause.classList.toggle('active', inputs.paused);
}

function syncLiveMeters() {
  const st = physics.state;
  const hw = st.headwaterM;
  const resPct = Math.max(0, Math.min(100, ((hw - 80.0) / 75.0) * 100.0));
  valReservoir.textContent = `${hw.toFixed(1)} m`;
  barReservoir.style.width = `${resPct.toFixed(1)}%`;

  const bar = st.penstockPressureBar;
  const presPct = Math.max(0, Math.min(100, (bar / 16.5) * 100.0));
  valPressure.textContent = `${bar.toFixed(1)} bar`;
  barPressure.style.width = `${presPct.toFixed(1)}%`;
  if (bar < 9.5) {
    barPressure.style.background = 'linear-gradient(90deg, #06b6d4, #38bdf8)';
  } else if (bar < 13.5) {
    barPressure.style.background = 'linear-gradient(90deg, #22c55e, #f59e0b)';
  } else {
    barPressure.style.background = 'linear-gradient(90deg, #f59e0b, #ef4444)';
  }

  floodAlertBadge.classList.toggle('hidden', st.floodLevel <= 0.25);
}

// Wire Tour buttons
btnPlayTour.addEventListener('click', toggleTourPlay);
btnTourPrev.addEventListener('click', () => {
  audio.unlock();
  jumpToTourStage((tourStageIdx - 1 + TOUR_STAGES.length) % TOUR_STAGES.length, false);
});
btnTourNext.addEventListener('click', () => {
  audio.unlock();
  jumpToTourStage((tourStageIdx + 1) % TOUR_STAGES.length, false);
});
btnTourRestart.addEventListener('click', () => {
  audio.unlock();
  jumpToTourStage(0, true);
});

// Wire Sliders
slCutaway.addEventListener('input', () => {
  audio.unlock();
  tourActive = false;
  renderer3D.setCutaway(parseFloat(slCutaway.value));
  syncTourUI();
  syncControlValues();
});

slIntake.addEventListener('input', () => {
  audio.unlock();
  inputs.intakeGate = parseFloat(slIntake.value);
  valIntake.textContent = `${Math.round(inputs.intakeGate * 100)}%`;
});

slWicket.addEventListener('input', () => {
  audio.unlock();
  inputs.wicketGateTarget = parseFloat(slWicket.value);
  valWicket.textContent = `${(inputs.wicketGateTarget * 35.0).toFixed(1)}°`;
});

slSpillway.addEventListener('input', () => {
  audio.unlock();
  inputs.spillwayGate = parseFloat(slSpillway.value);
  valSpillway.textContent = `${Math.round(inputs.spillwayGate * 100)}%`;
});

slInflow.addEventListener('input', () => {
  audio.unlock();
  inputs.riverInflowM3s = parseFloat(slInflow.value);
  valInflow.textContent = `${Math.round(inputs.riverInflowM3s)} m³/s`;
});

// Wire Checkboxes
chkHeatmap.addEventListener('change', () => {
  audio.unlock();
  renderer3D.setHeatmap(chkHeatmap.checked ? 1.0 : 0.0);
});

chkBreaker.addEventListener('change', () => {
  audio.unlock();
  inputs.gridBreakerClosed = chkBreaker.checked;
});

chkChallenge.addEventListener('change', () => {
  audio.unlock();
  inputs.challengeMode = chkChallenge.checked;
});

chkMute.addEventListener('change', () => {
  audio.unlock();
  audio.setMuted(chkMute.checked);
});

// Wire Footer Actions
function resetSimulation() {
  audio.unlock();
  const def = createDefaultInputs();
  Object.assign(inputs, def);
  physics.reset();
  selectPreset(0);
  syncControlValues();
}

btnPause.addEventListener('click', () => {
  audio.unlock();
  inputs.paused = !inputs.paused;
  syncControlValues();
});

btnReset.addEventListener('click', resetSimulation);

// Keyboard Shortcuts matching HydroForge macOS
window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'TEXTAREA' || (tag === 'INPUT' && document.activeElement.type === 'text')) return;

  const key = e.key.toLowerCase();
  if (key >= '1' && key <= '6') {
    audio.unlock();
    selectPreset(Number(key) - 1);
  } else if (key === 't') {
    toggleTourPlay();
  } else if (e.key === '[') {
    audio.unlock();
    jumpToTourStage((tourStageIdx - 1 + TOUR_STAGES.length) % TOUR_STAGES.length, false);
  } else if (e.key === ']') {
    audio.unlock();
    jumpToTourStage((tourStageIdx + 1) % TOUR_STAGES.length, false);
  } else if (key === 'x') {
    audio.unlock();
    tourActive = false;
    renderer3D.setCutaway(renderer3D.cutaway > 0.5 ? 0.0 : 1.0);
    syncTourUI();
    syncControlValues();
  } else if (key === 'h') {
    audio.unlock();
    renderer3D.setHeatmap(renderer3D.heatmap > 0.5 ? 0.0 : 1.0);
    syncControlValues();
  } else if (key === 'm') {
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    syncControlValues();
  } else if (e.code === 'Space') {
    e.preventDefault();
    audio.unlock();
    inputs.paused = !inputs.paused;
    syncControlValues();
  } else if (key === 'r') {
    resetSimulation();
  }
});

// Initial UI sync & hide loader
loadingFill.style.width = '100%';
syncControlValues();
syncTourUI();
requestAnimationFrame(() => {
  loadingOverlay.classList.add('hidden');
});

// Unlock audio cleanly on first gesture anywhere
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

// Animation Loop
let lastTime = performance.now();
let uiTimer = 0;

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000.0));
  lastTime = now;

  physics.step(dt, inputs);

  if (tourActive && !inputs.paused) {
    tourTimeSec += dt;
    if (tourTimeSec >= tourTotalDur) {
      tourTimeSec = tourTotalDur;
      tourActive = false;
    }
    const pose = evaluateTourAtTime(tourTimeSec);
    tourStageIdx = pose.stageIdx;
    tourLocalProgress = pose.localProgress;
    renderer3D.setTourPose(pose.pos, pose.target, pose.cutaway, pose.heatmap);
  }

  audio.update(physics.state, inputs);
  renderer3D.render(physics.state, inputs, dt);

  uiTimer += dt;
  if (uiTimer >= 0.08) {
    uiTimer = 0;
    // Keep live-updated sliders & mini meters in sync
    if (Math.abs(parseFloat(slCutaway.value) - renderer3D.cutaway) > 0.005) {
      slCutaway.value = renderer3D.cutaway.toFixed(2);
      valCutaway.textContent = `${Math.round(renderer3D.cutaway * 100)}%`;
    }
    if (inputs.challengeMode) {
      slInflow.value = Math.round(inputs.riverInflowM3s).toString();
      valInflow.textContent = `${Math.round(inputs.riverInflowM3s)} m³/s`;
    }
    chkHeatmap.checked = renderer3D.heatmap > 0.5;
    syncLiveMeters();
    if (tourActive) syncTourUI();
  }
}

requestAnimationFrame(tick);
