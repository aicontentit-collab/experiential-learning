import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './style.css';

import { ORGAN_VIEWS } from './digestiveData.js';
import { DigestiveJourneyViewer } from './DigestiveJourneyViewer.js';
import { isLockedPlayerSession } from '../utils/LeaderboardClient.js';

if (isLockedPlayerSession()) {
  const backBtn = document.querySelector('.portal-link-btn');
  if (backBtn) backBtn.remove();
}

const canvas = document.getElementById('digest-canvas');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingFill = document.getElementById('loading-fill');
const loadingText = document.getElementById('loading-text');
const calloutSvg = document.getElementById('callout-svg');
const calloutLabels = document.getElementById('callout-labels');
const organDock = document.getElementById('organ-dock');
const organCaptionPill = document.getElementById('organ-caption-pill');
const btnToggleLabels = document.getElementById('btn-toggle-labels');

const state = {
  activeId: 'all',
  labelsOn: true
};

const viewer = new DigestiveJourneyViewer({
  canvas,
  onProgress: ({ percent, text }) => {
    if (loadingFill) loadingFill.style.width = `${percent}%`;
    if (loadingText) loadingText.textContent = text;
    if (percent >= 100) {
      setTimeout(() => loadingOverlay?.classList.add('fade-out'), 220);
    }
  },
  onStageTick: () => updateCalloutPositions(),
  onSelectOrgan: (partId) => selectOrgan(partId)
});

function renderBottomDock() {
  organDock.innerHTML = ORGAN_VIEWS.map(
    (v) => `
    <button
      class="flow-step-btn ${v.id === state.activeId ? 'active' : ''}"
      data-organ="${v.id}"
      type="button"
    >${v.label}</button>`
  ).join('');

  organDock.querySelectorAll('[data-organ]').forEach((btn) => {
    btn.addEventListener('click', () => selectOrgan(btn.dataset.organ));
  });
}

function updateCaption() {
  const view = ORGAN_VIEWS.find((v) => v.id === state.activeId) || ORGAN_VIEWS[0];
  organCaptionPill.innerHTML = `<strong>${view.title}</strong><span>${view.description}</span>`;
}

function selectOrgan(id) {
  const view = ORGAN_VIEWS.find((v) => v.id === id) || ORGAN_VIEWS[0];
  state.activeId = view.id;
  viewer.focusOrgan(view);
  renderBottomDock();
  updateCaption();
  calloutDomMap.forEach((dom, key) => {
    dom.pill.classList.toggle('active', key === state.activeId);
  });
}

// Projected Screen-Space Callouts matching Eye Explorer style
const calloutDomMap = new Map();
function ensureCalloutElements(items) {
  if (calloutDomMap.size > 0) return;
  items.forEach((item) => {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('stroke', 'rgba(15, 118, 110, 0.55)');
    line.setAttribute('stroke-width', '1.6');

    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', '4');
    dot.setAttribute('fill', '#0f766e');
    dot.setAttribute('stroke', '#ffffff');
    dot.setAttribute('stroke-width', '1.5');

    calloutSvg.append(line, dot);

    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'organ-label-pill';
    pill.textContent = item.label;
    pill.addEventListener('click', () => selectOrgan(item.id));
    calloutLabels.appendChild(pill);
    calloutDomMap.set(item.id, { pill, line, dot });
  });
}

function updateCalloutPositions() {
  const show = state.labelsOn;
  calloutSvg.classList.toggle('hidden', !show);
  calloutLabels.classList.toggle('hidden', !show);
  if (!show) return;

  const projected = viewer.getProjectedCallouts();
  ensureCalloutElements(projected);

  const w = window.innerWidth;
  const h = window.innerHeight;
  const centerX = w * 0.5;
  const minTop = 76;
  const maxBot = h - 122;

  const visibleItems = [];
  projected.forEach((c) => {
    const dom = calloutDomMap.get(c.id);
    if (!dom) return;
    if (!c.visible || c.sy < 45 || c.sy > h - 85) {
      dom.pill.classList.add('hidden');
      dom.line.style.display = 'none';
      dom.dot.style.display = 'none';
      return;
    }
    const isLeft = c.sx <= centerX;
    const pillW = dom.pill.offsetWidth || 96;
    const lx = isLeft ? Math.max(pillW + 12, c.sx - 85) : Math.min(w - pillW - 12, c.sx + 85);
    visibleItems.push({ c, dom, isLeft, lx, ly: Math.min(maxBot, Math.max(minTop, c.sy)) });
  });

  // De-overlap pills cleanly on left and right sides
  ['left', 'right'].forEach((side) => {
    const arr = visibleItems.filter((v) => (v.isLeft ? 'left' : 'right') === side).sort((a, b) => a.ly - b.ly);
    for (let i = 1; i < arr.length; i++) {
      if (arr[i].ly < arr[i - 1].ly + 30) {
        arr[i].ly = Math.min(maxBot, arr[i - 1].ly + 30);
      }
    }
  });

  visibleItems.forEach(({ c, dom, isLeft, lx, ly }) => {
    dom.pill.classList.remove('hidden');
    dom.pill.classList.toggle('left', isLeft);
    dom.pill.classList.toggle('active', c.id === state.activeId);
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

btnToggleLabels.addEventListener('click', () => {
  state.labelsOn = !state.labelsOn;
  btnToggleLabels.textContent = state.labelsOn ? '🏷️ Labels: ON' : '🏷️ Labels: OFF';
  btnToggleLabels.classList.toggle('active', state.labelsOn);
  updateCalloutPositions();
});

document.getElementById('btn-reset').addEventListener('click', () => {
  selectOrgan('all');
});

renderBottomDock();
updateCaption();
