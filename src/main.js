import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './styles/main.css';

import { CUSTOMERS, SHOPKEEPER_CLIPS, generateWalkInCustomer } from './data/customers.js';
import {
  BULK_PACK,
  CONCAVE_FRAMES,
  CONVEX_FRAMES,
  STORE_UPGRADES,
  computeFrameEconomics,
  evaluateComprehensiveCaseScore,
  getFrameById,
  getSignedPower,
  simulateVisionCorrection
} from './game/OpticsEngine.js';
import { CustomerPOVOverlay } from './components/CustomerPOVOverlay.js';
import { StoreStage, renderFrameMiniSVG } from './components/StoreStage.js';
import { soundFX } from './utils/SoundFX.js';
import { voiceManager } from './utils/VoiceManager.js';
import {
  getActiveInviteCode,
  isLockedPlayerSession,
  submitPlayerScore
} from './utils/LeaderboardClient.js';

const LOCKED_SESSION = isLockedPlayerSession();

const SHOP_LEVELS = [
  { level: 1, xpNeeded: 0, title: 'Corner Shop' },
  { level: 2, xpNeeded: 90, title: 'Trusted Clinic' },
  { level: 3, xpNeeded: 210, title: 'Master Studio' },
  { level: 4, xpNeeded: 360, title: 'Premier Emporium' }
];

const state = {
  customerIdx: 0,
  customer: CUSTOMERS[0],
  endlessMode: false,

  // Story phases:
  // 'empty_shop' -> 'walking_in' -> 'intro_dialogue' -> 'await_catalog'
  // -> 'chart_focus' -> 'billing_dialogue' -> 'ready_to_bill' -> 'walking_to_pos' -> 'pos_billing'
  phase: 'empty_shop',
  dialogue: null,
  budgetRevealed: false,
  showCustomer: false,
  walkEntrance: false,
  showGlasses: false,

  // Shopkeeper & Countertop POS Machine state
  shopkeeperStation: 'consult', // 'consult' | 'walk_to_pos' | 'at_pos'
  isBillingActive: false,
  billAmount: 0,

  // Selection & Scoring tracking
  initialLensShape: null,
  selectedLensShape: null,
  selectedFrameId: null,
  selectedPowerMag: 1.0,

  // Entrepreneur Economics, Upgrades & Crates
  score: 0,
  storeCash: 500,
  xp: 20,
  totalRevenue: 0,
  totalCogs: 0,
  totalTips: 0,
  satisfactionAvg: 92,
  accurateFirstTryCount: 0,
  salesHistory: [],
  upgrades: new Set(),
  inventory: { concave: 0, convex: 0 },

  // Leaderboard & Upfront Player Registration
  scoreSubmitted: false,
  lastSubmittedResult: null,
  inviteCode: getActiveInviteCode() || 'DIRECT',
  sessionEntryId: `plr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  playerRegistered: false,
  savedPlayerName: '',
  savedPlayerPhone: '',
  backGuardArmed: false
};

let storyRunToken = 0;
let pendingDialogueAdvance = null;

function getLevelInfo() {
  let current = SHOP_LEVELS[0];
  let next = null;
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

function getEffectiveCustomerBudget(customer = state.customer) {
  return (customer?.maxBudget || 340) + (state.upgrades.has('coater') ? 50 : 0);
}

function setupMobileAutoLandscape() {
  const applyLandscapeClass = () => {
    const isSmallDevice = Math.min(window.innerWidth, window.innerHeight) <= 560;
    document.documentElement.classList.toggle('mobile-game-device', isSmallDevice);
  };
  applyLandscapeClass();
  window.addEventListener('resize', applyLandscapeClass);

  const tryLockLandscape = () => {
    if (Math.min(window.innerWidth, window.innerHeight) <= 560) {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        screen.orientation.lock('landscape').catch(() => {});
      }
    }
  };
  document.addEventListener('pointerdown', tryLockLandscape, { once: true });
}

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
    openScoreSubmissionModal({ exitUrl: null });
    return;
  }
  if (!state.scoreSubmitted && (state.salesHistory.length > 0 || state.score > 0)) {
    try {
      window.history.pushState({ opticGameGuard: true }, '');
    } catch {
      // ignore
    }
    openScoreSubmissionModal({ exitUrl: '/' });
  }
});

function getSelectedFrame() {
  return getFrameById(state.selectedFrameId);
}

// --- Stage & Studio Instances ---
const storeStage = new StoreStage(document.getElementById('store-stage'), {
  onAdvanceDialogue: () => {
    soundFX.tick(660);
    if (pendingDialogueAdvance) {
      const fn = pendingDialogueAdvance;
      pendingDialogueAdvance = null;
      voiceManager.stop();
      fn();
    }
  },
  onReplayVoice: () => {
    if (state.dialogue?.text) {
      const role =
        state.dialogue.speaker === 'shopkeeper'
          ? 'shopkeeper'
          : state.customer?.voiceProfile || 'aarav';
      voiceManager.speak(state.dialogue.text, role, state.dialogue.audioUrl || null);
    }
  }
});

const povOverlay = new CustomerPOVOverlay(document.getElementById('pov-overlay'), {
  onSelectShape: (nextShape) => {
    armBrowserBackGuard();
    if (state.selectedLensShape === nextShape) return;
    state.selectedLensShape = nextShape;
    const currentFrame = getSelectedFrame();
    const targetPool = nextShape === 'convex' ? CONVEX_FRAMES : CONCAVE_FRAMES;
    const matched = targetPool.find((f) => f.price === currentFrame.price) || targetPool[0];
    state.selectedFrameId = matched.id;
    soundFX.tick(640);
    renderFocusStudio(true);
  },
  onPowerInput: (mag) => {
    applyPowerChange(mag, false);
  },
  onPowerStep: (delta) => {
    const next = Math.round((state.selectedPowerMag + delta) * 2) / 2;
    applyPowerChange(Math.max(0.5, Math.min(4.0, next)), true);
  },
  onReopenCatalog: () => {
    soundFX.tick(620);
    document.getElementById('pov-overlay').classList.add('hidden');
    povOverlay.destroy();
    state.phase = 'await_catalog';
    renderAll();
    openLensFrameCatalogModal();
  },
  onConfirmLens: () => {
    soundFX.chimeSuccess();
    startPostFocusBillingDialogue();
  }
});

function applyPowerChange(newMag, playTick = false) {
  armBrowserBackGuard();
  const c = state.customer;
  const prevExact = simulateVisionCorrection(c, state.selectedLensShape, state.selectedPowerMag)
    .isExactMatch;
  state.selectedPowerMag = Math.max(0.5, Math.min(4.0, newMag));
  const sim = simulateVisionCorrection(c, state.selectedLensShape, state.selectedPowerMag);

  if (sim.isExactMatch && !prevExact) {
    soundFX.chimeSuccess();
  } else if (playTick) {
    soundFX.tick(650);
  }

  povOverlay.updateLive({
    customer: c,
    lensShape: state.selectedLensShape,
    powerMag: state.selectedPowerMag
  });
}

function renderFocusStudio(fullRebuild = true) {
  const c = state.customer;
  if (fullRebuild) {
    povOverlay.render({
      customer: c,
      lensShape: state.selectedLensShape,
      powerMag: state.selectedPowerMag,
      selectedFrame: getSelectedFrame(),
      effectiveBudget: getEffectiveCustomerBudget(c)
    });
  } else {
    povOverlay.updateLive({
      customer: c,
      lensShape: state.selectedLensShape,
      powerMag: state.selectedPowerMag
    });
  }
}

// --- HUD & Counter Tray Rendering ---
function renderTopBar() {
  const lvl = getLevelInfo();
  const lvlEl = document.getElementById('stat-level');
  if (lvlEl) lvlEl.textContent = `Lv.${lvl.current.level}`;
  const xpBar = document.getElementById('xp-bar');
  if (xpBar) xpBar.style.width = `${Math.max(12, lvl.pct)}%`;

  document.getElementById('stat-score').textContent = state.score.toLocaleString('en-IN');
  document.getElementById('stat-cash').textContent = `₹${state.storeCash.toLocaleString('en-IN')}`;

  const satBar = document.getElementById('sat-bar');
  if (satBar) satBar.style.width = `${state.satisfactionAvg}%`;
  const satVal = document.getElementById('stat-sat');
  if (satVal) satVal.textContent = `${state.satisfactionAvg}%`;

  const canBuySomething =
    state.storeCash >= BULK_PACK.pricePerPack ||
    STORE_UPGRADES.some((u) => !state.upgrades.has(u.id) && state.storeCash >= u.cost);
  const upgBadge = document.getElementById('upgrade-badge');
  if (upgBadge) {
    upgBadge.classList.toggle('hidden', !canBuySomething);
  }

  const queueEl = document.getElementById('queue-pips');
  if (state.endlessMode) {
    queueEl.innerHTML = `<span class="walkin-badge">Customer #${state.customerIdx + 1}</span>`;
  } else {
    queueEl.innerHTML = CUSTOMERS.map((cust, idx) => {
      const cls =
        idx < state.customerIdx ? 'done' : idx === state.customerIdx ? 'current' : 'upcoming';
      return `<span class="q-pip ${cls}" title="${cust.name}"></span>`;
    }).join('');
  }
}

function renderWorldStage() {
  const sim =
    state.selectedLensShape && state.selectedPowerMag > 0
      ? simulateVisionCorrection(state.customer, state.selectedLensShape, state.selectedPowerMag)
      : null;

  storeStage.render({
    customer: state.customer,
    showCustomer: state.showCustomer,
    walkEntrance: state.walkEntrance,
    showGlasses: state.showGlasses,
    selectedFrame: state.selectedFrameId ? getSelectedFrame() : null,
    sim,
    dialogue: state.dialogue,
    budgetRevealed: state.budgetRevealed,
    effectiveBudget: getEffectiveCustomerBudget(state.customer),
    shopkeeperStation: state.shopkeeperStation,
    isBillingActive: state.isBillingActive,
    billAmount: state.billAmount
  });
}

function renderCounterDock() {
  const panel = document.getElementById('workstation-panel');
  const c = state.customer;

  if (state.phase === 'empty_shop') {
    panel.innerHTML = `
      <div class="counter-tray-card">
        <div class="tray-head-line">
          <strong>🏪 Shop Open &amp; Ready</strong>
        </div>
        <p class="tray-sub-hint">Waiting for your next young customer to walk through the door...</p>
      </div>
    `;
    return;
  }

  if (state.phase === 'walking_in') {
    panel.innerHTML = `
      <div class="counter-tray-card">
        <div class="tray-head-line">
          <strong>🚶 ${c.name} Entering Shop...</strong>
          <span class="frame-cost-tag">${c.role}</span>
        </div>
        <p class="tray-sub-hint">Walking up to your shop counter now...</p>
      </div>
    `;
    return;
  }

  if (state.phase === 'intro_dialogue') {
    panel.innerHTML = `
      <div class="counter-tray-card">
        <div class="tray-head-line">
          <strong>🎙️ Live Customer Consultation</strong>
          <span class="frame-cost-tag">🔊 Studio Voice</span>
        </div>
        <p class="tray-sub-hint">Listen to ${c.name}'s eye problem and lens budget!</p>
        <button type="button" class="enter-pov-btn" id="btn-skip-to-catalog">
          👓 Open Lens &amp; Frame Selection →
        </button>
      </div>
    `;
    document.getElementById('btn-skip-to-catalog')?.addEventListener('click', () => {
      soundFX.tick(660);
      storyRunToken += 1;
      pendingDialogueAdvance = null;
      voiceManager.stop();
      state.budgetRevealed = true;
      state.dialogue = null;
      state.phase = 'await_catalog';
      renderAll();
      openLensFrameCatalogModal();
    });
    return;
  }

  if (state.phase === 'await_catalog') {
    panel.innerHTML = `
      <div class="counter-tray-card">
        <div class="tray-head-line">
          <strong>👦 ${c.name}</strong>
          <span class="frame-cost-tag">Budget: ₹${getEffectiveCustomerBudget(c)}</span>
        </div>
        <p class="tray-sub-hint">${c.problemSummary}</p>
        <button type="button" class="enter-pov-btn" id="btn-open-catalog">
          👓 Choose Convex / Concave Lens &amp; Frame →
        </button>
      </div>
    `;
    document.getElementById('btn-open-catalog')?.addEventListener('click', () => {
      soundFX.tick(660);
      openLensFrameCatalogModal();
    });
    return;
  }

  if (state.phase === 'walking_to_pos') {
    panel.innerHTML = `
      <div class="counter-tray-card">
        <div class="tray-head-line">
          <strong>🧾 Moving to POS Billing Machine...</strong>
        </div>
        <p class="tray-sub-hint">Panning to the right-side cash register to bill ₹${getSelectedFrame().price}...</p>
      </div>
    `;
    return;
  }

  if (state.phase === 'billing_dialogue' || state.phase === 'ready_to_bill') {
    const frame = getSelectedFrame();
    const signedP = getSignedPower(state.selectedLensShape, state.selectedPowerMag);
    panel.innerHTML = `
      <div class="counter-tray-card">
        <div class="tray-head-line">
          <strong>👓 ${frame.name}</strong>
          <span class="frame-cost-tag">${signedP > 0 ? '+' : ''}${signedP.toFixed(1)} D • ₹${frame.price}</span>
        </div>
        <p class="tray-sub-hint">
          ${
            state.phase === 'billing_dialogue'
              ? 'Confirming cash billing with customer...'
              : `${c.name} approved! Walk to the POS Billing Machine to print the receipt.`
          }
        </p>
        <div class="counter-lens-row">
          <button type="button" class="mini-lens-btn" id="btn-recheck-focus">🔍 Re-check Chart</button>
          <button type="button" class="mini-lens-btn" id="btn-recheck-frame">👓 Change Frame</button>
        </div>
        <button type="button" class="ring-sale-btn pulse-cta" id="btn-do-cash-bill">
          🧾 Go to Billing Machine (₹${frame.price}) →
        </button>
      </div>
    `;

    document.getElementById('btn-recheck-focus')?.addEventListener('click', () => {
      storyRunToken += 1;
      voiceManager.stop();
      enterChartFocusStudio();
    });
    document.getElementById('btn-recheck-frame')?.addEventListener('click', () => {
      storyRunToken += 1;
      voiceManager.stop();
      state.dialogue = null;
      state.phase = 'await_catalog';
      renderAll();
      openLensFrameCatalogModal();
    });
    document.getElementById('btn-do-cash-bill')?.addEventListener('click', () => {
      storyRunToken += 1;
      voiceManager.stop();
      walkShopkeeperToPosAndBill();
    });
    return;
  }

  panel.innerHTML = '';
}

function renderAll() {
  renderTopBar();
  renderWorldStage();
  renderCounterDock();
}

// --- Continuous Neural Voiced Beat Sequencer ---
async function playVoicedBeat({ speaker, text, roleKey, audioUrl = null, nextLabel = 'Next ▶' }, runId) {
  if (runId !== storyRunToken) return { ok: false, clicked: false };
  state.dialogue = {
    speaker,
    text,
    audioUrl,
    speaking: true,
    showNextBtn: true,
    nextLabel
  };
  renderWorldStage();

  let manuallyAdvanced = false;
  const manualPromise = new Promise((resolve) => {
    pendingDialogueAdvance = () => {
      manuallyAdvanced = true;
      resolve();
    };
  });

  await Promise.race([voiceManager.speak(text, roleKey, audioUrl), manualPromise]);
  if (runId !== storyRunToken) return { ok: false, clicked: manuallyAdvanced };

  state.dialogue = {
    ...state.dialogue,
    speaking: false
  };
  renderWorldStage();

  if (!manuallyAdvanced) {
    let clickedDuringPause = false;
    const ok = await new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (pendingDialogueAdvance === advanceNow) {
          pendingDialogueAdvance = null;
        }
        resolve(runId === storyRunToken);
      }, 420);
      function advanceNow() {
        clickedDuringPause = true;
        clearTimeout(timer);
        resolve(runId === storyRunToken);
      }
      pendingDialogueAdvance = advanceNow;
    });
    if (!ok) return { ok: false, clicked: clickedDuringPause };
    manuallyAdvanced = clickedDuringPause;
  }
  return { ok: runId === storyRunToken, clicked: manuallyAdvanced };
}

// --- Full Customer Story Lifecycle ---
async function startCustomerStory(customer) {
  const runId = ++storyRunToken;
  voiceManager.stop();
  closeModal();
  document.getElementById('pov-overlay').classList.add('hidden');
  povOverlay.destroy();

  // Preload continuous studio MP3s for this customer immediately
  voiceManager.preloadClips([
    SHOPKEEPER_CLIPS.welcome,
    SHOPKEEPER_CLIPS.askBudget,
    customer.voiceClips?.problem,
    customer.voiceClips?.budget,
    customer.voiceClips?.billOk,
    customer.voiceClips?.billWarn
  ]);

  state.customer = customer;
  state.phase = 'walking_in';
  state.showCustomer = true;
  state.walkEntrance = true;
  state.showGlasses = false;
  state.budgetRevealed = false;
  state.dialogue = null;

  state.shopkeeperStation = 'consult';
  state.isBillingActive = false;
  state.billAmount = 0;

  state.initialLensShape = null;
  state.selectedLensShape = null;
  state.selectedFrameId = null;
  state.selectedPowerMag = 1.0;

  soundFX.doorBell();
  soundFX.footsteps(5, 270);
  renderAll();

  await new Promise((r) => setTimeout(r, 1580));
  if (runId !== storyRunToken) return;

  state.walkEntrance = false;
  state.phase = 'intro_dialogue';
  renderCounterDock();

  // Beat 1: Shopkeeper greets
  const b1 = await playVoicedBeat(
    {
      speaker: 'shopkeeper',
      text: '"Welcome to Optic Emporium! How can I help you today?"',
      roleKey: 'shopkeeper',
      audioUrl: SHOPKEEPER_CLIPS.welcome,
      nextLabel: 'Next ▶'
    },
    runId
  );
  if (!b1.ok) return;

  // Beat 2: Customer explains their vision problem
  const b2 = await playVoicedBeat(
    {
      speaker: 'customer',
      text: customer.problemSpeech,
      roleKey: customer.voiceProfile,
      audioUrl: customer.voiceClips?.problem || null,
      nextLabel: 'Next ▶'
    },
    runId
  );
  if (!b2.ok) return;

  // Beat 3: Shopkeeper asks for budget
  const b3 = await playVoicedBeat(
    {
      speaker: 'shopkeeper',
      text: '"Okay, I will help you with this! Can you please tell me your budget for your lenses?"',
      roleKey: 'shopkeeper',
      audioUrl: SHOPKEEPER_CLIPS.askBudget,
      nextLabel: 'Next ▶'
    },
    runId
  );
  if (!b3.ok) return;

  // Beat 4: Customer states budget -> Open 2-Column Convex/Concave + 12-Frame Popup!
  state.budgetRevealed = true;
  const b4 = await playVoicedBeat(
    {
      speaker: 'customer',
      text: customer.budgetSpeech,
      roleKey: customer.voiceProfile,
      audioUrl: customer.voiceClips?.budget || null,
      nextLabel: '👓 Select Lens & Frame ▶'
    },
    runId
  );
  if (!b4.ok) return;

  state.dialogue = null;
  state.phase = 'await_catalog';
  renderAll();
  openLensFrameCatalogModal();
}

// --- 2-Column Convex vs Concave + 12-Frame Catalog WITH Hover Toggle & Click Cost/Profit Confirm Popup ---
function renderHoverEconomicsBarHtml(frame, customer) {
  if (!frame) {
    return `<span>💡 <strong>Hover</strong> any frame to preview Cost &amp; Profit, or <strong>Click</strong> a frame to inspect &amp; confirm!</span>`;
  }
  const econ = computeFrameEconomics(frame, customer, {
    upgrades: state.upgrades,
    inventory: state.inventory
  });
  return `
    <div class="hover-econ-pills">
      <span class="he-name">👓 <strong>${frame.name}</strong> <small>(${econ.lensTypeLabel})</small></span>
      <span class="he-chip">Sell Price: <strong>₹${econ.sellingPrice}</strong></span>
      <span class="he-chip">Lens Cost: <strong>₹${econ.lensCost}</strong>${econ.lensSavings > 0 ? ` <em>(−₹${econ.lensSavings})</em>` : ''}</span>
      <span class="he-chip">Frame Cost: <strong>₹${econ.frameCost}</strong></span>
      <span class="he-chip">Glasses Cost: <strong>₹${econ.totalGlassesCost}</strong></span>
      <span class="he-profit ${econ.withinBudget ? 'good' : 'warn'}">
        Profit: <strong>${econ.netProfit >= 0 ? '+' : '−'}₹${Math.abs(econ.netProfit)}</strong>
        ${econ.withinBudget ? '✓ In Budget' : `⚠ Over ₹${econ.effectiveBudget}`}
      </span>
    </div>
  `;
}

function openFrameCostConfirmSubPopup(frame) {
  const c = state.customer;
  const econ = computeFrameEconomics(frame, c, {
    upgrades: state.upgrades,
    inventory: state.inventory
  });

  // Preload the exact price billing voice clip!
  voiceManager.preloadClips([SHOPKEEPER_CLIPS.billForPrice(frame.price)]);

  const host = document.getElementById('frame-confirm-overlay-slot');
  if (!host) return;

  host.innerHTML = `
    <div class="frame-confirm-backdrop" id="frame-confirm-subpopup">
      <div class="frame-confirm-card">
        <div class="fc-header">
          <div class="fc-preview-badge">
            ${renderFrameMiniSVG(frame)}
          </div>
          <div>
            <span class="fc-lens-pill ${frame.lensType}">${econ.lensTypeLabel}</span>
            <h4>${frame.name}</h4>
          </div>
        </div>

        <div class="fc-breakdown-table">
          <div class="fc-row">
            <span>Optical Lens Cost ${econ.usingCrate ? '<em>(Wholesale Crate ✓)</em>' : ''} ${state.upgrades.has('edger') ? '<em>(In-House Edger ✓)</em>' : ''}</span>
            <strong>₹${econ.lensCost}</strong>
          </div>
          <div class="fc-row">
            <span>Eyeglass Frame Cost</span>
            <strong>₹${econ.frameCost}</strong>
          </div>
          <div class="fc-row subtotal">
            <span>Total Cost of Glasses (Lens + Frame)</span>
            <strong>₹${econ.totalGlassesCost}</strong>
          </div>
          <div class="fc-row">
            <span>Customer Selling Price <small>(Max Budget: ₹${econ.effectiveBudget})</small></span>
            <strong style="color:${econ.withinBudget ? '#0b2d56' : '#b91c1c'};">₹${econ.sellingPrice}</strong>
          </div>
          ${
            econ.tipBonus > 0
              ? `<div class="fc-row">
                  <span>Boutique Mirrors Tip Bonus</span>
                  <strong style="color:#15803d;">+₹${econ.tipBonus}</strong>
                </div>`
              : ''
          }
          <div class="fc-profit-banner ${econ.withinBudget ? 'good' : 'warn'}">
            <div>
              <span>Estimated Net Profit</span>
              <small>${
                econ.withinBudget
                  ? `✓ Great fit within ${c.name}'s ₹${econ.effectiveBudget} budget!`
                  : `⚠ ₹${econ.sellingPrice - econ.effectiveBudget} over ${c.name}'s budget (lower budget score)`
              }</small>
            </div>
            <strong>${econ.netProfit >= 0 ? '+' : '−'}₹${Math.abs(econ.netProfit)}</strong>
          </div>
        </div>

        <div class="fc-actions">
          <button type="button" class="nav-btn" id="btn-select-another-frame">
            ↩ Select Another Frame
          </button>
          <button type="button" class="cta-btn" id="btn-confirm-frame-choice">
            ✓ Confirm &amp; Test Eye Chart →
          </button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-select-another-frame')?.addEventListener('click', () => {
    soundFX.tick(580);
    host.innerHTML = '';
  });

  document.getElementById('btn-confirm-frame-choice')?.addEventListener('click', () => {
    armBrowserBackGuard();
    if (!state.initialLensShape) {
      state.initialLensShape = frame.lensType;
    }
    state.selectedLensShape = frame.lensType;
    state.selectedFrameId = frame.id;
    soundFX.chimeSuccess();
    closeModal();
    enterChartFocusStudio();
  });
}

function openLensFrameCatalogModal() {
  const c = state.customer;
  const effBudget = getEffectiveCustomerBudget(c);

  const renderColumnCards = (framesList) =>
    framesList
      .map((f) => {
        const isSel = state.selectedFrameId === f.id;
        const econ = computeFrameEconomics(f, c, {
          upgrades: state.upgrades,
          inventory: state.inventory
        });
        return `
          <button
            type="button"
            class="catalog-frame-card ${isSel ? 'selected' : ''}"
            data-pick-frame="${f.id}"
          >
            <div class="catalog-svg-wrap">${renderFrameMiniSVG(f)}</div>
            <div class="catalog-card-meta">
              <strong class="catalog-frame-name">${f.name}</strong>
              <span class="catalog-price-tag">₹${f.price}</span>
            </div>
            <div class="catalog-card-sub">
              <span>Cost ₹${econ.totalGlassesCost}</span>
              <strong class="${econ.withinBudget ? 'prof-ok' : 'prof-warn'}">+₹${econ.netProfit} Profit</strong>
            </div>
          </button>
        `;
      })
      .join('');

  openModal(
    `
    <div class="catalog-modal-inner">
      <div class="modal-head">
        <div>
          <h2>👓 Choose Lens Type &amp; Frame</h2>
          <p class="catalog-sub-clue">👦 <strong>${c.name}:</strong> ${c.problemSummary}</p>
        </div>
        <div class="catalog-head-right">
          <button type="button" class="nav-btn upgrade-mini-trigger" id="btn-catalog-upgrades">
            🏪 Upgrades &amp; Crates
          </button>
          <span class="budget-target-badge">💰 ${c.name}'s Budget: <strong>₹${effBudget}</strong></span>
          <button type="button" class="close-btn" id="btn-close-catalog" aria-label="Close">✕</button>
        </div>
      </div>

      <div class="catalog-two-cols">
        <!-- Left Side: Convex (+) Lenses + 6 Frames -->
        <section class="catalog-lens-col convex-col">
          <div class="catalog-col-header">
            <div>
              <h3>Convex (+) Lenses</h3>
              <small>Converging • Crate Stock: <strong>${state.inventory.convex}</strong></small>
            </div>
            <span class="col-count-pill">6 Frames</span>
          </div>
          <div class="catalog-frames-grid">
            ${renderColumnCards(CONVEX_FRAMES)}
          </div>
        </section>

        <!-- Right Side: Concave (−) Lenses + 6 Frames -->
        <section class="catalog-lens-col concave-col">
          <div class="catalog-col-header">
            <div>
              <h3>Concave (−) Lenses</h3>
              <small>Diverging • Crate Stock: <strong>${state.inventory.concave}</strong></small>
            </div>
            <span class="col-count-pill">6 Frames</span>
          </div>
          <div class="catalog-frames-grid">
            ${renderColumnCards(CONCAVE_FRAMES)}
          </div>
        </section>
      </div>

      <!-- Live Hover Cost & Profit Toggle Bar -->
      <div class="catalog-hover-econ-bar" id="catalog-sel-readout">
        ${renderHoverEconomicsBarHtml(state.selectedFrameId ? getSelectedFrame() : null, c)}
      </div>

      <!-- Slot for Click Confirmation Cost/Profit Breakdown Popup -->
      <div id="frame-confirm-overlay-slot"></div>
    </div>
  `,
    { wideCatalog: true }
  );

  document.getElementById('btn-close-catalog')?.addEventListener('click', closeModal);

  document.getElementById('btn-catalog-upgrades')?.addEventListener('click', () => {
    soundFX.tick(650);
    openUpgradesModal(() => openLensFrameCatalogModal());
  });

  const readoutEl = document.getElementById('catalog-sel-readout');

  document.querySelectorAll('[data-pick-frame]').forEach((card) => {
    const frameObj = getFrameById(card.dataset.pickFrame);

    // Live Hover Economics Toggle!
    card.addEventListener('mouseenter', () => {
      if (readoutEl) {
        readoutEl.innerHTML = renderHoverEconomicsBarHtml(frameObj, c);
      }
    });

    card.addEventListener('focus', () => {
      if (readoutEl) {
        readoutEl.innerHTML = renderHoverEconomicsBarHtml(frameObj, c);
      }
    });

    // Click -> Highlight card & open the explicit Cost & Profit Confirmation Popup!
    card.addEventListener('click', () => {
      soundFX.tick(680);
      document.querySelectorAll('[data-pick-frame]').forEach((el) => {
        el.classList.toggle('selected', el.dataset.pickFrame === frameObj.id);
      });
      if (readoutEl) {
        readoutEl.innerHTML = renderHoverEconomicsBarHtml(frameObj, c);
      }
      openFrameCostConfirmSubPopup(frameObj);
    });
  });
}

function enterChartFocusStudio() {
  state.phase = 'chart_focus';
  state.dialogue = null;
  document.getElementById('pov-overlay').classList.remove('hidden');
  renderFocusStudio(true);
}

// --- Post-Focus Voiced Billing Dialogue + Shopkeeper Walking to Counter POS Billing Machine ---
async function startPostFocusBillingDialogue() {
  const runId = ++storyRunToken;
  document.getElementById('pov-overlay').classList.add('hidden');
  povOverlay.destroy();

  const c = state.customer;
  const frame = getSelectedFrame();
  const effBudget = getEffectiveCustomerBudget(c);
  const sim = simulateVisionCorrection(c, state.selectedLensShape, state.selectedPowerMag);

  state.phase = 'billing_dialogue';
  state.showGlasses = true;
  state.shopkeeperStation = 'consult';
  state.isBillingActive = false;
  renderAll();

  // Beat 5: Shopkeeper asks "Should I bill it in cash?"
  const b5 = await playVoicedBeat(
    {
      speaker: 'shopkeeper',
      text: `"Your glasses are fitted! Should I bill it in cash for ${frame.price} rupees?"`,
      roleKey: 'shopkeeper',
      audioUrl: SHOPKEEPER_CLIPS.billForPrice(frame.price),
      nextLabel: 'Next ▶'
    },
    runId
  );
  if (!b5.ok) return;

  // Beat 6: Customer replies "Yeah, you can do it!"
  const isHappy = sim.isExactMatch && frame.price <= effBudget;
  const customerReply = isHappy ? c.billConfirmSpeech : c.billWarnSpeech;
  const customerClip = isHappy ? c.voiceClips?.billOk : c.voiceClips?.billWarn;

  const b6 = await playVoicedBeat(
    {
      speaker: 'customer',
      text: customerReply,
      roleKey: c.voiceProfile,
      audioUrl: customerClip || null,
      nextLabel: '🧾 Go to Billing Machine ▶'
    },
    runId
  );
  if (!b6.ok) return;

  if (b6.clicked) {
    walkShopkeeperToPosAndBill();
    return;
  }

  state.phase = 'ready_to_bill';
  state.dialogue = {
    speaker: 'customer',
    text: customerReply,
    audioUrl: customerClip || null,
    speaking: false,
    showNextBtn: true,
    nextLabel: '🧾 Walk to Billing Machine ▶'
  };
  pendingDialogueAdvance = () => walkShopkeeperToPosAndBill();
  renderAll();
}

function spawnFloatingPoints(text, left = '76%') {
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  const el = document.createElement('div');
  el.className = 'float-fx';
  el.style.left = left;
  el.style.top = '26%';
  el.style.color = '#d60b1a';
  el.textContent = text;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1350);
}

/**
 * Animates the Shopkeeper visibly walking across behind the counter to the POS Billing Machine,
 * activates the countertop thermal receipt printer, updates Store Cash / Crates / XP / Score,
 * and opens the POS Billing Machine Terminal & Receipt view!
 */
async function walkShopkeeperToPosAndBill() {
  const runId = ++storyRunToken;
  const c = state.customer;
  const frame = getSelectedFrame();
  const signedP = getSignedPower(state.selectedLensShape, state.selectedPowerMag);

  const evalCase = evaluateComprehensiveCaseScore(c, {
    initialLensShape: state.initialLensShape || state.selectedLensShape,
    finalLensShape: state.selectedLensShape,
    powerMag: state.selectedPowerMag,
    selectedFrame: frame,
    upgrades: state.upgrades,
    inventory: state.inventory
  });

  // Step 1: Shopkeeper walks visibly from consultation spot over to the Counter POS Billing Machine!
  state.phase = 'walking_to_pos';
  state.dialogue = null;
  state.shopkeeperStation = 'walk_to_pos';
  state.isBillingActive = false;
  state.billAmount = evalCase.price;
  soundFX.footsteps(4, 230);
  renderAll();

  await new Promise((r) => setTimeout(r, 980));
  if (runId !== storyRunToken) return;

  // Step 2: Shopkeeper arrives at POS Machine -> Countertop screen lights up & ejects mini receipt!
  state.phase = 'pos_billing';
  state.shopkeeperStation = 'at_pos';
  state.isBillingActive = true;
  soundFX.registerBeep();
  soundFX.receiptPrint();

  // Apply financial & score updates
  if (evalCase.usingCrate && state.inventory[state.selectedLensShape] > 0) {
    state.inventory[state.selectedLensShape] -= 1;
    // Lens was already paid for when crate was bought; deduct only frameCost now
    state.storeCash += evalCase.price + evalCase.tipBonus - evalCase.frameCost;
  } else {
    state.storeCash += evalCase.netProfit;
  }

  state.totalRevenue += evalCase.price;
  state.totalCogs += evalCase.cost;
  state.totalTips += evalCase.tipBonus;
  state.xp += evalCase.sim.isExactMatch ? 45 : 20;
  state.score += evalCase.totalPoints;
  state.scoreSubmitted = false;

  if (evalCase.lensPts === 350 && evalCase.focusPts === 350) {
    state.accurateFirstTryCount += 1;
  }

  const receiptNo = `OE-${101 + state.salesHistory.length}`;
  state.salesHistory.push({
    receiptNo,
    name: c.name,
    condition: `${c.condition} (${c.prescriptionLabel})`,
    fittedLens: `${state.selectedLensShape === 'convex' ? 'Convex' : 'Concave'} (${
      signedP > 0 ? '+' : ''
    }${signedP.toFixed(1)} D)`,
    frameName: frame.name,
    price: evalCase.price,
    cost: evalCase.cost,
    budget: evalCase.budget,
    profit: evalCase.netProfit,
    satisfaction: evalCase.satisfaction,
    points: evalCase.totalPoints
  });

  const sumSat = state.salesHistory.reduce((acc, r) => acc + r.satisfaction, 0);
  state.satisfactionAvg = Math.round(sumSat / state.salesHistory.length);

  spawnFloatingPoints(`+${evalCase.totalPoints} PTS  •  +₹${evalCase.netProfit} PROFIT`, '74%');
  renderAll();

  await new Promise((r) => setTimeout(r, 620));
  if (runId !== storyRunToken) return;

  openAnimatedBillingReceiptModal(c, frame, signedP, receiptNo, evalCase);
}

function openAnimatedBillingReceiptModal(customer, frame, signedPower, receiptNo, evalCase) {
  const isFinalStoryCustomer =
    !state.endlessMode && state.customerIdx >= CUSTOMERS.length - 1;

  openModal(
    `
    <div class="modal-head">
      <h2>🧾 POS Billing Machine — Receipt #${receiptNo}</h2>
      <span class="role-badge">🏆 +${evalCase.totalPoints} PTS • +₹${evalCase.netProfit} Profit</span>
    </div>

    <div class="pos-progress-steps">
      <span class="pos-step active" id="pos-st-1">1. At POS Machine ✓</span>
      <span class="pos-step" id="pos-st-2">2. Cash Billed (₹${evalCase.price})</span>
      <span class="pos-step" id="pos-st-3">3. Receipt Printed ✓</span>
    </div>

    <div class="billing-receipt-grid">
      <!-- Animated Thermal POS Receipt Printer -->
      <div class="thermal-printer-housing">
        <div class="printer-slot-bar"></div>
        <div class="printed-receipt-paper" id="printed-receipt-paper">
          <div class="receipt-shop-title">OPTIC EMPORIUM</div>
          <div class="receipt-sub">OFFICIAL CASH RECEIPT • #${receiptNo}</div>
          <div class="receipt-divider"></div>
          <div class="receipt-line"><span>Customer</span><strong>${customer.name}</strong></div>
          <div class="receipt-line">
            <span>Optical Lens</span>
            <strong>${state.selectedLensShape === 'convex' ? 'Convex (+)' : 'Concave (−)'} ${
              signedPower > 0 ? '+' : ''
            }${signedPower.toFixed(1)} D</strong>
          </div>
          <div class="receipt-line"><span>Frame (${frame.name})</span><strong>₹${evalCase.frameCost} cost</strong></div>
          <div class="receipt-line"><span>Lens Making Cost</span><strong>₹${evalCase.lensCost} cost</strong></div>
          <div class="receipt-divider"></div>
          <div class="receipt-line total"><span>CASH PAID</span><strong>₹${evalCase.price}</strong></div>
          <div class="receipt-line" style="color:#15803d;font-weight:900;">
            <span>SHOP NET PROFIT</span>
            <strong>+₹${evalCase.netProfit}</strong>
          </div>
          <div class="receipt-paid-stamp" id="receipt-paid-stamp">✓ PAID • RECEIPT GIVEN</div>
        </div>
      </div>

      <!-- Case-by-Case Score Breakdown -->
      <div class="case-score-breakdown-box">
        <div class="case-box-title">📊 Case-by-Case Score &amp; Profit Breakdown</div>

        <div class="case-score-item ${evalCase.lensTone}">
          <div class="case-item-top">
            <strong>1. Lens Type Selection</strong>
            <span>+${evalCase.lensPts} / 350</span>
          </div>
          <small>${evalCase.lensLabel}</small>
        </div>

        <div class="case-score-item ${evalCase.budgetTone}">
          <div class="case-item-top">
            <strong>2. Budget &amp; Profit Frame Pick</strong>
            <span>+${evalCase.budgetPts} / 300</span>
          </div>
          <small>${evalCase.budgetLabel}</small>
        </div>

        <div class="case-score-item ${evalCase.focusTone}">
          <div class="case-item-top">
            <strong>3. Reading Chart &amp; Retina Focus</strong>
            <span>+${evalCase.focusPts} / 350</span>
          </div>
          <small>${evalCase.focusLabel}</small>
        </div>

        ${
          evalCase.upgradeBonusPts > 0
            ? `<div class="case-score-item good">
                <div class="case-item-top">
                  <strong>🏪 Boutique Mirrors Upgrade Bonus</strong>
                  <span>+${evalCase.upgradeBonusPts}</span>
                </div>
                <small>✓ +₹${evalCase.tipBonus} Customer Tip &amp; +${evalCase.upgradeBonusPts} Bonus Points!</small>
              </div>`
            : ''
        }

        <div class="case-total-banner">
          <span>Total Score Earned</span>
          <strong>+${evalCase.totalPoints} PTS</strong>
        </div>
      </div>
    </div>

    <div class="action-footer" style="justify-content:space-between;">
      <button type="button" class="nav-btn upgrade-btn" id="btn-receipt-upgrades">
        🏪 Shop Upgrades &amp; Crates (Cash: ₹${state.storeCash})
      </button>
      <button type="button" class="cta-btn" id="btn-after-receipt">
        ${
          isFinalStoryCustomer
            ? '🏆 Submit Final Score &amp; View Leaderboard →'
            : '🚶 Welcome Next Customer →'
        }
      </button>
    </div>
  `,
    { wideCatalog: true, billingModal: true, clearStageBackdrop: true, lockBackdropClose: true }
  );

  setTimeout(() => {
    document.getElementById('pos-st-2')?.classList.add('active');
  }, 260);

  setTimeout(() => {
    document.getElementById('pos-st-3')?.classList.add('active');
    document.getElementById('receipt-paid-stamp')?.classList.add('stamped');
    soundFX.cashKaChing();
  }, 760);

  const advanceToNextCustomer = () => {
    voiceManager.stop();
    closeModal();
    if (isFinalStoryCustomer) {
      openScoreSubmissionModal({ exitUrl: null });
      return;
    }
    state.customerIdx += 1;
    const nextCustomer =
      state.customerIdx < CUSTOMERS.length
        ? CUSTOMERS[state.customerIdx]
        : generateWalkInCustomer(state.customerIdx);
    startCustomerStory(nextCustomer);
  };

  document.getElementById('btn-receipt-upgrades')?.addEventListener('click', () => {
    soundFX.tick(650);
    openUpgradesModal(() =>
      openAnimatedBillingReceiptModal(customer, frame, signedPower, receiptNo, evalCase)
    );
  });

  document.getElementById('btn-after-receipt')?.addEventListener('click', advanceToNextCustomer);
}

// --- Restored Store Upgrades & Wholesale Lens Crates Modal ---
function openUpgradesModal(onReturn = null) {
  const canAffordPack = state.storeCash >= BULK_PACK.pricePerPack;

  openModal(`
    <div class="modal-head">
      <h2>🏪 Shop Upgrades &amp; Wholesale Crates</h2>
      <button type="button" class="close-btn" id="btn-close-upgrades" aria-label="Close">✕</button>
    </div>

    <div class="guide-strip">
      Store Cash: <strong>₹${state.storeCash.toLocaleString('en-IN')}</strong> — Upgrades cut your lens making cost, raise customer budgets, and boost net profit &amp; score!
    </div>

    <div class="modal-subhead">Shop Equipment &amp; Showroom Upgrades</div>
    ${STORE_UPGRADES.map((u) => {
      const owned = state.upgrades.has(u.id);
      const affordable = state.storeCash >= u.cost;
      return `
        <div class="upgrade-row">
          <div>
            <strong>${u.name}</strong> <span class="role-badge">${u.badge}</span>
            <p class="upgrade-desc">${u.description}</p>
          </div>
          <button type="button" class="cta-btn" data-buy-upgrade="${u.id}" ${
            owned || !affordable ? 'disabled' : ''
          }>
            ${owned ? 'Owned ✓' : `Buy ₹${u.cost}`}
          </button>
        </div>
      `;
    }).join('')}

    <div class="modal-subhead">Wholesale Lens Crates (Saves ₹${BULK_PACK.savingsPerLens}/lens on Optical Lens Cost!)</div>
    <div class="bulk-pack-grid">
      <div class="upgrade-row">
        <div>
          <strong>3× Concave (−) Lens Crate</strong>
          <p class="upgrade-desc">In stock: <strong>${state.inventory.concave}</strong> lenses</p>
        </div>
        <button type="button" class="step-pill pack-btn" data-buy-crate="concave" ${
          !canAffordPack ? 'disabled' : ''
        }>
          Buy 3 · ₹${BULK_PACK.pricePerPack}
        </button>
      </div>
      <div class="upgrade-row">
        <div>
          <strong>3× Convex (+) Lens Crate</strong>
          <p class="upgrade-desc">In stock: <strong>${state.inventory.convex}</strong> lenses</p>
        </div>
        <button type="button" class="step-pill pack-btn" data-buy-crate="convex" ${
          !canAffordPack ? 'disabled' : ''
        }>
          Buy 3 · ₹${BULK_PACK.pricePerPack}
        </button>
      </div>
    </div>

    ${
      onReturn
        ? `<div class="action-footer" style="justify-content:flex-end;">
            <button type="button" class="cta-btn" id="btn-done-upgrades">← Back</button>
          </div>`
        : ''
    }
  `);

  const handleClose = () => {
    closeModal();
    if (onReturn) onReturn();
  };

  document.getElementById('btn-close-upgrades')?.addEventListener('click', handleClose);
  document.getElementById('btn-done-upgrades')?.addEventListener('click', handleClose);

  document.querySelectorAll('[data-buy-upgrade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.buyUpgrade;
      const upg = STORE_UPGRADES.find((u) => u.id === id);
      if (!upg || state.upgrades.has(id) || state.storeCash < upg.cost) return;

      state.storeCash -= upg.cost;
      state.upgrades.add(id);
      state.xp += 35;
      state.score += 150;
      state.scoreSubmitted = false;
      soundFX.chimeSuccess();
      renderAll();
      openUpgradesModal(onReturn);
    });
  });

  document.querySelectorAll('[data-buy-crate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const shape = btn.dataset.buyCrate;
      if (state.storeCash < BULK_PACK.pricePerPack) return;

      state.storeCash -= BULK_PACK.pricePerPack;
      state.inventory[shape] += BULK_PACK.units;
      state.xp += 20;
      state.score += 75;
      state.scoreSubmitted = false;
      soundFX.chimeSuccess();
      renderAll();
      openUpgradesModal(onReturn);
    });
  });
}

// --- Modal Helpers ---
function openModal(
  html,
  { lockBackdropClose = false, wideCatalog = false, billingModal = false, clearStageBackdrop = false } = {}
) {
  const backdrop = document.getElementById('modal-backdrop');
  const box = document.getElementById('modal-box');
  backdrop.dataset.locked = lockBackdropClose ? '1' : '0';
  backdrop.classList.toggle('clear-stage-backdrop', Boolean(clearStageBackdrop));
  box.classList.toggle('wide-catalog-modal', Boolean(wideCatalog));
  box.classList.toggle('billing-receipt-modal', Boolean(billingModal));
  box.innerHTML = html;
  backdrop.classList.remove('hidden');
}

function closeModal() {
  const backdrop = document.getElementById('modal-backdrop');
  const box = document.getElementById('modal-box');
  backdrop.dataset.locked = '0';
  backdrop.classList.remove('clear-stage-backdrop');
  box.classList.remove('wide-catalog-modal', 'billing-receipt-modal');
  backdrop.classList.add('hidden');
}

// --- Upfront Player Registration & Post-Submit Live Leaderboard ---
function openWelcomeRegistrationModal() {
  try {
    if (sessionStorage.getItem('exp_new_round_carry') === '1') {
      sessionStorage.removeItem('exp_new_round_carry');
      const saved = JSON.parse(sessionStorage.getItem('exp_player_profile') || 'null');
      if (saved?.name && saved?.phone) {
        state.savedPlayerName = saved.name;
        state.savedPlayerPhone = saved.phone;
        state.playerRegistered = true;
        soundFX.unlockAndStartMusic();
        voiceManager.unlock();
        startCustomerStory(CUSTOMERS[0]);
        return;
      }
    }
  } catch {
    // ignore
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
      Enter your <strong>Name</strong> and <strong>Contact Number</strong> to open your eyewear shop! Turn your volume up 🔊 to hear the continuous shopkeeper &amp; customer voices.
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
        🎮 Open Shop &amp; Start Game →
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

  const launchFirstCustomer = () => {
    soundFX.unlockAndStartMusic();
    voiceManager.unlock();
    closeModal();
    startCustomerStory(CUSTOMERS[0]);
  };

  if (!isMandatory) {
    document.getElementById('btn-skip-welcome')?.addEventListener('click', launchFirstCustomer);
    document
      .getElementById('btn-skip-welcome-link')
      ?.addEventListener('click', launchFirstCustomer);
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
    launchFirstCustomer();
  });
}

async function submitPreRegisteredScore({ exitUrl = null } = {}) {
  const servedCount = state.salesHistory.length;
  const netProfit = state.salesHistory.reduce((s, r) => s + (r.profit || 0), 0);
  const accuracyPct =
    servedCount > 0 ? Math.min(100, Math.round((state.accurateFirstTryCount / servedCount) * 100)) : 0;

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

function openScoreSubmissionModal({ exitUrl = null } = {}) {
  voiceManager.stop();
  if (state.scoreSubmitted && state.lastSubmittedResult) {
    renderRevealedScoreModal(state.lastSubmittedResult, { exitUrl });
    return;
  }

  if (state.playerRegistered && state.savedPlayerName && state.savedPlayerPhone) {
    submitPreRegisteredScore({ exitUrl });
    return;
  }

  openModal(
    `
    <div class="modal-head">
      <h2>🏆 Submit &amp; Reveal Your Score</h2>
      <button type="button" class="close-btn" id="btn-cancel-submit" aria-label="Close">✕</button>
    </div>
    <p class="modal-lead">Enter your Name and 10-digit Contact Number to submit your score and view the Live Leaderboard!</p>
    <form id="score-submit-form" class="score-form" novalidate>
      <div class="form-field">
        <label for="inp-player-name">Your Full Name *</label>
        <input type="text" id="inp-player-name" placeholder="e.g. Aarav Sharma" value="${state.savedPlayerName}" required />
      </div>
      <div class="form-field">
        <label for="inp-player-phone">Contact Number (10 Digits) *</label>
        <input type="tel" id="inp-player-phone" placeholder="e.g. 9876543210" value="${state.savedPlayerPhone}" inputmode="numeric" maxlength="14" required />
      </div>
      <div class="form-error hidden" id="score-form-error"></div>
      <button type="submit" class="cta-btn submit-score-cta" id="btn-confirm-score-submit">
        🎯 Submit &amp; View Leaderboard →
      </button>
    </form>
  `,
    { lockBackdropClose: Boolean(exitUrl) }
  );

  document.getElementById('btn-cancel-submit')?.addEventListener('click', closeModal);
  const form = document.getElementById('score-submit-form');
  const errEl = document.getElementById('score-form-error');
  const submitBtn = document.getElementById('btn-confirm-score-submit');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawName = document.getElementById('inp-player-name').value.trim();
    const rawPhone = document.getElementById('inp-player-phone').value.trim();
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

    submitBtn.disabled = true;
    state.savedPlayerName = rawName;
    state.savedPlayerPhone = cleanDigits;
    state.playerRegistered = true;
    await submitPreRegisteredScore({ exitUrl });
  });
}

function renderRevealedScoreModal(result, { exitUrl = null } = {}) {
  const entry = result.entry;
  const topList = result.topEntries || [];
  const totalNetProfit = state.salesHistory.reduce((s, r) => s + (r.profit || 0), 0);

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
      <div class="econ-box"><span>Customers Billed</span><strong>${state.salesHistory.length}</strong></div>
      <div class="econ-box"><span>Net Profit</span><strong style="color:#15803d;">+₹${totalNetProfit}</strong></div>
      <div class="econ-box"><span>Store Cash</span><strong>₹${state.storeCash}</strong></div>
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
              <button type="button" class="cta-btn" id="btn-play-more">🎮 Serve More Customers →</button>
            </div>
          `
          : `
            <a class="nav-btn" href="/admin.html" style="text-decoration:none;">🏆 View Full Leaderboard</a>
            <div class="footer-right-btns">
              <button type="button" class="nav-btn" id="btn-play-more">Serve More Customers</button>
              <a class="cta-btn" href="${exitUrl || '/'}" style="text-decoration:none;">🏠 Back to Home →</a>
            </div>
          `
      }
    </div>
  `);

  document.getElementById('btn-restart-session')?.addEventListener('click', () => {
    try {
      sessionStorage.setItem('exp_new_round_carry', '1');
    } catch {
      // ignore
    }
    window.location.reload();
  });

  document.getElementById('btn-play-more')?.addEventListener('click', () => {
    closeModal();
    if (!state.endlessMode && state.customerIdx >= CUSTOMERS.length - 1 && state.salesHistory.length >= CUSTOMERS.length) {
      state.endlessMode = true;
      state.customerIdx += 1;
      startCustomerStory(generateWalkInCustomer(state.customerIdx));
    }
  });
}

function openDashboardModal() {
  const totalNetProfit = state.salesHistory.reduce((s, r) => s + (r.profit || 0), 0);

  openModal(`
    <div class="modal-head">
      <h2>📊 Store Ledger, Profits &amp; Receipts</h2>
      <button type="button" class="close-btn" id="btn-close-modal" aria-label="Close">✕</button>
    </div>

    <div class="econ-trio">
      <div class="econ-box"><span>Total Score</span><strong style="color:#d60b1a;">${state.score.toLocaleString('en-IN')} pts</strong></div>
      <div class="econ-box"><span>Total Revenue</span><strong>₹${state.totalRevenue}</strong></div>
      <div class="econ-box"><span>Net Profit + Tips</span><strong style="color:#15803d;">+₹${totalNetProfit}</strong></div>
    </div>

    <div class="dash-meta-row">
      <span>Store Cash: <strong>₹${state.storeCash}</strong></span>
      <span>Reputation: <strong>${state.satisfactionAvg}%</strong></span>
      <span>Crates: <strong>${state.inventory.concave} Concave · ${state.inventory.convex} Convex</strong></span>
    </div>

    ${
      state.salesHistory.length === 0
        ? '<div class="guide-strip">No receipts billed yet — listen to your customer, inspect frame cost &amp; profit, tune 20/20 focus, and ring up their bill at the POS machine!</div>'
        : `
          <div class="table-scroll-wrap">
            <table class="history-table">
              <thead><tr><th>Receipt</th><th>Customer</th><th>Lens</th><th>Paid</th><th>Profit</th><th>Score</th></tr></thead>
              <tbody>
                ${state.salesHistory
                  .map(
                    (r) => `
                      <tr>
                        <td><strong>#${r.receiptNo}</strong></td>
                        <td>${r.name}</td>
                        <td>${r.fittedLens}</td>
                        <td>₹${r.price}</td>
                        <td style="color:#15803d; font-weight:800;">+₹${r.profit}</td>
                        <td style="color:#d60b1a; font-weight:900;">+${r.points}</td>
                      </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `
    }
  `);
  document.getElementById('btn-close-modal')?.addEventListener('click', closeModal);
}

function openEyeGuideModal() {
  openModal(`
    <div class="modal-head">
      <h2>👁️ Lens, Profit &amp; Scoring Guide</h2>
      <button type="button" class="close-btn" id="btn-close-modal" aria-label="Close">✕</button>
    </div>

    <div class="eye-guide-grid">
      <div class="eye-guide-card">
        <div class="eye-guide-title" style="color:#0369a1;">Distant Blur → Concave (−) Lens</div>
        <p>When distant boards/screens look blurry (<strong>Myopia</strong>), light focuses in front of the retina. Pick a <strong>Concave (−)</strong> diverging lens!</p>
      </div>
      <div class="eye-guide-card">
        <div class="eye-guide-title" style="color:#b45309;">Close-Up Blur → Convex (+) Lens</div>
        <p>When close-up reading/books look blurry (<strong>Hypermetropia</strong>), light focuses behind the retina. Pick a <strong>Convex (+)</strong> converging lens!</p>
      </div>
    </div>

    <div class="guide-strip">
      <strong>Case Scoring &amp; Entrepreneur Upgrades:</strong><br/>
      • Right Lens (<strong>+350 pts</strong>) + Smart Budget &amp; Profit Frame (<strong>+300 pts</strong>) + 20/20 Reading Focus (<strong>+350 pts</strong>)<br/>
      • Use <strong>🏪 Upgrades</strong> to buy Wholesale Lens Crates &amp; Shop Equipment that lower lens cost and raise profit!
    </div>
  `);
  document.getElementById('btn-close-modal')?.addEventListener('click', closeModal);
}

// --- Top Navigation Bindings ---
const backPortalEl = document.getElementById('btn-back-portal');
if (LOCKED_SESSION) {
  if (backPortalEl) backPortalEl.remove();
  armBrowserBackGuard();
} else if (backPortalEl) {
  backPortalEl.addEventListener('click', (e) => {
    if (!state.scoreSubmitted && state.salesHistory.length > 0) {
      e.preventDefault();
      soundFX.tick(640);
      openScoreSubmissionModal({ exitUrl: '/' });
    }
  });
}

document.getElementById('btn-submit-score').addEventListener('click', () => {
  soundFX.tick(680);
  openScoreSubmissionModal({ exitUrl: null });
});

document.getElementById('btn-eye-guide').addEventListener('click', () => {
  soundFX.tick(640);
  openEyeGuideModal();
});

document.getElementById('btn-dashboard').addEventListener('click', () => {
  soundFX.tick(640);
  openDashboardModal();
});

document.getElementById('btn-upgrades').addEventListener('click', () => {
  soundFX.tick(660);
  openUpgradesModal();
});

document.getElementById('btn-sound').addEventListener('click', (e) => {
  const nextMuted = !soundFX.muted;
  soundFX.setMuted(nextMuted);
  voiceManager.setMuted(nextMuted);
  if (!nextMuted) {
    soundFX.unlockAndStartMusic();
  }
  e.currentTarget.textContent = nextMuted ? '🔇' : '🔊';
});

document.getElementById('modal-backdrop').addEventListener('click', (e) => {
  if (e.target.id === 'modal-backdrop' && e.currentTarget.dataset.locked !== '1') {
    closeModal();
  }
});

// Boot in Empty Shop state and prompt for Name & Contact Number on link open
setupMobileAutoLandscape();
renderAll();
openWelcomeRegistrationModal();
