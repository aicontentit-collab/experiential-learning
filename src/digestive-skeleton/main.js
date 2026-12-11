import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './style.css';

import { DIGESTION_STAGES, FOOD_OPTIONS } from './digestiveData.js';
import { DigestiveJourneyViewer } from './DigestiveJourneyViewer.js';

const stageEl = document.getElementById('digest-stage');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingFill = document.getElementById('loading-fill');
const loadingText = document.getElementById('loading-text');
const calloutSvg = document.getElementById('callout-svg');
const calloutLabels = document.getElementById('callout-labels');
const journeyCard = document.getElementById('journey-card');

const state = {
  foodId: FOOD_OPTIONS[0].id,
  stageIdx: 0,
  autoPlay: false,
  labelsOn: true,
  ghostBones: true
};

let autoTimer = null;
let viewer = null;

viewer = new DigestiveJourneyViewer({
  container: stageEl,
  onProgress: ({ percent, text }) => {
    if (loadingFill) loadingFill.style.width = `${percent}%`;
    if (loadingText) loadingText.textContent = text;
    if (percent >= 100) {
      setTimeout(() => loadingOverlay?.classList.add('fade-out'), 250);
    }
  },
  onStageTick: () => updateCalloutPositions()
});

function getFood() {
  return FOOD_OPTIONS.find((f) => f.id === state.foodId) || FOOD_OPTIONS[0];
}

function getStage() {
  return DIGESTION_STAGES[state.stageIdx] || DIGESTION_STAGES[0];
}

function stopAutoPlay() {
  state.autoPlay = false;
  clearInterval(autoTimer);
  autoTimer = null;
}

function startAutoPlay() {
  stopAutoPlay();
  state.autoPlay = true;
  if (state.stageIdx === 0) goToStage(1);
  autoTimer = setInterval(() => {
    if (state.stageIdx < DIGESTION_STAGES.length - 1) {
      goToStage(state.stageIdx + 1);
    } else {
      stopAutoPlay();
      renderPanel();
    }
  }, 6500);
}

function goToStage(idx) {
  state.stageIdx = Math.max(0, Math.min(DIGESTION_STAGES.length - 1, idx));
  viewer.setStage(getStage());
  renderPanel();
}

function renderPanel() {
  const food = getFood();
  const stage = getStage();
  const foodNote = stage.id !== 'overview' ? food.notes[stage.id] : null;
  const isLast = state.stageIdx === DIGESTION_STAGES.length - 1;

  journeyCard.innerHTML = `
    <div>
      <div class="section-label">1. Select Food to Digest</div>
      <div class="food-picker-grid">
        ${FOOD_OPTIONS.map(
          (f) => `
          <button class="food-chip ${f.id === food.id ? 'active' : ''}" data-food="${f.id}" type="button">
            ${f.emoji} ${f.name}
          </button>`
        ).join('')}
      </div>
      <div class="food-tagline">${food.emoji} <strong>${food.name}</strong> — ${food.tagline}</div>
    </div>

    <div>
      <div class="section-label" style="margin-bottom:5px;">2. Step-by-Step Digestion Journey</div>
      <div class="stage-pills-grid">
        ${DIGESTION_STAGES.map(
          (st, i) => `
          <button
            class="stage-step-btn ${i === state.stageIdx ? 'active' : i < state.stageIdx ? 'done' : ''}"
            data-step="${i}"
            type="button"
            title="${st.title}"
          >${st.shortTitle}</button>`
        ).join('')}
      </div>
    </div>

    <div class="stage-detail-box">
      <span class="organ-badge">${stage.organTag}</span>
      <h2 class="stage-title">${stage.title}</h2>
      <p class="stage-desc">${stage.summary}</p>
      ${
        foodNote
          ? `<div class="food-note-box"><strong>${food.emoji} For ${food.name}:</strong> ${foodNote}</div>`
          : ''
      }
      <div class="legend-list">
        ${stage.legend
          .map(
            (l) => `<span class="legend-item"><span class="legend-dot" style="background:${l.color};"></span>${l.label}</span>`
          )
          .join('')}
      </div>
    </div>

    <div class="controls-footer">
      <button class="cta-sec" id="btn-prev-stage" type="button" ${state.stageIdx === 0 ? 'disabled' : ''}>← Prev</button>
      <button class="cta-sec" id="btn-auto-play" type="button">${state.autoPlay ? '⏸ Pause' : '▶ Auto Play'}</button>
      <button class="cta-main" id="btn-next-stage" type="button">
        ${state.stageIdx === 0 ? 'Start Digestion →' : isLast ? '🔄 Restart Journey' : 'Next Step →'}
      </button>
    </div>
  `;

  journeyCard.querySelectorAll('[data-food]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.foodId = btn.dataset.food;
      viewer.setFood(getFood());
      if (state.stageIdx === 0) goToStage(1);
      else renderPanel();
    });
  });

  journeyCard.querySelectorAll('[data-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopAutoPlay();
      goToStage(parseInt(btn.dataset.step, 10));
    });
  });

  document.getElementById('btn-prev-stage').addEventListener('click', () => {
    stopAutoPlay();
    goToStage(state.stageIdx - 1);
  });

  document.getElementById('btn-auto-play').addEventListener('click', () => {
    if (state.autoPlay) {
      stopAutoPlay();
      renderPanel();
    } else {
      startAutoPlay();
      renderPanel();
    }
  });

  document.getElementById('btn-next-stage').addEventListener('click', () => {
    stopAutoPlay();
    if (isLast) goToStage(1);
    else goToStage(state.stageIdx + 1);
  });
}

// --- Screen-Space Callouts synced safely around the Journey Card ---
const calloutDomMap = new Map();
function ensureCalloutElements(items) {
  if (calloutDomMap.size > 0) return;
  items.forEach((item) => {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('stroke', 'rgba(15, 23, 42, 0.56)');
    line.setAttribute('stroke-width', '1.5');

    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', '3.5');
    dot.setAttribute('fill', '#0f766e');
    dot.setAttribute('stroke', '#ffffff');
    dot.setAttribute('stroke-width', '1.2');

    calloutSvg.append(line, dot);

    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'callout-pill';
    pill.textContent = item.label;
    pill.addEventListener('click', () => {
      const stageMap = {
        oral: 1,
        salivary: 1,
        pharynx: 1,
        esophagus: 2,
        stomach: 3,
        liver: 4,
        gallbladder: 4,
        duodenum: 5,
        pancreas: 5,
        smallIntestine: 6,
        largeIntestine: 7,
        appendix: 7,
        rectum: 7
      };
      stopAutoPlay();
      goToStage(stageMap[item.id] ?? 0);
    });
    calloutLabels.appendChild(pill);
    calloutDomMap.set(item.id, { pill, line, dot });
  });
}

function updateCalloutPositions() {
  const show = state.labelsOn;
  calloutSvg.classList.toggle('hidden', !show);
  calloutLabels.classList.toggle('hidden', !show);
  if (!show || !viewer) return;

  const projected = viewer.getProjectedCallouts();
  ensureCalloutElements(projected);

  const cardRect = journeyCard?.getBoundingClientRect();
  const topBarRect = document.querySelector('.top-bar')?.getBoundingClientRect();
  const zoomRect = document.querySelector('.zoom-float')?.getBoundingClientRect();
  const isStacked = window.innerWidth <= 700;
  const maxRight = !isStacked && cardRect ? cardRect.left - 12 : window.innerWidth - 10;
  const minTop = (topBarRect ? topBarRect.bottom : 62) + 10;
  const maxBot = isStacked && cardRect
    ? Math.max(minTop + 36, cardRect.top - 12)
    : window.innerHeight - 16;
  const freeCenterX = maxRight * 0.52;

  const visibleItems = [];
  projected.forEach((c) => {
    const dom = calloutDomMap.get(c.id);
    if (!dom) return;
    if (!c.visible || c.sy < minTop - 6 || c.sy > maxBot + 8) {
      dom.pill.classList.add('hidden');
      dom.line.style.display = 'none';
      dom.dot.style.display = 'none';
      return;
    }
    const isLeft = c.sx <= freeCenterX;
    const w = dom.pill.offsetWidth || 84;
    let lx = isLeft ? Math.max(w + 8, c.sx - 56) : Math.min(maxRight - w - 6, c.sx + 56);
    if (isLeft && lx > maxRight - 10) lx = maxRight - 10;
    let ly = Math.min(maxBot, Math.max(minTop, c.sy));
    // Avoid overlapping the +Zoom / -Zoom pills regardless of whether they sit top-left or bottom-left
    if (zoomRect && isLeft && ly + 18 > zoomRect.top && ly - 18 < zoomRect.bottom && lx - w < zoomRect.right + 14) {
      ly = zoomRect.top < minTop + 40
        ? Math.min(maxBot, zoomRect.bottom + 22)
        : Math.max(minTop, zoomRect.top - 22);
    }
    visibleItems.push({ c, dom, isLeft, lx, ly, w });
  });

  const rowGap = window.innerHeight <= 560 ? 20 : 25;
  ['left', 'right'].forEach((side) => {
    const arr = visibleItems.filter((v) => (v.isLeft ? 'left' : 'right') === side).sort((a, b) => a.ly - b.ly);
    const sideMaxBot = side === 'left' && zoomRect && zoomRect.top > minTop + 80
      ? Math.min(maxBot, zoomRect.top - 16)
      : maxBot;
    for (let i = 1; i < arr.length; i++) {
      if (arr[i].ly < arr[i - 1].ly + rowGap) {
        arr[i].ly = Math.min(sideMaxBot, arr[i - 1].ly + rowGap);
      }
    }
    // Reverse pass so items pushed into sideMaxBot stack upward cleanly without piling on top of each other
    for (let i = arr.length - 2; i >= 0; i--) {
      if (arr[i].ly > arr[i + 1].ly - rowGap) {
        arr[i].ly = Math.max(minTop, arr[i + 1].ly - rowGap);
      }
    }
  });

  visibleItems.forEach(({ c, dom, isLeft, lx, ly }) => {
    dom.pill.classList.remove('hidden');
    dom.pill.classList.toggle('left', isLeft);
    dom.pill.style.left = `${lx.toFixed(1)}px`;
    dom.pill.style.top = `${ly.toFixed(1)}px`;
    dom.line.style.display = '';
    dom.line.setAttribute('x1', c.sx.toFixed(1));
    dom.line.setAttribute('y1', c.sy.toFixed(1));
    dom.line.setAttribute('x2', lx.toFixed(1));
    dom.line.setAttribute('y2', ly.toFixed(1));
    dom.dot.style.display = '';
    dom.dot.setAttribute('cx', c.sx.toFixed(1));
    dom.dot.setAttribute('cy', c.sy.toFixed(1));
  });
}

// --- Top Bar & Zoom Listeners ---
document.getElementById('btn-toggle-labels').addEventListener('click', (e) => {
  state.labelsOn = !state.labelsOn;
  e.target.textContent = state.labelsOn ? '🏷️ Hide Labels' : '🏷️ Show Labels';
  e.target.classList.toggle('active', state.labelsOn);
  updateCalloutPositions();
});

document.getElementById('btn-toggle-bones').addEventListener('click', (e) => {
  state.ghostBones = !state.ghostBones;
  viewer.setGhostBones(state.ghostBones);
  e.target.textContent = state.ghostBones ? '🦴 Bones: Translucent' : '🦴 Bones: Solid';
});

document.getElementById('btn-overview').addEventListener('click', () => {
  stopAutoPlay();
  goToStage(0);
});

document.getElementById('btn-zoom-in').addEventListener('click', () => viewer.zoom(0.8));
document.getElementById('btn-zoom-out').addEventListener('click', () => viewer.zoom(1.25));

goToStage(0);
