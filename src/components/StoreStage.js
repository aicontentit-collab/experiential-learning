import { getTransparentCharacterSprite } from '../utils/SpriteKeyer.js';

export function renderFrameMiniSVG(frame) {
  const stroke = frame.color || '#0f766e';
  const shape = frame.shape || 'wayfarer';
  let rims = '';

  if (shape === 'round') {
    rims = `
      <line x1="3" y1="18" x2="10" y2="19" stroke="${stroke}" stroke-width="4.2" stroke-linecap="round"/>
      <line x1="110" y1="19" x2="117" y2="18" stroke="${stroke}" stroke-width="4.2" stroke-linecap="round"/>
      <circle cx="28" cy="22" r="17.5" fill="rgba(224,242,254,0.36)" stroke="${stroke}" stroke-width="4.8"/>
      <circle cx="92" cy="22" r="17.5" fill="rgba(224,242,254,0.36)" stroke="${stroke}" stroke-width="4.8"/>
      <path d="M 46,20 Q 60,14.5 74,20" fill="none" stroke="${stroke}" stroke-width="4.4" stroke-linecap="round"/>
    `;
  } else if (shape === 'cateye') {
    rims = `
      <line x1="2" y1="13" x2="6" y2="13" stroke="${stroke}" stroke-width="4.2" stroke-linecap="round"/>
      <line x1="114" y1="13" x2="118" y2="13" stroke="${stroke}" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M 5,8 Q 28,10.5 49.5,15 Q 47.5,36 27.5,36 Q 8.5,36 5,8 Z" fill="rgba(224,242,254,0.36)" stroke="${stroke}" stroke-width="4.8"/>
      <path d="M 115,8 Q 92,10.5 70.5,15 Q 72.5,36 92.5,36 Q 111.5,36 115,8 Z" fill="rgba(224,242,254,0.36)" stroke="${stroke}" stroke-width="4.8"/>
      <path d="M 49.5,16.5 Q 60,12.5 70.5,16.5" fill="none" stroke="${stroke}" stroke-width="4.4" stroke-linecap="round"/>
    `;
  } else if (shape === 'square') {
    rims = `
      <line x1="2" y1="15" x2="6" y2="15" stroke="${stroke}" stroke-width="4.4" stroke-linecap="round"/>
      <line x1="114" y1="15" x2="118" y2="15" stroke="${stroke}" stroke-width="4.4" stroke-linecap="round"/>
      <rect x="6" y="7" width="44" height="30" rx="5.5" fill="rgba(224,242,254,0.36)" stroke="${stroke}" stroke-width="4.8"/>
      <rect x="70" y="7" width="44" height="30" rx="5.5" fill="rgba(224,242,254,0.36)" stroke="${stroke}" stroke-width="4.8"/>
      <path d="M 50,17 Q 60,13.5 70,17" fill="none" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"/>
    `;
  } else {
    rims = `
      <line x1="2" y1="15" x2="6" y2="15" stroke="${stroke}" stroke-width="4.4" stroke-linecap="round"/>
      <line x1="114" y1="15" x2="118" y2="15" stroke="${stroke}" stroke-width="4.4" stroke-linecap="round"/>
      <rect x="6" y="7" width="44" height="30" rx="9.5" fill="rgba(224,242,254,0.36)" stroke="${stroke}" stroke-width="4.8"/>
      <rect x="70" y="7" width="44" height="30" rx="9.5" fill="rgba(224,242,254,0.36)" stroke="${stroke}" stroke-width="4.8"/>
      <path d="M 50,17.5 Q 60,13 70,17.5" fill="none" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"/>
    `;
  }

  return `
    <svg viewBox="0 0 120 44" class="frame-preview-svg" aria-hidden="true">
      ${rims}
      <line x1="15" y1="14" x2="25" y2="11" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
      <line x1="79" y1="14" x2="89" y2="11" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
    </svg>
  `;
}

function renderFittedGlassesSVG(frame, anchor, popIn) {
  const stroke = frame?.color || '#0f766e';
  const fillUrl = 'url(#lensShine)';
  const shape = frame?.shape || 'wayfarer';
  const leftPct = anchor.leftPct ?? 50.0;

  let rims = '';
  if (shape === 'round') {
    rims = `
      <line x1="2" y1="18" x2="9.5" y2="19" stroke="${stroke}" stroke-width="4.4" stroke-linecap="round"/>
      <line x1="110.5" y1="19" x2="118" y2="18" stroke="${stroke}" stroke-width="4.4" stroke-linecap="round"/>
      <circle cx="28" cy="22" r="18.2" fill="${fillUrl}" stroke="${stroke}" stroke-width="5"/>
      <circle cx="92" cy="22" r="18.2" fill="${fillUrl}" stroke="${stroke}" stroke-width="5"/>
      <path d="M 46.2,20 Q 60,14.5 73.8,20" fill="none" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"/>
    `;
  } else if (shape === 'cateye') {
    rims = `
      <line x1="1.5" y1="13" x2="5" y2="13" stroke="${stroke}" stroke-width="4.4" stroke-linecap="round"/>
      <line x1="115" y1="13" x2="118.5" y2="13" stroke="${stroke}" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M 4.5,8 Q 28,10.5 49.5,15 Q 47.5,36.5 27.5,36.5 Q 8.5,36.5 4.5,8 Z" fill="${fillUrl}" stroke="${stroke}" stroke-width="4.9"/>
      <path d="M 115.5,8 Q 92,10.5 70.5,15 Q 72.5,36.5 92.5,36.5 Q 111.5,36.5 115.5,8 Z" fill="${fillUrl}" stroke="${stroke}" stroke-width="4.9"/>
      <path d="M 49.5,16.5 Q 60,12.5 70.5,16.5" fill="none" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"/>
    `;
  } else if (shape === 'square') {
    rims = `
      <line x1="2" y1="15" x2="6" y2="15" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="114" y1="15" x2="118" y2="15" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="6" y="6.5" width="44" height="31" rx="5.5" fill="${fillUrl}" stroke="${stroke}" stroke-width="5"/>
      <rect x="70" y="6.5" width="44" height="31" rx="5.5" fill="${fillUrl}" stroke="${stroke}" stroke-width="5"/>
      <path d="M 50,17 Q 60,13.5 70,17" fill="none" stroke="${stroke}" stroke-width="4.6" stroke-linecap="round"/>
    `;
  } else {
    rims = `
      <line x1="2" y1="15" x2="6" y2="15" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="114" y1="15" x2="118" y2="15" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="6" y="6.5" width="44" height="31" rx="9.5" fill="${fillUrl}" stroke="${stroke}" stroke-width="5"/>
      <rect x="70" y="6.5" width="44" height="31" rx="9.5" fill="${fillUrl}" stroke="${stroke}" stroke-width="5"/>
      <path d="M 50,17.5 Q 60,13 70,17.5" fill="none" stroke="${stroke}" stroke-width="4.6" stroke-linecap="round"/>
    `;
  }

  return `
    <svg
      class="fitted-glasses-overlay ${popIn ? 'pop-in' : ''}"
      viewBox="0 0 120 44"
      style="left:${leftPct}%; top:${anchor.topPct}%; width:${anchor.widthPct}%;"
    >
      <defs>
        <linearGradient id="lensShine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.46"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.14"/>
        </linearGradient>
      </defs>
      ${rims}
      <line x1="15" y1="14" x2="25" y2="11" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" opacity="0.82"/>
      <line x1="79" y1="14" x2="89" y2="11" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" opacity="0.82"/>
    </svg>
  `;
}

/**
 * Illustrated Countertop POS Cash Billing Machine & Thermal Receipt Printer
 * placed on the right side of the oak shop counter!
 */
function renderCounterPosMachineSVG({ isBillingActive = false, isPanning = false, billAmount = 0 }) {
  const screenBg = isBillingActive ? '#064e3b' : isPanning ? '#1e3a8a' : '#0f172a';
  const screenText = isBillingActive ? `₹${billAmount}` : isPanning ? `₹${billAmount}` : 'POS';
  const subText = isBillingActive ? 'CASH PAID ✓' : isPanning ? 'RINGING UP...' : 'READY';

  return `
    <div class="counter-pos-machine ${isBillingActive ? 'pos-active' : ''}">
      <!-- Live Mini Receipt Paper ejecting out of the thermal slot during billing -->
      <div class="pos-mini-receipt-eject ${isBillingActive ? 'ejecting' : ''}">
        <span>RECEIPT</span>
        <strong>₹${billAmount || ''}</strong>
        <small>PAID ✓</small>
      </div>

      <svg viewBox="0 0 180 138" class="pos-machine-svg" aria-hidden="true">
        <!-- Counter Cash Drawer Base -->
        <rect x="14" y="92" width="152" height="36" rx="8" fill="#cbd5e1" stroke="#3b2818" stroke-width="3.5"/>
        <rect x="22" y="102" width="136" height="18" rx="4" fill="#94a3b8" stroke="#3b2818" stroke-width="2.4"/>
        <circle cx="90" cy="111" r="4.5" fill="#fbbf24" stroke="#3b2818" stroke-width="2"/>

        <!-- Thermal Printer Unit (Left of Terminal) -->
        <rect x="22" y="56" width="54" height="38" rx="7" fill="#f8fafc" stroke="#3b2818" stroke-width="3.2"/>
        <rect x="30" y="63" width="38" height="5" rx="2.5" fill="#0f172a"/>
        <circle cx="35" cy="79" r="4" fill="${isBillingActive ? '#22c55e' : '#f59e0b'}"/>
        <rect x="44" y="76" width="22" height="6" rx="3" fill="#cbd5e1"/>

        <!-- Touchscreen POS Monitor Stand & Bezel -->
        <rect x="108" y="74" width="18" height="20" fill="#64748b" stroke="#3b2818" stroke-width="2.8"/>
        <rect x="80" y="14" width="82" height="64" rx="9" fill="#1e293b" stroke="#3b2818" stroke-width="3.5"/>
        <rect x="87" y="21" width="68" height="48" rx="5" fill="${screenBg}" stroke="#38bdf8" stroke-width="1.6"/>

        <!-- Screen Readout -->
        <text x="121" y="43" text-anchor="middle" fill="${isBillingActive ? '#4ade80' : '#38bdf8'}" font-size="15" font-weight="900" font-family="Nunito, sans-serif">${screenText}</text>
        <text x="121" y="59" text-anchor="middle" fill="#e2e8f0" font-size="8.5" font-weight="800" font-family="Nunito, sans-serif">${subText}</text>
      </svg>
      <div class="pos-station-label">🧾 BILLING MACHINE</div>
    </div>
  `;
}

/**
 * First-Person Shopkeeper Eyewear Store Stage:
 * - No third-person shopkeeper girl sprite (YOU are the first-person shopkeeper behind the counter!)
 * - Customer walks in from the doorway to the counter
 * - Smooth First-Person Camera Rig pans & steps over to the RIGHT-SIDE POS Billing Machine
 *   when moving to ring up the cash bill & print the receipt!
 */
export class StoreStage {
  constructor(rootEl, { onAdvanceDialogue, onReplayVoice } = {}) {
    this.root = rootEl;
    this.onAdvanceDialogue = onAdvanceDialogue;
    this.onReplayVoice = onReplayVoice;
    this._renderId = 0;
    this._cameraRigEl = null;
  }

  _ensureCameraRig() {
    if (!this._cameraRigEl || !this.root.contains(this._cameraRigEl)) {
      this.root.innerHTML = `<div class="store-camera-rig cam-consult"></div>`;
      this._cameraRigEl = this.root.querySelector('.store-camera-rig');
    }
    return this._cameraRigEl;
  }

  async render({
    customer,
    showCustomer = false,
    walkEntrance = false,
    showGlasses = false,
    selectedFrame = null,
    sim = null,
    dialogue = null,
    budgetRevealed = false,
    effectiveBudget = null,
    shopkeeperStation = 'consult', // 'consult' | 'walk_to_pos' | 'at_pos'
    isBillingActive = false,
    billAmount = 0
  }) {
    const renderId = ++this._renderId;
    const customerSpriteSrc =
      showCustomer && customer
        ? await getTransparentCharacterSprite(customer.portraitUrl)
        : '';
    if (renderId !== this._renderId) return;

    const rig = this._ensureCameraRig();
    const isRightPosCam = shopkeeperStation === 'walk_to_pos' || shopkeeperStation === 'at_pos';
    const isWalkingCam = shopkeeperStation === 'walk_to_pos';

    rig.className = `store-camera-rig ${isRightPosCam ? 'cam-pos-right' : 'cam-consult'} ${
      isWalkingCam ? 'cam-stepping' : ''
    }`;

    const anchor = customer?.glassesAnchor || { leftPct: 50, topPct: 33.9, widthPct: 25.5 };
    const heightPct = customer?.heightPct || 60;

    let customerHtml = '';
    if (showCustomer && customer) {
      let badgeHtml = '';
      if (showGlasses && sim) {
        const isGood = sim.isExactMatch;
        badgeHtml = `
          <div class="reaction-pop ${isGood ? 'good' : 'warn'}">
            <span>${isGood ? '🤩' : '🙂'}</span>
            <strong>${isGood ? '20/20 Crystal Clear!' : `${sim.clarityPct}% Clarity`}</strong>
          </div>
        `;
      }

      customerHtml = `
        <div
          class="customer-in-shop customer-counter-pos ${walkEntrance ? 'walk-from-door' : 'char-idle'}"
          style="height:${heightPct}%;"
        >
          ${badgeHtml}
          <div class="sprite-frame">
            <img class="customer-sprite-img" src="${customerSpriteSrc}" alt="${customer.name}" draggable="false" />
            ${showGlasses && selectedFrame ? renderFittedGlassesSVG(selectedFrame, anchor, true) : ''}
          </div>
        </div>
      `;
    }

    let dialogueHtml = '';
    if (dialogue && dialogue.text) {
      const isShopkeeper = dialogue.speaker === 'shopkeeper';
      const bubblePosClass = isShopkeeper ? 'shopkeeper-bubble' : 'customer-bubble';

      dialogueHtml = `
        <div class="story-dialogue-bubble ${bubblePosClass}">
          <div class="speech-meta">
            <span class="speech-name">${isShopkeeper ? '🎙️ Shopkeeper (You)' : `👦 ${customer.name}`}</span>
            <div class="voice-wave-group">
              ${
                dialogue.speaking
                  ? `<span class="voice-bars" aria-label="Speaking"><i></i><i></i><i></i></span>`
                  : ''
              }
              <button type="button" class="voice-replay-btn" id="btn-replay-voice" title="Replay voice">🔊</button>
            </div>
          </div>
          <p class="speech-text">${dialogue.text}</p>
          ${
            dialogue.showNextBtn
              ? `<div class="bubble-next-row">
                  <button type="button" class="bubble-next-btn" id="btn-dialogue-next">${dialogue.nextLabel || 'Next ▶'}</button>
                </div>`
              : ''
          }
        </div>
      `;
    }

    const shownBudget = effectiveBudget || customer?.maxBudget || 0;
    const budgetSlipHtml =
      budgetRevealed && customer
        ? `
        <div class="rx-ticket">
          <div class="rx-clip"></div>
          <div class="rx-ticket-head">CUSTOMER NOTE</div>
          <div class="rx-ticket-grid two-col">
            <div><span>Customer</span><strong>${customer.name}</strong></div>
            <div><span>Max Budget</span><strong class="rx-green">₹${shownBudget}</strong></div>
          </div>
        </div>
      `
        : '';

    rig.innerHTML = `
      <div class="store-scene-box">
        <!-- Layer 1: Sunlit Eyewear Shop Interior -->
        <img class="scene-bg-img" src="/assets/store-bg.jpg" alt="" draggable="false" />
        <div class="sunlight-overlay"></div>

        <!-- Layer 2: Young Customer Standing at Counter -->
        ${customerHtml}

        <!-- Layer 3: Foreground Honey-Oak Shop Counter -->
        <img class="scene-counter-fg" src="/assets/store-bg.jpg" alt="" draggable="false" />

        <!-- Layer 4: Right-Side Countertop POS Billing Machine & Thermal Printer -->
        ${renderCounterPosMachineSVG({
          isBillingActive,
          isPanning: isWalkingCam,
          billAmount
        })}

        <!-- Layer 5: Active Voiced Dialogue Bubble -->
        ${dialogueHtml}

        <!-- Layer 6: Stated Budget Note on Counter -->
        ${budgetSlipHtml}
      </div>
    `;

    const nextBtn = rig.querySelector('#btn-dialogue-next');
    if (nextBtn && this.onAdvanceDialogue) {
      nextBtn.addEventListener('click', () => this.onAdvanceDialogue());
    }

    const replayBtn = rig.querySelector('#btn-replay-voice');
    if (replayBtn && this.onReplayVoice) {
      replayBtn.addEventListener('click', () => this.onReplayVoice());
    }
  }
}
