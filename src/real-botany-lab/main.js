import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './lab.css';

import { COUNT_MISSIONS, GARDEN_FLOWERS, GROWTH_STAGES } from './botanyData.js';
import { soundFX } from '../utils/SoundFX.js';
import { voiceManager } from '../utils/VoiceManager.js';

const TOTAL_STEPS = GROWTH_STAGES.length + COUNT_MISSIONS.length; // 4 growth + 3 count = 7 steps

const state = {
  stepIdx: 0, // 0..3 => growth stage, 4..6 => counting mission
  activeGroupIdx: 0, // for leaves (0..4 flowers) and petals (0..4 flowers)
  zoom: 1.0,
  panX: 0,
  panY: 0,
  hintsOn: true,
  soundOn: true,
  countedByMission: {}, // missionId -> [itemId, ...] ordered 1..N
  completedSteps: new Set()
};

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

// Preload counting clips 1..30 and growth prompts smoothly
const preloadList = [
  ...GROWTH_STAGES.map((g) => g.voiceClip),
  ...COUNT_MISSIONS.map((m) => m.voiceClip),
  '/assets/plant-real-voices/done_all.mp3'
];
for (let i = 1; i <= 30; i++) {
  preloadList.push(`/assets/flower-voices/count_${i}.mp3`);
}
voiceManager.preloadClips(preloadList);

const isGrowthStep = () => state.stepIdx < GROWTH_STAGES.length;
const getGrowthStage = () => GROWTH_STAGES[state.stepIdx];
const getCountMission = () => COUNT_MISSIONS[state.stepIdx - GROWTH_STAGES.length];
const getCountedIds = (mId = getCountMission()?.id) => state.countedByMission[mId] || [];

function speak(url, fallbackText, roleKey = 'shopkeeper') {
  if (!state.soundOn) return Promise.resolve();
  return voiceManager.speak(fallbackText, roleKey, url);
}

function applyCameraTransform(instant = false) {
  const maxPan = Math.max(0, ((state.zoom - 1) / Math.max(1, state.zoom)) * 47);
  state.panX = Math.max(-maxPan, Math.min(maxPan, state.panX));
  state.panY = Math.max(-maxPan, Math.min(maxPan, state.panY));

  panZoomEl.classList.toggle('no-ease', instant);
  panZoomEl.style.setProperty('--cam-zoom', state.zoom.toFixed(3));
  panZoomEl.style.transform = `scale(${state.zoom.toFixed(3)}) translate(${state.panX.toFixed(2)}%, ${state.panY.toFixed(2)}%)`;
  lensBadgeEl.textContent = state.zoom <= 1.08 ? '🔭 Full View' : `🔍 ×${state.zoom.toFixed(1)} Zoom`;
}

function focusCameraOn(zoom, targetX = 50, targetY = 50) {
  state.zoom = zoom;
  state.panX = 50 - targetX;
  state.panY = 50 - targetY;
  applyCameraTransform(false);
}

function findNextUncountedGroupIdx(mission, countedIds) {
  for (let i = 0; i < mission.groups.length; i++) {
    const hasRemaining = mission.groups[i].items.some((item) => !countedIds.includes(item.id));
    if (hasRemaining) return i;
  }
  return mission.groups.length - 1;
}

function selectStep(idx, speakPrompt = true) {
  state.stepIdx = Math.max(0, Math.min(TOTAL_STEPS - 1, idx));

  if (isGrowthStep()) {
    const g = getGrowthStage();
    photoEl.src = g.photoUrl;
    photoEl.alt = g.title;

    // Gentle zoom-in transition onto the active growing plant part
    state.zoom = 1.0;
    state.panX = 0;
    state.panY = 0;
    applyCameraTransform(true);
    requestAnimationFrame(() => focusCameraOn(g.zoom, g.targetX, g.targetY));

    bannerIconEl.textContent = '🌱';
    bannerTextEl.textContent = g.banner;
    if (speakPrompt) speak(g.voiceClip, g.description);
  } else {
    const m = getCountMission();
    photoEl.src = m.photoUrl;
    photoEl.alt = m.title;

    const counted = getCountedIds(m.id);
    const doneAll = counted.length >= m.targetCount;
    state.activeGroupIdx = doneAll ? 0 : findNextUncountedGroupIdx(m, counted);
    const grp = m.groups[state.activeGroupIdx] || m.groups[0];

    state.zoom = 1.0;
    state.panX = 0;
    state.panY = 0;
    applyCameraTransform(true);
    requestAnimationFrame(() => {
      if (doneAll) focusCameraOn(1.05, 50, 50);
      else focusCameraOn(grp.focus.zoom, grp.focus.targetX, grp.focus.targetY);
    });

    bannerIconEl.textContent = '🔢';
    bannerTextEl.textContent = m.prompt;
    if (speakPrompt) speak(m.voiceClip, m.title);
  }

  renderTopAndTabs();
  renderOverlay();
  renderSidebar();
}

function handleTapItem(itemId) {
  if (isGrowthStep()) return;
  const m = getCountMission();
  const counted = getCountedIds(m.id);

  // Ignore already counted items once clicked
  if (counted.includes(itemId)) {
    const num = counted.indexOf(itemId) + 1;
    soundFX.tick(500 + num * 14);
    speak(`/assets/flower-voices/count_${num}.mp3`, String(num));
    return;
  }

  const nextCounted = [...counted, itemId];
  state.countedByMission[m.id] = nextCounted;
  const num = nextCounted.length;

  soundFX.tick(500 + num * 16);
  speak(`/assets/flower-voices/count_${num}.mp3`, String(num));

  if (num >= m.targetCount) {
    state.completedSteps.add(m.id);
    soundFX.chimeSuccess();
    bannerIconEl.textContent = '🎉';
    bannerTextEl.textContent = `Yay! You counted all ${m.targetCount} ${m.noun} (1 to ${m.targetCount})!`;
    // Zoom back smoothly to show ALL counted badges across the 5-flower garden
    focusCameraOn(1.05, 50, 50);

    if (m.id === 'count_petals') {
      setTimeout(() => {
        speak('/assets/plant-real-voices/done_all.mp3', 'Superstar gardener! You grew 5 flowers and counted all the way to 30!');
        showCompletionModal();
      }, 650);
    }
  } else {
    bannerIconEl.textContent = '🌟';
    bannerTextEl.textContent = `Count: ${num} of ${m.targetCount} ${m.noun}! Keep tapping!`;

    // Auto-zoom cleanly to the next flower's stem or bloom as soon as the current flower's items are finished!
    const currentGroup = m.groups[state.activeGroupIdx];
    const currentFinished = currentGroup?.items.every((it) => nextCounted.includes(it.id));
    if (currentFinished) {
      const nextGroupIdx = findNextUncountedGroupIdx(m, nextCounted);
      if (nextGroupIdx !== state.activeGroupIdx) {
        state.activeGroupIdx = nextGroupIdx;
        const nextGrp = m.groups[nextGroupIdx];
        const flName = GARDEN_FLOWERS[nextGrp.flowerIdx]?.name || 'next flower';
        bannerTextEl.textContent = `Great (${num})! Zooming onto the ${flName}...`;
        setTimeout(() => {
          if (!isGrowthStep() && getCountMission()?.id === m.id) {
            focusCameraOn(nextGrp.focus.zoom, nextGrp.focus.targetX, nextGrp.focus.targetY);
          }
        }, 280);
      }
    }
  }

  renderTopAndTabs();
  renderOverlay();
  renderSidebar();
}

function renderOverlay() {
  opticalLayerEl.innerHTML = '';

  if (isGrowthStep()) {
    const g = getGrowthStage();
    if (g.pin) {
      const pinWrap = document.createElement('div');
      pinWrap.className = 'focus-pin';
      pinWrap.style.left = `${g.pin.x}%`;
      pinWrap.style.top = `${g.pin.y}%`;
      pinWrap.innerHTML = `
        <div class="focus-ring"></div>
        <div class="focus-chip">${g.pin.label}</div>
      `;
      opticalLayerEl.appendChild(pinWrap);
    }
    return;
  }

  const m = getCountMission();
  const counted = getCountedIds(m.id);

  // Show clickable items: show active zoomed flower items prominently + all already-counted badges
  m.groups.forEach((grp, gIdx) => {
    const isActiveGroup = gIdx === state.activeGroupIdx || m.groups.length === 1;
    grp.items.forEach((item) => {
      const idx = counted.indexOf(item.id);
      const isCounted = idx !== -1;

      // Hide distant uncounted items while zoomed tight on another flower so taps are clutter-free
      if (!isCounted && !isActiveGroup && state.zoom > 1.55) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `count-hotspot ${isCounted ? 'counted' : state.hintsOn ? 'hint-pulse' : 'hint-off'}`;
      btn.style.left = `${item.x}%`;
      btn.style.top = `${item.y}%`;
      btn.title = isCounted ? `#${idx + 1}: ${item.name}` : `Tap to count ${item.name}`;
      btn.setAttribute('aria-label', btn.title);
      btn.textContent = isCounted ? String(idx + 1) : '+';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleTapItem(item.id);
      });
      opticalLayerEl.appendChild(btn);
    });
  });
}

function renderTopAndTabs() {
  const allLabels = [
    ...GROWTH_STAGES.map((g, idx) => ({ id: g.id, label: g.tabLabel, idx })),
    ...COUNT_MISSIONS.map((m, idx) => ({ id: m.id, label: m.tabLabel, idx: GROWTH_STAGES.length + idx }))
  ];

  const curCount = isGrowthStep()
    ? `Grow ${state.stepIdx + 1}/${GROWTH_STAGES.length}`
    : `Count: ${getCountedIds().length}/${getCountMission().targetCount}`;
  progressPillEl.textContent = `Step ${state.stepIdx + 1} / ${TOTAL_STEPS} · ${curCount}`;

  stageStripEl.innerHTML = allLabels
    .map((t) => {
      const done = state.completedSteps.has(t.id);
      const active = t.idx === state.stepIdx;
      return `
        <button
          type="button"
          class="stage-tab ${active ? 'active' : ''} ${done ? 'done' : ''}"
          data-step-idx="${t.idx}"
        >${done ? '✅ ' : ''}${t.label}</button>
      `;
    })
    .join('');

  stageStripEl.querySelectorAll('[data-step-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundFX.tick();
      selectStep(parseInt(btn.dataset.stepIdx, 10), true);
    });
  });
}

function renderSidebar() {
  if (isGrowthStep()) {
    const g = getGrowthStage();
    sidebarEl.innerHTML = `
      <span class="stage-tag">${g.badge}</span>
      <h1 class="stage-heading">${g.title}</h1>
      <p class="stage-copy" style="font-size:15px;">${g.description}</p>

      <div class="count-mission-card" style="background:linear-gradient(135deg,#fffbeb,#f0fdf4); border-color:#86efac;">
        <div style="font-size:13px; font-weight:900; color:#166534;">
          🌱 Plant Growth Journey (${state.stepIdx + 1} / 4)
        </div>
        <p style="font-size:13px; color:#334155; font-weight:700; line-height:1.45;">
          Watch closely as the camera zooms right onto the ${g.id === 'grow_seed' ? 'seed in soil' : g.id === 'grow_sprout' ? 'baby green sprout' : g.id === 'grow_leaves' ? 'sunny green leaves' : '5 blooming flowers'}!
        </p>
        <button type="button" class="lens-btn" id="btn-hear-step" style="align-self:flex-start; background:#fff; color:#166534; border-color:#86efac;">
          🔊 Hear Story
        </button>
      </div>

      <div class="sidebar-footer">
        <button type="button" class="cta-sec" id="btn-prev" ${state.stepIdx === 0 ? 'disabled' : ''}>← Back</button>
        <button type="button" class="cta-main" id="btn-grow-next">${g.actionLabel}</button>
      </div>
    `;

    document.getElementById('btn-hear-step').addEventListener('click', () => {
      speak(g.voiceClip, g.description);
    });
    document.getElementById('btn-prev').addEventListener('click', () => {
      soundFX.tick();
      selectStep(state.stepIdx - 1, true);
    });
    document.getElementById('btn-grow-next').addEventListener('click', () => {
      state.completedSteps.add(g.id);
      soundFX.chimeSuccess();
      selectStep(state.stepIdx + 1, true);
    });
    return;
  }

  // Counting Mission Sidebar (Flowers 1-5, Leaves 1-20, Petals 1-30)
  const m = getCountMission();
  const counted = getCountedIds(m.id);
  const done = counted.length >= m.targetCount;
  const isLast = state.stepIdx === TOTAL_STEPS - 1;
  const activeFlower = m.groups[state.activeGroupIdx];

  sidebarEl.innerHTML = `
    <span class="stage-tag">${m.badge}</span>
    <h1 class="stage-heading">${m.title}</h1>
    <p class="stage-copy" style="font-size:14.5px;">${m.prompt}</p>

    <div class="count-mission-card">
      <div class="count-header">
        <div class="section-label" style="color:#166534;">Tap &amp; Count Out Loud!</div>
        <span class="count-badge" style="font-size:14px;">${counted.length} / ${m.targetCount}</span>
      </div>

      <div style="font-size:28px; font-weight:900; color:#15803d; text-align:center; padding:4px 0;">
        ${counted.length === 0 ? 'Tap #1 on the photo!' : `Counted: ${counted.length} ${m.noun}!`}
      </div>

      <div class="count-dots">
        ${Array.from({ length: m.targetCount }, (_, i) => {
          const filled = i < counted.length;
          return `<span class="c-num ${filled ? 'filled' : ''}">${i + 1}</span>`;
        }).join('')}
      </div>

      ${
        !done && m.groups.length > 1
          ? `
            <div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:4px; border-top:1px dashed rgba(22,163,74,0.3); padding-top:8px;">
              <span style="width:100%; font-size:11px; font-weight:900; color:#166534;">🔍 Focus Zoom by Flower:</span>
              ${m.groups
                .map((g, gIdx) => {
                  const fl = GARDEN_FLOWERS[g.flowerIdx];
                  const grpDone = g.items.every((it) => counted.includes(it.id));
                  return `
                    <button
                      type="button"
                      class="choice-btn ${gIdx === state.activeGroupIdx ? 'correct' : ''}"
                      data-focus-flower="${gIdx}"
                      style="font-size:11.5px; padding:5px 7px; min-width:auto;"
                    >${grpDone ? '✅ ' : ''}#${gIdx + 1} ${fl.name.split(' ')[0]}</button>
                  `;
                })
                .join('')}
            </div>
          `
          : ''
      }

      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
        <button type="button" class="lens-btn" id="btn-hear-count" style="background:#fff; color:#166534; border-color:#86efac; font-size:11.5px;">
          🔊 Hear Prompt
        </button>
        ${
          counted.length > 0 && !done
            ? `<button type="button" class="lens-btn" id="btn-clear-mission" style="background:#fff; color:#334155; border-color:#cbd5e1; font-size:11.5px;">↺ Recount</button>`
            : ''
        }
      </div>
    </div>

    ${
      done
        ? `<div class="fact-box"><strong>🌟 Great Counting!</strong> You counted from <strong>1</strong> all the way to <strong>${m.targetCount}</strong>!</div>`
        : activeFlower && activeFlower.flowerIdx >= 0
          ? `<div class="fact-box"><strong>🔍 Zoomed onto Flower #${activeFlower.flowerIdx + 1}:</strong> Tap all ${activeFlower.items.length} ${m.noun} here and it will automatically slide to the next flower!</div>`
          : ''
    }

    <div class="sidebar-footer">
      <button type="button" class="cta-sec" id="btn-prev">← Back</button>
      <button type="button" class="cta-main" id="btn-next" ${!done ? 'disabled' : ''}>
        ${m.nextLabel}
      </button>
    </div>
  `;

  sidebarEl.querySelectorAll('[data-focus-flower]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeGroupIdx = parseInt(btn.dataset.focusFlower, 10);
      const grp = m.groups[state.activeGroupIdx];
      soundFX.tick();
      focusCameraOn(grp.focus.zoom, grp.focus.targetX, grp.focus.targetY);
      renderOverlay();
      renderSidebar();
    });
  });

  document.getElementById('btn-hear-count').addEventListener('click', () => {
    speak(m.voiceClip, m.prompt);
  });

  document.getElementById('btn-clear-mission')?.addEventListener('click', () => {
    state.countedByMission[m.id] = [];
    state.activeGroupIdx = 0;
    const grp = m.groups[0];
    focusCameraOn(grp.focus.zoom, grp.focus.targetX, grp.focus.targetY);
    renderTopAndTabs();
    renderOverlay();
    renderSidebar();
  });

  document.getElementById('btn-prev').addEventListener('click', () => {
    soundFX.tick();
    selectStep(state.stepIdx - 1, true);
  });

  document.getElementById('btn-next').addEventListener('click', () => {
    soundFX.tick();
    if (isLast) showCompletionModal();
    else selectStep(state.stepIdx + 1, true);
  });
}

// --- Modals ---
function showWelcomeModal() {
  const backdrop = document.getElementById('lab-modal-backdrop');
  const box = document.getElementById('lab-modal-box');
  box.innerHTML = `
    <span class="stage-tag">Grade 1–2 Real Photo Garden</span>
    <h2 style="font-size:25px; font-weight:900; color:#1f7a4c;">Grow Flowers &amp; Count to 30!</h2>
    <p style="font-size:14.5px; color:#526358; line-height:1.55;">
      Plant little seeds, watch your baby sprout and green leaves grow in real photos, then tap to count <strong>5 Flowers</strong>, <strong>20 Leaves</strong>, and <strong>30 Petals</strong> out loud!
    </p>
    <button type="button" class="cta-main" id="btn-start-lab" style="width:100%; max-width:240px; padding:12px 22px; font-size:15.5px;">
      🌱 Let’s Grow &amp; Count!
    </button>
  `;
  backdrop.classList.remove('hidden');
  document.getElementById('btn-start-lab').addEventListener('click', () => {
    voiceManager.unlock();
    soundFX.unlockAndStartMusic('garden');
    soundFX.chimeSuccess();
    backdrop.classList.add('hidden');
    const g = getGrowthStage();
    speak(g.voiceClip, g.description);
  });
}

function showCompletionModal() {
  const backdrop = document.getElementById('lab-modal-backdrop');
  const box = document.getElementById('lab-modal-box');
  box.innerHTML = `
    <div style="font-size:46px;">🌸🏆🌱</div>
    <h2 style="font-size:24px; font-weight:900; color:#166534;">Superstar Gardener!</h2>
    <p style="font-size:14.5px; color:#526358; line-height:1.55;">
      You grew <strong>5 real garden flowers</strong> step by step, counted all <strong>5 flowers</strong>, counted all <strong>20 green leaves</strong>, and counted petals all the way up to <strong>30</strong>!
    </p>
    <div style="display:flex; gap:10px; margin-top:4px;">
      <button type="button" class="cta-sec" id="btn-keep-looking">Look at Garden</button>
      <button type="button" class="cta-main" id="btn-play-again">↺ Play Again</button>
    </div>
  `;
  backdrop.classList.remove('hidden');
  document.getElementById('btn-keep-looking').addEventListener('click', () => backdrop.classList.add('hidden'));
  document.getElementById('btn-play-again').addEventListener('click', () => {
    backdrop.classList.add('hidden');
    resetLab();
  });
}

function resetLab() {
  voiceManager.stop();
  state.countedByMission = {};
  state.completedSteps = new Set();
  state.activeGroupIdx = 0;
  selectStep(0, true);
}

// --- Manual Pan, Zoom, & Top Bar ---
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
    renderOverlay();
  },
  { passive: false }
);

document.getElementById('btn-refocus').addEventListener('click', () => {
  soundFX.tick();
  if (isGrowthStep()) {
    const g = getGrowthStage();
    focusCameraOn(g.zoom, g.targetX, g.targetY);
  } else {
    const m = getCountMission();
    const grp = m.groups[state.activeGroupIdx] || m.groups[0];
    focusCameraOn(grp.focus.zoom, grp.focus.targetX, grp.focus.targetY);
  }
  renderOverlay();
});

document.getElementById('btn-zoom-in').addEventListener('click', () => {
  state.zoom = Math.min(3.4, state.zoom + 0.35);
  applyCameraTransform(false);
  renderOverlay();
});

document.getElementById('btn-zoom-out').addEventListener('click', () => {
  state.zoom = Math.max(1.0, state.zoom - 0.35);
  applyCameraTransform(false);
  renderOverlay();
});

document.getElementById('btn-zoom-reset').addEventListener('click', () => {
  focusCameraOn(1.0, 50, 50);
  renderOverlay();
});

document.getElementById('btn-hint-rings').addEventListener('click', (e) => {
  state.hintsOn = !state.hintsOn;
  e.target.textContent = state.hintsOn ? '💡 Hints: ON' : '💡 Hints: OFF';
  renderOverlay();
});

document.getElementById('btn-sound').addEventListener('click', (e) => {
  state.soundOn = !state.soundOn;
  soundFX.setMuted(!state.soundOn);
  voiceManager.setMuted(!state.soundOn);
  if (state.soundOn) soundFX.unlockAndStartMusic('garden');
  e.target.textContent = state.soundOn ? '🔊 Sound' : '🔇 Muted';
});

document.getElementById('btn-reset').addEventListener('click', () => {
  soundFX.tick();
  resetLab();
});

selectStep(0, false);
showWelcomeModal();
