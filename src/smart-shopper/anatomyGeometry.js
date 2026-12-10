import * as THREE from 'three';

const NORM_SCALE = 0.01; // cm to meters
const OFFSET_Y = -1.15;
const OFFSET_Z = -0.08;

/**
 * Attribution: Real 3D anatomical meshes derived from BodyParts3D / Z-Anatomy (CC-BY-SA)
 * and MediaPipe canonical face silhouette (Apache-2.0) extracted specifically for the
 * Digestive System & supportive skeleton/body frame.
 */

export function decodeGeometry(metadata, buffer) {
  const view = new DataView(buffer);
  const result = {};
  for (const item of metadata.meshes) {
    const coordinates = new Float32Array(item.nv * 3);
    for (let component = 0; component < coordinates.length; component++) {
      const axis = component % 3;
      coordinates[component] =
        item.min[axis] + (item.size[axis] * view.getUint16(item.offV + component * 2, true)) / 65535;
    }
    const indices = new Uint16Array(item.ni);
    for (let offset = 0; offset < item.ni; offset++) {
      indices[offset] = view.getUint16(item.offI + offset * 2, true);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(coordinates, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    result[item.name] = geometry;
  }
  return result;
}

export function makeCmMatrix(sourceFrame) {
  const c0 = sourceFrame.basisColumnsCm[0];
  const c1 = sourceFrame.basisColumnsCm[1];
  const c2 = sourceFrame.basisColumnsCm[2];
  const o = sourceFrame.originCm;
  return new THREE.Matrix4().set(
    c0[0], c1[0], c2[0], o[0],
    c0[1], c1[1], c2[1], o[1],
    c0[2], c1[2], c2[2], o[2],
    0,     0,     0,     1
  );
}

export function makeCmToViewerMatrix() {
  return new THREE.Matrix4()
    .makeTranslation(0, OFFSET_Y, OFFSET_Z)
    .multiply(new THREE.Matrix4().makeScale(NORM_SCALE, NORM_SCALE, NORM_SCALE));
}

export function mergeBufferGeometries(geometries) {
  const valid = geometries.filter((g) => g && g.attributes?.position?.count > 0);
  if (valid.length === 0) return new THREE.BufferGeometry();
  if (valid.length === 1) return valid[0].clone();

  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of valid) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const indices = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  let vertOffset = 0;
  let idxOffset = 0;
  for (const g of valid) {
    const pos = g.attributes.position.array;
    positions.set(pos, vertOffset * 3);
    const nv = g.attributes.position.count;
    if (g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i++) {
        indices[idxOffset + i] = idx[i] + vertOffset;
      }
      idxOffset += idx.length;
    } else {
      for (let i = 0; i < nv; i++) {
        indices[idxOffset + i] = vertOffset + i;
      }
      idxOffset += nv;
    }
    vertOffset += nv;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export function splitGeometryByTriangles(geometry, classifyTriangle) {
  if (!geometry?.index || !geometry.attributes?.position) return {};
  const pos = geometry.attributes.position;
  const idx = geometry.index.array;
  const nv = pos.count;
  const trisByBucket = new Map();

  for (let i = 0; i < idx.length; i += 3) {
    const i0 = idx[i];
    const i1 = idx[i + 1];
    const i2 = idx[i + 2];
    const cx = (pos.getX(i0) + pos.getX(i1) + pos.getX(i2)) / 3;
    const cy = (pos.getY(i0) + pos.getY(i1) + pos.getY(i2)) / 3;
    const cz = (pos.getZ(i0) + pos.getZ(i1) + pos.getZ(i2)) / 3;
    const bucket = classifyTriangle({ cx, cy, cz, i0, i1, i2 });
    if (!bucket) continue;
    if (!trisByBucket.has(bucket)) trisByBucket.set(bucket, []);
    trisByBucket.get(bucket).push(i0, i1, i2);
  }

  const result = {};
  for (const [bucket, triIndices] of trisByBucket.entries()) {
    const remap = new Int32Array(nv).fill(-1);
    const coords = [];
    const localIdx = [];
    for (let i = 0; i < triIndices.length; i++) {
      const oldV = triIndices[i];
      let newV = remap[oldV];
      if (newV < 0) {
        newV = coords.length / 3;
        remap[oldV] = newV;
        coords.push(pos.getX(oldV), pos.getY(oldV), pos.getZ(oldV));
      }
      localIdx.push(newV);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(coords), 3));
    const IndexArray = coords.length / 3 > 65535 ? Uint32Array : Uint16Array;
    g.setIndex(new THREE.BufferAttribute(new IndexArray(localIdx), 1));
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    result[bucket] = g;
  }
  return result;
}

export function splitGeometryByComponents(geometry, classifyComponent) {
  const pos = geometry.attributes.position;
  const idx = geometry.index.array;
  const nv = pos.count;

  const adj = Array.from({ length: nv }, () => []);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    const b = idx[i + 1];
    const c = idx[i + 2];
    adj[a].push(b, c);
    adj[b].push(a, c);
    adj[c].push(a, b);
  }

  const compOf = new Int32Array(nv).fill(-1);
  const compBucket = [];

  for (let i = 0; i < nv; i++) {
    if (compOf[i] >= 0) continue;
    const compId = compBucket.length;
    const q = [i];
    compOf[i] = compId;
    let sx = 0, sy = 0, sz = 0, count = 0;
    let minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;

    while (q.length > 0) {
      const u = q.pop();
      const x = pos.getX(u), y = pos.getY(u), z = pos.getZ(u);
      sx += x; sy += y; sz += z; count++;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
      for (const v of adj[u]) {
        if (compOf[v] < 0) {
          compOf[v] = compId;
          q.push(v);
        }
      }
    }

    compBucket.push(
      classifyComponent({
        cx: sx / count,
        cy: sy / count,
        cz: sz / count,
        minY,
        maxY,
        minZ,
        maxZ,
        count
      })
    );
  }

  return splitGeometryByTriangles(geometry, ({ i0 }) => compBucket[compOf[i0]]);
}

export function meshInCm(meta, geos, name) {
  const geo = geos?.[name];
  const entry = meta?.meshes?.find((m) => m.name === name);
  if (!geo || !entry?.sourceFrame) return null;
  return geo.clone().applyMatrix4(makeCmMatrix(entry.sourceFrame));
}

function flipWinding(geometry) {
  const idx = geometry.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const tmp = idx[i + 1];
    idx[i + 1] = idx[i + 2];
    idx[i + 2] = tmp;
  }
}

export function buildTorsoSkeletonParts(torsoGeo, torsoSf, cmToViewer) {
  const torsoCm = torsoGeo.clone().applyMatrix4(makeCmMatrix(torsoSf));
  const parts = splitGeometryByComponents(torsoCm, ({ cx, cy, cz, count }) => {
    if (Math.abs(cx) < 1.0) {
      if (cz > 12.0) return 'skel_ribcage';
      if (cy > 107.5) return 'spine_thoracic';
      if (cy > 92.0) return 'spine_lumbar';
      return 'spine_sacrum';
    }
    if (cy < 95.0) return 'skel_pelvis';
    if (count > 1000 && Math.abs(cx) > 10.0) return 'skel_shoulder';
    if (cy > 134.8 && Math.abs(cx) > 7.0) return 'skel_shoulder';
    return 'skel_ribcage';
  });

  for (const g of Object.values(parts)) {
    g.applyMatrix4(cmToViewer);
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
  }
  return parts;
}

export function buildHandBones(headGeos, handSourceFrames, cmToViewer) {
  const mirrorX = new THREE.Matrix4().makeScale(-1, 1, 1);
  const rightBoneGeos = [];
  const leftBoneGeos = [];

  for (const [partName, sourceFrame] of Object.entries(handSourceFrames || {})) {
    const boneGeo = headGeos[partName];
    if (!boneGeo || !sourceFrame) continue;
    const cmMatR = makeCmMatrix(sourceFrame);
    const viewerMatR = cmToViewer.clone().multiply(cmMatR);
    const viewerMatL = cmToViewer.clone().multiply(mirrorX).multiply(cmMatR);

    rightBoneGeos.push(boneGeo.clone().applyMatrix4(viewerMatR));
    const bL = boneGeo.clone().applyMatrix4(viewerMatL);
    flipWinding(bL);
    leftBoneGeos.push(bL);
  }

  return {
    hand_bones_R: mergeBufferGeometries(rightBoneGeos),
    hand_bones_L: mergeBufferGeometries(leftBoneGeos)
  };
}

function buildVariableTubeCm(controlPoints, { tubularSegments = 28, radialSegments = 14, scaleZ = 1.0, capEnds = true } = {}) {
  const pts = controlPoints.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const radii = controlPoints.map((p) => p[3] ?? 0.45);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const ringCount = tubularSegments + 1;
  const positions = [];
  const indices = [];

  function sampleRadius(t) {
    const scaled = t * (radii.length - 1);
    const i0 = Math.min(radii.length - 1, Math.floor(scaled));
    const i1 = Math.min(radii.length - 1, i0 + 1);
    const f = scaled - i0;
    return radii[i0] * (1 - f) + radii[i1] * f;
  }

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const r = sampleRadius(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j < radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(theta) * r;
      const sin = Math.sin(theta) * r;
      positions.push(
        center.x + N.x * cos + B.x * sin,
        center.y + N.y * cos + B.y * sin,
        center.z + (N.z * cos + B.z * sin) * scaleZ
      );
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    const r0 = i * radialSegments;
    const r1 = (i + 1) * radialSegments;
    for (let j = 0; j < radialSegments; j++) {
      const jNext = (j + 1) % radialSegments;
      indices.push(r0 + j, r1 + j, r1 + jNext, r0 + j, r1 + jNext, r0 + jNext);
    }
  }

  if (capEnds) {
    const pStart = curve.getPointAt(0);
    const tStart = curve.getTangentAt(0);
    const rStart = radii[0];
    const startCenterIdx = positions.length / 3;
    positions.push(
      pStart.x - tStart.x * rStart * 0.25,
      pStart.y - tStart.y * rStart * 0.25,
      pStart.z - tStart.z * rStart * 0.25 * scaleZ
    );
    for (let j = 0; j < radialSegments; j++) {
      indices.push(startCenterIdx, (j + 1) % radialSegments, j);
    }
    const pEnd = curve.getPointAt(1);
    const tEnd = curve.getTangentAt(1);
    const rEnd = radii[radii.length - 1];
    const endCenterIdx = positions.length / 3;
    const lastRingOffset = (ringCount - 1) * radialSegments;
    positions.push(
      pEnd.x + tEnd.x * rEnd * 0.25,
      pEnd.y + tEnd.y * rEnd * 0.25,
      pEnd.z + tEnd.z * rEnd * 0.25 * scaleZ
    );
    for (let j = 0; j < radialSegments; j++) {
      indices.push(endCenterIdx, lastRingOffset + j, lastRingOffset + ((j + 1) % radialSegments));
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(indices), 1));
  geo.computeVertexNormals();
  return geo;
}

function buildEllipsoidCm(center, radii, eulerRad = [0, 0, 0], widthSegs = 14, heightSegs = 10) {
  const geo = new THREE.SphereGeometry(1, widthSegs, heightSegs);
  const mat = new THREE.Matrix4()
    .makeTranslation(center[0], center[1], center[2])
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(eulerRad[0], eulerRad[1], eulerRad[2])))
    .multiply(new THREE.Matrix4().makeScale(radii[0], radii[1], radii[2]));
  geo.applyMatrix4(mat);
  geo.computeVertexNormals();
  return geo;
}

function buildSalivaryAndPharynxCm() {
  const parts = [];
  parts.push(
    buildVariableTubeCm(
      [
        [0.0, 146.7, 16.6, 0.72],
        [0.0, 147.4, 15.2, 1.35],
        [0.0, 147.8, 13.5, 1.55],
        [0.0, 147.1, 11.8, 1.38],
        [0.0, 145.8, 11.0, 1.05]
      ],
      { tubularSegments: 18, radialSegments: 14, scaleZ: 0.72 }
    )
  );
  parts.push(
    buildVariableTubeCm(
      [
        [0.0, 151.4, 10.2, 1.15],
        [0.0, 149.2, 10.0, 1.35],
        [0.0, 147.0, 9.85, 1.42],
        [0.0, 144.6, 9.6, 1.28],
        [0.0, 142.6, 9.4, 0.96],
        [0.0, 141.1, 9.25, 0.76]
      ],
      { tubularSegments: 22, radialSegments: 14, scaleZ: 0.65 }
    )
  );
  for (const sign of [1, -1]) {
    parts.push(buildEllipsoidCm([sign * 5.05, 149.1, 10.9], [0.82, 1.65, 1.15], [0.15, sign * 0.18, -sign * 0.12]));
    parts.push(buildEllipsoidCm([sign * 4.85, 147.7, 11.4], [0.72, 1.05, 0.92], [0.1, sign * 0.12, 0]));
    parts.push(buildEllipsoidCm([sign * 4.75, 149.0, 12.6], [0.42, 0.55, 0.62]));
    parts.push(
      buildVariableTubeCm(
        [
          [sign * 4.95, 148.9, 11.8, 0.16],
          [sign * 4.8, 148.7, 13.1, 0.15],
          [sign * 4.35, 148.5, 14.2, 0.14],
          [sign * 3.15, 148.3, 14.6, 0.13]
        ],
        { tubularSegments: 14, radialSegments: 8 }
      )
    );
    parts.push(buildEllipsoidCm([sign * 2.95, 144.2, 12.9], [0.85, 0.72, 1.18], [0.22, sign * 0.25, 0]));
    parts.push(buildEllipsoidCm([sign * 2.45, 144.8, 13.6], [0.58, 0.52, 0.85], [0.18, sign * 0.2, 0]));
    parts.push(
      buildVariableTubeCm(
        [
          [sign * 2.45, 144.9, 13.7, 0.14],
          [sign * 1.75, 145.4, 14.9, 0.13],
          [sign * 0.95, 145.9, 15.9, 0.12],
          [sign * 0.38, 146.2, 16.4, 0.11]
        ],
        { tubularSegments: 12, radialSegments: 8 }
      )
    );
    parts.push(buildEllipsoidCm([sign * 1.25, 145.8, 15.6], [0.48, 0.44, 0.95], [0.15, sign * 0.38, 0]));
  }
  return mergeBufferGeometries(parts);
}

function buildStomachCm(stomachCmGeo) {
  const pyloricBridge = buildVariableTubeCm(
    [
      [-1.45, 107.65, 16.35, 1.48],
      [-2.35, 108.25, 15.75, 1.18],
      [-2.85, 108.65, 15.25, 0.98],
      [-3.35, 109.25, 14.35, 1.12]
    ],
    { tubularSegments: 14, radialSegments: 14 }
  );
  return mergeBufferGeometries([stomachCmGeo, pyloricBridge]);
}

function buildLiverLobesCm(liverCmGeo) {
  const split = splitGeometryByTriangles(liverCmGeo, ({ cx, cy }) => {
    const falciformX = -1.15 + (cy - 112.0) * 0.08;
    return cx < falciformX ? 'dig_liver_right' : 'dig_liver_left';
  });
  const rightCap = buildEllipsoidCm([-1.05, 113.2, 13.6], [0.45, 5.2, 4.1], [0.1, 0, 0.08]);
  const leftCap = buildEllipsoidCm([-0.85, 113.5, 13.8], [0.42, 4.8, 3.8], [0.1, 0, 0.08]);
  return {
    dig_liver_right: mergeBufferGeometries([split.dig_liver_right, rightCap].filter(Boolean)),
    dig_liver_left: mergeBufferGeometries([split.dig_liver_left, leftCap].filter(Boolean))
  };
}

function buildBiliaryDuctsOnlyCm() {
  return mergeBufferGeometries([
    buildVariableTubeCm(
      [
        [-3.9, 109.55, 13.4, 0.22],
        [-3.15, 109.55, 13.05, 0.2],
        [-2.6, 109.2, 12.7, 0.19],
        [-2.35, 108.85, 12.55, 0.2]
      ],
      { tubularSegments: 14, radialSegments: 10 }
    ),
    buildVariableTubeCm(
      [
        [-4.35, 112.4, 12.55, 0.16],
        [-3.45, 111.65, 12.5, 0.19],
        [-2.4, 110.95, 12.48, 0.22]
      ],
      { tubularSegments: 12, radialSegments: 10 }
    ),
    buildVariableTubeCm(
      [
        [-0.25, 112.6, 13.1, 0.16],
        [-1.25, 111.75, 12.8, 0.19],
        [-2.4, 110.95, 12.48, 0.22]
      ],
      { tubularSegments: 12, radialSegments: 10 }
    ),
    buildVariableTubeCm(
      [
        [-2.4, 110.95, 12.48, 0.25],
        [-2.35, 109.85, 12.52, 0.25],
        [-2.35, 108.85, 12.55, 0.28],
        [-2.85, 107.45, 12.4, 0.27],
        [-3.65, 105.95, 12.15, 0.25],
        [-4.75, 104.85, 12.05, 0.24],
        [-5.55, 104.55, 12.1, 0.3]
      ],
      { tubularSegments: 24, radialSegments: 10 }
    )
  ]);
}

function buildIntestineDivisionsCm(intestineCmGeo) {
  const pos = intestineCmGeo.attributes.position;
  const idx = intestineCmGeo.index.array;
  const nv = pos.count;
  const adj = Array.from({ length: nv }, () => []);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    adj[a].push(b, c);
    adj[b].push(a, c);
    adj[c].push(a, b);
  }
  const compOf = new Int32Array(nv).fill(-1);
  const compMeta = [];
  for (let i = 0; i < nv; i++) {
    if (compOf[i] >= 0) continue;
    const cid = compMeta.length;
    const q = [i];
    compOf[i] = cid;
    let sx = 0, sy = 0, sz = 0, count = 0;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    while (q.length > 0) {
      const u = q.pop();
      const x = pos.getX(u), y = pos.getY(u), z = pos.getZ(u);
      sx += x; sy += y; sz += z; count++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (const v of adj[u]) {
        if (compOf[v] < 0) {
          compOf[v] = cid;
          q.push(v);
        }
      }
    }
    const spanX = maxX - minX;
    const spanY = maxY - minY;
    let kind = 'small_coil';
    if (count >= 300 && spanX > 14.0 && spanY > 18.0) kind = 'colon_frame';
    else if (count >= 180 && maxY > 109.0) kind = 'duodenum';
    compMeta.push({ cid, count, cx: sx / count, cy: sy / count, cz: sz / count, kind });
  }

  const divisions = splitGeometryByTriangles(intestineCmGeo, ({ cx, cy, cz, i0 }) => {
    const comp = compMeta[compOf[i0]];
    if (comp.kind === 'duodenum') return 'dig_duodenum';
    if (comp.kind === 'small_coil') {
      const score = comp.cy + comp.cx * 0.65;
      return score >= 93.8 ? 'dig_jejunum' : 'dig_ileum';
    }
    if (cx < -5.8 && (cy < 103.4 || (cy < 105.0 && cz < 12.6))) return 'dig_cecum_ascending';
    if (cy > 98.2 && cx <= 7.8 && (cx < 5.0 || cz >= 13.0)) return 'dig_transverse_colon';
    return 'dig_descending_sigmoid_rectum';
  });

  const duodenalBulb = buildVariableTubeCm(
    [
      [-2.95, 108.75, 15.1, 1.05],
      [-3.45, 109.75, 14.2, 1.18],
      [-3.85, 110.05, 13.1, 1.02]
    ],
    { tubularSegments: 12, radialSegments: 14 }
  );
  const terminalIleum = buildVariableTubeCm(
    [
      [-4.35, 87.2, 13.55, 0.78],
      [-5.45, 88.85, 13.35, 0.76],
      [-6.55, 90.45, 13.05, 0.74],
      [-7.55, 91.45, 12.65, 0.82]
    ],
    { tubularSegments: 14, radialSegments: 12 }
  );
  const cecalPouch = buildEllipsoidCm([-8.35, 90.45, 12.45], [1.45, 1.65, 1.38], [0.1, 0, -0.15]);
  const vermiformAppendix = buildVariableTubeCm(
    [
      [-7.75, 89.65, 12.15, 0.34],
      [-7.35, 88.45, 11.95, 0.31],
      [-6.75, 87.25, 12.15, 0.29],
      [-6.15, 86.45, 12.55, 0.26]
    ],
    { tubularSegments: 16, radialSegments: 10 }
  );
  const rectalAmpullaAnalCanal = buildVariableTubeCm(
    [
      [-0.35, 86.65, 7.15, 1.15],
      [-0.12, 84.85, 6.55, 1.35],
      [0.0, 83.05, 6.45, 1.05],
      [0.0, 81.15, 6.25, 0.72]
    ],
    { tubularSegments: 14, radialSegments: 14 }
  );

  return {
    dig_duodenum: mergeBufferGeometries([divisions.dig_duodenum, duodenalBulb].filter(Boolean)),
    dig_jejunum: divisions.dig_jejunum,
    dig_ileum: mergeBufferGeometries([divisions.dig_ileum, terminalIleum].filter(Boolean)),
    dig_cecum_ascending: mergeBufferGeometries([divisions.dig_cecum_ascending, cecalPouch, vermiformAppendix].filter(Boolean)),
    dig_transverse_colon: divisions.dig_transverse_colon,
    dig_descending_sigmoid_rectum: mergeBufferGeometries([divisions.dig_descending_sigmoid_rectum, rectalAmpullaAnalCanal].filter(Boolean))
  };
}

export function buildDigestiveSystemGeometries({ bodyMeta, bodyGeos, extraMeta, extraGeos, cmToViewer }) {
  const liverCmGeo = meshInCm(bodyMeta, bodyGeos, 'organs_liver');
  const stomachCmGeo = meshInCm(bodyMeta, bodyGeos, 'organs_stomach');
  const intestineCmGeo = meshInCm(bodyMeta, bodyGeos, 'organs_intestine');

  const extraEsophagusCm = meshInCm(extraMeta, extraGeos, 'extra_esophagus');
  const extraGallbladderCm = meshInCm(extraMeta, extraGeos, 'extra_gallbladder');
  const extraPancreasCm = meshInCm(extraMeta, extraGeos, 'extra_pancreas');

  const cmGeometries = {
    dig_salivary_pharynx: buildSalivaryAndPharynxCm(),
    dig_esophagus: extraEsophagusCm,
    dig_stomach: buildStomachCm(stomachCmGeo),
    ...buildLiverLobesCm(liverCmGeo),
    dig_gallbladder_biliary: mergeBufferGeometries([extraGallbladderCm, buildBiliaryDuctsOnlyCm()]),
    dig_pancreas: extraPancreasCm,
    ...buildIntestineDivisionsCm(intestineCmGeo)
  };

  const viewerGeometries = {};
  for (const [name, geoCm] of Object.entries(cmGeometries)) {
    if (!geoCm) continue;
    const g = geoCm.clone().applyMatrix4(cmToViewer);
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    viewerGeometries[name] = g;
  }
  return viewerGeometries;
}
