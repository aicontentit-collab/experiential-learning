import * as THREE from 'three';

/**
 * Generates a smooth closed-ring surface along anatomical profile frames
 * using Catmull-Rom spline resampling for continuous human contours.
 */
function buildSmoothProfileTube(keyFrames, { spineSamples = 52, radialSegments = 40, capStart = false, capEnd = false } = {}) {
  const centers = keyFrames.map((f) => new THREE.Vector3(...f.center));
  const rxList = keyFrames.map((f) => f.rx);
  const rzList = keyFrames.map((f) => f.rz);

  const curve = new THREE.CatmullRomCurve3(centers, false, 'centripetal', 0.45);
  const sampleParam = (arr, t) => {
    const scaled = t * (arr.length - 1);
    const i0 = Math.min(arr.length - 1, Math.floor(scaled));
    const i1 = Math.min(arr.length - 1, i0 + 1);
    const f = scaled - i0;
    const smoothF = f * f * (3 - 2 * f);
    return arr[i0] * (1 - smoothF) + arr[i1] * smoothF;
  };

  const positions = [];
  const indices = [];

  for (let i = 0; i <= spineSamples; i++) {
    const t = i / spineSamples;
    const c = curve.getPointAt(t);
    const rx = sampleParam(rxList, t);
    const rz = sampleParam(rzList, t);

    for (let j = 0; j < radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const zScale = sin < 0 ? 0.92 : 1.0;
      positions.push(c.x + cos * rx, c.y, c.z + sin * rz * zScale);
    }
  }

  for (let i = 0; i < spineSamples; i++) {
    const r0 = i * radialSegments;
    const r1 = (i + 1) * radialSegments;
    for (let j = 0; j < radialSegments; j++) {
      const jNext = (j + 1) % radialSegments;
      indices.push(r0 + j, r1 + jNext, r1 + j, r0 + j, r0 + jNext, r1 + jNext);
    }
  }

  if (capStart) {
    const cStart = centers[0];
    const startIdx = positions.length / 3;
    positions.push(cStart.x, cStart.y + 0.004, cStart.z);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(startIdx, j, (j + 1) % radialSegments);
    }
  }

  if (capEnd) {
    const cEnd = centers[centers.length - 1];
    const endIdx = positions.length / 3;
    const lastOffset = spineSamples * radialSegments;
    positions.push(cEnd.x, cEnd.y - 0.004, cEnd.z);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(endIdx, lastOffset + ((j + 1) % radialSegments), lastOffset + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(indices), 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an organic tapered tube along any continuous 3D limb/foot/finger centerline
 * using a stable twist-free anatomical frame so curved joints (ankles, wrists, shoulders)
 * bend smoothly without pinches or steps.
 */
function buildOrientedLimbTube(keyFrames, { spineSamples = 32, radialSegments = 24, capStart = true, capEnd = true } = {}) {
  const centers = keyFrames.map((f) => new THREE.Vector3(...f.center));
  const rxList = keyFrames.map((f) => f.rx);
  const rzList = keyFrames.map((f) => f.rz);

  const curve = new THREE.CatmullRomCurve3(centers, false, 'centripetal', 0.45);
  const frames = curve.computeFrenetFrames(spineSamples, false);

  const sampleParam = (arr, t) => {
    const scaled = t * (arr.length - 1);
    const i0 = Math.min(arr.length - 1, Math.floor(scaled));
    const i1 = Math.min(arr.length - 1, i0 + 1);
    const f = scaled - i0;
    const smoothF = f * f * (3 - 2 * f);
    return arr[i0] * (1 - smoothF) + arr[i1] * smoothF;
  };

  const positions = [];
  const indices = [];
  const worldX = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i <= spineSamples; i++) {
    const t = i / spineSamples;
    const c = curve.getPointAt(t);
    const tangent = frames.tangents[i].clone().normalize();
    const rx = sampleParam(rxList, t);
    const rz = sampleParam(rzList, t);

    // Keep lateral width aligned closely to world X so leg-to-foot 90deg forward curve stays twist-free
    const basisZ = new THREE.Vector3().crossVectors(worldX, tangent);
    if (basisZ.lengthSq() < 0.0001) basisZ.set(0, 0, 1);
    else basisZ.normalize();
    const basisX = new THREE.Vector3().crossVectors(tangent, basisZ).normalize();

    for (let j = 0; j < radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const dx = Math.cos(theta) * rx;
      const dz = Math.sin(theta) * rz;
      positions.push(
        c.x + basisX.x * dx + basisZ.x * dz,
        c.y + basisX.y * dx + basisZ.y * dz,
        c.z + basisX.z * dx + basisZ.z * dz
      );
    }
  }

  for (let i = 0; i < spineSamples; i++) {
    const r0 = i * radialSegments;
    const r1 = (i + 1) * radialSegments;
    for (let j = 0; j < radialSegments; j++) {
      const jNext = (j + 1) % radialSegments;
      indices.push(r0 + j, r1 + j, r1 + jNext, r0 + j, r1 + jNext, r0 + jNext);
    }
  }

  if (capStart) {
    const p0 = curve.getPointAt(0);
    const t0 = frames.tangents[0];
    const sIdx = positions.length / 3;
    positions.push(p0.x - t0.x * 0.006, p0.y - t0.y * 0.006, p0.z - t0.z * 0.006);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(sIdx, j, (j + 1) % radialSegments);
    }
  }

  if (capEnd) {
    const p1 = curve.getPointAt(1);
    const t1 = frames.tangents[spineSamples];
    const eIdx = positions.length / 3;
    const lastOffset = spineSamples * radialSegments;
    const tipPush = Math.min(rxList[rxList.length - 1], rzList[rzList.length - 1]) * 0.65;
    positions.push(p1.x + t1.x * tipPush, p1.y + t1.y * tipPush, p1.z + t1.z * tipPush);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(eIdx, lastOffset + ((j + 1) % radialSegments), lastOffset + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(indices), 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smoothly tucks the bottom flared neck skirt of headGeos.skin (y < 0.295) inward
 * so it merges seamlessly into the torso-neck without any collar ridge.
 */
function prepareSeamlessHeadSkin(skinGeo, fullHeadMatrix) {
  const geo = skinGeo.clone().applyMatrix4(fullHeadMatrix);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < 0.295) {
      const t = THREE.MathUtils.clamp((0.295 - y) / 0.036, 0, 1);
      const ease = t * t * (3 - 2 * t);
      const scaleX = THREE.MathUtils.lerp(1.0, 0.72, ease);
      const targetZ = THREE.MathUtils.lerp(z, 0.008 + (z - 0.008) * 0.72, ease);
      pos.setXYZ(i, x * scaleX, y, targetZ);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3-Pass Unified Silhouette + Soft Translucent Human Body Rendering:
 * - renderOrder = 10: Depth Prepass (writes nearest front body depth, culling all internal joint overlaps)
 * - renderOrder = 11: BackSide Inverted-Hull Outer Outline (draws crisp unbroken silhouette outline ONLY on true exterior boundaries!)
 * - renderOrder = 12: Soft Translucent Human Skin Fill (draws once per pixel with zero internal crease/seam lines!)
 */
export function createHumanBodyOutlineMaterials() {
  const depthPrepassMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.0,
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    side: THREE.FrontSide
  });

  const silhouetteOutlineMat = new THREE.ShaderMaterial({
    uniforms: {
      uOutlineColor: { value: new THREE.Color('#6a4431') },
      uOpacity: { value: 0.88 },
      uThicknessScale: { value: 0.0021 }
    },
    vertexShader: `
      uniform float uThicknessScale;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 mvNormal = normalize(normalMatrix * normal);
        float worldOffset = clamp(-mvPos.z * uThicknessScale, 0.0005, 0.0044);
        mvPos.xyz += mvNormal * worldOffset;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uOutlineColor;
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4(uOutlineColor, uOpacity);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.BackSide
  });

  const bodyContourMat = new THREE.ShaderMaterial({
    uniforms: {
      uSkinInner: { value: new THREE.Color('#f0d8c6') },
      uSkinEdge: { value: new THREE.Color('#d8b198') },
      uCenterAlpha: { value: 0.09 },
      uEdgeBoost: { value: 0.24 }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uSkinInner;
      uniform vec3 uSkinEdge;
      uniform float uCenterAlpha;
      uniform float uEdgeBoost;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewPos);
        float ndv = abs(dot(n, v));
        float softEdge = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.8);
        vec3 col = mix(uSkinInner, uSkinEdge, softEdge);
        float alpha = clamp(uCenterAlpha + softEdge * uEdgeBoost, 0.03, 0.36);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    polygonOffset: true,
    polygonOffsetFactor: -0.5,
    polygonOffsetUnits: -0.5,
    side: THREE.FrontSide
  });

  return { depthPrepassMat, silhouetteOutlineMat, bodyContourMat };
}

/**
 * Builds the complete, continuous Human Body Shell wrapped seamlessly around exact bone coordinates:
 * - Face, Eyes, Chin & Head -> Smooth Neck -> Sloping Shoulders -> Chest -> Belly -> Waist -> Hips
 * - Continuous Shoulders -> Upper Arms -> Elbows -> Forearms -> Wrists -> Palms + 5 Fingers
 * - Continuous Hips -> Thighs -> Knees -> Calves -> Ankles -> Heels -> Arches -> Forefeet -> Toes
 * Zero bones rendered inside!
 */
export function buildContinuousHumanBodyGroup({ headGeos, fullHeadMatrix }) {
  const group = new THREE.Group();
  const { depthPrepassMat, silhouetteOutlineMat, bodyContourMat } = createHumanBodyOutlineMaterials();

  const addSeamlessPart = (geo) => {
    if (!geo) return;
    const depthMesh = new THREE.Mesh(geo, depthPrepassMat);
    depthMesh.renderOrder = 10;

    const outlineMesh = new THREE.Mesh(geo, silhouetteOutlineMat);
    outlineMesh.renderOrder = 11;

    const visualMesh = new THREE.Mesh(geo, bodyContourMat);
    visualMesh.renderOrder = 12;

    group.add(depthMesh, outlineMesh, visualMesh);
  };

  // 1. Head, Face, Ears, Nose, Lips & Trimmed Upper Neck
  if (headGeos?.skin) {
    addSeamlessPart(prepareSeamlessHeadSkin(headGeos.skin, fullHeadMatrix));
  }

  // Subtle realistic eyes inside the translucent face sockets
  if (headGeos?.eyes) {
    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: '#334155',
      roughness: 0.16,
      metalness: 0.06,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    const eyeMesh = new THREE.Mesh(headGeos.eyes.clone().applyMatrix4(fullHeadMatrix), eyeMat);
    eyeMesh.renderOrder = 9;
    group.add(eyeMesh);
  }

  // 2. Continuous Neck -> Smooth Sloping Shoulders -> Chest -> Belly -> Waist -> Hips -> Pelvic Saddle
  const torsoGeo = buildSmoothProfileTube(
    [
      { center: [0.0, 0.305, 0.010], rx: 0.056, rz: 0.053 },   // Inside jaw/upper neck
      { center: [0.0, 0.275, 0.008], rx: 0.058, rz: 0.055 },   // Mid neck
      { center: [0.0, 0.244, 0.002], rx: 0.078, rz: 0.064 },   // Trapezius base of neck
      { center: [0.0, 0.210, -0.003], rx: 0.156, rz: 0.084 },  // Smooth sloping clavicle
      { center: [0.0, 0.172, 0.002], rx: 0.175, rz: 0.100 },   // Shoulder contour
      { center: [0.0, 0.132, 0.010], rx: 0.166, rz: 0.112 },   // Upper chest
      { center: [0.0, 0.075, 0.016], rx: 0.156, rz: 0.118 },   // Chest / ribcage
      { center: [0.0, 0.002, 0.018], rx: 0.146, rz: 0.114 },   // Lower chest / upper abdomen
      { center: [0.0, -0.095, 0.016], rx: 0.136, rz: 0.104 },  // Waist
      { center: [0.0, -0.185, 0.014], rx: 0.144, rz: 0.108 },  // Belly / abdomen
      { center: [0.0, -0.265, 0.006], rx: 0.162, rz: 0.108 },  // Upper hips / iliac crest
      { center: [0.0, -0.325, -0.002], rx: 0.168, rz: 0.110 }, // Full hips
      { center: [0.0, -0.375, -0.002], rx: 0.152, rz: 0.096 }, // Lower hips
      { center: [0.0, -0.412, -0.002], rx: 0.058, rz: 0.060 }  // Rounded pelvic floor between thighs
    ],
    { spineSamples: 54, radialSegments: 42, capStart: true, capEnd: true }
  );
  addSeamlessPart(torsoGeo);

  // 3. Continuous Sloping Shoulders -> Arms -> Elbows -> Forearms -> Wrists -> Palms + 5 Fingers,
  //    AND Continuous One-Piece Hips -> Thighs -> Knees -> Calves -> Ankles -> Heels -> Feet -> Toes!
  for (const sign of [1, -1]) {
    const armGeo = buildOrientedLimbTube(
      [
        { center: [sign * 0.132, 0.184, -0.004], rx: 0.044, rz: 0.046 }, // Smooth shoulder root inside torso
        { center: [sign * 0.170, 0.160, -0.006], rx: 0.046, rz: 0.046 }, // Natural rounded deltoid (no horns!)
        { center: [sign * 0.193, 0.045, -0.014], rx: 0.042, rz: 0.043 }, // Bicep / upper arm
        { center: [sign * 0.214, -0.095, -0.015], rx: 0.039, rz: 0.038 }, // Elbow
        { center: [sign * 0.233, -0.205, 0.002], rx: 0.037, rz: 0.035 }, // Forearm
        { center: [sign * 0.251, -0.324, 0.031], rx: 0.028, rz: 0.020 }, // Wrist
        { center: [sign * 0.257, -0.372, 0.046], rx: 0.035, rz: 0.017 }, // Palm center
        { center: [sign * 0.264, -0.420, 0.066], rx: 0.040, rz: 0.015 }, // Knuckles
        { center: [sign * 0.264, -0.432, 0.072], rx: 0.034, rz: 0.012 }  // Smooth palm edge
      ],
      { spineSamples: 36, radialSegments: 24, capStart: true, capEnd: true }
    );
    addSeamlessPart(armGeo);

    const fingerSpecs = [
      // Thumb
      [
        { center: [sign * 0.278, -0.354, 0.048], rx: 0.013, rz: 0.012 },
        { center: [sign * 0.300, -0.378, 0.062], rx: 0.010, rz: 0.010 },
        { center: [sign * 0.316, -0.408, 0.082], rx: 0.0085, rz: 0.0085 }
      ],
      // Index
      [
        { center: [sign * 0.289, -0.412, 0.062], rx: 0.010, rz: 0.0095 },
        { center: [sign * 0.296, -0.442, 0.074], rx: 0.0085, rz: 0.0085 },
        { center: [sign * 0.306, -0.472, 0.095], rx: 0.0072, rz: 0.0072 }
      ],
      // Middle
      [
        { center: [sign * 0.270, -0.416, 0.065], rx: 0.010, rz: 0.0095 },
        { center: [sign * 0.272, -0.448, 0.080], rx: 0.0085, rz: 0.0085 },
        { center: [sign * 0.277, -0.482, 0.104], rx: 0.0072, rz: 0.0072 }
      ],
      // Ring
      [
        { center: [sign * 0.249, -0.414, 0.065], rx: 0.0095, rz: 0.009 },
        { center: [sign * 0.249, -0.445, 0.080], rx: 0.008, rz: 0.008 },
        { center: [sign * 0.250, -0.473, 0.103], rx: 0.0068, rz: 0.0068 }
      ],
      // Pinky
      [
        { center: [sign * 0.232, -0.406, 0.062], rx: 0.009, rz: 0.0085 },
        { center: [sign * 0.228, -0.434, 0.076], rx: 0.0075, rz: 0.0075 },
        { center: [sign * 0.224, -0.459, 0.093], rx: 0.0065, rz: 0.0065 }
      ]
    ];
    for (const spec of fingerSpecs) {
      addSeamlessPart(buildOrientedLimbTube(spec, { spineSamples: 12, radialSegments: 14, capStart: true, capEnd: true }));
    }

    // One single continuous spline from Hip -> Thigh -> Knee -> Calf -> Ankle -> Heel/Arch -> Foot -> Toes!
    const legFootGeo = buildOrientedLimbTube(
      [
        { center: [sign * 0.094, -0.295, 0.006], rx: 0.070, rz: 0.074 },  // Hip root inside pelvis
        { center: [sign * 0.096, -0.375, 0.010], rx: 0.072, rz: 0.075 },  // Upper thigh
        { center: [sign * 0.091, -0.540, 0.015], rx: 0.061, rz: 0.064 },  // Mid thigh
        { center: [sign * 0.081, -0.742, -0.010], rx: 0.049, rz: 0.051 }, // Knee
        { center: [sign * 0.091, -0.855, -0.023], rx: 0.052, rz: 0.054 }, // Calf
        { center: [sign * 0.093, -0.970, -0.023], rx: 0.041, rz: 0.043 }, // Lower shin
        { center: [sign * 0.084, -1.072, -0.022], rx: 0.036, rz: 0.038 }, // Ankle
        { center: [sign * 0.086, -1.114, -0.006], rx: 0.037, rz: 0.034 }, // Smooth ankle-to-instep bend
        { center: [sign * 0.096, -1.126, 0.048], rx: 0.042, rz: 0.023 },  // Midfoot arch
        { center: [sign * 0.103, -1.136, 0.105], rx: 0.044, rz: 0.018 },  // Forefoot / ball
        { center: [sign * 0.104, -1.140, 0.146], rx: 0.035, rz: 0.014 }   // Rounded toes tip
      ],
      { spineSamples: 56, radialSegments: 26, capStart: true, capEnd: true }
    );
    addSeamlessPart(legFootGeo);

    // Smooth rounded heel contour tucked gently behind the ankle bend
    const heelGeo = buildOrientedLimbTube(
      [
        { center: [sign * 0.082, -1.092, -0.026], rx: 0.033, rz: 0.028 },
        { center: [sign * 0.082, -1.124, -0.052], rx: 0.033, rz: 0.024 },
        { center: [sign * 0.088, -1.128, -0.010], rx: 0.037, rz: 0.022 }
      ],
      { spineSamples: 12, radialSegments: 18, capStart: true, capEnd: true }
    );
    addSeamlessPart(heelGeo);
  }

  return { group, bodyContourMat, silhouetteOutlineMat };
}
