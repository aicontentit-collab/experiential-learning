import * as THREE from 'three';
import { createOpticalGridTexture, createSnellenChartTexture } from './ProceduralTextures.js';
import { computeFocalOffsets, computeLensThicknessMm } from '../game/OpticsEngine.js';

/**
 * 3D Physics Optical Bench + Corrective Lens + Dual-Meridian Ray Tracer.
 */
export class OpticalBench3D {
  constructor() {
    this.group = new THREE.Group();
    this.raysGroup = new THREE.Group();
    this.group.add(this.raysGroup);

    this.benchGridTex = createOpticalGridTexture();
    this.snellenTex = createSnellenChartTexture();

    this._buildBenchAndTarget();
    this._buildCorrectiveLensHolder();
    this._buildFocalIndicators();
  }

  _buildBenchAndTarget() {
    // Precision optical rail table beneath the eye
    const tableGeo = new THREE.BoxGeometry(8.5, 0.14, 3.6);
    const tableMat = new THREE.MeshStandardMaterial({
      map: this.benchGridTex,
      roughness: 0.38,
      metalness: 0.65
    });
    this.tableMesh = new THREE.Mesh(tableGeo, tableMat);
    this.tableMesh.position.set(-1.1, -1.65, 0);
    this.tableMesh.receiveShadow = true;
    this.group.add(this.tableMesh);

    // Optical rail track along X
    const railGeo = new THREE.BoxGeometry(6.8, 0.12, 0.34);
    const railMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.25,
      metalness: 0.88
    });
    this.railMesh = new THREE.Mesh(railGeo, railMat);
    this.railMesh.position.set(-1.4, -1.52, 0);
    this.group.add(this.railMesh);

    // Eye Pedestal mount under (0, -1.35, 0)
    const pedGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.52, 24);
    const pedMesh = new THREE.Mesh(pedGeo, railMat);
    pedMesh.position.set(0, -1.28, 0);
    this.group.add(pedMesh);

    // Distant Snellen Lightbox Target on left (-4.4)
    const boxGeo = new THREE.BoxGeometry(0.14, 1.8, 1.25);
    const boxMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.4,
      metalness: 0.7
    });
    this.targetBox = new THREE.Mesh(boxGeo, boxMat);
    this.targetBox.position.set(-4.35, 0.0, 0);
    this.group.add(this.targetBox);

    const chartGeo = new THREE.PlaneGeometry(1.12, 1.66);
    const chartMat = new THREE.MeshStandardMaterial({
      map: this.snellenTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: this.snellenTex,
      emissiveIntensity: 0.42,
      roughness: 0.3
    });
    this.chartPlane = new THREE.Mesh(chartGeo, chartMat);
    this.chartPlane.rotation.y = Math.PI / 2;
    this.chartPlane.position.set(-4.27, 0.0, 0);
    this.group.add(this.chartPlane);
  }

  _buildCorrectiveLensHolder() {
    this.lensHolderGroup = new THREE.Group();
    this.lensHolderGroup.position.set(-1.78, 0, 0);
    this.group.add(this.lensHolderGroup);

    // Precision anodized lens ring mount
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.22,
      metalness: 0.9
    });
    const mountRingGeo = new THREE.TorusGeometry(0.68, 0.032, 16, 48);
    this.mountRing = new THREE.Mesh(mountRingGeo, ringMat);
    this.mountRing.rotation.y = Math.PI / 2;
    this.lensHolderGroup.add(this.mountRing);

    // Stem connecting to optical rail
    const stemGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.92, 16);
    this.stemMesh = new THREE.Mesh(stemGeo, ringMat);
    this.stemMesh.position.set(0, -1.08, 0);
    this.lensHolderGroup.add(this.stemMesh);

    // Axis dial marker for toric / cylindrical lens orientation
    const axisGeo = new THREE.BoxGeometry(0.03, 1.46, 0.02);
    const axisMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.85
    });
    this.axisIndicator = new THREE.Mesh(axisGeo, axisMat);
    this.axisIndicator.visible = false;
    this.lensHolderGroup.add(this.axisIndicator);

    // Glass lens mesh (rebuilt dynamically when power/type/index changes)
    this.lensMaterial = new THREE.MeshPhysicalMaterial({
      color: '#d8f3ff',
      transmission: 0.92,
      transparent: true,
      opacity: 0.94,
      roughness: 0.03,
      ior: 1.50,
      thickness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      side: THREE.DoubleSide
    });
    this.correctiveLensMesh = null;
  }

  _buildFocalIndicators() {
    // Focal point glow sphere for Meridian 1 (Vertical/Cyan)
    const dotGeo = new THREE.SphereGeometry(0.055, 16, 16);
    this.focalDot1 = new THREE.Mesh(
      dotGeo,
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    this.group.add(this.focalDot1);

    // Focal point glow sphere for Meridian 2 (Horizontal/Gold)
    this.focalDot2 = new THREE.Mesh(
      dotGeo,
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    this.group.add(this.focalDot2);
  }

  /**
   * Rebuilds the 3D lathe geometry for the corrective spectacle lens
   * so concave (thick edge, thin center) vs convex (thick center, thin edge)
   * and High-Index slimming are physically visible in 3D.
   */
  updateCorrectiveLensGeometry(powerD, cylinderD, axisDeg, refractiveIndex = 1.50, coatingId = 'ar', active = true) {
    this.lensHolderGroup.visible = active;
    if (!active) return;

    if (this.correctiveLensMesh) {
      this.lensHolderGroup.remove(this.correctiveLensMesh);
      this.correctiveLensMesh.geometry.dispose();
    }

    const totalVisualPower = powerD + (cylinderD || 0) * 0.5;
    const thickness = computeLensThicknessMm(powerD, cylinderD, refractiveIndex);
    // Scale mm to 3D scene units nicely (1mm ~ 0.022 scene units)
    const centerHalf = Math.max(0.014, thickness.centerMm * 0.018);
    const edgeHalf = Math.max(0.014, thickness.edgeMm * 0.018);
    const R = 0.65;

    // Build Lathe profile rotated around X-axis (so points lie in XY, Lathe revolves around Y -> then rotate Z by 90°)
    const pts = [];
    const steps = 16;
    // Front face (from center r=0 to edge r=R)
    for (let i = 0; i <= steps; i++) {
      const r = (i / steps) * R;
      const t = (r / R) * (r / R);
      const halfT = THREE.MathUtils.lerp(centerHalf, edgeHalf, t);
      pts.push(new THREE.Vector2(r, halfT));
    }
    // Rim edge
    pts.push(new THREE.Vector2(R, -edgeHalf));
    // Back face (from edge back to center)
    for (let i = steps; i >= 0; i--) {
      const r = (i / steps) * R;
      const t = (r / R) * (r / R);
      const halfT = THREE.MathUtils.lerp(centerHalf, edgeHalf, t);
      pts.push(new THREE.Vector2(r, -halfT));
    }

    const geo = new THREE.LatheGeometry(pts, 40);
    geo.rotateZ(Math.PI / 2); // Align optical axis along X

    // Subtle coating tint & IOR
    this.lensMaterial.ior = refractiveIndex;
    if (coatingId === 'ar') {
      this.lensMaterial.color.set('#d2fff2'); // Emerald AR sheen
    } else if (coatingId === 'bluelight') {
      this.lensMaterial.color.set('#fff3d1'); // Subtle warm blue-cut tint
    } else if (coatingId === 'photochromic') {
      this.lensMaterial.color.set('#94a3b8'); // Slightly photo-tinted
    } else {
      this.lensMaterial.color.set('#e2e8f0');
    }

    this.correctiveLensMesh = new THREE.Mesh(geo, this.lensMaterial);
    // If plano (0 D), still show thin flat plano lens
    if (Math.abs(totalVisualPower) < 0.05) {
      this.correctiveLensMesh.scale.set(0.65, 1, 1);
    }
    this.lensHolderGroup.add(this.correctiveLensMesh);

    // Axis dial for astigmatic cylinder
    if (Math.abs(cylinderD || 0) >= 0.25) {
      this.axisIndicator.visible = true;
      this.axisIndicator.rotation.x = THREE.MathUtils.degToRad(axisDeg || 0);
    } else {
      this.axisIndicator.visible = false;
    }
  }

  /**
   * Rebuilds the 3D light rays passing through optional corrective lens,
   * cornea, crystalline lens, and converging inside/behind the eye.
   */
  updateRays(customer, trialRx, retinaX, useCorrectiveLens = true, showTargetRays = true) {
    // Dispose previous rays
    while (this.raysGroup.children.length > 0) {
      const child = this.raysGroup.children[0];
      this.raysGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
    }

    if (!showTargetRays) {
      this.focalDot1.visible = false;
      this.focalDot2.visible = false;
      return { focal1X: retinaX, focal2X: retinaX, focusQuality: 1 };
    }

    const effectiveRx = useCorrectiveLens
      ? trialRx
      : { sphere: 0, cylinder: 0, axis: 0, add: 0, pd: customer.pdMm };

    const { meridian1OffsetD, meridian2OffsetD, residual } = computeFocalOffsets(
      customer,
      effectiveRx
    );

    // Convert dioptric focal error to scene X displacement relative to retinaX
    // Positive offsetD = converges behind retina (+X); Negative = converges in front (-X)
    const focal1X = THREE.MathUtils.clamp(retinaX + meridian1OffsetD * 0.24, -0.25, 2.25);
    const focal2X = THREE.MathUtils.clamp(retinaX + meridian2OffsetD * 0.24, -0.25, 2.25);

    this.focalDot1.visible = true;
    this.focalDot1.position.set(focal1X, 0, 0);

    const hasDualMeridian = Math.abs(focal1X - focal2X) > 0.035;
    this.focalDot2.visible = hasDualMeridian;
    this.focalDot2.position.set(focal2X, 0, 0);

    // Color focal dot green when snapped onto retina!
    const focusQuality = Math.max(0, 1 - residual.totalBlurD / 2.5);
    this.focalDot1.material.color.set(
      Math.abs(focal1X - retinaX) < 0.055 ? '#34d399' : '#38bdf8'
    );

    const lensX = -1.78;
    const corneaX = -1.14;
    const crystalX = -0.62;
    const startX = -4.22;

    // Helper to draw a segmented glowing ray tube
    const addRay = (points, colorHex, radius = 0.011, opacity = 0.85) => {
      const curve = new THREE.CatmullRomCurve3(points);
      const geo = new THREE.TubeGeometry(curve, 24, radius, 6, false);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity
      });
      this.raysGroup.add(new THREE.Mesh(geo, mat));
    };

    // Vertical / Principal Meridian 1 rays (in XY plane)
    const heights = [-0.42, -0.21, 0, 0.21, 0.42];
    const specBend1 = useCorrectiveLens ? -effectiveRx.sphere * 0.022 : 0;

    heights.forEach((h) => {
      // Near object diverges slightly if presbyopia/reading target
      const isNearTask = customer.targetAdd > 0;
      const startY = isNearTask ? h * 0.25 : h;
      const yAtLens = h * (isNearTask ? 0.92 : 1.0);
      const yAtCornea = THREE.MathUtils.clamp(yAtLens * (1 + specBend1), -0.46, 0.46);
      const yAtCrystal = yAtCornea * 0.72;

      // Extrapolate ray through focal1X to endX = max(retinaX + 0.12, focal1X + 0.15)
      const endX = focal1X > retinaX ? focal1X + 0.08 : retinaX;
      const tEnd = (endX - crystalX) / Math.max(0.15, focal1X - crystalX);
      const endY = yAtCrystal * (1 - tEnd);

      const pts = [new THREE.Vector3(startX, startY, 0)];
      if (useCorrectiveLens) {
        pts.push(new THREE.Vector3(lensX, yAtLens, 0));
      }
      pts.push(new THREE.Vector3(corneaX, yAtCornea, 0));
      pts.push(new THREE.Vector3(crystalX, yAtCrystal, 0));
      pts.push(new THREE.Vector3(focal1X, 0, 0));
      if (endX > focal1X + 0.02) {
        pts.push(new THREE.Vector3(endX, endY, 0));
      }

      const rayColor = Math.abs(focal1X - retinaX) < 0.055 ? '#34d399' : '#38bdf8';
      addRay(pts, rayColor, h === 0 ? 0.008 : 0.012, h === 0 ? 0.45 : 0.88);
    });

    // Horizontal / Orthogonal Meridian 2 rays (in XZ plane, shown when astigmatism exists!)
    if (hasDualMeridian || Math.abs(customer.targetCylinder || 0) > 0.1) {
      const zOffsets = [-0.36, 0.36];
      const specBend2 = useCorrectiveLens
        ? -(effectiveRx.sphere + (effectiveRx.cylinder || 0)) * 0.02
        : 0;

      zOffsets.forEach((z) => {
        const zAtCornea = THREE.MathUtils.clamp(z * (1 + specBend2), -0.42, 0.42);
        const zAtCrystal = zAtCornea * 0.72;
        const pts = [new THREE.Vector3(startX, 0, z)];
        if (useCorrectiveLens) {
          pts.push(new THREE.Vector3(lensX, 0, z));
        }
        pts.push(new THREE.Vector3(corneaX, 0, zAtCornea));
        pts.push(new THREE.Vector3(crystalX, 0, zAtCrystal));
        pts.push(new THREE.Vector3(focal2X, 0, 0));
        if (retinaX > focal2X + 0.04) {
          const tEnd = (retinaX - crystalX) / Math.max(0.15, focal2X - crystalX);
          pts.push(new THREE.Vector3(retinaX, 0, zAtCrystal * (1 - tEnd)));
        }
        addRay(pts, '#fbbf24', 0.01, 0.75);
      });
    }

    return { focal1X, focal2X, focusQuality };
  }
}
