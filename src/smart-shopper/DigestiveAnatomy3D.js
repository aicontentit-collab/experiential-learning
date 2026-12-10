import * as THREE from 'three';
import {
  buildDigestiveSystemGeometries,
  buildHandBones,
  buildTorsoSkeletonParts,
  decodeGeometry,
  makeCmMatrix,
  makeCmToViewerMatrix
} from './anatomyGeometry.js';

function createTissueMaterial(colorHex, { opacity = 1.0, roughness = 0.44, clearcoat = 0.22, emissiveScale = 0.22 } = {}) {
  const col = new THREE.Color(colorHex);
  const translucent = opacity < 0.99;
  return new THREE.MeshPhysicalMaterial({
    color: col,
    emissive: col.clone().multiplyScalar(emissiveScale),
    emissiveIntensity: 0.14,
    roughness,
    metalness: 0.03,
    clearcoat,
    clearcoatRoughness: 0.36,
    transparent: translucent,
    opacity,
    depthWrite: !translucent,
    side: THREE.DoubleSide
  });
}

function createBoneMaterial(colorHex, { opacity = 1.0 } = {}) {
  const translucent = opacity < 0.99;
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.54,
    metalness: 0.05,
    transparent: translucent,
    opacity,
    depthWrite: !translucent,
    side: THREE.DoubleSide
  });
}

/**
 * Ultra-subtle translucent human body silhouette veil with gentle Fresnel rim edge.
 * Barely opaque across the center (~2-3%) so digestive organs & bones stay razor-sharp,
 * while forming a matching thin outer human contour layer around head, torso, arms & thighs.
 */
function createWarmSkinShellMaterial(opacity = 0.14) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSkinInner: { value: new THREE.Color('#edd3c0') },
      uSkinRim: { value: new THREE.Color('#f7e6d9') },
      uOpacity: { value: opacity }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uSkinInner;
      uniform vec3 uSkinRim;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewPos);
        float ndotv = abs(dot(n, v));
        float rim = pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.9);
        vec3 col = mix(uSkinInner, uSkinRim, smoothstep(0.25, 0.90, rim));
        float alpha = clamp(uOpacity * (0.18 + 1.35 * rim), 0.02, 0.24);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.FrontSide
  });
}

function buildVeilTube(pts, radii, samples = 24, radSegs = 16, binormalScale = 0.9) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, samples, 1, radSegs, false);
  const posAttr = geo.attributes.position;
  const frames = curve.computeFrenetFrames(samples, false);
  const vTmp = new THREE.Vector3();
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const center = curve.getPointAt(t);
    const f = t * (radii.length - 1);
    const i0 = Math.min(radii.length - 2, Math.floor(f));
    const r = THREE.MathUtils.lerp(radii[i0], radii[i0 + 1], f - i0);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    for (let j = 0; j <= radSegs; j++) {
      const theta = (j / radSegs) * Math.PI * 2;
      vTmp.copy(center).addScaledVector(n, -Math.cos(theta) * r).addScaledVector(b, Math.sin(theta) * r * binormalScale);
      posAttr.setXYZ(i * (radSegs + 1) + j, vTmp.x, vTmp.y, vTmp.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Real Medical-Grade 3D Digestive System & Skeleton (head down to knees):
 * - Extracted strictly for Digestive System + supportive skeleton (no muscles)
 * - Rich deeper anatomical colors for clear visual contrast on light backdrop
 * - Slow step-by-step animated digestion (food bolus -> stomach chyme -> bile/enzyme
 *   secretion -> small intestine nutrient absorption -> large intestine fibre transit)
 */
export class DigestiveAnatomy3D {
  constructor() {
    this.group = new THREE.Group();
    this.modelRoot = new THREE.Group();
    this.modelRoot.scale.setScalar(4.15);
    this.modelRoot.position.set(0, 0.56, 0);
    this.group.add(this.modelRoot);

    this.interactables = [];
    this.organMaterials = [[], [], [], [], [], [], []];
    this.nutrientOrbs = [];
    this.bileOrbs = [];
    this.enzymeOrbs = [];
    this.activeNutrientColor = '#10b981';
    this.activeOrganIdx = -1;
    this.callouts = this._defaultCallouts();
    this.digestSpline = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.9, 0.55),
      new THREE.Vector3(0, 1.6, 0.12),
      new THREE.Vector3(0.02, 0.85, 0.14),
      new THREE.Vector3(0.22, 0.45, 0.25),
      new THREE.Vector3(-0.20, 0.12, 0.20),
      new THREE.Vector3(0.10, -0.25, 0.26),
      new THREE.Vector3(-0.28, -0.35, 0.22),
      new THREE.Vector3(0.02, -0.10, 0.30),
      new THREE.Vector3(0.32, -0.38, 0.18),
      new THREE.Vector3(0.0, -0.82, 0.08)
    ]);
    this.bileSpline = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.20, 0.26, 0.34),
      new THREE.Vector3(-0.22, 0.14, 0.22)
    ]);
    this.enzymeSpline = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.14, 0.16, 0.24),
      new THREE.Vector3(-0.20, 0.14, 0.22)
    ]);

    this._buildDigestionStream();
    this._loadRealAnatomy();
  }

  _defaultCallouts() {
    return [
      { label: 'Oral Cavity', side: 'left', organIdx: 0, pos: new THREE.Vector3(0.0, 1.88, 0.55), labelX: -1.16, labelY: 2.04 },
      { label: 'Salivary Glands', side: 'right', organIdx: 0, pos: new THREE.Vector3(0.20, 1.96, 0.36), labelX: 1.08, labelY: 2.26 },
      { label: 'Pharynx', side: 'right', organIdx: 1, pos: new THREE.Vector3(0.02, 1.68, 0.16), labelX: 1.08, labelY: 1.72 },
      { label: 'Esophagus', side: 'right', organIdx: 1, pos: new THREE.Vector3(0.02, 1.08, 0.14), labelX: 1.12, labelY: 1.14 },
      { label: 'Liver', side: 'left', organIdx: 3, pos: new THREE.Vector3(-0.26, 0.52, 0.28), labelX: -1.26, labelY: 0.66 },
      { label: 'Gallbladder', side: 'left', organIdx: 3, pos: new THREE.Vector3(-0.20, 0.26, 0.34), labelX: -1.26, labelY: 0.22 },
      { label: 'Stomach', side: 'right', organIdx: 2, pos: new THREE.Vector3(0.22, 0.44, 0.30), labelX: 1.24, labelY: 0.56 },
      { label: 'Duodenum', side: 'left', organIdx: 2, pos: new THREE.Vector3(-0.22, 0.14, 0.22), labelX: -1.26, labelY: -0.14 },
      { label: 'Pancreas', side: 'right', organIdx: 4, pos: new THREE.Vector3(0.14, 0.16, 0.24), labelX: 1.24, labelY: 0.08 },
      { label: 'Small Intestine', side: 'left', organIdx: 5, pos: new THREE.Vector3(-0.08, -0.28, 0.32), labelX: -1.24, labelY: -0.60 },
      { label: 'Large Intestine', side: 'right', organIdx: 6, pos: new THREE.Vector3(0.32, -0.34, 0.22), labelX: 1.24, labelY: -0.46 },
      { label: 'Appendix', side: 'left', organIdx: 6, pos: new THREE.Vector3(-0.30, -0.66, 0.22), labelX: -1.20, labelY: -1.04 },
      { label: 'Rectum', side: 'left', organIdx: 6, pos: new THREE.Vector3(0.0, -0.76, 0.10), labelX: -1.02, labelY: -1.40 },
      { label: 'Anus', side: 'right', organIdx: 6, pos: new THREE.Vector3(0.0, -0.90, 0.06), labelX: 0.96, labelY: -1.46 }
    ];
  }

  _buildDigestionStream() {
    // Primary prominent Food Bite -> Bolus -> Chyme -> Residue tracer
    const mainMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
    this.bolusMesh = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 14), mainMat);
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.bolusHalo = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), haloMat);
    this.bolusMesh.renderOrder = 5;
    this.bolusHalo.renderOrder = 4;
    this.group.add(this.bolusMesh, this.bolusHalo);

    // Gentle trailing digested nutrient beads slowly moving through the whole GI tract
    for (let i = 0; i < 10; i++) {
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 12, 10),
        new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.88 })
      );
      orb.renderOrder = 5;
      this.group.add(orb);
      this.nutrientOrbs.push({ mesh: orb, offset: i / 10 });
    }

    // Green bile droplets trickling from Gallbladder -> Duodenum, Golden enzyme droplets from Pancreas -> Duodenum
    for (let i = 0; i < 3; i++) {
      const bile = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#22c55e' })
      );
      bile.renderOrder = 5;
      this.group.add(bile);
      this.bileOrbs.push({ mesh: bile, offset: i / 3 });

      const enz = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#facc15' })
      );
      enz.renderOrder = 5;
      this.group.add(enz);
      this.enzymeOrbs.push({ mesh: enz, offset: i / 3 });
    }
  }

  async _loadRealAnatomy() {
    const base = import.meta.env.BASE_URL || '/';
    const url = (p) => `${base}${p.startsWith('/') ? p.slice(1) : p}`;

    try {
      const [bodyMeta, bodyBuf, headMeta, headBuf, extraMeta, extraBuf] = await Promise.all([
        fetch(url('anatomy/digestive-body.json')).then((r) => r.json()),
        fetch(url('anatomy/digestive-body.bin')).then((r) => r.arrayBuffer()),
        fetch(url('anatomy/digestive-head.json')).then((r) => r.json()),
        fetch(url('anatomy/digestive-head.bin')).then((r) => r.arrayBuffer()),
        fetch(url('anatomy/digestive-extra.json')).then((r) => r.json()),
        fetch(url('anatomy/digestive-extra.bin')).then((r) => r.arrayBuffer())
      ]);

      const bodyGeos = decodeGeometry(bodyMeta, bodyBuf);
      const headGeos = decodeGeometry(headMeta, headBuf);
      const extraGeos = decodeGeometry(extraMeta, extraBuf);

      const cmToViewer = makeCmToViewerMatrix();
      const headCmMatrix = makeCmMatrix(headMeta.headSourceFrame);
      const fullHeadMatrix = cmToViewer.clone().multiply(headCmMatrix);

      const torsoEntry = bodyMeta.meshes.find((m) => m.name === 'torso_skel');
      const torsoParts = buildTorsoSkeletonParts(bodyGeos.torso_skel, torsoEntry.sourceFrame, cmToViewer);
      const handBones = buildHandBones(headGeos, headMeta.handSourceFrames, cmToViewer);
      const digGeos = buildDigestiveSystemGeometries({ bodyMeta, bodyGeos, extraMeta, extraGeos, cmToViewer });

      const addOrgan = (organIdx, organId, geo, colorHex, opts = {}) => {
        if (!geo) return null;
        const mat = createTissueMaterial(colorHex, { roughness: 0.36, emissiveScale: 0.16, ...opts });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.renderOrder = 1;
        mesh.userData = { organIdx, organId };
        this.modelRoot.add(mesh);
        this.interactables.push(mesh);
        this.organMaterials[organIdx].push(mat);
        return mesh;
      };

      // 1. Deeper, High-Contrast Anatomical Digestive Organs (stages 0..6)
      const mMouth = addOrgan(0, 'mouth', digGeos.dig_salivary_pharynx, '#c94f4d', { clearcoat: 0.25 });
      const mEsoph = addOrgan(1, 'esophagus', digGeos.dig_esophagus, '#b5423e');
      const mStomach = addOrgan(2, 'stomach', digGeos.dig_stomach, '#bf473b', { clearcoat: 0.30 });
      const mLiverR = addOrgan(3, 'liver', digGeos.dig_liver_right, '#781d18', { clearcoat: 0.24 });
      const mLiverL = addOrgan(3, 'liver', digGeos.dig_liver_left, '#86251f', { clearcoat: 0.24 });
      const mGall = addOrgan(3, 'liver', digGeos.dig_gallbladder_biliary, '#117332', { clearcoat: 0.38 });
      const mPanc = addOrgan(4, 'pancreas', digGeos.dig_pancreas, '#c98a22', { roughness: 0.45, clearcoat: 0.14 });
      const mDuo = addOrgan(2, 'stomach', digGeos.dig_duodenum, '#c75d4b');
      const mJej = addOrgan(5, 'smallIntestine', digGeos.dig_jejunum, '#ba5242');
      const mIle = addOrgan(5, 'smallIntestine', digGeos.dig_ileum, '#ad4839');
      const mCecum = addOrgan(6, 'largeIntestine', digGeos.dig_cecum_ascending, '#994537');
      const mTrans = addOrgan(6, 'largeIntestine', digGeos.dig_transverse_colon, '#a14c3d');
      const mRectum = addOrgan(6, 'largeIntestine', digGeos.dig_descending_sigmoid_rectum, '#85382c');

      // 2. Real Human Skeleton ONLY down to the Knees (no muscles, no lower shins/feet)
      const addBone = (geo, colorHex, opacity = 0.88, matrix = null) => {
        if (!geo) return;
        const g = matrix ? geo.clone().applyMatrix4(matrix) : geo;
        const mesh = new THREE.Mesh(g, createBoneMaterial(colorHex, { opacity }));
        mesh.renderOrder = 2;
        this.modelRoot.add(mesh);
      };

      // Cranium, mandible & ribcage kept softly translucent so dark digestive organs stand out clearly!
      addBone(headGeos.cranium, '#ddd2be', 0.24, fullHeadMatrix);
      addBone(headGeos.jaw, '#dad0bc', 0.24, fullHeadMatrix);
      addBone(torsoParts.skel_ribcage, '#dcd1bd', 0.22);

      // Eyes from real head anatomy
      if (headGeos.eyes) {
        const eyeGeo = headGeos.eyes.clone().applyMatrix4(fullHeadMatrix);
        const eyeMesh = new THREE.Mesh(
          eyeGeo,
          new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.14, metalness: 0.08 })
        );
        eyeMesh.renderOrder = 2;
        this.modelRoot.add(eyeMesh);
      }

      // Spine, shoulder girdle, pelvis, arms, 5-finger hands & upper thigh femurs (stopping at knees!)
      addBone(torsoParts.spine_thoracic, '#d9ceba', 0.88);
      addBone(torsoParts.spine_lumbar, '#d5cab5', 0.88);
      addBone(torsoParts.spine_sacrum, '#d0c4af', 0.88);
      addBone(torsoParts.skel_shoulder, '#d8cdb9', 0.82);
      addBone(torsoParts.skel_pelvis, '#d4c8b3', 0.78);
      addBone(handBones.hand_bones_L, '#ddd3c0', 0.94);
      addBone(handBones.hand_bones_R, '#ddd3c0', 0.94);

      const upperBodyAndThighBones = [
        'cervical_skel',
        'arm_humerus_L',
        'arm_forearm_L',
        'arm_humerus_R',
        'arm_forearm_R',
        'leg_femur_L',
        'leg_femur_R'
      ];
      for (const bName of upperBodyAndThighBones) {
        const entry = bodyMeta.meshes.find((m) => m.name === bName);
        if (entry && bodyGeos[bName]) {
          addBone(bodyGeos[bName], '#d8cdb8', 0.90, cmToViewer.clone().multiply(makeCmMatrix(entry.sourceFrame)));
        }
      }

      // Match head face veil & smooth outer human-body layer down to the knees (very low transparency, zero muscle lines!)
      const veilMat = createWarmSkinShellMaterial(0.14);
      if (headGeos.skin) {
        const headSkin = new THREE.Mesh(headGeos.skin.clone().applyMatrix4(fullHeadMatrix), veilMat);
        headSkin.renderOrder = 3;
        this.modelRoot.add(headSkin);
      }
      this._buildBodyVeilLayer(veilMat);

      // Snap callout pins and nutrient particle path directly to loaded organ bounding boxes!
      this._snapCalloutsAndStream({
        mMouth,
        mEsoph,
        mStomach,
        mLiverR,
        mGall,
        mPanc,
        mDuo,
        mJej,
        mIle,
        mCecum,
        mTrans,
        mRectum
      });
    } catch (err) {
      console.error('Failed to load digestive anatomy meshes:', err);
    }
  }

  _buildBodyVeilLayer(veilMat) {
    // Smooth neck & torso contour matching exact BodyParts3D skeleton bounds
    const torsoPts = [
      new THREE.Vector2(0.01, -1.04),
      new THREE.Vector2(0.62, -1.00),
      new THREE.Vector2(0.75, -0.68),
      new THREE.Vector2(0.64, -0.04),
      new THREE.Vector2(0.73, 0.72),
      new THREE.Vector2(0.84, 1.24),
      new THREE.Vector2(0.38, 1.48),
      new THREE.Vector2(0.25, 1.66),
      new THREE.Vector2(0.23, 1.98),
      new THREE.Vector2(0.01, 2.00)
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoPts, 36);
    torsoGeo.scale(1.0, 1.0, 0.62);
    const torsoVeil = new THREE.Mesh(torsoGeo, veilMat);
    torsoVeil.position.set(0, 0, 0.06);
    torsoVeil.renderOrder = 3;
    this.group.add(torsoVeil);

    // Smooth arms -> hands & thighs -> knees outer silhouette layers (no striated muscle texture)
    [-1, 1].forEach((s) => {
      const armGeo = buildVeilTube(
        [
          [s * 0.76, 1.28, -0.02],
          [s * 0.87, 0.72, -0.02],
          [s * 0.95, 0.14, 0.01],
          [s * 1.04, -0.34, 0.04],
          [s * 1.08, -0.82, 0.08],
          [s * 1.12, -1.32, 0.11],
          [s * 1.13, -1.52, 0.12]
        ],
        [0.21, 0.185, 0.155, 0.14, 0.105, 0.13, 0.055],
        28,
        16,
        0.82
      );
      const armVeil = new THREE.Mesh(armGeo, veilMat);
      armVeil.renderOrder = 3;
      this.group.add(armVeil);

      const thighGeo = buildVeilTube(
        [
          [s * 0.41, -0.84, 0.01],
          [s * 0.39, -1.68, 0.02],
          [s * 0.36, -2.56, 0.01]
        ],
        [0.34, 0.28, 0.22],
        22,
        16,
        0.92
      );
      const thighVeil = new THREE.Mesh(thighGeo, veilMat);
      thighVeil.renderOrder = 3;
      this.group.add(thighVeil);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), veilMat);
      kneeCap.scale.set(0.95, 0.68, 0.90);
      kneeCap.position.set(s * 0.36, -2.56, 0.01);
      kneeCap.renderOrder = 3;
      this.group.add(kneeCap);
    });
  }

  _snapCalloutsAndStream(refs) {
    this.group.updateMatrixWorld(true);
    const invGroup = this.group.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    const tmp = new THREE.Vector3();

    const getCenterLocal = (mesh, rx = 0.5, ry = 0.5, rz = 0.7) => {
      if (!mesh) return null;
      box.setFromObject(mesh);
      tmp.set(
        THREE.MathUtils.lerp(box.min.x, box.max.x, rx),
        THREE.MathUtils.lerp(box.min.y, box.max.y, ry),
        THREE.MathUtils.lerp(box.min.z, box.max.z, rz)
      );
      return tmp.applyMatrix4(invGroup).clone();
    };

    const oralPt = getCenterLocal(refs.mMouth, 0.50, 0.62, 0.90);
    const salPt = getCenterLocal(refs.mMouth, 0.88, 0.74, 0.45);
    const pharPt = getCenterLocal(refs.mMouth, 0.50, 0.16, 0.35);
    const esophPt = getCenterLocal(refs.mEsoph, 0.50, 0.58, 0.65);
    const liverPt = getCenterLocal(refs.mLiverR, 0.38, 0.55, 0.75);
    const gallPt = getCenterLocal(refs.mGall, 0.35, 0.35, 0.80);
    const stomPt = getCenterLocal(refs.mStomach, 0.60, 0.52, 0.75);
    const duoPt = getCenterLocal(refs.mDuo, 0.35, 0.55, 0.75);
    const pancPt = getCenterLocal(refs.mPanc, 0.62, 0.55, 0.72);
    const smallPt = getCenterLocal(refs.mJej, 0.42, 0.42, 0.80);
    const ilePt = getCenterLocal(refs.mIle, 0.50, 0.50, 0.75);
    const largePt = getCenterLocal(refs.mRectum, 0.84, 0.68, 0.65);
    const transPt = getCenterLocal(refs.mTrans, 0.50, 0.52, 0.82);
    const appPt = getCenterLocal(refs.mCecum, 0.36, 0.12, 0.65);
    const rectPt = getCenterLocal(refs.mRectum, 0.25, 0.18, 0.45);
    const anusPt = getCenterLocal(refs.mRectum, 0.25, 0.04, 0.45);

    const anchorMap = {
      'Oral Cavity': oralPt,
      'Salivary Glands': salPt,
      Pharynx: pharPt,
      Esophagus: esophPt,
      Liver: liverPt,
      Gallbladder: gallPt,
      Stomach: stomPt,
      Duodenum: duoPt,
      Pancreas: pancPt,
      'Small Intestine': smallPt,
      'Large Intestine': largePt,
      Appendix: appPt,
      Rectum: rectPt,
      Anus: anusPt
    };

    const yOffsets = {
      'Salivary Glands': 0.16,
      Liver: 0.34,
      Gallbladder: 0.08,
      Duodenum: -0.22,
      'Small Intestine': -0.34,
      Appendix: -0.32,
      Rectum: -0.58,
      Anus: -0.20
    };
    this.callouts.forEach((c) => {
      const snapped = anchorMap[c.label];
      if (snapped) {
        c.pos.copy(snapped);
        c.labelY = snapped.y + (yOffsets[c.label] || 0);
      }
    });

    const streamPts = [oralPt, pharPt, esophPt, stomPt, duoPt, smallPt, ilePt, appPt, transPt, largePt, rectPt, anusPt].filter(
      Boolean
    );
    if (streamPts.length >= 4) {
      this.digestSpline = new THREE.CatmullRomCurve3(streamPts);
    }
    if (gallPt && duoPt) {
      this.bileSpline = new THREE.CatmullRomCurve3([
        gallPt.clone(),
        gallPt.clone().lerp(duoPt, 0.5).add(new THREE.Vector3(0.02, 0.04, 0.02)),
        duoPt.clone()
      ]);
    }
    if (pancPt && duoPt) {
      this.enzymeSpline = new THREE.CatmullRomCurve3([pancPt.clone(), duoPt.clone()]);
    }
  }

  getProjectedCallouts(camera, viewportW, viewportH) {
    this.group.updateMatrixWorld();
    const results = [];
    this.callouts.forEach((c) => {
      const worldAnchor = c.pos.clone().applyMatrix4(this.group.matrixWorld);
      const worldLabel = new THREE.Vector3(c.labelX, c.labelY, c.pos.z).applyMatrix4(this.group.matrixWorld);

      const pA = worldAnchor.project(camera);
      const pL = worldLabel.project(camera);

      results.push({
        label: c.label,
        side: c.side,
        organIdx: c.organIdx,
        ax: (pA.x * 0.5 + 0.5) * viewportW,
        ay: (-pA.y * 0.5 + 0.5) * viewportH,
        lx: (pL.x * 0.5 + 0.5) * viewportW,
        ly: (-pL.y * 0.5 + 0.5) * viewportH
      });
    });
    return results;
  }

  setHighlight(colorHex, organIdx = -1) {
    this.activeOrganIdx = organIdx;
    this.activeNutrientColor = colorHex;
    this.nutrientOrbs.forEach((o) => o.mesh.material.color.set(colorHex));
  }

  update(elapsed) {
    // Slow ~28s educational step-by-step digestion journey across every organ!
    const tMain = (elapsed * 0.036) % 1;
    let stageOrganIdx = 0;

    if (this.bolusMesh && this.bolusHalo) {
      const p = this.digestSpline.getPointAt(tMain);
      this.bolusMesh.position.copy(p);
      this.bolusHalo.position.copy(p);

      // Transform food bolus color & size naturally through digestion stages
      let colHex = '#fbbf24'; // Solid chewed food bite
      let bolusScale = 1.0 + 0.14 * Math.sin(elapsed * 4.5);
      if (tMain < 0.12) {
        stageOrganIdx = 0; // Mouth & Salivary Glands (chewing)
        colHex = '#fbbf24';
        bolusScale = 1.12 + 0.16 * Math.sin(elapsed * 6);
      } else if (tMain < 0.25) {
        stageOrganIdx = 1; // Esophagus peristalsis
        colHex = '#f59e0b';
        bolusScale = 0.92;
      } else if (tMain < 0.42) {
        stageOrganIdx = 2; // Stomach acid churning -> chyme
        colHex = '#f97316';
        bolusScale = 1.05 + 0.22 * Math.sin(elapsed * 5);
      } else if (tMain < 0.52) {
        stageOrganIdx = 3; // Duodenum receiving Liver Bile & Pancreatic Enzymes
        colHex = '#eab308';
        bolusScale = 0.85;
      } else if (tMain < 0.78) {
        stageOrganIdx = 5; // Small Intestine nutrient breakdown & absorption
        colHex = this.activeNutrientColor || '#10b981';
        bolusScale = 0.72 + 0.12 * Math.sin(elapsed * 4);
      } else {
        stageOrganIdx = 6; // Large Intestine water & fibre -> rectum
        colHex = '#785a3a';
        bolusScale = 0.65;
      }

      this.bolusMesh.material.color.set(colHex);
      this.bolusHalo.material.color.set(colHex);
      this.bolusMesh.scale.setScalar(bolusScale);
      this.bolusHalo.scale.setScalar(bolusScale * (1.1 + 0.18 * Math.sin(elapsed * 4)));
    }

    // Gentle trailing nutrient beads slowly moving along GI tract
    this.nutrientOrbs.forEach((o) => {
      const t = (o.offset + elapsed * 0.036) % 1;
      const pos = this.digestSpline.getPointAt(t);
      o.mesh.position.copy(pos);
      const pulse = 0.75 + 0.22 * Math.sin(elapsed * 3.5 + o.offset * 10);
      o.mesh.scale.setScalar(pulse);
    });

    // Slow Bile & Pancreatic Enzyme secretions dripping into Duodenum
    this.bileOrbs.forEach((b) => {
      const t = (b.offset + elapsed * 0.16) % 1;
      b.mesh.position.copy(this.bileSpline.getPointAt(t));
    });
    this.enzymeOrbs.forEach((e) => {
      const t = (e.offset + elapsed * 0.14) % 1;
      e.mesh.position.copy(this.enzymeSpline.getPointAt(t));
    });

    // When inspecting All Nutrients (-1), gently illuminate the organ currently digesting the bolus!
    this.organMaterials.forEach((mats, idx) => {
      const isSelected = this.activeOrganIdx === idx;
      const isActiveBolusStage =
        this.activeOrganIdx === -1 &&
        (idx === stageOrganIdx || (stageOrganIdx === 3 && idx === 4));

      mats.forEach((mat) => {
        if (!mat || !('emissiveIntensity' in mat)) return;
        if (isSelected) {
          mat.emissiveIntensity = 0.48 + 0.22 * Math.sin(elapsed * 4.5);
        } else if (isActiveBolusStage) {
          mat.emissiveIntensity = 0.28 + 0.12 * Math.sin(elapsed * 4.0);
        } else {
          mat.emissiveIntensity = 0.04;
        }
      });
    });
  }
}
