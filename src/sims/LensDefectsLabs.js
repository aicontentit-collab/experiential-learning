/**
 * Interactive CBSE Light & Eye Optics Tabs (Tabs 5 & 6 for 3D Human Eye Explorer):
 *  - Tab 5 ("Types of Lenses"): Side-by-side Convex (Converging, +) vs Concave (Diverging, −) animated ray diagrams
 *  - Tab 6 ("Correcting Eye Defects"): Side cross-section of Myopia / Hypermetropia with No lens / Concave / Convex + optional Predict-First quiz
 */

const DEFECT_OUTCOMES = {
  myopia: {
    none: {
      position: 'front',
      focalX: 404,
      retinaX: 486,
      tone: 'red',
      resultText: 'Image forms IN FRONT OF the retina: blurred vision',
      subDetail: 'Parallel rays converge too early inside the elongated eyeball and spread out before reaching the retina.',
      note: null
    },
    concave: {
      position: 'on',
      focalX: 486,
      retinaX: 486,
      tone: 'green',
      resultText: 'Image forms ON the retina: clear vision ✓',
      subDetail: 'Exact optical correction for myopia (near-sightedness).',
      note: 'Concave lens diverges the rays slightly, so the eye lens focuses them farther back, onto the retina'
    },
    convex: {
      position: 'front',
      focalX: 356,
      retinaX: 486,
      tone: 'red',
      resultText: 'Image forms IN FRONT OF the retina: blurred vision',
      subDetail: 'Even further in front of the retina — a converging lens adds extra bending and worsens myopia.',
      note: null
    }
  },
  hyperopia: {
    none: {
      position: 'behind',
      focalX: 528,
      retinaX: 436,
      tone: 'orange',
      resultText: 'Image forms BEHIND the retina: blurred vision',
      subDetail: 'Near diverging rays reach the shortened retina before meeting; dashed lines show where they would meet behind the retina.',
      note: null
    },
    concave: {
      position: 'behind',
      focalX: 590,
      retinaX: 436,
      tone: 'orange',
      resultText: 'Image forms BEHIND the retina: blurred vision',
      subDetail: 'Even further behind the retina — a diverging lens spreads near rays even wider and worsens hypermetropia.',
      note: null
    },
    convex: {
      position: 'on',
      focalX: 436,
      retinaX: 436,
      tone: 'green',
      resultText: 'Image forms ON the retina: clear vision ✓',
      subDetail: 'Exact optical correction for hypermetropia (far-sightedness).',
      note: 'Convex lens converges the rays slightly, so the eye lens focuses them sooner, onto the retina'
    }
  }
};

export class LensDefectsLabs {
  constructor(hostEl) {
    this.hostEl = hostEl;
    this.mode = null; // null | 'lenses' | 'defects'
    this.rafId = null;

    // Tab 5 state ("Types of Lenses")
    this.lensesLit = false;
    this.lensAnimStart = 0;

    // Tab 6 state ("Correcting Eye Defects")
    this.defect = 'myopia'; // 'myopia' | 'hyperopia'
    this.chosenLens = 'none'; // 'none' | 'concave' | 'convex'
    this.predictFirst = false;
    this.prediction = null; // null | 'front' | 'on' | 'behind'
    this.defectAnimStart = performance.now();

    this._photonNodes = [];
  }

  setMode(mode) {
    const next = mode === 'lenses' || mode === 'defects' ? mode : null;
    if (this.mode === next) return;
    this.mode = next;
    this._stopLoop();

    if (!this.mode) {
      this.hostEl.classList.add('hidden');
      this.hostEl.innerHTML = '';
      return;
    }

    this.hostEl.classList.remove('hidden');
    if (this.mode === 'lenses') {
      this.lensesLit = false;
      this.renderLensesTab();
    } else {
      this.defectAnimStart = performance.now();
      this.renderDefectsTab();
    }
    this._startLoop();
  }

  _startLoop() {
    this._stopLoop();
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      this._tickAnimations(now);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _tickAnimations(now) {
    if (this.mode === 'lenses' && this.lensesLit) {
      const elapsedSec = (now - this.lensAnimStart) / 1000;
      const drawProgress = Math.min(1, elapsedSec / 0.85);
      const waveOffset = elapsedSec * 48;

      this.hostEl.querySelectorAll('.lens-anim-group').forEach((grp) => {
        const clipRect = grp.querySelector('.ray-reveal-rect');
        if (clipRect) {
          clipRect.setAttribute('width', String(22 + 465 * drawProgress));
        }
        const focusEl = grp.querySelector('.lens-focus-group');
        if (focusEl) {
          focusEl.style.opacity = drawProgress > 0.58 ? '1' : '0';
        }
        const vLines = grp.querySelector('.virtual-back-lines');
        if (vLines) {
          vLines.style.opacity = drawProgress > 0.5 ? '0.92' : '0';
        }
      });

      this._photonNodes.forEach((p) => {
        if (!p.el || !p.pts || p.pts.length < 2) return;
        const cycle = ((elapsedSec * 0.48 + p.phase) % 1);
        const pos = this._samplePolyline(p.pts, cycle);
        p.el.setAttribute('cx', pos.x.toFixed(1));
        p.el.setAttribute('cy', pos.y.toFixed(1));
        p.el.style.opacity = cycle <= drawProgress || drawProgress >= 0.99 ? '1' : '0';
      });

      this.hostEl.querySelectorAll('.ray-dash-flow').forEach((el) => {
        el.setAttribute('stroke-dashoffset', String(-waveOffset));
      });
    } else if (this.mode === 'defects') {
      const elapsedSec = (now - this.defectAnimStart) / 1000;
      const drawProgress = Math.min(1, elapsedSec / 0.72);
      this._photonNodes.forEach((p) => {
        if (!p.el || !p.pts || p.pts.length < 2) return;
        const cycle = (elapsedSec * 0.44 + p.phase) % 1;
        const pos = this._samplePolyline(p.pts, cycle);
        p.el.setAttribute('cx', pos.x.toFixed(1));
        p.el.setAttribute('cy', pos.y.toFixed(1));
        p.el.style.opacity = cycle <= drawProgress || drawProgress >= 0.99 ? '1' : '0';
      });
    }
  }

  _samplePolyline(pts, t01) {
    let total = 0;
    const lens = [];
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      lens.push(d);
      total += d;
    }
    if (total <= 0) return pts[0];
    let target = t01 * total;
    for (let i = 0; i < lens.length; i++) {
      if (target <= lens[i] || i === lens.length - 1) {
        const u = lens[i] > 0 ? Math.min(1, Math.max(0, target / lens[i])) : 0;
        return {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * u,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * u
        };
      }
      target -= lens[i];
    }
    return pts[pts.length - 1];
  }

  // =========================================================================
  // TAB 5: TYPES OF LENSES (Convex vs Concave Side-by-Side)
  // =========================================================================
  renderLensesTab() {
    this._photonNodes = [];
    const offsets = [-46, -23, 0, 23, 46];

    const buildLensDiagram = (type) => {
      const isConvex = type === 'convex';
      const lx = 225;
      const py = 132;
      const focusX = isConvex ? 355 : 95;
      const endX = isConvex ? 448 : 425;
      const clipId = `ray-clip-${type}`;

      // Pre-compute 5 physically accurate ray paths
      const raysMeta = offsets.map((dy, i) => {
        const inY = py + dy;
        let outY = inY;
        if (dy !== 0) {
          if (isConvex) {
            // Passes cleanly through Principal Focus (355, 132)
            outY = py + (dy * (focusX - endX)) / (focusX - lx);
          } else {
            // Spreads outward as if coming straight from virtual focus (95, 132)
            outY = py + (dy * (endX - focusX)) / (lx - focusX);
          }
        }
        const pts = [
          { x: 24, y: inY },
          { x: lx, y: inY },
          { x: endX, y: outY }
        ];
        return { dy, inY, outY, pts, isAxis: dy === 0, idx: i };
      });

      const lensShapePath = isConvex
        ? `M ${lx} 46 Q ${lx + 27} ${py} ${lx} 218 Q ${lx - 27} ${py} ${lx} 46 Z`
        : `M ${lx - 22} 46 L ${lx + 22} 46 Q ${lx + 6} ${py} ${lx + 22} 218 L ${lx - 22} 218 Q ${lx - 6} ${py} ${lx - 22} 46 Z`;

      const arrowPath = (x1, y1, x2, y2, color) => {
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const s = 5.2;
        const p1x = mx - s * Math.cos(ang - 0.52);
        const p1y = my - s * Math.sin(ang - 0.52);
        const p2x = mx - s * Math.cos(ang + 0.52);
        const p2y = my - s * Math.sin(ang + 0.52);
        return `<polyline points="${p1x.toFixed(1)},${p1y.toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`;
      };

      const rayColor = isConvex ? '#0284c7' : '#d97706';
      const axisColor = '#475569';

      return `
        <svg class="optics-svg" viewBox="0 0 480 264" role="img" aria-label="${
          isConvex ? 'Convex converging lens ray diagram' : 'Concave diverging lens ray diagram'
        }">
          <defs>
            <linearGradient id="glass-${type}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="${isConvex ? '#bae6fd' : '#fde68a'}" stop-opacity="0.72" />
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.88" />
              <stop offset="100%" stop-color="${isConvex ? '#7dd3fc' : '#fcd34d'}" stop-opacity="0.75" />
            </linearGradient>
            <clipPath id="${clipId}">
              <rect class="ray-reveal-rect" x="0" y="0" width="${this.lensesLit ? 480 : 0}" height="264" />
            </clipPath>
          </defs>

          <!-- Principal Axis -->
          <line x1="16" y1="${py}" x2="466" y2="${py}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="6 4" />
          <text x="20" y="${py - 7}" font-size="10.5" font-weight="800" fill="#64748b">Principal Axis</text>

          <!-- Lens Cross-Section Silhouette -->
          <path d="${lensShapePath}" fill="url(#glass-${type})" stroke="${isConvex ? '#0369a1' : '#b45309'}" stroke-width="2.4" />
          <line x1="${lx}" y1="40" x2="${lx}" y2="224" stroke="${isConvex ? '#0369a1' : '#b45309'}" stroke-width="1" stroke-dasharray="3 3" opacity="0.45" />
          <text x="${lx}" y="30" text-anchor="middle" font-size="12" font-weight="900" fill="#0f172a">
            ${isConvex ? 'CONVEX LENS (Converging)' : 'CONCAVE LENS (Diverging)'}
          </text>
          <text x="${lx}" y="242" text-anchor="middle" font-size="10" font-weight="800" fill="#475569">
            ${isConvex ? 'Thick in middle · Thin at edges' : 'Thin in middle · Thick at edges'}
          </text>

          <!-- Animated Ray Layer (hidden until "Pass light" clicked) -->
          <g class="lens-anim-group" style="display: ${this.lensesLit ? 'inline' : 'none'};">
            ${
              !isConvex
                ? `<g class="virtual-back-lines" style="opacity: ${this.lensesLit ? 0.92 : 0};">
                    ${raysMeta
                      .filter((r) => !r.isAxis)
                      .map(
                        (r) =>
                          `<line x1="${lx}" y1="${r.inY}" x2="${focusX}" y2="${py}" stroke="#9333ea" stroke-width="1.8" stroke-dasharray="5 4" />`
                      )
                      .join('')}
                  </g>`
                : ''
            }

            <g clip-path="url(#${clipId})">
              ${raysMeta
                .map((r) => {
                  const col = r.isAxis ? axisColor : rayColor;
                  return `
                    <polyline
                      points="24,${r.inY} ${lx},${r.inY} ${endX},${r.outY}"
                      fill="none"
                      stroke="${col}"
                      stroke-width="${r.isAxis ? '2.2' : '2.4'}"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    ${arrowPath(55, r.inY, 155, r.inY, col)}
                    ${arrowPath(lx + 15, r.inY + ((r.outY - r.inY) * 15) / (endX - lx), endX - 15, r.outY - ((r.outY - r.inY) * 15) / (endX - lx), col)}
                    <circle class="lens-photon" data-ray="${type}-${r.idx}" cx="24" cy="${r.inY}" r="3.8" fill="${
                      isConvex ? '#0f766e' : '#b45309'
                    }" stroke="#ffffff" stroke-width="1.2" />
                  `;
                })
                .join('')}
            </g>

            <!-- Focus Point Marker -->
            <g class="lens-focus-group" style="opacity: ${this.lensesLit ? 1 : 0}; transition: opacity 0.25s ease;">
              <circle cx="${focusX}" cy="${py}" r="8" fill="${isConvex ? 'rgba(15, 118, 110, 0.22)' : 'rgba(147, 51, 234, 0.2)'}" />
              <circle cx="${focusX}" cy="${py}" r="4.8" fill="${isConvex ? '#0f766e' : '#9333ea'}" stroke="#ffffff" stroke-width="1.6" />
              <rect x="${focusX - 58}" y="${py + 14}" width="116" height="22" rx="7" fill="rgba(255,252,246,0.95)" stroke="${
                isConvex ? '#0f766e' : '#9333ea'
              }" stroke-width="1.4" />
              <text x="${focusX}" y="${py + 29}" text-anchor="middle" font-size="10.5" font-weight="900" fill="${
                isConvex ? '#0f766e' : '#7e22ce'
              }">
                ${isConvex ? 'F (Principal Focus)' : 'F (virtual focus)'}
              </text>
            </g>
          </g>
        </svg>
      `;
    };

    this.hostEl.innerHTML = `
      <div class="lab-shell">
        <div class="lab-head-bar">
          <div>
            <span class="lab-step-badge">Step 5 · CBSE Light &amp; Optics</span>
            <h2>Types of Lenses — Converging vs Diverging</h2>
            <p class="lab-sub">Compare how a <strong>Convex</strong> lens and a <strong>Concave</strong> lens bend 5 parallel light rays around the <strong>Principal Axis</strong>.</p>
          </div>
          <button type="button" class="lab-primary-btn" id="btn-pass-light">
            ${this.lensesLit ? '↺ Replay Pass light' : '🔦 Pass light'}
          </button>
        </div>

        <div class="lenses-pair-grid">
          <section class="lab-card lens-card">
            <div class="lens-card-top">
              <span class="lens-pill convex">Convex Lens</span>
              <span class="lens-tag-muted">Positive (+) Power</span>
            </div>
            <div class="optics-svg-wrap">${buildLensDiagram('convex')}</div>
            <div class="lens-caption-box ${this.lensesLit ? 'good' : 'neutral'}">
              ${
                this.lensesLit
                  ? 'Rays CONVERGE: converging lens, positive (+) power'
                  : 'Click <strong>Pass light</strong> to see parallel rays bend inwards to F (Principal Focus).'
              }
            </div>
          </section>

          <section class="lab-card lens-card">
            <div class="lens-card-top">
              <span class="lens-pill concave">Concave Lens</span>
              <span class="lens-tag-muted">Negative (−) Power</span>
            </div>
            <div class="optics-svg-wrap">${buildLensDiagram('concave')}</div>
            <div class="lens-caption-box ${this.lensesLit ? 'warn' : 'neutral'}">
              ${
                this.lensesLit
                  ? 'Rays DIVERGE: diverging lens, negative (−) power'
                  : 'Click <strong>Pass light</strong> to see rays spread apart and trace dashed lines back to F (virtual focus).'
              }
            </div>
          </section>
        </div>
      </div>
    `;

    // Register animated photon trajectories for both lenses
    if (this.lensesLit) {
      ['convex', 'concave'].forEach((type) => {
        const isConvex = type === 'convex';
        const lx = 225;
        const py = 132;
        const focusX = isConvex ? 355 : 95;
        const endX = isConvex ? 448 : 425;
        offsets.forEach((dy, i) => {
          const inY = py + dy;
          const outY =
            dy === 0
              ? py
              : isConvex
                ? py + (dy * (focusX - endX)) / (focusX - lx)
                : py + (dy * (endX - focusX)) / (lx - focusX);
          const el = this.hostEl.querySelector(`.lens-photon[data-ray="${type}-${i}"]`);
          if (el) {
            this._photonNodes.push({
              el,
              phase: (i * 0.14) % 1,
              pts: [
                { x: 24, y: inY },
                { x: lx, y: inY },
                { x: endX, y: outY }
              ]
            });
          }
        });
      });
    }

    this.hostEl.querySelector('#btn-pass-light')?.addEventListener('click', () => {
      this.lensesLit = true;
      this.lensAnimStart = performance.now();
      this.renderLensesTab();
    });
  }

  // =========================================================================
  // TAB 6: CORRECTING EYE DEFECTS (All 6 Defect × Lens Combinations + Predict)
  // =========================================================================
  renderDefectsTab() {
    this._photonNodes = [];
    const scenario = DEFECT_OUTCOMES[this.defect][this.chosenLens];
    const isHiddenForPredict = this.predictFirst && !this.prediction;
    const isMyopia = this.defect === 'myopia';
    const retinaX = scenario.retinaX; // 486 (elongated) vs 436 (shortened)
    const focalX = scenario.focalX;

    const py = 140;
    const specX = 134;
    const corneaX = 216;
    const eyeLensX = 258;
    const srcX = 24;

    // 5 rays: center ray (dy=0) stays strictly on Principal Axis (y=140) without bending
    const baseOffsets = [-38, -19, 0, 19, 38];

    const raySpecs = baseOffsets.map((dy, idx) => {
      let yStart = py + dy;
      let yAtSpec = py + dy;
      let yAtEyeLens = py + dy;

      if (isMyopia) {
        // Distant object: parallel horizontal rays enter from left
        yStart = py + dy;
        yAtSpec = py + dy;
        if (this.chosenLens === 'none') {
          yAtEyeLens = py + dy;
        } else if (this.chosenLens === 'concave') {
          // Concave lens diverges slightly before eye lens
          yAtEyeLens = py + dy * 1.24;
        } else {
          // Convex lens pre-converges slightly before eye lens
          yAtEyeLens = py + dy * 0.74;
        }
      } else {
        // Hypermetropia: NEAR object on the left -> rays enter slightly diverging!
        yStart = py + dy * 0.22;
        yAtSpec = py + dy * 0.62;
        if (this.chosenLens === 'none') {
          // Continue diverging linearly until reaching eye lens
          yAtEyeLens = py + dy * 1.05;
        } else if (this.chosenLens === 'concave') {
          // Diverge even wider through concave lens!
          yAtEyeLens = py + dy * 1.28;
        } else {
          // Convex lens converges rays inward slightly before eye lens
          yAtEyeLens = py + dy * 0.72;
        }
      }

      // Compute post-eye-lens solid & optional dashed extension behind retina
      let solidEndX = focalX;
      let solidEndY = py;
      let dashedPoints = null;

      if (dy === 0) {
        solidEndX = Math.max(retinaX, focalX);
        solidEndY = py;
        if (focalX > retinaX + 2) {
          solidEndX = retinaX;
          dashedPoints = `${retinaX},${py} ${focalX},${py}`;
        }
      } else if (focalX < retinaX - 2) {
        // Converges IN FRONT OF retina, crosses at (focalX, py), and spreads onto retina!
        const endRetinaY = py + ((py - yAtEyeLens) / (focalX - eyeLensX)) * (retinaX - focalX);
        solidEndX = retinaX;
        solidEndY = endRetinaY;
        dashedPoints = null;
        return {
          idx,
          isAxis: false,
          solidPolyline: `${srcX},${yStart.toFixed(1)} ${specX},${yAtSpec.toFixed(1)} ${eyeLensX},${yAtEyeLens.toFixed(1)} ${focalX},${py} ${retinaX},${endRetinaY.toFixed(1)}`,
          prePolyline: `${srcX},${yStart.toFixed(1)} ${specX},${yAtSpec.toFixed(1)} ${eyeLensX},${yAtEyeLens.toFixed(1)}`,
          pts: [
            { x: srcX, y: yStart },
            { x: specX, y: yAtSpec },
            { x: eyeLensX, y: yAtEyeLens },
            { x: focalX, y: py },
            { x: retinaX, y: endRetinaY }
          ],
          dashedPoints: null
        };
      } else if (focalX > retinaX + 2) {
        // Converges BEHIND retina: solid stops at retinaX, dashed extends beyond retina to focalX!
        const hitRetinaY = yAtEyeLens + ((py - yAtEyeLens) * (retinaX - eyeLensX)) / (focalX - eyeLensX);
        return {
          idx,
          isAxis: false,
          solidPolyline: `${srcX},${yStart.toFixed(1)} ${specX},${yAtSpec.toFixed(1)} ${eyeLensX},${yAtEyeLens.toFixed(1)} ${retinaX},${hitRetinaY.toFixed(1)}`,
          prePolyline: `${srcX},${yStart.toFixed(1)} ${specX},${yAtSpec.toFixed(1)} ${eyeLensX},${yAtEyeLens.toFixed(1)}`,
          pts: [
            { x: srcX, y: yStart },
            { x: specX, y: yAtSpec },
            { x: eyeLensX, y: yAtEyeLens },
            { x: retinaX, y: hitRetinaY }
          ],
          dashedPoints: `${retinaX},${hitRetinaY.toFixed(1)} ${focalX},${py}`
        };
      }

      // ON the retina (exact convergence at focalX === retinaX)
      return {
        idx,
        isAxis: dy === 0,
        solidPolyline: `${srcX},${yStart.toFixed(1)} ${specX},${yAtSpec.toFixed(1)} ${eyeLensX},${yAtEyeLens.toFixed(1)} ${retinaX},${py}`,
        prePolyline: `${srcX},${yStart.toFixed(1)} ${specX},${yAtSpec.toFixed(1)} ${eyeLensX},${yAtEyeLens.toFixed(1)}`,
        pts: [
          { x: srcX, y: yStart },
          { x: specX, y: yAtSpec },
          { x: eyeLensX, y: yAtEyeLens },
          { x: retinaX, y: py }
        ],
        dashedPoints
      };
    });

    const frontMidX = 336;
    const frontLeftRx = frontMidX - 212; // 124 — keeps anterior Cornea & Lens geometry fixed cleanly
    const postRx = retinaX - frontMidX + 8; // 158 (elongated Myopia) vs 108 (shortened Hypermetropia)
    const eyeRy = 104;
    const focusColor = scenario.tone === 'green' ? '#16a34a' : scenario.tone === 'red' ? '#dc2626' : '#ea580c';
    const scleraPathD = `M ${frontMidX} ${py - eyeRy} A ${postRx} ${eyeRy} 0 0 1 ${frontMidX} ${py + eyeRy} A ${frontLeftRx} ${eyeRy} 0 0 1 ${frontMidX} ${py - eyeRy} Z`;
    const vitreousPathD = `M ${frontMidX} ${py - (eyeRy - 10)} A ${postRx - 10} ${eyeRy - 10} 0 0 1 ${frontMidX} ${py + (eyeRy - 10)} A ${frontLeftRx - 10} ${eyeRy - 10} 0 0 1 ${frontMidX} ${py - (eyeRy - 10)} Z`;
    const retinaArcD = `M ${frontMidX} ${py - (eyeRy - 7)} A ${postRx - 8} ${eyeRy - 7} 0 0 1 ${frontMidX} ${py + (eyeRy - 7)}`;
    const eyeCx = frontMidX + (postRx - frontLeftRx) * 0.5;

    // Prediction check feedback text when Predict First is ON and user tapped a guess
    let predictFeedbackHtml = '';
    if (this.predictFirst && this.prediction) {
      const correct = this.prediction === scenario.position;
      const labelMap = { front: 'In front of retina', on: 'On retina', behind: 'Behind retina' };
      predictFeedbackHtml = `
        <div class="predict-feedback ${correct ? 'right' : 'wrong'}">
          ${
            correct
              ? `✓ Spot on! Your prediction ("${labelMap[this.prediction]}") is correct.`
              : `✗ You predicted "${labelMap[this.prediction]}", but the image actually forms ${labelMap[scenario.position].toLowerCase()}.`
          }
        </div>
      `;
    }

    const trialLensSvg =
      this.chosenLens === 'concave'
        ? `<path d="M ${specX - 13} 74 L ${specX + 13} 74 Q ${specX + 3} ${py} ${specX + 13} 206 L ${specX - 13} 206 Q ${specX - 3} ${py} ${specX - 13} 74 Z" fill="rgba(253, 230, 138, 0.78)" stroke="#b45309" stroke-width="2.2" />
           <text x="${specX}" y="64" text-anchor="middle" font-size="10" font-weight="900" fill="#b45309">Concave (−)</text>`
        : this.chosenLens === 'convex'
          ? `<path d="M ${specX} 74 Q ${specX + 18} ${py} ${specX} 206 Q ${specX - 18} ${py} ${specX} 74 Z" fill="rgba(186, 230, 253, 0.8)" stroke="#0369a1" stroke-width="2.2" />
             <text x="${specX}" y="64" text-anchor="middle" font-size="10" font-weight="900" fill="#0369a1">Convex (+)</text>`
          : `<line x1="${specX}" y1="76" x2="${specX}" y2="204" stroke="#cbd5e1" stroke-width="1.4" stroke-dasharray="4 4" />
             <text x="${specX}" y="64" text-anchor="middle" font-size="10" font-weight="800" fill="#94a3b8">No Lens</text>`;

    this.hostEl.innerHTML = `
      <div class="lab-shell defects-shell">
        <div class="lab-head-bar">
          <div>
            <span class="lab-step-badge">Step 6 · Refractive Eye Defects</span>
            <h2>Correcting Eye Defects — Myopia &amp; Hypermetropia</h2>
            <p class="lab-sub">Pick an eye defect and place a lens in front of the eye to test where the image forms relative to the <strong>retina</strong>.</p>
          </div>
          <label class="predict-toggle-pill">
            <input type="checkbox" id="chk-predict-first" ${this.predictFirst ? 'checked' : ''} />
            <span>🧠 Predict first</span>
          </label>
        </div>

        <div class="defects-layout-grid">
          <div class="lab-card defect-diagram-card">
            <div class="optics-svg-wrap">
              <svg class="optics-svg" viewBox="0 0 640 282" role="img" aria-label="Cross-section diagram of human eye defect and lens correction">
                <!-- Background Principal Axis -->
                <line x1="12" y1="${py}" x2="626" y2="${py}" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="6 4" />
                <text x="16" y="${py - 8}" font-size="10" font-weight="800" fill="#64748b">Principal Axis</text>

                <!-- Near Object indicator for Hypermetropia vs Distant Object label for Myopia -->
                ${
                  isMyopia
                    ? `<text x="16" y="34" font-size="10.5" font-weight="900" fill="#0f766e">Distant Object (Parallel Rays)</text>`
                    : `<circle cx="${srcX}" cy="${py}" r="5.5" fill="#d97706" stroke="#ffffff" stroke-width="1.6" />
                       <text x="16" y="34" font-size="10.5" font-weight="900" fill="#b45309">Near Object (Diverging Rays)</text>`
                }

                <!-- Optic Nerve Stalk positioned inferiorly below the Retina focal zone -->
                <path d="M ${retinaX - 18} ${py + 44} C ${retinaX + 24} ${py + 52}, ${retinaX + 62} ${py + 64}, ${retinaX + 96} ${py + 76}" fill="none" stroke="#e6c298" stroke-width="26" stroke-linecap="round" />
                <path d="M ${retinaX - 18} ${py + 44} C ${retinaX + 24} ${py + 52}, ${retinaX + 62} ${py + 64}, ${retinaX + 96} ${py + 76}" fill="none" stroke="#c29b6c" stroke-width="1.8" stroke-dasharray="4 3" opacity="0.6" />
                <text x="${Math.min(585, retinaX + 68)}" y="${py + 106}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#78350f">Optic Nerve</text>

                <!-- Outer Eyeball Sclera + Inner Retina Wall (elongated for Myopia, shorter for Hypermetropia) -->
                <path d="${scleraPathD}" fill="#fffdfb" stroke="#64748b" stroke-width="3.2" />
                <path d="${vitreousPathD}" fill="rgba(224, 242, 254, 0.28)" />
                <path d="${retinaArcD}" fill="none" stroke="#c84b26" stroke-width="7" stroke-linecap="round" opacity="0.9" />

                <!-- Cornea Dome protruding cleanly on front left -->
                <path d="M ${corneaX + 24} ${py - 58} Q ${corneaX - 24} ${py} ${corneaX + 24} ${py + 58}" fill="rgba(186, 230, 253, 0.45)" stroke="#0284c7" stroke-width="2.6" />

                <!-- Biological Eye Lens -->
                <ellipse cx="${eyeLensX}" cy="${py}" rx="15" ry="50" fill="rgba(212, 241, 255, 0.85)" stroke="#0369a1" stroke-width="2.2" />

                <!-- Optional Corrective Trial Lens in front of Cornea -->
                ${trialLensSvg}

                <!-- Light Rays -->
                ${
                  isHiddenForPredict
                    ? `
                      ${raySpecs
                        .map(
                          (r) => `<polyline points="${r.prePolyline}" fill="none" stroke="${r.isAxis ? '#475569' : '#0284c7'}" stroke-width="2.2" />`
                        )
                        .join('')}
                      <g>
                        <rect x="${eyeCx - 20}" y="${py - 28}" width="176" height="32" rx="10" fill="rgba(255,252,246,0.96)" stroke="#0f766e" stroke-width="1.8" />
                        <text x="${eyeCx + 68}" y="${py - 8}" text-anchor="middle" font-size="11.5" font-weight="900" fill="#0f766e">Predict where rays meet →</text>
                      </g>
                    `
                    : `
                      ${raySpecs
                        .map((r) => {
                          const col = r.isAxis ? '#475569' : scenario.tone === 'green' ? '#0f766e' : '#0284c7';
                          return `
                            ${
                              r.dashedPoints
                                ? `<polyline points="${r.dashedPoints}" fill="none" stroke="#ea580c" stroke-width="2.1" stroke-dasharray="6 4" />`
                                : ''
                            }
                            <polyline points="${r.solidPolyline}" fill="none" stroke="${col}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" />
                            <circle class="defect-photon" data-ray="${r.idx}" cx="${srcX}" cy="${py}" r="3.4" fill="${focusColor}" stroke="#ffffff" stroke-width="1.1" />
                          `;
                        })
                        .join('')}

                      <!-- Image Focus Point Dot -->
                      <circle cx="${focalX}" cy="${py}" r="9.5" fill="${focusColor}" opacity="0.24" />
                      <circle cx="${focalX}" cy="${py}" r="5.5" fill="${focusColor}" stroke="#ffffff" stroke-width="1.8" />
                      <rect x="${Math.min(548, focalX - 38)}" y="${py - 31}" width="76" height="17" rx="5" fill="rgba(255,252,246,0.92)" stroke="${focusColor}" stroke-width="1" />
                      <text x="${Math.min(586, focalX)}" y="${py - 19}" text-anchor="middle" font-size="10" font-weight="900" fill="${focusColor}">
                        Image Focus
                      </text>
                    `
                }

                <!-- CBSE Anatomy Labels -->
                <text x="${corneaX - 6}" y="${py - 68}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0369a1">Cornea</text>
                <rect x="${eyeLensX - 18}" y="${py + 59}" width="58" height="17" rx="5" fill="rgba(250,246,238,0.92)" />
                <text x="${eyeLensX + 11}" y="${py + 71}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0369a1">Eye Lens</text>
                <text x="${retinaX - 10}" y="${py - 92}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#b45309">Retina</text>
                <text x="${eyeCx + 8}" y="258" text-anchor="middle" font-size="10.5" font-weight="800" fill="#475569">
                  ${isMyopia ? 'Eyeball shape: Slightly LONGER (Myopia)' : 'Eyeball shape: Slightly SHORTER (Hypermetropia)'}
                </text>
              </svg>
            </div>

            ${
              isHiddenForPredict
                ? `
                  <div class="defect-result-banner neutral">
                    <strong>🧠 Predict First Mode ON</strong>
                    <span>Tap where the image will form below to reveal the ray focus result!</span>
                  </div>
                `
                : `
                  <div class="defect-result-banner tone-${scenario.tone}">
                    <strong class="result-headline">${scenario.resultText}</strong>
                    <span class="result-sub">${scenario.subDetail}</span>
                    ${
                      scenario.note
                        ? `<div class="correct-lens-note">💡 ${scenario.note}</div>`
                        : ''
                    }
                    ${predictFeedbackHtml}
                  </div>
                `
            }
          </div>

          <aside class="lab-card defect-controls-card">
            <div>
              <div class="panel-label">Step 1 · Choose the Eye Defect</div>
              <div class="defect-btn-row" style="margin-top:6px;">
                <button type="button" class="lab-choice-btn ${this.defect === 'myopia' ? 'active' : ''}" data-defect="myopia">
                  Myopia <small>(near-sightedness)</small>
                </button>
                <button type="button" class="lab-choice-btn ${this.defect === 'hyperopia' ? 'active' : ''}" data-defect="hyperopia">
                  Hypermetropia <small>(far-sightedness)</small>
                </button>
              </div>
            </div>

            <div>
              <div class="panel-label">Step 2 · Place a Lens in Front of Eye</div>
              <div class="defect-lens-col" style="margin-top:6px;">
                <button type="button" class="lab-choice-btn ${this.chosenLens === 'none' ? 'active' : ''}" data-lens="none">
                  No lens
                </button>
                <button type="button" class="lab-choice-btn ${this.chosenLens === 'concave' ? 'active' : ''}" data-lens="concave">
                  Concave lens <small>(diverging lens)</small>
                </button>
                <button type="button" class="lab-choice-btn ${this.chosenLens === 'convex' ? 'active' : ''}" data-lens="convex">
                  Convex lens <small>(converging lens)</small>
                </button>
              </div>
            </div>

            ${
              this.predictFirst
                ? `
                  <div class="predict-box">
                    <div class="panel-label" style="color:#0f766e;">Step 3 · Your Prediction</div>
                    <div class="predict-btn-col" style="margin-top:6px;">
                      <button type="button" class="predict-choice-btn ${this.prediction === 'front' ? 'active' : ''}" data-pred="front">In front of retina</button>
                      <button type="button" class="predict-choice-btn ${this.prediction === 'on' ? 'active' : ''}" data-pred="on">On retina</button>
                      <button type="button" class="predict-choice-btn ${this.prediction === 'behind' ? 'active' : ''}" data-pred="behind">Behind retina</button>
                    </div>
                  </div>
                `
                : ''
            }
          </aside>
        </div>
      </div>
    `;

    // Register photon trajectories when rays are visible
    if (!isHiddenForPredict) {
      raySpecs.forEach((r) => {
        const el = this.hostEl.querySelector(`.defect-photon[data-ray="${r.idx}"]`);
        if (el) {
          this._photonNodes.push({
            el,
            phase: (r.idx * 0.16) % 1,
            pts: r.pts
          });
        }
      });
    }

    this.hostEl.querySelector('#chk-predict-first')?.addEventListener('change', (e) => {
      this.predictFirst = !!e.target.checked;
      this.prediction = null;
      this.defectAnimStart = performance.now();
      this.renderDefectsTab();
    });

    this.hostEl.querySelectorAll('[data-defect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.defect = btn.dataset.defect;
        this.prediction = null;
        this.defectAnimStart = performance.now();
        this.renderDefectsTab();
      });
    });

    this.hostEl.querySelectorAll('[data-lens]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.chosenLens = btn.dataset.lens;
        this.prediction = null;
        this.defectAnimStart = performance.now();
        this.renderDefectsTab();
      });
    });

    this.hostEl.querySelectorAll('[data-pred]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.prediction = btn.dataset.pred;
        this.defectAnimStart = performance.now();
        this.renderDefectsTab();
      });
    });
  }
}
