import { simulateVisionCorrection } from '../game/OpticsEngine.js';

/**
 * Animated Optical Laser Chamber ("Live Light-Beam Scope")
 * Renders glowing light beams & moving photon particles through the selected
 * Concave/Convex lens and into the stylized eye cross-section.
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

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0c1f29');
    bg.addColorStop(1, '#12313f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 24; gx < w; gx += 24) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h - 22);
      ctx.stroke();
    }
    for (let gy = 20; gy < h - 22; gy += 22) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    const cy = h * 0.43;
    const eyeCx = w * 0.72;
    const crystalX = eyeCx - 22;
    const retinaX = eyeCx + 44;
    const specX = w * 0.34;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(12, cy);
    ctx.lineTo(w - 12, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(eyeCx + 5, cy, 40, 27, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.strokeStyle = sim.isExactMatch ? '#22c55e' : '#ef4444';
    ctx.lineWidth = sim.isExactMatch ? 4.5 : 3.5;
    ctx.beginPath();
    ctx.ellipse(eyeCx + 5, cy, 38, 25, 0, -0.82, 0.82);
    ctx.stroke();

    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(crystalX, cy, 6, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (lensShape) {
      const thickness = 4 + powerMag * 0.9;
      ctx.fillStyle = lensShape === 'concave' ? 'rgba(56, 189, 248, 0.38)' : 'rgba(251, 191, 36, 0.38)';
      ctx.strokeStyle = lensShape === 'concave' ? '#38bdf8' : '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (lensShape === 'concave') {
        ctx.moveTo(specX - thickness, cy - 23);
        ctx.lineTo(specX + thickness, cy - 23);
        ctx.quadraticCurveTo(specX + 2, cy, specX + thickness, cy + 23);
        ctx.lineTo(specX - thickness, cy + 23);
        ctx.quadraticCurveTo(specX - 2, cy, specX - thickness, cy - 23);
      } else {
        ctx.ellipse(specX, cy, thickness + 2, 23, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(specX - 7, cy - 22, 14, 44);
      ctx.setLineDash([]);
    }

    const focalX = Math.max(crystalX + 18, Math.min(w - 12, retinaX + sim.focalShiftD * 9.5));
    const alignY = alignmentOffset * 1.4;
    const beamColor = sim.isExactMatch ? '#4ade80' : sim.isWrongSign ? '#fb7185' : '#fbbf24';

    [-14, 0, 14].forEach((offsetY) => {
      const startY = customer.viewType === 'near' ? cy + offsetY * 0.35 : cy + offsetY;
      const specY = cy + offsetY;
      let corneaY = specY;
      if (lensShape === 'concave') {
        corneaY = specY + Math.sign(offsetY) * (powerMag * 1.3);
      } else if (lensShape === 'convex') {
        corneaY = specY - Math.sign(offsetY) * (powerMag * 1.3);
      }

      const pts = [
        [10, startY],
        [specX, specY],
        [crystalX, corneaY],
        [focalX, cy + alignY]
      ];
      if (focalX < retinaX) {
        const slope = (cy + alignY - corneaY) / (focalX - crystalX);
        pts.push([retinaX, corneaY + slope * (retinaX - crystalX)]);
      }

      ctx.strokeStyle = beamColor;
      ctx.lineWidth = offsetY === 0 ? 1.2 : 2.0;
      ctx.shadowColor = beamColor;
      ctx.shadowBlur = sim.isExactMatch ? 8 : 4;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      ctx.shadowBlur = 0;

      if (offsetY !== 0) {
        const totalSegs = pts.length - 1;
        const phase = (t * 0.85 + (offsetY > 0 ? 0.5 : 0)) % 1;
        const scaled = phase * totalSegs;
        const segIdx = Math.min(totalSegs - 1, Math.floor(scaled));
        const u = scaled - segIdx;
        const [ax, ay] = pts[segIdx];
        const [bx, by] = pts[segIdx + 1];
        const dotX = ax + (bx - ax) * u;
        const dotY = ay + (by - ay) * u;

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(dotX, dotY, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    const pulse = 1 + Math.sin(t * 5) * 0.2;
    if (sim.isExactMatch) {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(focalX, cy + alignY, 6.5 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = sim.isExactMatch ? '#4ade80' : '#f43f5e';
    ctx.beginPath();
    ctx.arc(focalX, cy + alignY, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(10, 24, 32, 0.88)';
    ctx.fillRect(0, h - 20, w, 20);
    ctx.fillStyle = sim.isExactMatch ? '#4ade80' : sim.isWrongSign ? '#fda4af' : '#bae6fd';
    ctx.font = '700 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sim.rayCaption, w * 0.5, h - 6.5, w - 12);
    ctx.restore();

    return sim;
  }
}
