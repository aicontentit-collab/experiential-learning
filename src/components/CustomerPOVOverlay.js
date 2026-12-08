import { getSignedPower, simulateVisionCorrection } from '../game/OpticsEngine.js';
import { RayDiagramCanvas } from './RayDiagramCanvas.js';

function renderBinocularFrameSVG(frame, hasLens) {
  const stroke = hasLens ? frame.color : '#334155';
  const shape = frame.shape || 'wayfarer';
  const lensTint = hasLens ? 'rgba(224, 242, 254, 0.16)' : 'rgba(255, 255, 255, 0.06)';

  // 1. Original Full-Screen First-Person Desktop Eyeglass Frame (viewBox 1280x720)
  let deskLeft = '';
  let deskRight = '';
  if (shape === 'round') {
    deskLeft = `<circle cx="340" cy="360" r="245" fill="none" stroke="${stroke}" stroke-width="24"/>`;
    deskRight = `<circle cx="940" cy="360" r="245" fill="none" stroke="${stroke}" stroke-width="24"/>`;
  } else if (shape === 'cateye') {
    deskLeft = `<path d="M 65,160 Q 340,175 585,205 Q 570,575 330,575 Q 95,575 65,160 Z" fill="none" stroke="${stroke}" stroke-width="24"/>`;
    deskRight = `<path d="M 1215,160 Q 940,175 695,205 Q 710,575 950,575 Q 1185,575 1215,160 Z" fill="none" stroke="${stroke}" stroke-width="24"/>`;
  } else if (shape === 'square') {
    deskLeft = `<rect x="75" y="135" width="510" height="430" rx="28" fill="none" stroke="${stroke}" stroke-width="24"/>`;
    deskRight = `<rect x="695" y="135" width="510" height="430" rx="28" fill="none" stroke="${stroke}" stroke-width="24"/>`;
  } else {
    deskLeft = `<rect x="75" y="140" width="510" height="425" rx="82" fill="none" stroke="${stroke}" stroke-width="24"/>`;
    deskRight = `<rect x="695" y="140" width="510" height="425" rx="82" fill="none" stroke="${stroke}" stroke-width="24"/>`;
  }

  // 2. Compact Centered Mobile Landscape Trial Frame (viewBox 640x240)
  let mobLeft = '';
  let mobRight = '';
  if (shape === 'round') {
    mobLeft = `<circle cx="190" cy="122" r="78" fill="${lensTint}" stroke="${stroke}" stroke-width="11"/>`;
    mobRight = `<circle cx="450" cy="122" r="78" fill="${lensTint}" stroke="${stroke}" stroke-width="11"/>`;
  } else if (shape === 'cateye') {
    mobLeft = `<path d="M 88,58 Q 190,66 280,82 Q 272,196 186,196 Q 100,196 88,58 Z" fill="${lensTint}" stroke="${stroke}" stroke-width="11"/>`;
    mobRight = `<path d="M 552,58 Q 450,66 360,82 Q 368,196 454,196 Q 540,196 552,58 Z" fill="${lensTint}" stroke="${stroke}" stroke-width="11"/>`;
  } else if (shape === 'square') {
    mobLeft = `<rect x="94" y="48" width="188" height="146" rx="14" fill="${lensTint}" stroke="${stroke}" stroke-width="11"/>`;
    mobRight = `<rect x="358" y="48" width="188" height="146" rx="14" fill="${lensTint}" stroke="${stroke}" stroke-width="11"/>`;
  } else {
    mobLeft = `<rect x="94" y="50" width="188" height="144" rx="32" fill="${lensTint}" stroke="${stroke}" stroke-width="11"/>`;
    mobRight = `<rect x="358" y="50" width="188" height="144" rx="32" fill="${lensTint}" stroke="${stroke}" stroke-width="11"/>`;
  }

  return `
    <!-- Full-Size Original Desktop POV Frame -->
    <svg class="pov-desktop-goggles-svg" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
      ${deskLeft}
      ${deskRight}
      <path d="M 585,275 Q 640,245 695,275" fill="none" stroke="${stroke}" stroke-width="22" stroke-linecap="round"/>
      <line x1="0" y1="240" x2="75" y2="240" stroke="${stroke}" stroke-width="24"/>
      <line x1="1205" y1="240" x2="1280" y2="240" stroke="${stroke}" stroke-width="24"/>
    </svg>

    <!-- Compact Centered Mobile Landscape POV Frame -->
    <div class="pov-center-lens-wrap" aria-hidden="true">
      <svg class="pov-goggles-svg" viewBox="0 0 640 240" preserveAspectRatio="xMidYMid meet">
        <line x1="18" y1="96" x2="94" y2="96" stroke="${stroke}" stroke-width="10" stroke-linecap="round"/>
        <line x1="546" y1="96" x2="622" y2="96" stroke="${stroke}" stroke-width="10" stroke-linecap="round"/>
        ${mobLeft}
        ${mobRight}
        <path d="M 282,102 Q 320,84 358,102" fill="none" stroke="${stroke}" stroke-width="10" stroke-linecap="round"/>
        <line x1="126" y1="74" x2="164" y2="63" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.65"/>
        <line x1="390" y1="74" x2="428" y2="63" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.65"/>
      </svg>
    </div>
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
    const baseScale = isDistant ? 1.22 * zoom : 1.05 * zoom;

    this.root.innerHTML = `
      <div class="pov-fullscreen-backdrop">
        <!-- Top POV Header Pill -->
        <div class="pov-top-hud">
          <div class="pov-who-pill">
            <span>👁️ <strong>${customer.name}'s</strong> POV (${customer.condition} • Rx ${customer.prescriptionLabel})</span>
          </div>
          <button class="pov-close-btn" id="btn-pov-back" type="button">← Back to Counter</button>
        </div>

        <!-- Middle POV Stage Window -->
        <div class="pov-stage-viewport">
          <div
            class="pov-world-layer ${isDistant ? 'distant-cam' : 'near-cam'}"
            id="pov-world-layer"
            style="filter: blur(${blurPx.toFixed(1)}px); transform: scale(${baseScale.toFixed(3)});"
          >
            <div class="store-scene-box pov-centered-scene">
              <img class="scene-bg-img" src="/assets/store-bg.jpg" alt="" draggable="false" />

              <!-- Crisp Vector Snellen Chart aligned 1:1 over wall chart -->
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

          ${renderBinocularFrameSVG(selectedFrame, hasLens)}
        </div>

        <!-- Well-Proportioned Bottom Lens Focuser Bar -->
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
              <button class="pov-lens-btn ${lensShape === 'concave' ? 'selected' : ''}" data-pov-shape="concave" type="button">
                <strong>Concave (−)</strong>
                <small>${stockedConcave > 0 ? `Crate: ${stockedConcave}` : `₹${onDemandCost}`} • Myopia</small>
              </button>
              <button class="pov-lens-btn ${lensShape === 'convex' ? 'selected' : ''}" data-pov-shape="convex" type="button">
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
                <button class="dial-step-btn" id="pov-pow-minus" type="button">−0.5</button>
                <input type="range" id="pov-power-slider" min="0" max="4" step="0.5" value="${powerMag}" />
                <button class="dial-step-btn" id="pov-pow-plus" type="button">+0.5</button>
              </div>
            </div>

            <div class="pov-ray-mini">
              <canvas id="pov-ray-canvas" width="230" height="76"></canvas>
            </div>

            <button class="pov-done-btn ${sim.isExactMatch ? 'ready' : ''}" id="btn-pov-finish" type="button">
              ${sim.isExactMatch ? '🎯 20/20 Locked! Set Price →' : '← Back to Counter'}
            </button>
          </div>
        </div>
      </div>
    `;

    const rayCanvasEl = document.getElementById('pov-ray-canvas');
    if (rayCanvasEl) {
      this.rayCanvas = new RayDiagramCanvas(rayCanvasEl);
      this.rayCanvas.render(customer, lensShape, powerMag, 0);
    }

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
    const baseScale = isDistant ? 1.22 * zoom : 1.05 * zoom;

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
