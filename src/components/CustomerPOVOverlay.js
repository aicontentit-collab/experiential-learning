import { getSignedPower, simulateVisionCorrection } from '../game/OpticsEngine.js';
import { RayDiagramCanvas } from './RayDiagramCanvas.js';
import { renderFrameMiniSVG } from './StoreStage.js';

/**
 * Realistic, sculpted Binocular Eyeglass Frame (viewBox 680x310)
 * Left Lens optical center = (185, 158)
 * Right Lens optical center = (495, 158)
 * Nose bridge spans x = 307..373 so ZERO letters in the Left Snellen Chart
 * or Right Reading Card are ever covered by the bridge or rims!
 */
function renderRealisticEyeglassesSVG(frame, isSharpFocus) {
  const stroke = frame?.color || '#0f766e';
  const shape = frame?.shape || 'wayfarer';
  const glowColor = isSharpFocus ? 'rgba(34, 197, 94, 0.22)' : 'rgba(224, 242, 254, 0.14)';

  let leftRim = '';
  let rightRim = '';

  if (shape === 'round') {
    leftRim = `
      <circle cx="185" cy="158" r="118" fill="${glowColor}" stroke="${stroke}" stroke-width="14"/>
      <circle cx="185" cy="158" r="111" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
    `;
    rightRim = `
      <circle cx="495" cy="158" r="118" fill="${glowColor}" stroke="${stroke}" stroke-width="14"/>
      <circle cx="495" cy="158" r="111" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
    `;
  } else if (shape === 'cateye') {
    leftRim = `
      <path d="M 48,68 Q 185,48 308,88 Q 298,268 182,268 Q 66,268 48,68 Z" fill="${glowColor}" stroke="${stroke}" stroke-width="14" stroke-linejoin="round"/>
    `;
    rightRim = `
      <path d="M 632,68 Q 495,48 372,88 Q 382,268 498,268 Q 614,268 632,68 Z" fill="${glowColor}" stroke="${stroke}" stroke-width="14" stroke-linejoin="round"/>
    `;
  } else if (shape === 'square') {
    leftRim = `
      <rect x="58" y="48" width="252" height="220" rx="24" fill="${glowColor}" stroke="${stroke}" stroke-width="14"/>
      <rect x="65" y="55" width="238" height="206" rx="18" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="2"/>
    `;
    rightRim = `
      <rect x="370" y="48" width="252" height="220" rx="24" fill="${glowColor}" stroke="${stroke}" stroke-width="14"/>
      <rect x="377" y="55" width="238" height="206" rx="18" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="2"/>
    `;
  } else {
    leftRim = `
      <rect x="56" y="48" width="254" height="220" rx="52" fill="${glowColor}" stroke="${stroke}" stroke-width="14"/>
      <rect x="63" y="55" width="240" height="206" rx="46" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="2"/>
    `;
    rightRim = `
      <rect x="370" y="48" width="254" height="220" rx="52" fill="${glowColor}" stroke="${stroke}" stroke-width="14"/>
      <rect x="377" y="55" width="240" height="206" rx="46" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="2"/>
    `;
  }

  return `
    <svg class="realistic-eyeglass-svg" viewBox="0 0 680 310" aria-hidden="true">
      <!-- Hinged Temple Arms & Metallic Endpieces -->
      <path d="M 6,126 L 56,122" stroke="${stroke}" stroke-width="14" stroke-linecap="round"/>
      <path d="M 624,122 L 674,126" stroke="${stroke}" stroke-width="14" stroke-linecap="round"/>
      <rect x="44" y="115" width="12" height="14" rx="3" fill="#fbbf24"/>
      <rect x="624" y="115" width="12" height="14" rx="3" fill="#fbbf24"/>

      <!-- Nose Pads -->
      <ellipse cx="316" cy="172" rx="6" ry="13" transform="rotate(-14 316 172)" fill="rgba(203,213,225,0.85)" stroke="#64748b" stroke-width="1.5"/>
      <ellipse cx="364" cy="172" rx="6" ry="13" transform="rotate(14 364 172)" fill="rgba(203,213,225,0.85)" stroke="#64748b" stroke-width="1.5"/>

      ${leftRim}
      ${rightRim}

      <!-- Sculpted Keyhole Nose Bridge -->
      <path d="M 306,124 Q 340,94 374,124" fill="none" stroke="${stroke}" stroke-width="14" stroke-linecap="round"/>
      <path d="M 310,121 Q 340,95 370,121" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="2.5" stroke-linecap="round"/>

      <!-- Specular Glass Reflections -->
      <line x1="96" y1="84" x2="148" y2="68" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.72"/>
      <line x1="106" y1="99" x2="134" y2="90" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" opacity="0.48"/>
      <line x1="410" y1="84" x2="462" y2="68" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.72"/>
      <line x1="420" y1="99" x2="448" y2="90" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" opacity="0.48"/>
    </svg>
  `;
}

/**
 * Clean, Realistic 3-Column Optometrist Focus Bench:
 * - Left:   Lens Power Slider & Diopter Controls
 * - Center: Full Realistic Selected Eyeglasses looking directly at a Dual Vision Lightbox
 *           (Left Lens = 20/20 Snellen Chart, Right Lens = Graded Reading Card — ZERO walls/windows/bridge overlap!)
 * - Right:  Proportional Live Ray Convergence Diagram + Real-Time Optical Metrics Grid
 */
export class CustomerPOVOverlay {
  constructor(rootEl, { onSelectShape, onPowerInput, onPowerStep, onReopenCatalog, onConfirmLens }) {
    this.root = rootEl;
    this.onSelectShape = onSelectShape;
    this.onPowerInput = onPowerInput;
    this.onPowerStep = onPowerStep;
    this.onReopenCatalog = onReopenCatalog;
    this.onConfirmLens = onConfirmLens;
    this.rayCanvas = null;
  }

  _computeBlurPx(sim) {
    if (sim.isExactMatch || sim.effectiveBlurD < 0.05) {
      return 0;
    }
    return Math.min(13, 2.4 + sim.effectiveBlurD * 3.5);
  }

  _focalLengthLabel(signedPower) {
    if (!signedPower || Math.abs(signedPower) < 0.05) return '∞';
    const cm = Math.round(100 / signedPower);
    return `${cm > 0 ? '+' : ''}${cm} cm`;
  }

  render({ customer, lensShape, powerMag, selectedFrame, effectiveBudget }) {
    const sim = simulateVisionCorrection(customer, lensShape, powerMag);
    const signedPower = getSignedPower(lensShape, powerMag);
    const blurPx = this._computeBlurPx(sim);
    const lensTitle = lensShape === 'concave' ? 'Concave (−) Lens' : 'Convex (+) Lens';
    const shownBudget = effectiveBudget || customer.maxBudget;
    const isMyopia = customer.condition === 'Myopia';

    this.root.innerHTML = `
      <div class="focus-studio-backdrop">
        <!-- Studio Top Bar -->
        <header class="focus-studio-header">
          <div class="focus-studio-title">
            <span class="studio-pill">${lensTitle}</span>
            <strong>${selectedFrame.name} (₹${selectedFrame.price})</strong>
            <span class="studio-budget-note">• ${customer.name}'s Budget: ₹${shownBudget}</span>
          </div>

          <div class="focus-header-right">
            <span class="pov-clarity-pill ${sim.isExactMatch ? 'good' : sim.isWrongSign ? 'bad' : ''}" id="pov-clarity-pill">
              ${
                sim.isExactMatch
                  ? '✓ 20/20 Crystal-Clear Focus!'
                  : sim.isWrongSign
                  ? '✗ Wrong Lens Direction'
                  : `${sim.clarityPct}% Clarity • ${sim.readableLines}/5 Rows`
              }
            </span>
            <button type="button" class="studio-change-frame-btn" id="btn-reopen-catalog">
              👓 Change Frame / Lens
            </button>
          </div>
        </header>

        <!-- 3-Column Arena -->
        <div class="focus-studio-grid">
          <!-- LEFT: Drag Power Slider Card -->
          <section class="studio-card slider-studio-card">
            <div class="studio-card-label">1 · Tune Lens Power</div>
            <div class="big-diopter-box">
              <span id="pov-lens-kind-lbl">${lensTitle}</span>
              <strong id="pov-power-readout">${
                powerMag > 0 ? `${signedPower > 0 ? '+' : ''}${signedPower.toFixed(1)} D` : '0.0 D'
              }</strong>
            </div>

            <div class="studio-slider-controls">
              <div class="pov-slider-row">
                <button class="dial-step-btn" id="pov-pow-minus" type="button">−0.5</button>
                <input
                  type="range"
                  id="pov-power-slider"
                  min="0.5"
                  max="4"
                  step="0.5"
                  value="${Math.max(0.5, powerMag)}"
                />
                <button class="dial-step-btn" id="pov-pow-plus" type="button">+0.5</button>
              </div>
              <div class="slider-scale-marks">
                <span>0.5 D</span>
                <span>2.0 D</span>
                <span>4.0 D</span>
              </div>
            </div>

            <div class="quick-switch-lens-box">
              <span>Quick Switch Lens Type:</span>
              <div class="quick-lens-toggle">
                <button
                  type="button"
                  class="q-lens-btn ${lensShape === 'convex' ? 'active' : ''}"
                  data-pov-shape="convex"
                >Convex (+)</button>
                <button
                  type="button"
                  class="q-lens-btn ${lensShape === 'concave' ? 'active' : ''}"
                  data-pov-shape="concave"
                >Concave (−)</button>
              </div>
            </div>

            <button
              type="button"
              class="confirm-focus-btn ${sim.isExactMatch ? 'ready' : ''}"
              id="btn-pov-finish"
            >
              ${sim.isExactMatch ? '✓ Perfect Focus! Go to Billing →' : '✓ Lock This Lens Power →'}
            </button>
          </section>

          <!-- CENTER: Realistic Binocular Eyeglasses over Dual-Zone Optometrist Chart & Reading Board -->
          <section class="studio-card chart-only-arena">
            <div class="chart-arena-head">
              <div class="studio-card-label">2 · Vision Test Through Selected Eyeglasses</div>
              <div class="selected-frame-mini-chip">
                ${renderFrameMiniSVG(selectedFrame)}
                <span>${selectedFrame.name} • ₹${selectedFrame.price}</span>
              </div>
            </div>

            <div class="isolated-chart-stage ${sim.isExactMatch ? 'focus-locked' : ''}" id="isolated-chart-stage">
              <div class="binocular-test-rig">
                <!-- Dual-Zone Clinical Vision Board aligned cleanly behind Left & Right Eyeglass Lenses -->
                <div
                  class="dual-optometrist-board"
                  id="pure-snellen-card"
                  style="filter: blur(${blurPx.toFixed(2)}px); transform: scale(${(sim.lensZoom || 1).toFixed(3)});"
                >
                  <!-- Left Lens Zone: Snellen Letter Chart -->
                  <div class="lens-vision-zone left-zone">
                    <div class="chart-top-tag">DISTANCE ACUITY</div>
                    <div class="pure-chart-row r1">E</div>
                    <div class="pure-chart-row r2">F &nbsp; P</div>
                    <div class="pure-chart-row r3">T &nbsp; O &nbsp; Z</div>
                    <div class="pure-chart-row r4">L &nbsp; P &nbsp; E &nbsp; D</div>
                    <div class="pure-chart-row r5">P &nbsp; E &nbsp; C &nbsp; F &nbsp; D</div>
                    <div class="pure-chart-bars">
                      <span class="bar-g"></span>
                      <span class="bar-r"></span>
                    </div>
                    <div class="chart-foot-tag">20 / 20 SNELLEN</div>
                  </div>

                  <!-- Center Nose-Bridge Divider Strip (Zero text under bridge!) -->
                  <div class="bridge-calibration-gap" aria-hidden="true">
                    <span>OD</span>
                    <i></i>
                    <span>OS</span>
                  </div>

                  <!-- Right Lens Zone: Graded Reading Acuity Card -->
                  <div class="lens-vision-zone right-zone">
                    <div class="chart-top-tag">${isMyopia ? 'CHALKBOARD TEST' : 'NEAR READING CARD'}</div>
                    <div class="reading-card-lines">
                      <p class="rd-l1">${isMyopia ? 'OPTICS LAB BOARD' : 'SCIENCE NOTEBOOK'}</p>
                      <p class="rd-l2">${isMyopia ? 'Focal Power P = 1 / f' : 'Convex (+) bends rays'}</p>
                      <p class="rd-l3">${isMyopia ? 'Concave (−) diverges light' : 'inward onto the retina'}</p>
                      <p class="rd-l4">${isMyopia ? 'onto the retina for sharp' : 'so close-up book print'}</p>
                      <p class="rd-l5">20/20 crystal-clear vision!</p>
                    </div>
                    <div class="pure-chart-bars">
                      <span class="bar-g"></span>
                      <span class="bar-r"></span>
                    </div>
                    <div class="chart-foot-tag">20 / 20 READING</div>
                  </div>
                </div>

                <!-- Realistic Sculpted Eyeglasses Overlay -->
                <div class="chart-frame-overlay-wrap" id="eyeglass-svg-holder">
                  ${renderRealisticEyeglassesSVG(selectedFrame, sim.isExactMatch)}
                </div>
              </div>
            </div>

            <p class="customer-live-quote ${sim.isExactMatch ? 'good' : sim.isWrongSign ? 'bad' : ''}" id="pov-voice-quote">
              👦 ${customer.name}: ${sim.povQuote}
            </p>
          </section>

          <!-- RIGHT: Proportional Live Ray Convergence Diagram + Optical Readout -->
          <section class="studio-card ray-studio-card">
            <div class="studio-card-label">3 · Live Light-Ray Convergence Diagram</div>

            <div class="ray-canvas-holder">
              <canvas id="pov-ray-canvas" width="380" height="255"></canvas>
            </div>

            <div class="ray-metrics-grid">
              <div class="ray-metric-tile">
                <span>Customer Eye</span>
                <strong>${customer.condition}</strong>
              </div>
              <div class="ray-metric-tile">
                <span>Focal Length (f)</span>
                <strong id="pov-focal-len">${this._focalLengthLabel(signedPower)}</strong>
              </div>
            </div>

            <div class="ray-optics-note ${sim.isExactMatch ? 'good' : sim.isWrongSign ? 'bad' : ''}" id="pov-ray-note">
              ${sim.rayCaption}
            </div>

            <div class="ray-legend-strip">
              <span><i class="dot-green"></i> On Retina = Clear</span>
              <span><i class="dot-red"></i> Off Retina = Blurry</span>
            </div>
          </section>
        </div>
      </div>
    `;

    this._selectedFrame = selectedFrame;

    const rayCanvasEl = document.getElementById('pov-ray-canvas');
    if (rayCanvasEl) {
      this.rayCanvas = new RayDiagramCanvas(rayCanvasEl);
      this.rayCanvas.render(customer, lensShape, powerMag, 0);
    }

    document.getElementById('btn-reopen-catalog').addEventListener('click', () => {
      if (this.onReopenCatalog) this.onReopenCatalog();
    });

    document.getElementById('btn-pov-finish').addEventListener('click', () => {
      if (this.onConfirmLens) this.onConfirmLens();
    });

    this.root.querySelectorAll('[data-pov-shape]').forEach((btn) => {
      btn.addEventListener('click', () => this.onSelectShape(btn.dataset.povShape));
    });

    document.getElementById('pov-power-slider').addEventListener('input', (e) => {
      this.onPowerInput(parseFloat(e.target.value));
    });
    document.getElementById('pov-pow-minus').addEventListener('click', () => this.onPowerStep(-0.5));
    document.getElementById('pov-pow-plus').addEventListener('click', () => this.onPowerStep(0.5));
  }

  updateLive({ customer, lensShape, powerMag }) {
    const sim = simulateVisionCorrection(customer, lensShape, powerMag);
    const signedPower = getSignedPower(lensShape, powerMag);
    const blurPx = this._computeBlurPx(sim);

    const chartCard = document.getElementById('pure-snellen-card');
    if (chartCard) {
      chartCard.style.filter = `blur(${blurPx.toFixed(2)}px)`;
      chartCard.style.transform = `scale(${(sim.lensZoom || 1).toFixed(3)})`;
    }

    const stage = document.getElementById('isolated-chart-stage');
    if (stage) {
      stage.classList.toggle('focus-locked', sim.isExactMatch);
    }

    const svgHolder = document.getElementById('eyeglass-svg-holder');
    if (svgHolder && this._selectedFrame) {
      svgHolder.innerHTML = renderRealisticEyeglassesSVG(this._selectedFrame, sim.isExactMatch);
    }

    const readout = document.getElementById('pov-power-readout');
    if (readout) {
      readout.textContent =
        powerMag > 0 ? `${signedPower > 0 ? '+' : ''}${signedPower.toFixed(1)} D` : '0.0 D';
    }

    const focalLenEl = document.getElementById('pov-focal-len');
    if (focalLenEl) {
      focalLenEl.textContent = this._focalLengthLabel(signedPower);
    }

    const sliderEl = document.getElementById('pov-power-slider');
    if (sliderEl && Math.abs(parseFloat(sliderEl.value) - powerMag) > 0.05) {
      sliderEl.value = String(Math.max(0.5, powerMag));
    }

    const quote = document.getElementById('pov-voice-quote');
    if (quote) {
      quote.className = `customer-live-quote ${sim.isExactMatch ? 'good' : sim.isWrongSign ? 'bad' : ''}`;
      quote.textContent = `👦 ${customer.name}: ${sim.povQuote}`;
    }

    const pill = document.getElementById('pov-clarity-pill');
    if (pill) {
      pill.className = `pov-clarity-pill ${sim.isExactMatch ? 'good' : sim.isWrongSign ? 'bad' : ''}`;
      pill.textContent = sim.isExactMatch
        ? '✓ 20/20 Crystal-Clear Focus!'
        : sim.isWrongSign
        ? '✗ Wrong Lens Direction'
        : `${sim.clarityPct}% Clarity • ${sim.readableLines}/5 Rows`;
    }

    const finishBtn = document.getElementById('btn-pov-finish');
    if (finishBtn) {
      finishBtn.className = `confirm-focus-btn ${sim.isExactMatch ? 'ready' : ''}`;
      finishBtn.textContent = sim.isExactMatch
        ? '✓ Perfect Focus! Go to Billing →'
        : '✓ Lock This Lens Power →';
    }

    const rayNote = document.getElementById('pov-ray-note');
    if (rayNote) {
      rayNote.className = `ray-optics-note ${sim.isExactMatch ? 'good' : sim.isWrongSign ? 'bad' : ''}`;
      rayNote.textContent = sim.rayCaption;
    }

    if (this.rayCanvas) {
      this.rayCanvas.render(customer, lensShape, powerMag, 0);
    }
  }

  destroy() {
    if (this.rayCanvas) {
      this.rayCanvas.destroy();
      this.rayCanvas = null;
    }
    this.root.innerHTML = '';
  }
}
