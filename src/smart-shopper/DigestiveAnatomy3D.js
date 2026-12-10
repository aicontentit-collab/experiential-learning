import * as THREE from 'three';
import {
  buildDigestiveSystemGeometries,
  decodeGeometry,
  makeCmToViewerMatrix
} from './anatomyGeometry.js';

function createFriendlyTissueMaterial(colorHex) {
  const col = new THREE.Color(colorHex);
  return new THREE.MeshPhysicalMaterial({
    color: col,
    emissive: col.clone().multiplyScalar(0.16),
    emissiveIntensity: 0.08,
    roughness: 0.36,
    metalness: 0.02,
    clearcoat: 0.25,
    clearcoatRoughness: 0.30,
    side: THREE.DoubleSide
  });
}

function addCleanMouthParts(parentGroup, interactables, organMaterials, stomachFlags) {
  const mouthMat = createFriendlyTissueMaterial('#e37a72');
  const lipMat = createFriendlyTissueMaterial('#df726d');
  const palateMat = createFriendlyTissueMaterial('#eba199');
  const tongueMat = createFriendlyTissueMaterial('#d45d60');

  const pharynxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.324, 0.068),
    new THREE.Vector3(0.0, 0.326, 0.044),
    new THREE.Vector3(0.0, 0.321, 0.024),
    new THREE.Vector3(-0.0015, 0.296, 0.020),
    new THREE.Vector3(-0.0028, 0.262, 0.0185)
  ]);
  const pharynxGeo = new THREE.TubeGeometry(pharynxCurve, 30, 0.0112, 18, false);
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

  const lipGeo = new THREE.TorusGeometry(0.0165, 0.0046, 16, 32);
  const lipMesh = new THREE.Mesh(lipGeo, lipMat);
  lipMesh.position.set(0.0, 0.323, 0.072);
  lipMesh.scale.set(1.2, 0.7, 0.85);

  const palateGeo = new THREE.SphereGeometry(0.020, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const palateMesh = new THREE.Mesh(palateGeo, palateMat);
  palateMesh.position.set(0.0, 0.325, 0.056);
  palateMesh.scale.set(1.02, 0.72, 1.32);

  const tongueGeo = new THREE.SphereGeometry(0.0135, 18, 14);
  const tongueMesh = new THREE.Mesh(tongueGeo, tongueMat);
  tongueMesh.position.set(0.0, 0.318, 0.059);
  tongueMesh.scale.set(0.95, 0.45, 1.48);

  const meshes = [
    { mesh: pharynxMesh, mat: mouthMat },
    { mesh: lipMesh, mat: lipMat },
    { mesh: palateMesh, mat: palateMat },
    { mesh: tongueMesh, mat: tongueMat }
  ];
  meshes.forEach(({ mesh, mat }) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { organIdx: 0, organId: 'mouth' };
    parentGroup.add(mesh);
    interactables.push(mesh);
    organMaterials[0].push({ mesh, mat });
    stomachFlags.set(mat, false);
  });

  return pharynxMesh;
}

/**
 * Clean Bone-Free 3D Digestive System for Smart Food Shopper Stage 3:
 * - Zero skull, ribcage, skeleton, limbs, or skin veils
 * - 7 core organs (Mouth, Esophagus, Stomach, Liver, Pancreas, Small Intestine, Large Intestine)
 * - Slow nutrient absorption tracer & soft studio shadow floor matching Eye Explorer
 */
export class DigestiveAnatomy3D {
  constructor() {
    this.group = new THREE.Group();
    this.modelRoot = new THREE.Group();
    this.modelRoot.scale.setScalar(5.0);
    this.modelRoot.position.set(0, 0.25, -0.2);
    this.group.add(this.modelRoot);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -1.78, 0);
    shadowPlane.receiveShadow = true;
    this.group.add(shadowPlane);

    this.interactables = [];
    this.organMaterials = [[], [], [], [], [], [], []];
    this.stomachFlags = new Map();
    this.nutrientOrbs = [];
    this.bileOrbs = [];
    this.enzymeOrbs = [];
    this.activeNutrientColor = '#10b981';
    this.activeOrganIdx = -1;
    this.callouts = this._defaultCallouts();
    this.digestSpline = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.85, 0.2),
      new THREE.Vector3(0, 1.5, -0.05),
      new THREE.Vector3(0.02, 0.85, -0.04),
      new THREE.Vector3(0.22, 0.15, 0.12),
      new THREE.Vector3(-0.22, -0.15, 0.08),
      new THREE.Vector3(0.10, -0.55, 0.16),
      new THREE.Vector3(-0.28, -0.68, 0.12),
      new THREE.Vector3(0.02, -0.40, 0.22),
      new THREE.Vector3(0.32, -0.72, 0.08),
      new THREE.Vector3(0.0, -1.25, -0.05)
    ]);
    this.bileSpline = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.20, 0.02, 0.18),
      new THREE.Vector3(-0.22, -0.15, 0.08)
    ]);
    this.enzymeSpline = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.14, -0.14, 0.10),
      new THREE.Vector3(-0.20, -0.15, 0.08)
    ]);

    this._buildDigestionStream();
    this._loadRealAnatomy();
  }

  _defaultCallouts() {
    return [
      { label: 'Mouth', side: 'left', organIdx: 0, pos: new THREE.Vector3(0.0, 1.85, 0.15), labelX: -1.12, labelY: 1.88 },
      { label: 'Esophagus', side: 'right', organIdx: 1, pos: new THREE.Vector3(0.02, 1.0, -0.04), labelX: 1.05, labelY: 1.04 },
      { label: 'Liver', side: 'left', organIdx: 3, pos: new THREE.Vector3(-0.28, 0.22, 0.14), labelX: -1.22, labelY: 0.34 },
      { label: 'Stomach', side: 'right', organIdx: 2, pos: new THREE.Vector3(0.24, 0.12, 0.16), labelX: 1.16, labelY: 0.24 },
      { label: 'Pancreas', side: 'right', organIdx: 4, pos: new THREE.Vector3(0.12, -0.18, 0.10), labelX: 1.18, labelY: -0.18 },
      { label: 'Small Intestine', side: 'right', organIdx: 5, pos: new THREE.Vector3(0.08, -0.68, 0.22), labelX: 1.22, labelY: -0.70 },
      { label: 'Large Intestine', side: 'left', organIdx: 6, pos: new THREE.Vector3(-0.38, -0.74, 0.14), labelX: -1.22, labelY: -0.70 }
    ];
  }

  _buildDigestionStream() {
    const mainMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    this.bolusMesh = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 14), mainMat);
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    this.bolusHalo = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 14), haloMat);
    this.bolusMesh.renderOrder = 5;
    this.bolusHalo.renderOrder = 4;
    this.group.add(this.bolusMesh, this.bolusHalo);

    for (let i = 0; i < 10; i++) {
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 12, 10),
        new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.9 })
      );
      orb.renderOrder = 5;
      this.group.add(orb);
      this.nutrientOrbs.push({ mesh: orb, offset: i / 10 });
    }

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
      const [bodyMeta, bodyBuf, extraMeta, extraBuf] = await Promise.all([
        fetch(url('anatomy/digestive-body.json')).then((r) => r.json()),
        fetch(url('anatomy/digestive-body.bin')).then((r) => r.arrayBuffer()),
        fetch(url('anatomy/digestive-extra.json')).then((r) => r.json()),
        fetch(url('anatomy/digestive-extra.bin')).then((r) => r.arrayBuffer())
      ]);

      const bodyGeos = decodeGeometry(bodyMeta, bodyBuf);
      const extraGeos = decodeGeometry(extraMeta, extraBuf);
      const cmToViewer = makeCmToViewerMatrix();

      const digGeos = buildDigestiveSystemGeometries({ bodyMeta, bodyGeos, extraMeta, extraGeos, cmToViewer });

      const mMouth = addCleanMouthParts(this.modelRoot, this.interactables, this.organMaterials, this.stomachFlags);

      const addOrgan = (organIdx, organId, geo, colorHex, isStomach = false) => {
        if (!geo) return null;
        const mat = createFriendlyTissueMaterial(colorHex);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.renderOrder = 1;
        mesh.userData = { organIdx, organId };
        this.modelRoot.add(mesh);
        this.interactables.push(mesh);
        this.organMaterials[organIdx].push({ mesh, mat });
        this.stomachFlags.set(mat, isStomach);
        return mesh;
      };

      // Friendly Studio Medical Colors (no bones!)
      const mEsoph = addOrgan(1, 'esophagus', digGeos.dig_esophagus, '#e37a72');
      const mStomach = addOrgan(2, 'stomach', digGeos.dig_stomach, '#ec8a76', true);
      const mLiverR = addOrgan(3, 'liver', digGeos.dig_liver_right, '#b54638');
      const mLiverL = addOrgan(3, 'liver', digGeos.dig_liver_left, '#bf4f40');
      const mGall = addOrgan(3, 'liver', digGeos.dig_gallbladder_biliary, '#4c9e64');
      const mPanc = addOrgan(4, 'pancreas', digGeos.dig_pancreas, '#e8b84b');
      const mDuo = addOrgan(5, 'smallIntestine', digGeos.dig_duodenum, '#f0aa86');
      const mJej = addOrgan(5, 'smallIntestine', digGeos.dig_jejunum, '#eda37e');
      const mIle = addOrgan(5, 'smallIntestine', digGeos.dig_ileum, '#e89b75');
      const mCecum = addOrgan(6, 'largeIntestine', digGeos.dig_cecum_ascending, '#c96f59');
      const mTrans = addOrgan(6, 'largeIntestine', digGeos.dig_transverse_colon, '#cf755e');
      const mRectum = addOrgan(6, 'largeIntestine', digGeos.dig_descending_sigmoid_rectum, '#bf654f');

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

    const oralPt = getCenterLocal(refs.mMouth, 0.50, 0.85, 0.85);
    const esophPt = getCenterLocal(refs.mEsoph, 0.50, 0.55, 0.65);
    const liverPt = getCenterLocal(refs.mLiverR, 0.36, 0.55, 0.75);
    const gallPt = getCenterLocal(refs.mGall, 0.35, 0.35, 0.80);
    const stomPt = getCenterLocal(refs.mStomach, 0.60, 0.52, 0.75);
    const duoPt = getCenterLocal(refs.mDuo, 0.35, 0.55, 0.75);
    const pancPt = getCenterLocal(refs.mPanc, 0.60, 0.55, 0.75);
    const smallPt = getCenterLocal(refs.mJej, 0.58, 0.48, 0.88);
    const ilePt = getCenterLocal(refs.mIle, 0.50, 0.50, 0.75);
    const largeColonPin = getCenterLocal(refs.mCecum, 0.22, 0.56, 0.72);
    const largePt = getCenterLocal(refs.mRectum, 0.84, 0.68, 0.65);
    const transPt = getCenterLocal(refs.mTrans, 0.50, 0.52, 0.82);
    const appPt = getCenterLocal(refs.mCecum, 0.36, 0.16, 0.65);
    const rectPt = getCenterLocal(refs.mRectum, 0.25, 0.18, 0.45);
    const anusPt = getCenterLocal(refs.mRectum, 0.25, 0.04, 0.45);

    const anchorMap = {
      Mouth: oralPt,
      Esophagus: esophPt,
      Liver: liverPt,
      Stomach: stomPt,
      Pancreas: pancPt,
      'Small Intestine': smallPt,
      'Large Intestine': largeColonPin
    };

    const yOffsets = {
      Mouth: 0.05,
      Esophagus: 0.04,
      Liver: 0.12,
      Stomach: 0.10,
      Pancreas: -0.06,
      'Small Intestine': -0.08,
      'Large Intestine': 0.02
    };
    this.callouts.forEach((c) => {
      const snapped = anchorMap[c.label];
      if (snapped) {
        c.pos.copy(snapped);
        c.labelY = snapped.y + (yOffsets[c.label] || 0);
      }
    });

    const streamPts = [oralPt, esophPt, stomPt, duoPt, smallPt, ilePt, appPt, transPt, largePt, rectPt, anusPt].filter(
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

    const isIsolated = organIdx >= 0;
    this.organMaterials.forEach((items, idx) => {
      const isSelected = idx === organIdx;
      items.forEach(({ mesh, mat }) => {
        if (!isIsolated || isSelected) {
          mat.transparent = false;
          mat.opacity = 1.0;
          mat.depthWrite = true;
          mat.side = THREE.DoubleSide;
          mesh.renderOrder = 1;
        } else {
          // Low ghost opacity for all non-selected organs so the clicked part stands out clearly!
          mat.transparent = true;
          mat.opacity = 0.13;
          mat.depthWrite = false;
          mat.side = THREE.FrontSide;
          mesh.renderOrder = 3;
        }
        mat.needsUpdate = true;
      });
    });
  }

  update(elapsed) {
    const tMain = (elapsed * 0.036) % 1;
    let stageOrganIdx = 0;

    if (this.bolusMesh && this.bolusHalo) {
      const p = this.digestSpline.getPointAt(tMain);
      this.bolusMesh.position.copy(p);
      this.bolusHalo.position.copy(p);

      let colHex = '#fbbf24';
      let bolusScale = 1.0 + 0.14 * Math.sin(elapsed * 4.5);
      if (tMain < 0.12) {
        stageOrganIdx = 0;
        colHex = '#fbbf24';
        bolusScale = 1.12 + 0.16 * Math.sin(elapsed * 6);
      } else if (tMain < 0.25) {
        stageOrganIdx = 1;
        colHex = '#f59e0b';
        bolusScale = 0.92;
      } else if (tMain < 0.42) {
        stageOrganIdx = 2;
        colHex = '#f97316';
        bolusScale = 1.05 + 0.22 * Math.sin(elapsed * 5);
      } else if (tMain < 0.52) {
        stageOrganIdx = 3;
        colHex = '#eab308';
        bolusScale = 0.85;
      } else if (tMain < 0.78) {
        stageOrganIdx = 5;
        colHex = this.activeNutrientColor || '#10b981';
        bolusScale = 0.72 + 0.12 * Math.sin(elapsed * 4);
      } else {
        stageOrganIdx = 6;
        colHex = '#785a3a';
        bolusScale = 0.65;
      }

      this.bolusMesh.material.color.set(colHex);
      this.bolusHalo.material.color.set(colHex);
      this.bolusMesh.scale.setScalar(bolusScale);
      this.bolusHalo.scale.setScalar(bolusScale * (1.1 + 0.18 * Math.sin(elapsed * 4)));
    }

    this.nutrientOrbs.forEach((o) => {
      const t = (o.offset + elapsed * 0.036) % 1;
      const pos = this.digestSpline.getPointAt(t);
      o.mesh.position.copy(pos);
      const pulse = 0.75 + 0.22 * Math.sin(elapsed * 3.5 + o.offset * 10);
      o.mesh.scale.setScalar(pulse);
    });

    this.bileOrbs.forEach((b) => {
      const t = (b.offset + elapsed * 0.16) % 1;
      b.mesh.position.copy(this.bileSpline.getPointAt(t));
    });
    this.enzymeOrbs.forEach((e) => {
      const t = (e.offset + elapsed * 0.14) % 1;
      e.mesh.position.copy(this.enzymeSpline.getPointAt(t));
    });

    this.organMaterials.forEach((mats, idx) => {
      const isSelected = this.activeOrganIdx === idx;
      const isActiveBolusStage =
        this.activeOrganIdx === -1 &&
        (idx === stageOrganIdx || (stageOrganIdx === 3 && idx === 4));

      mats.forEach(({ mat }) => {
        if (!mat || !('emissiveIntensity' in mat)) return;
        if (isSelected) {
          mat.emissiveIntensity = 0.34 + 0.12 * Math.sin(elapsed * 4.0);
        } else if (isActiveBolusStage) {
          mat.emissiveIntensity = 0.22 + 0.08 * Math.sin(elapsed * 3.5);
        } else {
          mat.emissiveIntensity = 0.06;
        }
      });
    });
  }
}
