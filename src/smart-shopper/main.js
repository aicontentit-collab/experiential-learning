import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './smartShopper.css';

import {
  AISLES,
  FOODS,
  LEVELS,
  NUTRIENT_GUIDE,
  BADGE_DEFS,
  evaluateBasket
} from './foodCatalog.js';
import { Supermarket3D } from './Supermarket3D.js';
import { soundFX } from '../utils/SoundFX.js';
import { getLogicalPointerPos } from '../utils/mobileOrientation.js';

const STORAGE_KEY = 'smart_food_shopper_progress_v1';

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlockedLevel: 1, starsByLevel: {}, badges: [] };
    const p = JSON.parse(raw);
    return {
      unlockedLevel: p.unlockedLevel || 1,
      starsByLevel: p.starsByLevel || {},
      badges: Array.isArray(p.badges) ? p.badges : []
    };
  } catch {
    return { unlockedLevel: 1, starsByLevel: {}, badges: [] };
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
  } catch {
    // ignore
  }
}

const state = {
  progress: loadProgress(),
  levelIdx: 0,
  stage: 'shop', // 'shop' | 'meals' | 'digest' | 'report'
  activeDrawer: null, // null | 'aisle:<id>' | 'cart'
  cart: {}, // { foodId: qty }
  compareQueue: [], // up to 2 foodIds
  usedCompare: false,
  selectedPlateId: 'breakfast',
  plateAssignments: {}, // { plateId: [foodId, ...] }
  activeNutrientId: 'all',
  activeOrganIdx: -1,
  labelsVisible: true,
  voiceOn: false,
  soundOn: true
};

const canvas = document.getElementById('shopper-canvas');
const world = new Supermarket3D(canvas);

function getLevel() {
  return LEVELS[state.levelIdx];
}

function getCartTotals() {
  let count = 0;
  let spent = 0;
  Object.entries(state.cart).forEach(([fid, qty]) => {
    const food = FOODS.find((f) => f.id === fid);
    if (!food || qty <= 0) return;
    count += qty;
    spent += food.price * qty;
  });
  return { count, spent, left: getLevel().budget - spent };
}

function speakText(text) {
  if (!state.voiceOn || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.02;
    u.pitch = 1.05;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast-banner');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

// --- Level Initialization ---
function startLevel(idx) {
  state.levelIdx = idx;
  const lvl = getLevel();
  state.stage = 'shop';
  state.activeDrawer = null;
  state.cart = {};
  state.compareQueue = [];
  state.usedCompare = false;
  state.selectedPlateId = lvl.plates[0].id;
  state.plateAssignments = {};
  lvl.plates.forEach((p) => {
    state.plateAssignments[p.id] = [];
  });
  state.activeNutrientId = 'all';
  state.activeOrganIdx = -1;

  world.syncCartItems(state.cart);
  world.setStage('shop');
  document.getElementById('shopper-app').className = 'stage-shop';
  world.resetOrbitDrag();
  closeModal();
  renderAll();
  speakText(`Welcome to Level ${lvl.id}, ${lvl.name}. Your budget is ${lvl.budget} rupees.`);
}

// --- Cart & Pantry Helpers ---
function addFoodToCart(foodId) {
  const food = FOODS.find((f) => f.id === foodId);
  if (!food) return;
  const { left } = getCartTotals();
  if (food.price > left) {
    soundFX.errorBuzz();
    showToast(`Budget limit! ${food.name} costs ₹${food.price}, and you have ₹${left} left.`);
    return;
  }
  state.cart[foodId] = (state.cart[foodId] || 0) + 1;
  soundFX.tick(680);
  world.launchFoodToCart(food);
  world.syncCartItems(state.cart);
  renderAll();
}

function removeFoodFromCart(foodId) {
  if (!state.cart[foodId]) return;
  state.cart[foodId] -= 1;
  if (state.cart[foodId] <= 0) delete state.cart[foodId];
  // Also trim any extra assignments on plates if cart count dropped below assigned count
  syncPlatesToCartLimit();
  soundFX.tick(500);
  world.syncCartItems(state.cart);
  renderAll();
}

function syncPlatesToCartLimit() {
  const placedCount = {};
  const lvl = getLevel();
  lvl.plates.forEach((p) => {
    const next = [];
    (state.plateAssignments[p.id] || []).forEach((fid) => {
      const used = placedCount[fid] || 0;
      const owned = state.cart[fid] || 0;
      if (used < owned) {
        next.push(fid);
        placedCount[fid] = used + 1;
      }
    });
    state.plateAssignments[p.id] = next;
  });
}

function getUnassignedPantry() {
  const used = {};
  Object.values(state.plateAssignments).forEach((arr) => {
    arr.forEach((fid) => {
      used[fid] = (used[fid] || 0) + 1;
    });
  });
  const list = [];
  Object.entries(state.cart).forEach(([fid, qty]) => {
    const food = FOODS.find((f) => f.id === fid);
    if (!food) return;
    const rem = qty - (used[fid] || 0);
    for (let i = 0; i < rem; i++) list.push(food);
  });
  return list;
}

function assignFoodToPlate(foodId, plateId) {
  if (!state.plateAssignments[plateId]) state.plateAssignments[plateId] = [];
  state.plateAssignments[plateId].push(foodId);
  soundFX.tick(660);
  world.rebuildDiningPlates(getLevel().plates, state.plateAssignments);
  renderAll();
}

function unassignFoodFromPlate(plateId, idxInPlate) {
  const arr = state.plateAssignments[plateId];
  if (!arr || idxInPlate < 0 || idxInPlate >= arr.length) return;
  arr.splice(idxInPlate, 1);
  soundFX.tick(500);
  world.rebuildDiningPlates(getLevel().plates, state.plateAssignments);
  renderAll();
}

// --- Stage Switcher ---
function setStage(stage) {
  const { count } = getCartTotals();
  if (stage !== 'shop' && count === 0) {
    soundFX.errorBuzz();
    showToast('Add at least 1 item to your cart before leaving the supermarket!');
    return;
  }

  state.stage = stage;
  document.getElementById('shopper-app').className = `stage-${stage}`;
  soundFX.tick(600);
  world.resetOrbitDrag();

  if (stage === 'meals') {
    world.rebuildDiningPlates(getLevel().plates, state.plateAssignments);
  } else if (stage === 'digest') {
    state.activeOrganIdx = -1;
    const nut = NUTRIENT_GUIDE.find((n) => n.id === state.activeNutrientId) || NUTRIENT_GUIDE[0];
    world.setDigestiveHighlight(nut.color, state.activeOrganIdx);
  }

  world.setStage(stage);
  const showCallouts = stage === 'digest' && state.labelsVisible;
  document.getElementById('digest-callout-svg')?.classList.toggle('hidden', !showCallouts);
  document.getElementById('digest-callout-labels')?.classList.toggle('hidden', !showCallouts);
  if (stage === 'digest') buildDigestCalloutLabels();
  renderAll();
}

// --- HUD & Renderers ---
function renderAll() {
  renderTopHud();
  renderStageOverlay();
  renderBottomDock();
}

function renderTopHud() {
  const lvl = getLevel();
  const { count, spent, left } = getCartTotals();

  document.getElementById('btn-level-home').textContent = `Lv.${lvl.id} · ${lvl.name}`;
  document.getElementById('budget-left').textContent = `₹${left} left`;
  document.getElementById('budget-spent').textContent = `Spent ₹${spent} / ₹${lvl.budget}`;

  const pct = Math.min(100, Math.round((spent / lvl.budget) * 100));
  document.getElementById('budget-bar-fill').style.width = `${pct}%`;
  document.getElementById('budget-pill').classList.toggle('near-cap', left <= 20 && left > 0);

  document.getElementById('cart-count-badge').textContent = count;

  const order = ['shop', 'meals', 'digest', 'report'];
  const curIdx = order.indexOf(state.stage);
  document.querySelectorAll('#stage-stepper .step-dot').forEach((btn) => {
    const idx = order.indexOf(btn.dataset.stage);
    btn.classList.toggle('active', btn.dataset.stage === state.stage);
    btn.classList.toggle('done', idx < curIdx);
  });
}

function renderBottomDock() {
  const dock = document.getElementById('bottom-dock-bar');
  if (state.stage !== 'shop') {
    dock.classList.add('hidden');
    return;
  }
  dock.classList.remove('hidden');

  const { count } = getCartTotals();
  const activeAisleId = state.activeDrawer?.startsWith('aisle:') ? state.activeDrawer.split(':')[1] : null;

  dock.innerHTML = `
    <div class="aisle-chips">
      ${AISLES.map(
        (a) =>
          `<button class="aisle-chip ${activeAisleId === a.id ? 'active' : ''}" data-aisle="${a.id}" type="button">${a.icon} ${a.name}</button>`
      ).join('')}
      <button class="aisle-chip ${!activeAisleId && state.activeDrawer !== 'cart' ? 'active' : ''}" id="btn-overview" type="button">🗺️ Overview</button>
    </div>
    <button class="cta-main" id="btn-go-meals" type="button" ${count === 0 ? 'disabled' : ''}>
      🍽️ Build Meals (${count}) →
    </button>
  `;

  dock.querySelectorAll('[data-aisle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.aisle;
      soundFX.tick(620);
      state.activeDrawer = `aisle:${id}`;
      world.resetOrbitDrag();
      world.focusAisle(id);
      renderAll();
    });
  });

  document.getElementById('btn-overview').addEventListener('click', () => {
    soundFX.tick(540);
    state.activeDrawer = null;
    world.resetOrbitDrag();
    world.focusOverview();
    renderAll();
  });

  document.getElementById('btn-go-meals').addEventListener('click', () => {
    setStage('meals');
  });
}

function renderStageOverlay() {
  const overlay = document.getElementById('stage-overlay');
  if (state.stage === 'shop') renderShopOverlay(overlay);
  else if (state.stage === 'meals') renderMealsOverlay(overlay);
  else if (state.stage === 'digest') renderDigestOverlay(overlay);
  else renderReportOverlay(overlay);
}

function renderNutrientMeter(label, val) {
  return `
    <span>${label}
      <span class="dot-meter">
        ${[1, 2, 3].map((n) => `<i class="dot-pip ${val >= n ? 'on' : ''}"></i>`).join('')}
      </span>
    </span>
  `;
}

function renderShopOverlay(overlay) {
  const { left } = getCartTotals();
  let drawerHtml = '';

  if (state.activeDrawer === 'cart') {
    const entries = Object.entries(state.cart).filter(([, q]) => q > 0);
    drawerHtml = `
      <aside class="cream-panel shop-drawer">
        <div class="drawer-header" style="background: var(--coral);">
          <h2>Your Shopping Cart</h2>
          <button class="drawer-close" id="btn-close-drawer" type="button">✕</button>
        </div>
        <div class="drawer-scroll">
          ${
            entries.length === 0
              ? '<div class="food-card"><p class="food-blurb">Your cart is empty! Tap any colorful aisle below or in the 3D store to start shopping.</p></div>'
              : entries
                  .map(([fid, qty]) => {
                    const f = FOODS.find((x) => x.id === fid);
                    const canAdd = f.price <= left;
                    return `
                      <div class="food-card">
                        <div class="food-card-top">
                          <div class="food-name-row">
                            <span class="food-emoji">${f.emoji}</span>
                            <div>
                              <strong style="font-size:13.5px;">${f.name}</strong>
                              <div style="font-size:11px; color:var(--ink-muted);">₹${f.price} each · Subtotal ₹${f.price * qty}</div>
                            </div>
                          </div>
                          <div class="qty-stepper">
                            <button class="qty-btn" data-dec="${f.id}" type="button">−</button>
                            <strong>${qty}</strong>
                            <button class="qty-btn" data-inc="${f.id}" type="button" ${canAdd ? '' : 'disabled'}>+</button>
                          </div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </aside>
    `;
  } else if (state.activeDrawer?.startsWith('aisle:')) {
    const aisleId = state.activeDrawer.split(':')[1];
    const aisle = AISLES.find((a) => a.id === aisleId);
    const items = FOODS.filter((f) => f.aisle === aisleId);

    drawerHtml = `
      <aside class="cream-panel shop-drawer">
        <div class="drawer-header" style="background: ${aisle.color};">
          <h2>${aisle.icon} ${aisle.fullName}</h2>
          <button class="drawer-close" id="btn-close-drawer" type="button">✕</button>
        </div>
        <div class="drawer-scroll">
          ${items
            .map((f) => {
              const qty = state.cart[f.id] || 0;
              const isCompared = state.compareQueue.includes(f.id);
              const canAdd = f.price <= left;
              return `
                <div class="food-card">
                  <div class="food-card-top">
                    <div class="food-name-row">
                      <span class="food-emoji">${f.emoji}</span>
                      <div>
                        <strong style="font-size:13.5px;">${f.name}</strong>
                        <div style="font-size:11px; color:var(--ink-muted);">${f.serving}</div>
                      </div>
                    </div>
                    <span class="food-price-tag">${f.price === 0 ? 'FREE (₹0)' : `₹${f.price}`}</span>
                  </div>
                  <div class="nutrient-dots-grid">
                    ${renderNutrientMeter('⚡ Carbs', f.nutrients.carbs)}
                    ${renderNutrientMeter('💪 Prot', f.nutrients.protein)}
                    ${renderNutrientMeter('🔥 Fats', f.nutrients.fats)}
                    ${renderNutrientMeter('✨ Vit', f.nutrients.vitamins)}
                    ${renderNutrientMeter('🌿 Fibre', f.nutrients.fibre)}
                    ${renderNutrientMeter('💧 H₂O', f.nutrients.water)}
                  </div>
                  <p class="food-blurb">${f.blurb}</p>
                  <div class="food-actions">
                    <button class="compare-btn ${isCompared ? 'active' : ''}" data-cmp="${f.id}" type="button">
                      ⚖️ ${isCompared ? 'Comparing' : 'Compare'}
                    </button>
                    ${
                      qty === 0
                        ? `<button class="qty-btn primary" data-inc="${f.id}" type="button" ${canAdd ? '' : 'disabled'}>+ Add</button>`
                        : `<div class="qty-stepper">
                            <button class="qty-btn" data-dec="${f.id}" type="button">−</button>
                            <strong>${qty}</strong>
                            <button class="qty-btn" data-inc="${f.id}" type="button" ${canAdd ? '' : 'disabled'}>+</button>
                          </div>`
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </aside>
    `;
  }

  overlay.innerHTML = `
    <div class="drag-tip-pill">👆 Drag 360° to look around · Scroll to zoom · Click any shelf</div>
    ${drawerHtml}
  `;

  document.getElementById('btn-close-drawer')?.addEventListener('click', () => {
    soundFX.tick(520);
    state.activeDrawer = null;
    world.focusOverview();
    renderAll();
  });

  overlay.querySelectorAll('[data-inc]').forEach((btn) => {
    btn.addEventListener('click', () => addFoodToCart(btn.dataset.inc));
  });

  overlay.querySelectorAll('[data-dec]').forEach((btn) => {
    btn.addEventListener('click', () => removeFoodFromCart(btn.dataset.dec));
  });

  overlay.querySelectorAll('[data-cmp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fid = btn.dataset.cmp;
      soundFX.tick(640);
      if (state.compareQueue.includes(fid)) {
        state.compareQueue = state.compareQueue.filter((x) => x !== fid);
      } else {
        state.compareQueue.push(fid);
        if (state.compareQueue.length === 2) {
          state.usedCompare = true;
          openCompareModal(state.compareQueue[0], state.compareQueue[1]);
          state.compareQueue = [];
        } else {
          showToast('Select 1 more item to compare side-by-side!');
        }
      }
      renderStageOverlay();
    });
  });
}

function renderMealsOverlay(overlay) {
  const lvl = getLevel();
  const pantry = getUnassignedPantry();
  const emptyCount = lvl.plates.filter((p) => (state.plateAssignments[p.id] || []).length === 0).length;

  overlay.innerHTML = `
    <section class="cream-panel meals-dock">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <strong style="font-size:15px;">2. Build Meals on the Dining Table</strong>
          <span style="font-size:12px; color:var(--ink-muted); margin-left:8px;">Click a plate, then tap pantry items to serve them in 3D!</span>
        </div>
        ${
          pantry.length > 0
            ? `<button class="aisle-chip" id="btn-auto-plate" type="button">✨ Auto-Serve Remaining (${pantry.length})</button>`
            : ''
        }
      </div>

      <div class="meals-columns">
        <div class="plates-grid">
          ${lvl.plates
            .map((p) => {
              const items = (state.plateAssignments[p.id] || []).map((fid) => FOODS.find((f) => f.id === fid)).filter(Boolean);
              const isSelected = state.selectedPlateId === p.id;
              return `
                <div class="plate-box ${isSelected ? 'selected' : ''}" data-plate="${p.id}">
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <strong style="font-size:13px;">${p.icon} ${p.title}</strong>
                    <span style="font-size:10.5px; color:var(--forest-dark); font-weight:800;">${items.length} item${items.length === 1 ? '' : 's'}</span>
                  </div>
                  <div style="font-size:11px; color:var(--ink-muted);">${p.hint}</div>
                  <div class="plate-items-wrap">
                    ${
                      items.length === 0
                        ? '<span style="font-size:11px; color:#94a3b8;">Tap pantry item to add...</span>'
                        : items
                            .map(
                              (it, idx) =>
                                `<button class="mini-food-pill" data-unassign="${p.id}:${idx}" type="button" title="Remove from plate">${it.emoji} ${it.name} ✕</button>`
                            )
                            .join('')
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="pantry-box">
          <strong style="font-size:12.5px;">🧺 Purchased Pantry (${pantry.length} left to serve)</strong>
          <div class="pantry-items">
            ${
              pantry.length === 0
                ? '<span style="font-size:12px; color:var(--forest-dark); font-weight:800;">♻️ Zero food waste! Every item is served on a plate.</span>'
                : pantry
                    .map(
                      (f) =>
                        `<button class="pantry-chip" data-serve="${f.id}" type="button">+ ${f.emoji} ${f.name}</button>`
                    )
                    .join('')
            }
          </div>
        </div>
      </div>

      <div class="panel-footer">
        <button class="cta-secondary" id="btn-back-shop" type="button">← Back to Shop</button>
        <span style="font-size:12px; font-weight:800; color:${emptyCount === 0 ? 'var(--forest-dark)' : 'var(--amber)'};">
          ${emptyCount === 0 ? 'All plates served ✓' : `${emptyCount} plate(s) still empty`}
        </span>
        <button class="cta-main" id="btn-go-digest" type="button" ${emptyCount > 0 ? 'disabled' : ''}>
          🧬 Meet Digestive System →
        </button>
      </div>
    </section>
  `;

  overlay.querySelectorAll('[data-plate]').forEach((box) => {
    box.addEventListener('click', (e) => {
      if (e.target.closest('[data-unassign]')) return;
      soundFX.tick(580);
      state.selectedPlateId = box.dataset.plate;
      renderStageOverlay();
    });
  });

  overlay.querySelectorAll('[data-serve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      assignFoodToPlate(btn.dataset.serve, state.selectedPlateId);
    });
  });

  overlay.querySelectorAll('[data-unassign]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const [pid, idx] = btn.dataset.unassign.split(':');
      unassignFoodFromPlate(pid, parseInt(idx, 10));
    });
  });

  document.getElementById('btn-auto-plate')?.addEventListener('click', () => {
    const rem = getUnassignedPantry();
    rem.forEach((f, i) => {
      const targetPlate = lvl.plates[i % lvl.plates.length].id;
      state.plateAssignments[targetPlate].push(f.id);
    });
    soundFX.chimeSuccess();
    world.rebuildDiningPlates(lvl.plates, state.plateAssignments);
    renderAll();
  });

  document.getElementById('btn-back-shop').addEventListener('click', () => setStage('shop'));
  document.getElementById('btn-go-digest').addEventListener('click', () => setStage('digest'));
}

function renderDigestOverlay(overlay) {
  const nut = NUTRIENT_GUIDE.find((n) => n.id === state.activeNutrientId) || NUTRIENT_GUIDE[0];
  const steps = [
    { idx: 0, title: '1. Mouth', text: nut.mouth },
    { idx: 1, title: '2. Esophagus (Food Pipe)', text: nut.esophagus },
    { idx: 2, title: '3. Stomach', text: nut.stomach },
    { idx: 3, title: '4. Liver', text: nut.liver },
    { idx: 4, title: '5. Pancreas', text: nut.pancreas },
    { idx: 5, title: '6. Small Intestine (Absorption)', text: nut.smallIntestine },
    { idx: 6, title: '7. Large Intestine (Water & Fibre)', text: nut.largeIntestine }
  ];

  overlay.innerHTML = `
    <section class="cream-panel digest-panel">
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <h2 style="font-size:17px; font-weight:900;">🧬 3D Human Digestive System</h2>
          <div style="display:flex; gap:5px; flex-shrink:0;">
            <button class="hud-pill" id="btn-reset-digest-cam" type="button" style="padding:4px 9px; font-size:11px;">
              👁️ Full View
            </button>
            <button class="hud-pill" id="btn-toggle-labels" type="button" style="padding:4px 10px; font-size:11px;">
              ${state.labelsVisible ? '🏷️ Hide Labels' : '🏷️ Show Labels'}
            </button>
          </div>
        </div>
        <p style="font-size:12px; color:var(--ink-muted); margin-top:3px;">
          Drag to rotate the 3D organs or tap any <strong>part</strong> below to zoom &amp; trace nutrients!
        </p>
      </div>

      <div class="nutrient-pills-wrap">
        ${NUTRIENT_GUIDE.map(
          (n) =>
            `<button class="nut-pill ${n.id === state.activeNutrientId ? 'active' : ''}" data-nut="${n.id}" type="button">${n.icon} ${n.name}</button>`
        ).join('')}
      </div>

      <div class="organ-steps-list">
        ${steps
          .map(
            (s) => `
            <div class="organ-step-card ${state.activeOrganIdx === s.idx ? 'active' : ''}" data-organ="${s.idx}">
              <strong style="font-size:12.5px; color:var(--forest-dark);">${s.title}</strong>
              <p style="font-size:11.5px; color:var(--ink-muted); margin-top:2px; line-height:1.38;">${s.text}</p>
            </div>
          `
          )
          .join('')}
      </div>

      <div class="panel-footer">
        <button class="cta-secondary" id="btn-back-meals" type="button">← Edit Meals</button>
        <button class="cta-main" id="btn-go-report" type="button">📊 Evaluate My Basket →</button>
      </div>
    </section>
  `;

  overlay.querySelectorAll('[data-nut]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeNutrientId = btn.dataset.nut;
      const chosen = NUTRIENT_GUIDE.find((n) => n.id === state.activeNutrientId);
      soundFX.tick(660);
      world.setDigestiveHighlight(chosen.color, state.activeOrganIdx);
      speakText(`${chosen.name}. ${chosen.smallIntestine}`);
      renderStageOverlay();
    });
  });

  overlay.querySelectorAll('[data-organ]').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = parseInt(card.dataset.organ, 10);
      state.activeOrganIdx = state.activeOrganIdx === idx ? -1 : idx;
      soundFX.tick(720);
      world.setDigestiveHighlight(nut.color, state.activeOrganIdx);
      renderStageOverlay();
    });
  });

  document.getElementById('btn-reset-digest-cam')?.addEventListener('click', () => {
    state.activeOrganIdx = -1;
    soundFX.tick(620);
    world.setDigestiveHighlight(nut.color, -1);
    renderStageOverlay();
  });

  document.getElementById('btn-toggle-labels')?.addEventListener('click', () => {
    state.labelsVisible = !state.labelsVisible;
    soundFX.tick(620);
    const show = state.stage === 'digest' && state.labelsVisible;
    document.getElementById('digest-callout-svg')?.classList.toggle('hidden', !show);
    document.getElementById('digest-callout-labels')?.classList.toggle('hidden', !show);
    renderStageOverlay();
  });

  document.getElementById('btn-back-meals').addEventListener('click', () => setStage('meals'));
  document.getElementById('btn-go-report').addEventListener('click', () => {
    soundFX.chimeSuccess();
    setStage('report');
  });
}

function renderReportOverlay(overlay) {
  const lvl = getLevel();
  const report = evaluateBasket(lvl, state.cart, state.plateAssignments, state.usedCompare);
  const { spent, count, left } = getCartTotals();
  const budgetLeft = Math.max(0, left);
  const filledPlates = lvl.plates.filter((p) => (state.plateAssignments[p.id] || []).length > 0).length;

  // Save best stars & unlock next level
  const prevStars = state.progress.starsByLevel[lvl.id] || 0;
  if (report.stars > prevStars) state.progress.starsByLevel[lvl.id] = report.stars;
  if (lvl.id >= state.progress.unlockedLevel && lvl.id < LEVELS.length) {
    state.progress.unlockedLevel = lvl.id + 1;
  }
  report.earnedBadges.forEach((b) => {
    if (!state.progress.badges.includes(b)) state.progress.badges.push(b);
  });
  saveProgress();

  const starsStr = '★'.repeat(report.stars) + '☆'.repeat(3 - report.stars);
  const nextLevel = LEVELS[state.levelIdx + 1];
  const rankLabel =
    report.stars === 3 ? 'Smart Nutrition Champion!' : report.stars === 2 ? 'Balanced Food Explorer' : 'Growing Smart Shopper';
  const circumference = 2 * Math.PI * 26;
  const dashOffset = circumference * (1 - report.totalScore / 100);

  overlay.innerHTML = `
    <section class="cream-panel report-shell">
      <div class="report-hero">
        <div class="report-hero-left">
          <div class="report-trophy-badge">${report.stars === 3 ? '🏆' : report.stars === 2 ? '🌟' : '🥗'}</div>
          <div>
            <span class="report-rank-pill">Level ${lvl.id} · ${lvl.name}</span>
            <h2 style="font-size:21px; font-weight:900; color:var(--ink);">${rankLabel}</h2>
            <p style="font-size:12px; color:var(--ink-muted); font-weight:700;">Nutrition, Meal Planning &amp; Budget Summary</p>
          </div>
        </div>

        <div class="report-score-cluster">
          <div style="text-align:right;">
            <div style="font-size:24px; color:#f59e0b; letter-spacing:2px;">${starsStr}</div>
            <span style="font-size:11px; font-weight:800; color:var(--ink-muted);">${report.earnedBadges.length} Badges Unlocked</span>
          </div>
          <div class="score-ring-wrap">
            <svg width="68" height="68" viewBox="0 0 68 68">
              <circle cx="34" cy="34" r="26" fill="none" stroke="#e2e8f0" stroke-width="6.5" />
              <circle
                cx="34"
                cy="34"
                r="26"
                fill="none"
                stroke="#1b7a53"
                stroke-width="6.5"
                stroke-linecap="round"
                stroke-dasharray="${circumference.toFixed(1)}"
                stroke-dashoffset="${dashOffset.toFixed(1)}"
              />
            </svg>
            <div class="score-ring-val">
              <strong>${report.totalScore}</strong>
              <span>/ 100</span>
            </div>
          </div>
        </div>
      </div>

      <div class="report-stats-strip">
        <div class="stat-chip-card">
          <div class="stat-chip-icon">💰</div>
          <div><strong>₹${spent} / ₹${lvl.budget}</strong><span>₹${budgetLeft} budget remaining</span></div>
        </div>
        <div class="stat-chip-card">
          <div class="stat-chip-icon">🛒</div>
          <div><strong>${count} Food Items</strong><span>Smart basket total</span></div>
        </div>
        <div class="stat-chip-card">
          <div class="stat-chip-icon">🍽️</div>
          <div><strong>${filledPlates} / ${lvl.plates.length} Plates</strong><span>Meals balanced &amp; plated</span></div>
        </div>
        <div class="stat-chip-card">
          <div class="stat-chip-icon">🏅</div>
          <div><strong>${report.earnedBadges.length} / ${BADGE_DEFS.length} Badges</strong><span>Achievements earned</span></div>
        </div>
      </div>

      <div class="report-grid">
        <div class="report-card-section">
          <h3 style="font-size:13.5px; font-weight:900; margin-bottom:10px; color:var(--forest-dark);">📊 Performance Breakdown</h3>
          ${report.metrics
            .map((m) => {
              const tone = m.pct >= 80 ? '' : m.pct >= 50 ? 'mid' : 'low';
              return `
              <div class="score-bar-item">
                <div class="score-bar-top">
                  <span>${m.label}</span>
                  <span>${m.note} (${m.pct}%)</span>
                </div>
                <div class="score-track"><div class="score-fill ${tone}" style="width:${m.pct}%"></div></div>
              </div>
            `;
            })
            .join('')}
        </div>

        <div style="display:flex; flex-direction:column; gap:10px;">
          <div class="report-card-section">
            <h3 style="font-size:13.5px; font-weight:900; margin-bottom:7px; color:var(--forest-dark);">💡 Personalised Takeaways</h3>
            <div class="feedback-list">
              ${report.feedback.map((fb) => `<div class="feedback-card">${fb}</div>`).join('')}
            </div>
          </div>

          <div class="report-card-section">
            <h3 style="font-size:13.5px; font-weight:900; margin-bottom:7px; color:var(--forest-dark);">🏅 Badges (${report.earnedBadges.length}/${BADGE_DEFS.length})</h3>
            <div class="badges-grid">
              ${BADGE_DEFS.map((b) => {
                const got = report.earnedBadges.includes(b.id);
                return `<div class="badge-tile ${got ? '' : 'locked'}"><strong>${b.icon} ${b.name}</strong><div style="font-size:10px;color:var(--ink-muted);">${b.desc}</div></div>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="panel-footer">
        <button class="cta-secondary" id="btn-improve-shop" type="button">🛒 Improve in Supermarket</button>
        <div style="display:flex; gap:8px;">
          <button class="cta-secondary" id="btn-retry-lvl" type="button">🔄 Retry Level</button>
          ${
            nextLevel
              ? `<button class="cta-main" id="btn-next-lvl" type="button">🚀 Next: Level ${nextLevel.id} (${nextLevel.name}) →</button>`
              : `<button class="cta-main" id="btn-all-done" type="button">🏆 All Challenges Complete! Replay Lv.1</button>`
          }
        </div>
      </div>
    </section>
  `;

  document.getElementById('btn-improve-shop').addEventListener('click', () => setStage('shop'));
  document.getElementById('btn-retry-lvl').addEventListener('click', () => startLevel(state.levelIdx));
  document.getElementById('btn-next-lvl')?.addEventListener('click', () => startLevel(state.levelIdx + 1));
  document.getElementById('btn-all-done')?.addEventListener('click', () => startLevel(0));
}

// --- Modals: Welcome / Level Select & Compare 2 Foods ---
function openModal(html) {
  const backdrop = document.getElementById('modal-backdrop');
  const card = document.getElementById('modal-card');
  card.innerHTML = html;
  backdrop.classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden');
}

function openWelcomeModal() {
  openModal(`
    <div style="text-align:center; display:flex; flex-direction:column; gap:8px; align-items:center;">
      <span style="background:var(--coral); color:#fff; padding:4px 12px; border-radius:999px; font-size:11px; font-weight:900;">🛒 SUPERMARKET ADVENTURE • GRADES 4–5</span>
      <h1 style="font-size:28px; font-weight:900; color:var(--forest-dark);">The Smart Food Shopper</h1>
      <p style="font-size:13.5px; color:var(--ink-muted); max-width:460px;">
        Explore a 3D supermarket, manage your ₹ budget, build tasty meals, and watch nutrients travel through your digestive system!
      </p>
    </div>

    <div class="levels-list-grid">
      ${LEVELS.map((lvl, idx) => {
        const unlocked = lvl.id <= state.progress.unlockedLevel;
        const stars = state.progress.starsByLevel[lvl.id] || 0;
        const starsStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        return `
          <div class="level-card ${idx === state.levelIdx ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-pick-lvl="${idx}">
            <div>
              <span style="background:var(--forest);color:#fff;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:800;">Level ${lvl.id}</span>
              <strong style="display:block; font-size:15px; margin-top:4px;">${lvl.name}</strong>
              <span style="font-size:12px; color:var(--ink-muted);">${lvl.tagline} · ${unlocked ? starsStr : '🔒 Complete previous level'}</span>
            </div>
            <strong style="font-size:18px; color:var(--coral);">₹${lvl.budget}</strong>
          </div>
        `;
      }).join('')}
    </div>

    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:4px;">
      <span style="background:var(--amber-soft); padding:6px 12px; border-radius:999px; font-size:12px; font-weight:800; color:#92400e;">
        🏅 ${state.progress.badges.length} / ${BADGE_DEFS.length} Badges Unlocked
      </span>
      <button class="cta-main" id="btn-modal-start" type="button" style="font-size:14.5px; padding:11px 24px;">
        🛍️ Start Shopping (₹${getLevel().budget})
      </button>
    </div>
  `);

  document.querySelectorAll('[data-pick-lvl]').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = parseInt(card.dataset.pickLvl, 10);
      if (LEVELS[idx].id > state.progress.unlockedLevel) {
        soundFX.errorBuzz();
        return;
      }
      soundFX.tick(640);
      state.levelIdx = idx;
      openWelcomeModal();
    });
  });

  document.getElementById('btn-modal-start').addEventListener('click', () => {
    soundFX.chimeSuccess();
    startLevel(state.levelIdx);
  });
}

function openCompareModal(idA, idB) {
  const a = FOODS.find((f) => f.id === idA);
  const b = FOODS.find((f) => f.id === idB);
  if (!a || !b) return;
  const { left } = getCartTotals();

  const keys = [
    ['⚡ Carbs', 'carbs'],
    ['💪 Protein', 'protein'],
    ['🔥 Fats', 'fats'],
    ['✨ Vitamins', 'vitamins'],
    ['🌿 Fibre', 'fibre'],
    ['💧 Water', 'water']
  ];

  openModal(`
    <div style="display:flex; justify-content:space-between; align-items:center;">
      <h2 style="font-size:18px; font-weight:900;">⚖️ Compare Food Items</h2>
      <button class="hud-pill" id="btn-close-cmp" type="button">✕</button>
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
      ${[a, b]
        .map(
          (f) => `
          <div class="food-card">
            <div class="food-card-top">
              <strong style="font-size:15px;">${f.emoji} ${f.name}</strong>
              <span class="food-price-tag">${f.price === 0 ? 'FREE' : `₹${f.price}`}</span>
            </div>
            <div style="font-size:11px; color:var(--ink-muted);">${f.serving}</div>
            ${keys
              .map(
                ([lbl, k]) => `
                <div style="display:flex; justify-content:space-between; font-size:12px;">
                  <span>${lbl}</span>
                  <span>${'●'.repeat(f.nutrients[k])}${'○'.repeat(3 - f.nutrients[k])}</span>
                </div>
              `
              )
              .join('')}
            <button class="cta-main" data-cmp-add="${f.id}" type="button" style="margin-top:6px;" ${f.price <= left ? '' : 'disabled'}>
              + Add ${f.name}
            </button>
          </div>
        `
        )
        .join('')}
    </div>
  `);

  document.getElementById('btn-close-cmp').addEventListener('click', closeModal);
  document.querySelectorAll('[data-cmp-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      addFoodToCart(btn.dataset.cmpAdd);
      closeModal();
    });
  });
}

// --- Canvas Pointer Drag & Aisle Click ---
let dragging = false;
let lastPt = { x: 0, y: 0 };
let downPt = { x: 0, y: 0 };

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  const pt = getLogicalPointerPos(e, canvas);
  lastPt = pt;
  downPt = pt;
});

window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const pt = getLogicalPointerPos(e, canvas);
  world.setOrbitDrag(pt.x - lastPt.x, pt.y - lastPt.y);
  lastPt = pt;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    world.setZoomDelta(e.deltaY);
  },
  { passive: false }
);

window.addEventListener('pointerup', (e) => {
  if (!dragging) return;
  dragging = false;
  const pt = getLogicalPointerPos(e, canvas);
  if (Math.hypot(pt.x - downPt.x, pt.y - downPt.y) <= 6) {
    if (state.stage === 'shop') {
      const pickedAisle = world.pickAisle(e.clientX, e.clientY);
      if (pickedAisle) {
        soundFX.tick(640);
        state.activeDrawer = `aisle:${pickedAisle}`;
        world.resetOrbitDrag();
        world.focusAisle(pickedAisle);
        renderAll();
      }
    } else if (state.stage === 'digest') {
      const pickedOrg = world.pickDigestiveOrgan(e.clientX, e.clientY);
      if (pickedOrg !== null) {
        soundFX.tick(720);
        state.activeOrganIdx = pickedOrg;
        const nut = NUTRIENT_GUIDE.find((n) => n.id === state.activeNutrientId) || NUTRIENT_GUIDE[0];
        world.setDigestiveHighlight(nut.color, pickedOrg);
        renderStageOverlay();
      }
    }
  }
});

// --- Global HUD Listeners ---
document.getElementById('btn-level-home').addEventListener('click', () => {
  soundFX.tick(580);
  openWelcomeModal();
});

document.getElementById('btn-open-cart').addEventListener('click', () => {
  soundFX.tick(620);
  if (state.stage !== 'shop') setStage('shop');
  state.activeDrawer = state.activeDrawer === 'cart' ? null : 'cart';
  renderAll();
});

document.querySelectorAll('#stage-stepper .step-dot').forEach((btn) => {
  btn.addEventListener('click', () => setStage(btn.dataset.stage));
});

document.getElementById('btn-voice').addEventListener('click', (e) => {
  state.voiceOn = !state.voiceOn;
  e.target.textContent = state.voiceOn ? '🗣️ On' : '🗣️ Off';
  if (!state.voiceOn && 'speechSynthesis' in window) window.speechSynthesis.cancel();
});

document.getElementById('btn-sound').addEventListener('click', (e) => {
  state.soundOn = !state.soundOn;
  soundFX.muted = !state.soundOn;
  e.target.textContent = state.soundOn ? '🎵 On' : '🔇 Off';
});

window.addEventListener('resize', () => world.resize());
requestAnimationFrame(() => world.resize());

let calloutEls = [];
function buildDigestCalloutLabels() {
  const lblWrap = document.getElementById('digest-callout-labels');
  const svg = document.getElementById('digest-callout-svg');
  if (!lblWrap || !svg) return;
  const items = world.getDigestCallouts();

  lblWrap.innerHTML = items
    .map(
      (c, i) =>
        `<button class="callout-lbl ${c.side} ${state.activeOrganIdx === c.organIdx ? 'active' : ''}" data-cidx="${i}" data-org="${c.organIdx}" type="button">${c.label}</button>`
    )
    .join('');

  svg.innerHTML = items
    .map(
      (_, i) =>
        `<g data-cg="${i}">
          <line x1="0" y1="0" x2="0" y2="0" stroke="rgba(15, 118, 110, 0.55)" stroke-width="1.6" />
          <circle cx="0" cy="0" r="3.8" fill="#0f766e" stroke="#ffffff" stroke-width="1.3" />
        </g>`
    )
    .join('');

  calloutEls = items.map((_, i) => ({
    btn: lblWrap.querySelector(`[data-cidx="${i}"]`),
    line: svg.querySelector(`[data-cg="${i}"] line`),
    dot: svg.querySelector(`[data-cg="${i}"] circle`)
  }));

  lblWrap.querySelectorAll('.callout-lbl').forEach((btn) => {
    btn.addEventListener('click', () => {
      const orgIdx = parseInt(btn.dataset.org, 10);
      soundFX.tick(720);
      state.activeOrganIdx = orgIdx;
      const nut = NUTRIENT_GUIDE.find((n) => n.id === state.activeNutrientId) || NUTRIENT_GUIDE[0];
      world.setDigestiveHighlight(nut.color, orgIdx);
      buildDigestCalloutLabels();
      renderStageOverlay();
    });
  });
}

function updateDigestCallouts() {
  if (state.stage !== 'digest' || !state.labelsVisible || calloutEls.length === 0) return;
  const items = world.getDigestCallouts();
  const panelEl = document.querySelector('.digest-panel');
  const hudEl = document.querySelector('.top-hud');
  const panelRect = panelEl?.getBoundingClientRect();
  const isBottomSheet = window.innerWidth <= 640 && panelRect;
  const maxRight = isBottomSheet
    ? window.innerWidth - 12
    : panelRect
      ? panelRect.left - 10
      : window.innerWidth - 10;
  const minTop = hudEl ? hudEl.getBoundingClientRect().bottom + 12 : 106;
  const maxBot = isBottomSheet ? Math.max(minTop + 40, panelRect.top - 12) : window.innerHeight - 14;

  const positioned = items.map((c, i) => {
    const el = calloutEls[i];
    if (!el) return null;
    const btnW = el.btn.offsetWidth || 72;
    const btnH = el.btn.offsetHeight || 19;
    let lx = c.lx;
    const ly = Math.min(maxBot, Math.max(minTop, c.ly));
    if (c.side === 'left') {
      lx = Math.max(btnW + 6, Math.min(maxRight, lx));
    } else {
      lx = Math.max(8, Math.min(maxRight - btnW, lx));
    }
    return { c, el, lx, ly, btnH };
  }).filter(Boolean);

  // Automatic per-side vertical de-overlap pass so callout pills NEVER collide on any viewport!
  ['left', 'right'].forEach((side) => {
    const group = positioned.filter((p) => p.c.side === side).sort((a, b) => a.ly - b.ly);
    for (let i = 1; i < group.length; i++) {
      const prev = group[i - 1];
      const cur = group[i];
      const minNextY = prev.ly + (prev.btnH + cur.btnH) * 0.5 + 5;
      if (cur.ly < minNextY) {
        cur.ly = Math.min(maxBot, minNextY);
      }
    }
  });

  positioned.forEach(({ c, el, lx, ly }) => {
    el.btn.style.left = `${lx.toFixed(1)}px`;
    el.btn.style.top = `${ly.toFixed(1)}px`;
    el.line.setAttribute('x1', c.ax.toFixed(1));
    el.line.setAttribute('y1', c.ay.toFixed(1));
    el.line.setAttribute('x2', lx.toFixed(1));
    el.line.setAttribute('y2', ly.toFixed(1));
    el.dot.setAttribute('cx', c.ax.toFixed(1));
    el.dot.setAttribute('cy', c.ay.toFixed(1));
  });
}

// --- Animation Loop ---
let prevTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  world.update(dt, now * 0.001);
  updateDigestCallouts();
}

openWelcomeModal();
requestAnimationFrame(animate);
