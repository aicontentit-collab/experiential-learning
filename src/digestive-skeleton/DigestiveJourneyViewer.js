import * as THREE from 'three';
import { createStudioEnvironment } from '../three/StudioEnvironment.js';
import { createFoodMeshModels } from '../digestive-process/foodMeshModels.js';
import {
  ESOPHAGUS_CENTERLINE,
  FOOD_OPTIONS,
  JAW_PIVOT,
  ORGAN_CALLOUTS,
  buildDigestiveSystemGeometries,
  buildHandBones,
  buildTorsoSkeletonParts,
  decodeGeometry,
  makeCmMatrix,
  makeCmToViewerMatrix
} from './digestiveData.js';

function createOrganMat(colorHex, opacity = 1.0) {
  const translucent = opacity < 0.99;
  const col = new THREE.Color(colorHex);
  return new THREE.MeshPhysicalMaterial({
    color: col,
    emissive: col.clone().multiplyScalar(0.14),
    emissiveIntensity: 0.08,
    roughness: 0.40,
    metalness: 0.02,
    clearcoat: 0.24,
    clearcoatRoughness: 0.32,
    transparent: translucent,
    opacity,
    depthWrite: !translucent,
    side: THREE.DoubleSide
  });
}

function createOrganRimHighlightMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#fde047') } },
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
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float ndv = abs(dot(normalize(vNormal), normalize(vViewPos)));
        // Tight outer silhouette rim so the center keeps rich reddish organ color!
        float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 4.0);
        gl_FragColor = vec4(uColor, clamp(rim * 1.05, 0.0, 0.90));
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.FrontSide
  });
}

function createBoneMat(colorHex, opacity = 0.88) {
  const translucent = opacity < 0.99;
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.56,
    metalness: 0.04,
    transparent: translucent,
    opacity,
    depthWrite: !translucent,
    side: THREE.DoubleSide
  });
}

export class DigestiveJourneyViewer {
  constructor({ container, onProgress, onStageTick }) {
    this.container = container;
    this.onProgress = onProgress;
    this.onStageTick = onStageTick;

    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.01, 20);
    this._updateCameraOffset();
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    // Bright daylight studio environment + transparent canvas backdrop matching the new 3D view
    const studio = createStudioEnvironment(this.renderer, this.scene);
    studio.shadowFloor.position.set(0, -1.16, 0);

    this.root = new THREE.Group();
    this.stageFxGroup = new THREE.Group();
    this.scene.add(this.root, this.stageFxGroup);

    // Camera state
    this.yaw = 0.16;
    this.pitch = 0.04;
    this.distance = 1.12;
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;
    this.targetDistance = this.distance;
    this.pivot = new THREE.Vector3(0, 0.04, 0.02);
    this.targetPivot = this.pivot.clone();

    // Drag & zoom interaction state
    this.isDragging = false;
    this.isPanning = false;
    this.lastPt = { x: 0, y: 0 };

    // Simulation state
    this.stageId = 'overview';
    this.food = FOOD_OPTIONS[0];
    this.ghostBones = true;
    this.stageTime = 0;

    // Organ & Bone mesh references
    this.organRefs = {};
    this.boneRefs = {};
    this.jawPivotGroup = null;
    this.headFaceVeil = null;
    this.rimMat = createOrganRimHighlightMat();
    this.rimGroup = new THREE.Group();
    this.scene.add(this.rimGroup);

    // Animated stage particle pools
    this.esophagusCurve = new THREE.CatmullRomCurve3(ESOPHAGUS_CENTERLINE.map((p) => new THREE.Vector3(...p)));
    this.colonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.082, -0.255, 0.042), // Cecum
      new THREE.Vector3(-0.082, -0.135, 0.042), // Ascending
      new THREE.Vector3(0.0, -0.112, 0.09),     // Transverse arch
      new THREE.Vector3(0.082, -0.135, 0.042),  // Splenic flexure
      new THREE.Vector3(0.08, -0.245, 0.032),   // Descending / Sigmoid
      new THREE.Vector3(0.0, -0.315, -0.015)    // Rectum
    ]);

    this._buildStageFxPools();
    this._bindEvents();

    this.prevTime = performance.now();
    this.rafId = requestAnimationFrame(() => this._animate());
    void this._loadModels();
  }

  _buildStageFxPools() {
    // 1. Mouth: 5 distinct 3D food models + 16 matching crumbling particles + 16 amylase saliva drops
    this.fxMouth = new THREE.Group();
    this.mouthFoodHolder = new THREE.Group();
    this.foodModels = createFoodMeshModels();
    Object.entries(this.foodModels).forEach(([id, group]) => {
      group.visible = id === this.food.id;
      this.mouthFoodHolder.add(group);
    });
    this.fxMouth.add(this.mouthFoodHolder);

    this.mouthCrumbs = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.0027, 0),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? this.food.crumbColor : this.food.biteColor,
          roughness: 0.5
        })
      );
      this.fxMouth.add(m);
      this.mouthCrumbs.push({ mesh: m, seed: i * 1.37, alt: i % 2 === 1 });
    }
    this.salivaDrops = [];
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(0.0022, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.88 })
      );
      this.fxMouth.add(s);
      this.salivaDrops.push({ mesh: s, side: i % 2 === 0 ? 1 : -1, sub: i % 4 >= 2, phase: (i / 16) % 1 });
    }

    // 2. Esophagus: STRICTLY lumen-sized bolus (rx <= 0.0040, rz <= 0.0029) + peristaltic squeeze ring!
    this.fxEsophagus = new THREE.Group();
    this.esoBolus = new THREE.Mesh(
      new THREE.SphereGeometry(0.0042, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.4, emissive: '#b45309', emissiveIntensity: 0.32 })
    );
    this.esoBolus.scale.set(0.95, 1.35, 0.72);
    this.esoRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.0094, 0.0022, 10, 24),
      new THREE.MeshBasicMaterial({ color: '#e11d48', transparent: true, opacity: 0.90 })
    );
    this.esoRing.scale.set(1.0, 0.78, 1.0);
    this.esoRelaxHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.0112, 0.0014, 8, 22),
      new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.72 })
    );
    this.fxEsophagus.add(this.esoBolus, this.esoRing, this.esoRelaxHalo);

    // 3. Stomach: Clearly visible emerald-lime HCl Acid Pool + churning chunks + fizzing bubbles
    this.fxStomach = new THREE.Group();
    this.acidPool = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 22, 16),
      new THREE.MeshBasicMaterial({
        color: '#4dc928',
        transparent: true,
        opacity: 0.86,
        depthWrite: true
      })
    );
    this.acidPool.scale.set(1.42, 0.62, 0.96);
    this.acidPool.rotation.z = -0.34;
    this.acidPool.position.set(0.048, -0.052, 0.062);
    this.fxStomach.add(this.acidPool);

    this.stomachChunks = [];
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Mesh(
        new THREE.SphereGeometry(0.0040, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45 })
      );
      this.fxStomach.add(c);
      this.stomachChunks.push({ mesh: c, phase: (i / 12) * Math.PI * 2, ring: 0.008 + (i % 3) * 0.006 });
    }
    this.acidBubbles = [];
    for (let i = 0; i < 22; i++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.0020, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#bef264', transparent: true, opacity: 0.92 })
      );
      this.fxStomach.add(b);
      this.acidBubbles.push({
        mesh: b,
        xOff: ((i % 7) - 3) * 0.006,
        zOff: ((i % 5) - 2) * 0.004,
        phase: (i / 22) % 1
      });
    }

    // 4. Liver & Gallbladder: Emerald Bile Drops -> Emulsifying Large Fat Globs into Tiny Droplets
    this.fxLiver = new THREE.Group();
    this.bileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.025, -0.02, 0.045),
      new THREE.Vector3(-0.052, -0.068, 0.072), // Gallbladder
      new THREE.Vector3(-0.032, -0.056, 0.054), // Cystic duct
      new THREE.Vector3(-0.054, -0.096, 0.046)  // Duodenum
    ]);
    this.bileDrops = [];
    for (let i = 0; i < 12; i++) {
      const d = new THREE.Mesh(
        new THREE.SphereGeometry(0.0028, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#16a34a' })
      );
      this.fxLiver.add(d);
      this.bileDrops.push({ mesh: d, phase: (i / 12) % 1 });
    }
    this.fatGlobs = [];
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Mesh(
        new THREE.SphereGeometry(0.0045, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25 })
      );
      this.fxLiver.add(g);
      this.fatGlobs.push({ mesh: g, idx: i });
    }

    // 5. Pancreas & Duodenum: Enzyme & Bicarbonate (HCO3-) Neutralization
    this.fxPancreas = new THREE.Group();
    this.pancCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, -0.072, 0.042),
      new THREE.Vector3(0.005, -0.088, 0.052),
      new THREE.Vector3(-0.048, -0.098, 0.048)
    ]);
    this.enzymeDrops = [];
    for (let i = 0; i < 14; i++) {
      const e = new THREE.Mesh(
        new THREE.SphereGeometry(0.0026, 8, 8),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#facc15' : '#0284c7' })
      );
      this.fxPancreas.add(e);
      this.enzymeDrops.push({ mesh: e, phase: (i / 14) % 1 });
    }

    // 6. Small Intestine: Coiled micro-nutrients + Outward Capillary Absorption Sparks
    this.fxSmallInt = new THREE.Group();
    this.smallAbsorbOrbs = [];
    for (let i = 0; i < 24; i++) {
      const o = new THREE.Mesh(
        new THREE.SphereGeometry(0.0030, 8, 8),
        new THREE.MeshBasicMaterial({ color: this.food.nutrientColor, transparent: true, opacity: 0.94 })
      );
      this.fxSmallInt.add(o);
      this.smallAbsorbOrbs.push({
        mesh: o,
        cx: ((i % 5) - 2) * 0.022,
        cy: -0.135 - Math.floor(i / 5) * 0.028,
        cz: 0.058 + (i % 3) * 0.008,
        dirX: i % 2 === 0 ? 1 : -1,
        phase: (i / 24) % 1
      });
    }

    // 7. Large Intestine: Fibre Compaction + Outward Water (H2O) Reabsorption
    this.fxLargeInt = new THREE.Group();
    this.fibreBalls = [];
    for (let i = 0; i < 8; i++) {
      const f = new THREE.Mesh(
        new THREE.SphereGeometry(0.0052, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#785a3a', roughness: 0.72 })
      );
      this.fxLargeInt.add(f);
      this.fibreBalls.push({ mesh: f, phase: (i / 8) % 1 });
    }
    this.waterDrops = [];
    for (let i = 0; i < 18; i++) {
      const w = new THREE.Mesh(
        new THREE.SphereGeometry(0.0026, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.92 })
      );
      this.fxLargeInt.add(w);
      this.waterDrops.push({ mesh: w, phase: (i / 18) % 1, side: i % 2 === 0 ? 1 : -1 });
    }

    this.stageFxGroup.add(
      this.fxMouth,
      this.fxEsophagus,
      this.fxStomach,
      this.fxLiver,
      this.fxPancreas,
      this.fxSmallInt,
      this.fxLargeInt
    );
    this.stageFxGroup.traverse((ch) => {
      if (ch.isMesh) ch.renderOrder = 2;
    });
    this._syncStageFxVisibility();
  }

  async _loadModels() {
    this.onProgress?.({ percent: 15, text: 'Loading 3D human anatomy & skeleton...' });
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

      this.onProgress?.({ percent: 60, text: 'Assembling digestive organs & skeleton...' });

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

      const addOrgan = (key, geo, colorHex, opacity = 1.0) => {
        if (!geo) return;
        const mat = createOrganMat(colorHex, opacity);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.renderOrder = opacity < 0.99 ? 2 : 1;
        this.root.add(mesh);
        this.organRefs[key] = { mesh, mat, baseColor: colorHex };
      };

      // Key Digestive Organs + Essential Glands with rich reddish/anatomical colors
      addOrgan('mouth', digGeos.dig_salivary_pharynx, '#dc5b56');
      addOrgan('esophagus', digGeos.dig_esophagus, '#cf4d46');
      addOrgan('stomach', digGeos.dig_stomach, '#c94538');
      addOrgan('liverRight', digGeos.dig_liver_right, '#8a251f');
      addOrgan('liverLeft', digGeos.dig_liver_left, '#992e27');
      addOrgan('gallbladder', digGeos.dig_gallbladder_biliary, '#16a34a');
      addOrgan('pancreas', digGeos.dig_pancreas, '#e8b64c');
      addOrgan('duodenum', digGeos.dig_duodenum, '#d85f4c');
      addOrgan('jejunum', digGeos.dig_jejunum, '#cf5645');
      addOrgan('ileum', digGeos.dig_ileum, '#c44d3d');
      addOrgan('cecum', digGeos.dig_cecum_ascending, '#b34c3a');
      addOrgan('transverse', digGeos.dig_transverse_colon, '#ba523f');
      addOrgan('rectum', digGeos.dig_descending_sigmoid_rectum, '#a1402f');

      // Supporting Skeleton (All bones matched to chest ribcage's light translucent opacity, zero eyes)
      const addBone = (key, geo, opacity = 0.22, matrix = null) => {
        if (!geo) return;
        const g = matrix ? geo.clone().applyMatrix4(matrix) : geo;
        const mat = createBoneMat('#d2c5aa', opacity);
        const mesh = new THREE.Mesh(g, mat);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        mesh.renderOrder = 4;
        this.root.add(mesh);
        this.boneRefs[key] = { mesh, mat, translucentInGhost: true };
      };

      addBone('cranium', headGeos.cranium, 0.22, fullHeadMatrix);
      addBone('ribcage', torsoParts.skel_ribcage, 0.20);

      // Hinged 3D Jaw rotating accurately around anatomical TMJ pivot for chewing!
      if (headGeos.jaw) {
        const pivotWorld = new THREE.Vector3(...JAW_PIVOT).applyMatrix4(fullHeadMatrix);
        this.jawPivotGroup = new THREE.Group();
        this.jawPivotGroup.position.copy(pivotWorld);

        const jawGeo = headGeos.jaw.clone().applyMatrix4(fullHeadMatrix);
        jawGeo.translate(-pivotWorld.x, -pivotWorld.y, -pivotWorld.z);
        const jawMat = createBoneMat('#d2c5aa', 0.22);
        const jawMesh = new THREE.Mesh(jawGeo, jawMat);
        jawMesh.renderOrder = 4;
        this.jawPivotGroup.add(jawMesh);
        this.root.add(this.jawPivotGroup);
        this.boneRefs.jaw = { mesh: jawMesh, mat: jawMat, translucentInGhost: true };
      }

      addBone('thoracic', torsoParts.spine_thoracic, 0.22);
      addBone('lumbar', torsoParts.spine_lumbar, 0.22);
      addBone('sacrum', torsoParts.spine_sacrum, 0.22);
      addBone('shoulder', torsoParts.skel_shoulder, 0.22);
      addBone('pelvis', torsoParts.skel_pelvis, 0.22);
      addBone('handL', handBones.hand_bones_L, 0.22);
      addBone('handR', handBones.hand_bones_R, 0.22);

      const limbBones = [
        'cervical_skel',
        'arm_humerus_L',
        'arm_forearm_L',
        'arm_humerus_R',
        'arm_forearm_R',
        'leg_femur_L',
        'leg_shin_L',
        'foot_L',
        'leg_femur_R',
        'leg_shin_R',
        'foot_R'
      ];
      for (const bName of limbBones) {
        const entry = bodyMeta.meshes.find((m) => m.name === bName);
        if (entry && bodyGeos[bName]) {
          addBone(bName, bodyGeos[bName], 0.22, cmToViewer.clone().multiply(makeCmMatrix(entry.sourceFrame)));
        }
      }

      // Subtle translucent face/head layer
      if (headGeos.skin) {
        this.headFaceVeil = new THREE.Mesh(
          headGeos.skin.clone().applyMatrix4(fullHeadMatrix),
          new THREE.MeshPhysicalMaterial({
            color: '#c9a68e',
            transparent: true,
            opacity: 0.14,
            depthWrite: false,
            roughness: 0.45
          })
        );
        this.headFaceVeil.renderOrder = 4;
        this.root.add(this.headFaceVeil);
      }

      // Snap Small & Large Intestine callout pins directly onto outer colon & central coil surface vertices
      this.calloutAnchors = ORGAN_CALLOUTS.map((c) => ({ ...c }));
      const vTmp = new THREE.Vector3();
      const setSurfaceAnchor = (id, mesh, scoreFn) => {
        const entry = this.calloutAnchors.find((c) => c.id === id);
        const pos = mesh?.geometry?.attributes?.position;
        if (!mesh || !entry || !pos) return;
        let bestScore = -Infinity;
        let bestPt = null;
        for (let i = 0; i < pos.count; i++) {
          vTmp.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
          this.root.worldToLocal(vTmp);
          const sc = scoreFn(vTmp.x, vTmp.y, vTmp.z);
          if (sc > bestScore) {
            bestScore = sc;
            bestPt = [vTmp.x, vTmp.y, vTmp.z];
          }
        }
        if (bestPt) entry.anchorL = bestPt;
      };
      this.root.updateMatrixWorld(true);
      setSurfaceAnchor('smallIntestine', this.organRefs.jejunum?.mesh, (x, y, z) =>
        y >= -0.22 && y <= -0.15 ? z * 2.0 - Math.abs(x - 0.01) * 0.5 : z - 10
      );
      setSurfaceAnchor('largeIntestine', this.organRefs.cecum?.mesh, (x, y, z) =>
        y >= -0.21 && y <= -0.145 ? -x * 1.4 + z * 1.0 : -x + z - 10
      );

      this._applyStageOrganOpacity();
      this.onProgress?.({ percent: 100, text: 'Ready' });
    } catch (err) {
      console.error('Failed to load digestive model:', err);
      this.onProgress?.({ percent: 100, text: 'Load failed', error: err });
    }
  }

  setFood(foodObj) {
    this.food = foodObj || FOOD_OPTIONS[0];
    if (this.foodModels) {
      Object.entries(this.foodModels).forEach(([id, grp]) => {
        grp.visible = id === this.food.id;
      });
    }
    if (this.stageId === 'mouth') {
      this.stageTime = 0;
    }
    this.mouthCrumbs.forEach((c) =>
      c.mesh.material.color.set(c.alt ? this.food.biteColor : this.food.crumbColor)
    );
    this.esoBolus?.material.color.set(this.food.biteColor);
    this.esoBolus?.material.emissive.set(this.food.biteColor);
    this.stomachChunks.forEach((c) => c.mesh.material.color.set(this.food.biteColor));
    this.smallAbsorbOrbs.forEach((o) => o.mesh.material.color.set(this.food.nutrientColor));
  }

  setStage(stageDef) {
    const isFirstStage = !this._stageInitialized;
    this._stageInitialized = true;
    this.currentStageDef = stageDef;
    this.stageId = stageDef.id;
    this.stageTime = 0;
    const v = stageDef.focusView;
    const isPortrait = this.width <= 700;
    const isCompactLandscape = !isPortrait && this.height <= 560;
    const zoomMult = isPortrait
      ? (stageDef.id === 'overview' ? 2.55 : 1.78)
      : isCompactLandscape && stageDef.id === 'overview'
        ? 1.24
        : 1.0;
    this.targetYaw = v.yaw;
    this.targetPitch = v.pitch;
    this.targetDistance = v.dist * zoomMult;
    this.targetPivot.set(...v.pivot);
    if (isPortrait && stageDef.id === 'overview') {
      this.targetPivot.y = -0.04;
    }
    if (isFirstStage) {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
      this.distance = this.targetDistance;
      this.pivot.copy(this.targetPivot);
    }

    this._syncStageFxVisibility();
    this._applyStageOrganOpacity();
  }

  setGhostBones(ghost) {
    this.ghostBones = !!ghost;
    Object.entries(this.boneRefs).forEach(([key, ref]) => {
      const op = this.ghostBones ? (key === 'ribcage' ? 0.20 : 0.22) : 0.86;
      ref.mat.transparent = op < 0.99;
      ref.mat.opacity = op;
      ref.mat.depthWrite = op >= 0.99;
      ref.mesh.castShadow = !this.ghostBones;
      ref.mat.needsUpdate = true;
    });
  }

  _syncStageFxVisibility() {
    this.fxMouth.visible = this.stageId === 'mouth';
    this.fxEsophagus.visible = this.stageId === 'esophagus';
    this.fxStomach.visible = this.stageId === 'stomach';
    this.fxLiver.visible = this.stageId === 'liver';
    this.fxPancreas.visible = this.stageId === 'pancreas';
    this.fxSmallInt.visible = this.stageId === 'smallIntestine';
    this.fxLargeInt.visible = this.stageId === 'largeIntestine';
  }

  _applyStageOrganOpacity() {
    const s = this.stageId;
    const setOp = (key, opacity) => {
      const ref = this.organRefs[key];
      if (!ref) return;
      const trans = opacity < 0.99;
      ref.mat.transparent = trans;
      ref.mat.opacity = opacity;
      ref.mat.depthWrite = !trans;
      ref.mat.side = trans ? THREE.FrontSide : THREE.DoubleSide;
      ref.mesh.renderOrder = trans ? 3 : 1;
      ref.mat.needsUpdate = true;
    };

    // Reset all to rich solid opacity first
    Object.keys(this.organRefs).forEach((k) => setOp(k, 1.0));

    if (s === 'esophagus') {
      setOp('esophagus', 0.72);
    } else if (s === 'stomach') {
      setOp('stomach', 0.64);
      setOp('liverLeft', 0.70);
    } else if (s === 'liver') {
      setOp('gallbladder', 0.74);
      setOp('stomach', 0.72);
      setOp('duodenum', 0.74);
    } else if (s === 'pancreas') {
      setOp('stomach', 0.70);
      setOp('liverLeft', 0.70);
      setOp('transverse', 0.72);
      setOp('duodenum', 0.74);
      setOp('pancreas', 0.78);
    } else if (s === 'smallIntestine') {
      setOp('jejunum', 0.72);
      setOp('ileum', 0.72);
      setOp('transverse', 0.72);
    } else if (s === 'largeIntestine') {
      setOp('cecum', 0.72);
      setOp('transverse', 0.72);
      setOp('rectum', 0.72);
    }

    // Keep ribcage slightly lighter over organs when focused so bones don't wash out reddish organs
    if (this.boneRefs.ribcage && this.ghostBones) {
      const ribOp = s === 'overview' ? 0.22 : 0.14;
      this.boneRefs.ribcage.mat.opacity = ribOp;
      this.boneRefs.ribcage.mat.needsUpdate = true;
    }

    // Build crisp golden Fresnel highlight rim around the active stage organ(s)
    while (this.rimGroup.children.length > 0) {
      this.rimGroup.remove(this.rimGroup.children[0]);
    }
    const rimKeysMap = {
      mouth: ['mouth'],
      esophagus: ['esophagus'],
      stomach: ['stomach'],
      liver: ['liverRight', 'liverLeft', 'gallbladder'],
      pancreas: ['pancreas', 'duodenum'],
      smallIntestine: ['jejunum', 'ileum'],
      largeIntestine: ['cecum', 'transverse', 'rectum']
    };
    (rimKeysMap[s] || []).forEach((k) => {
      const ref = this.organRefs[k];
      if (!ref) return;
      const rimMesh = new THREE.Mesh(ref.mesh.geometry, this.rimMat);
      rimMesh.renderOrder = 5;
      this.rimGroup.add(rimMesh);
    });

    // Soften head veil when inspecting mouth closely
    if (this.headFaceVeil) {
      this.headFaceVeil.material.opacity = s === 'mouth' ? 0.08 : 0.14;
    }
  }

  getProjectedCallouts() {
    this.camera.updateMatrixWorld();
    const out = [];
    const list = this.calloutAnchors || ORGAN_CALLOUTS;
    for (const c of list) {
      const visibleInStage = this.stageId === 'overview' || c.stageIds.includes(this.stageId);
      const p = new THREE.Vector3(...c.anchorL).project(this.camera);
      out.push({
        id: c.id,
        label: c.label,
        visible: visibleInStage && p.z > -1 && p.z < 1,
        sx: (p.x * 0.5 + 0.5) * this.width,
        sy: (-p.y * 0.5 + 0.5) * this.height
      });
    }
    return out;
  }

  zoom(factor) {
    this.targetDistance = THREE.MathUtils.clamp(this.targetDistance * factor, 0.22, 3.6);
  }

  _bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.isPanning = e.button === 2 || e.shiftKey;
      this.lastPt = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPt.x;
      const dy = e.clientY - this.lastPt.y;
      this.lastPt = { x: e.clientX, y: e.clientY };
      if (this.isPanning) {
        const right = new THREE.Vector3();
        const up = new THREE.Vector3();
        this.camera.matrix.extractBasis(right, up, new THREE.Vector3());
        const speed = this.distance * 0.0016;
        this.targetPivot.addScaledVector(right, -dx * speed);
        this.targetPivot.addScaledVector(up, dy * speed);
      } else {
        this.targetYaw -= dx * 0.0068;
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.0068, -1.25, 1.25);
      }
    });
    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });
    dom.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.targetDistance = THREE.MathUtils.clamp(this.targetDistance * (1 + e.deltaY * 0.0012), 0.22, 3.6);
      },
      { passive: false }
    );
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', () => this.resize());
  }

  _updateCameraOffset() {
    if (this.width > 700) {
      const isCompactLandscape = this.height <= 560;
      const panelW = isCompactLandscape ? Math.min(335, this.width * 0.43) : Math.min(410, this.width * 0.44);
      const offsetY = isCompactLandscape ? -22 : 0;
      this.camera.setViewOffset(this.width, this.height, panelW * 0.5, offsetY, this.width, this.height);
    } else {
      // Portrait stacked mode: journey card sits at bottom (~45%) and top bar (~72px) at top.
      // Positive offsetY shifts frustum downward so the full skeleton & organs sit cleanly ABOVE the bottom panel.
      const cardH = this.height * 0.45;
      const topBarH = 72;
      const offsetY = Math.max(80, (cardH - topBarH) * 0.52);
      this.camera.setViewOffset(this.width, this.height, 0, offsetY, this.width, this.height);
    }
  }

  resize() {
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = this.width / this.height;
    this._updateCameraOffset();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
    if (this.currentStageDef) {
      const isPortrait = this.width <= 700;
      const isCompactLandscape = !isPortrait && this.height <= 560;
      const zoomMult = isPortrait
        ? (this.currentStageDef.id === 'overview' ? 2.55 : 1.78)
        : isCompactLandscape && this.currentStageDef.id === 'overview'
          ? 1.24
          : 1.0;
      this.targetDistance = this.currentStageDef.focusView.dist * zoomMult;
    }
  }

  _updateStageAnimations(dt, elapsed) {
    this.stageTime += dt;
    const s = this.stageId;

    // Phase-synced Jaw chewing + Selected 3D Food entering the mouth (returns smoothly to closed in other stages)
    let targetJawRot = 0;
    if (s === 'mouth') {
      const p = (this.stageTime / 7.5) % 1;
      if (p < 0.28) {
        // Phase A: Selected food visibly glides from in front of skeleton face right into open jaw
        const tIn = THREE.MathUtils.smoothstep(p / 0.28, 0, 1);
        targetJawRot = THREE.MathUtils.lerp(0.08, 0.34, Math.sin(tIn * Math.PI * 0.65));
        this.mouthFoodHolder.visible = true;
        this.mouthFoodHolder.position.set(
          0.0,
          THREE.MathUtils.lerp(0.308, 0.321, tIn) + Math.sin(tIn * Math.PI) * 0.008,
          THREE.MathUtils.lerp(0.145, 0.072, tIn)
        );
        this.mouthFoodHolder.rotation.set(0.15 * (1 - tIn), elapsed * 0.85, 0.1 * Math.sin(tIn * Math.PI));
        this.mouthFoodHolder.scale.setScalar(1.0);
        this.mouthCrumbs.forEach((c) => {
          c.mesh.visible = false;
        });
      } else if (p < 0.88) {
        // Phase B: Hinged jaw chomps rhythmically while food shrinks into crumbs + saliva drops
        const chewP = (p - 0.28) / 0.60;
        const chomp = 0.5 - 0.5 * Math.cos(chewP * Math.PI * 10);
        targetJawRot = 0.03 + chomp * 0.24;

        const foodShrink = Math.max(0.16, 1.0 - chewP * 0.84);
        this.mouthFoodHolder.visible = true;
        this.mouthFoodHolder.position.set(0.0, 0.321 - chomp * 0.002, 0.068);
        this.mouthFoodHolder.rotation.y += dt * 1.4;
        this.mouthFoodHolder.scale.set(
          foodShrink * (1 + chomp * 0.12),
          foodShrink * Math.max(0.45, 1 - chomp * 0.36),
          foodShrink
        );

        this.mouthCrumbs.forEach((c, i) => {
          c.mesh.visible = true;
          const spread = Math.sin(chewP * Math.PI) * 0.012;
          const angle = c.seed + elapsed * 2.4;
          c.mesh.position.set(
            Math.cos(angle) * spread * 0.88,
            0.321 + Math.sin(elapsed * 5.2 + i) * 0.003,
            0.065 + Math.sin(angle) * spread * 0.58
          );
          c.mesh.scale.setScalar(0.35 + chewP * 0.9);
        });
      } else {
        // Phase C: Moistened bolus moves back toward pharynx ready for next bite
        const swallowP = (p - 0.88) / 0.12;
        targetJawRot = THREE.MathUtils.lerp(0.12, 0.02, swallowP);
        this.mouthFoodHolder.visible = false;
        this.mouthCrumbs.forEach((c, i) => {
          c.mesh.visible = true;
          const angle = c.seed + elapsed * 2.0;
          const r = (1 - swallowP) * 0.006;
          c.mesh.position.set(
            Math.cos(angle) * r,
            THREE.MathUtils.lerp(0.321, 0.308, swallowP),
            THREE.MathUtils.lerp(0.064, 0.034, swallowP) + Math.sin(angle) * r * 0.5
          );
          c.mesh.scale.setScalar(Math.max(0.2, 1.0 - swallowP * 0.8));
        });
      }

      this.salivaDrops.forEach((d) => {
        const t = (d.phase + elapsed * 0.55) % 1;
        const start = d.sub
          ? new THREE.Vector3(d.side * 0.029, 0.292, 0.049)
          : new THREE.Vector3(d.side * 0.050, 0.340, 0.029);
        const end = new THREE.Vector3(d.side * 0.004, 0.322, 0.066);
        d.mesh.position.lerpVectors(start, end, t);
      });
    }
    if (this.jawPivotGroup) {
      this.jawPivotGroup.rotation.x += (targetJawRot - this.jawPivotGroup.rotation.x) * Math.min(1, dt * 14);
    }
    if (s === 'esophagus') {
      const t = (this.stageTime / 8.5) % 1;
      const pos = this.esophagusCurve.getPointAt(t);
      this.esoBolus.position.copy(pos);

      const tRing = Math.max(0.02, t - 0.045);
      const tAhead = Math.min(0.98, t + 0.045);
      const pRing = this.esophagusCurve.getPointAt(tRing);
      const pAhead = this.esophagusCurve.getPointAt(tAhead);
      this.esoRing.position.copy(pRing);
      this.esoRing.rotation.x = Math.PI / 2;
      this.esoRelaxHalo.position.copy(pAhead);
      this.esoRelaxHalo.rotation.x = Math.PI / 2;
    } else if (s === 'stomach') {
      this.acidPool.rotation.z = -0.34 + Math.sin(elapsed * 2.4) * 0.07;
      this.acidPool.scale.set(1.42 + Math.sin(elapsed * 3.1) * 0.06, 0.62 + Math.cos(elapsed * 3.1) * 0.04, 0.96);

      const cycle = (this.stageTime / 8.0) % 1;
      this.stomachChunks.forEach((c) => {
        const ang = c.phase + elapsed * 1.9;
        c.mesh.position.set(
          0.048 + Math.cos(ang) * c.ring,
          -0.036 + Math.sin(ang * 1.4) * 0.012,
          0.064 + Math.sin(ang) * c.ring * 0.65
        );
        c.mesh.scale.setScalar(Math.max(0.35, 1.05 - cycle * 0.65));
      });

      this.acidBubbles.forEach((b) => {
        const t = (b.phase + elapsed * 0.52) % 1;
        b.mesh.position.set(0.048 + b.xOff, -0.058 + t * 0.038, 0.064 + b.zOff);
        b.mesh.scale.setScalar(0.5 + Math.sin(t * Math.PI) * 0.9);
      });
    } else if (s === 'liver') {
      this.bileDrops.forEach((d) => {
        const t = (d.phase + elapsed * 0.28) % 1;
        d.mesh.position.copy(this.bileCurve.getPointAt(t));
      });
      const cycle = (this.stageTime / 7.0) % 1;
      this.fatGlobs.forEach((g, idx) => {
        const spread = 0.003 + cycle * 0.014;
        const a = (idx / 14) * Math.PI * 2 + elapsed * 0.8;
        g.mesh.position.set(
          -0.054 + Math.cos(a) * spread * 0.8,
          -0.098 + Math.sin(a * 1.3) * spread * 0.7,
          0.048 + Math.sin(a) * 0.005
        );
        g.mesh.scale.setScalar(Math.max(0.35, (1.15 - cycle * 0.8) * (0.6 + this.food.fatLevel * 0.6)));
      });
    } else if (s === 'pancreas') {
      this.enzymeDrops.forEach((e) => {
        const t = (e.phase + elapsed * 0.36) % 1;
        e.mesh.position.copy(this.pancCurve.getPointAt(t));
      });
    } else if (s === 'smallIntestine') {
      this.smallAbsorbOrbs.forEach((o) => {
        const t = (o.phase + elapsed * 0.34) % 1;
        o.mesh.position.set(o.cx + o.dirX * t * 0.022, o.cy + Math.sin(t * Math.PI) * 0.006, o.cz + t * 0.014);
        o.mesh.material.opacity = 1.0 - t * 0.75;
      });
    } else if (s === 'largeIntestine') {
      this.fibreBalls.forEach((f) => {
        const t = (f.phase + elapsed * 0.08) % 1;
        f.mesh.position.copy(this.colonCurve.getPointAt(t));
        f.mesh.scale.setScalar(0.8 + t * 0.4);
      });
      this.waterDrops.forEach((w) => {
        const t = (w.phase + elapsed * 0.38) % 1;
        const base = this.colonCurve.getPointAt(Math.min(0.85, w.phase));
        w.mesh.position.set(base.x + w.side * t * 0.022, base.y + t * 0.01, base.z + t * 0.012);
        w.mesh.material.opacity = 1.0 - t * 0.8;
      });
    }

    const stageOrganMap = {
      mouth: ['mouth'],
      esophagus: ['esophagus'],
      stomach: ['stomach'],
      liver: ['liverRight', 'liverLeft', 'gallbladder'],
      pancreas: ['pancreas', 'duodenum'],
      smallIntestine: ['jejunum', 'ileum'],
      largeIntestine: ['cecum', 'transverse', 'rectum']
    };
    const activeKeys = stageOrganMap[s] || [];
    Object.entries(this.organRefs).forEach(([k, ref]) => {
      ref.mat.emissiveIntensity = activeKeys.includes(k) ? 0.16 + 0.06 * Math.sin(elapsed * 3.5) : 0.06;
    });
  }

  _animate() {
    this.rafId = requestAnimationFrame(() => this._animate());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.prevTime) / 1000);
    this.prevTime = now;
    const elapsed = now * 0.001;

    const k = 1 - Math.exp(-6.5 * dt);
    this.yaw += (this.targetYaw - this.yaw) * k;
    this.pitch += (this.targetPitch - this.pitch) * k;
    this.distance += (this.targetDistance - this.distance) * k;
    this.pivot.lerp(this.targetPivot, k);

    const cp = Math.cos(this.pitch);
    this.camera.position.set(
      this.pivot.x + this.distance * cp * Math.sin(this.yaw),
      this.pivot.y + this.distance * Math.sin(this.pitch),
      this.pivot.z + this.distance * cp * Math.cos(this.yaw)
    );
    this.camera.lookAt(this.pivot);

    this._updateStageAnimations(dt, elapsed);
    this.renderer.render(this.scene, this.camera);
    this.onStageTick?.();
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    this.renderer.dispose();
  }
}
