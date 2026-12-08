import * as THREE from 'three';

/**
 * Generates realistic procedural textures for the 3D human eye,
 * clinic environment, and Snellen acuity chart.
 */

export function createIrisTexture(baseHex = '#4a2e1b', accentHex = '#8a5a2b') {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Base radial gradient
  const grad = ctx.createRadialGradient(cx, cy, maxR * 0.22, cx, cy, maxR);
  grad.addColorStop(0.0, '#0a0a0c');
  grad.addColorStop(0.24, accentHex);
  grad.addColorStop(0.42, baseHex);
  grad.addColorStop(0.84, baseHex);
  grad.addColorStop(0.96, '#14171c');
  grad.addColorStop(1.0, '#0b0d10');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.fill();

  // Radial stroma fibers & crypts
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const angle = (i / 420) * Math.PI * 2 + (rand() - 0.5) * 0.03;
    const inner = maxR * (0.24 + rand() * 0.06);
    const outer = maxR * (0.72 + rand() * 0.2);
    ctx.strokeStyle =
      rand() > 0.45 ? `${accentHex}55` : `rgba(12, 10, 12, ${0.15 + rand() * 0.25})`;
    ctx.lineWidth = 0.8 + rand() * 2.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    const midR = (inner + outer) * 0.52;
    const wobble = (rand() - 0.5) * 0.07;
    ctx.quadraticCurveTo(
      cx + Math.cos(angle + wobble) * midR,
      cy + Math.sin(angle + wobble) * midR,
      cx + Math.cos(angle) * outer,
      cy + Math.sin(angle) * outer
    );
    ctx.stroke();
  }

  // Collarette zig-zag ring around 42% radius
  ctx.strokeStyle = `${accentHex}99`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const r = maxR * (0.41 + Math.sin(i * 1.9) * 0.024);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createScleraTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm moist off-white sclera
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 40, size * 0.5, size * 0.5, size * 0.7);
  grad.addColorStop(0, '#f7f4f0');
  grad.addColorStop(0.7, '#efe7e1');
  grad.addColorStop(1, '#e0cfc9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle branching fine blood vessels
  let seed = 109;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  function drawVessel(x, y, angle, len, width, depth) {
    if (depth <= 0 || len < 6) return;
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;
    ctx.strokeStyle = `rgba(182, 48, 56, ${0.12 + depth * 0.05})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      (x + x2) * 0.5 + (rand() - 0.5) * 8,
      (y + y2) * 0.5 + (rand() - 0.5) * 8,
      x2,
      y2
    );
    ctx.stroke();
    if (rand() > 0.25) {
      drawVessel(x2, y2, angle + (rand() - 0.5) * 0.7, len * 0.72, width * 0.72, depth - 1);
    }
    if (rand() > 0.45) {
      drawVessel(x2, y2, angle + (rand() > 0.5 ? 0.55 : -0.55), len * 0.65, width * 0.65, depth - 1);
    }
  }

  for (let i = 0; i < 24; i++) {
    const edge = i % 2 === 0 ? 0 : size;
    const y = rand() * size;
    const angle = edge === 0 ? (rand() - 0.5) * 0.9 : Math.PI + (rand() - 0.5) * 0.9;
    drawVessel(edge, y, angle, 38 + rand() * 34, 1.5, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRetinaTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Rich vascular orange-crimson fundus
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 10, size * 0.5, size * 0.5, size * 0.55);
  grad.addColorStop(0, '#c84b26');
  grad.addColorStop(0.45, '#a8341c');
  grad.addColorStop(0.85, '#781f14');
  grad.addColorStop(1, '#4c110c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Macula lutea + bright Fovea center
  const macula = ctx.createRadialGradient(size * 0.5, size * 0.5, 2, size * 0.5, size * 0.5, 46);
  macula.addColorStop(0, 'rgba(255, 210, 120, 0.85)');
  macula.addColorStop(0.28, 'rgba(190, 82, 34, 0.55)');
  macula.addColorStop(1, 'rgba(140, 40, 20, 0)');
  ctx.fillStyle = macula;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, 46, 0, Math.PI * 2);
  ctx.fill();

  // Optic disc slightly offset
  const discX = size * 0.34;
  const discY = size * 0.52;
  const discGrad = ctx.createRadialGradient(discX, discY, 2, discX, discY, 22);
  discGrad.addColorStop(0, '#fff3d6');
  discGrad.addColorStop(0.65, '#f2b872');
  discGrad.addColorStop(1, 'rgba(220, 110, 50, 0)');
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(discX, discY, 22, 0, Math.PI * 2);
  ctx.fill();

  // Radiating retinal blood vessels curving around macula
  let seed = 77;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(235, 70, 55, 0.65)' : 'rgba(110, 18, 28, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(discX, discY);
    const r1 = 80 + rand() * 40;
    const r2 = 175 + rand() * 55;
    ctx.bezierCurveTo(
      discX + Math.cos(a + 0.3) * r1,
      discY + Math.sin(a + 0.3) * r1,
      discX + Math.cos(a - 0.15) * r2,
      discY + Math.sin(a - 0.15) * r2,
      discX + Math.cos(a) * (r2 + 45),
      discY + Math.sin(a) * (r2 + 45)
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSnellenChartTexture() {
  const w = 512;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, w - 24, h - 24);

  const rows = [
    { text: 'E', size: 112, label: '20/200', y: 120 },
    { text: 'F P', size: 78, label: '20/100', y: 215 },
    { text: 'T O Z', size: 58, label: '20/70', y: 295 },
    { text: 'L P E D', size: 44, label: '20/50', y: 365 },
    { text: 'P E C F D', size: 34, label: '20/40', y: 425 },
    { text: 'E D F C Z P', size: 26, label: '20/30', y: 478 },
    { text: 'F E L O P Z D', size: 20, label: '20/25', y: 525 },
    { text: 'D E F P O T E C', size: 16, label: '20/20', y: 568 }
  ];

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  rows.forEach((r) => {
    ctx.font = `800 ${r.size}px "Courier New", monospace`;
    ctx.fillText(r.text, w * 0.48, r.y);
    ctx.font = '600 13px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(r.label, w - 48, r.y - 4);
    ctx.fillStyle = '#0f172a';
  });

  // Green & Red duochrome bar at bottom (clinical optometry touch!)
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(72, 625, 175, 58);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(265, 625, 175, 58);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 32px monospace';
  ctx.fillText('E  3', 159, 665);
  ctx.fillText('B  8', 352, 665);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createOpticalGridTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0c1220';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) {
    const p = (i / 16) * size;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
