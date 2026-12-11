import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createStudioEnvironment } from '../three/StudioEnvironment.js';
import {
  MODEL_OFFSET,
  MODEL_SCALE,
  ORGAN_CALLOUTS,
  ORGAN_VIEWS,
  buildDigestiveSystemGeometries,
  decodeGeometry,
  makeCmToViewerMatrix
} from './digestiveData.js';

function createFriendlyOrganMat(colorHex) {
  const col = new THREE.Color(colorHex);
  return new THREE.MeshPhysicalMaterial({
    color: col,
    emissive: col.clone().multiplyScalar(0.14),
    emissiveIntensity: 0.08,
    roughness: 0.36,
    metalness: 0.02,
    clearcoat: 0.26,
    clearcoatRoughness: 0.28,
    side: THREE.DoubleSide
  });
}

function addCleanMouthParts(parentGroup, interactables, partMeshes) {
  const mouthGroup = new THREE.Group();
  const mouthMat = createFriendlyOrganMat('#e37a72');
  const lipMat = createFriendlyOrganMat('#df726d');
  const palateMat = createFriendlyOrganMat('#eba199');
  const tongueMat = createFriendlyOrganMat('#d45d60');

  // Smooth pharynx funnel joining mouth seamlessly into esophagus top (-0.0028, 0.2656, 0.0185)
  const pharynxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.324, 0.068),
    new THREE.Vector3(0.0, 0.326, 0.044),
    new THREE.Vector3(0.0, 0.321, 0.024),
    new THREE.Vector3(-0.0015, 0.296, 0.020),
    new THREE.Vector3(-0.0028, 0.262, 0.0185)
  ]);
  const pharynxGeo = new THREE.TubeGeometry(pharynxCurve, 30, 0.0112, 18, false);
  // Taper cleanly down to exact esophagus lumen width so there is zero visible step/seam
  const pos = pharynxGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0.316) {
      const t = THREE.MathUtils.clamp((0.316 - y) / 0.054, 0, 1);
      const ease = t * t * (3 - 2 * t);
      const centerX = THREE.MathUtils.lerp(0.0, -0.0028, ease);
      const centerZ = THREE.MathUtils.lerp(0.024, 0.0185, ease);
      const scaleXZ = THREE.MathUtils.lerp(1.0, 0.62, ease);
      pos.setX(i, centerX + (pos.getX(i) - centerX) * scaleXZ);
      pos.setZ(i, centerZ + (pos.getZ(i) - centerZ) * scaleXZ * 0.88);
    }
  }
  pharynxGeo.computeVertexNormals();
  const pharynxMesh = new THREE.Mesh(pharynxGeo, mouthMat);

  // Soft arched oral lip/opening ring at the front (+Z)
  const lipGeo = new THREE.TorusGeometry(0.0165, 0.0046, 16, 32);
  const lipMesh = new THREE.Mesh(lipGeo, lipMat);
  lipMesh.position.set(0.0, 0.323, 0.072);
  lipMesh.scale.set(1.2, 0.7, 0.85);

  // Sculpted upper oral dome (palate)
  const palateGeo = new THREE.SphereGeometry(0.020, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const palateMesh = new THREE.Mesh(palateGeo, palateMat);
  palateMesh.position.set(0.0, 0.325, 0.056);
  palateMesh.scale.set(1.02, 0.72, 1.32);

  // Friendly rosy sculpted tongue sitting inside oral floor
  const tongueGeo = new THREE.SphereGeometry(0.0135, 18, 14);
  const tongueMesh = new THREE.Mesh(tongueGeo, tongueMat);
  tongueMesh.position.set(0.0, 0.318, 0.059);
  tongueMesh.scale.set(0.95, 0.45, 1.48);

  const subMeshes = [
    { mesh: pharynxMesh, mat: mouthMat },
    { mesh: lipMesh, mat: lipMat },
    { mesh: palateMesh, mat: palateMat },
    { mesh: tongueMesh, mat: tongueMat }
  ];

  subMeshes.forEach(({ mesh, mat }) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { partId: 'mouth' };
    mouthGroup.add(mesh);
    interactables.push(mesh);
    partMeshes.mouth.push({ mesh, mat, baseColor: mat.color.clone(), isStomach: false });
  });

  parentGroup.add(mouthGroup);
}

export class DigestiveJourneyViewer {
  constructor({ canvas, onProgress, onStageTick, onSelectOrgan }) {
    this.canvas = canvas;
    this.onProgress = onProgress;
    this.onStageTick = onStageTick;
    this.onSelectOrgan = onSelectOrgan;

    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.width, this.height);

    this.scene = new THREE.Scene();
    const studio = createStudioEnvironment(this.renderer, this.scene);
    studio.shadowFloor.position.set(0, -1.42, 0);

    this.camera = new THREE.PerspectiveCamera(40, this.width / this.height, 0.05, 30);
    const initView = ORGAN_VIEWS[0];
    this.camera.position.set(...initView.cameraPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.52;
    this.controls.maxDistance = 5.5;
    this.controls.maxPolarAngle = Math.PI * 0.88;
    this.controls.target.set(...initView.target);

    this.camLerpActive = false;
    this.desiredCamPos = new THREE.Vector3(...initView.cameraPos);
    this.desiredTarget = new THREE.Vector3(...initView.target);

    // Stop camera auto-transition the moment the user drags or zooms manually
    this.controls.addEventListener('start', () => {
      this.camLerpActive = false;
    });

    // Scaled root container so the digestive organs sit nicely on the studio stage
    this.modelGroup = new THREE.Group();
    this.modelGroup.scale.setScalar(MODEL_SCALE);
    this.modelGroup.position.set(...MODEL_OFFSET);
    this.scene.add(this.modelGroup);

    this.activeOrganId = 'all';
    this.interactables = [];
    this.partMeshes = {
      mouth: [],
      esophagus: [],
      stomach: [],
      liver: [],
      pancreas: [],
      smallIntestine: [],
      largeIntestine: []
    };

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.downPt = { x: 0, y: 0 };

    this._bindEvents();
    this.clock = new THREE.Clock();
    this.rafId = requestAnimationFrame(() => this._animate());
    void this._loadModels();
  }

  async _loadModels() {
    this.onProgress?.({ percent: 20, text: 'Loading 3D digestive organs...' });
    const base = import.meta.env.BASE_URL || '/';
    const url = (p) => `${base}${p.startsWith('/') ? p.slice(1) : p}`;

    try {
      const [bodyMeta, bodyBuf, extraMeta, extraBuf] = await Promise.all([
        fetch(url('anatomy/digestive-body.json')).then((r) => r.json()),
        fetch(url('anatomy/digestive-body.bin')).then((r) => r.arrayBuffer()),
        fetch(url('anatomy/digestive-extra.json')).then((r) => r.json()),
        fetch(url('anatomy/digestive-extra.bin')).then((r) => r.arrayBuffer())
      ]);

      this.onProgress?.({ percent: 65, text: 'Building 3D digestive model...' });

      const bodyGeos = decodeGeometry(bodyMeta, bodyBuf);
      const extraGeos = decodeGeometry(extraMeta, extraBuf);
      const cmToViewer = makeCmToViewerMatrix();

      const digGeos = buildDigestiveSystemGeometries({ bodyMeta, bodyGeos, extraMeta, extraGeos, cmToViewer });

      // 1. Clean sculpted Mouth + Pharynx (no skull, no jawbones, no floating cheek stalks)
      addCleanMouthParts(this.modelGroup, this.interactables, this.partMeshes);

      const addOrganPart = (partId, geo, colorHex, isStomach = false) => {
        if (!geo) return;
        const mat = createFriendlyOrganMat(colorHex);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { partId };
        this.modelGroup.add(mesh);
        this.interactables.push(mesh);
        this.partMeshes[partId].push({ mesh, mat, baseColor: mat.color.clone(), isStomach });
      };

      // 2. Esophagus
      addOrganPart('esophagus', digGeos.dig_esophagus, '#e37a72');

      // 3. Stomach
      addOrganPart('stomach', digGeos.dig_stomach, '#ec8a76', true);

      // 4. Liver (+ gallbladder neatly tucked underneath)
      addOrganPart('liver', digGeos.dig_liver_right, '#b54638');
      addOrganPart('liver', digGeos.dig_liver_left, '#bf4f40');
      addOrganPart('liver', digGeos.dig_gallbladder_biliary, '#4c9e64');

      // 5. Pancreas
      addOrganPart('pancreas', digGeos.dig_pancreas, '#e8b84b');

      // 6. Small Intestine (lighter warm peach-apricot so it contrasts cleanly from the outer colon)
      addOrganPart('smallIntestine', digGeos.dig_duodenum, '#f0aa86');
      addOrganPart('smallIntestine', digGeos.dig_jejunum, '#eda37e');
      addOrganPart('smallIntestine', digGeos.dig_ileum, '#e89b75');

      // 7. Large Intestine (warmer rose-terracotta outer arch)
      addOrganPart('largeIntestine', digGeos.dig_cecum_ascending, '#c96f59');
      addOrganPart('largeIntestine', digGeos.dig_transverse_colon, '#cf755e');
      addOrganPart('largeIntestine', digGeos.dig_descending_sigmoid_rectum, '#bf654f');

      // Snap Large Intestine & Small Intestine callout pins directly onto outer colon & central coil surface vertices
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
          this.modelGroup.worldToLocal(vTmp);
          const sc = scoreFn(vTmp.x, vTmp.y, vTmp.z);
          if (sc > bestScore) {
            bestScore = sc;
            bestPt = [vTmp.x, vTmp.y, vTmp.z];
          }
        }
        if (bestPt) entry.anchorLocal = bestPt;
      };
      this.modelGroup.updateMatrixWorld(true);
      const smallMesh = this.partMeshes.smallIntestine[1]?.mesh; // jejunum central coil
      const largeCecumMesh = this.partMeshes.largeIntestine[0]?.mesh; // outer ascending colon on left
      setSurfaceAnchor('smallIntestine', smallMesh, (x, y, z) =>
        y >= -0.22 && y <= -0.15 ? z * 2.0 - Math.abs(x - 0.01) * 0.5 : z - 10
      );
      setSurfaceAnchor('largeIntestine', largeCecumMesh, (x, y, z) =>
        y >= -0.21 && y <= -0.145 ? -x * 1.4 + z * 1.0 : -x + z - 10
      );

      this._applyFocusStyling();
      this.onProgress?.({ percent: 100, text: 'Ready' });
    } catch (err) {
      console.error('Failed to load digestive model:', err);
      this.onProgress?.({ percent: 100, text: 'Load failed', error: err });
    }
  }

  focusOrgan(viewDef) {
    this.activeOrganId = viewDef.id;
    this.desiredCamPos.set(...viewDef.cameraPos);
    this.desiredTarget.set(...viewDef.target);
    this.camLerpActive = true;
    this._applyFocusStyling();
  }

  _applyFocusStyling() {
    const active = this.activeOrganId;
    const isIsolated = active !== 'all';
    Object.entries(this.partMeshes).forEach(([partId, items]) => {
      const isSelected = active === partId;
      items.forEach(({ mesh, mat, baseColor }) => {
        if (!isIsolated || isSelected) {
          mat.transparent = false;
          mat.opacity = 1.0;
          mat.depthWrite = true;
          mat.side = THREE.DoubleSide;
          mesh.renderOrder = 1;
          mat.emissiveIntensity = isSelected ? 0.24 : 0.08;
        } else {
          // Very low ghost opacity so ONLY the clicked organ stands out sharply!
          mat.transparent = true;
          mat.opacity = 0.13;
          mat.depthWrite = false;
          mat.side = THREE.FrontSide;
          mesh.renderOrder = 3;
          mat.emissiveIntensity = 0.02;
        }
        mat.color.copy(baseColor);
        mat.needsUpdate = true;
      });
    });
  }

  getProjectedCallouts() {
    this.camera.updateMatrixWorld();
    const out = [];
    const list = this.calloutAnchors || ORGAN_CALLOUTS;
    for (const c of list) {
      const worldPt = new THREE.Vector3(...c.anchorLocal)
        .multiplyScalar(MODEL_SCALE)
        .add(new THREE.Vector3(...MODEL_OFFSET));
      const p = worldPt.project(this.camera);
      out.push({
        id: c.id,
        label: c.label,
        visible: p.z > -1 && p.z < 1,
        sx: (p.x * 0.5 + 0.5) * this.width,
        sy: (-p.y * 0.5 + 0.5) * this.height
      });
    }
    return out;
  }

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.downPt = { x: e.clientX, y: e.clientY };
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - this.downPt.x, e.clientY - this.downPt.y) > 6) return;
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactables, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData?.partId;
        if (partId) this.onSelectOrgan?.(partId);
      }
    });

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }

  _animate() {
    this.rafId = requestAnimationFrame(() => this._animate());
    const t = this.clock.getElapsedTime();

    if (this.camLerpActive) {
      this.camera.position.lerp(this.desiredCamPos, 0.09);
      this.controls.target.lerp(this.desiredTarget, 0.09);
      if (
        this.camera.position.distanceTo(this.desiredCamPos) < 0.01 &&
        this.controls.target.distanceTo(this.desiredTarget) < 0.01
      ) {
        this.camLerpActive = false;
      }
    }

    // Subtle gentle pulse on the actively highlighted organ (only when zoomed onto an organ)
    if (this.activeOrganId !== 'all') {
      const activeList = this.partMeshes[this.activeOrganId] || [];
      const pulse = 0.24 + Math.sin(t * 3.0) * 0.06;
      activeList.forEach(({ mat }) => {
        mat.emissiveIntensity = pulse;
      });
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.onStageTick?.();
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
