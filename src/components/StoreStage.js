import { SHELF_FRAMES } from '../game/OpticsEngine.js';
import { getTransparentCharacterSprite } from '../utils/SpriteKeyer.js';

function renderFittedGlassesSVG(frame, applyCoating, anchor, popIn) {
  const stroke = frame.color || '#0f766e';
  const fillUrl = 'url(#lensShine)';
  const shape = frame.shape || 'wayfarer';

  let rims = '';
  if (shape === 'round') {
    rims = `
      <circle cx="27" cy="22" r="19" fill="${fillUrl}" stroke="${stroke}" stroke-width="5.2"/>
      <circle cx="93" cy="22" r="19" fill="${fillUrl}" stroke="${stroke}" stroke-width="5.2"/>
      <path d="M 46,20 Q 60,15 74,20" fill="none" stroke="${stroke}" stroke-width="4.6" stroke-linecap="round"/>
    `;
  } else if (shape === 'cateye') {
    rims = `
      <path d="M 3,10 Q 27,13 50,15 Q 48,38 26,38 Q 7,38 3,10 Z" fill="${fillUrl}" stroke="${stroke}" stroke-width="5"/>
      <path d="M 117,10 Q 93,13 70,15 Q 72,38 94,38 Q 113,38 117,10 Z" fill="${fillUrl}" stroke="${stroke}" stroke-width="5"/>
      <path d="M 50,16 Q 60,12 70,16" fill="none" stroke="${stroke}" stroke-width="4.6" stroke-linecap="round"/>
    `;
  } else if (shape === 'square') {
    rims = `
      <rect x="4" y="6" width="46" height="32" rx="5" fill="${fillUrl}" stroke="${stroke}" stroke-width="5.2"/>
      <rect x="70" y="6" width="46" height="32" rx="5" fill="${fillUrl}" stroke="${stroke}" stroke-width="5.2"/>
      <line x1="50" y1="16" x2="70" y2="16" stroke="${stroke}" stroke-width="4.8" stroke-linecap="round"/>
    `;
  } else {
    // Classic Wayfarer
    rims = `
      <rect x="4" y="6" width="46" height="32" rx="10" fill="${fillUrl}" stroke="${stroke}" stroke-width="5.2"/>
      <rect x="70" y="6" width="46" height="32" rx="10" fill="${fillUrl}" stroke="${stroke}" stroke-width="5.2"/>
      <path d="M 50,18 Q 60,13 70,18" fill="none" stroke="${stroke}" stroke-width="4.8" stroke-linecap="round"/>
    `;
  }

  return `
    <svg
      class="fitted-glasses-overlay ${popIn ? 'pop-in' : ''}"
      viewBox="0 0 120 44"
      style="top:${anchor.topPct}%; width:${anchor.widthPct}%;"
    >
      <defs>
        <linearGradient id="lensShine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${applyCoating ? '#7dd3fc' : '#e0f2fe'}" stop-opacity="0.52"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.18"/>
        </linearGradient>
      </defs>
      ${rims}
      <line x1="14" y1="14" x2="25" y2="11" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.86"/>
      <line x1="80" y1="14" x2="91" y2="11" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.86"/>
    </svg>
  `;
}

/**
 * 3-Layer Depth-Composited Interactive Eyewear Shop:
 *   Layer 1 (z:1): Painted Store Interior
 *   Layer 2 (z:4): Full-scale customer standing behind counter in center-left (both arms visible)
 *   Layer 3 (z:6): Real Foreground Honey-Oak Counter occluding lower waist
 *   Layer 4 (z:9): Clickable Shelf Glasses (all 12 designs with price tags!) + Clickable Snellen E F P T O Z Chart
 *   Layer 5 (z:10): Customer Speech Bubble + Counter Rx Slip
 */
export class StoreStage {
  constructor(rootEl, { onSelectFrame, onClickSnellen } = {}) {
    this.root = rootEl;
    this.onSelectFrame = onSelectFrame;
    this.onClickSnellen = onClickSnellen;
    this._renderId = 0;
  }

  async render({
    customer,
    sim,
    selectedFrame,
    hasLensFitted,
    showGlasses = false,
    applyCoating,
    upgrades,
    sellingPrice,
    maxBudget,
    baseLensCost,
    animateEntrance = false
  }) {
    const renderId = ++this._renderId;
    const spriteSrc = await getTransparentCharacterSprite(customer.portraitUrl);
    if (renderId !== this._renderId) return;

    const anchor = customer.glassesAnchor || { topPct: 33.0, widthPct: 26.5 };
    const heightPct = customer.heightPct || 60;
    const showGlassesOnCustomer = Boolean(hasLensFitted || showGlasses);

    let moodEmoji = '🧐';
    let moodText = 'Blurry... fit a lens!';
    let moodTone = 'neutral';

    if (sim.isWrongSign) {
      moodEmoji = '😵‍💫';
      moodText = 'Whoa, blurrier!';
      moodTone = 'bad';
    } else if (hasLensFitted && !sim.isExactMatch) {
      moodEmoji = '🤨';
      moodText = `${sim.readableLines}/5 chart lines`;
      moodTone = 'warn';
    } else if (sim.isExactMatch) {
      const ratio = sellingPrice / maxBudget;
      if (ratio > 1.12) {
        moodEmoji = '😤';
        moodText = 'Over my budget!';
        moodTone = 'bad';
      } else if (ratio > 1.0) {
        moodEmoji = '😬';
        moodText = 'A bit pricey...';
        moodTone = 'warn';
      } else if (ratio <= 0.82) {
        moodEmoji = '🤩';
        moodText = 'Crystal clear & great deal!';
        moodTone = 'good';
      } else {
        moodEmoji = '😊';
        moodText = '20/20 Crystal clear!';
        moodTone = 'good';
      }
    }

    this.root.innerHTML = `
      <div class="store-scene-box">
        <!-- Layer 1: Store Interior -->
        <img class="scene-bg-img" src="/assets/store-bg.jpg" alt="" draggable="false" />
        <div class="sunlight-overlay"></div>

        <!-- Layer 2: Customer Standing Behind Counter (center-left so shelves & EFPT chart are open!) -->
        <div
          class="customer-in-shop ${animateEntrance ? 'char-walk-in' : 'char-idle'}"
          style="height:${heightPct}%;"
        >
          <div class="reaction-pop ${moodTone}">
            <span>${moodEmoji}</span>
            <strong>${moodText}</strong>
          </div>

          <div class="sprite-frame">
            <img class="customer-sprite-img" src="${spriteSrc}" alt="${customer.name}" draggable="false" />
            ${
              showGlassesOnCustomer
                ? renderFittedGlassesSVG(selectedFrame, applyCoating, anchor, sim.isExactMatch)
                : ''
            }
          </div>
        </div>

        <!-- Layer 3: Real Foreground Oak Counter -->
        <img class="scene-counter-fg" src="/assets/store-bg.jpg" alt="" draggable="false" />

        <!-- Layer 4: Clickable Shelf Eyewear Frames (All 12 in-store designs with live price tags!) -->
        <div class="shelf-hotspots-layer">
          ${SHELF_FRAMES.map((f) => {
            const isSelected = selectedFrame && selectedFrame.id === f.id;
            const totalFrameCost = baseLensCost + f.extraCost;
            return `
              <button
                class="shelf-frame-btn ${isSelected ? 'selected' : ''}"
                data-shelf-frame="${f.id}"
                style="left:${f.x}%; top:${f.y}%; width:${f.w}%; height:${f.h}%;"
                title="Try ${f.name} (Cost ₹${totalFrameCost})"
              >
                <span class="shelf-price-tag">${f.extraCost > 0 ? `+₹${f.extraCost}` : 'Base'}</span>
                <span class="shelf-name-tip">${f.name} • Cost ₹${totalFrameCost}</span>
              </button>
            `;
          }).join('')}

          <!-- Clickable Wall Snellen Eye Chart (E F P T O Z) -->
          <button
            class="wall-snellen-btn"
            id="btn-wall-snellen"
            title="Click to inspect E F P T O Z Wall Chart through customer's POV"
          >
            <span class="snellen-tip">👁️ Read Chart</span>
          </button>
        </div>

        <!-- Customer Speech Bubble positioned cleanly above customer -->
        <div class="comic-speech-bubble">
          <div class="speech-meta">
            <span class="speech-name">${customer.name}</span>
            <span class="speech-role">${customer.role}</span>
          </div>
          <p class="speech-text">${customer.complaint}</p>
        </div>

        <!-- Tactile Prescription Ticket on center-left counter -->
        <div class="rx-ticket">
          <div class="rx-clip"></div>
          <div class="rx-ticket-head">OPTIC RX SLIP</div>
          <div class="rx-ticket-grid">
            <div><span>Condition</span><strong>${customer.condition}</strong></div>
            <div><span>Rx Power</span><strong class="rx-blue">${customer.prescriptionLabel}</strong></div>
            <div><span>Budget</span><strong class="rx-green">₹${maxBudget}</strong></div>
          </div>
        </div>
      </div>

      ${upgrades.has('rack') ? `<div class="prop-designer-sign">✨ DESIGNER COLLECTION</div>` : ''}
      ${
        upgrades.has('scanner')
          ? `<div class="prop-counter-badge scanner" title="Digital Retinal Scanner Active">🔬 Retinal Scanner</div>`
          : ''
      }
      ${
        upgrades.has('coating')
          ? `<div class="prop-counter-badge coating" title="Blue-Light & Anti-Glare Lab Active">✨ UV Coating Lab</div>`
          : ''
      }
    `;

    // Wire up all 12 shelf eyewear buttons
    this.root.querySelectorAll('[data-shelf-frame]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.onSelectFrame) this.onSelectFrame(btn.dataset.shelfFrame);
      });
    });

    const snellenBtn = this.root.getElementById ? null : this.root.querySelector('#btn-wall-snellen');
    if (snellenBtn && this.onClickSnellen) {
      snellenBtn.addEventListener('click', () => this.onClickSnellen());
    }
  }
}
