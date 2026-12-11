import * as THREE from 'three';
import { createStudioEnvironment } from '../three/StudioEnvironment.js';
import {
  ESOPHAGUS_CENTERLINE,
  FOOD_OPTIONS,
  ORGAN_CALLOUTS,
  buildDigestiveSystemGeometries,
  decodeGeometry,
  makeCmToViewerMatrix
} from './digestiveData.js';

function createOrganMat(colorHex, opacity = 1.0) {
  const translucent = opacity < 0.99;
  const col = new THREE.Color(colorHex);
  const mat = new THREE.MeshPhysicalMaterial({
    color: col,
    emissive: col.clone().multiplyScalar(0.14),
    emissiveIntensity: 0.08,
    roughness: 0.42,
    metalness: 0.02,
    clearcoat: 0.22,
    clearcoatRoughness: 0.32,
    transparent: translucent,
    opacity,
    depthWrite: !translucent,
    side: THREE.DoubleSide
  });

  mat.userData.uFresnelAlpha = { value: 0.0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFresnelAlpha = mat.userData.uFresnelAlpha;
    shader.fragmentShader =
      `uniform float uFresnelAlpha;\n` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `if (uFresnelAlpha > 0.01) {
          float ndv = abs(dot(normalize(normal), normalize(vViewPosition)));
          float edge = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.4);
          diffuseColor.a = clamp(diffuseColor.a + edge * uFresnelAlpha, 0.0, 0.94);
        }
        #include <opaque_fragment>`
      );
  };
  return mat;
}

function createBackWallMat(colorHex) {
  const col = new THREE.Color(colorHex).multiplyScalar(0.74);
  return new THREE.MeshStandardMaterial({
    color: col,
    emissive: col.clone().multiplyScalar(0.12),
    emissiveIntensity: 0.08,
    roughness: 0.58,
    metalness: 0.02,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: THREE.BackSide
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
        // Tight outer silhouette rim so the center keeps rich reddish organ color & clear view inside
        float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 4.4);
        gl_FragColor = vec4(uColor, clamp(rim * 0.95, 0.0, 0.85));
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.FrontSide
  });
}

function createFoodMeshModels() {
  const models = {};

  // 1. Plump Glossy Red Apple (unmistakable whole red apple + subtle bite patch + stem & green leaf)
  const apple = new THREE.Group();
  const appleBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.0112, 18, 14),
    new THREE.MeshPhysicalMaterial({ color: '#dc2626', roughness: 0.24, clearcoat: 0.55 })
  );
  appleBody.scale.set(1.06, 0.96, 1.02);
  const appleBitePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.0056, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.48 })
  );
  appleBitePatch.position.set(0.0068, 0.0005, 0.0056);
  appleBitePatch.scale.set(0.7, 0.95, 0.7);
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.001, 0.0013, 0.006, 8),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 })
  );
  stem.position.set(0.0, 0.0115, 0.0);
  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.0044, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.4 })
  );
  leaf.scale.set(1.35, 0.38, 0.72);
  leaf.position.set(0.0045, 0.0128, 0.0);
  leaf.rotation.z = 0.42;
  apple.add(appleBody, appleBitePatch, stem, leaf);
  models.apple = apple;

  // 2. Whole Wheat Bread Slice (golden-brown crust + warm tan wheat interior + grain specks)
  const bread = new THREE.Group();
  const crust = new THREE.Mesh(
    new THREE.BoxGeometry(0.020, 0.020, 0.0075),
    new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.72 })
  );
  const crumb = new THREE.Mesh(
    new THREE.BoxGeometry(0.0162, 0.0162, 0.0082),
    new THREE.MeshStandardMaterial({ color: '#e6be8a', roughness: 0.68 })
  );
  const topArch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.010, 0.010, 0.0075, 14),
    new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.72 })
  );
  topArch.rotation.x = Math.PI / 2;
  topArch.position.y = 0.008;
  const topCrumb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.0082, 14),
    new THREE.MeshStandardMaterial({ color: '#e6be8a', roughness: 0.68 })
  );
  topCrumb.rotation.x = Math.PI / 2;
  topCrumb.position.y = 0.008;
  bread.add(crust, crumb, topArch, topCrumb);
  models.bread = bread;

  // 3. Boiled Egg Half (clean glossy white + bright golden yolk dome)
  const egg = new THREE.Group();
  const eggWhite = new THREE.Mesh(
    new THREE.SphereGeometry(0.0115, 18, 14),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, clearcoat: 0.3 })
  );
  eggWhite.scale.set(0.92, 1.24, 0.64);
  const yolk = new THREE.Mesh(
    new THREE.SphereGeometry(0.0064, 16, 12),
    new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.2, roughness: 0.42 })
  );
  yolk.position.set(0.0, -0.001, 0.0046);
  yolk.scale.set(1.0, 1.0, 0.72);
  egg.add(eggWhite, yolk);
  models.egg = egg;

  // 4. Butter & Cheese (golden triangular cheese wedge + creamy butter cube)
  const cheese = new THREE.Group();
  const wedge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0125, 0.0125, 0.011, 3),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.42 })
  );
  wedge.rotation.x = Math.PI / 2;
  wedge.rotation.z = 0.3;
  const butterPat = new THREE.Mesh(
    new THREE.BoxGeometry(0.010, 0.006, 0.010),
    new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.3 })
  );
  butterPat.position.set(0.006, 0.007, 0.003);
  for (const [hx, hy, hz] of [[-0.003, -0.002, 0.0052], [0.002, 0.001, 0.0052], [-0.001, -0.004, -0.0052]]) {
    const hole = new THREE.Mesh(
      new THREE.SphereGeometry(0.002, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.6 })
    );
    hole.position.set(hx, hy, hz);
    cheese.add(hole);
  }
  cheese.add(wedge, butterPat);
  models.cheese = cheese;

  // 5. Fresh Garden Salad (crisp layered lettuce leaves + cherry tomato + orange carrot slice)
  const salad = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const leafCol = i % 2 === 0 ? '#22c55e' : '#4ade80';
    const leafPart = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.0082, 0),
      new THREE.MeshStandardMaterial({ color: leafCol, roughness: 0.5 })
    );
    leafPart.scale.set(1.15, 0.42, 0.95);
    leafPart.position.set(((i % 2) - 0.5) * 0.006, (Math.floor(i / 2) - 0.5) * 0.004, (i - 1.5) * 0.002);
    leafPart.rotation.set(i * 0.5, i * 0.8, 0.25);
    salad.add(leafPart);
  }
  const tomato = new THREE.Mesh(
    new THREE.SphereGeometry(0.0048, 12, 10),
    new THREE.MeshPhysicalMaterial({ color: '#ef4444', roughness: 0.22, clearcoat: 0.45 })
  );
  tomato.position.set(0.004, 0.005, 0.005);
  const carrot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0044, 0.0044, 0.0026, 12),
    new THREE.MeshStandardMaterial({ color: '#fb923c', roughness: 0.42 })
  );
  carrot.rotation.x = 0.8;
  carrot.position.set(-0.005, 0.003, 0.005);
  salad.add(tomato, carrot);
  models.salad = salad;

  return models;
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

    // Bright daylight studio lighting + transparent background matching the new 3D model view
    const studio = createStudioEnvironment(this.renderer, this.scene);
    studio.shadowFloor.position.set(0, -0.37, 0);

    this.root = new THREE.Group();
    this.stageFxGroup = new THREE.Group();
    this.scene.add(this.root, this.stageFxGroup);

    // Camera state
    this.yaw = 0.16;
    this.pitch = 0.04;
    this.distance = 1.08;
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;
    this.targetDistance = this.distance;
    this.pivot = new THREE.Vector3(0, 0.02, 0.02);
    this.targetPivot = this.pivot.clone();

    // Drag & zoom interaction state
    this.isDragging = false;
    this.isPanning = false;
    this.lastPt = { x: 0, y: 0 };

    // Simulation state
    this.stageId = 'overview';
    this.food = FOOD_OPTIONS[0];
    this.stageTime = 0;

    // Organ & chewing mouth mesh references (zero bones!)
    this.organRefs = {};
    this.mouthLowerPivot = null;
    this.mouthStaticMats = [];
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

    this._buildChewingMouth();
    this._buildStageFxPools();
    this._bindEvents();

    this.prevTime = performance.now();
    this.rafId = requestAnimationFrame(() => this._animate());
    void this._loadModels();
  }

  /**
   * Builds a clean, bone-free soft-tissue chewing Mouth (lips, gums, teeth, tongue, palate)
   * aligned seamlessly with dig_salivary_pharynx & the esophageal opening.
   */
  _buildChewingMouth() {
    const lipMat = createOrganMat('#df6b67');
    const gumMat = createOrganMat('#e3787b');
    const palateMat = createOrganMat('#eb9d95');
    const tongueMat = createOrganMat('#cf5258');
    const toothMat = new THREE.MeshPhysicalMaterial({
      color: '#fffef8',
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.45
    });

    this.mouthStaticMats.push(lipMat, gumMat, palateMat, tongueMat);

    // 1. Upper Mouth (palate dome + upper lip + upper gum arch + upper teeth)
    const upperGroup = new THREE.Group();

    const palate = new THREE.Mesh(
      new THREE.SphereGeometry(0.0195, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      palateMat
    );
    palate.position.set(0.0, 0.326, 0.056);
    palate.scale.set(1.0, 0.70, 1.32);
    upperGroup.add(palate);

    const upperLip = new THREE.Mesh(
      new THREE.TorusGeometry(0.016, 0.0044, 14, 28, Math.PI),
      lipMat
    );
    upperLip.position.set(0.0, 0.3245, 0.080);
    upperLip.scale.set(1.18, 0.56, 0.85);
    upperGroup.add(upperLip);

    // Helper to build a cute U-shaped row of teeth along a horseshoe arch
    const buildTeethArch = (targetGroup, yGum, yTooth, isUpper) => {
      const toothCount = 9;
      for (let i = 0; i < toothCount; i++) {
        const u = (i / (toothCount - 1)) * 2 - 1; // -1 .. +1
        const angle = u * 1.25;
        const x = Math.sin(angle) * 0.0145;
        const z = 0.052 + Math.cos(angle) * 0.025;
        const tooth = new THREE.Mesh(
          new THREE.BoxGeometry(0.0036, 0.0034, 0.0032),
          toothMat
        );
        tooth.position.set(x, yTooth, z);
        tooth.rotation.y = angle;
        tooth.castShadow = true;
        targetGroup.add(tooth);
      }

      const gumArch = new THREE.Mesh(
        new THREE.TorusGeometry(0.0145, 0.0030, 10, 24, Math.PI * 1.05),
        gumMat
      );
      gumArch.rotation.x = Math.PI / 2;
      gumArch.rotation.z = -Math.PI * 0.025;
      gumArch.position.set(0.0, yGum, 0.062);
      gumArch.scale.set(1.05, 1.45, isUpper ? 1.0 : 1.0);
      targetGroup.add(gumArch);
    };

    buildTeethArch(upperGroup, 0.3265, 0.3235, true);
    this.root.add(upperGroup);

    // 2. Hinged Lower Mouth (pivots cleanly around cheek/oral hinge without any jawbones)
    const pivotPos = new THREE.Vector3(0.0, 0.320, 0.036);
    this.mouthLowerPivot = new THREE.Group();
    this.mouthLowerPivot.position.copy(pivotPos);

    const lowerLocal = new THREE.Group();
    lowerLocal.position.set(-pivotPos.x, -pivotPos.y, -pivotPos.z);

    buildTeethArch(lowerLocal, 0.3145, 0.3175, false);

    const lowerLip = new THREE.Mesh(
      new THREE.TorusGeometry(0.0155, 0.0044, 14, 28, Math.PI),
      lipMat
    );
    lowerLip.rotation.z = Math.PI;
    lowerLip.position.set(0.0, 0.316, 0.080);
    lowerLip.scale.set(1.16, 0.56, 0.85);
    lowerLocal.add(lowerLip);

    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 18, 14), tongueMat);
    tongue.position.set(0.0, 0.3155, 0.062);
    tongue.scale.set(0.92, 0.38, 1.42);
    lowerLocal.add(tongue);

    this.mouthLowerPivot.add(lowerLocal);
    this.root.add(this.mouthLowerPivot);
  }

  _buildStageFxPools() {
    // 1. Mouth: 5 distinct 3D food models + 18 matching crumbling particles + 18 saliva drops
    this.fxMouth = new THREE.Group();
    this.mouthFoodHolder = new THREE.Group();
    this.foodModels = createFoodMeshModels();
    Object.entries(this.foodModels).forEach(([id, group]) => {
      group.visible = id === this.food.id;
      this.mouthFoodHolder.add(group);
    });
    this.fxMouth.add(this.mouthFoodHolder);

    this.mouthCrumbs = [];
    for (let i = 0; i < 18; i++) {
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
    for (let i = 0; i < 18; i++) {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(0.0023, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.9 })
      );
      this.fxMouth.add(s);
      this.salivaDrops.push({ mesh: s, side: i % 2 === 0 ? 1 : -1, sub: i % 4 >= 2, phase: (i / 18) % 1 });
    }

    // 2. Esophagus: lumen-sized food-colored bolus + peristaltic squeeze ring
    this.fxEsophagus = new THREE.Group();
    this.esoBolus = new THREE.Mesh(
      new THREE.SphereGeometry(0.0044, 14, 12),
      new THREE.MeshStandardMaterial({
        color: this.food.biteColor,
        roughness: 0.35,
        emissive: this.food.biteColor,
        emissiveIntensity: 0.45
      })
    );
    this.esoBolus.scale.set(0.96, 1.35, 0.74);
    this.esoRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.0094, 0.0024, 10, 24),
      new THREE.MeshBasicMaterial({ color: '#e11d48', transparent: true, opacity: 0.92 })
    );
    this.esoRing.scale.set(1.0, 0.78, 1.0);
    this.esoRelaxHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.0112, 0.0015, 8, 22),
      new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.72 })
    );
    this.fxEsophagus.add(this.esoBolus, this.esoRing, this.esoRelaxHalo);

    // 3. Stomach: Rich Saturated Emerald-Lime HCl Acid Bath + Surface Meniscus + Bubbles + Food Chunks
    this.fxStomach = new THREE.Group();
    this.acidPool = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 24, 18),
      new THREE.MeshBasicMaterial({
        color: '#4dc928',
        transparent: true,
        opacity: 0.94,
        depthWrite: true
      })
    );
    this.acidPool.scale.set(1.52, 0.78, 1.04);
    this.acidPool.rotation.z = -0.34;
    this.acidPool.position.set(0.046, -0.046, 0.060);
    this.fxStomach.add(this.acidPool);

    // Vivid lime-green acid meniscus rim showing liquid level sloshing inside stomach
    this.acidSurface = new THREE.Mesh(
      new THREE.CylinderGeometry(0.029, 0.026, 0.0042, 24),
      new THREE.MeshBasicMaterial({ color: '#84cc16', transparent: true, opacity: 0.95 })
    );
    this.acidSurface.position.set(0.045, -0.031, 0.062);
    this.acidSurface.rotation.z = -0.22;
    this.acidSurface.scale.set(1.24, 1.0, 0.80);
    this.fxStomach.add(this.acidSurface);

    this.stomachChunks = [];
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.0044, 0),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? this.food.biteColor : this.food.crumbColor,
          emissive: this.food.biteColor,
          emissiveIntensity: 0.25,
          roughness: 0.42
        })
      );
      this.fxStomach.add(c);
      this.stomachChunks.push({
        mesh: c,
        phase: (i / 14) * Math.PI * 2,
        ring: 0.009 + (i % 3) * 0.006,
        alt: i % 2 === 1
      });
    }
    this.acidBubbles = [];
    for (let i = 0; i < 28; i++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.0024, 8, 8),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? '#bef264' : '#fef08a',
          transparent: true,
          opacity: 0.95
        })
      );
      this.fxStomach.add(b);
      this.acidBubbles.push({
        mesh: b,
        xOff: ((i % 7) - 3) * 0.0065,
        zOff: ((i % 5) - 2) * 0.0045,
        phase: (i / 28) % 1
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
        new THREE.SphereGeometry(0.0030, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#16a34a' })
      );
      this.fxLiver.add(d);
      this.bileDrops.push({ mesh: d, phase: (i / 12) % 1 });
    }
    this.fatGlobs = [];
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Mesh(
        new THREE.SphereGeometry(0.0048, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.25, roughness: 0.25 })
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
    for (let i = 0; i < 16; i++) {
      const e = new THREE.Mesh(
        new THREE.SphereGeometry(0.0028, 8, 8),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#facc15' : '#0284c7' })
      );
      this.fxPancreas.add(e);
      this.enzymeDrops.push({ mesh: e, phase: (i / 16) % 1 });
    }

    // 6. Small Intestine: Coiled nutrients flowing inside + Outward Capillary Absorption Orbs
    this.fxSmallInt = new THREE.Group();
    this.smallAbsorbOrbs = [];
    for (let i = 0; i < 32; i++) {
      const o = new THREE.Mesh(
        new THREE.SphereGeometry(0.0034, 10, 8),
        new THREE.MeshBasicMaterial({ color: this.food.nutrientColor, transparent: true, opacity: 0.96 })
      );
      this.fxSmallInt.add(o);
      this.smallAbsorbOrbs.push({
        mesh: o,
        cx: ((i % 6) - 2.5) * 0.020,
        cy: -0.132 - Math.floor(i / 6) * 0.024,
        cz: 0.058 + (i % 3) * 0.009,
        dirX: i % 2 === 0 ? 1 : -1,
        phase: (i / 32) % 1
      });
    }

    // 7. Large Intestine: Fibre Compaction + Outward Water (H2O) Reabsorption
    this.fxLargeInt = new THREE.Group();
    this.fibreBalls = [];
    for (let i = 0; i < 9; i++) {
      const f = new THREE.Mesh(
        new THREE.SphereGeometry(0.0056, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#785a3a', roughness: 0.72 })
      );
      this.fxLargeInt.add(f);
      this.fibreBalls.push({ mesh: f, phase: (i / 9) % 1 });
    }
    this.waterDrops = [];
    for (let i = 0; i < 22; i++) {
      const w = new THREE.Mesh(
        new THREE.SphereGeometry(0.0029, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.94 })
      );
      this.fxLargeInt.add(w);
      this.waterDrops.push({ mesh: w, phase: (i / 22) % 1, side: i % 2 === 0 ? 1 : -1 });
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
    this.onProgress?.({ percent: 18, text: 'Loading 3D digestive organs...' });
    const base = import.meta.env.BASE_URL || '/';
    const url = (p) => `${base}${p.startsWith('/') ? p.slice(1) : p}`;

    try {
      const [bodyMeta, bodyBuf, extraMeta, extraBuf] = await Promise.all([
        fetch(url('anatomy/digestive-body.json')).then((r) => r.json()),
        fetch(url('anatomy/digestive-body.bin')).then((r) => r.arrayBuffer()),
        fetch(url('anatomy/digestive-extra.json')).then((r) => r.json()),
        fetch(url('anatomy/digestive-extra.bin')).then((r) => r.arrayBuffer())
      ]);

      this.onProgress?.({ percent: 62, text: 'Assembling digestive organs...' });

      const bodyGeos = decodeGeometry(bodyMeta, bodyBuf);
      const extraGeos = decodeGeometry(extraMeta, extraBuf);
      const cmToViewer = makeCmToViewerMatrix();

      const digGeos = buildDigestiveSystemGeometries({ bodyMeta, bodyGeos, extraMeta, extraGeos, cmToViewer });

      const addOrgan = (key, geo, colorHex) => {
        if (!geo) return;
        const mat = createOrganMat(colorHex, 1.0);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.renderOrder = 1;

        // Inner back wall keeps translucent organs looking richly sculpted & deep against the studio backdrop
        const backMat = createBackWallMat(colorHex);
        const backMesh = new THREE.Mesh(geo, backMat);
        backMesh.renderOrder = 1;
        backMesh.visible = false;

        this.root.add(backMesh, mesh);
        this.organRefs[key] = { mesh, mat, backMesh, backMat, baseColor: new THREE.Color(colorHex) };
      };

      // Key Digestive Organs + Essential Glands with rich reddish/anatomical colors (zero bones!)
      addOrgan('mouth', digGeos.dig_salivary_pharynx, '#dc5b56');
      addOrgan('esophagus', digGeos.dig_esophagus, '#c7433b');
      addOrgan('stomach', digGeos.dig_stomach, '#c94034');
      addOrgan('liverRight', digGeos.dig_liver_right, '#8a251f');
      addOrgan('liverLeft', digGeos.dig_liver_left, '#992e27');
      addOrgan('gallbladder', digGeos.dig_gallbladder_biliary, '#16a34a');
      addOrgan('pancreas', digGeos.dig_pancreas, '#e8b64c');
      addOrgan('duodenum', digGeos.dig_duodenum, '#d15442');
      addOrgan('jejunum', digGeos.dig_jejunum, '#c74c39');
      addOrgan('ileum', digGeos.dig_ileum, '#bd4333');
      addOrgan('cecum', digGeos.dig_cecum_ascending, '#ad4534');
      addOrgan('transverse', digGeos.dig_transverse_colon, '#b44a38');
      addOrgan('rectum', digGeos.dig_descending_sigmoid_rectum, '#9c3b2c');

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
      Object.entries(this.foodModels).forEach(([id, group]) => {
        group.visible = id === this.food.id;
      });
    }
    this.mouthCrumbs.forEach((c) =>
      c.mesh.material.color.set(c.alt ? this.food.biteColor : this.food.crumbColor)
    );
    this.esoBolus?.material.color.set(this.food.biteColor);
    this.esoBolus?.material.emissive.set(this.food.biteColor);
    this.stomachChunks.forEach((c) => {
      c.mesh.material.color.set(c.alt ? this.food.biteColor : this.food.crumbColor);
      c.mesh.material.emissive.set(this.food.biteColor);
    });
    this.smallAbsorbOrbs.forEach((o) => o.mesh.material.color.set(this.food.nutrientColor));
  }

  replayStage() {
    this.stageTime = 0;
  }

  setStage(stageDef) {
    this.stageId = stageDef.id;
    this.stageTime = 0;
    const v = stageDef.focusView;
    this.targetYaw = v.yaw;
    this.targetPitch = v.pitch;
    this.targetDistance = v.dist;
    this.targetPivot.set(...v.pivot);

    this._syncStageFxVisibility();
    this._applyStageOrganOpacity();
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
    const setOrganStyle = (key, frontOpacity, fresnelEdge = 0.0, showBackWall = false) => {
      const ref = this.organRefs[key];
      if (!ref) return;
      const trans = frontOpacity < 0.99;
      ref.mat.transparent = trans;
      ref.mat.opacity = frontOpacity;
      ref.mat.depthWrite = !trans;
      ref.mat.side = trans ? THREE.FrontSide : THREE.DoubleSide;
      ref.mat.userData.uFresnelAlpha.value = trans ? fresnelEdge : 0.0;
      ref.mesh.renderOrder = trans ? 3 : 1;
      ref.mat.needsUpdate = true;

      if (ref.backMesh) {
        ref.backMesh.visible = trans && showBackWall;
      }
    };

    // Reset all organs to solid anatomical opacity
    Object.keys(this.organRefs).forEach((k) => setOrganStyle(k, 1.0, 0.0, false));

    // Dual-layer translucent lumen window: BackSide keeps rich deep organ presence (~86% total),
    // while Fresnel FrontSide window lets food bolus, green HCl acid, and nutrients shine right through!
    if (s === 'esophagus') {
      setOrganStyle('esophagus', 0.48, 0.44, true);
    } else if (s === 'stomach') {
      setOrganStyle('stomach', 0.38, 0.50, true);
      setOrganStyle('liverLeft', 0.56, 0.34, true);
    } else if (s === 'liver') {
      setOrganStyle('gallbladder', 0.62, 0.30, true);
      setOrganStyle('stomach', 0.58, 0.32, true);
      setOrganStyle('duodenum', 0.54, 0.38, true);
    } else if (s === 'pancreas') {
      setOrganStyle('stomach', 0.48, 0.38, true);
      setOrganStyle('liverLeft', 0.56, 0.32, true);
      setOrganStyle('transverse', 0.62, 0.30, true);
      setOrganStyle('duodenum', 0.52, 0.40, true);
      setOrganStyle('pancreas', 0.68, 0.26, true);
    } else if (s === 'smallIntestine') {
      setOrganStyle('jejunum', 0.48, 0.44, true);
      setOrganStyle('ileum', 0.48, 0.44, true);
      setOrganStyle('transverse', 0.68, 0.26, true);
    } else if (s === 'largeIntestine') {
      setOrganStyle('cecum', 0.48, 0.44, true);
      setOrganStyle('transverse', 0.48, 0.44, true);
      setOrganStyle('rectum', 0.48, 0.44, true);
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
    this.targetDistance = THREE.MathUtils.clamp(this.targetDistance * factor, 0.22, 2.2);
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
        this.targetDistance = THREE.MathUtils.clamp(this.targetDistance * (1 + e.deltaY * 0.0012), 0.22, 2.2);
      },
      { passive: false }
    );
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', () => this.resize());
  }

  _updateCameraOffset() {
    if (this.width > 700) {
      const panelW = Math.min(410, this.width * 0.44);
      this.camera.setViewOffset(this.width, this.height, panelW * 0.5, 0, this.width, this.height);
    } else {
      const panelH = this.height * 0.46;
      this.camera.setViewOffset(this.width, this.height, 0, -panelH * 0.45, this.width, this.height);
    }
  }

  resize() {
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = this.width / this.height;
    this._updateCameraOffset();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }

  _updateStageAnimations(dt, elapsed) {
    this.stageTime += dt;
    const s = this.stageId;

    // 1. Mouth Chewing Animation: open wide as food enters, chew rhythmically as it breaks down
    let targetJawOpen = 0.02;
    if (s === 'mouth') {
      const p = (this.stageTime / 7.5) % 1;
      if (p < 0.28) {
        // Phase A: Selected food visibly glides from in front of face right into the open mouth
        const tIn = THREE.MathUtils.smoothstep(p / 0.28, 0, 1);
        targetJawOpen = THREE.MathUtils.lerp(0.10, 0.36, Math.sin(tIn * Math.PI * 0.65));
        this.mouthFoodHolder.visible = true;
        this.mouthFoodHolder.position.set(
          0.0,
          THREE.MathUtils.lerp(0.308, 0.320, tIn) + Math.sin(tIn * Math.PI) * 0.008,
          THREE.MathUtils.lerp(0.145, 0.072, tIn)
        );
        this.mouthFoodHolder.rotation.set(0.15 * (1 - tIn), elapsed * 0.85, 0.1 * Math.sin(tIn * Math.PI));
        this.mouthFoodHolder.scale.setScalar(1.0);
        this.mouthCrumbs.forEach((c) => {
          c.mesh.visible = false;
        });
      } else if (p < 0.88) {
        // Phase B: Mouth opens & closes chewing the selected food into crumbs + amylase saliva drops
        const chewP = (p - 0.28) / 0.60;
        const chomp = 0.5 - 0.5 * Math.cos(chewP * Math.PI * 10);
        targetJawOpen = 0.04 + chomp * 0.25;

        const foodShrink = Math.max(0.16, 1.0 - chewP * 0.84);
        this.mouthFoodHolder.visible = true;
        this.mouthFoodHolder.position.set(0.0, 0.320 - chomp * 0.002, 0.068);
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
            0.320 + Math.sin(elapsed * 5.2 + i) * 0.003,
            0.065 + Math.sin(angle) * spread * 0.58
          );
          c.mesh.scale.setScalar(0.35 + chewP * 0.9);
        });
      } else {
        // Phase C: Moistened bolus moves back toward pharynx ready for next bite
        const swallowP = (p - 0.88) / 0.12;
        targetJawOpen = THREE.MathUtils.lerp(0.12, 0.03, swallowP);
        this.mouthFoodHolder.visible = false;
        this.mouthCrumbs.forEach((c, i) => {
          c.mesh.visible = true;
          const angle = c.seed + elapsed * 2.0;
          const r = (1 - swallowP) * 0.006;
          c.mesh.position.set(
            Math.cos(angle) * r,
            THREE.MathUtils.lerp(0.320, 0.308, swallowP),
            THREE.MathUtils.lerp(0.064, 0.034, swallowP) + Math.sin(angle) * r * 0.5
          );
          c.mesh.scale.setScalar(Math.max(0.2, 1.0 - swallowP * 0.8));
        });
      }

      this.salivaDrops.forEach((d) => {
        const t = (d.phase + elapsed * 0.58) % 1;
        const start = d.sub
          ? new THREE.Vector3(d.side * 0.029, 0.292, 0.049) // Submandibular gland
          : new THREE.Vector3(d.side * 0.050, 0.340, 0.029); // Parotid gland
        const end = new THREE.Vector3(d.side * 0.004, 0.321, 0.066);
        d.mesh.position.lerpVectors(start, end, t);
      });
    }

    if (this.mouthLowerPivot) {
      this.mouthLowerPivot.rotation.x += (targetJawOpen - this.mouthLowerPivot.rotation.x) * Math.min(1, dt * 14);
    }

    if (s === 'esophagus') {
      // Slow ~8.5s transit STRICTLY INSIDE the esophagus lumen!
      const t = (this.stageTime / 8.5) % 1;
      const pos = this.esophagusCurve.getPointAt(t);
      this.esoBolus.position.copy(pos);

      // Contraction ring squeezes just above/behind the bolus, relaxation ring leads ahead!
      const tRing = Math.max(0.02, t - 0.045);
      const tAhead = Math.min(0.98, t + 0.045);
      const pRing = this.esophagusCurve.getPointAt(tRing);
      const pAhead = this.esophagusCurve.getPointAt(tAhead);
      this.esoRing.position.copy(pRing);
      this.esoRing.rotation.x = Math.PI / 2;
      this.esoRelaxHalo.position.copy(pAhead);
      this.esoRelaxHalo.rotation.x = Math.PI / 2;
    } else if (s === 'stomach') {
      // Vivid green acid sloshing, churning food chunks & effervescent HCl bubbles!
      this.acidPool.rotation.z = -0.34 + Math.sin(elapsed * 2.4) * 0.08;
      this.acidPool.scale.set(1.50 + Math.sin(elapsed * 3.1) * 0.07, 0.76 + Math.cos(elapsed * 3.1) * 0.05, 1.02);
      this.acidSurface.rotation.z = -0.22 + Math.sin(elapsed * 2.4) * 0.09;
      this.acidSurface.position.y = -0.032 + Math.sin(elapsed * 3.0) * 0.0025;

      const cycle = (this.stageTime / 8.0) % 1;
      this.stomachChunks.forEach((c) => {
        const ang = c.phase + elapsed * 2.1;
        c.mesh.position.set(
          0.046 + Math.cos(ang) * c.ring,
          -0.036 + Math.sin(ang * 1.4) * 0.013,
          0.062 + Math.sin(ang) * c.ring * 0.65
        );
        c.mesh.rotation.x += dt * 2.2;
        c.mesh.scale.setScalar(Math.max(0.38, 1.08 - cycle * 0.62));
      });

      this.acidBubbles.forEach((b) => {
        const t = (b.phase + elapsed * 0.56) % 1;
        b.mesh.position.set(0.046 + b.xOff, -0.056 + t * 0.044, 0.062 + b.zOff);
        b.mesh.scale.setScalar(0.55 + Math.sin(t * Math.PI) * 0.95);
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
        o.mesh.position.set(o.cx + o.dirX * t * 0.025, o.cy + Math.sin(t * Math.PI) * 0.006, o.cz + t * 0.016);
        o.mesh.renderOrder = t > 0.45 ? 4 : 2;
        o.mesh.material.opacity = 1.0 - t * 0.7;
      });
    } else if (s === 'largeIntestine') {
      this.fibreBalls.forEach((f) => {
        const t = (f.phase + elapsed * 0.08) % 1;
        f.mesh.position.copy(this.colonCurve.getPointAt(t));
        f.mesh.scale.setScalar(0.85 + t * 0.4);
      });
      this.waterDrops.forEach((w) => {
        const t = (w.phase + elapsed * 0.38) % 1;
        const base = this.colonCurve.getPointAt(Math.min(0.85, w.phase));
        w.mesh.position.set(base.x + w.side * t * 0.024, base.y + t * 0.011, base.z + t * 0.014);
        w.mesh.renderOrder = t > 0.45 ? 4 : 2;
        w.mesh.material.opacity = 1.0 - t * 0.72;
      });
    }

    // Subtle pulse on active organ without washing out rich reddish organ colors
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
      ref.mat.emissiveIntensity = activeKeys.includes(k) ? 0.14 + 0.06 * Math.sin(elapsed * 3.2) : 0.06;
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
