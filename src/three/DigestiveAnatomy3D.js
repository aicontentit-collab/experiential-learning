import * as THREE from 'three';

/* ==========================================================================
   Procedural Organic PBR Canvas Textures (Rich, Deep Shaded Anatomical Tones)
   ========================================================================== */

function seededRandom(seedStart) {
  let s = seedStart;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createLiverTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(311);

  const grad = ctx.createRadialGradient(size * 0.42, size * 0.38, 20, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0, '#7c2229');
  grad.addColorStop(0.55, '#59141b');
  grad.addColorStop(1, '#3b0b10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine hepatic lobule cellular stippling
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 2 + rand() * 5;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(138, 42, 48, 0.16)' : 'rgba(38, 6, 10, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle dark hepatic vein branches
  for (let i = 0; i < 16; i++) {
    const x0 = rand() * size;
    const y0 = rand() * size;
    const a = rand() * Math.PI * 2;
    ctx.strokeStyle = 'rgba(40, 6, 12, 0.28)';
    ctx.lineWidth = 1.6 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(
      x0 + Math.cos(a + 0.3) * 45,
      y0 + Math.sin(a + 0.3) * 45,
      x0 + Math.cos(a) * 95,
      y0 + Math.sin(a) * 95
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGastricTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(509);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#b9434e');
  grad.addColorStop(0.5, '#982e39');
  grad.addColorStop(1, '#711c26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Longitudinal wavy gastric rugae folds & fine vessels
  for (let i = 0; i < 28; i++) {
    const xBase = (i / 28) * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(232, 125, 132, 0.24)' : 'rgba(68, 12, 20, 0.26)';
    ctx.lineWidth = 3.5 + rand() * 3;
    ctx.beginPath();
    for (let y = 0; y <= size; y += 16) {
      const wave = Math.sin(y * 0.035 + i * 0.8) * 9;
      if (y === 0) ctx.moveTo(xBase + wave, y);
      else ctx.lineTo(xBase + wave, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSmallIntestineTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(733);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#c66053');
  grad.addColorStop(0.5, '#a8473c');
  grad.addColorStop(1, '#822e26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Circular plicae rings along tube length
  for (let i = 0; i < 64; i++) {
    const x = (i / 64) * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 166, 152, 0.22)' : 'rgba(82, 22, 18, 0.26)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 4, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLargeIntestineTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#8d3c41');
  grad.addColorStop(0.5, '#6e282d');
  grad.addColorStop(1, '#4f181d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Haustral cleft shading bands
  for (let i = 0; i < 36; i++) {
    const x = (i / 36) * size;
    ctx.fillStyle = 'rgba(36, 8, 12, 0.3)';
    ctx.fillRect(x, 0, 3.5, size);
    ctx.fillStyle = 'rgba(196, 110, 114, 0.16)';
    ctx.fillRect(x + 5, 0, 4, size);
  }

  // Taenia coli longitudinal muscular ribbon
  ctx.fillStyle = 'rgba(218, 152, 146, 0.28)';
  ctx.fillRect(0, size * 0.44, size, size * 0.11);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPancreasTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(919);

  ctx.fillStyle = '#b97e28';
  ctx.fillRect(0, 0, size, size);

  // Glandular lobulated cobble pattern
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 11;
    const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 1, x, y, r);
    g.addColorStop(0, '#eab965');
    g.addColorStop(0.7, '#c2862d');
    g.addColorStop(1, '#7d4f12');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper: Builds a sculpted variable-radius swept tube along a 3D curve
 * with optional haustral sacculation ripples (for authentic Stomach, Colon, Pancreas, etc.)
 */
function createVariableTubeGeometry(curve, tubularSegments, radialSegments, radiusFn, capEnds = true) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    const pt = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const rObj = radiusFn(u);
    const rx = typeof rObj === 'number' ? rObj : rObj.rx;
    const ry = typeof rObj === 'number' ? rObj : rObj.ry;

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);

      const nx = cosV * N.x + sinV * B.x;
      const ny = cosV * N.y + sinV * B.y;
      const nz = cosV * N.z + sinV * B.z;

      const px = pt.x + rx * cosV * N.x + ry * sinV * B.x;
      const py = pt.y + rx * cosV * N.y + ry * sinV * B.y;
      const pz = pt.z + rx * cosV * N.z + ry * sinV * B.z;

      positions.push(px, py, pz);
      const nLen = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nLen, ny / nLen, nz / nLen);
      uvs.push(u, j / radialSegments);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  if (capEnds) {
    // Start cap
    const p0 = curve.getPointAt(0);
    const t0 = curve.getTangentAt(0);
    const startCenterIdx = positions.length / 3;
    positions.push(p0.x, p0.y, p0.z);
    normals.push(-t0.x, -t0.y, -t0.z);
    uvs.push(0, 0.5);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(startCenterIdx, j + 1, j);
    }

    // End cap
    const p1 = curve.getPointAt(1);
    const t1 = curve.getTangentAt(1);
    const endCenterIdx = positions.length / 3;
    const baseRing = tubularSegments * stride;
    positions.push(p1.x, p1.y, p1.z);
    normals.push(t1.x, t1.y, t1.z);
    uvs.push(1, 0.5);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(endCenterIdx, baseRing + j, baseRing + j + 1);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/* ==========================================================================
   Main High-Graphic 3D Human Digestive System & Microscopic Villi Class
   ========================================================================== */

export class DigestiveAnatomy3D {
  constructor() {
    this.group = new THREE.Group();
    this.macroGroup = new THREE.Group();
    this.villiGroup = new THREE.Group();
    this.villiGroup.visible = false;
    this.group.add(this.macroGroup, this.villiGroup);

    this.parts = {};
    this.organGroups = {};
    this.interactables = [];
    this.highlightedPart = null;
    this.activeStageOrgan = null;
    this.isolatedMode = false;
    this.bodyShellVisible = true;
    this.villiMode = false;

    this.foodConfig = {
      id: 'apple',
      color: '#dc2626',
      innerColor: '#fef08a',
      chymeColor: '#e8b954'
    };

    this._chewPulse = 0;
    this._chewProgress = 0; // 0..1 breakdown in mouth
    this._oesophagusProgress = 0; // 0..1 down oesophagus
    this._stomachProgress = 0; // 0..1 solid -> chyme
    this._smallIntProgress = 0; // 0..1 along small intestine
    this._largeIntProgress = 0; // 0..1 along colon -> rectum

    this.liverTex = createLiverTexture();
    this.gastricTex = createGastricTexture();
    this.smallIntTex = createSmallIntestineTexture();
    this.largeIntTex = createLargeIntestineTexture();
    this.pancreasTex = createPancreasTexture();

    this._buildMaterials();
    this._buildBodyShell();
    this._buildMouthAndTeeth();
    this._buildOesophagus();
    this._buildStomach();
    this._buildLiverAndGallbladder();
    this._buildPancreas();
    this._buildSmallIntestine();
    this._buildLargeIntestineAndRectum();
    this._buildActiveDigestionParticles();
    this._buildMicroscopicVilliScene();
  }

  _buildMaterials() {
    this.materials = {
      bodyShell: new THREE.MeshPhysicalMaterial({
        color: '#eef6fc',
        transmission: 0.72,
        transparent: true,
        opacity: 0.22,
        roughness: 0.14,
        ior: 1.38,
        thickness: 0.3,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        side: THREE.FrontSide,
        depthWrite: false
      }),
      oralCavity: new THREE.MeshPhysicalMaterial({
        color: '#b83d4a',
        roughness: 0.35,
        clearcoat: 0.75,
        clearcoatRoughness: 0.15,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide
      }),
      tongue: new THREE.MeshPhysicalMaterial({
        color: '#d45562',
        roughness: 0.42,
        clearcoat: 0.65,
        transparent: true,
        opacity: 1
      }),
      tooth: new THREE.MeshPhysicalMaterial({
        color: '#fdfbf7',
        roughness: 0.16,
        clearcoat: 0.95,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 1
      }),
      salivaryGland: new THREE.MeshPhysicalMaterial({
        color: '#f5b076',
        roughness: 0.4,
        clearcoat: 0.7,
        transparent: true,
        opacity: 1
      }),
      oesophagus: new THREE.MeshPhysicalMaterial({
        map: this.gastricTex,
        color: '#c9565e',
        roughness: 0.34,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide
      }),
      stomachOuter: new THREE.MeshPhysicalMaterial({
        map: this.gastricTex,
        color: '#c74c56',
        roughness: 0.28,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide
      }),
      gastricJuice: new THREE.MeshPhysicalMaterial({
        color: '#a3e635',
        emissive: new THREE.Color('#3f6212'),
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.68,
        roughness: 0.12,
        clearcoat: 1.0
      }),
      liver: new THREE.MeshPhysicalMaterial({
        map: this.liverTex,
        color: '#82232b',
        roughness: 0.26,
        clearcoat: 0.92,
        clearcoatRoughness: 0.1,
        transparent: true,
        opacity: 1
      }),
      gallbladder: new THREE.MeshPhysicalMaterial({
        color: '#1b7f4b',
        emissive: new THREE.Color('#06361d'),
        emissiveIntensity: 0.2,
        roughness: 0.2,
        clearcoat: 0.95,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 1
      }),
      pancreas: new THREE.MeshPhysicalMaterial({
        map: this.pancreasTex,
        color: '#e0a445',
        roughness: 0.38,
        clearcoat: 0.72,
        transparent: true,
        opacity: 1
      }),
      smallIntestine: new THREE.MeshPhysicalMaterial({
        map: this.smallIntTex,
        color: '#d46b5e',
        roughness: 0.32,
        clearcoat: 0.84,
        clearcoatRoughness: 0.14,
        transparent: true,
        opacity: 1
      }),
      largeIntestine: new THREE.MeshPhysicalMaterial({
        map: this.largeIntTex,
        color: '#8f383d',
        roughness: 0.34,
        clearcoat: 0.8,
        clearcoatRoughness: 0.16,
        transparent: true,
        opacity: 1
      }),
      rectum: new THREE.MeshPhysicalMaterial({
        map: this.largeIntTex,
        color: '#7a2c32',
        roughness: 0.36,
        clearcoat: 0.78,
        transparent: true,
        opacity: 1
      })
    };
  }

  _registerInteractable(mesh, partId, title, subtitle) {
    mesh.userData = { partId, title, subtitle };
    this.interactables.push(mesh);
    if (!this.parts[partId]) {
      this.parts[partId] = mesh;
    }
  }

  /* 1. Sculpted Translucent Glass Human Head, Neck & Torso Silhouette */
  _buildBodyShell() {
    const shellGroup = new THREE.Group();

    // Smooth anatomical torso lathe profile (pelvis -> waist -> chest -> shoulders -> neck -> head)
    const profilePts = [
      new THREE.Vector2(0.01, -1.96),
      new THREE.Vector2(0.58, -1.86),
      new THREE.Vector2(0.76, -1.45),
      new THREE.Vector2(0.72, -0.85),
      new THREE.Vector2(0.78, -0.15),
      new THREE.Vector2(0.88, 0.55),
      new THREE.Vector2(0.84, 0.98),
      new THREE.Vector2(0.32, 1.24),
      new THREE.Vector2(0.25, 1.56),
      new THREE.Vector2(0.46, 1.82),
      new THREE.Vector2(0.48, 2.15),
      new THREE.Vector2(0.34, 2.42),
      new THREE.Vector2(0.01, 2.50)
    ];

    const latheGeom = new THREE.LatheGeometry(profilePts, 48);
    // Flatten slightly front-to-back (Z) for realistic human chest/abdomen proportions
    const pos = latheGeom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const zScale = y > 1.52 ? 0.96 : 0.62;
      pos.setZ(i, pos.getZ(i) * zScale);
    }
    latheGeom.computeVertexNormals();

    const torsoMesh = new THREE.Mesh(latheGeom, this.materials.bodyShell);
    shellGroup.add(torsoMesh);

    // Subtle shoulder stubs for clear child-friendly human silhouette
    [-1, 1].forEach((side) => {
      const armGeom = new THREE.CapsuleGeometry(0.18, 0.65, 10, 18);
      const arm = new THREE.Mesh(armGeom, this.materials.bodyShell);
      arm.position.set(side * 0.96, 0.66, 0);
      arm.rotation.z = side * 0.22;
      shellGroup.add(arm);
    });

    this.bodyShellGroup = shellGroup;
    this.macroGroup.add(shellGroup);
  }

  /* 2. Mouth, Oral Cavity, Tongue, Salivary Glands & Animated Chewing Jaw/Teeth */
  _buildMouthAndTeeth() {
    const group = new THREE.Group();

    // Oral cavity roof/back dome (tilted open at the front so teeth, tongue, food bolus & saliva are crystal clear!)
    const palateGeom = new THREE.SphereGeometry(0.26, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.56);
    palateGeom.scale(0.96, 0.76, 1.08);
    const palate = new THREE.Mesh(palateGeom, this.materials.oralCavity);
    palate.position.set(0, 1.96, 0.05);
    palate.rotation.x = -0.46;
    group.add(palate);

    // Upper dental arch (7 sculpted pearly teeth clearly visible under upper lip line)
    const upperArch = new THREE.Group();
    upperArch.position.set(0, 1.94, 0.14);
    for (let i = -3; i <= 3; i++) {
      const angle = (i / 3.5) * 0.95;
      const tGeom = new THREE.BoxGeometry(0.044, 0.056, 0.036);
      const tooth = new THREE.Mesh(tGeom, this.materials.tooth);
      tooth.position.set(Math.sin(angle) * 0.15, 0, Math.cos(angle) * 0.13);
      tooth.rotation.y = angle;
      upperArch.add(tooth);
    }
    group.add(upperArch);

    // Hinged Lower Jaw + Lower Teeth + Muscular Tongue (chomps up & down during chewing!)
    this.lowerJawPivot = new THREE.Group();
    this.lowerJawPivot.position.set(0, 1.82, 0.02);

    const tongueGeom = new THREE.SphereGeometry(0.14, 22, 16);
    tongueGeom.scale(0.95, 0.42, 1.35);
    const tongue = new THREE.Mesh(tongueGeom, this.materials.tongue);
    tongue.position.set(0, -0.01, 0.13);
    this.lowerJawPivot.add(tongue);

    for (let i = -3; i <= 3; i++) {
      const angle = (i / 3.5) * 0.95;
      const tGeom = new THREE.BoxGeometry(0.042, 0.052, 0.034);
      const tooth = new THREE.Mesh(tGeom, this.materials.tooth);
      tooth.position.set(Math.sin(angle) * 0.145, 0.026, 0.13 + Math.cos(angle) * 0.125);
      tooth.rotation.y = angle;
      this.lowerJawPivot.add(tooth);
    }
    group.add(this.lowerJawPivot);

    // Salivary Glands (Parotid & Submandibular)
    [-1, 1].forEach((s) => {
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 14), this.materials.salivaryGland);
      g.scale.set(0.7, 1.15, 0.9);
      g.position.set(s * 0.24, 1.9, 0.06);
      group.add(g);
    });

    const title = 'Mouth, Teeth & Salivary Glands';
    const sub =
      'Teeth mechanically chew food into tiny pieces while saliva (containing Amylase enzyme) moistens food and begins breaking starch into simple sugars.';
    this._registerInteractable(palate, 'mouth', title, sub);
    this._registerInteractable(tongue, 'mouth', title, sub);

    this.organGroups.mouth = group;
    this.macroGroup.add(group);
  }

  /* 3. Oesophagus with Live Deformable Peristalsis Contraction Waves */
  _buildOesophagus() {
    const group = new THREE.Group();

    this.oesophagusCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 1.82, 0.02),
      new THREE.Vector3(0.0, 1.56, -0.06),
      new THREE.Vector3(0.02, 1.22, -0.07),
      new THREE.Vector3(0.05, 0.88, -0.05),
      new THREE.Vector3(0.11, 0.56, 0.02)
    ]);

    this._oesSegs = 56;
    this._oesRadSegs = 22;
    this._oesFrames = this.oesophagusCurve.computeFrenetFrames(this._oesSegs, false);

    const geom = createVariableTubeGeometry(
      this.oesophagusCurve,
      this._oesSegs,
      this._oesRadSegs,
      () => 0.088,
      false
    );
    this.oesophagusMesh = new THREE.Mesh(geom, this.materials.oesophagus);
    this.oesophagusMesh.castShadow = true;
    group.add(this.oesophagusMesh);

    this._registerInteractable(
      this.oesophagusMesh,
      'oesophagus',
      'Oesophagus (Food Pipe)',
      'A 25 cm muscular tube that squeezes food downward to the stomach using wave-like contractions called Peristalsis — even if you stood upside down!'
    );

    this.organGroups.oesophagus = group;
    this.macroGroup.add(group);
  }

  _updateOesophagusPeristalsis(bolusU, active) {
    const geom = this.oesophagusMesh.geometry;
    const pos = geom.attributes.position;
    const stride = this._oesRadSegs + 1;

    for (let i = 0; i <= this._oesSegs; i++) {
      const u = i / this._oesSegs;
      const pt = this.oesophagusCurve.getPointAt(u);
      const N = this._oesFrames.normals[i];
      const B = this._oesFrames.binormals[i];

      let r = 0.088;
      if (active) {
        // Pinch tightly immediately behind bolus (u < bolusU) & bulge over bolus (u == bolusU)
        const distBolus = u - bolusU;
        const bulge = Math.exp(-(distBolus * distBolus) / 0.0045) * 0.048;
        const pinchCenter = bolusU - 0.11;
        const distPinch = u - pinchCenter;
        const pinch = Math.exp(-(distPinch * distPinch) / 0.0035) * 0.042;
        r = Math.max(0.042, 0.088 + bulge - pinch);
      }

      for (let j = 0; j <= this._oesRadSegs; j++) {
        const v = (j / this._oesRadSegs) * Math.PI * 2;
        const cosV = Math.cos(v);
        const sinV = Math.sin(v);
        const idx = i * stride + j;
        pos.setXYZ(
          idx,
          pt.x + r * (cosV * N.x + sinV * B.x),
          pt.y + r * (cosV * N.y + sinV * B.y),
          pt.z + r * (cosV * N.z + sinV * B.z)
        );
      }
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
  }

  /* 4. J-Shaped Muscular Stomach + Churning Gastric Acid Pool */
  _buildStomach() {
    const group = new THREE.Group();

    // Anatomically accurate J-curve in Left Upper Quadrant (x > 0) curving back to pylorus (x ~ -0.05)
    this.stomachCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.11, 0.56, 0.02), // Cardia / LES
      new THREE.Vector3(0.32, 0.55, 0.08), // Fundus dome
      new THREE.Vector3(0.44, 0.34, 0.13), // Upper Greater Curvature Body
      new THREE.Vector3(0.38, 0.12, 0.14), // Lower Body
      new THREE.Vector3(0.18, 0.02, 0.10), // Pyloric Antrum
      new THREE.Vector3(-0.05, 0.07, 0.05) // Pyloric Sphincter -> Duodenum
    ]);

    const stomachRadiusFn = (u) => {
      // Narrow at cardia (0.09), wide swollen pouch in fundus/body (0.28), tapering to pylorus (0.09)
      const pouch = Math.sin(Math.pow(u, 0.72) * Math.PI);
      const r = 0.085 + pouch * 0.215;
      return { rx: r, ry: r * 0.84 };
    };

    const stomachGeom = createVariableTubeGeometry(this.stomachCurve, 54, 28, stomachRadiusFn, true);
    this.stomachMesh = new THREE.Mesh(stomachGeom, this.materials.stomachOuter);
    this.stomachMesh.castShadow = true;
    group.add(this.stomachMesh);

    // Interior glowing Gastric Juice pool (visible when Stomach becomes semi-translucent in Stage 4!)
    const poolGeom = new THREE.SphereGeometry(0.18, 24, 18);
    poolGeom.scale(1.22, 0.68, 0.82);
    this.gastricPoolMesh = new THREE.Mesh(poolGeom, this.materials.gastricJuice);
    this.gastricPoolMesh.position.set(0.28, 0.16, 0.12);
    this.gastricPoolMesh.visible = false;
    group.add(this.gastricPoolMesh);

    this._registerInteractable(
      this.stomachMesh,
      'stomach',
      'Stomach',
      'Muscular J-shaped sac that churns food for 3–4 hours with Gastric Juices (Hydrochloric Acid & Pepsin enzyme) to break proteins down into creamy Chyme.'
    );

    this.organGroups.stomach = group;
    this.macroGroup.add(group);
  }

  /* 5. Bi-Lobed Liver & Emerald Gallbladder + Bile Duct (Right Upper Quadrant, x < 0) */
  _buildLiverAndGallbladder() {
    // Liver Group
    const liverGroup = new THREE.Group();

    // Sculpted wedge curve from right flank (-0.64) across midline (+0.16)
    const liverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.62, 0.28, 0.04),
      new THREE.Vector3(-0.48, 0.48, 0.09),
      new THREE.Vector3(-0.24, 0.54, 0.11),
      new THREE.Vector3(0.02, 0.50, 0.09),
      new THREE.Vector3(0.18, 0.44, 0.05)
    ]);

    const liverGeom = createVariableTubeGeometry(
      liverCurve,
      48,
      26,
      (u) => {
        // Smooth rounded dome on Right Lobe (u -> 0), bulky at u ~ 0.25, tapering cleanly to Left Lobe tip (u -> 1)
        const dome = Math.sin(Math.pow(u, 0.42) * Math.PI);
        const rx = 0.018 + dome * 0.27 * (1 - u * 0.35);
        const ry = 0.015 + dome * 0.21 * (1 - u * 0.32);
        return { rx, ry };
      },
      true
    );
    this.liverMesh = new THREE.Mesh(liverGeom, this.materials.liver);
    this.liverMesh.castShadow = true;
    liverGroup.add(this.liverMesh);

    this._registerInteractable(
      this.liverMesh,
      'liver',
      'Liver (Accessory Organ)',
      'Produces Bile to break large fat droplets into tiny droplets! Food NEVER enters the liver — bile travels down the bile duct into the Small Intestine.'
    );
    this.organGroups.liver = liverGroup;
    this.macroGroup.add(liverGroup);

    // Gallbladder + Common Bile Duct Group
    const gbGroup = new THREE.Group();
    const gbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.36, 0.18, 0.19),
      new THREE.Vector3(-0.30, 0.22, 0.14),
      new THREE.Vector3(-0.23, 0.14, 0.08),
      new THREE.Vector3(-0.19, -0.02, 0.05) // Joins Duodenum
    ]);
    const gbGeom = createVariableTubeGeometry(
      gbCurve,
      30,
      18,
      (u) => (u < 0.45 ? 0.025 + Math.sin((u / 0.45) * Math.PI) * 0.068 : 0.018),
      true
    );
    this.gallbladderMesh = new THREE.Mesh(gbGeom, this.materials.gallbladder);
    gbGroup.add(this.gallbladderMesh);
    this.bileDuctCurve = gbCurve;

    this._registerInteractable(
      this.gallbladderMesh,
      'gallbladder',
      'Gallbladder (Accessory Organ)',
      'Stores and concentrates emerald-green Bile made by the Liver, releasing it into the first part of the Small Intestine whenever fatty food arrives.'
    );
    this.organGroups.gallbladder = gbGroup;
    this.macroGroup.add(gbGroup);
  }

  /* 6. Lobulated Golden Pancreas & Pancreatic Duct */
  _buildPancreas() {
    const panGroup = new THREE.Group();

    this.pancreasCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, -0.06, 0.02), // Head nestled in C-loop of Duodenum
      new THREE.Vector3(0.02, -0.02, -0.03), // Neck
      new THREE.Vector3(0.22, 0.04, -0.05),  // Body behind stomach
      new THREE.Vector3(0.42, 0.10, -0.06)   // Tail toward spleen
    ]);

    const panGeom = createVariableTubeGeometry(
      this.pancreasCurve,
      36,
      20,
      (u) => {
        const base = 0.105 * (1 - u * 0.55) + 0.025;
        const ripple = 1 + Math.sin(u * Math.PI * 10) * 0.08;
        return { rx: base * ripple, ry: base * 0.72 * ripple };
      },
      true
    );
    this.pancreasMesh = new THREE.Mesh(panGeom, this.materials.pancreas);
    panGroup.add(this.pancreasMesh);

    this._registerInteractable(
      this.pancreasMesh,
      'pancreas',
      'Pancreas (Accessory Organ)',
      'Secretes powerful Pancreatic Enzymes into the Small Intestine to finish digesting carbohydrates, proteins, and fats (food does not pass through it).'
    );
    this.organGroups.pancreas = panGroup;
    this.macroGroup.add(panGroup);
  }

  /* 7. Duodenum + Coiled Jejunum & Ileum (Small Intestine) */
  _buildSmallIntestine() {
    const siGroup = new THREE.Group();

    // Continuous anatomical path from Pylorus (-0.05, 0.07, 0.05) -> C-loop Duodenum -> 7 folded intestinal coils -> Ileocecal junction (-0.52, -1.20, 0.04)
    const pts = [
      new THREE.Vector3(-0.05, 0.07, 0.05),  // Pylorus exit
      new THREE.Vector3(-0.21, 0.05, 0.04),  // Superior Duodenum
      new THREE.Vector3(-0.24, -0.14, 0.03), // Descending Duodenum (receives bile + pancreatic juice!)
      new THREE.Vector3(-0.08, -0.24, 0.04), // Horizontal Duodenum
      new THREE.Vector3(0.14, -0.22, 0.08),  // Duodenojejunal flexure
      // Folded Jejunum & Ileum loops framed neatly inside the colon
      new THREE.Vector3(0.32, -0.34, 0.12),
      new THREE.Vector3(0.04, -0.42, 0.16),
      new THREE.Vector3(-0.30, -0.38, 0.11),
      new THREE.Vector3(-0.34, -0.56, 0.07),
      new THREE.Vector3(0.02, -0.58, 0.15),
      new THREE.Vector3(0.34, -0.56, 0.11),
      new THREE.Vector3(0.32, -0.76, 0.08),
      new THREE.Vector3(-0.04, -0.78, 0.16),
      new THREE.Vector3(-0.34, -0.78, 0.10),
      new THREE.Vector3(-0.30, -0.98, 0.08),
      new THREE.Vector3(0.05, -0.96, 0.14),
      new THREE.Vector3(0.30, -0.98, 0.09),
      new THREE.Vector3(0.18, -1.16, 0.11),
      new THREE.Vector3(-0.18, -1.16, 0.09),
      new THREE.Vector3(-0.50, -1.18, 0.05)  // Ileocecal valve into Cecum!
    ];

    this.smallIntestineCurve = new THREE.CatmullRomCurve3(pts);
    const siGeom = createVariableTubeGeometry(
      this.smallIntestineCurve,
      190,
      18,
      (u) => 0.078 - u * 0.014,
      false
    );
    this.smallIntestineMesh = new THREE.Mesh(siGeom, this.materials.smallIntestine);
    this.smallIntestineMesh.castShadow = true;
    siGroup.add(this.smallIntestineMesh);

    this._registerInteractable(
      this.smallIntestineMesh,
      'smallIntestine',
      'Small Intestine (~6 Meters Coiled)',
      'Where 90% of digestion & nutrient absorption happens! Bile and pancreatic enzymes finish chemical breakdown, and millions of tiny Villi absorb nutrients into the blood.'
    );
    this.organGroups.smallIntestine = siGroup;
    this.macroGroup.add(siGroup);
  }

  /* 8. Haustrated Large Intestine (Colon), Cecum, Appendix, Rectum & Anus */
  _buildLargeIntestineAndRectum() {
    const liGroup = new THREE.Group();

    const colonPts = [
      new THREE.Vector3(-0.56, -1.30, 0.04), // Cecum pouch (Right Lower Quadrant)
      new THREE.Vector3(-0.58, -0.95, 0.05), // Ascending Colon
      new THREE.Vector3(-0.58, -0.50, 0.06),
      new THREE.Vector3(-0.54, -0.10, 0.08), // Hepatic Flexure
      new THREE.Vector3(-0.28, -0.04, 0.16), // Transverse Colon arching anteriorly
      new THREE.Vector3(0.02, -0.06, 0.18),
      new THREE.Vector3(0.32, -0.03, 0.15),
      new THREE.Vector3(0.55, -0.08, 0.07),  // Splenic Flexure
      new THREE.Vector3(0.57, -0.52, 0.05),  // Descending Colon
      new THREE.Vector3(0.55, -0.98, 0.04),
      new THREE.Vector3(0.44, -1.28, 0.02),  // Sigmoid Colon S-curve
      new THREE.Vector3(0.18, -1.35, -0.02),
      new THREE.Vector3(0.03, -1.39, -0.03),
      new THREE.Vector3(0.0, -1.46, -0.03)   // Curves smoothly downward into Rectum
    ];

    this.largeIntestineCurve = new THREE.CatmullRomCurve3(colonPts);
    const liGeom = createVariableTubeGeometry(
      this.largeIntestineCurve,
      150,
      20,
      (u) => {
        // Classic haustral sacculation pouches along the colon!
        const haustra = 1 + Math.abs(Math.sin(u * Math.PI * 22)) * 0.18;
        const base = u < 0.08 ? 0.125 : 0.108 - u * 0.015;
        return base * haustra;
      },
      true
    );
    this.largeIntestineMesh = new THREE.Mesh(liGeom, this.materials.largeIntestine);
    this.largeIntestineMesh.castShadow = true;
    liGroup.add(this.largeIntestineMesh);

    // Small Vermiform Appendix below Cecum
    const appCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.56, -1.30, 0.04),
      new THREE.Vector3(-0.52, -1.42, 0.02),
      new THREE.Vector3(-0.45, -1.47, 0.05)
    ]);
    const appMesh = new THREE.Mesh(new THREE.TubeGeometry(appCurve, 14, 0.024, 10, false), this.materials.largeIntestine);
    liGroup.add(appMesh);

    this._registerInteractable(
      this.largeIntestineMesh,
      'largeIntestine',
      'Large Intestine (Colon)',
      'Absorbs water and minerals back into your body so you stay hydrated, gradually compacting remaining undigested fiber into solid stool.'
    );
    this.organGroups.largeIntestine = liGroup;
    this.macroGroup.add(liGroup);

    // Rectum & Anal Canal Group
    const recGroup = new THREE.Group();
    this.rectumCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, -1.43, -0.03),
      new THREE.Vector3(0.0, -1.63, -0.03),
      new THREE.Vector3(0.0, -1.84, -0.02)
    ]);
    const recGeom = createVariableTubeGeometry(
      this.rectumCurve,
      24,
      18,
      (u) => (u < 0.65 ? 0.098 + Math.sin((u / 0.65) * Math.PI) * 0.022 : 0.095 * (1 - (u - 0.65) * 0.85)),
      true
    );
    this.rectumMesh = new THREE.Mesh(recGeom, this.materials.rectum);
    recGroup.add(this.rectumMesh);

    this._registerInteractable(
      this.rectumMesh,
      'rectum',
      'Rectum & Anus',
      'Stores compacted waste briefly at the end of the digestive journey until it is safely eliminated from the body.'
    );
    this.organGroups.rectum = recGroup;
    this.macroGroup.add(recGroup);
  }

  /* 9. Dynamic Food Bolus, Chewed Fragments, Saliva, Bile/Enzyme Streams, Nutrients & Water Droplets */
  _buildActiveDigestionParticles() {
    this.fxGroup = new THREE.Group();
    this.macroGroup.add(this.fxGroup);

    // Food Bolus / Chyme / Stool Cluster (travels strictly inside the digestive tract!)
    this.bolusGroup = new THREE.Group();
    this.bolusChunks = [];
    const chunkMat = new THREE.MeshPhysicalMaterial({
      color: '#dc2626',
      roughness: 0.35,
      clearcoat: 0.6
    });
    this._bolusMat = chunkMat;

    const offsets = [
      [0, 0, 0],
      [0.035, 0.02, 0.015],
      [-0.032, 0.018, -0.015],
      [0.02, -0.028, -0.02],
      [-0.024, -0.022, 0.024],
      [0.0, 0.032, -0.024]
    ];
    offsets.forEach(([ox, oy, oz], idx) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(idx === 0 ? 0.056 : 0.036, 16, 14), chunkMat);
      m.userData.baseOffset = new THREE.Vector3(ox, oy, oz);
      this.bolusGroup.add(m);
      this.bolusChunks.push(m);
    });
    this.bolusGroup.visible = false;
    this.fxGroup.add(this.bolusGroup);

    // Saliva & Gastric Acid Droplets (14 glowing spheres reused per stage)
    this.fluidDrops = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85 });
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), mat);
      drop.visible = false;
      this.fxGroup.add(drop);
      this.fluidDrops.push(drop);
    }

    // Nutrient Absorption Orbs / Water Reabsorption Orbs (20 glowing spheres radiating from intestines)
    this.absorptionOrbs = [];
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.9 });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), mat);
      orb.visible = false;
      this.fxGroup.add(orb);
      this.absorptionOrbs.push(orb);
    }
  }

  /* 10. Stage 5 Microscopic 3D Intestinal Villi Close-Up Scene ("Zoom Into Villi") */
  _buildMicroscopicVilliScene() {
    // Mucosal base bed
    const baseGeom = new THREE.BoxGeometry(3.2, 0.34, 1.8);
    const baseMat = new THREE.MeshPhysicalMaterial({
      map: this.smallIntTex,
      color: '#a83c36',
      roughness: 0.4,
      clearcoat: 0.75
    });
    const baseMesh = new THREE.Mesh(baseGeom, baseMat);
    baseMesh.position.set(0, -1.05, 0);
    this.villiGroup.add(baseMesh);

    // Blood & Lymph collector vessels running horizontally inside submucosa
    const arteryBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 3.0, 14),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.3 })
    );
    arteryBar.rotation.z = Math.PI / 2;
    arteryBar.position.set(0, -0.96, 0.14);

    const veinBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 3.0, 14),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.3 })
    );
    veinBar.rotation.z = Math.PI / 2;
    veinBar.position.set(0, -1.04, -0.14);

    const lymphBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 3.0, 14),
      new THREE.MeshStandardMaterial({ color: '#eab308', emissive: '#713f12', emissiveIntensity: 0.25 })
    );
    lymphBar.rotation.z = Math.PI / 2;
    lymphBar.position.set(0, -1.0, 0.0);

    this.villiGroup.add(arteryBar, veinBar, lymphBar);

    // Build 7 Finger-Like 3D Villi Projections (front-center Hero Villus is translucent X-ray showing capillaries + lacteal!)
    this.villiFingers = [];
    const placements = [
      { x: 0.0, z: 0.18, h: 1.55, r: 0.26, xray: true },
      { x: -0.68, z: 0.08, h: 1.42, r: 0.23, xray: true },
      { x: 0.68, z: 0.08, h: 1.44, r: 0.23, xray: true },
      { x: -1.15, z: -0.25, h: 1.28, r: 0.21, xray: false },
      { x: -0.36, z: -0.36, h: 1.36, r: 0.22, xray: false },
      { x: 0.36, z: -0.36, h: 1.34, r: 0.22, xray: false },
      { x: 1.15, z: -0.25, h: 1.26, r: 0.21, xray: false }
    ];

    placements.forEach((p) => {
      const vHolder = new THREE.Group();
      vHolder.position.set(p.x, -0.88, p.z);

      const coatMat = new THREE.MeshPhysicalMaterial({
        color: '#e07a6f',
        roughness: 0.28,
        clearcoat: 0.88,
        transparent: p.xray,
        opacity: p.xray ? 0.36 : 0.96,
        depthWrite: !p.xray
      });

      const fingerGeom = new THREE.CapsuleGeometry(p.r, p.h - p.r * 2, 16, 24);
      fingerGeom.translate(0, p.h * 0.5, 0);
      const fingerMesh = new THREE.Mesh(fingerGeom, coatMat);
      fingerMesh.userData = {
        partId: 'villi',
        title: 'Intestinal Villus (Microscopic Fold)',
        subtitle:
          'Millions of tiny finger-like Villi line the Small Intestine, creating a huge surface area so digested nutrients rapidly pass into your blood and lymph!'
      };
      this.interactables.push(fingerMesh);
      if (!this.parts.villi) this.parts.villi = fingerMesh;
      vHolder.add(fingerMesh);

      if (p.xray) {
        // Central Golden Lacteal (absorbs Fats!)
        const lactealGeom = new THREE.CapsuleGeometry(0.042, p.h * 0.68, 10, 14);
        lactealGeom.translate(0, p.h * 0.42, 0);
        const lacteal = new THREE.Mesh(
          lactealGeom,
          new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#854d0e', emissiveIntensity: 0.35 })
        );
        lacteal.userData = {
          partId: 'lacteal',
          title: 'Central Lacteal (Lymph Vessel)',
          subtitle:
            'Absorbs digested Fatty Acids and glycerol inside each villus, transporting healthy fats into the lymphatic system and bloodstream.'
        };
        this.interactables.push(lacteal);
        if (!this.parts.lacteal) this.parts.lacteal = lacteal;
        vHolder.add(lacteal);

        // Red Arterial -> Blue Venous Capillary Loop (absorbs Glucose & Amino Acids!)
        const artCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.1, 0, 0.05),
          new THREE.Vector3(-0.11, p.h * 0.45, 0.05),
          new THREE.Vector3(-0.04, p.h * 0.82, 0.02),
          new THREE.Vector3(0.0, p.h * 0.85, 0.0)
        ]);
        const venCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.0, p.h * 0.85, 0.0),
          new THREE.Vector3(0.05, p.h * 0.82, -0.02),
          new THREE.Vector3(0.11, p.h * 0.45, -0.05),
          new THREE.Vector3(0.1, 0, -0.05)
        ]);
        const capInfo = {
          partId: 'capillary',
          title: 'Blood Capillary Network',
          subtitle:
            'Tiny red and blue blood vessels inside each villus absorb Glucose (from carbs) and Amino Acids (from proteins) to deliver energy to every cell in your body!'
        };
        const artTube = new THREE.Mesh(
          new THREE.TubeGeometry(artCurve, 22, 0.02, 10, false),
          new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#7f1d1d', emissiveIntensity: 0.25 })
        );
        const venTube = new THREE.Mesh(
          new THREE.TubeGeometry(venCurve, 22, 0.02, 10, false),
          new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#1e3a8a', emissiveIntensity: 0.25 })
        );
        artTube.userData = capInfo;
        venTube.userData = capInfo;
        this.interactables.push(artTube, venTube);
        if (!this.parts.capillary) this.parts.capillary = artTube;
        vHolder.add(artTube, venTube);
      }

      this.villiGroup.add(vHolder);
      this.villiFingers.push(vHolder);
    });

    // 24 Animated Nutrient Spheres absorbing through the villi walls into capillaries & lacteals!
    this.villiNutrients = [];
    const nutColors = ['#facc15', '#38bdf8', '#4ade80']; // Glucose (gold), Amino Acids (sky), Fatty Acids (green)
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.044, 12, 12),
        new THREE.MeshBasicMaterial({ color: nutColors[i % 3] })
      );
      this.villiGroup.add(m);
      this.villiNutrients.push({
        mesh: m,
        targetIdx: i % 3, // targets one of the 3 front X-ray villi
        phaseOffset: (i / 24)
      });
    }
  }

  /* ========================================================================
     Public Controls & State Setters
     ======================================================================== */

  setFoodConfig(food) {
    this.foodConfig = food;
    this._bolusMat.color.set(food.color);
  }

  setBodyShellVisible(vis) {
    this.bodyShellVisible = Boolean(vis);
    if (this.bodyShellGroup) {
      this.bodyShellGroup.visible = this.bodyShellVisible && !this.villiMode;
    }
  }

  setVilliMicroMode(enabled) {
    this.villiMode = Boolean(enabled);
    this.macroGroup.visible = !this.villiMode;
    this.villiGroup.visible = this.villiMode;
    if (this.bodyShellGroup) {
      this.bodyShellGroup.visible = this.bodyShellVisible && !this.villiMode;
    }
  }

  setIsolatedMode(isolated) {
    this.isolatedMode = Boolean(isolated);
    this._refreshOrganOpacities();
  }

  setActiveStageOrgan(organId) {
    this.activeStageOrgan = organId;
    this._refreshOrganOpacities();
  }

  highlightPart(partId) {
    this.highlightedPart = partId;
    this._refreshOrganOpacities();
  }

  triggerChewPulse() {
    this._chewPulse = 1.0;
  }

  _refreshOrganOpacities() {
    const focusId = this.highlightedPart || this.activeStageOrgan;
    const organMatMap = {
      mouth: [this.materials.oralCavity, this.materials.tongue, this.materials.tooth, this.materials.salivaryGland],
      oesophagus: [this.materials.oesophagus],
      stomach: [this.materials.stomachOuter],
      liver: [this.materials.liver],
      gallbladder: [this.materials.gallbladder],
      pancreas: [this.materials.pancreas],
      smallIntestine: [this.materials.smallIntestine],
      largeIntestine: [this.materials.largeIntestine],
      rectum: [this.materials.rectum]
    };

    // Supporting accessory organs stay highlighted during Stage 5 (Small Intestine)!
    const activeSet = new Set();
    if (focusId) {
      activeSet.add(focusId);
      if (focusId === 'smallIntestine' && !this.highlightedPart) {
        activeSet.add('liver');
        activeSet.add('gallbladder');
        activeSet.add('pancreas');
      }
      if (focusId === 'largeIntestine' && !this.highlightedPart) {
        activeSet.add('rectum');
      }
    }

    Object.entries(organMatMap).forEach(([id, mats]) => {
      const grp = this.organGroups[id];
      const isFocused = !focusId || activeSet.has(id);

      if (grp) {
        grp.visible = this.isolatedMode && focusId ? isFocused : true;
      }

      mats.forEach((mat) => {
        if (!focusId) {
          mat.opacity = 1.0;
          mat.depthWrite = true;
        } else if (isFocused) {
          // Make Stomach (Stage 4) and Oesophagus (Stage 3) semi-translucent so food bolus, peristalsis, gastric acid & chyme inside are clearly visible!
          if (id === 'stomach' && this.activeStageOrgan === 'stomach' && !this.highlightedPart) {
            mat.opacity = 0.56;
            mat.depthWrite = false;
          } else if (id === 'oesophagus' && this.activeStageOrgan === 'oesophagus' && !this.highlightedPart) {
            mat.opacity = 0.68;
            mat.depthWrite = false;
          } else {
            mat.opacity = 1.0;
            mat.depthWrite = true;
          }
        } else {
          mat.opacity = 0.26;
          mat.depthWrite = false;
        }
      });
    });

    if (this.gastricPoolMesh) {
      this.gastricPoolMesh.visible = this.activeStageOrgan === 'stomach';
    }
  }

  getPartAnchors() {
    if (this.villiMode) {
      return [
        { id: 'villi', label: 'Intestinal Villus', sub: 'Finger-like fold (huge surface area)', worldPos: new THREE.Vector3(0.0, 0.55, 0.18), side: 'top' },
        { id: 'capillary', label: 'Blood Capillaries', sub: 'Absorb Glucose & Amino Acids', worldPos: new THREE.Vector3(-0.68, 0.15, 0.14), side: 'left' },
        { id: 'lacteal', label: 'Central Lacteal', sub: 'Lymph vessel absorbs Fats', worldPos: new THREE.Vector3(0.68, 0.12, 0.12), side: 'right' }
      ];
    }

    const raw = [
      { id: 'mouth', label: 'Mouth & Teeth', sub: 'Chewing + Saliva Amylase', local: new THREE.Vector3(0.0, 1.94, 0.22), side: 'right' },
      { id: 'oesophagus', label: 'Oesophagus', sub: 'Peristalsis Muscular Wave', local: new THREE.Vector3(0.04, 1.26, -0.05), side: 'right' },
      { id: 'liver', label: 'Liver', sub: 'Makes Fat-Digesting Bile', local: new THREE.Vector3(-0.46, 0.46, 0.12), side: 'left' },
      { id: 'gallbladder', label: 'Gallbladder', sub: 'Stores & Releases Bile', local: new THREE.Vector3(-0.33, 0.18, 0.18), side: 'left' },
      { id: 'stomach', label: 'Stomach', sub: 'Acid & Pepsin Churning', local: new THREE.Vector3(0.40, 0.34, 0.16), side: 'right' },
      { id: 'pancreas', label: 'Pancreas', sub: 'Digestive Enzymes Duct', local: new THREE.Vector3(0.18, 0.04, -0.02), side: 'right' },
      { id: 'smallIntestine', label: 'Small Intestine', sub: 'Enzymes + Villi Absorption', local: new THREE.Vector3(0.04, -0.66, 0.16), side: 'right' },
      { id: 'largeIntestine', label: 'Large Intestine', sub: 'Water Reabsorption', local: new THREE.Vector3(-0.56, -0.62, 0.08), side: 'left' },
      { id: 'rectum', label: 'Rectum & Anus', sub: 'Safe Waste Elimination', local: new THREE.Vector3(0.0, -1.68, 0.02), side: 'left' }
    ];

    this.group.updateMatrixWorld(true);
    return raw
      .filter((item) => !this.organGroups[item.id] || this.organGroups[item.id].visible)
      .map((item) => ({
        ...item,
        worldPos: item.local.clone().applyMatrix4(this.macroGroup.matrixWorld)
      }));
  }

  /**
   * Main 60-FPS Stage Animation Update
   * @param {object} params
   * @param {string} params.stage - 'select' | 'mouth' | 'oesophagus' | 'stomach' | 'smallIntestine' | 'largeIntestine'
   * @param {number} params.stageProgress - 0..1 normalized progress within current stage
   * @param {number} params.time - elapsed clock seconds
   * @param {number} params.speed - animation speed multiplier
   */
  update({ stage, stageProgress, time, speed = 1 }) {
    // Hide transient FX by default, then enable stage-specific FX cleanly
    this.fluidDrops.forEach((d) => { d.visible = false; });
    this.absorptionOrbs.forEach((o) => { o.visible = false; });

    // Microscopic Villi Close-Up Animation
    if (this.villiMode) {
      this.villiFingers.forEach((v, idx) => {
        v.rotation.z = Math.sin(time * 1.4 + idx * 0.9) * 0.045;
        v.rotation.x = Math.cos(time * 1.1 + idx * 0.7) * 0.03;
      });

      const targetX = [0.0, -0.68, 0.68];
      const targetZ = [0.18, 0.08, 0.08];
      this.villiNutrients.forEach((n, idx) => {
        const u = (time * 0.34 * Math.max(0.35, speed) + n.phaseOffset) % 1;
        const tx = targetX[n.targetIdx];
        const tz = targetZ[n.targetIdx];

        if (u < 0.45) {
          // Floating outside brush border & entering villus wall
          const k = u / 0.45;
          const angle = idx * 1.3 + time * 0.8;
          const spreadR = (1 - k) * 0.48 + 0.06;
          n.mesh.position.set(
            tx + Math.cos(angle) * spreadR,
            0.65 - k * 0.35,
            tz + Math.sin(angle) * spreadR
          );
          n.mesh.scale.setScalar(1.0);
        } else if (u < 0.8) {
          // Travelling down capillary / lacteal inside the villus!
          const k = (u - 0.45) / 0.35;
          n.mesh.position.set(tx, 0.30 - k * 1.25, tz);
          n.mesh.scale.setScalar(0.88);
        } else {
          // Shooting along bloodstream collector bar to power the body!
          const k = (u - 0.8) / 0.2;
          n.mesh.position.set(tx + k * 1.35 * (idx % 2 === 0 ? 1 : -1), -0.98, tz * 0.4);
          n.mesh.scale.setScalar(0.8 * (1 - k * 0.4));
        }
      });
      return;
    }

    // Reset default organ deformations when not in their stage
    if (stage !== 'mouth') {
      this.lowerJawPivot.rotation.x = 0;
    }
    if (stage !== 'oesophagus') {
      this._updateOesophagusPeristalsis(0, false);
    }
    if (stage !== 'stomach') {
      this.stomachMesh.scale.set(1, 1, 1);
    }

    const baseColor = new THREE.Color(this.foodConfig.color);
    const chymeColor = new THREE.Color('#eab308');
    const stoolColor = new THREE.Color('#784421');

    if (stage === 'select') {
      this.bolusGroup.visible = false;
      this.macroGroup.rotation.y = Math.sin(time * 0.35) * 0.12;
      return;
    }

    this.macroGroup.rotation.y = Math.sin(time * 0.28) * 0.04;

    /* STAGE 2: MOUTH — Chewing Jaw + Food Fragmentation + Saliva Spray */
    if (stage === 'mouth') {
      this._chewPulse = Math.max(0, this._chewPulse - 0.045);
      const autoChomp = Math.abs(Math.sin(time * 5.2 * Math.max(0.3, speed))) * 0.30;
      const pulseChomp = Math.sin(this._chewPulse * Math.PI) * 0.36;
      this.lowerJawPivot.rotation.x = Math.max(autoChomp, pulseChomp);

      this.bolusGroup.visible = true;
      this.bolusGroup.position.set(0, 1.88, 0.17);
      this._bolusMat.color.copy(baseColor).lerp(new THREE.Color(this.foodConfig.innerColor), stageProgress * 0.45);

      // Break bolus into distinct chewed pieces as stageProgress increases!
      this.bolusChunks.forEach((c, idx) => {
        const spread = 0.25 + stageProgress * 1.45;
        const jiggle = Math.sin(time * 9 + idx * 1.4) * 0.012;
        c.position.copy(c.userData.baseOffset).multiplyScalar(spread);
        c.position.y += jiggle;
        c.scale.setScalar(idx === 0 ? 1 - stageProgress * 0.42 : 0.65 + stageProgress * 0.28);
      });

      // Shimmering aqua Saliva (Amylase) droplets spraying inward from salivary glands
      for (let i = 0; i < 10; i++) {
        const d = this.fluidDrops[i];
        d.visible = true;
        d.material.color.set('#38bdf8');
        const u = (time * 1.4 + i / 10) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        d.position.set(
          THREE.MathUtils.lerp(side * 0.22, 0.0, u),
          THREE.MathUtils.lerp(1.92, 1.88, u) + Math.sin(u * Math.PI) * 0.03,
          THREE.MathUtils.lerp(0.06, 0.14, u)
        );
        d.scale.setScalar(0.85);
      }
      return;
    }

    /* STAGE 3: OESOPHAGUS — Wave-Like Peristalsis Squeezing Bolus Downward */
    if (stage === 'oesophagus') {
      const u = THREE.MathUtils.clamp(stageProgress, 0.03, 0.98);
      this._updateOesophagusPeristalsis(u, true);

      const pt = this.oesophagusCurve.getPointAt(u);
      this.bolusGroup.visible = true;
      this.bolusGroup.position.copy(pt);
      this._bolusMat.color.copy(baseColor).lerp(chymeColor, 0.25);

      this.bolusChunks.forEach((c, idx) => {
        c.position.copy(c.userData.baseOffset).multiplyScalar(0.55);
        c.scale.setScalar(idx === 0 ? 0.85 : 0.65);
      });
      return;
    }

    /* STAGE 4: STOMACH — Muscular Churning + Gastric Acid Mixing -> Liquid Chyme */
    if (stage === 'stomach') {
      const churnWave = Math.sin(time * 4.2 * Math.max(0.35, speed));
      this.stomachMesh.scale.set(1 + churnWave * 0.045, 1 - churnWave * 0.035, 1 + churnWave * 0.04);

      if (this.gastricPoolMesh) {
        this.gastricPoolMesh.scale.set(
          1.22 + Math.sin(time * 3.6) * 0.08,
          0.68 + Math.cos(time * 3.6) * 0.06,
          0.82
        );
      }

      const u = THREE.MathUtils.clamp(0.18 + stageProgress * 0.68, 0.15, 0.92);
      const pt = this.stomachCurve.getPointAt(u);
      this.bolusGroup.visible = true;
      this.bolusGroup.position.set(
        pt.x + Math.sin(time * 4.5) * 0.035,
        pt.y + Math.cos(time * 3.8) * 0.025,
        pt.z
      );

      // Food smoothly transforms into golden-cream semi-liquid Chyme!
      this._bolusMat.color.copy(baseColor).lerp(chymeColor, Math.min(1, 0.25 + stageProgress * 0.75));
      this.bolusChunks.forEach((c, idx) => {
        const orbitA = time * 3.5 + idx * 1.1;
        const r = (1 - stageProgress * 0.4) * 0.055;
        c.position.set(Math.cos(orbitA) * r, Math.sin(orbitA * 1.3) * r * 0.7, Math.sin(orbitA) * r * 0.5);
        c.scale.setScalar(idx === 0 ? 0.9 : 0.72);
      });

      // Green-lime Gastric Acid & Pepsin droplets swirling inside stomach wall
      for (let i = 0; i < 14; i++) {
        const d = this.fluidDrops[i];
        d.visible = true;
        d.material.color.set(i % 2 === 0 ? '#a3e635' : '#fef08a');
        const a = time * 2.6 + (i / 14) * Math.PI * 2;
        const rad = 0.08 + (i % 3) * 0.045;
        d.position.set(0.28 + Math.cos(a) * rad, 0.22 + Math.sin(a * 1.2) * rad * 0.85, 0.13 + Math.sin(a) * 0.04);
      }
      return;
    }

    /* STAGE 5: SMALL INTESTINE — Bile & Pancreatic Duct Streams + Nutrient Absorption! */
    if (stage === 'smallIntestine') {
      const u = THREE.MathUtils.clamp(stageProgress, 0.01, 0.99);
      const pt = this.smallIntestineCurve.getPointAt(u);
      this.bolusGroup.visible = true;
      this.bolusGroup.position.copy(pt);
      this._bolusMat.color.copy(chymeColor);

      this.bolusChunks.forEach((c, idx) => {
        c.position.copy(c.userData.baseOffset).multiplyScalar(0.45);
        c.scale.setScalar(idx === 0 ? 0.72 : 0.52);
      });

      // Emerald Bile droplets streaming down Bile Duct from Liver/Gallbladder into Duodenum!
      for (let i = 0; i < 8; i++) {
        const d = this.fluidDrops[i];
        d.visible = true;
        d.material.color.set('#22c55e');
        const du = (time * 0.9 + i / 8) % 1;
        d.position.copy(this.bileDuctCurve.getPointAt(du));
      }

      // Golden Pancreatic Enzyme droplets streaming from Pancreas into Duodenum!
      for (let i = 8; i < 16; i++) {
        const d = this.fluidDrops[i];
        d.visible = true;
        d.material.color.set('#facc15');
        const du = 1 - ((time * 0.9 + (i - 8) / 8) % 1);
        d.position.copy(this.pancreasCurve.getPointAt(du * 0.65));
      }

      // Absorbed Nutrients (Gold Glucose, Sky Amino Acids, Green Fatty Acids) radiating out into blood/lymph!
      const nutPalette = ['#facc15', '#38bdf8', '#4ade80'];
      this.absorptionOrbs.forEach((orb, idx) => {
        orb.visible = true;
        orb.material.color.set(nutPalette[idx % 3]);
        const ku = ((idx / 20) * Math.max(0.18, u)) % 0.98;
        const basePt = this.smallIntestineCurve.getPointAt(ku);
        const wave = (time * 0.85 + idx * 0.21) % 1;
        const angle = idx * 1.7;
        orb.position.set(
          basePt.x + Math.cos(angle) * (0.07 + wave * 0.32),
          basePt.y + wave * 0.24,
          basePt.z + Math.sin(angle) * (0.07 + wave * 0.22)
        );
        orb.material.opacity = 1 - wave * 0.85;
      });
      return;
    }

    /* STAGE 6: LARGE INTESTINE & RECTUM — Water Reabsorption & Compacted Stool Elimination */
    if (stage === 'largeIntestine') {
      const u = THREE.MathUtils.clamp(stageProgress, 0.01, 0.99);
      this.bolusGroup.visible = true;

      if (u <= 0.84) {
        const cu = u / 0.84;
        this.bolusGroup.position.copy(this.largeIntestineCurve.getPointAt(cu));
        this._bolusMat.color.copy(chymeColor).lerp(stoolColor, cu);
      } else {
        const ru = (u - 0.84) / 0.16;
        this.bolusGroup.position.copy(this.rectumCurve.getPointAt(Math.min(1, ru)));
        this._bolusMat.color.copy(stoolColor);
      }

      // Compacts neatly into a smooth rounded capsule (age-appropriate, non-graphic!)
      this.bolusChunks.forEach((c, idx) => {
        const compact = Math.max(0.28, 0.52 - u * 0.24);
        c.position.copy(c.userData.baseOffset).multiplyScalar(compact);
        c.scale.setScalar(idx === 0 ? 0.82 : 0.6);
      });

      // Sky-blue H2O Water Droplets absorbing outward from the Colon walls back into the body!
      this.absorptionOrbs.forEach((orb, idx) => {
        orb.visible = true;
        orb.material.color.set('#38bdf8');
        const cu = (idx / 20) * 0.92;
        const basePt = this.largeIntestineCurve.getPointAt(cu);
        const wave = (time * 0.75 + idx * 0.19) % 1;
        const outDirX = basePt.x >= 0 ? 1 : -1;
        orb.position.set(
          basePt.x + outDirX * (0.09 + wave * 0.26),
          basePt.y + wave * 0.14,
          basePt.z + 0.06
        );
        orb.material.opacity = 1 - wave * 0.88;
      });
    }
  }
}
