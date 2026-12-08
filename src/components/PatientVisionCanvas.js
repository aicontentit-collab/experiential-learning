import { computeResidualError, estimateSnellen } from '../game/OpticsEngine.js';

/**
 * Renders a live 2D simulation of what the customer sees through the
 * current phoropter/trial lens settings (defocus blur + astigmatic directional ghosting).
 */
export class PatientVisionCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = canvas.width;
    this.offscreen.height = canvas.height;
    this.octx = this.offscreen.getContext('2d');
  }

  render(customer, trialRx, time = 0) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    const octx = this.octx;

    const residual = computeResidualError(customer, trialRx);
    const snellen = estimateSnellen(residual.totalBlurD);

    octx.clearRect(0, 0, w, h);
    this._drawScene(octx, w, h, customer.povScene, time);

    ctx.clearRect(0, 0, w, h);
    const sphereBlurPx = Math.min(14, Math.abs(residual.sphErr + 0.5 * residual.cylErr) * 3.4 + Math.abs(residual.addErr) * 3.0);
    const astigMag = Math.min(12, residual.axisVectorErr * 3.8);
    const axisRad = ((trialRx.axis || customer.targetAxis || 90) * Math.PI) / 180;

    ctx.save();
    ctx.filter = sphereBlurPx > 0.35 ? `blur(${sphereBlurPx.toFixed(1)}px)` : 'none';
    ctx.drawImage(this.offscreen, 0, 0);
    ctx.restore();

    if (astigMag > 0.6) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.42, astigMag * 0.045);
      ctx.filter = `blur(${Math.max(1, sphereBlurPx * 0.6).toFixed(1)}px)`;
      const dx = Math.cos(axisRad) * astigMag * 1.15;
      const dy = Math.sin(axisRad) * astigMag * 1.15;
      ctx.drawImage(this.offscreen, dx, dy);
      ctx.drawImage(this.offscreen, -dx, -dy);
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = snellen.denom === 20 ? 'rgba(52, 211, 153, 0.7)' : 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(7, 11, 20, 0.78)';
    ctx.fillRect(10, 10, 118, 26);
    ctx.fillStyle = snellen.denom === 20 ? '#34d399' : '#e2e8f0';
    ctx.font = '700 12px monospace';
    ctx.fillText(`ACUITY: ${snellen.label}`, 18, 27);
    ctx.restore();

    return { residual, snellen };
  }

  _drawScene(ctx, w, h, sceneType, time) {
    if (sceneType === 'nightroad') {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#040814');
      sky.addColorStop(0.6, '#0f172a');
      sky.addColorStop(1, '#1e293b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#0b101b';
      ctx.beginPath();
      ctx.moveTo(w * 0.36, h * 0.56);
      ctx.lineTo(w * 0.64, h * 0.56);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      [
        [w * 0.42, h * 0.62],
        [w * 0.58, h * 0.62]
      ].forEach(([lx, ly]) => {
        const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 36);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.3, 'rgba(253, 224, 71, 0.85)');
        g.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, 36, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = '#15803d';
      ctx.fillRect(w * 0.64, h * 0.22, 108, 42);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.64 + 3, h * 0.22 + 3, 102, 36);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px sans-serif';
      ctx.fillText('EXIT 14B', w * 0.64 + 22, h * 0.22 + 26);
    } else if (sceneType === 'reading' || sceneType === 'botanical') {
      ctx.fillStyle = '#f8f5ee';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(14, 14, w - 28, h - 28);

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 15px serif';
      ctx.fillText(
        sceneType === 'reading' ? 'SURGICAL SUTURE SPEC — 6-0 PROLENE' : 'BOTANICAL SPECIMEN — MONSTERA',
        26,
        44
      );
      ctx.font = '500 11px monospace';
      const lines =
        sceneType === 'reading'
          ? [
              'TENSION: 1.4 N  |  NEEDLE: BV-1 9.3mm 3/8c',
              'VASCULAR ANASTOMOSIS PROTOCOL 4.2',
              'VERIFY MAGNIFICATION AT 25 CM WORKING DIST.',
              'MICRO-CALIBRATION TARGET:  E  F  P  T  O  Z'
            ]
          : [
              'VENATION: PINNATE SECONDARY ARCS',
              'CHLOROPHYLL DENSITY INDEX: 0.84',
              'FINE HATCHING LINEWIDTH: 0.18 MM',
              'MICRO-DETAIL CHECK:  L  P  E  D  F  C'
            ];
      lines.forEach((line, i) => {
        ctx.fillText(line, 26, 78 + i * 24);
      });
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, sceneType === 'ocean' ? '#0ea5e9' : '#0f172a');
      grad.addColorStop(1, sceneType === 'ocean' ? '#0369a1' : '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(w * 0.16, h * 0.18, w * 0.68, h * 0.64);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.16, h * 0.18, w * 0.68, h * 0.64);

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.font = '800 30px monospace';
      ctx.fillText('E  F  P', w * 0.5, h * 0.36);
      ctx.font = '800 20px monospace';
      ctx.fillText('T  O  Z  L  P', w * 0.5, h * 0.52);
      ctx.font = '700 13px monospace';
      ctx.fillText('D  E  F  P  O  T  E  C', w * 0.5, h * 0.66);
      ctx.font = '600 10px sans-serif';
      ctx.fillStyle = '#475569';
      ctx.fillText('20/20 CLINICAL TARGET LINE', w * 0.5, h * 0.76);
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = `rgba(56, 189, 248, ${0.35 + 0.25 * Math.sin(time * 3)})`;
    ctx.beginPath();
    ctx.arc(w - 20, 20, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
