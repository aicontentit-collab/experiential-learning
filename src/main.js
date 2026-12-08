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

function getSelectedFrame() {
  return SHELF_FRAMES.find((f) => f.id === state.selectedFrameId) || SHELF_FRAMES[0];
}

const storeStage = new StoreStage(document.getElementById('store-stage'), {
  onSelectFrame: (frameId) => {
    soundFX.tick(690);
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

function spawnFloatingPopups(messages) {
  const layer = document.getElementById('fx-layer');
  const btn = document.getElementById('btn-complete-sale');
  const rect = btn ? btn.getBoundingClientRect() : { left: window.innerWidth * 0.78, top: window.innerHeight * 0.8 };

  messages.forEach((msg, idx) => {
    const el = document.createElement('div');
    el.className = `float-fx ${msg.tone || 'gold'}`;
    el.textContent = msg.text;
    el.style.left = `${rect.left + rect.width * 0.35 + (idx - 1) * 42}px`;
    el.style.top = `${rect.top - 10 - idx * 24}px`;
    el.style.animationDelay = `${idx * 90}ms`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1450);
  });
}

function openCustomerPOV() {
  soundFX.tick(720);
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
  document.getElementById('stat-level').textContent = `Lv.${lvl.current.level} ${lvl.current.title}`;
  document.getElementById('xp-bar').style.width = `${lvl.pct}%`;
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
    queueEl.innerHTML = `<span class="walkin-badge">Walk-In #${state.customerIdx + 1}</span>`;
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
    <div class="counter-tray-card">
      <div class="tray-head-line">
        <strong>🕶️ ${frame.name}</strong>
        <span class="frame-cost-tag">${frame.extraCost > 0 ? `+₹${frame.extraCost} Frame` : 'Base Frame'}</span>
      </div>
      <p class="tray-sub-hint">Click any glasses on the left shelves to switch frames!</p>

      <div class="counter-lens-row">
        <button class="mini-lens-btn ${state.selectedLensShape === 'concave' ? 'selected' : ''}" data-counter-shape="concave">
          Concave (−)
        </button>
        <button class="mini-lens-btn ${state.selectedLensShape === 'convex' ? 'selected' : ''}" data-counter-shape="convex">
          Convex (+)
        </button>
      </div>

      <button class="enter-pov-btn ${sim.isExactMatch ? 'focused' : ''}" id="btn-enter-pov">
        ${
          sim.isExactMatch
            ? `✓ ${signedPower > 0 ? '+' : ''}${signedPower.toFixed(1)} D Locked! (Re-check Customer POV)`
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
            <button class="spray-addon-btn ${state.applyCoatingAddon ? 'applied' : ''}" id="btn-coating-spray">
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
            <button class="coin-btn" id="btn-minus-10">−₹10</button>
            <input
              type="range"
              id="slider-sell-price"
              min="${sliderMin}"
              max="${sliderMax}"
              step="10"
              value="${state.sellingPrice}"
            />
            <button class="coin-btn" id="btn-plus-10">+₹10</button>
          </div>

          <div class="register-footer">
            <span class="haggle-pill ${haggle.tone}" id="price-value-pill">${haggle.label}</span>
            <button class="ring-sale-btn" id="btn-complete-sale">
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

    const popups = [
      { text: `+₹${evalRes.unitProfit + tip} PROFIT`, tone: 'green' },
      { text: `⭐ +${xpEarned} XP`, tone: 'gold' }
    ];
    if (tip > 0) popups.push({ text: `🔥 +₹${tip} STREAK TIP!`, tone: 'flame' });
    spawnFloatingPopups(popups);

    const cashPill = document.getElementById('cash-pill');
    cashPill.classList.remove('cash-pop');
    void cashPill.offsetWidth;
    cashPill.classList.add('cash-pop');
  } else {
    soundFX.errorBuzz();
    state.streak = 0;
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
    accepted: evalRes.accepted
  });

  const sumSat = state.salesHistory.reduce((acc, r) => acc + r.satisfaction, 0);
  state.satisfactionAvg = Math.round(sumSat / state.salesHistory.length);

  const newlyEarned = checkAndAwardRewards();
  renderTopBar();
  showSaleOutcomeModal(evalRes, costInfo, tip, xpEarned, newlyEarned);
}

// --- Modals ---
function openModal(html) {
  const backdrop = document.getElementById('modal-backdrop');
  const box = document.getElementById('modal-box');
  box.innerHTML = html;
  backdrop.classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden');
}

function showSaleOutcomeModal(evalRes, costInfo, tip, xpEarned, newlyEarned) {
  const c = state.customer;
  const maxBudget = getEffectiveBudget(c);
  const isFinalStoryCustomer = !state.endlessMode && state.customerIdx === CUSTOMERS.length - 1;
  const totalEarned = evalRes.unitProfit + tip;

  openModal(`
    <div class="modal-head">
      <h2>${evalRes.accepted ? '🎉 Sale Complete!' : '😔 Customer Walked Away'}</h2>
      <span class="role-badge">${c.name} • +${xpEarned} XP</span>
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
        <span>${evalRes.accepted ? 'Total Profit' : 'Lost Sale'}</span>
        <strong style="color:${totalEarned > 0 ? '#15803d' : '#b91c1c'};">
          ${totalEarned >= 0 ? '+' : '−'}₹${Math.abs(totalEarned)}
        </strong>
      </div>
      <div class="econ-box">
        <span>Satisfaction</span>
        <strong>${evalRes.satisfaction}%</strong>
      </div>
      <div class="econ-box">
        <span>Store Cash</span>
        <strong style="color:#0f766e;">₹${state.storeCash.toLocaleString('en-IN')}</strong>
      </div>
    </div>

    ${
      evalRes.accepted
        ? `<div class="guide-strip good">
            Sold for <strong>₹${evalRes.sellingPrice}</strong> − Cost <strong>₹${costInfo.total}</strong>${
            tip > 0 ? ` + Streak Tip <strong>₹${tip}</strong>` : ''
          } = <strong>+₹${totalEarned}</strong>!
          </div>`
        : `<div class="guide-strip bad">
            Pricing within ${c.name}'s ₹${maxBudget} budget keeps your streak alive and builds store reputation.
          </div>`
    }

    ${
      newlyEarned.length > 0
        ? `<div class="reward-banner">
            <strong>🏅 New Badge Unlocked!</strong>
            ${newlyEarned.map((r) => `<span>${r.icon} ${r.title} — ${r.desc}</span>`).join('')}
          </div>`
        : ''
    }

    <div class="action-footer">
      <button class="nav-btn" id="modal-open-upgrades">🏪 Upgrades &amp; Crates</button>
      <button class="cta-btn" id="modal-next-cust">
        ${isFinalStoryCustomer ? 'View Final Report →' : 'Next Customer →'}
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
    openFinalSummaryModal();
    return;
  }
  state.customerIdx += 1;
  const nextCust =
    state.customerIdx < CUSTOMERS.length
      ? CUSTOMERS[state.customerIdx]
      : generateWalkInCustomer(state.customerIdx);
  loadCustomer(nextCust);
}

function openDashboardModal() {
  const grossProfit = state.totalRevenue - state.totalCogs + state.totalTips;
  const marginPct = state.totalRevenue > 0 ? Math.round((grossProfit / state.totalRevenue) * 100) : 0;

  openModal(`
    <div class="modal-head">
      <h2>📊 Store Ledger &amp; Performance</h2>
      <button class="close-btn" id="btn-close-modal" aria-label="Close">✕</button>
    </div>

    <div class="econ-trio">
      <div class="econ-box"><span>Revenue</span><strong>₹${state.totalRevenue}</strong></div>
      <div class="econ-box"><span>Lens + Frame Cost</span><strong>₹${state.totalCogs}</strong></div>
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
          <div class="chart-card">
            <div class="chart-title">Profit &amp; Reputation by Customer</div>
            <div class="mini-bars">
              ${state.salesHistory
                .map((r) => {
                  const barH = Math.max(8, Math.min(54, Math.round((Math.max(0, r.profit) / 300) * 54)));
                  return `
                    <div class="mini-bar-col">
                      <span class="mini-bar-val">${r.accepted ? `+₹${r.profit}` : 'Walked'}</span>
                      <div class="mini-bar-fill ${r.accepted ? '' : 'missed'}" style="height:${barH}px;"></div>
                      <span class="mini-bar-name">${r.name.split(' ')[0]}</span>
                      <span class="mini-bar-sat">${r.satisfaction}%</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>

          <table class="history-table">
            <thead><tr><th>Customer</th><th>Rx</th><th>Cost</th><th>Sold</th><th>Profit</th><th>Sat.</th></tr></thead>
            <tbody>
              ${state.salesHistory
                .map(
                  (r) =>
                    `<tr>
                      <td>${r.name}</td>
                      <td>${r.condition}</td>
                      <td>₹${r.cost}</td>
                      <td>${r.accepted ? `₹${r.price}` : '—'}</td>
                      <td style="color:${r.profit > 0 ? '#15803d' : '#b91c1c'}; font-weight:800;">
                        ${r.accepted ? `+₹${r.profit}` : '₹0'}
                      </td>
                      <td>${r.satisfaction}%</td>
                    </tr>`
                )
                .join('')}
            </tbody>
          </table>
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
      <button class="close-btn" id="btn-close-modal" aria-label="Close">✕</button>
    </div>

    <div class="guide-strip">
      Store Cash: <strong>₹${state.storeCash.toLocaleString('en-IN')}</strong> — reinvest earnings into equipment &amp; wholesale crates!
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
          <button class="cta-btn" data-buy="${u.id}" ${owned || !affordable ? 'disabled' : ''}>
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
        <button class="step-pill pack-btn" data-pack="concave" ${!canAffordPack ? 'disabled' : ''}>
          Buy 3 · ₹${BULK_PACK.pricePerPack}
        </button>
      </div>
      <div class="upgrade-row">
        <div>
          <strong>3× Convex (+) Crate</strong>
          <p class="upgrade-desc">In stock: <strong>${state.inventory.convex}</strong> lenses</p>
        </div>
        <button class="step-pill pack-btn" data-pack="convex" ${!canAffordPack ? 'disabled' : ''}>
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
      <button class="close-btn" id="btn-close-modal" aria-label="Close">✕</button>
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
      <strong>Power Formula:</strong> <strong>P = 1 / f (meters)</strong>. Stronger prescriptions (±3.0 D, ±4.0 D) bend light more sharply!
    </div>

    <div class="action-footer" style="justify-content:flex-end;">
      <button class="cta-btn" id="btn-guide-back">Back to Shop →</button>
    </div>
  `);

  document.getElementById('btn-close-modal').addEventListener('click', closeModal);
  document.getElementById('btn-guide-back').addEventListener('click', closeModal);
}

function openFinalSummaryModal() {
  const netProfit = state.totalRevenue - state.totalCogs + state.totalTips;
  const scienceScore = Math.round((state.accurateFirstTryCount / CUSTOMERS.length) * 100);
  const financialScore = Math.min(100, Math.max(0, Math.round((netProfit / 750) * 100)));
  const overall = Math.round(scienceScore * 0.35 + state.satisfactionAvg * 0.35 + financialScore * 0.3);
  const rank =
    overall >= 85 ? 'Master Eyewear Founder' : overall >= 68 ? 'Rising Optician' : 'Apprentice Shopkeeper';

  openModal(`
    <div class="modal-head">
      <h2>🏆 Optic Emporium — Shift Complete!</h2>
      <span class="role-badge">${rank}</span>
    </div>

    <p class="modal-lead">
      You served all ${CUSTOMERS.length} customers! True eyewear entrepreneurship balances <strong>optical science</strong>, <strong>customer trust</strong>, and <strong>sustainable profit</strong>.
    </p>

    <div class="econ-trio">
      <div class="econ-box"><span>Science Accuracy</span><strong>${scienceScore}%</strong></div>
      <div class="econ-box"><span>Reputation</span><strong>${state.satisfactionAvg}%</strong></div>
      <div class="econ-box"><span>Net Profit + Tips</span><strong style="color:#15803d;">+₹${netProfit}</strong></div>
    </div>

    <div class="guide-strip good">
      Final Cash: <strong>₹${state.storeCash.toLocaleString('en-IN')}</strong> · Shop Level: <strong>Lv.${
    getLevelInfo().current.level
  }</strong> · Score: <strong>${overall}/100</strong>
    </div>

    <div class="modal-subhead">Badges &amp; Rewards (${state.earnedRewards.size}/${REWARDS.length})</div>
    <div class="badges-grid">
      ${REWARDS.map((r) => {
        const earned = state.earnedRewards.has(r.id);
        return `
          <div class="badge-pill ${earned ? 'earned' : 'locked'}">
            <span>${r.icon}</span>
            <div>
              <strong>${r.title}</strong>
              <small>${r.desc}</small>
            </div>
          </div>
        `;
      }).join('')}
    </div>

    <div class="action-footer">
      <button class="nav-btn" id="btn-restart-game">↻ New Shift</button>
      <button class="cta-btn" id="btn-endless-mode">Continue Endless Walk-Ins →</button>
    </div>
  `);

  document.getElementById('btn-restart-game').addEventListener('click', () => {
    closeModal();
    state.customerIdx = 0;
    state.storeCash = 500;
    state.satisfactionAvg = 80;
    state.xp = 20;
    state.streak = 0;
    state.totalRevenue = 0;
    state.totalCogs = 0;
    state.totalTips = 0;
    state.accurateFirstTryCount = 0;
    state.salesHistory = [];
    state.upgrades = new Set();
    state.inventory = { concave: 0, convex: 0 };
    state.earnedRewards = new Set();
    state.endlessMode = false;
    loadCustomer(CUSTOMERS[0]);
  });

  document.getElementById('btn-endless-mode').addEventListener('click', () => {
    closeModal();
    state.endlessMode = true;
    state.customerIdx += 1;
    loadCustomer(generateWalkInCustomer(state.customerIdx));
  });
}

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
  if (e.target.id === 'modal-backdrop') closeModal();
});

loadCustomer(CUSTOMERS[0]);
