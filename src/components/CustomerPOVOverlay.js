import { getSignedPower, simulateVisionCorrection } from '../game/OpticsEngine.js';
import { RayDiagramCanvas } from './RayDiagramCanvas.js';

function renderBinocularFrameSVG(frame, hasLens) {
  const stroke = hasLens ? frame.color : '#334155';
  const shape = frame.shape || 'wayfarer';

  let leftLens = '';
  let rightLens = '';
  if (shape === 'round') {
    leftLens = `<circle cx="340" cy="360" r="245" fill="none" stroke="${stroke}" stroke-width="24"/>`;
    rightLens = `<circle cx="940" cy="360" r="245" fill="none" stroke="${stroke}" stroke-width="24"/>`;
  } else if (shape === 'cateye') {
    leftLens = `<path d="M 65,160 Q 340,175 585,205 Q 570,575 330,575 Q 95,575 65,160 Z" fill="none" stroke="${stroke}" stroke-width="24"/>`;
    rightLens = `<path d="M 1215,160 Q 940,175 695,205 Q 710,575 950,575 Q 1185,575 1215,160 Z" fill="none" stroke="${stroke}" stroke-width="24"/>`;
  } else if (shape === 'square') {
    leftLens = `<rect x="75" y="135" width="510" height="430" rx="28" fill="none" stroke="${stroke}" stroke-width="24"/>`;
    rightLens = `<rect x="695" y="135" width="510" height="430" rx="28" fill="none" stroke="${stroke}" stroke-width="24"/>`;
  } else {
    leftLens = `<rect x="75" y="140" width="510" height="425" rx="82" fill="none" stroke="${stroke}" stroke-width="24"/>`;
    rightLens = `<rect x="695" y="140" width="510" height="425" rx="82" fill="none" stroke="${stroke}" stroke-width="24"/>`;
  }

  return `
    <svg class="pov-goggles-svg" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
      ${leftLens}
      ${rightLens}
      <path d="M 585,275 Q 640,245 695,275" fill="none" stroke="${stroke}" stroke-width="22" stroke-linecap="round"/>
      <line x1="0" y1="240" x2="75" y2="240" stroke="${stroke}" stroke-width="24"/>
      <line x1="1205" y1="240" x2="1280" y2="240" stroke="${stroke}" stroke-width="24"/>
    </svg>
  `;
}

function renderNearBookMarkup(customer) {
  const isCookbook = customer.viewScene === 'cookbook';
  const lines = isCookbook
    ? [
        '1. Sift 2 cups warm flour & 1/2 tsp crushed cardamom.',
        '2. Steep a pinch of saffron strands in warm milk.',
        '3. Fold in melted ghee & jaggery until smooth.',
        '4. Bake at 180°C for 12 minutes until golden brown!'
      ]
    : [
        '1. Convex (+) converging lens bends light rays inward.',
        '2. Measured focal length f = 33.3 cm (0.333 meters).',
        '3. Optical Power P = 1 / 0.333 m = +3.0 Diopters.',
        '4. Light converges cleanly onto the retina fovea.'
      ];

  return `
    <div class="pov-near-book">
      <div class="pov-book-title">${isCookbook ? "Grandma Meera's Cardamom Cookies" : 'Science Lab Notebook — Optics'}</div>
      <div class="pov-book-cols">
        <div class="pov-book-page">
          ${lines.slice(0, 2).map((l) => `<p>${l}</p>`).join('')}
        </div>
        <div class="pov-book-page">
          ${lines.slice(2).map((l) => `<p>${l}</p>`).join('')}
        </div>
      </div>
    </div>
  `;
}

export class CustomerPOVOverlay {
  constructor(rootEl, { onSelectShape, onPowerInput, onPowerStep, onBackToCounter }) {
    this.root = rootEl;
    this.onSelectShape = onSelectShape;
    this.onPowerInput = onPowerInput;
    this.onPowerStep = onPowerStep;
    this.onBackToCounter = onBackToCounter;
    this.rayCanvas = null;
  }

  _computeBlurStyle(sim) {
    if (sim.isExactMatch || sim.effectiveBlurD < 0.05) {
      return { blurPx: 0, zoom: sim.lensZoom || 1.0 };
    }
    const blurPx = Math.min(22, 4.5 + sim.effectiveBlurD * 5.2);
    return { blurPx, zoom: sim.lensZoom || 1.0 };
  }

  render({ customer, lensShape, powerMag, selectedFrame, onDemandCost, stockedConcave, stockedConvex }) {
    const sim = simulateVisionCorrection(customer, lensShape, powerMag);
    const signedPower = getSignedPower(lensShape, powerMag);
    const { blurPx, zoom } = this._computeBlurStyle(sim);
    const isDistant = customer.viewType === 'distant';
    const hasLens = Boolean(lensShape && powerMag > 0);

    // Distant POV zooms slightly across the room toward the shelves & E F P T O Z wall chart!
    const baseScale = isDistant ? 1.24 * zoom : 1.05 * zoom;

    this.root.innerHTML = `
      <div class="pov-fullscreen-backdrop">
        <!-- Entire Store Environment viewed through Customer's Eyes -->
        <div
          class="pov-world-layer ${isDistant ? 'distant-cam' : 'near-cam'}"
          id="pov-world-layer"
          style="filter: blur(${blurPx.toFixed(1)}px); transform: scale(${baseScale.toFixed(3)});"
        >
          <div class="store-scene-box">
            <img class="scene-bg-img" src="/assets/store-bg.jpg" alt="" draggable="false" />

            <!-- Crisp Vector Snellen Chart aligned 1:1 over wall chart for crystal-clear reading when focused -->
            <div class="pov-wall-chart-hi">
              <div class="pov-chart-row r1">E</div>
              <div class="pov-chart-row r2">F &nbsp; P</div>
              <div class="pov-chart-row r3">T &nbsp; O &nbsp; Z</div>
              <div class="pov-chart-row r4">L &nbsp; P &nbsp; E &nbsp; D</div>
              <div class="pov-chart-row r5">P &nbsp; E &nbsp; C &nbsp; F &nbsp; D</div>
              <div class="pov-chart-bars">
                <span class="bar-g"></span>
                <span class="bar-r"></span>
              </div>
            </div>
          </div>

          ${!isDistant ? renderNearBookMarkup(customer) : ''}
        </div>

        <!-- Giant First-Person Eyeglass Frame Silhouette -->
        ${renderBinocularFrameSVG(selectedFrame, hasLens)}

        <!-- Top POV Header Pill -->
        <div class="pov-top-hud">
          <div class="pov-who-pill">
            <span>👁️ Looking Through <strong>${customer.name}'s</strong> Eyes (${customer.condition} • Rx ${customer.prescriptionLabel})</span>
          </div>
          <button class="pov-close-btn" id="btn-pov-back">← Back to Shop Counter</button>
        </div>

        <!-- Compact Bottom Floating Lens Focuser Bar -->
        <div class="pov-bottom-dock">
          <div class="pov-feedback-row">
            <div class="pov-voice-quote ${sim.isExactMatch ? 'good' : sim.isWrongSign ? 'bad' : ''}" id="pov-voice-quote">
              ${sim.povQuote}
            </div>
            <span class="pov-clarity-pill ${sim.isExactMatch ? 'good' : sim.isWrongSign ? 'bad' : ''}" id="pov-clarity-pill">
              ${sim.isExactMatch ? '20/20 Crystal Clear!' : sim.isWrongSign ? 'Worse Blur!' : `${sim.clarityPct}% Clarity • ${sim.readableLines}/5 Lines`}
            </span>
          </div>

          <div class="pov-controls-grid">
            <div class="pov-lens-btns">
              <button class="pov-lens-btn ${lensShape === 'concave' ? 'selected' : ''}" data-pov-shape="concave">
                <strong>Concave (−)</strong>
                <small>${stockedConcave > 0 ? `Crate: ${stockedConcave}` : `₹${onDemandCost}`} • Myopia</small>
              </button>
              <button class="pov-lens-btn ${lensShape === 'convex' ? 'selected' : ''}" data-pov-shape="convex">
                <strong>Convex (+)</strong>
                <small>${stockedConvex > 0 ? `Crate: ${stockedConvex}` : `₹${onDemandCost}`} • Hypermetropia</small>
              </button>
            </div>

            <div class="pov-slider-wrap">
              <div class="pov-slider-head">
                <span>DRAG LENS FOCUS:</span>
                <strong id="pov-power-readout">${hasLens ? `${signedPower > 0 ? '+' : ''}${signedPower.toFixed(1)} D` : '0.0 D'}</strong>
              </div>
              <div class="pov-slider-row">
                <button class="dial-step-btn" id="pov-pow-minus">−0.5</button>
                <input type="range" id="pov-power-slider" min="0" max="4" step="0.5" value="${powerMag}" />
                <button class="dial-step-btn" id="pov-pow-plus">+0.5</button>
              </div>
            </div>

            <div class="pov-ray-mini">
              <canvas id="pov-ray-canvas" width="250" height="82"></canvas>
            </div>

            <button class="pov-done-btn ${sim.isExactMatch ? 'ready' : ''}" id="btn-pov-finish">
              ${sim.isExactMatch ? '🎯 20/20 Locked! Set Price →' : '← Back to Counter'}
            </button>
          </div>
        </div>
      </div>
    `;

    this.rayCanvas = new RayDiagramCanvas(document.getElementById('pov-ray-canvas'));
    this.rayCanvas.render(customer, lensShape, powerMag, 0);

    document.getElementById('btn-pov-back').addEventListener('click', () => this.onBackToCounter());
    document.getElementById('btn-pov-finish').addEventListener('click', () => this.onBackToCounter());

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
    const { blurPx, zoom } = this._computeBlurStyle(sim);
    const isDistant = customer.viewType === 'distant';
    const baseScale = isDistant ? 1.24 * zoom : 1.05 * zoom;

    const world = document.getElementById('pov-world-layer');
    if (world) {
      world.style.filter = `blur(${blurPx.toFixed(1)}px)`;
      world.style.transform = `scale(${baseScale.toFixed(3)})`;
    }

    const readout = document.getElementById('pov-power-readout');
    if (readout) {
      readout.textContent = powerMag > 0 && lensShape ? `${signedPower > 0 ? '+' : ''}${signedPower.toFixed(1)} D` : '0.0 D';
    }

    const quote = document.getElementById('pov-voice-quote');
    if (quote) {
      quote.className = `pov-voice-quote ${sim.isExactMatch ? 'good' : sim.isWrongSign ? 'bad' : ''}`;
      quote.textContent = sim.povQuote;
    }

    const pill = document.getElementById('pov-clarity-pill');
    if (pill) {
      pill.className = `pov-clarity-pill ${sim.isExactMatch ? 'good' : sim.isWrongSign ? 'bad' : ''}`;
      pill.textContent = sim.isExactMatch
        ? '20/20 Crystal Clear!'
        : sim.isWrongSign
        ? 'Worse Blur!'
        : `${sim.clarityPct}% Clarity • ${sim.readableLines}/5 Lines`;
    }

    const finishBtn = document.getElementById('btn-pov-finish');
    if (finishBtn) {
      finishBtn.className = `pov-done-btn ${sim.isExactMatch ? 'ready' : ''}`;
      finishBtn.textContent = sim.isExactMatch ? '🎯 20/20 Locked! Set Price →' : '← Back to Counter';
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
