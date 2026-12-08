import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './styles/main.css';

import { CUSTOMERS, generateWalkInCustomer } from './data/customers.js';
import {
  BULK_PACK,
  SHELF_FRAMES,
  STORE_UPGRADES,
  evaluateSale,
  getSignedPower,
  simulateVisionCorrection
} from './game/OpticsEngine.js';
import { CustomerPOVOverlay } from './components/CustomerPOVOverlay.js';
import { StoreStage } from './components/StoreStage.js';
import { soundFX } from './utils/SoundFX.js';
import {
  getActiveInviteCode,
  isLockedPlayerSession,
  submitPlayerScore
} from './utils/LeaderboardClient.js';

const LOCKED_SESSION = isLockedPlayerSession();

const REWARDS = [
  { id: 'first_sale', icon: '🎉', title: 'Grand Opening', desc: 'Rang up your first happy eyewear sale' },
  { id: 'sharp_optician', icon: '🎯', title: 'Sharpshooter Optician', desc: 'Matched 3+ prescriptions cleanly' },
  { id: 'hot_streak', icon: '🔥', title: 'Hot Streak!', desc: 'Served 3 satisfied customers in a row' },
  { id: 'customer_fav', icon: '💚', title: 'Neighborhood Favorite', desc: 'Maintained 88%+ shop reputation' },
  { id: 'smart_margin', icon: '📈', title: 'Profitable Founder', desc: 'Earned ₹500+ cumulative net profit' },
  { id: 'innovator', icon: '🏪', title: 'Store Innovator', desc: 'Upgraded your shop equipment' },
  { id: 'bulk_buyer', icon: '📦', title: 'Supply Strategist', desc: 'Stocked up on wholesale lens crates' }
];

const SHOP_LEVELS = [
  { level: 1, xpNeeded: 0, title: 'Corner Shop' },
  { level: 2, xpNeeded: 100, title: 'Trusted Clinic' },
  { level: 3, xpNeeded: 240, title: 'Master Studio' },
  { level: 4, xpNeeded: 420, title: 'Premier Emporium' }
];

const state = {
  customerIdx: 0,
  customer: CUSTOMERS[0],
  viewMode: 'counter',

  score: 0,
  scoreSubmitted: false,
  lastSubmittedResult: null,
  inviteCode: getActiveInviteCode() || 'DIRECT',
  sessionEntryId: `plr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  playerRegistered: false,
  savedPlayerName: '',
  savedPlayerPhone: '',
  backGuardArmed: false,

  storeCash: 500,
  satisfactionAvg: 80,
  xp: 20,
  streak: 0,
  totalRevenue: 0,
  totalCogs: 0,
  totalTips: 0,
  accurateFirstTryCount: 0,
  salesHistory: [],
  upgrades: new Set(),
  inventory: { concave: 0, convex: 0 },
  earnedRewards: new Set(),
  endlessMode: false,

  selectedLensShape: null,
  selectedPowerMag: 0,
  selectedFrameId: SHELF_FRAMES[0].id,
  frameTriedOn: false,
  hadMistakeThisCustomer: false,
  applyCoatingAddon: false,
  sellingPrice: 320
};

function armBrowserBackGuard() {
  if (state.backGuardArmed) return;
  state.backGuardArmed = true;
  try {
    window.history.pushState({ opticGameGuard: true }, '');
  } catch {
    // ignore
  }
}

window.addEventListener('popstate', () => {
  if (LOCKED_SESSION) {
    try {
      window.history.pushState({ opticGameGuard: true }, '');
    } catch {
      // ignore
    }
    openScoreSubmissionModal({ exitUrl: null, reason: 'manual' });
    return;
  }
  if (!state.scoreSubmitted && (state.salesHistory.length > 0 || state.score > 0)) {
    try {
      window.history.pushState({ opticGameGuard: true }, '');
    } catch {
      // ignore
    }
    openScoreSubmissionModal({ exitUrl: '/', reason: 'beforeBack' });
  }
});

function getSelectedFrame() {
  return SHELF_FRAMES.find((f) => f.id === state.selectedFrameId) || SHELF_FRAMES[0];
}

const storeStage = new StoreStage(document.getElementById('store-stage'), {
  onSelectFrame: (frameId) => {
    soundFX.tick(690);
    armBrowserBackGuard();
    state.selectedFrameId = frameId;
    state.frameTriedOn = true;
    const costInfo = getEffectiveCost(state.customer);
    const maxBudget = getEffectiveBudget(state.customer);
    if (state.sellingPrice < costInfo.total + 60) {
      state.sellingPrice = Math.min(maxBudget, costInfo.total + 120);
    }
    renderWorldOnly(false);
    renderCounterDock();
  },
  onClickSnellen: () => {
    openCustomerPOV();
  }
});

const povOverlay = new CustomerPOVOverlay(document.getElementById('pov-overlay'), {
  onSelectShape: (shape) => {
    const startMag = state.selectedPowerMag > 0 ? state.selectedPowerMag : 1.0;
    applyLensChange(shape, startMag, { rebuildOverlay: true });
  },
  onPowerInput: (mag) => {
    const shape = state.selectedLensShape || state.customer.requiredLens;
    applyLensChange(shape, mag, { rebuildOverlay: false });
  },
  onPowerStep: (delta) => {
    const shape = state.selectedLensShape || state.customer.requiredLens;
    applyLensChange(shape, Math.max(0, Math.min(4, state.selectedPowerMag + delta)), {
      rebuildOverlay: true
    });
  },
  onBackToCounter: () => {
    closeCustomerPOV();
  }
});

function getLevelInfo() {
  let current = SHOP_LEVELS[0];
  let next = SHOP_LEVELS[1];
  for (let i = 0; i < SHOP_LEVELS.length; i++) {
    if (state.xp >= SHOP_LEVELS[i].xpNeeded) {
      current = SHOP_LEVELS[i];
      next = SHOP_LEVELS[i + 1] || null;
    }
  }
  const pct = next
    ? Math.min(100, Math.round(((state.xp - current.xpNeeded) / (next.xpNeeded - current.xpNeeded)) * 100))
    : 100;
  return { current, next, pct };
}

function getOnDemandCost(customer = state.customer) {
  const wholesaleDiscount = state.upgrades.has('wholesale') ? 40 : 0;
  return Math.max(100, customer.baseCost - wholesaleDiscount);
}

function getEffectiveCost(customer = state.customer) {
  const activeShape = state.selectedLensShape || customer.requiredLens;
  const usingStock = state.inventory[activeShape] > 0;
  const lensCost = usingStock ? BULK_PACK.unitCost : getOnDemandCost(customer);
  const frame = getSelectedFrame();
  const frameCost = frame.extraCost || 0;
  const coatingCost = state.upgrades.has('coating') && state.applyCoatingAddon ? 20 : 0;
  return {
    total: lensCost + frameCost + coatingCost,
    lensCost,
    frameCost,
    coatingCost,
    usingStock,
    activeShape
  };
}

function getEffectiveBudget(customer = state.customer) {
  const rackBonus = state.upgrades.has('rack') ? 80 : 0;
  const frameBonus = getSelectedFrame().extraValue || 0;
  const coatingBonus = state.upgrades.has('coating') && state.applyCoatingAddon ? 60 : 0;
  return customer.maxBudget + rackBonus + frameBonus + coatingBonus;
}

function getStreakTip(accepted, satisfaction) {
  if (!accepted || satisfaction < 80) return 0;
  if (state.streak >= 2) return 25;
  if (state.streak === 1) return 15;
  return 0;
}

function computeCustomerScore(evalRes) {
  if (!evalRes.accepted) {
    return {
      total: 50,
      accuracyPts: 50,
      satisfactionPts: 0,
      profitPts: 0,
      streakPts: 0
    };
  }
  const accuracyPts = !state.hadMistakeThisCustomer ? 450 : 300;
  const satisfactionPts = Math.round(evalRes.satisfaction * 2.5);
  const profitPts = Math.max(0, Math.min(250, Math.round(evalRes.unitProfit * 1.2)));
  const streakPts = state.streak >= 2 ? state.streak * 100 : 0;
  return {
    total: accuracyPts + satisfactionPts + profitPts + streakPts,
    accuracyPts,
    satisfactionPts,
    profitPts,
    streakPts
  };
}

function spawnFloatingPopups(messages) {
  const layer = document.getElementById('fx-layer');
  messages.forEach((msg, idx) => {
    const el = document.createElement('div');
    el.className = `float-fx ${msg.tone || 'gold'}`;
    el.textContent = msg.text;
    el.style.right = `${14 + idx * 3}%`;
    el.style.bottom = `${22 + idx * 8}%`;
    el.style.animationDelay = `${idx * 90}ms`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1450);
  });
}

/**
 * Automatically locks/rotates mobile view into horizontal Landscape
 * and normalizes <input type="range"> dragging when CSS 90deg auto-landscape is active on portrait phones.
 */
function isAutoRotatedPortrait() {
  return window.innerWidth <= 920 && window.innerHeight > window.innerWidth;
}

function tryNativeLandscapeLock() {
  if (window.innerWidth <= 920 && screen.orientation && typeof screen.orientation.lock === 'function') {
    screen.orientation.lock('landscape').catch(() => {
      // Fallback CSS 90deg auto-landscape is already active seamlessly
    });
  }
}

function setupMobileAutoLandscape() {
  tryNativeLandscapeLock();

  const appEl = document.getElementById('app');
  let activeRange = null;

  const updateRotatedSlider = (slider, clientY) => {
    const rect = slider.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    const min = parseFloat(slider.min || '0');
    const max = parseFloat(slider.max || '100');
    const step = parseFloat(slider.step || '1');
    const raw = min + ratio * (max - min);
    const snapped = Math.round((raw - min) / step) * step + min;
    const clamped = Math.max(min, Math.min(max, Number(snapped.toFixed(4))));
    if (String(clamped) !== slider.value) {
      slider.value = String(clamped);
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  appEl.addEventListener(
    'pointerdown',
    (e) => {
      tryNativeLandscapeLock();
      const target = e.target;
      if (isAutoRotatedPortrait() && target && target.tagName === 'INPUT' && target.type === 'range') {
        e.preventDefault();
        activeRange = target;
        if (target.setPointerCapture) {
          try {
            target.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
        updateRotatedSlider(target, e.clientY);
      }
    },
    { passive: false }
  );

  appEl.addEventListener(
    'pointermove',
    (e) => {
      if (activeRange && isAutoRotatedPortrait()) {
        e.preventDefault();
        updateRotatedSlider(activeRange, e.clientY);
      }
    },
    { passive: false }
  );

  const clearRange = () => {
    activeRange = null;
  };
  appEl.addEventListener('pointerup', clearRange);
  appEl.addEventListener('pointercancel', clearRange);
}

function openCustomerPOV() {
  soundFX.tick(720);
  armBrowserBackGuard();
  state.viewMode = 'pov';
  const overlayEl = document.getElementById('pov-overlay');
  overlayEl.classList.remove('hidden');
  renderPOVOverlay();
}

function closeCustomerPOV() {
  soundFX.tick(600);
  state.viewMode = 'counter';
  document.getElementById('pov-overlay').classList.add('hidden');
  povOverlay.destroy();
  renderWorldOnly(false);
  renderCounterDock();
}

function renderPOVOverlay() {
  const c = state.customer;
  povOverlay.render({
    customer: c,
    lensShape: state.selectedLensShape,
    powerMag: state.selectedPowerMag,
    selectedFrame: getSelectedFrame(),
    onDemandCost: getOnDemandCost(c),
    stockedConcave: state.inventory.concave,
    stockedConvex: state.inventory.convex
  });
}

function applyLensChange(newShape, newMag, { rebuildOverlay = true } = {}) {
  armBrowserBackGuard();
  const c = state.customer;
  const prevExact = simulateVisionCorrection(c, state.selectedLensShape, state.selectedPowerMag).isExactMatch;
  state.selectedLensShape = newShape;
  state.selectedPowerMag = Math.max(0, Math.min(4, newMag));

  const testSim = simulateVisionCorrection(c, state.selectedLensShape, state.selectedPowerMag);
  if (testSim.isWrongSign && state.selectedPowerMag > 0) {
    state.hadMistakeThisCustomer = true;
  }

  if (testSim.isExactMatch && !prevExact) {
    soundFX.chimeSuccess();
  } else if (testSim.isWrongSign && rebuildOverlay && state.selectedPowerMag > 0) {
    soundFX.errorBuzz();
  } else if (rebuildOverlay) {
    soundFX.tick(640);
  }

  const latestCost = getEffectiveCost(c).total;
  if (state.sellingPrice <= latestCost) {
    state.sellingPrice = Math.min(getEffectiveBudget(c), latestCost + 120);
  }

  if (state.viewMode === 'pov') {
    if (rebuildOverlay) renderPOVOverlay();
    else povOverlay.updateLive({ customer: c, lensShape: state.selectedLensShape, powerMag: state.selectedPowerMag });
  } else {
    renderWorldOnly(false);
    renderCounterDock();
  }
}

function loadCustomer(customer) {
  state.customer = customer;
  state.viewMode = 'counter';
  document.getElementById('pov-overlay').classList.add('hidden');
  povOverlay.destroy();

  state.selectedLensShape = null;
  state.selectedPowerMag = 0;
  state.selectedFrameId = SHELF_FRAMES[0].id;
  state.frameTriedOn = false;
  state.hadMistakeThisCustomer = false;
  state.applyCoatingAddon = false;

  const costInfo = getEffectiveCost(customer);
  const maxBudget = getEffectiveBudget(customer);
  state.sellingPrice = Math.min(maxBudget - 40, costInfo.total + 120);

  renderAll({ animateCustomer: true });
}

function renderAll({ animateCustomer = false } = {}) {
  renderTopBar();
  renderWorldOnly(animateCustomer);
  renderCounterDock();
}

function renderTopBar() {
  const lvl = getLevelInfo();
  document.getElementById('stat-level').textContent = `Lv.${lvl.current.level}`;
  document.getElementById('xp-bar').style.width = `${lvl.pct}%`;
  document.getElementById('stat-score').textContent = state.score.toLocaleString('en-IN');
  document.getElementById('stat-cash').textContent = `₹${state.storeCash.toLocaleString('en-IN')}`;
  document.getElementById('stat-sat').textContent = `${state.satisfactionAvg}%`;
  document.getElementById('sat-bar').style.width = `${state.satisfactionAvg}%`;

  const streakPill = document.getElementById('streak-pill');
  if (state.streak >= 2) {
    streakPill.classList.remove('hidden');
    document.getElementById('stat-streak').textContent = `🔥 ×${state.streak}`;
  } else {
    streakPill.classList.add('hidden');
  }

  const queueEl = document.getElementById('queue-pips');
  if (state.endlessMode) {
    queueEl.innerHTML = `<span class="walkin-badge">#${state.customerIdx + 1}</span>`;
  } else {
    queueEl.innerHTML = CUSTOMERS.map((_, idx) => {
      const cls =
        idx < state.customerIdx ? 'done' : idx === state.customerIdx ? 'current' : 'upcoming';
      return `<span class="q-pip ${cls}" title="Customer ${idx + 1}"></span>`;
    }).join('');
  }

  const canAffordUpgrade = STORE_UPGRADES.some(
    (u) => !state.upgrades.has(u.id) && state.storeCash >= u.cost
  );
  document.getElementById('upgrade-badge').classList.toggle('hidden', !canAffordUpgrade);
}

function renderWorldOnly(animateEntrance = false) {
  const c = state.customer;
  const sim = simulateVisionCorrection(c, state.selectedLensShape, state.selectedPowerMag);
  const frame = getSelectedFrame();
  const costInfo = getEffectiveCost(c);

  storeStage.render({
    customer: c,
    sim,
    selectedFrame: frame,
    hasLensFitted: Boolean(state.selectedLensShape && state.selectedPowerMag > 0),
    showGlasses: state.frameTriedOn,
    applyCoating: state.upgrades.has('coating') && state.applyCoatingAddon,
    upgrades: state.upgrades,
    sellingPrice: state.sellingPrice,
    maxBudget: getEffectiveBudget(c),
    baseLensCost: costInfo.lensCost,
    animateEntrance
  });
}

function getHaggleMood(sellingPrice, maxBudget, unitProfit) {
  if (unitProfit < 0) return { label: 'Loss! Raise Price', tone: 'bad' };
  const ratio = sellingPrice / maxBudget;
  if (ratio > 1.12) return { label: '😤 Over Budget — Will Walk!', tone: 'bad' };
  if (ratio > 1.0) return { label: '😬 Risky — Above Budget', tone: 'warn' };
  if (ratio >= 0.88) return { label: '😊 Fair Margin', tone: 'warn' };
  return { label: '🤩 Great Deal!', tone: 'good' };
}

function renderCounterDock() {
  const c = state.customer;
  const panel = document.getElementById('workstation-panel');
  const sim = simulateVisionCorrection(c, state.selectedLensShape, state.selectedPowerMag);
  const signedPower = getSignedPower(state.selectedLensShape, state.selectedPowerMag);
  const frame = getSelectedFrame();
  const costInfo = getEffectiveCost(c);
  const maxBudget = getEffectiveBudget(c);

  const evalRes = evaluateSale(c, {
    unitCost: costInfo.total,
    sellingPrice: state.sellingPrice,
    maxBudget,
    isExactMatch: sim.isExactMatch,
    upgrades: state.upgrades,
    applyCoating: state.applyCoatingAddon
  });

  const sliderMin = Math.max(100, costInfo.total - 60);
  const sliderMax = maxBudget + 120;
  state.sellingPrice = Math.max(sliderMin, Math.min(sliderMax, state.sellingPrice));

  const haggle = getHaggleMood(state.sellingPrice, maxBudget, evalRes.rawProfit);
  const nextTip =
    state.streak >= 1 && evalRes.accepted && evalRes.satisfaction >= 80
      ? state.streak >= 2
        ? 25
        : 15
      : 0;

  panel.innerHTML = `
    <!-- Non-overlapping Mobile Customer Brief & Rx Strip (visible on <= 900px) -->
    <div class="mobile-customer-brief">
      <div class="m-brief-top">
        <div>
          <strong class="m-cust-name">${c.name}</strong>
          <span class="m-cust-role">${c.role}</span>
        </div>
        <span class="m-rx-badge">${c.condition} • <strong>${c.prescriptionLabel}</strong> • Budget ₹${maxBudget}</span>
      </div>
      <p class="m-cust-quote">${c.complaint}</p>
      <div class="m-frame-scroller" aria-label="Quick frame picker">
        ${SHELF_FRAMES.map((f) => {
          const isSel = f.id === frame.id;
          return `<button type="button" class="m-frame-chip ${isSel ? 'active' : ''}" data-mobile-frame="${f.id}">
            🕶️ ${f.name} <span>${f.extraCost > 0 ? `+₹${f.extraCost}` : 'Base'}</span>
          </button>`;
        }).join('')}
      </div>
    </div>

    <div class="counter-tray-card">
      <div class="tray-head-line">
        <strong>🕶️ ${frame.name}</strong>
        <span class="frame-cost-tag">${frame.extraCost > 0 ? `+₹${frame.extraCost} Frame` : 'Base Frame'}</span>
      </div>
      <p class="tray-sub-hint">Tap any glasses on the shelves to try frames &amp; earn higher score!</p>

      <div class="counter-lens-row">
        <button type="button" class="mini-lens-btn ${state.selectedLensShape === 'concave' ? 'selected' : ''}" data-counter-shape="concave">
          Concave (−)
        </button>
        <button type="button" class="mini-lens-btn ${state.selectedLensShape === 'convex' ? 'selected' : ''}" data-counter-shape="convex">
          Convex (+)
        </button>
      </div>

      <button type="button" class="enter-pov-btn ${sim.isExactMatch ? 'focused' : ''}" id="btn-enter-pov">
        ${
          sim.isExactMatch
            ? `✓ ${signedPower > 0 ? '+' : ''}${signedPower.toFixed(1)} D Locked! (Re-check POV)`
            : `👁️ Look Through ${c.name}'s Eyes (POV) & Tune Focus →`
        }
      </button>

      ${
        sim.isExactMatch
          ? `
        <div class="counter-register-box">
          <div class="register-top-row">
            <div class="register-title">💰 PRICE &amp; COMPLETE SALE</div>
            ${
              nextTip > 0
                ? `<span class="tip-badge">🔥 Streak Tip +₹${nextTip}</span>`
                : `<span class="budget-hint">Max Budget: ₹${maxBudget}</span>`
            }
          </div>

          ${
            state.upgrades.has('coating')
              ? `
            <button type="button" class="spray-addon-btn ${state.applyCoatingAddon ? 'applied' : ''}" id="btn-coating-spray">
              ✨ ${state.applyCoatingAddon ? 'UV Coating Added (+₹20 Cost, +₹60 Budget)' : 'Add Anti-Glare UV Coating (+₹20 Cost → +₹60 Budget)'}
            </button>
          `
              : ''
          }

          <div class="register-tags-row">
            <div class="paper-tag">
              <span>COST</span>
              <strong id="val-lens-cost">₹${costInfo.total}</strong>
            </div>
            <div class="paper-tag price-highlight">
              <span>PRICE</span>
              <strong id="val-sell-price">₹${state.sellingPrice}</strong>
            </div>
            <div class="paper-tag">
              <span>PROFIT</span>
              <strong id="val-unit-profit" style="color:${evalRes.rawProfit >= 0 ? '#15803d' : '#b91c1c'};">
                ${evalRes.rawProfit >= 0 ? '+' : '−'}₹${Math.abs(evalRes.rawProfit)}
              </strong>
            </div>
          </div>

          <div class="coin-control-row">
            <button type="button" class="coin-btn" id="btn-minus-10">−₹10</button>
            <input
              type="range"
              id="slider-sell-price"
              min="${sliderMin}"
              max="${sliderMax}"
              step="10"
              value="${state.sellingPrice}"
            />
            <button type="button" class="coin-btn" id="btn-plus-10">+₹10</button>
          </div>

          <div class="register-footer">
            <span class="haggle-pill ${haggle.tone}" id="price-value-pill">${haggle.label}</span>
            <button type="button" class="ring-sale-btn" id="btn-complete-sale">
              🔔 RING UP — ₹${state.sellingPrice}
            </button>
          </div>
        </div>
      `
          : ''
      }
    </div>
  `;

  document.getElementById('btn-enter-pov').addEventListener('click', openCustomerPOV);

  panel.querySelectorAll('[data-mobile-frame]').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundFX.tick(690);
      armBrowserBackGuard();
      state.selectedFrameId = btn.dataset.mobileFrame;
      state.frameTriedOn = true;
      renderWorldOnly(false);
      renderCounterDock();
    });
  });

  panel.querySelectorAll('[data-counter-shape]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const shape = btn.dataset.counterShape;
      applyLensChange(shape, state.selectedPowerMag > 0 ? state.selectedPowerMag : 1.0, {
        rebuildOverlay: false
      });
      openCustomerPOV();
    });
  });

  if (sim.isExactMatch) {
    const sprayBtn = document.getElementById('btn-coating-spray');
    if (sprayBtn) {
      sprayBtn.addEventListener('click', () => {
        state.applyCoatingAddon = !state.applyCoatingAddon;
        soundFX.tick(760);
        state.sellingPrice = Math.max(100, state.sellingPrice + (state.applyCoatingAddon ? 40 : -40));
        renderWorldOnly(false);
        renderCounterDock();
      });
    }

    const updatePriceLive = (newPrice) => {
      state.sellingPrice = Math.max(sliderMin, Math.min(sliderMax, newPrice));
      const latestCost = getEffectiveCost(c).total;
      const latestEval = evaluateSale(c, {
        unitCost: latestCost,
        sellingPrice: state.sellingPrice,
        maxBudget: getEffectiveBudget(c),
        isExactMatch: sim.isExactMatch,
        upgrades: state.upgrades,
        applyCoating: state.applyCoatingAddon
      });
      const latestHaggle = getHaggleMood(state.sellingPrice, getEffectiveBudget(c), latestEval.rawProfit);

      document.getElementById('val-sell-price').textContent = `₹${state.sellingPrice}`;
      const profitEl = document.getElementById('val-unit-profit');
      profitEl.textContent = `${latestEval.rawProfit >= 0 ? '+' : '−'}₹${Math.abs(latestEval.rawProfit)}`;
      profitEl.style.color = latestEval.rawProfit >= 0 ? '#15803d' : '#b91c1c';

      const pillEl = document.getElementById('price-value-pill');
      pillEl.className = `haggle-pill ${latestHaggle.tone}`;
      pillEl.textContent = latestHaggle.label;

      const ringBtn = document.getElementById('btn-complete-sale');
      if (ringBtn) ringBtn.textContent = `🔔 RING UP — ₹${state.sellingPrice}`;

      const sliderEl = document.getElementById('slider-sell-price');
      if (sliderEl && parseInt(sliderEl.value, 10) !== state.sellingPrice) {
        sliderEl.value = String(state.sellingPrice);
      }

      renderWorldOnly(false);
    };

    document.getElementById('btn-minus-10').addEventListener('click', () => {
      soundFX.tick(540);
      updatePriceLive(state.sellingPrice - 10);
    });
    document.getElementById('btn-plus-10').addEventListener('click', () => {
      soundFX.tick(600);
      updatePriceLive(state.sellingPrice + 10);
    });
    document.getElementById('slider-sell-price').addEventListener('input', (e) => {
      updatePriceLive(parseInt(e.target.value, 10));
    });
    document.getElementById('btn-complete-sale').addEventListener('click', () => {
      const latestCost = getEffectiveCost(c);
      const latestEval = evaluateSale(c, {
        unitCost: latestCost.total,
        sellingPrice: state.sellingPrice,
        maxBudget: getEffectiveBudget(c),
        isExactMatch: sim.isExactMatch,
        upgrades: state.upgrades,
        applyCoating: state.applyCoatingAddon
      });
      completeCustomerSale(latestEval, latestCost);
    });
  }
}

function checkAndAwardRewards() {
  const newlyEarned = [];
  const grant = (id) => {
    if (!state.earnedRewards.has(id)) {
      state.earnedRewards.add(id);
      const reward = REWARDS.find((r) => r.id === id);
      if (reward) newlyEarned.push(reward);
    }
  };

  const acceptedSales = state.salesHistory.filter((s) => s.accepted).length;
  const netProfit = state.totalRevenue - state.totalCogs + state.totalTips;

  if (acceptedSales >= 1) grant('first_sale');
  if (state.accurateFirstTryCount >= 3) grant('sharp_optician');
  if (state.streak >= 3) grant('hot_streak');
  if (state.salesHistory.length >= 3 && state.satisfactionAvg >= 88) grant('customer_fav');
  if (netProfit >= 500) grant('smart_margin');
  if (state.upgrades.size >= 1) grant('innovator');

  return newlyEarned;
}

function completeCustomerSale(evalRes, costInfo) {
  armBrowserBackGuard();
  const c = state.customer;
  const tip = getStreakTip(evalRes.accepted, evalRes.satisfaction);
  const xpEarned = evalRes.accepted ? (state.hadMistakeThisCustomer ? 25 : 40) : 5;
  state.xp += xpEarned;

  if (evalRes.accepted) {
    soundFX.chimeSuccess();
    state.totalRevenue += evalRes.sellingPrice;
    state.totalCogs += costInfo.total;
    state.totalTips += tip;
    state.streak = evalRes.satisfaction >= 80 ? state.streak + 1 : 0;

    if (costInfo.usingStock) {
      state.inventory[costInfo.activeShape] -= 1;
      state.storeCash += evalRes.sellingPrice + tip - costInfo.frameCost - costInfo.coatingCost;
    } else {
      state.storeCash += evalRes.sellingPrice + tip - costInfo.total;
    }
  } else {
    soundFX.errorBuzz();
    state.streak = 0;
  }

  const ptsObj = computeCustomerScore(evalRes);
  state.score += ptsObj.total;
  state.scoreSubmitted = false;

  if (evalRes.accepted) {
    const popups = [
      { text: `🏆 +${ptsObj.total} PTS`, tone: 'gold' },
      { text: `+₹${evalRes.unitProfit + tip} PROFIT`, tone: 'green' }
    ];
    if (tip > 0) popups.push({ text: `🔥 +₹${tip} STREAK TIP!`, tone: 'flame' });
    spawnFloatingPopups(popups);

    ['cash-pill', 'score-pill'].forEach((id) => {
      const pill = document.getElementById(id);
      if (pill) {
        pill.classList.remove('cash-pop');
        void pill.offsetWidth;
        pill.classList.add('cash-pop');
      }
    });
  }

  if (!state.hadMistakeThisCustomer) {
    state.accurateFirstTryCount += 1;
  }

  state.salesHistory.push({
    name: c.name,
    condition: `${c.condition} (${c.prescriptionLabel})`,
    cost: costInfo.total,
    price: evalRes.accepted ? evalRes.sellingPrice : 0,
    tip,
    profit: evalRes.unitProfit + tip,
    satisfaction: evalRes.satisfaction,
    points: ptsObj.total,
    accepted: evalRes.accepted
  });

  const sumSat = state.salesHistory.reduce((acc, r) => acc + r.satisfaction, 0);
  state.satisfactionAvg = Math.round(sumSat / state.salesHistory.length);

  const newlyEarned = checkAndAwardRewards();
  renderTopBar();
  showSaleOutcomeModal(evalRes, costInfo, tip, xpEarned, ptsObj, newlyEarned);
}

// --- Modals ---
function openModal(html, { lockBackdropClose = false } = {}) {
  const backdrop = document.getElementById('modal-backdrop');
  const box = document.getElementById('modal-box');
  backdrop.dataset.locked = lockBackdropClose ? '1' : '0';
  box.innerHTML = html;
  backdrop.classList.remove('hidden');
}

function closeModal() {
  const backdrop = document.getElementById('modal-backdrop');
  backdrop.dataset.locked = '0';
  backdrop.classList.add('hidden');
}

function showSaleOutcomeModal(evalRes, costInfo, tip, xpEarned, ptsObj, newlyEarned) {
  const c = state.customer;
  const maxBudget = getEffectiveBudget(c);
  const isFinalStoryCustomer = !state.endlessMode && state.customerIdx === CUSTOMERS.length - 1;
  const totalEarned = evalRes.unitProfit + tip;

  openModal(`
    <div class="modal-head">
      <h2>${evalRes.accepted ? '🎉 Sale Complete!' : '😔 Customer Walked Away'}</h2>
      <span class="role-badge">🏆 +${ptsObj.total} PTS</span>
    </div>

    <p class="modal-lead">
      ${
        evalRes.accepted
          ? `"Love these ${getSelectedFrame().name} frames — everything looks crystal clear!"`
          : `"₹${state.sellingPrice} is too far over my ₹${maxBudget} budget — I'll check another shop."`
      }
    </p>

    <div class="econ-trio">
      <div class="econ-box">
        <span>Points Earned</span>
        <strong style="color:#d60b1a;">+${ptsObj.total} PTS</strong>
      </div>
      <div class="econ-box">
        <span>${evalRes.accepted ? 'Net Profit' : 'Lost Sale'}</span>
        <strong style="color:${totalEarned > 0 ? '#15803d' : '#b91c1c'};">
          ${totalEarned >= 0 ? '+' : '−'}₹${Math.abs(totalEarned)}
        </strong>
      </div>
      <div class="econ-box">
        <span>Satisfaction</span>
        <strong>${evalRes.satisfaction}%</strong>
      </div>
    </div>

    <div class="score-breakdown-strip">
      <span>🎯 Accuracy: <strong>+${ptsObj.accuracyPts}</strong></span>
      <span>😊 Happy Bonus: <strong>+${ptsObj.satisfactionPts}</strong></span>
      <span>💰 Profit Pts: <strong>+${ptsObj.profitPts}</strong></span>
      ${ptsObj.streakPts > 0 ? `<span>🔥 Streak: <strong>+${ptsObj.streakPts}</strong></span>` : ''}
    </div>

    ${
      newlyEarned.length > 0
        ? `<div class="reward-banner">
            <strong>🏅 New Badge Unlocked!</strong>
            ${newlyEarned.map((r) => `<span>${r.icon} ${r.title} — ${r.desc}</span>`).join('')}
          </div>`
        : ''
    }

    <div class="action-footer">
      <button type="button" class="nav-btn" id="modal-open-upgrades">🏪 Upgrades &amp; Crates</button>
      <button type="button" class="cta-btn" id="modal-next-cust">
        ${isFinalStoryCustomer ? '🏆 Submit & View Final Score →' : 'Next Customer →'}
      </button>
    </div>
  `);

  document.getElementById('modal-open-upgrades').addEventListener('click', () => {
    openUpgradesModal(() => advanceAfterSale(isFinalStoryCustomer));
  });
  document.getElementById('modal-next-cust').addEventListener('click', () => {
    advanceAfterSale(isFinalStoryCustomer);
  });
}

function advanceAfterSale(showFinalSummary) {
  closeModal();
  if (showFinalSummary) {
    openScoreSubmissionModal({ exitUrl: null, reason: 'shiftComplete' });
    return;
  }
  state.customerIdx += 1;
  const nextCust =
    state.customerIdx < CUSTOMERS.length
      ? CUSTOMERS[state.customerIdx]
      : generateWalkInCustomer(state.customerIdx);
  loadCustomer(nextCust);
}

/**
 * Upfront Player Registration Modal:
 * Shown IMMEDIATELY when the link opens so Name & Contact Number are captured upfront,
 * while the Final Score & Live Leaderboard appear only after playing and clicking Submit Score!
 */
function openWelcomeRegistrationModal() {
  try {
    if (sessionStorage.getItem('exp_new_round_carry') === '1') {
      sessionStorage.removeItem('exp_new_round_carry');
      const saved = JSON.parse(sessionStorage.getItem('exp_player_profile') || 'null');
      if (saved?.name && saved?.phone) {
        state.savedPlayerName = saved.name;
        state.savedPlayerPhone = saved.phone;
        state.playerRegistered = true;
        return;
      }
    }
  } catch {
    // ignore storage errors
  }

  const isMandatory = LOCKED_SESSION || Boolean(state.inviteCode && state.inviteCode !== 'DIRECT');

  openModal(
    `
    <div class="modal-head">
      <h2>👋 Enter Your Details to Start</h2>
      ${
        !isMandatory
          ? `<button type="button" class="close-btn" id="btn-skip-welcome" title="Preview without registering" aria-label="Close">✕</button>`
          : ''
      }
    </div>

    <p class="modal-lead">
      Enter your <strong>Name</strong> and <strong>Contact Number</strong> to begin playing. Your final score &amp; live leaderboard rank will be shown after you submit your score!
    </p>

    ${
      state.inviteCode && state.inviteCode !== 'DIRECT'
        ? `<div class="pre-score-summary"><span>🎯 Active Challenge Session: <strong>${state.inviteCode}</strong></span></div>`
        : ''
    }

    <form id="welcome-reg-form" class="score-form" novalidate>
      <div class="form-field">
        <label for="inp-welcome-name">Your Full Name *</label>
        <input
          type="text"
          id="inp-welcome-name"
          placeholder="e.g. Aarav Sharma"
          value="${state.savedPlayerName}"
          autocomplete="name"
          required
        />
      </div>

      <div class="form-field">
        <label for="inp-welcome-phone">Contact Number (10 Digits) *</label>
        <input
          type="tel"
          id="inp-welcome-phone"
          placeholder="e.g. 9876543210"
          value="${state.savedPlayerPhone}"
          inputmode="numeric"
          maxlength="14"
          autocomplete="tel"
          required
        />
      </div>

      <div class="form-error hidden" id="welcome-form-error"></div>

      <button type="submit" class="cta-btn submit-score-cta" id="btn-start-session">
        🎮 Start Playing →
      </button>
    </form>

    ${
      !isMandatory
        ? `<div class="submit-modal-secondary">
            <button type="button" class="text-link-btn muted" id="btn-skip-welcome-link">Skip (Admin Preview)</button>
          </div>`
        : ''
    }
  `,
    { lockBackdropClose: isMandatory }
  );

  if (!isMandatory) {
    document.getElementById('btn-skip-welcome')?.addEventListener('click', closeModal);
    document.getElementById('btn-skip-welcome-link')?.addEventListener('click', closeModal);
  }

  const form = document.getElementById('welcome-reg-form');
  const errEl = document.getElementById('welcome-form-error');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const rawName = document.getElementById('inp-welcome-name').value.trim();
    const rawPhone = document.getElementById('inp-welcome-phone').value.trim();
    const cleanDigits = rawPhone
      .replace(/\D/g, '')
      .replace(/^91(\d{10})$/, '$1')
      .replace(/^0(\d{10})$/, '$1');

    if (rawName.length < 2) {
      errEl.textContent = 'Please enter your full name (at least 2 characters).';
      errEl.classList.remove('hidden');
      return;
    }
    if (!/^\d{10}$/.test(cleanDigits)) {
      errEl.textContent = 'Please enter a valid 10-digit contact number.';
      errEl.classList.remove('hidden');
      return;
    }

    state.savedPlayerName = rawName;
    state.savedPlayerPhone = cleanDigits;
    state.playerRegistered = true;
    try {
      sessionStorage.setItem(
        'exp_player_profile',
        JSON.stringify({ name: rawName, phone: cleanDigits })
      );
    } catch {
      // ignore
    }

    soundFX.chimeSuccess();
    closeModal();
  });
}

async function submitPreRegisteredScore({ exitUrl = null } = {}) {
  const servedCount = state.salesHistory.length;
  const netProfit = state.totalRevenue - state.totalCogs + state.totalTips;
  const accuracyPct =
    servedCount > 0 ? Math.round((state.accurateFirstTryCount / servedCount) * 100) : 0;

  openModal(
    `
    <div class="modal-head">
      <h2>🏆 Submitting Your Score...</h2>
    </div>
    <p class="modal-lead">
      Saving score for <strong>${state.savedPlayerName}</strong> (📱 ${state.savedPlayerPhone}) and loading the Live Leaderboard...
    </p>
  `,
    { lockBackdropClose: true }
  );

  try {
    const result = await submitPlayerScore({
      entryId: state.sessionEntryId,
      name: state.savedPlayerName,
      phone: state.savedPlayerPhone,
      gameId: 'eyewear-entrepreneur',
      score: state.score,
      accuracyPct,
      reputationPct: state.satisfactionAvg,
      netProfit,
      customersServed: servedCount,
      level: getLevelInfo().current.level,
      inviteCode: state.inviteCode || 'DIRECT'
    });

    state.scoreSubmitted = true;
    state.lastSubmittedResult = result;
    soundFX.chimeSuccess();
    renderRevealedScoreModal(result, { exitUrl });
  } catch (err) {
    openModal(`
      <div class="modal-head">
        <h2>⚠️ Could Not Submit Score</h2>
        <button type="button" class="close-btn" id="btn-err-close">✕</button>
      </div>
      <p class="modal-lead">${err.message || 'Network error while saving your score. Please try again.'}</p>
      <div class="action-footer" style="justify-content:flex-end;">
        <button type="button" class="cta-btn" id="btn-retry-submit">↻ Retry Submit</button>
      </div>
    `);
    document.getElementById('btn-err-close')?.addEventListener('click', closeModal);
    document
      .getElementById('btn-retry-submit')
      ?.addEventListener('click', () => submitPreRegisteredScore({ exitUrl }));
  }
}

/**
 * Score Submission & Reveal Modal:
 * If Name & Contact Number were already captured on link open, submits directly and reveals Leaderboard!
 * Falls back to asking Name & Contact Number only if skipped in Admin Preview mode.
 */
function openScoreSubmissionModal({ exitUrl = null, reason = 'manual' } = {}) {
  const servedCount = state.salesHistory.length;
  const netProfit = state.totalRevenue - state.totalCogs + state.totalTips;
  const accuracyPct =
    servedCount > 0 ? Math.round((state.accurateFirstTryCount / servedCount) * 100) : 0;

  // If already submitted without new points, show the revealed scorecard & leaderboard directly
  if (state.scoreSubmitted && state.lastSubmittedResult) {
    renderRevealedScoreModal(state.lastSubmittedResult, { exitUrl });
    return;
  }

  // Player already entered Name & Contact Number on link open -> submit immediately & reveal Leaderboard!
  if (state.playerRegistered && state.savedPlayerName && state.savedPlayerPhone) {
    submitPreRegisteredScore({ exitUrl });
    return;
  }

  const headingText =
    reason === 'beforeBack'
      ? '🏆 Save & Reveal Score Before Leaving!'
      : reason === 'shiftComplete'
      ? '🏆 Shift Complete — Claim Your Score!'
      : '🏆 Submit & Reveal Your Score';

  const subText =
    reason === 'beforeBack'
      ? 'Enter your Name and Mobile Number before going back to reveal your final score and leaderboard rank.'
      : 'Enter your Name and Mobile Number below to submit your gameplay and reveal your official score & rank!';

  openModal(
    `
    <div class="modal-head">
      <h2>${headingText}</h2>
      <button type="button" class="close-btn" id="btn-cancel-submit" title="Keep Playing" aria-label="Keep Playing">✕</button>
    </div>

    <p class="modal-lead">${subText}</p>

    <div class="pre-score-summary">
      <span>👥 Customers Served: <strong>${servedCount}</strong></span>
      <span>⭐ Reputation: <strong>${state.satisfactionAvg}%</strong></span>
      ${state.inviteCode && state.inviteCode !== 'DIRECT' ? `<span>🔗 Invite: <strong>${state.inviteCode}</strong></span>` : ''}
    </div>

    <form id="score-submit-form" class="score-form" novalidate>
      <div class="form-field">
        <label for="inp-player-name">Your Full Name *</label>
        <input
          type="text"
          id="inp-player-name"
          placeholder="e.g. Aarav Sharma"
          value="${state.savedPlayerName}"
          autocomplete="name"
          required
        />
      </div>

      <div class="form-field">
        <label for="inp-player-phone">Mobile Number (10 Digits) *</label>
        <input
          type="tel"
          id="inp-player-phone"
          placeholder="e.g. 9876543210"
          value="${state.savedPlayerPhone}"
          inputmode="numeric"
          maxlength="14"
          autocomplete="tel"
          required
        />
      </div>

      <div class="form-error hidden" id="score-form-error"></div>

      <button type="submit" class="cta-btn submit-score-cta" id="btn-confirm-score-submit">
        🎯 Submit &amp; Reveal My Score →
      </button>
    </form>

    <div class="submit-modal-secondary">
      <button type="button" class="text-link-btn" id="btn-keep-playing">← Keep Playing for Higher Score</button>
      ${
        !LOCKED_SESSION && exitUrl && servedCount === 0
          ? `<a class="text-link-btn muted" href="${exitUrl}">Exit without playing</a>`
          : ''
      }
    </div>
  `,
    { lockBackdropClose: Boolean(exitUrl) }
  );

  document.getElementById('btn-cancel-submit').addEventListener('click', closeModal);
  document.getElementById('btn-keep-playing').addEventListener('click', closeModal);

  const form = document.getElementById('score-submit-form');
  const errEl = document.getElementById('score-form-error');
  const submitBtn = document.getElementById('btn-confirm-score-submit');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawName = document.getElementById('inp-player-name').value.trim();
    const rawPhone = document.getElementById('inp-player-phone').value.trim();
    const cleanDigits = rawPhone.replace(/\D/g, '').replace(/^91(\d{10})$/, '$1').replace(/^0(\d{10})$/, '$1');

    if (rawName.length < 2) {
      errEl.textContent = 'Please enter your full name (at least 2 characters).';
      errEl.classList.remove('hidden');
      return;
    }
    if (!/^\d{10}$/.test(cleanDigits)) {
      errEl.textContent = 'Please enter a valid 10-digit mobile number.';
      errEl.classList.remove('hidden');
      return;
    }

    errEl.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting Score...';

    try {
      const result = await submitPlayerScore({
        entryId: state.sessionEntryId,
        name: rawName,
        phone: cleanDigits,
        gameId: 'eyewear-entrepreneur',
        score: state.score,
        accuracyPct,
        reputationPct: state.satisfactionAvg,
        netProfit,
        customersServed: servedCount,
        level: getLevelInfo().current.level,
        inviteCode: state.inviteCode || 'DIRECT'
      });

      state.savedPlayerName = rawName;
      state.savedPlayerPhone = cleanDigits;
      state.playerRegistered = true;
      state.scoreSubmitted = true;
      state.lastSubmittedResult = result;
      soundFX.chimeSuccess();
      renderRevealedScoreModal(result, { exitUrl });
    } catch (err) {
      errEl.textContent = err.message || 'Could not save score. Please try again.';
      errEl.classList.remove('hidden');
      submitBtn.disabled = false;
      submitBtn.textContent = '🎯 Submit & Reveal My Score →';
    }
  });
}

function renderRevealedScoreModal(result, { exitUrl = null } = {}) {
  const entry = result.entry;
  const topList = result.topEntries || [];

  openModal(`
    <div class="modal-head">
      <h2>🎉 Score Submitted!</h2>
      <span class="role-badge">Rank #${result.rank} of ${result.totalPlayers}</span>
    </div>

    <div class="revealed-score-hero">
      <span class="revealed-player-tag">${entry.name} • 📱 ${entry.phone}</span>
      <div class="revealed-big-score">${entry.score.toLocaleString('en-IN')} <small>PTS</small></div>
      <span class="revealed-rank-pill">🏆 Leaderboard Rank #${result.rank}</span>
    </div>

    <div class="econ-trio">
      <div class="econ-box"><span>Optical Accuracy</span><strong>${entry.accuracyPct}%</strong></div>
      <div class="econ-box"><span>Reputation</span><strong>${entry.reputationPct}%</strong></div>
      <div class="econ-box"><span>Net Profit</span><strong style="color:#15803d;">${entry.netProfit >= 0 ? '+' : '−'}₹${Math.abs(entry.netProfit)}</strong></div>
    </div>

    ${
      topList.length > 0
        ? `
      <div class="mini-lb-box">
        <div class="modal-subhead">Live Top Leaderboard</div>
        <div class="mini-lb-list">
          ${topList
            .slice(0, 5)
            .map(
              (row) => `
            <div class="mini-lb-row ${row.id === entry.id ? 'me' : ''}">
              <span><strong>#${row.rank}</strong> ${row.name}</span>
              <strong>${row.score.toLocaleString('en-IN')} pts</strong>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `
        : ''
    }

    <div class="action-footer wrap-footer">
      ${
        LOCKED_SESSION
          ? `
            <button type="button" class="nav-btn" id="btn-restart-session">🔄 Play New Round</button>
            <div class="footer-right-btns">
              <button type="button" class="cta-btn" id="btn-play-more">🎮 Continue Playing →</button>
            </div>
          `
          : `
            <a class="nav-btn" href="/admin.html" style="text-decoration:none;">🏆 View Full Leaderboard</a>
            <div class="footer-right-btns">
              <button type="button" class="nav-btn" id="btn-play-more">Continue Playing</button>
              <a class="cta-btn" href="${exitUrl || '/'}" style="text-decoration:none;">🏠 Back to Home →</a>
            </div>
          `
      }
    </div>
  `);

  const restartBtn = document.getElementById('btn-restart-session');
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      try {
        sessionStorage.setItem('exp_new_round_carry', '1');
      } catch {
        // ignore
      }
      window.location.reload();
    });
  }

  document.getElementById('btn-play-more').addEventListener('click', () => {
    closeModal();
    if (!state.endlessMode && state.customerIdx >= CUSTOMERS.length - 1 && state.salesHistory.length >= CUSTOMERS.length) {
      state.endlessMode = true;
      state.customerIdx += 1;
      loadCustomer(generateWalkInCustomer(state.customerIdx));
    }
  });
}

function openDashboardModal() {
  const grossProfit = state.totalRevenue - state.totalCogs + state.totalTips;
  const marginPct = state.totalRevenue > 0 ? Math.round((grossProfit / state.totalRevenue) * 100) : 0;

  openModal(`
    <div class="modal-head">
      <h2>📊 Store Ledger &amp; Score Log</h2>
      <button type="button" class="close-btn" id="btn-close-modal" aria-label="Close">✕</button>
    </div>

    <div class="econ-trio">
      <div class="econ-box"><span>Total Score</span><strong style="color:#d60b1a;">${state.score.toLocaleString('en-IN')} pts</strong></div>
      <div class="econ-box"><span>Revenue</span><strong>₹${state.totalRevenue}</strong></div>
      <div class="econ-box"><span>Net Profit + Tips</span><strong style="color:${grossProfit >= 0 ? '#15803d' : '#b91c1c'};">${grossProfit >= 0 ? '+' : '−'}₹${Math.abs(grossProfit)}</strong></div>
    </div>

    <div class="dash-meta-row">
      <span>Margin: <strong>${marginPct}%</strong></span>
      <span>Reputation: <strong>${state.satisfactionAvg}%</strong></span>
      <span>Crates: <strong>${state.inventory.concave} Concave · ${state.inventory.convex} Convex</strong></span>
    </div>

    ${
      state.salesHistory.length === 0
        ? '<div class="guide-strip">No sales rung up yet — fit a lens &amp; frame from the shelves to serve your first customer!</div>'
        : `
          <div class="table-scroll-wrap">
            <table class="history-table">
              <thead><tr><th>Customer</th><th>Rx</th><th>Sold</th><th>Profit</th><th>Score</th></tr></thead>
              <tbody>
                ${state.salesHistory
                  .map(
                    (r) =>
                      `<tr>
                        <td>${r.name}</td>
                        <td>${r.condition}</td>
                        <td>${r.accepted ? `₹${r.price}` : '—'}</td>
                        <td style="color:${r.profit > 0 ? '#15803d' : '#b91c1c'}; font-weight:800;">
                          ${r.accepted ? `+₹${r.profit}` : '₹0'}
                        </td>
                        <td style="color:#d60b1a; font-weight:900;">+${r.points || 0}</td>
                      </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `
    }
  `);
  document.getElementById('btn-close-modal').addEventListener('click', closeModal);
}

function openUpgradesModal(onContinueAfterClose = null) {
  const canAffordPack = state.storeCash >= BULK_PACK.pricePerPack;

  openModal(`
    <div class="modal-head">
      <h2>🏪 Shop Upgrades &amp; Supply Crates</h2>
      <button type="button" class="close-btn" id="btn-close-modal" aria-label="Close">✕</button>
    </div>

    <div class="guide-strip">
      Store Cash: <strong>₹${state.storeCash.toLocaleString('en-IN')}</strong> — lower costs &amp; higher budgets boost your profit score!
    </div>

    <div class="modal-subhead">Shop Equipment &amp; Merchandising</div>
    ${STORE_UPGRADES.map((u) => {
      const owned = state.upgrades.has(u.id);
      const affordable = state.storeCash >= u.cost;
      return `
        <div class="upgrade-row">
          <div>
            <strong>${u.name}</strong> <span class="role-badge">${u.badge}</span>
            <p class="upgrade-desc">${u.description}</p>
          </div>
          <button type="button" class="cta-btn" data-buy="${u.id}" ${owned || !affordable ? 'disabled' : ''}>
            ${owned ? 'Owned ✓' : `Buy ₹${u.cost}`}
          </button>
        </div>
      `;
    }).join('')}

    <div class="modal-subhead">Wholesale Lens Crates (₹${BULK_PACK.unitCost}/lens vs ₹200+ on-demand)</div>
    <div class="bulk-pack-grid">
      <div class="upgrade-row">
        <div>
          <strong>3× Concave (−) Crate</strong>
          <p class="upgrade-desc">In stock: <strong>${state.inventory.concave}</strong> lenses</p>
        </div>
        <button type="button" class="step-pill pack-btn" data-pack="concave" ${!canAffordPack ? 'disabled' : ''}>
          Buy 3 · ₹${BULK_PACK.pricePerPack}
        </button>
      </div>
      <div class="upgrade-row">
        <div>
          <strong>3× Convex (+) Crate</strong>
          <p class="upgrade-desc">In stock: <strong>${state.inventory.convex}</strong> lenses</p>
        </div>
        <button type="button" class="step-pill pack-btn" data-pack="convex" ${!canAffordPack ? 'disabled' : ''}>
          Buy 3 · ₹${BULK_PACK.pricePerPack}
        </button>
      </div>
    </div>
  `);

  document.getElementById('btn-close-modal').addEventListener('click', () => {
    closeModal();
    if (onContinueAfterClose) onContinueAfterClose();
  });

  document.querySelectorAll('[data-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.buy;
      const upg = STORE_UPGRADES.find((u) => u.id === id);
      if (!upg || state.upgrades.has(id) || state.storeCash < upg.cost) return;

      state.storeCash -= upg.cost;
      state.upgrades.add(id);
      state.earnedRewards.add('innovator');
      state.xp += 30;
      state.score += 150;
      state.scoreSubmitted = false;
      soundFX.chimeSuccess();
      renderAll();
      openUpgradesModal(onContinueAfterClose);
    });
  });

  document.querySelectorAll('[data-pack]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const shape = btn.dataset.pack;
      if (state.storeCash < BULK_PACK.pricePerPack) return;

      state.storeCash -= BULK_PACK.pricePerPack;
      state.inventory[shape] += BULK_PACK.units;
      state.earnedRewards.add('bulk_buyer');
      state.xp += 20;
      state.score += 75;
      state.scoreSubmitted = false;
      soundFX.chimeSuccess();
      renderAll();
      openUpgradesModal(onContinueAfterClose);
    });
  });
}

function openEyeGuideModal() {
  openModal(`
    <div class="modal-head">
      <h2>👁️ Eye Lab — How Lenses Focus Light</h2>
      <button type="button" class="close-btn" id="btn-close-modal" aria-label="Close">✕</button>
    </div>

    <div class="eye-guide-grid">
      <div class="eye-guide-card">
        <div class="eye-guide-title" style="color:#0369a1;">Myopia (Nearsighted • −D)</div>
        <p>Light focuses <strong>in front of the retina</strong>. A <strong>Concave (−)</strong> lens diverges rays slightly so they land squarely on the retina.</p>
      </div>
      <div class="eye-guide-card">
        <div class="eye-guide-title" style="color:#b45309;">Hypermetropia (Farsighted • +D)</div>
        <p>Light focuses <strong>behind the retina</strong>. A <strong>Convex (+)</strong> lens converges rays inward earlier so focus hits the retina.</p>
      </div>
    </div>

    <div class="guide-strip">
      <strong>Scoring Tip:</strong> Pick the right lens type on the <strong>first try</strong> for a <strong>+450 pt</strong> optical accuracy bonus!
    </div>

    <div class="action-footer" style="justify-content:flex-end;">
      <button type="button" class="cta-btn" id="btn-guide-back">Back to Shop →</button>
    </div>
  `);

  document.getElementById('btn-close-modal').addEventListener('click', closeModal);
  document.getElementById('btn-guide-back').addEventListener('click', closeModal);
}

// In shared player sessions, completely remove portal Back navigation and arm history lock!
const backPortalEl = document.getElementById('btn-back-portal');
if (LOCKED_SESSION) {
  if (backPortalEl) backPortalEl.remove();
  armBrowserBackGuard();
} else if (backPortalEl) {
  backPortalEl.addEventListener('click', (e) => {
    if (!state.scoreSubmitted) {
      e.preventDefault();
      soundFX.tick(640);
      openScoreSubmissionModal({ exitUrl: '/', reason: 'beforeBack' });
    }
  });
}

document.getElementById('btn-submit-score').addEventListener('click', () => {
  soundFX.tick(680);
  openScoreSubmissionModal({ exitUrl: null, reason: 'manual' });
});

document.getElementById('btn-eye-guide').addEventListener('click', () => {
  soundFX.tick(640);
  openEyeGuideModal();
});
document.getElementById('btn-dashboard').addEventListener('click', () => {
  soundFX.tick(620);
  openDashboardModal();
});
document.getElementById('btn-upgrades').addEventListener('click', () => {
  soundFX.tick(660);
  openUpgradesModal();
});
document.getElementById('btn-sound').addEventListener('click', (e) => {
  soundFX.muted = !soundFX.muted;
  e.target.textContent = soundFX.muted ? '🔇' : '🔊';
});
document.getElementById('modal-backdrop').addEventListener('click', (e) => {
  if (e.target.id === 'modal-backdrop' && e.currentTarget.dataset.locked !== '1') {
    closeModal();
  }
});

setupMobileAutoLandscape();
loadCustomer(CUSTOMERS[0]);
openWelcomeRegistrationModal();
