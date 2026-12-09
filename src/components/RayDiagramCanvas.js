import { simulateVisionCorrection } from '../game/OpticsEngine.js';

/**
 * Large, Resolution-Independent Live Optical Ray Convergence Diagram
 * Shows incoming light rays refracting through the selected Concave (−) or Convex (+) lens,
 * entering the Eye's Cornea & Lens, and converging relative to the Retina.
 */
export class RayDiagramCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this._rafId = null;
    this._state = null;
  }

  render(customer, lensShape, powerMag, alignmentOffset = 0) {
    this._state = { customer, lensShape, powerMag, alignmentOffset };
    if (!this._rafId) {
      this._startLoop();
    }
    return this._drawFrame(performance.now() * 0.001);
  }

  destroy() {
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  _startLoop() {
    const tick = (nowMs) => {
      if (!this.canvas.isConnected) {
        this._rafId = null;
        return;
      }
      this._drawFrame(nowMs * 0.001);
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  _drawFrame(t) {
    if (!this._state) return null;
    const { customer, lensShape, powerMag, alignmentOffset } = this._state;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    const sim = simulateVisionCorrection(customer, lensShape, powerMag, alignmentOffset);

    // Studio dark-navy optical bench background
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#091b2a');
    bg.addColorStop(1, '#0f2d44');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const footerH = 30;
    const plotH = h - footerH;

    // Subtle optical grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1;
    for (let gx = 28; gx < w; gx += 28) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, plotH);
      ctx.stroke();
    }
    for (let gy = 24; gy < plotH; gy += 24) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    const cy = plotH * 0.52;
    const specX = w * 0.31;
    const eyeCx = w * 0.71;
    const eyeRx = Math.min(62, w * 0.16);
    const eyeRy = Math.min(44, plotH * 0.27);
    const crystalX = eyeCx - eyeRx * 0.58;
    const retinaX = eyeCx + eyeRx * 0.96;

    // Principal optical axis
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(14, cy);
    ctx.lineTo(w - 14, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top component labels
    ctx.font = '800 10.5px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Light Rays', w * 0.13, 18);
    ctx.fillStyle = lensShape === 'concave' ? '#38bdf8' : '#fbbf24';
    ctx.fillText(
      lensShape === 'concave' ? 'Concave (−)' : lensShape === 'convex' ? 'Convex (+)' : 'Trial Lens',
      specX,
      18
    );
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Human Eye', eyeCx, 18);
    ctx.fillStyle = sim.isExactMatch ? '#4ade80' : '#fda4af';
    ctx.fillText('Retina', retinaX + 4, cy - eyeRy - 8);

    ctx.save();

    // Eyeball cross-section
    ctx.beginPath();
    ctx.ellipse(eyeCx, cy, eyeRx, eyeRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Retina arc at posterior pole
    ctx.strokeStyle = sim.isExactMatch ? '#22c55e' : '#ef4444';
    ctx.lineWidth = sim.isExactMatch ? 5.5 : 4.2;
    ctx.beginPath();
    ctx.ellipse(eyeCx, cy, eyeRx - 2.5, eyeRy - 2.5, 0, -0.78, 0.78);
    ctx.stroke();

    // Biological Crystalline Lens
    ctx.fillStyle = 'rgba(125, 211, 252, 0.62)';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(crystalX, cy, eyeRx * 0.14, eyeRy * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Selected Corrective Trial Lens (Bi-Concave or Bi-Convex)
    const lensHalfH = eyeRy * 0.88;
    if (lensShape) {
      const thickness = 5 + powerMag * 1.4;
      ctx.fillStyle =
        lensShape === 'concave' ? 'rgba(56, 189, 248, 0.36)' : 'rgba(251, 191, 36, 0.36)';
      ctx.strokeStyle = lensShape === 'concave' ? '#38bdf8' : '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      if (lensShape === 'concave') {
        ctx.moveTo(specX - thickness, cy - lensHalfH);
        ctx.lineTo(specX + thickness, cy - lensHalfH);
        ctx.quadraticCurveTo(specX + 2.2, cy, specX + thickness, cy + lensHalfH);
        ctx.lineTo(specX - thickness, cy + lensHalfH);
        ctx.quadraticCurveTo(specX - 2.2, cy, specX - thickness, cy - lensHalfH);
      } else {
        ctx.ellipse(specX, cy, thickness + 2.5, lensHalfH, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
    }

    // Refracted Light Beams (5 rays for rich clarity)
    const shiftScale = eyeRx * 0.24;
    const focalX = Math.max(
      crystalX + 20,
      Math.min(w - 14, retinaX + sim.focalShiftD * shiftScale)
    );
    const beamColor = sim.isExactMatch ? '#4ade80' : sim.isWrongSign ? '#fb7185' : '#fbbf24';
    const raySpreads = [-0.62, -0.31, 0, 0.31, 0.62];

    raySpreads.forEach((frac) => {
      const offsetY = frac * lensHalfH;
      const startY = customer.viewType === 'near' ? cy + offsetY * 0.42 : cy + offsetY;
      const specY = cy + offsetY;
      let corneaY = specY;

      if (lensShape === 'concave') {
        corneaY = specY + Math.sign(offsetY) * (powerMag * 2.1 * Math.abs(frac));
      } else if (lensShape === 'convex') {
        corneaY = specY - Math.sign(offsetY) * (powerMag * 1.9 * Math.abs(frac));
      }

      const pts = [
        [14, startY],
        [specX, specY],
        [crystalX, corneaY],
        [focalX, cy]
      ];
      if (focalX < retinaX - 2) {
        const slope = (cy - corneaY) / Math.max(8, focalX - crystalX);
        pts.push([retinaX, corneaY + slope * (retinaX - crystalX)]);
      }

      ctx.strokeStyle = beamColor;
      ctx.lineWidth = frac === 0 ? 1.4 : 2.1;
      ctx.shadowColor = beamColor;
      ctx.shadowBlur = sim.isExactMatch ? 9 : 4;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Traveling photon dots
      if (Math.abs(frac) > 0.2) {
        const totalSegs = pts.length - 1;
        const phase = (t * 0.78 + (frac > 0 ? 0.45 : 0)) % 1;
        const scaled = phase * totalSegs;
        const segIdx = Math.min(totalSegs - 1, Math.floor(scaled));
        const u = scaled - segIdx;
        const [ax, ay] = pts[segIdx];
        const [bx, by] = pts[segIdx + 1];

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ax + (bx - ax) * u, ay + (by - ay) * u, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Pulsing focal convergence marker
    const pulse = 1 + Math.sin(t * 5.2) * 0.22;
    if (sim.isExactMatch) {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(focalX, cy, 8 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = sim.isExactMatch ? '#4ade80' : '#f43f5e';
    ctx.beginPath();
    ctx.arc(focalX, cy, 4.6, 0, Math.PI * 2);
    ctx.fill();

    // Bottom status bar
    ctx.fillStyle = 'rgba(6, 18, 28, 0.92)';
    ctx.fillRect(0, h - footerH, w, footerH);
    ctx.fillStyle = sim.isExactMatch ? '#4ade80' : sim.isWrongSign ? '#fda4af' : '#fde68a';
    ctx.font = '800 11px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sim.rayCaption, w * 0.5, h - 10, w - 16);
    ctx.restore();

    return sim;
  }
}
