// Exact 1:1 JS port of HydroForge dam_geometry.hpp / dam_geometry.cpp
import * as THREE from 'three';

export const TWO_PI = Math.PI * 2.0;

// Group IDs for dynamic cutaway, pressure heatmap & city lighting
export const PartGroup = {
  TERRAIN_SOLID: 0,
  CUTAWAY_SHELL: 1,
  CONDUIT_HIGH_P: 2,
  CONDUIT_VOLUTE: 3,
  CONDUIT_LOW_P: 4,
  TURBINE_STEEL: 5,
  COPPER_WINDING: 6,
  CITY_WINDOW: 7,
  WATER_SURFACE: 8,
  HV_LINE: 9,
};

// Canonical plant anchor coordinates
export const TURBINE_X = 0.0;
export const TURBINE_Y = 1.5;
export const TURBINE_Z = 14.0;
export const GEN_Y = 13.5;
export const PEN_X = -10.5;
export const PEN_TOP_Y = 29.0;
export const PEN_TOP_Z = -24.0;
export const PEN_BOT_Y = 1.5;
export const PEN_BOT_Z = 4.0;
export const SURGE_Z = -1.5;

// Lightweight Vec3 helpers matching math3d.hpp
function v3(x, y, z) { return [x, y, z]; }
function vAdd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function vSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function vScale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function vNeg(a) { return [-a[0], -a[1], -a[2]]; }
function vDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function vCross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function vLen(a) { return Math.sqrt(vDot(a, a)); }
function vNorm(a) {
  const l = vLen(a);
  return l > 1e-6 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
}
function vLerp(a, b, t) {
  return [
    a[0] * (1 - t) + b[0] * t,
    a[1] * (1 - t) + b[1] * t,
    a[2] * (1 - t) + b[2] * t,
  ];
}
function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

class MeshBuilder {
  constructor() {
    this.pos = [];
    this.norm = [];
    this.color = [];
    this.matParams = [];
    this.indices = [];
  }

  get vertexCount() {
    return this.pos.length / 3;
  }

  addVert(p, n, col, metallic, roughness, emissive, group) {
    const idx = this.pos.length / 3;
    const nn = vNorm(n);
    this.pos.push(p[0], p[1], p[2]);
    this.norm.push(nn[0], nn[1], nn[2]);
    this.color.push(col[0], col[1], col[2]);
    this.matParams.push(metallic, roughness, emissive, group);
    return idx;
  }

  addTri(a, b, c, col, met, rough, emis, grp) {
    const n = vCross(vSub(b, a), vSub(c, a));
    if (vLen(n) < 1e-7) return;
    const i0 = this.addVert(a, n, col, met, rough, emis, grp);
    const i1 = this.addVert(b, n, col, met, rough, emis, grp);
    const i2 = this.addVert(c, n, col, met, rough, emis, grp);
    this.indices.push(i0, i1, i2);
  }

  addQuad(a, b, c, d, col, met, rough, emis, grp) {
    this.addTri(a, b, c, col, met, rough, emis, grp);
    this.addTri(a, c, d, col, met, rough, emis, grp);
  }

  addBox(center, halfExt, col, met, rough, emis, grp) {
    const [x, y, z] = center;
    const [hx, hy, hz] = halfExt;
    const p000 = v3(x - hx, y - hy, z - hz);
    const p100 = v3(x + hx, y - hy, z - hz);
    const p101 = v3(x + hx, y - hy, z + hz);
    const p001 = v3(x - hx, y - hy, z + hz);
    const p010 = v3(x - hx, y + hy, z - hz);
    const p110 = v3(x + hx, y + hy, z - hz);
    const p111 = v3(x + hx, y + hy, z + hz);
    const p011 = v3(x - hx, y + hy, z + hz);

    this.addQuad(p000, p100, p101, p001, col, met, rough, emis, grp); // bottom
    this.addQuad(p011, p111, p110, p010, col, met, rough, emis, grp); // top
    this.addQuad(p001, p101, p111, p011, col, met, rough, emis, grp); // front +Z
    this.addQuad(p100, p000, p010, p110, col, met, rough, emis, grp); // back -Z
    this.addQuad(p000, p001, p011, p010, col, met, rough, emis, grp); // left -X
    this.addQuad(p101, p100, p110, p111, col, met, rough, emis, grp); // right +X
  }

  addTube(
    p0,
    p1,
    r0,
    r1,
    segs,
    col,
    met,
    rough,
    emis,
    grp,
    capEnds = true,
    ang0 = 0.0,
    ang1 = TWO_PI,
    invertNormals = false
  ) {
    const axis = vNorm(vSub(p1, p0));
    const ref = Math.abs(axis[1]) < 0.9 ? v3(0, 1, 0) : v3(0, 0, 1);
    const u = vNorm(vCross(ref, axis));
    const v = vCross(axis, u);

    for (let i = 0; i < segs; ++i) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const a0 = ang0 + (ang1 - ang0) * t0;
      const a1 = ang0 + (ang1 - ang0) * t1;
      const d0 = vAdd(vScale(u, Math.cos(a0)), vScale(v, Math.sin(a0)));
      const d1 = vAdd(vScale(u, Math.cos(a1)), vScale(v, Math.sin(a1)));
      const q00 = vAdd(p0, vScale(d0, r0));
      const q01 = vAdd(p0, vScale(d1, r0));
      const q11 = vAdd(p1, vScale(d1, r1));
      const q10 = vAdd(p1, vScale(d0, r1));

      if (!invertNormals) {
        const i0 = this.addVert(q00, d0, col, met, rough, emis, grp);
        const i1 = this.addVert(q01, d1, col, met, rough, emis, grp);
        const i2 = this.addVert(q11, d1, col, met, rough, emis, grp);
        const i3 = this.addVert(q10, d0, col, met, rough, emis, grp);
        this.indices.push(i0, i1, i2, i0, i2, i3);
      } else {
        const i0 = this.addVert(q00, vNeg(d0), col, met, rough, emis, grp);
        const i1 = this.addVert(q01, vNeg(d1), col, met, rough, emis, grp);
        const i2 = this.addVert(q11, vNeg(d1), col, met, rough, emis, grp);
        const i3 = this.addVert(q10, vNeg(d0), col, met, rough, emis, grp);
        this.indices.push(i0, i2, i1, i0, i3, i2);
      }

      if (capEnds && !invertNormals) {
        this.addTri(p0, q01, q00, col, met, rough, emis, grp);
        this.addTri(p1, q10, q11, col, met, rough, emis, grp);
      }
    }
  }

  toBufferGeometry() {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
    geom.setAttribute('aColor', new THREE.Float32BufferAttribute(this.color, 3));
    geom.setAttribute('aMatParams', new THREE.Float32BufferAttribute(this.matParams, 4));
    geom.setIndex(this.indices);
    geom.computeBoundingSphere();
    return geom;
  }
}

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function terrainNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3.0 - 2.0 * fx);
  const uz = fz * fz * (3.0 - 2.0 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}

export function evalTerrainHeight(x, z) {
  const ax = Math.abs(x);

  // Upstream reservoir basin (z < -14)
  if (z < -14.0) {
    const slope = smoothstep(32.0, 88.0, ax);
    const n1 = terrainNoise(x * 0.025, z * 0.025);
    const n2 = terrainNoise(x * 0.065 + 13.7, z * 0.065 + 4.3);
    const ridge = (n1 * 0.7 + n2 * 0.3) * 76.0 + 16.0;
    const h = -5.5 + slope * ridge;
    return ax < 46.0 ? Math.min(h, -5.0 + slope * 15.0) : h;
  }

  // Dam & plunge-pool transition zone (-14 <= z <= 50)
  const n1 = terrainNoise(x * 0.025, z * 0.025);
  const n2 = terrainNoise(x * 0.065 + 13.7, z * 0.065 + 4.3);
  const ridge = (n1 * 0.7 + n2 * 0.3) * 78.0 + 14.0;

  if (z <= 50.0) {
    const blendStraight = smoothstep(34.0, 50.0, z);

    // Canyon around powerhouse & spillway
    const gorgeHalf = 26.0;
    const slopeCanyon = smoothstep(gorgeHalf * 0.55, gorgeHalf + 55.0, ax);
    let hCanyon = -6.5 + slopeCanyon * ridge;
    if (z > -12.0 && z < 36.0 && x > -56.0 && x < 30.0) {
      hCanyon = Math.min(hCanyon, -7.5);
    }

    // Straight channel with flat riverside terraces on both sides
    const bankUp = smoothstep(14.5, 18.0, ax);
    const outerCliff = smoothstep(50.0, 96.0, ax);
    const hStraight = -4.2 + bankUp * 6.6 + outerCliff * ridge;

    return hCanyon * (1.0 - blendStraight) + hStraight * blendStraight;
  }

  // Straight downstream river (z > 50): deep center |x| <= 14.5, flat town banks 18 <= |x| <= 52 on BOTH sides
  const bankUp = smoothstep(14.5, 18.0, ax);
  const outerCliff = smoothstep(50.0, 96.0, ax);
  return -4.2 + bankUp * 6.6 + outerCliff * ridge;
}

let cachedTowers = null;
export function getTransmissionTowers() {
  if (!cachedTowers) {
    // Shifted slightly outward along the right bank edge so towers stay completely clear of riverside houses
    const xs = [40.0, 54.0, 54.0];
    const zs = [34.0, 78.0, 122.0];
    cachedTowers = xs.map((x, i) => {
      const z = zs[i];
      const y = evalTerrainHeight(x, z);
      return { base: v3(x, y, z), crossY: y + 26.0 };
    });
  }
  return cachedTowers;
}

function buildCanyonTerrain(mb) {
  const NX = 96;
  const NZ = 108;
  const xMin = -140.0;
  const xMax = 140.0;
  const zMin = -180.0;
  const zMax = 180.0;

  const evalN = (x, z) => {
    const eps = 1.6;
    const hL = evalTerrainHeight(x - eps, z);
    const hR = evalTerrainHeight(x + eps, z);
    const hD = evalTerrainHeight(x, z - eps);
    const hU = evalTerrainHeight(x, z + eps);
    return vNorm(v3(hL - hR, 2.0 * eps, hD - hU));
  };

  const base = mb.vertexCount;
  for (let iz = 0; iz <= NZ; ++iz) {
    const z = zMin + ((zMax - zMin) * iz) / NZ;
    for (let ix = 0; ix <= NX; ++ix) {
      const x = xMin + ((xMax - xMin) * ix) / NX;
      const y = evalTerrainHeight(x, z);
      const n = evalN(x, z);
      const nVar = terrainNoise(x * 0.14, z * 0.14);
      let col;
      if (y < 1.5) col = vScale(v3(0.21, 0.19, 0.16), 0.9 + 0.2 * nVar);
      else if (y < 19.0) col = vScale(v3(0.14, 0.27, 0.12), 0.85 + 0.3 * nVar);
      else if (y < 40.0) col = vScale(v3(0.28, 0.26, 0.23), 0.88 + 0.24 * nVar);
      else col = vScale(v3(0.39, 0.38, 0.36), 0.92 + 0.16 * nVar);

      if (n[1] < 0.72) col = vLerp(v3(0.26, 0.25, 0.24), col, n[1] / 0.72);
      mb.addVert(v3(x, y, z), n, col, 0.02, 0.90, 0.0, PartGroup.TERRAIN_SOLID);
    }
  }

  const stride = NX + 1;
  for (let iz = 0; iz < NZ; ++iz) {
    for (let ix = 0; ix < NX; ++ix) {
      const i00 = base + iz * stride + ix;
      const i10 = i00 + 1;
      const i01 = i00 + stride;
      const i11 = i01 + 1;
      mb.indices.push(i00, i01, i11, i00, i11, i10);
    }
  }
}

function buildDamAndSpillway(mb, intakeGate, spillGate, reservoirWater, riverWater, spillwayWater) {
  const concrete = v3(0.58, 0.57, 0.54);
  const concreteDark = v3(0.38, 0.38, 0.36);
  const steelDark = v3(0.20, 0.23, 0.27);
  const safetyYellow = v3(0.86, 0.66, 0.12);
  const gaugeWhite = v3(0.92, 0.94, 0.96);

  // Curved concrete arch-gravity dam wall spanning x = -62 .. +62
  const SEG = 28;
  for (let i = 0; i < SEG; ++i) {
    const t0 = -1.0 + (2.0 * i) / SEG;
    const t1 = -1.0 + (2.0 * (i + 1)) / SEG;
    const x0 = t0 * 62.0;
    const x1 = t1 * 62.0;
    const arch0 = -12.0 - (1.0 - t0 * t0) * 14.0;
    const arch1 = -12.0 - (1.0 - t1 * t1) * 14.0;
    const thickBot = 24.0;
    const thickTop = 8.0;
    const midX = (x0 + x1) * 0.5;

    const grp = midX > -22.0 && midX < 10.0 ? PartGroup.CUTAWAY_SHELL : PartGroup.TERRAIN_SOLID;
    const isSpillway = midX > -54.0 && midX < -24.0;
    // Lowered spillway sill crest (y = 30.5) so normal reservoir (y = 40.5) sits visibly above the sill and pours out!
    const topY = isSpillway ? 30.5 : 46.0;

    const upB0 = v3(x0, -8.0, arch0);
    const upB1 = v3(x1, -8.0, arch1);
    const upT0 = v3(x0, topY, arch0);
    const upT1 = v3(x1, topY, arch1);
    const dnB0 = v3(x0, -8.0, arch0 + thickBot);
    const dnB1 = v3(x1, -8.0, arch1 + thickBot);
    const dnT0 = v3(x0, topY, arch0 + thickTop);
    const dnT1 = v3(x1, topY, arch1 + thickTop);

    mb.addQuad(upB0, upT0, upT1, upB1, concreteDark, 0.05, 0.85, 0.0, grp);
    mb.addQuad(dnB0, dnB1, dnT1, dnT0, concrete, 0.05, 0.82, 0.0, grp);
    mb.addQuad(upT0, dnT0, dnT1, upT1, concreteDark, 0.05, 0.78, 0.0, grp);
  }

  // Crest roadway parapet / safety rail on outer span
  mb.addBox(v3(36.0, 46.9, -15.0), v3(26.0, 0.9, 0.4), safetyYellow, 0.3, 0.55, 0.0, PartGroup.TERRAIN_SOLID);

  // Upstream reservoir depth gauge marker bars (visible as water drops!)
  const gaugeLevels = [26.0, 30.0, 34.0, 38.0, 42.0];
  for (let g = 0; g < gaugeLevels.length; ++g) {
    const gy = gaugeLevels[g];
    const barCol = g % 2 === 0 ? gaugeWhite : safetyYellow;
    // Markers on upstream side of right-side dam wall and intake tower
    mb.addBox(v3(18.0, gy, -24.5), v3(4.2, 0.32, 0.25), barCol, 0.1, 0.5, 0.08, PartGroup.TERRAIN_SOLID);
    mb.addBox(v3(-10.5, gy, -30.5), v3(3.2, 0.32, 0.25), barCol, 0.1, 0.5, 0.08, PartGroup.CUTAWAY_SHELL);
    // Markers on inner faces of spillway piers (visible from front/elevated spillway view!)
    mb.addBox(v3(-52.8, gy, -15.5), v3(0.25, 0.28, 3.2), barCol, 0.1, 0.5, 0.08, PartGroup.TERRAIN_SOLID);
    mb.addBox(v3(-25.2, gy, -15.5), v3(0.25, 0.28, 3.2), barCol, 0.1, 0.5, 0.08, PartGroup.TERRAIN_SOLID);
  }

  // 3 Concrete Spillway Chutes + tall dividing piers on LEFT flank
  for (let p = 0; p < 4; ++p) {
    const px = -54.0 + p * 10.0;
    mb.addBox(v3(px, 38.5, -11.5), v3(1.1, 8.2, 7.2), concreteDark, 0.05, 0.82, 0.0, PartGroup.TERRAIN_SOLID);
  }
  for (let s = 0; s < 3; ++s) {
    const sx = -49.0 + s * 10.0;
    const CS = 16;
    for (let i = 0; i < CS; ++i) {
      const u0 = i / CS;
      const u1 = (i + 1) / CS;
      const y0 = 30.8 * (1.0 - u0 * u0 * 0.99) + 0.2;
      const y1 = 30.8 * (1.0 - u1 * u1 * 0.99) + 0.2;
      const z0 = -10.0 + u0 * 35.0;
      const z1 = -10.0 + u1 * 35.0;
      mb.addQuad(
        v3(sx - 3.9, y0, z0),
        v3(sx - 3.9, y1, z1),
        v3(sx + 3.9, y1, z1),
        v3(sx + 3.9, y0, z0),
        concreteDark,
        0.05,
        0.72,
        0.0,
        PartGroup.TERRAIN_SOLID
      );
      spillwayWater.addQuad(
        v3(sx - 3.7, y0 + 0.75, z0),
        v3(sx - 3.7, y1 + 0.75, z1),
        v3(sx + 3.7, y1 + 0.75, z1),
        v3(sx + 3.7, y0 + 0.75, z0),
        v3(0.45, 0.80, 0.96),
        0.05,
        0.14,
        0.15,
        PartGroup.WATER_SURFACE
      );
    }
  }

  // Spillway single radial Tainter Gate prototype (tall enough to hold back y = 40.5 reservoir water!)
  spillGate.addBox(v3(0, 0, 0), v3(3.85, 5.2, 0.50), steelDark, 0.78, 0.38, 0.0, PartGroup.TERRAIN_SOLID);
  spillGate.addBox(v3(0, 4.9, 0.2), v3(3.95, 0.42, 0.60), safetyYellow, 0.4, 0.45, 0.0, PartGroup.TERRAIN_SOLID);

  // Intake Tower & Trash Rack
  mb.addBox(v3(PEN_X, PEN_TOP_Y + 9.0, PEN_TOP_Z - 2.0), v3(4.8, 14.0, 4.2), concreteDark, 0.05, 0.80, 0.0, PartGroup.CUTAWAY_SHELL);
  for (let b = -4; b <= 4; ++b) {
    mb.addBox(v3(PEN_X + b * 0.75, PEN_TOP_Y, PEN_TOP_Z - 6.2), v3(0.11, 3.4, 0.16), steelDark, 0.85, 0.36, 0.0, PartGroup.TURBINE_STEEL);
  }

  // Movable Intake Head Gate prototype
  intakeGate.addBox(v3(0, 0, 0), v3(3.1, 3.2, 0.38), v3(0.84, 0.52, 0.14), 0.72, 0.35, 0.0, PartGroup.TURBINE_STEEL);

  // 1. Dynamic Upstream Reservoir Water Surface (local y = 0, positioned at st.reservoirWaterY!)
  reservoirWater.addQuad(
    v3(-76, 0.0, -176),
    v3(-76, 0.0, -15),
    v3(76, 0.0, -15),
    v3(76, 0.0, -176),
    v3(0.06, 0.34, 0.52),
    0.08,
    0.09,
    0.0,
    PartGroup.WATER_SURFACE
  );

  // 2. Dynamic Downstream Straight River + Bilateral Floodplain Water Surface (local y = 0, positioned at st.riverWaterY!)
  // Left spillway plunge pool connecting seamlessly into the straight river
  riverWater.addQuad(
    v3(-58, 0.0, 22),
    v3(-58, 0.0, 32),
    v3(-18.5, 0.0, 32),
    v3(-18.5, 0.0, 22),
    v3(0.08, 0.38, 0.54),
    0.08,
    0.12,
    0.0,
    PartGroup.WATER_SURFACE
  );
  // Wide straight downstream river + floodplain spanning BOTH banks (z = 29..178, clear of cutaway turbine pit!)
  riverWater.addQuad(
    v3(-62, 0.0, 29),
    v3(-62, 0.0, 178),
    v3(62, 0.0, 178),
    v3(62, 0.0, 29),
    v3(0.08, 0.38, 0.54),
    0.08,
    0.12,
    0.0,
    PartGroup.WATER_SURFACE
  );
}

function buildConduitsAndTurbine(builders) {
  const mb = builders.staticWorld;
  const steelPipe = v3(0.24, 0.28, 0.33);
  const steelVolute = v3(0.28, 0.33, 0.39);
  const bronzeBlade = v3(0.76, 0.68, 0.50);
  const steelShaft = v3(0.68, 0.72, 0.76);

  // 1. Inclined Steel Penstock
  const pTop = v3(PEN_X, PEN_TOP_Y, PEN_TOP_Z);
  const pBot = v3(PEN_X, PEN_BOT_Y, PEN_BOT_Z);
  mb.addTube(pTop, pBot, 2.75, 2.75, 24, steelPipe, 0.76, 0.36, 0.0, PartGroup.CONDUIT_HIGH_P, false, Math.PI, TWO_PI, true);
  mb.addTube(pTop, pBot, 2.85, 2.85, 24, steelPipe, 0.78, 0.34, 0.0, PartGroup.CUTAWAY_SHELL, false, 0.0, Math.PI, false);
  for (let i = 1; i <= 7; ++i) {
    const u = i / 8.0;
    const c = vLerp(pTop, pBot, u);
    const cNext = vLerp(pTop, pBot, u + 0.015);
    mb.addTube(c, cNext, 3.15, 3.15, 20, v3(0.18, 0.20, 0.24), 0.85, 0.38, 0.0, PartGroup.CUTAWAY_SHELL, false);
  }

  // 2. Vertical Surge Tank
  const stBot = v3(PEN_X, 1.5, SURGE_Z);
  const stTop = v3(PEN_X, 48.0, SURGE_Z);
  mb.addTube(stBot, stTop, 2.85, 2.85, 24, v3(0.32, 0.36, 0.40), 0.65, 0.42, 0.0, PartGroup.CONDUIT_HIGH_P, false, Math.PI, TWO_PI, true);
  mb.addTube(stBot, stTop, 2.95, 2.95, 24, v3(0.35, 0.39, 0.44), 0.65, 0.40, 0.0, PartGroup.CUTAWAY_SHELL, false, 0.0, Math.PI, false);
  mb.addTube(v3(PEN_X, 47.0, SURGE_Z), v3(PEN_X, 48.6, SURGE_Z), 3.35, 3.35, 24, v3(0.86, 0.66, 0.12), 0.35, 0.48, 0.0, PartGroup.TERRAIN_SOLID, false);
  builders.surgeWater.addTube(v3(0, 0, 0), v3(0, 1, 0), 2.55, 2.55, 20, v3(0.16, 0.62, 0.88), 0.05, 0.12, 0.15, PartGroup.WATER_SURFACE, true);

  // 3. 360-degree Tapering Spiral Scroll Case (Volute)
  const VSEG = 42;
  const volCenter = v3(TURBINE_X, TURBINE_Y, TURBINE_Z);
  mb.addTube(pBot, v3(-9.2, TURBINE_Y, TURBINE_Z), 2.70, 2.65, 20, steelVolute, 0.78, 0.34, 0.0, PartGroup.CONDUIT_VOLUTE, false);
  for (let i = 0; i < VSEG; ++i) {
    const u0 = i / VSEG;
    const u1 = (i + 1) / VSEG;
    const a0 = Math.PI + u0 * TWO_PI;
    const a1 = Math.PI + u1 * TWO_PI;
    const R0 = 9.2 - u0 * 2.9;
    const R1 = 9.2 - u1 * 2.9;
    const tr0 = 2.65 * (1.0 - u0 * 0.74);
    const tr1 = 2.65 * (1.0 - u1 * 0.74);
    const c0 = v3(volCenter[0] + Math.cos(a0) * R0, TURBINE_Y, volCenter[2] + Math.sin(a0) * R0);
    const c1 = v3(volCenter[0] + Math.cos(a1) * R1, TURBINE_Y, volCenter[2] + Math.sin(a1) * R1);
    const avgZ = (c0[2] + c1[2]) * 0.5;
    const grp = avgZ > TURBINE_Z + 0.5 ? PartGroup.CUTAWAY_SHELL : PartGroup.CONDUIT_VOLUTE;
    mb.addTube(c0, c1, tr0, tr1, 16, steelVolute, 0.78, 0.34, 0.0, grp, false);
  }

  // 4. Seamless Conical Elbow Draft Tube
  const DSEG = 20;
  const DCIR = 24;
  const dtPos = (u) => {
    const y = -0.5 - 5.0 * Math.sin(u * Math.PI * 0.55);
    const z = TURBINE_Z + u * u * 16.5;
    return v3(TURBINE_X, y, z);
  };
  const dtTangent = (u) => vNorm(vSub(dtPos(u + 0.01), dtPos(Math.max(0.0, u - 0.01))));

  const addDraftHalf = (ang0, ang1, grpId, invert) => {
    const base = mb.vertexCount;
    for (let i = 0; i <= DSEG; ++i) {
      const u = i / DSEG;
      const c = dtPos(u);
      const axis = dtTangent(u);
      const uVec = v3(1, 0, 0);
      const vVec = vNorm(vCross(axis, uVec));
      const r = 3.2 + u * 2.0 + (grpId === PartGroup.CUTAWAY_SHELL ? 0.12 : 0.0);
      for (let j = 0; j <= DCIR; ++j) {
        const a = ang0 + ((ang1 - ang0) * j) / DCIR;
        const d = vAdd(vScale(uVec, Math.cos(a)), vScale(vVec, Math.sin(a)));
        mb.addVert(vAdd(c, vScale(d, r)), invert ? vNeg(d) : d, v3(0.24, 0.28, 0.33), 0.58, 0.48, 0.0, grpId);
      }
    }
    const stride = DCIR + 1;
    for (let i = 0; i < DSEG; ++i) {
      for (let j = 0; j < DCIR; ++j) {
        const i00 = base + i * stride + j;
        const i10 = i00 + 1;
        const i01 = i00 + stride;
        const i11 = i01 + 1;
        if (!invert) mb.indices.push(i00, i10, i11, i00, i11, i01);
        else mb.indices.push(i00, i11, i10, i00, i01, i11);
      }
    }
  };
  addDraftHalf(Math.PI, TWO_PI, PartGroup.CONDUIT_LOW_P, true);
  addDraftHalf(0.0, Math.PI, PartGroup.CUTAWAY_SHELL, false);

  // 5. Single Wicket Gate (Airfoil Guide Vane) prototype
  builders.wicketGateUnit.addBox(v3(0, 0, 0), v3(0.68, 1.35, 0.16), v3(0.84, 0.68, 0.24), 0.85, 0.28, 0.0, PartGroup.TURBINE_STEEL);
  builders.wicketGateUnit.addTube(v3(0, -1.55, 0), v3(0, 1.55, 0), 0.12, 0.12, 10, steelShaft, 0.90, 0.25, 0.0, PartGroup.TURBINE_STEEL);

  // 6. Rotating Assembly (13-blade Francis runner + forged shaft + 24-pole rotor)
  const rot = builders.runnerRotor;
  rot.addTube(v3(0, 2.75, 0), v3(0, 3.25, 0), 3.6, 1.8, 28, steelShaft, 0.88, 0.26, 0.0, PartGroup.TURBINE_STEEL);
  rot.addTube(v3(0, -0.35, 0), v3(0, 0.25, 0), 3.35, 4.15, 28, steelShaft, 0.88, 0.28, 0.0, PartGroup.TURBINE_STEEL, false);
  rot.addTube(v3(0, -1.35, 0), v3(0, 2.9, 0), 0.25, 1.55, 18, bronzeBlade, 0.90, 0.24, 0.0, PartGroup.TURBINE_STEEL);

  const NUM_BLADES = 13;
  for (let b = 0; b < NUM_BLADES; ++b) {
    const baseA = (TWO_PI * b) / NUM_BLADES;
    const BS = 6;
    for (let s = 0; s < BS; ++s) {
      const u0 = s / BS;
      const u1 = (s + 1) / BS;
      const bladePt = (rFrac, vFrac) => {
        const r = 1.55 + rFrac * 2.45;
        const y = 2.8 - (1.0 - rFrac * 0.45) * vFrac * 2.95;
        const twist = baseA + vFrac * 0.58 + (1.0 - rFrac) * 0.32;
        return v3(Math.cos(twist) * r, y, Math.sin(twist) * r);
      };
      const p00 = bladePt(0.05, u0);
      const p10 = bladePt(1.0, u0);
      const p11 = bladePt(1.0, u1);
      const p01 = bladePt(0.05, u1);
      const thick = v3(0, 0.14, 0);
      rot.addQuad(vAdd(p00, thick), vAdd(p10, thick), vAdd(p11, thick), vAdd(p01, thick), bronzeBlade, 0.90, 0.22, 0.0, PartGroup.TURBINE_STEEL);
      rot.addQuad(vSub(p01, thick), vSub(p11, thick), vSub(p10, thick), vSub(p00, thick), bronzeBlade, 0.90, 0.22, 0.0, PartGroup.TURBINE_STEEL);
    }
  }

  // Forged Main Steel Shaft & coupling flange
  rot.addTube(v3(0, 2.8, 0), v3(0, 17.8, 0), 0.92, 0.92, 24, steelShaft, 0.92, 0.22, 0.0, PartGroup.TURBINE_STEEL);
  rot.addTube(v3(0, 8.1, 0), v3(0, 8.7, 0), 1.48, 1.48, 20, v3(0.42, 0.46, 0.50), 0.88, 0.30, 0.0, PartGroup.TURBINE_STEEL);

  // 24-Pole Electromagnet Rotor
  rot.addTube(v3(0, GEN_Y - 2.6, 0), v3(0, GEN_Y + 2.6, 0), 3.65, 3.65, 32, v3(0.22, 0.25, 0.29), 0.84, 0.34, 0.0, PartGroup.TURBINE_STEEL);
  rot.addTube(v3(0, GEN_Y + 2.6, 0), v3(0, GEN_Y + 3.4, 0), 2.1, 2.1, 24, v3(0.82, 0.45, 0.18), 0.92, 0.24, 0.0, PartGroup.COPPER_WINDING);
  for (let p = 0; p < 24; ++p) {
    const a = (TWO_PI * p) / 24.0;
    const radial = v3(Math.cos(a), 0, Math.sin(a));
    const polePos = vAdd(vScale(radial, 4.05), v3(0, GEN_Y, 0));
    const poleCol = p % 2 === 0 ? v3(0.82, 0.22, 0.16) : v3(0.18, 0.44, 0.86);
    rot.addTube(vSub(polePos, v3(0, 2.2, 0)), vAdd(polePos, v3(0, 2.2, 0)), 0.46, 0.46, 8, poleCol, 0.45, 0.42, 0.0, PartGroup.TURBINE_STEEL);
    const coilBase = vScale(radial, 3.85);
    rot.addTube(vAdd(coilBase, v3(0, GEN_Y - 1.9, 0)), vAdd(coilBase, v3(0, GEN_Y + 1.9, 0)), 0.38, 0.38, 6, v3(0.88, 0.46, 0.20), 0.92, 0.22, 0.0, PartGroup.COPPER_WINDING);
  }
}

function buildGeneratorStatorAndPowerhouse(mb) {
  const concrete = v3(0.56, 0.56, 0.54);
  const hallBlue = v3(0.18, 0.34, 0.52);
  const copper = v3(0.88, 0.46, 0.20);
  const ironDark = v3(0.19, 0.21, 0.24);

  // Stator Iron Core + outer blue casing
  mb.addTube(
    v3(TURBINE_X, GEN_Y - 2.9, TURBINE_Z),
    v3(TURBINE_X, GEN_Y + 2.9, TURBINE_Z),
    5.75, 5.75, 36, ironDark, 0.82, 0.40, 0.0, PartGroup.TERRAIN_SOLID, false, Math.PI * 0.9, TWO_PI * 1.05, true
  );
  mb.addTube(
    v3(TURBINE_X, GEN_Y - 3.6, TURBINE_Z),
    v3(TURBINE_X, GEN_Y + 3.6, TURBINE_Z),
    7.15, 7.15, 36, hallBlue, 0.55, 0.38, 0.0, PartGroup.CUTAWAY_SHELL, false, 0.0, Math.PI * 1.15, false
  );
  mb.addTube(
    v3(TURBINE_X, GEN_Y - 3.6, TURBINE_Z),
    v3(TURBINE_X, GEN_Y + 3.6, TURBINE_Z),
    7.15, 7.15, 36, hallBlue, 0.55, 0.38, 0.0, PartGroup.TERRAIN_SOLID, false, Math.PI * 1.15, TWO_PI, false
  );

  // 36 Stationary Copper Stator Windings
  for (let i = 0; i < 36; ++i) {
    const a = (TWO_PI * i) / 36.0;
    if (Math.sin(a) > 0.55) continue;
    const p = v3(TURBINE_X + Math.cos(a) * 5.25, GEN_Y, TURBINE_Z + Math.sin(a) * 5.25);
    mb.addTube(vSub(p, v3(0, 2.55, 0)), vAdd(p, v3(0, 2.55, 0)), 0.28, 0.28, 6, copper, 0.94, 0.20, 0.05, PartGroup.COPPER_WINDING);
  }

  // Powerhouse floor deck & foundation substructure
  mb.addBox(v3(11.5, 6.8, 16.0), v3(6.8, 0.6, 12.2), concrete, 0.06, 0.78, 0.0, PartGroup.TERRAIN_SOLID);
  mb.addBox(v3(-12.5, 6.8, 16.0), v3(5.8, 0.6, 12.2), concrete, 0.06, 0.78, 0.0, PartGroup.TERRAIN_SOLID);
  mb.addBox(v3(14.5, -0.6, 16.0), v3(4.0, 7.2, 12.2), v3(0.36, 0.37, 0.35), 0.05, 0.85, 0.0, PartGroup.TERRAIN_SOLID);
  mb.addBox(v3(-15.5, -0.6, 16.0), v3(3.2, 7.2, 12.2), v3(0.36, 0.37, 0.35), 0.05, 0.85, 0.0, PartGroup.TERRAIN_SOLID);

  // Side walls, back wall & roof
  mb.addBox(v3(-18.4, 15.0, 16.0), v3(0.65, 8.8, 12.5), v3(0.46, 0.49, 0.54), 0.15, 0.72, 0.0, PartGroup.CUTAWAY_SHELL);
  mb.addBox(v3(18.2, 15.0, 16.0), v3(0.65, 8.8, 12.5), v3(0.46, 0.49, 0.54), 0.15, 0.72, 0.0, PartGroup.TERRAIN_SOLID);
  mb.addBox(v3(0.0, 15.0, 3.5), v3(19.0, 8.8, 0.8), concrete, 0.06, 0.82, 0.0, PartGroup.TERRAIN_SOLID);
  mb.addBox(v3(0.0, 24.0, 16.0), v3(19.5, 0.85, 13.0), v3(0.34, 0.38, 0.44), 0.18, 0.65, 0.0, PartGroup.CUTAWAY_SHELL);

  // Front facade (cutaway-tagged)
  mb.addBox(v3(0.0, 15.0, 28.5), v3(19.0, 8.8, 0.6), v3(0.50, 0.53, 0.58), 0.15, 0.70, 0.0, PartGroup.CUTAWAY_SHELL);
  mb.addBox(v3(0.0, 22.8, 29.2), v3(19.2, 0.9, 0.25), v3(0.16, 0.36, 0.58), 0.35, 0.45, 0.0, PartGroup.CUTAWAY_SHELL);
  mb.addBox(v3(0.0, 21.6, 29.22), v3(19.2, 0.32, 0.22), v3(0.88, 0.68, 0.14), 0.30, 0.45, 0.0, PartGroup.CUTAWAY_SHELL);
  for (let col = -3; col <= 3; ++col) {
    const cx = col * 5.6;
    mb.addBox(v3(cx, 14.5, 29.15), v3(0.45, 8.2, 0.32), v3(0.28, 0.32, 0.38), 0.6, 0.45, 0.0, PartGroup.CUTAWAY_SHELL);
    if (col < 3) {
      mb.addBox(v3(cx + 2.8, 16.5, 29.08), v3(1.85, 3.6, 0.12), v3(0.16, 0.32, 0.48), 0.85, 0.12, 0.12, PartGroup.CUTAWAY_SHELL);
      mb.addBox(v3(cx + 2.8, 2.8, 28.4), v3(2.8, 3.6, 0.5), v3(0.36, 0.38, 0.40), 0.1, 0.82, 0.0, PartGroup.CUTAWAY_SHELL);
    }
  }
  // Overhead yellow industrial gantry crane beam
  mb.addBox(v3(0.0, 21.8, 14.0), v3(17.5, 0.65, 0.75), v3(0.86, 0.66, 0.12), 0.45, 0.42, 0.0, PartGroup.CUTAWAY_SHELL);
}

function buildGridTransformerAndCity(mb) {
  const steelDark = v3(0.22, 0.25, 0.28);
  const ceramic = v3(0.76, 0.72, 0.64);
  const copperBus = v3(0.95, 0.65, 0.22);

  // 1. Switchyard Pad & Step-Up Transformer
  const tx = v3(22.0, 7.0, 22.0);
  mb.addBox(vSub(tx, v3(0, 3.5, 0)), v3(6.5, 3.8, 5.5), v3(0.42, 0.42, 0.40), 0.05, 0.85, 0.0, PartGroup.TERRAIN_SOLID);
  mb.addBox(vAdd(tx, v3(0, 2.8, 0)), v3(4.2, 2.8, 2.8), steelDark, 0.72, 0.42, 0.0, PartGroup.TERRAIN_SOLID);
  for (let f = -3; f <= 3; ++f) {
    mb.addBox(vAdd(tx, v3(f * 1.05, 2.5, 3.1)), v3(0.18, 2.1, 0.55), steelDark, 0.78, 0.45, 0.0, PartGroup.TERRAIN_SOLID);
  }
  for (let p = -1; p <= 1; ++p) {
    const bBase = vAdd(tx, v3(p * 2.2, 5.6, 0.0));
    mb.addTube(bBase, vAdd(bBase, v3(0, 4.2, 0)), 0.36, 0.18, 12, ceramic, 0.1, 0.25, 0.0, PartGroup.TERRAIN_SOLID);
  }
  for (let p = -1; p <= 1; ++p) {
    const a = v3(7.0, 14.5 + p * 0.4, 14.0 + p * 1.2);
    const b = vAdd(tx, v3(p * 2.2, 9.8, 0.0));
    mb.addTube(a, b, 0.14, 0.14, 8, copperBus, 0.9, 0.25, 0.45, PartGroup.HV_LINE);
  }

  // 2. 3 Steel X-Braced Lattice Transmission Towers
  const towers = getTransmissionTowers();
  for (let i = 0; i < 3; ++i) {
    const base = v3(towers[i].base[0], towers[i].base[1] - 1.5, towers[i].base[2]);
    const topY = towers[i].crossY;
    const h = topY - base[1];
    const corner = (sx, sz, u) => {
      const hw = 2.6 * (1.0 - u) + 0.65 * u;
      return v3(base[0] + sx * hw, base[1] + h * u, base[2] + sz * hw);
    };
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mb.addTube(corner(sx, sz, 0.0), corner(sx, sz, 1.0), 0.20, 0.13, 6, steelDark, 0.85, 0.42, 0.0, PartGroup.TERRAIN_SOLID);
      }
    }
    for (let lvl = 0; lvl < 4; ++lvl) {
      const u0 = lvl * 0.23;
      const u1 = (lvl + 1) * 0.23;
      mb.addTube(corner(-1, -1, u1), corner(1, -1, u1), 0.10, 0.10, 4, steelDark, 0.85, 0.45, 0.0, PartGroup.TERRAIN_SOLID, false);
      mb.addTube(corner(-1, 1, u1), corner(1, 1, u1), 0.10, 0.10, 4, steelDark, 0.85, 0.45, 0.0, PartGroup.TERRAIN_SOLID, false);
      mb.addTube(corner(-1, -1, u1), corner(-1, 1, u1), 0.10, 0.10, 4, steelDark, 0.85, 0.45, 0.0, PartGroup.TERRAIN_SOLID, false);
      mb.addTube(corner(1, -1, u1), corner(1, 1, u1), 0.10, 0.10, 4, steelDark, 0.85, 0.45, 0.0, PartGroup.TERRAIN_SOLID, false);
      mb.addTube(corner(-1, 1, u0), corner(1, 1, u1), 0.07, 0.07, 4, steelDark, 0.85, 0.45, 0.0, PartGroup.TERRAIN_SOLID, false);
      mb.addTube(corner(1, 1, u0), corner(-1, 1, u1), 0.07, 0.07, 4, steelDark, 0.85, 0.45, 0.0, PartGroup.TERRAIN_SOLID, false);
      mb.addTube(corner(-1, -1, u0), corner(1, -1, u1), 0.07, 0.07, 4, steelDark, 0.85, 0.45, 0.0, PartGroup.TERRAIN_SOLID, false);
      mb.addTube(corner(1, -1, u0), corner(-1, -1, u1), 0.07, 0.07, 4, steelDark, 0.85, 0.45, 0.0, PartGroup.TERRAIN_SOLID, false);
    }
    mb.addBox(v3(base[0], topY - 1.2, base[2]), v3(6.8, 0.42, 0.48), steelDark, 0.85, 0.42, 0.0, PartGroup.TERRAIN_SOLID);
    for (let ph = -1; ph <= 1; ++ph) {
      const insTop = v3(base[0] + ph * 5.2, topY - 1.2, base[2]);
      mb.addTube(insTop, vSub(insTop, v3(0, 1.4, 0)), 0.16, 0.14, 6, ceramic, 0.1, 0.25, 0.0, PartGroup.TERRAIN_SOLID);
    }
  }

  const drawSpan = (a, b, sag) => {
    const CS = 12;
    for (let k = 0; k < CS; ++k) {
      const u0 = k / CS;
      const u1 = (k + 1) / CS;
      const p0 = vSub(vLerp(a, b, u0), v3(0, sag * 4.0 * u0 * (1.0 - u0), 0));
      const p1 = vSub(vLerp(a, b, u1), v3(0, sag * 4.0 * u1 * (1.0 - u1), 0));
      mb.addTube(p0, p1, 0.11, 0.11, 6, v3(0.16, 0.18, 0.22), 0.9, 0.3, 0.35, PartGroup.HV_LINE, false);
    }
  };
  for (let ph = -1; ph <= 1; ++ph) {
    const pTx = vAdd(tx, v3(ph * 2.2, 9.8, 0.0));
    const t0 = v3(towers[0].base[0] + ph * 5.2, towers[0].crossY - 2.6, towers[0].base[2]);
    const t1 = v3(towers[1].base[0] + ph * 5.2, towers[1].crossY - 2.6, towers[1].base[2]);
    const t2 = v3(towers[2].base[0] + ph * 5.2, towers[2].crossY - 2.6, towers[2].base[2]);
    drawSpan(pTx, t0, 2.0);
    drawSpan(t0, t1, 4.2);
    drawSpan(t1, t2, 3.8);
  }

  // 3. Straight Concrete River Embankments, Asphalt Riverside Roads & Bilateral Pitched-Roof Houses
  const leveeCol = v3(0.56, 0.56, 0.54);
  const roadCol = v3(0.20, 0.22, 0.26);
  const stripeCol = v3(0.86, 0.82, 0.62);

  for (const side of [-1, 1]) {
    // Straight concrete levee wall along river edge
    mb.addBox(v3(side * 17.6, -0.5, 112.0), v3(0.75, 2.95, 62.0), leveeCol, 0.05, 0.80, 0.0, PartGroup.TERRAIN_SOLID);
    // Dark asphalt riverside road running parallel to the straight river
    mb.addBox(v3(side * 20.4, 2.38, 112.0), v3(2.2, 0.12, 62.0), roadCol, 0.05, 0.88, 0.0, PartGroup.TERRAIN_SOLID);
    // Dashed centerline markings
    for (let sz = 55; sz <= 168; sz += 8) {
      mb.addBox(v3(side * 20.4, 2.51, sz), v3(0.12, 0.02, 1.8), stripeCol, 0.05, 0.72, 0.05, PartGroup.TERRAIN_SOLID);
    }
  }

  // Helper to build a pitched-roof house facing the straight river
  const wallPalette = [
    v3(0.86, 0.80, 0.70), // warm cream
    v3(0.84, 0.71, 0.58), // sandstone
    v3(0.78, 0.82, 0.84), // soft stucco blue-grey
    v3(0.86, 0.76, 0.68), // peach plaster
    v3(0.76, 0.78, 0.72), // pale sage
  ];
  const roofPalette = [
    v3(0.66, 0.26, 0.18), // terracotta
    v3(0.54, 0.24, 0.18), // deep brick red
    v3(0.24, 0.30, 0.38), // slate blue
    v3(0.42, 0.30, 0.22), // warm cedar brown
  ];

  const addHouse = (hx, hz, hw, hd, bh, seed) => {
    const by = 2.4;
    const wallCol = wallPalette[seed % wallPalette.length];
    const roofCol = roofPalette[(seed * 3) % roofPalette.length];

    // Main house body
    mb.addBox(v3(hx, by + bh * 0.5, hz), v3(hw, bh * 0.5, hd), wallCol, 0.06, 0.78, 0.0, PartGroup.TERRAIN_SOLID);

    // Pitched triangular gable roof (ridge runs along Z, parallel to river!)
    const eaveY = by + bh;
    const ridgeY = eaveY + Math.min(2.6, hw * 0.72);
    const rx = hw + 0.55;
    const rz = hd + 0.55;
    const fl = v3(hx - rx, eaveY, hz + rz);
    const fr = v3(hx + rx, eaveY, hz + rz);
    const bl = v3(hx - rx, eaveY, hz - rz);
    const br = v3(hx + rx, eaveY, hz - rz);
    const rtF = v3(hx, ridgeY, hz + rz);
    const rtB = v3(hx, ridgeY, hz - rz);
    mb.addQuad(fl, rtF, rtB, bl, roofCol, 0.12, 0.68, 0.0, PartGroup.TERRAIN_SOLID); // left slope
    mb.addQuad(fr, br, rtB, rtF, roofCol, 0.12, 0.68, 0.0, PartGroup.TERRAIN_SOLID); // right slope
    mb.addTri(fl, fr, rtF, wallCol, 0.06, 0.78, 0.0, PartGroup.TERRAIN_SOLID); // front gable
    mb.addTri(br, bl, rtB, wallCol, 0.06, 0.78, 0.0, PartGroup.TERRAIN_SOLID); // back gable

    // Glowing windows on river-facing side, opposite side, and front/back
    const floors = bh > 6.2 ? 2 : 1;
    const winCol = v3(1.0, 0.84, 0.44);
    for (let flIdx = 0; flIdx < floors; ++flIdx) {
      const fy = by + 1.85 + flIdx * 2.85;
      for (const wzOff of [-hd * 0.45, hd * 0.45]) {
        mb.addBox(v3(hx - hw - 0.05, fy, hz + wzOff), v3(0.05, 0.55, 0.68), winCol, 0.1, 0.3, 1.6, PartGroup.CITY_WINDOW);
        mb.addBox(v3(hx + hw + 0.05, fy, hz + wzOff), v3(0.05, 0.55, 0.68), winCol, 0.1, 0.3, 1.6, PartGroup.CITY_WINDOW);
      }
      mb.addBox(v3(hx, fy, hz - hd - 0.05), v3(hw * 0.52, 0.52, 0.05), winCol, 0.1, 0.3, 1.6, PartGroup.CITY_WINDOW);
      mb.addBox(v3(hx, fy, hz + hd + 0.05), v3(hw * 0.52, 0.52, 0.05), winCol, 0.1, 0.3, 1.6, PartGroup.CITY_WINDOW);
    }
  };

  // 2 neat rows of riverside houses along BOTH Left Bank (x = -27, -39) and Right Bank (x = +27, +39)
  let hIdx = 0;
  for (const side of [-1, 1]) {
    for (const rowOff of [27.0, 39.0]) {
      for (let hz = 58.0; hz <= 162.0; hz += 12.0) {
        const jx = (hash2(hIdx * 3.7, 1.3) - 0.5) * 1.4;
        const jz = (hash2(hIdx * 5.3, 2.9) - 0.5) * 1.6;
        const hx = side * rowOff + jx;
        const pz = hz + jz;
        // Keep clear of transmission towers
        if (towers.some((tw) => Math.hypot(hx - tw.base[0], pz - tw.base[2]) < 8.5)) {
          hIdx++;
          continue;
        }
        const hw = 2.8 + hash2(hIdx * 2.1, 7.3) * 0.9;
        const hd = 3.2 + hash2(hIdx * 4.3, 5.1) * 1.1;
        const bh = 4.6 + (hIdx % 3 === 0 ? 2.6 : 0.0) + hash2(hIdx * 6.7, 3.1) * 1.4;
        addHouse(hx, pz, hw, hd, bh, hIdx);
        hIdx++;
      }
    }
  }
}

export function buildHydroPlantGeometries() {
  const builders = {
    staticWorld: new MeshBuilder(),
    runnerRotor: new MeshBuilder(),
    wicketGateUnit: new MeshBuilder(),
    intakeGate: new MeshBuilder(),
    spillwayGate: new MeshBuilder(),
    reservoirWater: new MeshBuilder(),
    riverWater: new MeshBuilder(),
    spillwayWater: new MeshBuilder(),
    surgeWater: new MeshBuilder(),
  };

  buildCanyonTerrain(builders.staticWorld);
  buildDamAndSpillway(
    builders.staticWorld,
    builders.intakeGate,
    builders.spillwayGate,
    builders.reservoirWater,
    builders.riverWater,
    builders.spillwayWater
  );
  buildConduitsAndTurbine(builders);
  buildGeneratorStatorAndPowerhouse(builders.staticWorld);
  buildGridTransformerAndCity(builders.staticWorld);

  return {
    staticWorld: builders.staticWorld.toBufferGeometry(),
    runnerRotor: builders.runnerRotor.toBufferGeometry(),
    wicketGateUnit: builders.wicketGateUnit.toBufferGeometry(),
    intakeGate: builders.intakeGate.toBufferGeometry(),
    spillwayGate: builders.spillwayGate.toBufferGeometry(),
    reservoirWater: builders.reservoirWater.toBufferGeometry(),
    riverWater: builders.riverWater.toBufferGeometry(),
    spillwayWater: builders.spillwayWater.toBufferGeometry(),
    surgeWater: builders.surgeWater.toBufferGeometry(),
  };
}
