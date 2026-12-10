import { GROWTH_STAGES } from './gardenData.js';

/**
 * Bright, friendly 2D vector/cartoon HTML5 Canvas world for Little Botanist Garden.
 * Renders split-view Above Ground (day/night sky, sun/moon, hills, fence, wildflowers,
 * animated plant, ruler, watering can) + Underground Soil (pebbles, hole, seed,
 * branching white roots, water droplets, waterlogged glow).
 */
export class GardenCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.pebbles = this._generateSoilSpecks();
    this.stars = this._generateStars();
    this.sparkles = this._generateSparkles();
    this.fruitHitBox = null;
    this.soilHitBox = null;
  }

  _generateSoilSpecks() {
    const arr = [];
    let seed = 91;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 150; i++) {
      arr.push({
        nx: rand(),
        ny: rand(),
        rx: 3 + rand() * 8,
        ry: 2 + rand() * 5,
        rot: rand() * Math.PI,
        col: ['#5c3824', '#7c4d32', '#9c785c', '#452817', '#b09176'][i % 5]
      });
    }
    return arr;
  }

  _generateStars() {
    const arr = [];
    let seed = 207;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 42; i++) {
      arr.push({ nx: rand(), ny: rand() * 0.45, r: 1.2 + rand() * 2.2, phase: rand() * 6 });
    }
    return arr;
  }

  _generateSparkles() {
    const arr = [];
    for (let i = 0; i < 18; i++) {
      arr.push({
        ox: (i - 8.5) * 14,
        oy: -20 - (i % 5) * 28,
        phase: i * 0.7
      });
    }
    return arr;
  }

  resize(w, h, dpr) {
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  render(state, elapsed) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.resize(w, h, dpr);
    }

    const ctx = this.ctx;
    const groundY = Math.round(h * 0.62);
    const centerX = Math.round(w * 0.5);
    const nightT = state.dayNight / 100; // 0 = bright day, 1 = starry night

    ctx.clearRect(0, 0, w, h);

    // 1. Sky Gradient (Day <-> Night)
    this._drawSky(ctx, w, groundY, nightT, state.env.sunlight, elapsed);

    // 2. Rolling Hills, White Picket Fence & Wildflowers
    this._drawBackgroundGarden(ctx, w, groundY, nightT);

    // 3. Underground Soil Cross-section
    this._drawSoil(ctx, w, h, groundY, state.env.water, centerX, elapsed);

    // 4. Zone Badges (ABOVE GROUND / UNDERGROUND SOIL)
    this._drawZoneBadges(ctx, w, groundY);

    // 5. Plant / Sowing State + Roots + Watering Animation
    this._drawPlantAndSowing(ctx, centerX, groundY, state, elapsed);

    // 6. Optional Wooden cm Ruler
    if (state.showRuler) {
      this._drawRuler(ctx, centerX - 115, groundY, state.seed.maxHeightCm);
    }

    // 7. Props: Watering Can & Trowel
    this._drawGardenProps(ctx, centerX, groundY, state, elapsed);
  }

  _lerpColor(a, b, t) {
    const ah = parseInt(a.slice(1), 16);
    const bh = parseInt(b.slice(1), 16);
    const ar = (ah >> 16) & 255, ag = (ah >> 8) & 255, ab = ah & 255;
    const br = (bh >> 16) & 255, bg = (bh >> 8) & 255, bb = bh & 255;
    const r = Math.round(ar + (br - ar) * t);
    const g = Math.round(ag + (bg - ag) * t);
    const bl = Math.round(ab + (bb - ab) * t);
    return `rgb(${r},${g},${bl})`;
  }

  _drawSky(ctx, w, groundY, nightT, sunlightMode, elapsed) {
    const topCol = this._lerpColor('#7dd3fc', '#0f1b3d', nightT);
    const botCol = this._lerpColor('#e0f7fa', '#1e3568', nightT);
    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, topCol);
    grad.addColorStop(1, botCol);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, groundY);

    // Twinkling stars at night
    if (nightT > 0.35) {
      ctx.save();
      this.stars.forEach((s) => {
        const alpha = (nightT - 0.35) * 1.4 * (0.55 + 0.45 * Math.sin(elapsed * 2.5 + s.phase));
        ctx.fillStyle = `rgba(255,255,235,${Math.max(0, Math.min(1, alpha))})`;
        ctx.beginPath();
        ctx.arc(s.nx * w, s.ny * groundY, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    // Sun or Moon arc
    const celestialX = w * 0.52;
    const celestialY = groundY * 0.36;
    if (nightT < 0.55) {
      const sunScale = sunlightMode === 'high' ? 1.22 : sunlightMode === 'low' ? 0.78 : 1.0;
      const sunAlpha = (1 - nightT / 0.55) * (sunlightMode === 'low' ? 0.65 : 1);
      ctx.save();
      ctx.globalAlpha = sunAlpha;
      ctx.translate(celestialX, celestialY);
      ctx.scale(sunScale, sunScale);

      // Glow aura
      const aura = ctx.createRadialGradient(0, 0, 18, 0, 0, 70);
      aura.addColorStop(0, 'rgba(253, 224, 71, 0.75)');
      aura.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 70, 0, Math.PI * 2);
      ctx.fill();

      // Sun disc + rays
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute smiling face on Sun
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(-10, -4, 3, 0, Math.PI * 2);
      ctx.arc(10, -4, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 3, 9, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.restore();
    } else {
      // Crescent Moon
      ctx.save();
      ctx.globalAlpha = (nightT - 0.55) / 0.45;
      ctx.translate(celestialX, celestialY);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this._lerpColor('#bae6fd', '#152753', nightT);
      ctx.beginPath();
      ctx.arc(11, -5, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Soft clouds
    ctx.save();
    ctx.fillStyle = nightT > 0.5 ? 'rgba(148, 163, 184, 0.25)' : 'rgba(255, 255, 255, 0.78)';
    [
      [w * 0.22 + Math.sin(elapsed * 0.12) * 18, groundY * 0.34, 1],
      [w * 0.78 - Math.sin(elapsed * 0.1) * 14, groundY * 0.28, 0.85]
    ].forEach(([cx, cy, s]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 24 * s, 0, Math.PI * 2);
      ctx.arc(cx + 24 * s, cy - 8 * s, 28 * s, 0, Math.PI * 2);
      ctx.arc(cx + 52 * s, cy, 22 * s, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  _drawBackgroundGarden(ctx, w, groundY, nightT) {
    // Distant green hill
    ctx.fillStyle = this._lerpColor('#58b847', '#23533a', nightT);
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.quadraticCurveTo(w * 0.28, groundY - 85, w * 0.55, groundY - 35);
    ctx.quadraticCurveTo(w * 0.8, groundY - 88, w, groundY - 24);
    ctx.lineTo(w, groundY);
    ctx.closePath();
    ctx.fill();

    // White picket fence
    const fenceCol = this._lerpColor('#e2e8f0', '#64748b', nightT);
    ctx.fillStyle = fenceCol;
    ctx.fillRect(0, groundY - 34, w, 6);
    ctx.fillRect(0, groundY - 16, w, 6);
    for (let x = 18; x < w; x += 38) {
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x, groundY - 46);
      ctx.lineTo(x + 9, groundY - 56);
      ctx.lineTo(x + 18, groundY - 46);
      ctx.lineTo(x + 18, groundY);
      ctx.closePath();
      ctx.fill();
    }

    // Lush foreground grass strip
    ctx.fillStyle = this._lerpColor('#4ade80', '#166534', nightT);
    ctx.fillRect(0, groundY - 10, w, 12);

    // Wildflowers dotted along fence
    const flowerCols = ['#f43f5e', '#facc15', '#a855f7', '#fb923c', '#38bdf8'];
    for (let i = 0; i < 16; i++) {
      const fx = ((i + 0.5) / 16) * w;
      if (Math.abs(fx - w * 0.5) < 130) continue;
      ctx.fillStyle = flowerCols[i % flowerCols.length];
      ctx.beginPath();
      ctx.arc(fx, groundY - 14 - (i % 3) * 5, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(fx, groundY - 14 - (i % 3) * 5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawSoil(ctx, w, h, groundY, waterMode, centerX, elapsed) {
    const soilGrad = ctx.createLinearGradient(0, groundY, 0, h);
    soilGrad.addColorStop(0, '#7c4a2d');
    soilGrad.addColorStop(0.4, '#633720');
    soilGrad.addColorStop(1, '#472514');
    ctx.fillStyle = soilGrad;
    ctx.fillRect(0, groundY, w, h - groundY);

    // Top soil rim
    ctx.fillStyle = '#4e2b18';
    ctx.fillRect(0, groundY, w, 6);

    // Pebbles & organic soil texture
    this.pebbles.forEach((p) => {
      ctx.save();
      ctx.translate(p.nx * w, groundY + 14 + p.ny * (h - groundY - 22));
      ctx.rotate(p.rot);
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Waterlogged bubble zone if Too Much water
    if (waterMode === 'too_much') {
      const pulse = 0.22 + 0.08 * Math.sin(elapsed * 3.5);
      const puddle = ctx.createRadialGradient(centerX, groundY + 90, 12, centerX, groundY + 90, 115);
      puddle.addColorStop(0, `rgba(56, 189, 248, ${pulse + 0.16})`);
      puddle.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = puddle;
      ctx.beginPath();
      ctx.arc(centerX, groundY + 90, 115, 0, Math.PI * 2);
      ctx.fill();
    }

    this.soilHitBox = { x: centerX - 110, y: groundY - 20, w: 220, h: 170 };
  }

  _drawZoneBadges(ctx, w, groundY) {
    const drawBadge = (text, y) => {
      const bw = ctx.measureText(text).width + 20;
      ctx.fillStyle = 'rgba(255, 248, 231, 0.92)';
      ctx.strokeStyle = '#d6c3a3';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(w - bw - 18, y, bw, 24, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.font = '800 10.5px sans-serif';
      ctx.fillText(text, w - bw - 8, y + 15.5);
    };
    ctx.save();
    ctx.font = '800 10.5px sans-serif';
    drawBadge('☀️ ABOVE GROUND', groundY - 34);
    drawBadge('🪱 UNDERGROUND SOIL', groundY + 12);
    ctx.restore();
  }

  _drawPlantAndSowing(ctx, cx, groundY, state, elapsed) {
    const { sowingStep, week, seed, healthTone, wateringAnim } = state;
    this.fruitHitBox = null;

    // Dug hole / Soil mound
    if (sowingStep >= 1 && sowingStep < 3 && week === 0) {
      // Open hole
      ctx.fillStyle = '#381c0d';
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 34, 24, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (sowingStep >= 3 || week > 0) {
      // Covered soil mound
      ctx.fillStyle = '#5c341d';
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 2, 28, 9, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // Seed underground (visible once dropped at sowingStep >= 2)
    if (sowingStep >= 2 || week > 0) {
      const seedY = groundY + 36;

      // Roots (Week >= 1)
      if (week >= 1) {
        const rootDepth = Math.min(130, 32 + week * 11);
        ctx.save();
        ctx.strokeStyle = '#fef3c7';
        ctx.lineCap = 'round';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx, seedY + 4);
        ctx.lineTo(cx, seedY + rootDepth);
        ctx.stroke();

        // Branching lateral roots (Week >= 2)
        const branchCount = Math.min(8, week);
        for (let i = 0; i < branchCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const ry = seedY + 14 + i * (rootDepth / (branchCount + 1));
          const len = 18 + (branchCount - i) * 5.5;
          ctx.lineWidth = Math.max(1.4, 2.6 - i * 0.2);
          ctx.beginPath();
          ctx.moveTo(cx, ry);
          ctx.quadraticCurveTo(cx + side * len * 0.55, ry + 8, cx + side * len, ry + 20);
          ctx.stroke();
        }

        // Animated water droplets climbing up roots when watering
        if (wateringAnim > 0 || state.env.water !== 'low') {
          ctx.fillStyle = '#38bdf8';
          for (let d = 0; d < 5; d++) {
            const prog = ((elapsed * 0.9 + d * 0.22) % 1);
            const dy = seedY + rootDepth * (1 - prog);
            const dx = cx + Math.sin(d * 2.1 + prog * 4) * 14 * (1 - prog * 0.6);
            ctx.beginPath();
            ctx.arc(dx, dy, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Cozy Seed Icon underground
      ctx.save();
      ctx.fillStyle = seed.seedColor;
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(cx, seedY, 10, 7.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Above-ground Shoot, Stem, Leaves, Bud, Flower & Fruit (Week >= 3)
    if (week >= 3) {
      const stage = GROWTH_STAGES[Math.min(10, week)];
      const maxVisualPx = seed.maxHeightCm * 3.1; // ~150..200px tall
      const stemH = Math.max(26, stage.heightPct * maxVisualPx);
      const droop = healthTone === 'wilting' ? 16 : healthTone === 'care' ? 7 : 0;
      const sway = Math.sin(elapsed * 1.8) * 3;
      const topX = cx + sway + droop;
      const topY = groundY - stemH;

      // Stem
      ctx.save();
      ctx.strokeStyle = healthTone === 'wilting' ? '#84a948' : seed.stemColor;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, groundY + 2);
      ctx.quadraticCurveTo(cx + sway * 0.5, groundY - stemH * 0.5, topX, topY);
      ctx.stroke();

      // Leaves along stem
      const leafPairs = Math.ceil(stage.leaves / 2);
      for (let i = 0; i < leafPairs; i++) {
        const t = (i + 1) / (leafPairs + 1);
        const ly = groundY - stemH * t;
        const lx = cx + (topX - cx) * t;
        const leafSize = 15 + (1 - t * 0.3) * 12;

        [-1, 1].forEach((dir, idx) => {
          if (i * 2 + idx >= stage.leaves) return;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(dir * (0.45 + droop * 0.025));
          ctx.fillStyle = healthTone === 'wilting' ? '#a3be5b' : '#4ade80';
          ctx.strokeStyle = '#15803d';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(dir * leafSize * 0.65, 0, leafSize * 0.7, leafSize * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });
      }

      // Week 7: Flower Bud
      if (week === 7) {
        ctx.fillStyle = seed.flowerColor;
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(topX, topY - 8, 10, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Week 8+: Blooming Flower Crown with cute face!
      if (week >= 8) {
        ctx.save();
        ctx.translate(topX, topY - 4);
        const petalCount = seed.id === 'sunflower' ? 10 : 6;
        const petalR = seed.id === 'sunflower' ? 12 : 11;
        for (let p = 0; p < petalCount; p++) {
          const a = (p / petalCount) * Math.PI * 2 + elapsed * 0.15;
          ctx.fillStyle = seed.flowerColor;
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 16, Math.sin(a) * 16, petalR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Flower center with kawaii face
        ctx.fillStyle = seed.id === 'sunflower' ? '#78350f' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();

        const faceCol = seed.id === 'sunflower' ? '#fef3c7' : '#451a03';
        ctx.fillStyle = faceCol;
        ctx.beginPath();
        ctx.arc(-4.5, -2, 1.8, 0, Math.PI * 2);
        ctx.arc(4.5, -2, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = faceCol;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        if (healthTone === 'happy') {
          ctx.arc(0, 2, 4.5, 0.2, Math.PI - 0.2);
        } else {
          ctx.arc(0, 6, 4.5, Math.PI + 0.3, -0.3);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Week 9–10: Ripe Fruit (tappable to peek seeds inside!)
      if (week >= 9) {
        const fx = topX + 18;
        const fy = topY + 26;
        ctx.save();
        ctx.fillStyle = seed.fruitColor;
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        if (seed.id === 'bean') {
          ctx.ellipse(fx, fy + 6, 8, 17, 0.25, 0, Math.PI * 2);
        } else {
          ctx.arc(fx, fy, 13, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();

        // Highlight & pulsing tap ring
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.arc(fx - 4, fy - 4, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(250, 204, 21, ${0.45 + 0.4 * Math.sin(elapsed * 4)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(fx, fy, 19, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        this.fruitHitBox = { x: fx - 22, y: fy - 22, w: 44, h: 44 };
      }

      // Floating growth sparkles when healthy
      if (healthTone === 'happy') {
        ctx.save();
        this.sparkles.forEach((sp) => {
          const alpha = 0.35 + 0.35 * Math.sin(elapsed * 2.5 + sp.phase);
          ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
          ctx.beginPath();
          ctx.arc(cx + sp.ox, groundY + sp.oy - stemH * 0.4, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }

      ctx.restore();
    }
  }

  _drawRuler(ctx, rx, groundY, maxCm) {
    const pxPerCm = 3.1;
    const totalH = Math.max(165, maxCm * pxPerCm + 16);
    ctx.save();
    ctx.fillStyle = '#f5deb3';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(rx, groundY - totalH, 34, totalH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#451a03';
    ctx.font = '700 10px sans-serif';
    for (let cm = 10; cm <= maxCm; cm += 10) {
      const y = groundY - cm * pxPerCm;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rx + 22, y);
      ctx.lineTo(rx + 34, y);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(rx + 39, y - 9, 36, 17, 4);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillText(`${cm}cm`, rx + 43, y + 3);
    }
    ctx.restore();
  }

  _drawGardenProps(ctx, cx, groundY, state, elapsed) {
    // Polka-dot Blue Watering Can on the right grass
    const isPouring = state.wateringAnim > 0;
    const canX = isPouring ? cx + 52 : cx + 145;
    const canY = isPouring ? groundY - 62 : groundY - 24;
    const tilt = isPouring ? -0.55 : 0;

    ctx.save();
    ctx.translate(canX, canY);
    ctx.rotate(tilt);

    // Handle
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(22, -6, 14, -Math.PI * 0.6, Math.PI * 0.6);
    ctx.stroke();

    // Spout
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-34, -18);
    ctx.stroke();

    // Body
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -14, 34, 28, 7);
    ctx.fill();
    ctx.stroke();

    // Polka dots
    ctx.fillStyle = '#bae6fd';
    [[-6, -4], [6, 4], [-2, 7]].forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Water stream droplets if pouring
    if (isPouring) {
      ctx.fillStyle = '#0ea5e9';
      for (let i = 0; i < 6; i++) {
        const dropT = ((elapsed * 5 + i * 0.18) % 1);
        ctx.beginPath();
        ctx.arc(-38 - dropT * 18, -14 + dropT * 52, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
