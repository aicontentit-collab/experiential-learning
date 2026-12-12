import * as THREE from 'three';
import {
  createIrisTexture,
  createScleraTexture,
  createRetinaTexture
} from './ProceduralTextures.js';

const CUT_PHI_START = Math.PI * 0.35;
const CUT_PHI_LEN = Math.PI * 1.30;
// Anatomically, the Fovea Centralis (sharpest vision) lies slightly superior to the Optic Nerve head (blind spot)
const FOVEA_Y = 0.085;

/**
 * Anatomically accurate 3D Human Eye built cleanly around the optical X-axis:
 *   Anterior (Cornea apex)  ~ x = -1.28
 *   Limbus (Sclera meets Cornea) ~ x = -1.01, r = 0.56
 *   Posterior (Retina/Fovea) ~ x = +1.08 * axialScale
 *
 * Supports:
 * - Full Eye (realistic anterior iris/pupil/cornea + white sclera + extraocular muscles)
 * - Clean sagittal-3/4 Cutaway exposing all concentric ocular coats & anterior chamber
 * - Translucent X-Ray shell for Stage 4 internal light-ray focus animation
 * - World-space anatomical label anchors
 */
export class EyeAnatomy3D {
  constructor() {
    this.group = new THREE.Group();
    this.parts = {};
    this.interactables = [];
    this.cutaway = false;
    this.translucentMode = false;
    this.axialScale = 1.0;
    this.highlightedPart = null;

    this.scleraTex = createScleraTexture();
    this.retinaTex = createRetinaTexture();
    this.irisTex = createIrisTexture('#2f5d7c', '#63b3ed');

    this._buildMaterials();
    this._buildGeometry();
    this._buildCorrectiveLens();
    this._buildLightRays();
    this.setCutaway(false);
  }

  _buildMaterials() {
    this.materials = {
      sclera: new THREE.MeshPhysicalMaterial({
        map: this.scleraTex,
        color: '#f9f5f0',
        roughness: 0.22,
        metalness: 0.0,
        clearcoat: 0.88,
        clearcoatRoughness: 0.1,
        transparent: false,
        opacity: 1,
        side: THREE.DoubleSide
      }),
      choroid: new THREE.MeshStandardMaterial({
        color: '#6b1922',
        roughness: 0.52,
        metalness: 0.04,
        side: THREE.DoubleSide
      }),
      retina: new THREE.MeshStandardMaterial({
        map: this.retinaTex,
        roughness: 0.42,
        metalness: 0.02,
        emissive: new THREE.Color('#421107'),
        emissiveIntensity: 0.28,
        side: THREE.DoubleSide
      }),
      cornea: new THREE.MeshPhysicalMaterial({
        color: '#e8f7ff',
        transmission: 0.92,
        opacity: 0.24,
        transparent: true,
        roughness: 0.03,
        ior: 1.376,
        thickness: 0.24,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        reflectivity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false
      }),
      iris: new THREE.MeshPhysicalMaterial({
        map: this.irisTex,
        roughness: 0.42,
        metalness: 0.02,
        clearcoat: 0.22,
        side: THREE.DoubleSide
      }),
      pupil: new THREE.MeshBasicMaterial({
        color: '#020306',
        side: THREE.DoubleSide
      }),
      lens: new THREE.MeshPhysicalMaterial({
        color: '#d4f1ff',
        transmission: 0.72,
        transparent: true,
        opacity: 0.78,
        roughness: 0.06,
        ior: 1.406,
        thickness: 0.45,
        clearcoat: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false
      }),
      ciliary: new THREE.MeshStandardMaterial({
        color: '#a82c3e',
        roughness: 0.52,
        metalness: 0.05,
        side: THREE.DoubleSide
      }),
      zonule: new THREE.MeshStandardMaterial({
        color: '#cbdbe8',
        transparent: true,
        opacity: 0.75,
        roughness: 0.3
      }),
      muscle: new THREE.MeshStandardMaterial({
        color: '#c95c5a',
        roughness: 0.56,
        metalness: 0.02,
        transparent: true,
        opacity: 0.94
      }),
      opticNerve: new THREE.MeshStandardMaterial({
        color: '#e6c298',
        roughness: 0.52,
        metalness: 0.04
      }),
      foveaGlow: new THREE.MeshBasicMaterial({
        color: '#059669',
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide
      })
    };
  }

  /**
   * Build Lathe points for concentric ocular shells along Y (rotated +90° Z => -Y maps to +X posterior, +Y maps to -X anterior).
   */
  _arcLathePoints(radius, thetaStart, thetaEnd, steps = 32) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = thetaStart + (i / steps) * (thetaEnd - thetaStart);
      const r = Math.max(0.0005, radius * Math.sin(t));
      const y = -radius * Math.cos(t);
      pts.push(new THREE.Vector2(r, y));
    }
    return pts;
  }

  _buildGeometry() {
    this.axialGroup = new THREE.Group();
    this.group.add(this.axialGroup);

    // 1. Sclera Outer Shell: stops cleanly at the anterior Corneal Limbus (theta = 2.636 rad => r = 0.56, x = -1.016)
    // Offset Full Eye phiStart by Math.PI so texture seam rests at -Z (back of globe)
    const limbusTheta = Math.PI - Math.asin(0.56 / 1.16);
    const scleraPts = this._arcLathePoints(1.16, 0.001, limbusTheta, 38);
    this.scleraFullGeo = new THREE.LatheGeometry(scleraPts, 56, Math.PI, Math.PI * 2);
    this.scleraFullGeo.rotateZ(Math.PI / 2);

    this.scleraCutGeo = new THREE.LatheGeometry(scleraPts, 48, CUT_PHI_START, CUT_PHI_LEN);
    this.scleraCutGeo.rotateZ(Math.PI / 2);

    this.scleraMesh = new THREE.Mesh(this.scleraFullGeo, this.materials.sclera);
    this.scleraMesh.castShadow = true;
    this.scleraMesh.receiveShadow = true;
    this.scleraMesh.userData = {
      partId: 'sclera',
      title: 'Sclera (Fibrous Coat)',
      subtitle: 'Tough collagen outer wall maintaining globe pressure and eye shape (24.0 mm normal length).'
    };
    this.axialGroup.add(this.scleraMesh);
    this.parts.sclera = this.scleraMesh;
    this.interactables.push(this.scleraMesh);

    // 2. Smooth Extraocular Rectus Muscle strips flush over exterior sclera (hidden in cutaway)
    this.muscleGroup = new THREE.Group();
    const muscleShellPts = this._arcLathePoints(1.174, 1.05, 1.95, 16);
    [Math.PI * 0.5, Math.PI * 1.5, Math.PI].forEach((centerPhi) => {
      const stripGeo = new THREE.LatheGeometry(muscleShellPts, 10, centerPhi - 0.11, 0.22);
      stripGeo.rotateZ(Math.PI / 2);
      const band = new THREE.Mesh(stripGeo, this.materials.muscle);
      this.muscleGroup.add(band);
    });
    this.axialGroup.add(this.muscleGroup);

    // 3. Choroid Vascular Middle Coat
    const choroidPts = this._arcLathePoints(1.115, 0.001, limbusTheta - 0.04, 34);
    this.choroidCutGeo = new THREE.LatheGeometry(choroidPts, 44, CUT_PHI_START, CUT_PHI_LEN);
    this.choroidCutGeo.rotateZ(Math.PI / 2);
    this.choroidMesh = new THREE.Mesh(this.choroidCutGeo, this.materials.choroid);
    this.choroidMesh.userData = {
      partId: 'choroid',
      title: 'Choroid Layer',
      subtitle: 'Dark vascular middle layer supplying oxygen to the outer retina and absorbing stray light.'
    };
    this.axialGroup.add(this.choroidMesh);
    this.parts.choroid = this.choroidMesh;
    this.interactables.push(this.choroidMesh);

    // 4. Retina Inner Sensory Lining (extends to ora serrata near ciliary ring)
    const retinaPts = this._arcLathePoints(1.075, 0.001, Math.PI * 0.72, 34);
    this.retinaCutGeo = new THREE.LatheGeometry(retinaPts, 44, CUT_PHI_START, CUT_PHI_LEN);
    this.retinaCutGeo.rotateZ(Math.PI / 2);
    this.retinaMesh = new THREE.Mesh(this.retinaCutGeo, this.materials.retina);
    this.retinaMesh.userData = {
      partId: 'retina',
      title: 'Retina & Fovea Centralis',
      subtitle: 'Light-sensitive neural lining containing rods & cones that convert focused light into vision.'
    };
    this.axialGroup.add(this.retinaMesh);
    this.parts.retina = this.retinaMesh;
    this.interactables.push(this.retinaMesh);

    // Fovea / Macula focus reticle (superior to Optic Nerve head)
    const foveaGeo = new THREE.RingGeometry(0.032, 0.095, 32);
    this.foveaMarker = new THREE.Mesh(foveaGeo, this.materials.foveaGlow);
    this.foveaMarker.position.set(1.06, FOVEA_Y, 0);
    this.foveaMarker.rotation.y = -Math.PI / 2;
    this.axialGroup.add(this.foveaMarker);

    // 5. Optic Nerve Stalk (CN II) exiting inferior-posteriorly well below the Fovea convergence axis
    const nerveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.98, -0.27, -0.18),
      new THREE.Vector3(1.34, -0.34, -0.24),
      new THREE.Vector3(1.78, -0.43, -0.32)
    ]);
    const nerveGeo = new THREE.TubeGeometry(nerveCurve, 22, 0.145, 18, false);
    this.opticNerveMesh = new THREE.Mesh(nerveGeo, this.materials.opticNerve);
    this.opticNerveMesh.userData = {
      partId: 'opticNerve',
      title: 'Optic Nerve (CN II)',
      subtitle: 'Carries electrical impulses from over 1 million retinal ganglion cells directly to the brain.'
    };
    this.axialGroup.add(this.opticNerveMesh);
    this.parts.opticNerve = this.opticNerveMesh;
    this.interactables.push(this.opticNerveMesh);

    // Anterior Segment Group (not axially scaled like posterior sclera)
    this.anteriorGroup = new THREE.Group();
    this.group.add(this.anteriorGroup);

    // 6. Cornea Dome (Lathe dome smoothly meeting Sclera at limbus x = -1.016, r = 0.56 and bulging to x = -1.28)
    const corneaPts = [];
    const cSteps = 22;
    for (let i = 0; i <= cSteps; i++) {
      const t = i / cSteps; // 0 = apex, 1 = limbus
      const angle = t * (Math.PI / 2);
      const r = Math.max(0.0005, 0.565 * Math.sin(angle));
      const xWorld = -1.014 - 0.265 * Math.cos(angle);
      corneaPts.push(new THREE.Vector2(r, -xWorld));
    }
    this.corneaFullGeo = new THREE.LatheGeometry(corneaPts, 48, 0, Math.PI * 2);
    this.corneaFullGeo.rotateZ(Math.PI / 2);
    this.corneaCutGeo = new THREE.LatheGeometry(corneaPts, 42, CUT_PHI_START, CUT_PHI_LEN);
    this.corneaCutGeo.rotateZ(Math.PI / 2);

    this.corneaMesh = new THREE.Mesh(this.corneaFullGeo, this.materials.cornea);
    this.corneaMesh.userData = {
      partId: 'cornea',
      title: 'Cornea (n = 1.376)',
      subtitle: 'Crystal-clear front dome providing ~43 Diopters (~2/3 of total focusing power).'
    };
    this.anteriorGroup.add(this.corneaMesh);
    this.parts.cornea = this.corneaMesh;
    this.interactables.push(this.corneaMesh);

    // Subtle Limbal Ring around cornea perimeter for visual crispness
    const limbusGeo = new THREE.TorusGeometry(0.562, 0.016, 12, 48);
    limbusGeo.rotateY(-Math.PI / 2);
    this.limbusFullGeo = limbusGeo;
    const limbusCutGeo = new THREE.TorusGeometry(0.562, 0.016, 12, 40, CUT_PHI_LEN);
    limbusCutGeo.rotateY(-Math.PI / 2);
    limbusCutGeo.rotateX(-CUT_PHI_START);
    this.limbusCutGeo = limbusCutGeo;
    this.limbusMesh = new THREE.Mesh(
      this.limbusFullGeo,
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, transparent: true, opacity: 0.35 })
    );
    this.limbusMesh.position.set(-1.012, 0, 0);
    this.anteriorGroup.add(this.limbusMesh);

    // 7. Iris Collar (sits cleanly inside anterior chamber at x = -0.995, r = 0.14..0.565)
    this.irisFullGeo = new THREE.RingGeometry(0.14, 0.565, 56, 3);
    this.irisCutGeo = new THREE.RingGeometry(0.14, 0.565, 44, 3, CUT_PHI_START, CUT_PHI_LEN);
    this.irisMesh = new THREE.Mesh(this.irisFullGeo, this.materials.iris);
    this.irisMesh.rotation.y = -Math.PI / 2;
    this.irisMesh.position.set(-0.995, 0, 0);
    this.irisMesh.userData = {
      partId: 'iris',
      title: 'Iris (Colored Diaphragm)',
      subtitle: 'Pigmented muscular ring that expands or contracts the pupil to regulate incoming light.'
    };
    this.anteriorGroup.add(this.irisMesh);
    this.parts.iris = this.irisMesh;
    this.interactables.push(this.irisMesh);

    // 8. Pupil Aperture (sits slightly ahead of inner iris edge so scaling never reveals a white gap)
    this.pupilFullGeo = new THREE.CircleGeometry(0.195, 40);
    this.pupilCutGeo = new THREE.CircleGeometry(0.195, 32, CUT_PHI_START, CUT_PHI_LEN);
    this.pupilMesh = new THREE.Mesh(this.pupilFullGeo, this.materials.pupil);
    this.pupilMesh.rotation.y = -Math.PI / 2;
    this.pupilMesh.position.set(-0.999, 0, 0);
    this.pupilMesh.userData = {
      partId: 'pupil',
      title: 'Pupil Aperture',
      subtitle: 'Central opening that dilates in dim light and constricts in bright light to sharpen focus.'
    };
    this.anteriorGroup.add(this.pupilMesh);
    this.parts.pupil = this.pupilMesh;
    this.interactables.push(this.pupilMesh);

    // 9. Ciliary Body Ring (slim anatomical collar behind Iris at x = -0.84..-0.72)
    const ciliaryPts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 0.56 + Math.cos(a) * 0.048;
      const y = 0.80 + Math.sin(a) * 0.068;
      ciliaryPts.push(new THREE.Vector2(r, y));
    }
    this.ciliaryCutGeo = new THREE.LatheGeometry(ciliaryPts, 40, CUT_PHI_START, CUT_PHI_LEN);
    this.ciliaryCutGeo.rotateZ(Math.PI / 2);
    this.ciliaryFullGeo = new THREE.LatheGeometry(ciliaryPts, 44, 0, Math.PI * 2);
    this.ciliaryFullGeo.rotateZ(Math.PI / 2);
    this.ciliaryMesh = new THREE.Mesh(this.ciliaryCutGeo, this.materials.ciliary);
    this.ciliaryMesh.userData = {
      partId: 'ciliary',
      title: 'Ciliary Body & Zonules',
      subtitle: 'Ring of muscle fibers that pull or relax zonules to change the lens curvature for near/far sight.'
    };
    this.anteriorGroup.add(this.ciliaryMesh);
    this.parts.ciliary = this.ciliaryMesh;
    this.interactables.push(this.ciliaryMesh);

    // Zonular Suspensory Ligaments
    this.zonuleGroup = new THREE.Group();
    this.zonuleGroup.position.set(-0.74, 0, 0);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      // Skip cutaway wedge angles
      const normA = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      if (normA < CUT_PHI_START || normA > CUT_PHI_START + CUT_PHI_LEN) continue;
      const zGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6);
      const fiber = new THREE.Mesh(zGeo, this.materials.zonule);
      fiber.position.set(0, Math.sin(a) * 0.43, Math.cos(a) * 0.43);
      fiber.rotation.x = -a;
      this.zonuleGroup.add(fiber);
    }
    this.anteriorGroup.add(this.zonuleGroup);

    // 10. Crystalline Lens (biconvex translucent lens suspended behind pupil at x = -0.74)
    const lensGeo = new THREE.SphereGeometry(0.36, 36, 28);
    lensGeo.scale(0.46, 1.0, 1.0);
    this.lensMesh = new THREE.Mesh(lensGeo, this.materials.lens);
    this.lensMesh.position.set(-0.74, 0, 0);
    this.lensMesh.userData = {
      partId: 'lens',
      title: 'Crystalline Lens (n = 1.406)',
      subtitle: 'Flexible biological lens adding +15 to +28 D of dynamic accommodation to focus onto the fovea.'
    };
    this.anteriorGroup.add(this.lensMesh);
    this.parts.lens = this.lensMesh;
    this.interactables.push(this.lensMesh);
  }

  /**
   * 3D Corrective Trial Lens (Bi-Concave for Myopia, Bi-Convex for Hypermetropia)
   * positioned along the optical X-axis in front of the Cornea at x = -1.78.
   */
  _buildCorrectiveLens() {
    this.correctiveLensGroup = new THREE.Group();
    this.correctiveLensGroup.position.set(-1.78, 0, 0);
    this.correctiveLensGroup.visible = false;
    this.group.add(this.correctiveLensGroup);

    this.correctiveGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transmission: 0.86,
      transparent: true,
      opacity: 0.52,
      roughness: 0.04,
      ior: 1.52,
      thickness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    this.correctiveRimMat = new THREE.MeshStandardMaterial({
      color: '#0284c7',
      roughness: 0.28,
      metalness: 0.62
    });

    const initialGeo = this._createTrialLensGeometry(-2.0);
    this.correctiveGlassMesh = new THREE.Mesh(initialGeo, this.correctiveGlassMat);
    this.correctiveGlassMesh.userData = {
      partId: 'correctiveLens',
      title: 'Corrective Optical Lens',
      subtitle: 'Refracts incoming light rays before they reach the Cornea so focus lands squarely on the Retina.'
    };
    this.correctiveLensGroup.add(this.correctiveGlassMesh);
    this.parts.correctiveLens = this.correctiveGlassMesh;
    this.interactables.push(this.correctiveGlassMesh);

    const rimGeo = new THREE.TorusGeometry(0.502, 0.02, 16, 56);
    rimGeo.rotateY(-Math.PI / 2);
    this.correctiveRimMesh = new THREE.Mesh(rimGeo, this.correctiveRimMat);
    this.correctiveLensGroup.add(this.correctiveRimMesh);

    // Small optometrist trial-lens handle tab at top of rim
    const tabGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.14, 12);
    this.correctiveTabMesh = new THREE.Mesh(tabGeo, this.correctiveRimMat);
    this.correctiveTabMesh.position.set(0, 0.57, 0);
    this.correctiveLensGroup.add(this.correctiveTabMesh);

    this._lastLensProfileKey = '-2.00';
  }

  _createTrialLensGeometry(signedPowerD) {
    const R = 0.495;
    const steps = 24;
    const absP = Math.max(0.25, Math.abs(signedPowerD));
    const pts = [];

    if (signedPowerD < 0) {
      // Bi-Concave (-D): thin center, thicker curved edges
      const halfCenter = 0.022;
      const curveDepth = 0.045 + absP * 0.024;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const r = Math.max(0.0005, u * R);
        const x = -(halfCenter + curveDepth * u * u);
        pts.push(new THREE.Vector2(r, -x));
      }
      for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        const r = Math.max(0.0005, u * R);
        const x = halfCenter + curveDepth * u * u;
        pts.push(new THREE.Vector2(r, -x));
      }
    } else {
      // Bi-Convex (+D): thick bulging center, thin rim
      const halfEdge = 0.018;
      const bulge = 0.048 + absP * 0.026;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const r = Math.max(0.0005, u * R);
        const x = -(halfEdge + bulge * (1 - u * u));
        pts.push(new THREE.Vector2(r, -x));
      }
      for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        const r = Math.max(0.0005, u * R);
        const x = halfEdge + bulge * (1 - u * u);
        pts.push(new THREE.Vector2(r, -x));
      }
    }

    const geo = new THREE.LatheGeometry(pts, 48);
    geo.rotateZ(Math.PI / 2);
    return geo;
  }

  setCorrectiveLens(signedPowerD = 0) {
    const active = Math.abs(signedPowerD) >= 0.1;
    this.correctiveLensGroup.visible = active;
    if (!active) return;

    const key = signedPowerD.toFixed(2);
    if (this._lastLensProfileKey !== key) {
      this._lastLensProfileKey = key;
      const nextGeo = this._createTrialLensGeometry(signedPowerD);
      this.correctiveGlassMesh.geometry.dispose();
      this.correctiveGlassMesh.geometry = nextGeo;
    }

    const isConcave = signedPowerD < 0;
    this.correctiveRimMat.color.set(isConcave ? '#0284c7' : '#d97706');
    this.correctiveGlassMat.color.set(isConcave ? '#bae6fd' : '#fde68a');
    this.correctiveGlassMesh.userData.title = isConcave
      ? `Concave (−) Lens (${signedPowerD.toFixed(1)} D)`
      : `Convex (+) Lens (+${signedPowerD.toFixed(1)} D)`;
    this.correctiveGlassMesh.userData.subtitle = isConcave
      ? 'Thinner at the center and thicker at the edges — diverges incoming parallel rays before the Cornea to push focus back onto the Retina.'
      : 'Thicker bulging center — pre-converges incoming light rays inward before the Cornea to pull focus forward onto the Retina.';
  }

  getCorrectiveLensWorldAnchor() {
    if (!this.correctiveLensGroup.visible) return null;
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3(-1.78, 0.72, 0).applyMatrix4(this.group.matrixWorld);
  }

  /**
   * Animated 3D light rays + traveling photon pulses for Stage 4 (Vision Animation).
   */
  _buildLightRays() {
    this.rayGroup = new THREE.Group();
    this.rayGroup.visible = false;
    this.group.add(this.rayGroup);

    this.rayOffsets = [-0.26, -0.13, 0.0, 0.13, 0.26];
    this.rayMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.72
    });
    this.photonMat = new THREE.MeshBasicMaterial({
      color: '#0284c7'
    });
    this.focalSpotMat = new THREE.MeshBasicMaterial({
      color: '#059669',
      transparent: true,
      opacity: 0.88
    });

    this.rayCurves = [];
    this.rayTubes = [];
    this.photons = [];

    this.rayOffsets.forEach((yOff) => {
      const dummyCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.6, yOff, 0),
        new THREE.Vector3(-0.74, yOff * 0.72, 0),
        new THREE.Vector3(1.06, FOVEA_Y, 0)
      ]);
      const tubeGeo = new THREE.TubeGeometry(dummyCurve, 28, 0.013, 8, false);
      const tube = new THREE.Mesh(tubeGeo, this.rayMat);
      this.rayGroup.add(tube);
      this.rayTubes.push(tube);
      this.rayCurves.push(dummyCurve);

      // Two traveling photons per ray
      for (let p = 0; p < 2; p++) {
        const pGeo = new THREE.SphereGeometry(0.036, 12, 12);
        const pMesh = new THREE.Mesh(pGeo, this.photonMat);
        this.rayGroup.add(pMesh);
        this.photons.push({ mesh: pMesh, rayIdx: this.rayTubes.length - 1, phase: p * 0.5 });
      }
    });

    this.focalDot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 18), this.focalSpotMat);
    this.rayGroup.add(this.focalDot);
  }

  /**
   * Updates animated 3D refracting rays & traveling photons through optional Corrective Lens -> Cornea -> Crystalline Lens -> Retina.
   */
  setRayAnimation(enabled, conditionKey = 'normal', elapsed = 0, correctivePowerD = 0) {
    this.rayGroup.visible = enabled;
    if (!enabled) {
      this.setCorrectiveLens(0);
      this._lastRayKey = null;
      return;
    }

    const activePower = conditionKey === 'normal' ? 0 : correctivePowerD;
    this.setCorrectiveLens(activePower);

    const retinaX = 1.066 * this.axialScale;
    const foveaY = FOVEA_Y;
    // Target Rx in simulation: Myopia = -2.0 D (uncorrected focal offset -0.56), Hypermetropia = +2.0 D (uncorrected focal offset +0.48)
    let focalX = retinaX;
    if (conditionKey === 'myopia') {
      focalX = retinaX - 0.56 - activePower * 0.28;
    } else if (conditionKey === 'hyperopia') {
      focalX = retinaX + 0.48 - activePower * 0.24;
    }

    const focusError = Math.abs(focalX - retinaX);
    const isSharpOnRetina = focusError < 0.035;

    this.rayMat.color.set(isSharpOnRetina ? '#0ea5e9' : '#f59e0b');
    this.photonMat.color.set(isSharpOnRetina ? '#059669' : '#ea580c');
    this.focalSpotMat.color.set(isSharpOnRetina ? '#10b981' : '#e11d48');

    const rayKey = `${conditionKey}:${this.axialScale.toFixed(3)}:${activePower.toFixed(2)}`;
    if (this._lastRayKey !== rayKey) {
      this._lastRayKey = rayKey;
      const lensX = -1.78;
      const corneaX = -1.22;
      const crysX = -0.74;

      this.rayOffsets.forEach((yOff, idx) => {
        // Refraction at Corrective Trial Lens (x = -1.78):
        // Concave (-D) diverges rays outward; Convex (+D) pre-converges rays inward
        let corneaY = yOff;
        if (activePower < -0.05) {
          corneaY = yOff * (1.0 + Math.abs(activePower) * 0.155);
        } else if (activePower > 0.05) {
          corneaY = yOff * Math.max(0.42, 1.0 - activePower * 0.145);
        } else {
          corneaY = yOff * 0.96;
        }

        const crysY = corneaY * 0.72;
        const path = new THREE.CurvePath();

        const pStart = new THREE.Vector3(-2.95, yOff, 0);
        const pTrial = new THREE.Vector3(lensX, yOff, 0);
        const pCornea = new THREE.Vector3(corneaX, corneaY, 0);
        const pCrys = new THREE.Vector3(crysX, crysY, 0);
        const pFocal = new THREE.Vector3(focalX, foveaY, 0);

        path.add(new THREE.LineCurve3(pStart, pTrial));
        path.add(new THREE.LineCurve3(pTrial, pCornea));
        path.add(new THREE.LineCurve3(pCornea, pCrys));
        path.add(new THREE.LineCurve3(pCrys, pFocal));

        // If rays converge BEFORE the retina, show them crossing at pFocal and fanning onto the retina wall!
        if (focalX < retinaX - 0.03) {
          const slopeAfterFocal = (foveaY - crysY) / Math.max(0.15, focalX - crysX);
          const endY = foveaY + slopeAfterFocal * (retinaX - focalX);
          path.add(new THREE.LineCurve3(pFocal, new THREE.Vector3(retinaX, endY, 0)));
        }

        this.rayCurves[idx] = path;
        const nextGeo = new THREE.TubeGeometry(path, 44, 0.0125, 8, false);
        this.rayTubes[idx].geometry.dispose();
        this.rayTubes[idx].geometry = nextGeo;
      });
    }

    // Move photon particles smoothly along piecewise optical path
    const speed = 0.42;
    this.photons.forEach((p) => {
      const t = (elapsed * speed + p.phase) % 1;
      const pos = this.rayCurves[p.rayIdx].getPoint(t);
      p.mesh.position.copy(pos);
    });

    const pulse = 0.88 + Math.sin(elapsed * 5.2) * 0.16;
    this.focalDot.position.set(focalX, foveaY, 0);
    this.focalDot.scale.setScalar(pulse);
    this.setFoveaFocusQuality(isSharpOnRetina ? 0.98 : Math.max(0.25, 1 - focusError * 1.3));
  }

  setCutaway(enabled) {
    this.cutaway = enabled;
    this.scleraMesh.geometry = enabled ? this.scleraCutGeo : this.scleraFullGeo;
    this.corneaMesh.geometry = enabled ? this.corneaCutGeo : this.corneaFullGeo;
    this.limbusMesh.geometry = enabled ? this.limbusCutGeo : this.limbusFullGeo;
    this.irisMesh.geometry = enabled ? this.irisCutGeo : this.irisFullGeo;
    this.pupilMesh.geometry = enabled ? this.pupilCutGeo : this.pupilFullGeo;
    this.ciliaryMesh.geometry = enabled ? this.ciliaryCutGeo : this.ciliaryFullGeo;

    this.choroidMesh.visible = enabled;
    this.retinaMesh.visible = enabled || this.translucentMode;
    this.zonuleGroup.visible = enabled;
    this.ciliaryMesh.visible = enabled || this.translucentMode;
    this.muscleGroup.visible = !enabled && !this.translucentMode;
  }

  /**
   * Translucent Full Eye mode lets users see the outer globe shape AND animated internal rays simultaneously.
   */
  setTranslucentFull(enabled) {
    this.translucentMode = enabled;
    const mat = this.materials.sclera;
    mat.transparent = enabled;
    mat.opacity = enabled ? 0.22 : 1.0;
    mat.depthWrite = !enabled;
    mat.needsUpdate = true;

    this.materials.muscle.opacity = enabled ? 0.22 : 0.94;
    this.materials.muscle.needsUpdate = true;

    if (enabled) {
      this.setCutaway(false);
      this.retinaMesh.visible = true;
      this.ciliaryMesh.visible = true;
      this.lensMesh.visible = true;
    } else {
      this.muscleGroup.visible = true;
    }
  }

  setCustomerParams(customer) {
    if (this.irisTex) this.irisTex.dispose();
    this.irisTex = createIrisTexture(customer.irisColor, customer.irisAccent);
    this.materials.iris.map = this.irisTex;
    this.materials.iris.needsUpdate = true;

    this.axialScale = customer.axialLengthMm / 24.0;
    this.axialGroup.scale.set(this.axialScale, 1, 1);

    const toricFactor = (customer.corneaToricity || 0) * 0.04;
    this.corneaMesh.scale.set(1, 1 + toricFactor, 1 - toricFactor);

    const flex = customer.lensFlexibility ?? 0.9;
    this.materials.lens.color.set(flex < 0.45 ? '#f5e4b8' : '#d4f1ff');
  }

  setAccommodation(amount01) {
    const t = THREE.MathUtils.clamp(amount01, 0, 1);
    this.lensMesh.scale.set(1 + t * 0.34, 1 - t * 0.08, 1 - t * 0.08);
    this.ciliaryMesh.scale.set(1, 1 - t * 0.05, 1 - t * 0.05);
  }

  setPupilDilation(amount01) {
    const t = THREE.MathUtils.clamp(amount01, 0, 1);
    const s = 0.78 + t * 0.56;
    this.pupilMesh.scale.setScalar(s);
  }

  setFoveaFocusQuality(quality01) {
    this.materials.foveaGlow.opacity = THREE.MathUtils.clamp(quality01, 0, 1) * 0.85;
    this.materials.foveaGlow.color.set(quality01 > 0.85 ? '#059669' : '#0ea5e9');
  }

  highlightPart(partId) {
    this.highlightedPart = partId;
    Object.entries(this.parts).forEach(([id, mesh]) => {
      const mat = mesh.material;
      if (!mat || !('emissive' in mat)) return;
      if (id === partId) {
        mat.emissive = new THREE.Color('#0284c7');
        mat.emissiveIntensity = 0.48;
      } else {
        mat.emissive = new THREE.Color(id === 'retina' ? '#421107' : '#000000');
        mat.emissiveIntensity = id === 'retina' ? 0.28 : 0.0;
      }
    });
  }

  getRetinaWorldX() {
    return 1.07 * this.axialScale;
  }

  /**
   * Returns anatomical 3D anchor points in world space for floating HTML/SVG labels.
   */
  getPartAnchors() {
    this.group.updateMatrixWorld(true);
    const defs = [
      { id: 'cornea', label: 'Cornea', sub: '~43 D Refraction', local: new THREE.Vector3(-1.24, 0.32, 0.22), side: 'left', visibleAlways: true },
      { id: 'iris', label: 'Iris', sub: 'Pigmented Ring', local: new THREE.Vector3(-1.00, 0.44, -0.18), side: 'left', visibleAlways: true },
      { id: 'pupil', label: 'Pupil', sub: 'Light Aperture', local: new THREE.Vector3(-1.02, -0.12, 0.16), side: 'left', visibleAlways: true },
      { id: 'lens', label: 'Crystalline Lens', sub: 'Dynamic Focus', local: new THREE.Vector3(-0.74, 0.28, 0.05), side: 'top', visibleAlways: false },
      { id: 'ciliary', label: 'Ciliary Body', sub: 'Adjusts Lens Shape', local: new THREE.Vector3(-0.78, -0.56, -0.15), side: 'bottom', visibleAlways: false },
      { id: 'sclera', label: 'Sclera', sub: 'Protective Outer Coat', local: new THREE.Vector3(0.05, 1.08, -0.35), side: 'top', visibleAlways: true },
      { id: 'retina', label: 'Retina & Fovea', sub: 'Photoreceptor Layer', local: new THREE.Vector3(1.03 * this.axialScale, 0.25, -0.22), side: 'right', visibleAlways: false },
      { id: 'opticNerve', label: 'Optic Nerve', sub: 'Signal to Brain', local: new THREE.Vector3(1.60 * this.axialScale, -0.39, -0.29), side: 'right', visibleAlways: true }
    ];

    return defs
      .filter((d) => d.visibleAlways || this.cutaway || this.translucentMode)
      .map((d) => ({
        ...d,
        worldPos: d.local.clone().applyMatrix4(this.group.matrixWorld)
      }));
  }
}
