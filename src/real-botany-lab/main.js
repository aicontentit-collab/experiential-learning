import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './lab.css';

import { BOTANY_STAGES } from './botanyData.js';
import { soundFX } from '../utils/SoundFX.js';

const state = {
  stageIdx: 0,
  focusIdx: 0,
  zoom: 1.0,
  panX: 0, // percentage (-35..35)
  panY: 0,
  hintsOn: true,
  soundOn: true,
  score: 0,
  countedByStage: {}, // stageId -> [hotspotId, ...]
  verifiedStages: new Set(),
  wrongChoiceByStage: {},
  tourTimer: null
};

function stopTour() {
  if (state.tourTimer) {
    clearTimeout(state.tourTimer);
    state.tourTimer = null;
  }
}

function startFocusTour() {
  stopTour();
  const stage = getStage();
  let step = 1;
  const runNext = () => {
    if (step >= stage.focusSteps.length) {
      setFocusStep(0); // Return smoothly to full counting view after touring all macro close-ups!
      state.tourTimer = null;
      return;
    }
    setFocusStep(step++);
    state.tourTimer = setTimeout(runNext, 2100);
  };
  runNext();
}

const stageStripEl = document.getElementById('stage-strip');
const cameraFrameEl = document.getElementById('camera-frame');
const panZoomEl = document.getElementById('camera-pan-zoom');
const photoEl = document.getElementById('specimen-photo');
const opticalLayerEl = document.getElementById('optical-layer');
const lensBadgeEl = document.getElementById('lens-badge');
const bannerIconEl = document.getElementById('banner-icon');
const bannerTextEl = document.getElementById('banner-text');
const sidebarEl = document.getElementById('lab-sidebar');
const progressPillEl = document.getElementById('hud-progress-pill');

const getStage = () => BOTANY_STAGES[state.stageIdx];
const getFocus = () => getStage().focusSteps[state.focusIdx] || getStage().focusSteps[0];
const getCountedIds = (stageId = getStage().id) => state.countedByStage[stageId] || [];

function applyCameraTransform(instant = false) {
  const maxPan = Math.max(0, ((state.zoom - 1) / Math.max(1, state.zoom)) * 46);
  state.panX = Math.max(-maxPan, Math.min(maxPan, state.panX));
  state.panY = Math.max(-maxPan, Math.min(maxPan, state.panY));

  panZoomEl.classList.toggle('no-ease', instant);
  panZoomEl.style.transform = `scale(${state.zoom.toFixed(3)}) translate(${state.panX.toFixed(2)}%, ${state.panY.toFixed(2)}%)`;
  lensBadgeEl.textContent = state.zoom <= 1.05 ? '🔭 ×1.0 Full View' : `🔬 ×${state.zoom.toFixed(1)} Macro Zoom`;
}

function setFocusStep(focusIdx) {
  const stage = getStage();
  state.focusIdx = Math.max(0, Math.min(stage.focusSteps.length - 1, focusIdx));
  const f = getFocus();
  state.zoom = f.zoom;
  state.panX = 50 - (f.targetX ?? 50);
  state.panY = 50 - (f.targetY ?? 50);
  applyCameraTransform(false);

  bannerIconEl.textContent = f.zoom > 1.05 ? '🔬' : '📸';
  bannerTextEl.textContent = f.hint;
  renderOverlay();
  renderSidebar();
}

function selectStage(idx, autoZoomFirstFocus = true) {
  state.stageIdx = Math.max(0, Math.min(BOTANY_STAGES.length - 1, idx));
  const stage = getStage();
  // Start cleanly at a gentle macro overview (index 0) or stage-tuned framing so all countable items are clearly visible,
  // while starting from 1.0 -> gentle target zoom gives immediate live zoom feedback!
  state.focusIdx = 0;

  photoEl.src = stage.photoUrl;
  photoEl.alt = stage.title;

  state.zoom = 1.0;
  state.panX = 0;
  state.panY = 0;
  applyCameraTransform(true);

  if (autoZoomFirstFocus) {
    requestAnimationFrame(() => {
      const f = getFocus();
      state.zoom = f.zoom;
      state.panX = 50 - (f.targetX ?? 50);
      state.panY = 50 - (f.targetY ?? 50);
      applyCameraTransform(false);
    });
  }

  bannerIconEl.textContent = '🌱';
  bannerTextEl.textContent = stage.bannerDefault;

  renderTopAndTabs();
  renderOverlay();
  renderSidebar();
}

function handleTapHotspot(hotspotId) {
  const stage = getStage();
  const list = getCountedIds(stage.id);
  if (list.includes(hotspotId)) {
    // Allow un-tapping if student wants to adjust before verification
    if (!state.verifiedStages.has(stage.id)) {
      state.countedByStage[stage.id] = list.filter((id) => id !== hotspotId);
      soundFX.tick(460);
      renderOverlay();
      renderSidebar();
    }
    return;
  }

  const nextList = [...list, hotspotId];
  state.countedByStage[stage.id] = nextList;

  // Pleasant ascending chime pitch per counted item!
  if (nextList.length >= stage.countTask.targetCount) {
    soundFX.chimeSuccess();
    bannerIconEl.textContent = '🎉';
    bannerTextEl.textContent = `Awesome! You counted all ${stage.countTask.targetCount} ${stage.countTask.nounPlural} — confirm the number on the right!`;
    // Smoothly widen slightly when finishing count so all numbered badges shine together
    state.focusIdx = 0;
    state.zoom = 1.08;
    state.panX = 0;
    state.panY = 0;
    applyCameraTransform(false);
  } else {
      bannerIconEl.textContent = '🔢';
    bannerTextEl.textContent = `Counted ${nextList.length} of ${stage.countTask.targetCount} ${stage.countTask.nounPlural} — keep tapping!`;
    soundFX.tick(520 + nextList.length * 65);
  }

  renderOverlay();
  renderSidebar();
}

function renderOverlay() {
  const stage = getStage();
  const focus = getFocus();
  const counted = getCountedIds(stage.id);

  opticalLayerEl.innerHTML = '';

  // Render active auto-zoom biological highlight pin if current focus step defines one
  if (focus.pin) {
    const pinWrap = document.createElement('div');
    pinWrap.className = 'focus-pin';
    pinWrap.style.left = `${focus.pin.x}%`;
    pinWrap.style.top = `${focus.pin.y}%`;
    pinWrap.innerHTML = `
      <div class="focus-ring"></div>
      <div class="focus-chip">${focus.pin.label}</div>
    `;
    opticalLayerEl.appendChild(pinWrap);
  }

  // Render interactive tap-to-count hotspots over the real photographed parts
  stage.countTask.hotspots.forEach((spot) => {
    const numIdx = counted.indexOf(spot.id);
    const isCounted = numIdx !== -1;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `count-hotspot ${isCounted ? 'counted' : state.hintsOn ? 'hint-pulse' : 'hint-off'}`;
    btn.style.left = `${spot.x}%`;
    btn.style.top = `${spot.y}%`;
    btn.title = isCounted ? `#${numIdx + 1}: ${spot.name}` : `Tap to count: ${spot.name}`;
    btn.setAttribute('aria-label', btn.title);
    btn.textContent = isCounted ? String(numIdx + 1) : '+';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleTapHotspot(spot.id);
    });
    opticalLayerEl.appendChild(btn);
  });
}

function renderTopAndTabs() {
  const verifiedCount = state.verifiedStages.size;
  progressPillEl.textContent = `Stage ${state.stageIdx + 1} / ${BOTANY_STAGES.length} · Verified: ${verifiedCount}/${BOTANY_STAGES.length} · Score: ${state.score}`;

  stageStripEl.innerHTML = BOTANY_STAGES.map((st, idx) => {
    const isDone = state.verifiedStages.has(st.id);
    const isActive = idx === state.stageIdx;
    return `
      <button
        type="button"
        class="stage-tab ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}"
        data-stage-idx="${idx}"
      >${isDone ? '✅ ' : ''}${st.tabLabel}</button>
    `;
  }).join('');

  stageStripEl.querySelectorAll('[data-stage-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopTour();
        soundFX.tick();
      selectStage(parseInt(btn.dataset.stageIdx, 10), true);
    });
  });
}

function renderSidebar() {
  const stage = getStage();
  const counted = getCountedIds(stage.id);
  const target = stage.countTask.targetCount;
  const allTapped = counted.length >= target;
  const isVerified = state.verifiedStages.has(stage.id);
  const wrongChoice = state.wrongChoiceByStage[stage.id];
  const isLast = state.stageIdx === BOTANY_STAGES.length - 1;

  sidebarEl.innerHTML = `
    <span class="stage-tag">${stage.badge}</span>
    <h1 class="stage-heading">${stage.title}</h1>
    <p class="stage-copy">${stage.description}</p>

    <div class="focus-steps-box">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
        <div class="section-label">1. Auto-Zoom Focus Targets</div>
        <button type="button" id="btn-focus-tour" style="appearance:none; border:1px solid #86efac; background:#ecfdf5; color:#166534; font:inherit; font-size:11px; font-weight:900; padding:3px 9px; border-radius:999px; cursor:pointer;">
          ${state.tourTimer ? '⏹ Stop Tour' : '🎬 Auto-Zoom Tour'}
        </button>
      </div>
      ${stage.focusSteps
        .map(
          (f, i) => `
          <button type="button" class="zoom-step-btn ${i === state.focusIdx ? 'active' : ''}" data-focus-idx="${i}">
            <span>${f.label}</span>
            <span>${f.zoom > 1.05 ? `×${f.zoom.toFixed(1)}` : '×1.0'}</span>
          </button>`
        )
        .join('')}
    </div>

    <div class="count-mission-card">
      <div class="count-header">
        <div class="section-label" style="color:#166534;">2. Tap-to-Count Mission</div>
        <span class="count-badge">${counted.length} / ${target} ${stage.countTask.nounPlural}</span>
      </div>
      <p style="font-size:12.5px; color:#1e293b; font-weight:700; line-height:1.4;">
        ${stage.countTask.prompt}
      </p>
      <div class="count-dots">
        ${Array.from({ length: target }, (_, i) => {
          const filled = i < counted.length;
          return `<span class="c-num ${filled ? 'filled' : ''}">${i + 1}</span>`;
        }).join('')}
      </div>

      ${
        allTapped && !isVerified
          ? `
            <div style="margin-top:4px; border-top:1px dashed rgba(22,163,74,0.35); padding-top:8px;">
              <div style="font-size:12px; font-weight:900; color:#166534; margin-bottom:6px;">
                How many ${stage.countTask.nounPlural} did you count on the photo?
              </div>
              <div class="quiz-row">
                ${stage.countTask.choices
                  .map(
                    (num) => `
                    <button type="button" class="choice-btn ${wrongChoice === num ? 'wrong' : ''}" data-choice="${num}">
                      ${num}
                    </button>`
                  )
                  .join('')}
              </div>
            </div>
          `
          : isVerified
            ? `
              <div style="font-size:12.5px; font-weight:900; color:#166534; display:flex; align-items:center; gap:6px;">
                ✅ Count Verified! (${target} ${stage.countTask.nounPlural}) +50 pts
              </div>
            `
            : `
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:11.5px; color:#475569; font-weight:700;">Tap directly onto each photographed part</span>
                ${
                  counted.length > 0
                    ? `<button type="button" class="lens-btn" id="btn-reset-count" style="background:#fff; color:#1e293b; border-color:#cbd5e1; padding:3px 9px; font-size:11px;">Reset Count</button>`
                    : ''
                }
              </div>
            `
      }
    </div>

    ${isVerified ? `<div class="fact-box"><strong>🔬 Botanical Fact:</strong> ${stage.fact}</div>` : ''}

    <div class="sidebar-footer">
      <button type="button" class="cta-sec" id="btn-prev-stage" ${state.stageIdx === 0 ? 'disabled' : ''}>← Prev</button>
      <button type="button" class="cta-main" id="btn-next-stage">
        ${isLast ? (state.verifiedStages.size === BOTANY_STAGES.length ? '🏆 Finish Lab' : '🔄 First Stage') : 'Next Specimen →'}
      </button>
    </div>
  `;

  sidebarEl.querySelectorAll('[data-focus-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopTour();
        soundFX.tick();
      setFocusStep(parseInt(btn.dataset.focusIdx, 10));
    });
  });

  document.getElementById('btn-focus-tour')?.addEventListener('click', () => {
      soundFX.tick();
    if (state.tourTimer) {
      stopTour();
      renderSidebar();
    } else {
      startFocusTour();
      renderSidebar();
    }
  });

  sidebarEl.querySelectorAll('[data-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = parseInt(btn.dataset.choice, 10);
      if (picked === target) {
        state.verifiedStages.add(stage.id);
        delete state.wrongChoiceByStage[stage.id];
        state.score += 50;
        soundFX.chimeSuccess();
        bannerIconEl.textContent = '🏆';
        bannerTextEl.textContent = `Spot on! ${target} ${stage.countTask.nounPlural} verified (+50 pts)!`;
        renderTopAndTabs();
        renderSidebar();
        if (state.verifiedStages.size === BOTANY_STAGES.length) {
          setTimeout(() => showCompletionModal(), 550);
        }
      } else {
        state.wrongChoiceByStage[stage.id] = picked;
        soundFX.errorBuzz?.();
        bannerIconEl.textContent = '🔍';
        bannerTextEl.textContent = `Count the green numbered badges on the photo again — how many do you see?`;
        renderSidebar();
      }
    });
  });

  document.getElementById('btn-reset-count')?.addEventListener('click', () => {
    state.countedByStage[stage.id] = [];
    renderOverlay();
    renderSidebar();
  });

  document.getElementById('btn-prev-stage').addEventListener('click', () => {
    stopTour();
      soundFX.tick();
    selectStage(state.stageIdx - 1, true);
  });

  document.getElementById('btn-next-stage').addEventListener('click', () => {
    stopTour();
      soundFX.tick();
    if (isLast && state.verifiedStages.size === BOTANY_STAGES.length) {
      showCompletionModal();
    } else if (isLast) {
      selectStage(0, true);
    } else {
      selectStage(state.stageIdx + 1, true);
    }
  });
}

// --- Modals ---
function showWelcomeModal() {
  const backdrop = document.getElementById('lab-modal-backdrop');
  const box = document.getElementById('lab-modal-box');
  box.innerHTML = `
    <span class="stage-tag">Realistic Macro Botanical Lab</span>
    <h2 style="font-size:24px; font-weight:900; color:#1f7a4c;">Real Botanist Photo Explorer</h2>
    <p style="font-size:14px; color:#526358; line-height:1.55;">
      Inspect real macro photography of every plant growth stage! The camera automatically zooms onto each living structure while you tap directly onto real petals, leaves, roots, sepals, and seeds to count them.
    </p>
    <button type="button" class="cta-main" id="btn-start-lab" style="width:100%; max-width:240px; padding:12px 22px; font-size:15px;">
      📸 Start Exploring!
    </button>
  `;
  backdrop.classList.remove('hidden');
  document.getElementById('btn-start-lab').addEventListener('click', () => {
    soundFX.unlockAndStartMusic('garden');
    soundFX.chimeSuccess();
    backdrop.classList.add('hidden');
  });
}

function showCompletionModal() {
  const backdrop = document.getElementById('lab-modal-backdrop');
  const box = document.getElementById('lab-modal-box');
  box.innerHTML = `
    <div style="font-size:46px;">🌺🏆🌱</div>
    <h2 style="font-size:23px; font-weight:900; color:#166534;">Master Botanist Certified!</h2>
    <p style="font-size:14px; color:#526358; line-height:1.55;">
      You zoomed through all <strong>${BOTANY_STAGES.length} realistic botanical specimens</strong> and accurately counted cotyledons, lateral roots, true leaves, bud sepals, 5 Hibiscus petals, 8 Cosmos petals, and 6 pea pod seeds!
    </p>
    <div style="font-size:18px; font-weight:900; color:#d97706;">Final Lab Score: ${state.score} pts</div>
    <div style="display:flex; gap:10px; margin-top:4px;">
      <button type="button" class="cta-sec" id="btn-keep-browsing">Inspect Specimens</button>
      <button type="button" class="cta-main" id="btn-play-again">↺ Play Again</button>
    </div>
  `;
  backdrop.classList.remove('hidden');
  document.getElementById('btn-keep-browsing').addEventListener('click', () => backdrop.classList.add('hidden'));
  document.getElementById('btn-play-again').addEventListener('click', () => {
    backdrop.classList.add('hidden');
    resetLab();
  });
}

function resetLab() {
  stopTour();
  state.score = 0;
  state.countedByStage = {};
  state.verifiedStages = new Set();
  state.wrongChoiceByStage = {};
  selectStage(0, true);
}

// --- Manual Pan, Zoom, & Controls ---
let dragging = false;
let lastPt = { x: 0, y: 0 };

cameraFrameEl.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  dragging = true;
  lastPt = { x: e.clientX, y: e.clientY };
});

window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastPt.x;
  const dy = e.clientY - lastPt.y;
  lastPt = { x: e.clientX, y: e.clientY };
  const rect = panZoomEl.getBoundingClientRect();
  state.panX += (dx / Math.max(1, rect.width)) * 100;
  state.panY += (dy / Math.max(1, rect.height)) * 100;
  applyCameraTransform(true);
});

window.addEventListener('pointerup', () => {
  dragging = false;
});

cameraFrameEl.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    state.zoom = Math.max(1.0, Math.min(3.4, state.zoom * factor));
    applyCameraTransform(true);
  },
  { passive: false }
);

document.getElementById('btn-refocus').addEventListener('click', () => {
  stopTour();
  soundFX.tick();
  const stage = getStage();
  const nextFocus = state.focusIdx < stage.focusSteps.length - 1 ? state.focusIdx + 1 : 0;
  setFocusStep(nextFocus);
});

document.getElementById('btn-zoom-in').addEventListener('click', () => {
  stopTour();
  state.zoom = Math.min(3.4, state.zoom + 0.35);
  applyCameraTransform(false);
});

document.getElementById('btn-zoom-out').addEventListener('click', () => {
  stopTour();
  state.zoom = Math.max(1.0, state.zoom - 0.35);
  applyCameraTransform(false);
});

document.getElementById('btn-zoom-reset').addEventListener('click', () => {
  stopTour();
  setFocusStep(0);
});

document.getElementById('btn-hint-rings').addEventListener('click', (e) => {
  state.hintsOn = !state.hintsOn;
  e.target.textContent = state.hintsOn ? '💡 Hints: ON' : '💡 Hints: OFF';
  renderOverlay();
});

document.getElementById('btn-sound').addEventListener('click', (e) => {
  state.soundOn = !state.soundOn;
  soundFX.setMuted(!state.soundOn);
  if (state.soundOn) soundFX.unlockAndStartMusic('garden');
  e.target.textContent = state.soundOn ? '🔊 Sound' : '🔇 Muted';
});

document.getElementById('btn-reset').addEventListener('click', () => {
  soundFX.tick();
  resetLab();
});

// Initialize
selectStage(0, true);
showWelcomeModal();
