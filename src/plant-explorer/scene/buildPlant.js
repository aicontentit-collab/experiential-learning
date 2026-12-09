import * as THREE from 'three';

function tagPart(object, partId) {
  object.userData.partId = partId;
  object.traverse((child) => {
    child.userData.partId = partId;
  });
}

// Helper: creates a tapered organic tube along a CatmullRomCurve3
function createTaperedTube(curve, tubularSegments, radiusStart, radiusEnd, radialSegments = 12) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const radius = THREE.MathUtils.lerp(radiusStart, radiusEnd, t);
    const point = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      const nx = cos * N.x + sin * B.x;
      const ny = cos * N.y + sin * B.y;
      const nz = cos * N.z + sin * B.z;

      positions.push(point.x + radius * nx, point.y + radius * ny, point.z + radius * nz);
      normals.push(nx, ny, nz);
      uvs.push(j / radialSegments, t);
    }
  }

  for (let i = 1; i <= tubularSegments; i++) {
    for (let j = 1; j <= radialSegments; j++) {
      const a = (radialSegments + 1) * (i - 1) + (j - 1);
      const b = (radialSegments + 1) * i + (j - 1);
      const c = (radialSegments + 1) * i + j;
      const d = (radialSegments + 1) * (i - 1) + j;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// Helper: creates a lush gently curved storybook leaf with midrib & veins
function createSculptedLeaf(length = 1.25, width = 0.68, color = '#46B951') {
  const leafGroup = new THREE.Group();

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.55, length * 0.16, width * 0.62, length * 0.66, 0, length);
  shape.bezierCurveTo(-width * 0.62, length * 0.66, -width * 0.55, length * 0.16, 0, 0);

  const geo = new THREE.ShapeGeometry(shape, 14);
  // Bend gently so leaf arches naturally like a real plant leaf
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / length;
    // Slight natural droop along length + subtle V-cup across width
    const droop = -Math.sin(t * Math.PI * 0.85) * 0.16 - t * t * 0.18;
    const cup = Math.abs(x) * 0.18;
    pos.setZ(i, droop + cup);
  }
  geo.computeVertexNormals();

  const leafMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.48,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const blade = new THREE.Mesh(geo, leafMat);
  blade.castShadow = true;
  blade.receiveShadow = true;
  leafGroup.add(blade);

  // Raised lighter green central midrib vein
  const veinCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0.01),
    new THREE.Vector3(0, length * 0.45, -0.09),
    new THREE.Vector3(0, length * 0.92, -0.22),
  ]);
  const veinGeo = createTaperedTube(veinCurve, 10, 0.026, 0.008, 6);
  const veinMat = new THREE.MeshStandardMaterial({ color: '#9BE570', roughness: 0.5 });
  const midrib = new THREE.Mesh(veinGeo, veinMat);
  leafGroup.add(midrib);

  // Subtle side veins
  [0.3, 0.55, 0.76].forEach((frac) => {
    const p = veinCurve.getPointAt(frac);
    const sideLen = width * 0.34 * (1 - frac * 0.45);
    [-1, 1].forEach((dir) => {
      const svCurve = new THREE.CatmullRomCurve3([
        p.clone(),
        new THREE.Vector3(dir * sideLen, p.y + length * 0.12, p.z + 0.05),
      ]);
      const svMesh = new THREE.Mesh(createTaperedTube(svCurve, 4, 0.012, 0.004, 5), veinMat);
      leafGroup.add(svMesh);
    });
  });

  return { leafGroup, leafMat };
}

export function buildPlant(scene) {
  const plantRoot = new THREE.Group();
  plantRoot.name = 'InteractivePlant';
  scene.add(plantRoot);

  const partGroups = {};
  const partMaterials = {};
  const clickableMeshes = [];

  const registerPart = (partId, group) => {
    tagPart(group, partId);
    partGroups[partId] = group;
    const mats = new Set();
    group.traverse((obj) => {
      if (obj.isMesh) {
        clickableMeshes.push(obj);
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => mats.add(m));
        } else if (obj.material) {
          mats.add(obj.material);
        }
      }
    });
    partMaterials[partId] = Array.from(mats);
    // Store original emissive & opacity for smooth highlight/dimming
    partMaterials[partId].forEach((mat) => {
      mat.userData.baseEmissive = mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000);
      mat.userData.baseEmissiveIntensity = mat.emissiveIntensity || 0;
      mat.userData.baseOpacity = mat.opacity !== undefined ? mat.opacity : 1;
      mat.userData.baseTransparent = !!mat.transparent;
    });
    plantRoot.add(group);
  };

  // =========================================================
  // 1. SEED (Underground sprouted seed at base of stem/roots)
  // =========================================================
  const seedGroup = new THREE.Group();
  seedGroup.position.set(-0.08, -0.52, 0.24);
  seedGroup.rotation.set(0.18, 0.35, -0.25);

  const seedPoints = [
    new THREE.Vector2(0.0, -0.24),
    new THREE.Vector2(0.16, -0.18),
    new THREE.Vector2(0.22, -0.04),
    new THREE.Vector2(0.18, 0.14),
    new THREE.Vector2(0.08, 0.26),
    new THREE.Vector2(0.0, 0.32),
  ];
  const seedGeo = new THREE.LatheGeometry(seedPoints, 20);
  const seedMat = new THREE.MeshStandardMaterial({
    color: '#E5A345',
    roughness: 0.45,
    metalness: 0.04,
  });
  const seedMesh = new THREE.Mesh(seedGeo, seedMat);
  seedMesh.scale.set(1.15, 1.0, 0.82);
  seedMesh.castShadow = true;
  seedGroup.add(seedMesh);

  // Cute pale sprout crease where stem/root grew out of seed coat
  const creaseMat = new THREE.MeshStandardMaterial({ color: '#FFF3C4', roughness: 0.5 });
  const crease = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.24, 6, 10), creaseMat);
  crease.position.set(0.06, 0.04, 0.15);
  crease.rotation.z = -0.15;
  seedGroup.add(crease);

  registerPart('seed', seedGroup);

  // =========================================================
  // 2. ROOTS (Taproot + branching roots + growth direction arrows)
  // =========================================================
  const rootsGroup = new THREE.Group();
  const rootMat = new THREE.MeshStandardMaterial({
    color: '#CFA06B',
    roughness: 0.72,
  });
  const fineRootMat = new THREE.MeshStandardMaterial({
    color: '#DEB787',
    roughness: 0.78,
  });

  // Main taproot curve
  const tapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(-0.04, -0.65, 0.06),
    new THREE.Vector3(0.08, -1.45, -0.04),
    new THREE.Vector3(-0.05, -2.15, 0.05),
    new THREE.Vector3(0.04, -2.62, 0.02),
  ]);
  const tapMesh = new THREE.Mesh(createTaperedTube(tapCurve, 26, 0.16, 0.032, 12), rootMat);
  rootsGroup.add(tapMesh);

  // Store root curves so waterRoots animation can follow them!
  const rootCurves = [tapCurve];

  const lateralSpecs = [
    // [startY, midVec, endVec, startR]
    [
      new THREE.Vector3(-0.02, -0.58, 0.04),
      new THREE.Vector3(-0.68, -1.05, 0.42),
      new THREE.Vector3(-1.42, -1.78, 0.65),
      0.095,
    ],
    [
      new THREE.Vector3(0.02, -0.72, 0.02),
      new THREE.Vector3(0.75, -1.18, 0.35),
      new THREE.Vector3(1.48, -1.92, 0.52),
      0.092,
    ],
    [
      new THREE.Vector3(-0.02, -0.92, -0.02),
      new THREE.Vector3(-0.82, -1.42, -0.45),
      new THREE.Vector3(-1.38, -2.22, -0.72),
      0.085,
    ],
    [
      new THREE.Vector3(0.04, -1.05, -0.04),
      new THREE.Vector3(0.72, -1.55, -0.48),
      new THREE.Vector3(1.28, -2.35, -0.68),
      0.082,
    ],
    [
      new THREE.Vector3(0.04, -1.35, 0.02),
      new THREE.Vector3(-0.48, -1.85, 0.65),
      new THREE.Vector3(-0.82, -2.48, 0.92),
      0.072,
    ],
    [
      new THREE.Vector3(0.05, -1.52, 0.0),
      new THREE.Vector3(0.54, -2.02, 0.58),
      new THREE.Vector3(0.95, -2.55, 0.82),
      0.068,
    ],
  ];

  const rootTipPositions = [new THREE.Vector3(0.04, -2.62, 0.02)];

  lateralSpecs.forEach(([p0, p1, p2, r0]) => {
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    rootCurves.push(curve);
    rootTipPositions.push(p2.clone());
    const mesh = new THREE.Mesh(createTaperedTube(curve, 18, r0, 0.022, 10), rootMat);
    rootsGroup.add(mesh);

    // Secondary fine rootlet branching downward
    const mid = curve.getPointAt(0.55);
    const subEnd = new THREE.Vector3(
      mid.x * 1.25 + (mid.x > 0 ? 0.15 : -0.15),
      mid.y - 0.65,
      mid.z * 1.15 + 0.12
    );
    const subCurve = new THREE.CatmullRomCurve3([
      mid,
      mid.clone().lerp(subEnd, 0.5).add(new THREE.Vector3(0, -0.08, 0.05)),
      subEnd,
    ]);
    const subMesh = new THREE.Mesh(createTaperedTube(subCurve, 10, r0 * 0.45, 0.012, 7), fineRootMat);
    rootsGroup.add(subMesh);
  });

  // Animated Downward Root Growth Direction Arrows (visualizes root growth direction!)
  const rootGrowthArrows = [];
  const arrowMat = new THREE.MeshStandardMaterial({
    color: '#4ADE80',
    emissive: '#16A34A',
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.85,
  });
  const arrowTipIndices = [0, 1, 2, 5, 6];
  arrowTipIndices.forEach((tipIdx, idx) => {
    const tip = rootTipPositions[tipIdx];
    if (!tip) return;
    const arrowGroup = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8), arrowMat);
    shaft.position.y = 0.06;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 10), arrowMat);
    cone.rotation.x = Math.PI; // points straight DOWN
    cone.position.y = -0.07;
    arrowGroup.add(shaft, cone);
    arrowGroup.position.set(tip.x, tip.y - 0.14, tip.z);
    arrowGroup.userData = { baseY: tip.y - 0.14, phase: idx * 0.9 };
    rootsGroup.add(arrowGroup);
    rootGrowthArrows.push(arrowGroup);
  });

  registerPart('roots', rootsGroup);

  // =========================================================
  // 3. STEM (Sturdy curved main stem + branches + inner water channel)
  // =========================================================
  const stemGroup = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({
    color: '#43A847',
    roughness: 0.52,
    metalness: 0.02,
    transparent: true,
    opacity: 1.0,
  });

  const mainStemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.05, 0),
    new THREE.Vector3(-0.08, 0.95, 0.04),
    new THREE.Vector3(0.06, 2.05, -0.02),
    new THREE.Vector3(-0.04, 2.95, 0.04),
    new THREE.Vector3(0.14, 3.68, 0.1),
  ]);
  const mainStemMesh = new THREE.Mesh(createTaperedTube(mainStemCurve, 34, 0.175, 0.095, 14), stemMat);
  mainStemMesh.castShadow = true;
  mainStemMesh.receiveShadow = true;
  stemGroup.add(mainStemMesh);

  // Inner glowing water-straw channel (revealed during waterStem animation!)
  const innerWaterChannelMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const innerChannelMesh = new THREE.Mesh(
    createTaperedTube(mainStemCurve, 30, 0.065, 0.038, 10),
    innerWaterChannelMat
  );
  stemGroup.add(innerChannelMesh);

  // Side branches smoothly connecting leaves, bud, and fruit to main stem
  const branchConfigs = [
    // Left lower leaf petiole
    {
      points: [
        new THREE.Vector3(-0.06, 0.98, 0.04),
        new THREE.Vector3(-0.55, 1.18, 0.16),
        new THREE.Vector3(-1.02, 1.24, 0.25),
      ],
      r0: 0.068,
      r1: 0.036,
    },
    // Right lower leaf petiole
    {
      points: [
        new THREE.Vector3(-0.02, 1.18, 0.02),
        new THREE.Vector3(0.55, 1.28, -0.08),
        new THREE.Vector3(1.06, 1.28, -0.18),
      ],
      r0: 0.065,
      r1: 0.035,
    },
    // Left mid leaf petiole
    {
      points: [
        new THREE.Vector3(0.04, 1.88, 0.0),
        new THREE.Vector3(-0.58, 2.1, -0.08),
        new THREE.Vector3(-1.18, 2.15, -0.15),
      ],
      r0: 0.064,
      r1: 0.034,
    },
    // Back-right leaf petiole
    {
      points: [
        new THREE.Vector3(0.05, 1.72, -0.02),
        new THREE.Vector3(0.45, 1.92, -0.55),
        new THREE.Vector3(0.75, 1.98, -0.95),
      ],
      r0: 0.058,
      r1: 0.032,
    },
    // Back-left upper leaf petiole
    {
      points: [
        new THREE.Vector3(0.01, 2.38, 0.01),
        new THREE.Vector3(-0.32, 2.58, -0.48),
        new THREE.Vector3(-0.62, 2.66, -0.88),
      ],
      r0: 0.056,
      r1: 0.03,
    },
    // Front-left mid leaf petiole
    {
      points: [
        new THREE.Vector3(0.02, 1.48, 0.02),
        new THREE.Vector3(-0.22, 1.62, 0.52),
        new THREE.Vector3(-0.45, 1.66, 0.92),
      ],
      r0: 0.055,
      r1: 0.03,
    },
    // Upper-left BUD branch
    {
      points: [
        new THREE.Vector3(-0.01, 2.66, 0.03),
        new THREE.Vector3(-0.55, 2.86, 0.1),
        new THREE.Vector3(-0.96, 3.04, 0.16),
      ],
      r0: 0.062,
      r1: 0.036,
    },
    // Upper-right arching FRUIT branch (pedicel)
    {
      points: [
        new THREE.Vector3(0.05, 2.22, 0.01),
        new THREE.Vector3(0.68, 2.55, 0.12),
        new THREE.Vector3(1.18, 2.64, 0.22),
        new THREE.Vector3(1.28, 2.48, 0.24),
      ],
      r0: 0.066,
      r1: 0.038,
    },
  ];

  const branchCurves = [];
  branchConfigs.forEach((cfg) => {
    const curve = new THREE.CatmullRomCurve3(cfg.points);
    branchCurves.push(curve);
    const bMesh = new THREE.Mesh(createTaperedTube(curve, 14, cfg.r0, cfg.r1, 9), stemMat);
    bMesh.castShadow = true;
    stemGroup.add(bMesh);
  });

  registerPart('stem', stemGroup);

  // =========================================================
  // 4. LEAVES (6 lush sculpted storybook leaves facing sun)
  // =========================================================
  const leavesGroup = new THREE.Group();
  const leafAnchorPositions = [];

  const leafPlacements = [
    // Left lower big leaf
    { pos: [-1.0, 1.24, 0.25], rot: [0.65, 0.35, 1.38], len: 1.42, wid: 0.82, col: '#47BA52' },
    // Right lower big leaf
    { pos: [1.04, 1.28, -0.18], rot: [0.58, -0.35, -1.36], len: 1.38, wid: 0.8, col: '#52C45B' },
    // Left mid lush leaf
    { pos: [-1.16, 2.15, -0.15], rot: [0.52, 0.18, 1.25], len: 1.48, wid: 0.86, col: '#3EAD4A' },
    // Back-right leaf
    { pos: [0.74, 1.98, -0.94], rot: [-0.85, 0.3, -0.82], len: 1.26, wid: 0.72, col: '#4BC055' },
    // Back-left upper leaf
    { pos: [-0.6, 2.66, -0.86], rot: [-0.95, -0.25, 0.76], len: 1.18, wid: 0.68, col: '#58CB62' },
    // Front-left leaf
    { pos: [-0.44, 1.66, 0.9], rot: [1.18, -0.22, 0.45], len: 1.16, wid: 0.68, col: '#4EC258' },
  ];

  const leafMeshes = [];
  leafPlacements.forEach((lp) => {
    const { leafGroup } = createSculptedLeaf(lp.len, lp.wid, lp.col);
    leafGroup.position.set(...lp.pos);
    leafGroup.rotation.set(...lp.rot);
    leavesGroup.add(leafGroup);
    leafMeshes.push(leafGroup);
    leafAnchorPositions.push(new THREE.Vector3(...lp.pos));
  });

  registerPart('leaves', leavesGroup);

  // =========================================================
  // 5. BUD (Plump baby flower wrapped in sepals on upper-left)
  // =========================================================
  const budGroup = new THREE.Group();
  budGroup.position.set(-0.98, 3.05, 0.16);
  budGroup.rotation.set(0.18, 0.12, 0.48);

  // Peeking sunny yellow bud cone
  const budInnerMat = new THREE.MeshStandardMaterial({
    color: '#FFE066',
    roughness: 0.42,
  });
  const budPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.12),
    new THREE.Vector2(0.25, 0.28),
    new THREE.Vector2(0.15, 0.48),
    new THREE.Vector2(0.0, 0.62),
  ];
  const budCore = new THREE.Mesh(new THREE.LatheGeometry(budPoints, 18), budInnerMat);
  budCore.castShadow = true;
  budGroup.add(budCore);

  // 5 curved green sepals hugging the bud tightly
  const sepalMat = new THREE.MeshStandardMaterial({
    color: '#4CAF50',
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const sepalShape = new THREE.Shape();
  sepalShape.moveTo(0, 0);
  sepalShape.quadraticCurveTo(0.12, 0.2, 0, 0.46);
  sepalShape.quadraticCurveTo(-0.12, 0.2, 0, 0);
  const sepalGeo = new THREE.ShapeGeometry(sepalShape, 8);

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const sepalHolder = new THREE.Group();
    sepalHolder.rotation.y = angle;
    const sepal = new THREE.Mesh(sepalGeo, sepalMat);
    sepal.position.set(0, 0.02, 0.18);
    sepal.rotation.x = -0.32;
    sepalHolder.add(sepal);
    budGroup.add(sepalHolder);
  }

  registerPart('bud', budGroup);

  // =========================================================
  // 6. FLOWER (Bright sunny 6-petal blossom + hidden morph fruit)
  // =========================================================
  const flowerGroup = new THREE.Group();
  flowerGroup.position.set(0.15, 3.7, 0.1);
  // Tilted gently forward so kids admire its bright happy face
  flowerGroup.rotation.set(0.42, -0.08, -0.1);

  const flowerPetalsGroup = new THREE.Group();
  flowerGroup.add(flowerPetalsGroup);

  const petalMat = new THREE.MeshStandardMaterial({
    color: '#FFD54F',
    emissive: '#F59E0B',
    emissiveIntensity: 0.08,
    roughness: 0.36,
    side: THREE.DoubleSide,
  });

  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.bezierCurveTo(0.32, 0.24, 0.36, 0.72, 0, 0.88);
  petalShape.bezierCurveTo(-0.36, 0.72, -0.32, 0.24, 0, 0);

  const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 3,
  });
  petalGeo.center();

  const flowerPetals = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.y = angle;

    const petal = new THREE.Mesh(petalGeo, petalMat.clone());
    petal.position.set(0, 0.04, 0.52);
    petal.rotation.x = Math.PI / 2 - 0.26;
    petal.castShadow = true;
    pivot.add(petal);
    flowerPetalsGroup.add(pivot);

    flowerPetals.push({
      pivot,
      petal,
      baseZ: 0.52,
      baseY: 0.04,
      baseRotX: Math.PI / 2 - 0.26,
      angle,
    });
  }

  // Green flower calyx sepals underneath
  const calyxMat = new THREE.MeshStandardMaterial({ color: '#43A047', roughness: 0.55 });
  for (let i = 0; i < 6; i++) {
    const angle = ((i + 0.5) / 6) * Math.PI * 2;
    const cal = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 6), calyxMat);
    cal.position.set(Math.sin(angle) * 0.26, -0.08, Math.cos(angle) * 0.26);
    cal.rotation.x = Math.PI / 2 + 0.3;
    cal.rotation.z = -angle;
    flowerGroup.add(cal);
  }

  // Warm golden-orange pollen center dome
  const flowerCenterMat = new THREE.MeshStandardMaterial({
    color: '#FF9800',
    emissive: '#E65100',
    emissiveIntensity: 0.14,
    roughness: 0.48,
  });
  const flowerCenter = new THREE.Mesh(new THREE.SphereGeometry(0.32, 22, 18), flowerCenterMat);
  flowerCenter.scale.set(1.0, 0.65, 1.0);
  flowerCenter.position.y = 0.08;
  flowerCenter.castShadow = true;
  flowerGroup.add(flowerCenter);

  // Cute golden pollen dots on center
  const pollenMat = new THREE.MeshStandardMaterial({
    color: '#FFF176',
    emissive: '#FFD54F',
    emissiveIntensity: 0.3,
    roughness: 0.4,
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.18 : 0.1;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), pollenMat);
    dot.position.set(Math.cos(a) * r, 0.24 - r * 0.18, Math.sin(a) * r);
    flowerGroup.add(dot);
  }

  // Morphing fruit inside flower center (scales up during `flowerToFruit` animation!)
  const morphFruitMat = new THREE.MeshPhysicalMaterial({
    color: '#7CB342',
    roughness: 0.22,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
  });
  const morphFruit = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 20), morphFruitMat);
  morphFruit.position.set(0, 0.18, 0);
  morphFruit.scale.setScalar(0.001);
  morphFruit.visible = false;
  flowerGroup.add(morphFruit);

  registerPart('flower', flowerGroup);

  // =========================================================
  // 7. FRUIT (Plump glossy cutaway red tomato/berry with hinged front slice)
  // =========================================================
  const fruitGroup = new THREE.Group();
  fruitGroup.position.set(1.28, 2.02, 0.24);
  fruitGroup.rotation.set(0.08, -0.35, 0.06);

  const fruitSkinMat = new THREE.MeshPhysicalMaterial({
    color: '#F43F3F',
    roughness: 0.18,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const fruitFleshMat = new THREE.MeshStandardMaterial({
    color: '#FF7E79',
    roughness: 0.55,
  });

  const fruitInnerGelMat = new THREE.MeshStandardMaterial({
    color: '#FFAB91',
    roughness: 0.35,
  });

  // Back hemisphere (always stays attached to stem, shows lush cutaway face!)
  const fruitRadius = 0.52;
  const backShellGeo = new THREE.SphereGeometry(fruitRadius, 28, 22, 0, Math.PI * 2, 0, Math.PI);
  // Actually create exact back hemisphere (z <= 0) using phiStart=Math.PI, phiLength=Math.PI
  const backHemiGeo = new THREE.SphereGeometry(fruitRadius, 28, 22, Math.PI, Math.PI);
  const backHemi = new THREE.Mesh(backHemiGeo, fruitSkinMat);
  backHemi.scale.set(1.06, 0.94, 1.0);
  backHemi.castShadow = true;
  fruitGroup.add(backHemi);

  // Juicy cutaway interior disc on back half
  const cutDisc = new THREE.Mesh(new THREE.CircleGeometry(fruitRadius * 0.96, 28), fruitFleshMat);
  cutDisc.scale.set(1.06, 0.94, 1);
  cutDisc.position.z = 0.002;
  fruitGroup.add(cutDisc);

  // Soft juicy seed pockets inside the cutaway face
  const pocketOffsets = [
    [-0.18, 0.12],
    [0.18, 0.12],
    [-0.16, -0.14],
    [0.16, -0.14],
  ];
  pocketOffsets.forEach(([px, py]) => {
    const pocket = new THREE.Mesh(new THREE.CircleGeometry(0.145, 16), fruitInnerGelMat);
    pocket.position.set(px, py, 0.008);
    fruitGroup.add(pocket);
  });

  // Hinged Front Half of Fruit (hinged on outer right so it swings cleanly away from stem!)
  const fruitHinge = new THREE.Group();
  fruitHinge.position.set(fruitRadius * 1.02, 0, 0);
  fruitGroup.add(fruitHinge);

  const frontHemiGroup = new THREE.Group();
  frontHemiGroup.position.set(-fruitRadius * 1.02, 0, 0);
  fruitHinge.add(frontHemiGroup);

  const frontHemiGeo = new THREE.SphereGeometry(fruitRadius, 28, 22, 0, Math.PI);
  const frontHemi = new THREE.Mesh(frontHemiGeo, fruitSkinMat);
  frontHemi.scale.set(1.06, 0.94, 1.0);
  frontHemi.castShadow = true;
  frontHemiGroup.add(frontHemi);

  const frontCutDisc = new THREE.Mesh(new THREE.CircleGeometry(fruitRadius * 0.96, 28), fruitFleshMat);
  frontCutDisc.scale.set(1.06, 0.94, 1);
  frontCutDisc.rotation.y = Math.PI;
  frontCutDisc.position.z = -0.002;
  frontHemiGroup.add(frontCutDisc);

  // Star-shaped leafy green calyx cap on top of fruit
  const fruitCapMat = new THREE.MeshStandardMaterial({ color: '#388E3C', roughness: 0.5 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leafCap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 6), fruitCapMat);
    leafCap.position.set(Math.sin(a) * 0.16, fruitRadius * 0.9, Math.cos(a) * 0.16);
    leafCap.rotation.x = Math.PI / 2 - 0.15;
    leafCap.rotation.z = -a;
    fruitGroup.add(leafCap);
  }

  registerPart('fruit', fruitGroup);

  // =========================================================
  // 8. SEEDS INSIDE FRUIT (Individually sculpted & clickable!)
  // =========================================================
  const fruitSeedsGroup = new THREE.Group();
  fruitSeedsGroup.position.copy(fruitGroup.position);
  fruitSeedsGroup.rotation.copy(fruitGroup.rotation);

  const miniSeedMat = new THREE.MeshStandardMaterial({
    color: '#F7C948',
    emissive: '#D97706',
    emissiveIntensity: 0.15,
    roughness: 0.32,
  });

  const miniSeedPoints = [
    new THREE.Vector2(0.0, -0.055),
    new THREE.Vector2(0.038, -0.032),
    new THREE.Vector2(0.044, 0.0),
    new THREE.Vector2(0.028, 0.042),
    new THREE.Vector2(0.0, 0.068),
  ];
  const miniSeedGeo = new THREE.LatheGeometry(miniSeedPoints, 12);

  const seedLayouts = [
    [-0.22, 0.15, 0.038, -0.45],
    [-0.12, 0.08, 0.04, 0.3],
    [0.14, 0.15, 0.038, 0.45],
    [0.23, 0.07, 0.04, -0.25],
    [-0.2, -0.12, 0.038, 0.5],
    [-0.1, -0.19, 0.04, -0.2],
    [0.12, -0.18, 0.04, 0.25],
    [0.22, -0.1, 0.038, -0.5],
    [0.0, 0.01, 0.045, 0.1], // Featured center seed!
  ];

  const fruitSeedMeshes = [];
  seedLayouts.forEach(([sx, sy, sz, rz]) => {
    const sMesh = new THREE.Mesh(miniSeedGeo, miniSeedMat);
    sMesh.position.set(sx, sy, sz);
    sMesh.rotation.z = rz;
    sMesh.scale.set(1.0, 1.0, 0.65);
    sMesh.userData.basePos = new THREE.Vector3(sx, sy, sz);
    fruitSeedsGroup.add(sMesh);
    fruitSeedMeshes.push(sMesh);
  });

  // Generous invisible clickable hit disc right over the seeds so Grade 1-2 kids can tap them easily!
  const seedHitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const seedHitDisc = new THREE.Mesh(new THREE.CircleGeometry(0.32, 16), seedHitMat);
  seedHitDisc.position.set(0, 0, 0.065);
  fruitSeedsGroup.add(seedHitDisc);

  // Cute glowing sprout ring around featured seed (shown during fruitSeeds animation)
  const seedSparkleMat = new THREE.MeshBasicMaterial({
    color: '#FEF08A',
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });
  const seedSparkleRing = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.14, 24), seedSparkleMat);
  seedSparkleRing.position.set(0, 0.01, 0.11);
  fruitSeedsGroup.add(seedSparkleRing);

  registerPart('fruitSeeds', fruitSeedsGroup);

  return {
    plantRoot,
    partGroups,
    partMaterials,
    clickableMeshes,
    refs: {
      rootCurves,
      rootGrowthArrows,
      mainStemCurve,
      branchCurves,
      stemMat,
      innerWaterChannelMat,
      leafMeshes,
      leafAnchorPositions,
      flowerGroup,
      flowerPetals,
      flowerCenter,
      morphFruit,
      morphFruitMat,
      fruitGroup,
      fruitHinge,
      fruitSeedMeshes,
      seedSparkleRing,
      seedSparkleMat,
      budGroup,
    },
  };
}
