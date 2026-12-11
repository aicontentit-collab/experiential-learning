import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getCanvasNDC, getLogicalPointerPos, isPortraitAutoRotated } from '../../utils/mobileOrientation.js';
import { buildEnvironment } from './buildEnvironment';
import { buildPlant } from './buildPlant';
import { createAnimationEffects } from './animations';
import { PLANT_PARTS, VIEW_MODES } from '../data/plantData';

export class PlantSceneManager {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.onPartSelect = callbacks.onPartSelect || (() => {});
    this.onPartHover = callbacks.onPartHover || (() => {});
    this.onLabelsUpdate = callbacks.onLabelsUpdate || (() => {});

    this.state = {
      selectedPart: null,
      hoveredPart: null,
      viewMode: 'all',
      activeAnimation: null,
      soilTransparent: true,
    };

    this.cameraGoal = null;
    this.pointerDownPos = { x: 0, y: 0 };
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.clock = new THREE.Clock();
    this.rafId = null;
    this.disposed = false;

    this._initScene();
    this._bindEvents();
    this._rotatedDragging = false;
    this._rotatedLastPt = { x: 0, y: 0 };
    requestAnimationFrame(() => this._onResize());
    this._animate();
  }

  _initScene() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    this.camera.position.set(0.35, 1.75, 11.4);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.container.appendChild(this.renderer.domElement);

    // Warm cheerful storybook lighting
    const hemiLight = new THREE.HemisphereLight('#E0F5FF', '#9DC97A', 0.92);
    this.scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFF7E0', 1.45);
    sunLight.position.set(-5.5, 9.5, 6.5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 28;
    sunLight.shadow.camera.left = -7;
    sunLight.shadow.camera.right = 7;
    sunLight.shadow.camera.top = 8;
    sunLight.shadow.camera.bottom = -6;
    sunLight.shadow.bias = -0.0008;
    this.scene.add(sunLight);

    // Soft fill light from front-right so cutaway soil and seeds shine clearly
    const fillLight = new THREE.DirectionalLight('#DDF3FF', 0.58);
    fillLight.position.set(6, 2, 7);
    this.scene.add(fillLight);

    // Gentle underground warm bounce light so roots are clearly visible in soil cutaway
    const soilLight = new THREE.PointLight('#FFE8C2', 0.72, 10);
    soilLight.position.set(0, -1.6, 3.4);
    this.scene.add(soilLight);

    // Touch-friendly OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.9;
    this.controls.enablePan = true;
    this.controls.panSpeed = 0.6;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 16.5;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.target.set(0, 0.85, 0);
    this.controls.update();

    // Cancel automatic camera glide if the child grabs and rotates manually
    this.controls.addEventListener('start', () => {
      this.cameraGoal = null;
    });

    // Build Environment, Plant, and Animation Effects
    this.env = buildEnvironment(this.scene);
    this.plant = buildPlant(this.scene);
    this.animFX = createAnimationEffects(this.scene, this.plant.refs, this.env);

    // Pre-allocate vector for 2D label projection
    this._projVec = new THREE.Vector3();
    this._highlightColor = new THREE.Color('#FFF176');
    this._hoverColor = new THREE.Color('#DCFCE7');
  }

  _bindEvents() {
    this._onResize = () => {
      if (!this.container || this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    this._onPointerDown = (e) => {
      const pt = getLogicalPointerPos(e, this.renderer.domElement);
      this.pointerDownPos.x = pt.x;
      this.pointerDownPos.y = pt.y;
      if (isPortraitAutoRotated()) {
        this.controls.enabled = false;
        this._rotatedDragging = true;
        this._rotatedLastPt = pt;
        this.cameraGoal = null;
      } else {
        this.controls.enabled = true;
      }
    };

    this._onPointerMove = (e) => {
      const dom = this.renderer.domElement;
      if (this._rotatedDragging && isPortraitAutoRotated()) {
        const pt = getLogicalPointerPos(e, dom);
        const dx = pt.x - this._rotatedLastPt.x;
        const dy = pt.y - this._rotatedLastPt.y;
        this._rotatedLastPt = pt;
        const offset = this.camera.position.clone().sub(this.controls.target);
        const sph = new THREE.Spherical().setFromVector3(offset);
        sph.theta -= dx * 0.0075;
        sph.phi = THREE.MathUtils.clamp(sph.phi - dy * 0.0055, this.controls.minPolarAngle, this.controls.maxPolarAngle);
        offset.setFromSpherical(sph);
        this.camera.position.copy(this.controls.target).add(offset);
        this.camera.lookAt(this.controls.target);
        return;
      }
      const partId = this._hitTest(e);
      if (partId !== this.state.hoveredPart) {
        this.state.hoveredPart = partId;
        dom.style.cursor = partId ? 'pointer' : 'grab';
        this.onPartHover(partId);
      }
    };

    this._onPointerUp = (e) => {
      const dom = this.renderer.domElement;
      this._rotatedDragging = false;
      this.controls.enabled = !isPortraitAutoRotated();
      const pt = getLogicalPointerPos(e, dom);
      const dx = pt.x - this.pointerDownPos.x;
      const dy = pt.y - this.pointerDownPos.y;
      // Treat as a tap/click only if pointer didn't drag to orbit
      if (Math.hypot(dx, dy) < 9) {
        const partId = this._hitTest(e);
        if (partId) {
          this.onPartSelect(partId);
        }
      }
    };

    window.addEventListener('resize', this._onResize);
    this._resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => this._onResize())
      : null;
    this._resizeObserver?.observe(this.container);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerup', this._onPointerUp);
  }

  _hitTest(e) {
    const ndc = getCanvasNDC(e, this.renderer.domElement);
    this.pointerNDC.x = ndc.x;
    this.pointerNDC.y = ndc.y;

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const visibleMeshes = this.plant.clickableMeshes.filter((m) => {
      let cur = m;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    });

    const hits = this.raycaster.intersectObjects(visibleMeshes, false);
    if (hits.length > 0) {
      // Prioritize fruitSeeds if pointer hit seed cluster right in front of open fruit
      const seedHit = hits.find((h) => h.object.userData.partId === 'fruitSeeds' && h.distance < hits[0].distance + 0.35);
      if (seedHit) return 'fruitSeeds';
      return hits[0].object.userData.partId || null;
    }
    return null;
  }

  setState(partialState) {
    const prevView = this.state.viewMode;
    Object.assign(this.state, partialState);

    // Update visible plant parts based on viewMode
    const modeConfig = VIEW_MODES.find((m) => m.id === this.state.viewMode) || VIEW_MODES[0];
    const visibleSet = new Set(modeConfig.visibleParts);

    Object.entries(this.plant.partGroups).forEach(([partId, group]) => {
      group.visible = visibleSet.has(partId);
    });

    // If viewMode changed, glide camera smoothly to that view's framing
    if (partialState.viewMode && partialState.viewMode !== prevView && !partialState.skipCameraMove) {
      this.focusCamera(modeConfig.cameraPos, modeConfig.cameraTarget);
    }
  }

  focusCamera(posArr, targetArr) {
    this.cameraGoal = {
      pos: new THREE.Vector3(...posArr),
      target: new THREE.Vector3(...targetArr),
    };
  }

  zoomBy(factor) {
    this.cameraGoal = null;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const nextDist = THREE.MathUtils.clamp(
      offset.length() * factor,
      this.controls.minDistance,
      this.controls.maxDistance
    );
    offset.setLength(nextDist);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  rotateBy(deltaAngle) {
    this.cameraGoal = null;
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), deltaAngle);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  resetView() {
    const modeConfig = VIEW_MODES.find((m) => m.id === this.state.viewMode) || VIEW_MODES[0];
    this.focusCamera(modeConfig.cameraPos, modeConfig.cameraTarget);
  }

  _updateHighlights(elapsed, dt) {
    const { selectedPart, hoveredPart, activeAnimation } = this.state;
    const isWaterStem = activeAnimation === 'waterStem';

    Object.entries(this.plant.partMaterials).forEach(([partId, mats]) => {
      const isSelected = selectedPart === partId;
      const isHovered = hoveredPart === partId;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.2);

      // Gentle scale pop on selected part group
      const group = this.plant.partGroups[partId];
      if (group && partId !== 'stem' && partId !== 'roots') {
        const targetScale = isSelected ? 1.07 + pulse * 0.035 : isHovered ? 1.04 : 1.0;
        group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), Math.min(1, dt * 8));
      }

      mats.forEach((mat) => {
        // Keep invisible seed hit disc invisible!
        if (mat.userData.baseOpacity === 0) return;

        // Special translucent stem during waterStem animation so kids see inside!
        if (partId === 'stem' && mat === this.plant.refs.stemMat) {
          const targetOp = isWaterStem ? 0.58 : 1.0;
          mat.transparent = true;
          mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOp, Math.min(1, dt * 6));
        }

        if (mat.emissive) {
          if (isSelected) {
            mat.emissive.lerp(this._highlightColor, Math.min(1, dt * 8));
            mat.emissiveIntensity = THREE.MathUtils.lerp(
              mat.emissiveIntensity,
              0.28 + pulse * 0.22,
              Math.min(1, dt * 8)
            );
          } else if (isHovered) {
            mat.emissive.lerp(this._hoverColor, Math.min(1, dt * 8));
            mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.2, Math.min(1, dt * 8));
          } else if (activeAnimation === 'waterRoots' && partId === 'roots') {
            mat.emissive.lerp(new THREE.Color('#38BDF8'), Math.min(1, dt * 5));
            mat.emissiveIntensity = 0.16 + pulse * 0.12;
          } else if (activeAnimation === 'sunlightLeaves' && partId === 'leaves') {
            mat.emissive.lerp(new THREE.Color('#BEF264'), Math.min(1, dt * 5));
            mat.emissiveIntensity = 0.18 + pulse * 0.12;
          } else {
            mat.emissive.lerp(mat.userData.baseEmissive, Math.min(1, dt * 6));
            mat.emissiveIntensity = THREE.MathUtils.lerp(
              mat.emissiveIntensity,
              mat.userData.baseEmissiveIntensity,
              Math.min(1, dt * 6)
            );
          }
        }
      });
    });
  }

  _updateEnvironment(elapsed, dt) {
    // Rotate sun rays gently
    this.env.sunRaysGroup.rotation.z = elapsed * 0.28;
    const sunScale = 1.0 + Math.sin(elapsed * 2.0) * 0.05;
    this.env.sunHalo.scale.setScalar(sunScale);

    // Drift fluffy clouds gently
    this.env.clouds.forEach((cloud) => {
      cloud.position.x = cloud.userData.baseX + Math.sin(elapsed * cloud.userData.speed + cloud.userData.phase) * 1.4;
    });

    // Smooth soil cutaway transparency transition
    const targetSoilOpacity = this.state.soilTransparent ? 0.2 : 0.96;
    this.env.soilVolumeMat.opacity = THREE.MathUtils.lerp(
      this.env.soilVolumeMat.opacity,
      targetSoilOpacity,
      Math.min(1, dt * 6)
    );
    this.env.soilVolumeMat.depthWrite = this.env.soilVolumeMat.opacity > 0.85;
    this.env.glassWallMat.opacity = this.state.soilTransparent ? 0.14 : 0.02;

    // Gentle bobbing of underground water droplets & downward root growth arrows
    this.env.soilWaterDroplets.forEach((drop) => {
      drop.position.y = drop.userData.baseY + Math.sin(elapsed * 2.2 + drop.userData.phase) * 0.055;
      drop.visible = this.state.soilTransparent;
    });

    this.plant.refs.rootGrowthArrows.forEach((arrow) => {
      const bob = ((elapsed * 0.8 + arrow.userData.phase) % 1);
      arrow.position.y = arrow.userData.baseY - bob * 0.22;
      arrow.scale.setScalar(0.85 + Math.sin(bob * Math.PI) * 0.3);
      arrow.visible = this.state.soilTransparent && this.plant.partGroups.roots.visible;
    });

    // Gentle breeze sway on plant leaves and bud
    this.plant.refs.leafMeshes.forEach((leaf, idx) => {
      leaf.rotation.x += Math.sin(elapsed * 1.5 + idx) * 0.00055;
    });

    // Buzzy the Bee flight animation
    const bee = this.env.beeGroup;
    const wingFlap = Math.sin(elapsed * 42) * 0.55;
    this.env.leftWing.rotation.z = 0.3 + wingFlap;
    this.env.rightWing.rotation.z = -0.3 - wingFlap;

    if (this.state.activeAnimation === 'flowerToFruit') {
      // Buzzy hovers happily around the blooming flower!
      const a = elapsed * 2.1;
      const targetPos = new THREE.Vector3(
        0.18 + Math.cos(a) * 0.72,
        4.15 + Math.sin(elapsed * 3.8) * 0.16,
        0.25 + Math.sin(a) * 0.62
      );
      bee.position.lerp(targetPos, Math.min(1, dt * 4));
      bee.lookAt(0.15, 3.72, 0.1);
    } else {
      // Gentle garden figure-8 orbit
      const t = elapsed * 0.72;
      const tx = Math.sin(t) * 2.15;
      const ty = 3.85 + Math.sin(t * 2.0) * 0.42;
      const tz = Math.cos(t) * 1.45 + 0.4;
      const nextPos = new THREE.Vector3(tx, ty, tz);
      bee.lookAt(nextPos);
      bee.position.lerp(nextPos, Math.min(1, dt * 3));
    }
  }

  _updateProjectedLabels() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;

    // Safe central viewport bounds so labels never hide behind sidebar, header, camera controls, or bottom dock
    const isDesktop = width > 860 && height > 560;
    const isCompactLandscape = height <= 560;
    const safeLeft = isDesktop ? 290 : 28;
    const safeRight = isCompactLandscape ? width - 70 : width - 48;
    const safeTop = isCompactLandscape ? 48 : 36;
    const safeBottom = isCompactLandscape
      ? height - (this.state.activeAnimation ? 92 : 58)
      : height - (this.state.activeAnimation ? 142 : 94);

    const projected = {};
    const visibleList = [];
    Object.values(PLANT_PARTS).forEach((part) => {
      const group = this.plant.partGroups[part.id];
      const isVisible = group && group.visible && (part.zone !== 'underground' || this.state.soilTransparent);
      if (!isVisible) {
        projected[part.id] = { visible: false, x: 0, y: 0 };
        return;
      }

      this._projVec.set(...part.labelOffset);
      this._projVec.project(this.camera);

      // Hide if behind camera
      if (this._projVec.z > 1) {
        projected[part.id] = { visible: false, x: 0, y: 0 };
        return;
      }

      const x = THREE.MathUtils.clamp((this._projVec.x * 0.5 + 0.5) * width, safeLeft + 36, safeRight - 36);
      const y = THREE.MathUtils.clamp((-this._projVec.y * 0.5 + 0.5) * height, safeTop, safeBottom);
      const entry = { id: part.id, visible: true, x, y };
      projected[part.id] = entry;
      visibleList.push(entry);
    });

    // Simple 2D collision separation so neighboring 3D labels (e.g. Stem vs Seeds Inside Fruit) never overlap
    const minYGap = isCompactLandscape ? 26 : 30;
    const minXDist = isCompactLandscape ? 124 : 138;
    visibleList.sort((a, b) => a.y - b.y);
    for (let i = 1; i < visibleList.length; i++) {
      for (let j = 0; j < i; j++) {
        const prev = visibleList[j];
        const cur = visibleList[i];
        if (Math.abs(cur.x - prev.x) < minXDist && Math.abs(cur.y - prev.y) < minYGap) {
          cur.y = Math.min(safeBottom, prev.y + minYGap);
        }
      }
    }

    this.onLabelsUpdate(projected);
  }

  _animate() {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(() => this._animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // Smooth camera focus glide
    if (this.cameraGoal) {
      const lerpAlpha = Math.min(1, dt * 4.5);
      this.camera.position.lerp(this.cameraGoal.pos, lerpAlpha);
      this.controls.target.lerp(this.cameraGoal.target, lerpAlpha);
      if (
        this.camera.position.distanceTo(this.cameraGoal.pos) < 0.04 &&
        this.controls.target.distanceTo(this.cameraGoal.target) < 0.04
      ) {
        this.cameraGoal = null;
      }
    }

    this.controls.update();
    this._updateEnvironment(elapsed, dt);
    this._updateHighlights(elapsed, dt);
    this.animFX.update(elapsed, dt, this.state.activeAnimation, this.state.selectedPart, this.state.viewMode);

    this.renderer.render(this.scene, this.camera);
    this._updateProjectedLabels();
  }

  dispose() {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this._resizeObserver?.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('pointermove', this._onPointerMove);
    dom.removeEventListener('pointerup', this._onPointerUp);
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
