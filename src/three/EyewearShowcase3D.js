import * as THREE from 'three';
import { createIrisTexture } from './ProceduralTextures.js';
import { computeLensThicknessMm } from '../game/OpticsEngine.js';

/**
 * 3D Realistic Eyewear Showcase & Customer Bust for Stage 5 (Entrepreneurship).
 * Renders 4 distinct frame geometries, custom frame colors, realistic lens thickness
 * scaled by refractive index, and coating sheen (AR / Blue-light / Photochromic).
 */
export class EyewearShowcase3D {
  constructor() {
    this.group = new THREE.Group();
    this.glassesGroup = new THREE.Group();
    this.group.add(this.glassesGroup);

    this.irisTex = createIrisTexture('#4a2e1b', '#8a5a2b');
    this._buildPedestalAndBust();
    this._buildGlassesMaterials();
    this.updateEyewear({
      frameId: 'acetate',
      frameColor: '#2b1d14',
      materialIndex: 1.59,
      coatingId: 'ar',
      sphere: -2.0,
      cylinder: 0,
      pdMm: 64
    });
  }

  _buildPedestalAndBust() {
    // Velvet-matte studio plinth
    const plinthGeo = new THREE.CylinderGeometry(1.15, 1.32, 0.4, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.45,
      metalness: 0.45
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0, -1.6, 0);
    plinth.receiveShadow = true;
    this.group.add(plinth);

    // Brass trim ring
    const trimGeo = new THREE.TorusGeometry(1.16, 0.02, 16, 64);
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#d4af37',
      roughness: 0.25,
      metalness: 0.9
    });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.set(0, -1.4, 0);
    this.group.add(trim);

    // Sculpted Bust (Neck + Cranium + Nose Bridge + Eyes)
    this.bustMat = new THREE.MeshPhysicalMaterial({
      color: '#d6b49c',
      roughness: 0.58,
      metalness: 0.02,
      clearcoat: 0.08
    });

    const bustGroup = new THREE.Group();
    bustGroup.position.set(0, -0.1, 0);
    this.group.add(bustGroup);

    // Shoulders / Collar base
    const collarGeo = new THREE.CylinderGeometry(0.42, 0.78, 0.55, 36);
    const collar = new THREE.Mesh(collarGeo, plinthMat);
    collar.position.set(0, -1.05, 0);
    bustGroup.add(collar);

    // Neck
    const neckGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.65, 32);
    const neck = new THREE.Mesh(neckGeo, this.bustMat);
    neck.position.set(0, -0.58, -0.05);
    bustGroup.add(neck);

    // Head cranium (smooth sculpted ellipsoid)
    const headGeo = new THREE.SphereGeometry(0.68, 42, 36);
    headGeo.scale(0.84, 1.08, 0.96);
    const head = new THREE.Mesh(headGeo, this.bustMat);
    head.position.set(0, 0.14, 0);
    head.castShadow = true;
    bustGroup.add(head);

    // Subtle jaw/chin contour
    const jawGeo = new THREE.SphereGeometry(0.45, 32, 24);
    jawGeo.scale(0.86, 0.95, 0.88);
    const jaw = new THREE.Mesh(jawGeo, this.bustMat);
    jaw.position.set(0, -0.14, 0.12);
    bustGroup.add(jaw);

    // Nose bridge
    const noseGeo = new THREE.ConeGeometry(0.11, 0.34, 16);
    const nose = new THREE.Mesh(noseGeo, this.bustMat);
    nose.rotation.x = Math.PI * 0.28;
    nose.position.set(0, 0.07, 0.65);
    bustGroup.add(nose);

    // Realistic pair of eyes on the bust
    const scleraMat = new THREE.MeshPhysicalMaterial({
      color: '#f5f2ed',
      roughness: 0.15,
      clearcoat: 0.9
    });
    this.bustIrisMat = new THREE.MeshStandardMaterial({
      map: this.irisTex,
      roughness: 0.35
    });

    [-0.23, 0.23].forEach((xPos) => {
      const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.105, 24, 24), scleraMat);
      eyeBall.position.set(xPos, 0.21, 0.56);
      bustGroup.add(eyeBall);

      const irisDisc = new THREE.Mesh(new THREE.CircleGeometry(0.056, 24), this.bustIrisMat);
      irisDisc.position.set(xPos, 0.21, 0.663);
      bustGroup.add(irisDisc);

      const pupilDisc = new THREE.Mesh(
        new THREE.CircleGeometry(0.022, 16),
        new THREE.MeshBasicMaterial({ color: '#050608' })
      );
      pupilDisc.position.set(xPos, 0.21, 0.665);
      bustGroup.add(pupilDisc);
    });

    // Position glasses aligned with the bust's eyes (bustGroup y=-0.1 + eye y=0.21 = 0.11)
    this.glassesGroup.position.set(0, 0.11, 0.72);
  }

  _buildGlassesMaterials() {
    this.frameMat = new THREE.MeshPhysicalMaterial({
      color: '#2b1d14',
      roughness: 0.22,
      metalness: 0.15,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12
    });

    this.lensMat = new THREE.MeshPhysicalMaterial({
      color: '#e0f7ff',
      transmission: 0.92,
      transparent: true,
      opacity: 0.95,
      roughness: 0.03,
      ior: 1.59,
      thickness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      side: THREE.DoubleSide
    });
  }

  setCustomerLook(customer) {
    this.bustMat.color.set(customer.skinTone || '#d6b49c');
    if (this.irisTex) this.irisTex.dispose();
    this.irisTex = createIrisTexture(customer.irisColor, customer.irisAccent);
    this.bustIrisMat.map = this.irisTex;
    this.bustIrisMat.needsUpdate = true;
  }

  updateEyewear({ frameId, frameColor, materialIndex, coatingId, sphere, cylinder, pdMm }) {
    // Clear old glasses geometry
    while (this.glassesGroup.children.length > 0) {
      const ch = this.glassesGroup.children[0];
      this.glassesGroup.remove(ch);
      if (ch.geometry) ch.geometry.dispose();
    }

    this.frameMat.color.set(frameColor || '#2b1d14');
    if (frameId === 'titanium' || frameId === 'round') {
      this.frameMat.metalness = 0.88;
      this.frameMat.roughness = 0.2;
    } else {
      this.frameMat.metalness = 0.1;
      this.frameMat.roughness = 0.26;
    }

    // Coating appearance
    this.lensMat.ior = materialIndex;
    if (coatingId === 'ar') {
      this.lensMat.color.set('#cefced');
      this.lensMat.opacity = 0.92;
    } else if (coatingId === 'bluelight') {
      this.lensMat.color.set('#fef3c7');
      this.lensMat.opacity = 0.93;
    } else if (coatingId === 'photochromic') {
      this.lensMat.color.set('#64748b');
      this.lensMat.opacity = 0.88;
    } else {
      this.lensMat.color.set('#f1f5f9');
      this.lensMat.opacity = 0.96;
    }

    const thickness = computeLensThicknessMm(sphere, cylinder, materialIndex);
    const lensDepth = Math.min(0.065, Math.max(0.015, thickness.edgeMm * 0.009));

    // Rim proportions per style
    const isRound = frameId === 'round';
    const isSport = frameId === 'sport';
    const isThin = frameId === 'titanium' || isRound;
    const rimTube = isThin ? 0.014 : frameId === 'acetate' ? 0.028 : 0.022;
    const lensRx = isRound ? 0.175 : isSport ? 0.215 : 0.195;
    const lensRy = isRound ? 0.175 : isSport ? 0.135 : 0.155;
    const halfPdOffset = 0.235 + ((pdMm - 64) * 0.002);

    // Build Left & Right Lens + Rim
    [-1, 1].forEach((side) => {
      const x = side * halfPdOffset;

      // Lens disc
      const lGeo = new THREE.CylinderGeometry(lensRx, lensRx, lensDepth, 36);
      lGeo.rotateX(Math.PI / 2);
      lGeo.scale(1, lensRy / lensRx, 1);
      const lens = new THREE.Mesh(lGeo, this.lensMat);
      lens.position.set(x, 0, isSport ? -0.02 : 0);
      lens.rotation.y = isSport ? side * -0.18 : 0;
      this.glassesGroup.add(lens);

      // Frame Rim
      const rimGeo = new THREE.TorusGeometry(lensRx, rimTube, 14, 42);
      rimGeo.scale(1, lensRy / lensRx, 1);
      const rim = new THREE.Mesh(rimGeo, this.frameMat);
      rim.position.set(x, 0, isSport ? -0.02 : 0);
      rim.rotation.y = isSport ? side * -0.18 : 0;
      rim.castShadow = true;
      this.glassesGroup.add(rim);

      // Temple arm wrapping back along head
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x + side * lensRx, 0.04, -0.02),
        new THREE.Vector3(side * 0.56, 0.04, -0.25),
        new THREE.Vector3(side * 0.57, 0.02, -0.78),
        new THREE.Vector3(side * 0.54, -0.08, -0.98)
      ]);
      const armGeo = new THREE.TubeGeometry(armCurve, 20, rimTube * 0.72, 10, false);
      const arm = new THREE.Mesh(armGeo, this.frameMat);
      arm.castShadow = true;
      this.glassesGroup.add(arm);
    });

    // Nose Bridge connector
    const bridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-halfPdOffset + lensRx * 0.92, 0.03, 0),
      new THREE.Vector3(0, 0.07, 0.03),
      new THREE.Vector3(halfPdOffset - lensRx * 0.92, 0.03, 0)
    ]);
    const bridgeGeo = new THREE.TubeGeometry(bridgeCurve, 12, rimTube * 0.85, 10, false);
    const bridge = new THREE.Mesh(bridgeGeo, this.frameMat);
    this.glassesGroup.add(bridge);
  }
}
