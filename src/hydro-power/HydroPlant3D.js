// Exact Three.js WebGL2 port of HydroForge metal_renderer.mm + hydro_shaders.metal
import * as THREE from 'three';
import {
  buildHydroPlantGeometries,
  getTransmissionTowers,
  TURBINE_X,
  TURBINE_Y,
  TURBINE_Z,
  GEN_Y,
  PEN_X,
  PEN_TOP_Y,
  PEN_TOP_Z,
  PEN_BOT_Y,
  PEN_BOT_Z,
  SURGE_Z,
  TWO_PI,
} from './damGeometry.js';
import { RATED_FLOW_M3S, RATED_POWER_MW } from './hydroPhysics.js';
import { CAMERA_PRESETS } from './hydroData.js';

const MAX_PARTICLES = 5100;
const SUN_DIR = new THREE.Vector3(0.58, 0.68, 0.45).normalize();

function clampf(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

function lerpNum(a, b, t) {
  return a * (1.0 - t) + b * t;
}

function hash1f(x) {
  let u = x >>> 0;
  u = (u ^ (u >>> 16)) >>> 0;
  u = Math.imul(u, 0x7feb352d) >>> 0;
  u = (u ^ (u >>> 15)) >>> 0;
  u = Math.imul(u, 0x846ca68b) >>> 0;
  u = (u ^ (u >>> 16)) >>> 0;
  return u / 4294967295.0;
}

function pressureColorCPU(p, outArr) {
  const cp = clampf(p, 0.0, 1.0);
  if (cp < 0.35) {
    const t = cp / 0.35;
    outArr[0] = lerpNum(0.08, 0.06, t);
    outArr[1] = lerpNum(0.25, 0.85, t);
    outArr[2] = lerpNum(0.92, 0.88, t);
  } else if (cp < 0.70) {
    const t = (cp - 0.35) / 0.35;
    outArr[0] = lerpNum(0.06, 0.95, t);
    outArr[1] = lerpNum(0.85, 0.72, t);
    outArr[2] = lerpNum(0.88, 0.10, t);
  } else {
    const t = (cp - 0.70) / 0.30;
    outArr[0] = lerpNum(0.95, 0.95, t);
    outArr[1] = lerpNum(0.72, 0.16, t);
    outArr[2] = lerpNum(0.10, 0.08, t);
  }
}

// Compute exact 3D water streamline position along physical hydraulic circuit (u in [0,1])
function sampleHydraulicPath(u, seedA, seedB, outPos) {
  if (u < 0.14) {
    const t = u / 0.14;
    outPos[0] = PEN_X + (seedA - 0.5) * 6.5 * (1.0 - t * 0.5);
    outPos[1] = lerpNum(34.0, PEN_TOP_Y, t) + (seedB - 0.5) * 3.0;
    outPos[2] = -46.0 + t * 22.0;
    return 0.50 + 0.10 * t;
  }
  if (u < 0.42) {
    const t = (u - 0.14) / 0.28;
    const cx = lerpNum(PEN_X, PEN_X, t);
    const cy = lerpNum(PEN_TOP_Y, PEN_BOT_Y, t);
    const cz = lerpNum(PEN_TOP_Z, PEN_BOT_Z, t);
    const ang = seedA * TWO_PI;
    const rad = Math.sqrt(seedB) * 1.9;
    outPos[0] = cx + Math.cos(ang) * rad;
    outPos[1] = cy + Math.sin(ang) * rad * 0.8;
    outPos[2] = cz;
    return 0.60 + 0.38 * t;
  }
  if (u < 0.64) {
    const t = (u - 0.42) / 0.22;
    if (t < 0.20) {
      const k = t / 0.20;
      outPos[0] = lerpNum(PEN_X, -9.2, k);
      outPos[1] = lerpNum(PEN_BOT_Y, TURBINE_Y, k) + (seedA - 0.5) * 1.8;
      outPos[2] = lerpNum(PEN_BOT_Z, TURBINE_Z, k) + (seedB - 0.5) * 1.8;
      return 0.96;
    }
    const v = (t - 0.20) / 0.80;
    const maxArc = seedA * 0.88 + 0.08;
    const cur = v * maxArc;
    const ang = Math.PI + cur * TWO_PI;
    const R = 9.2 - cur * 2.9;
    const tubeR = 1.6 * (1.0 - cur * 0.6);
    outPos[0] = TURBINE_X + Math.cos(ang) * R;
    outPos[1] = TURBINE_Y + (seedB - 0.5) * tubeR;
    outPos[2] = TURBINE_Z + Math.sin(ang) * R;
    return 0.92 - cur * 0.12;
  }
  if (u < 0.80) {
    const t = (u - 0.64) / 0.16;
    const ang = seedA * TWO_PI + t * 4.5;
    const R = 5.4 * (1.0 - t * 0.62);
    const y = TURBINE_Y + 1.0 - t * 2.8;
    outPos[0] = TURBINE_X + Math.cos(ang) * R;
    outPos[1] = y;
    outPos[2] = TURBINE_Z + Math.sin(ang) * R;
    return 0.72 - t * 0.56;
  }
  const t = (u - 0.80) / 0.20;
  const y = -0.5 - 5.2 * Math.sin(t * Math.PI * 0.55);
  const z = TURBINE_Z + t * t * 16.5 + t * 12.0;
  const spread = 1.8 + t * 2.2;
  const swirl = seedA * TWO_PI + t * 2.0;
  outPos[0] = TURBINE_X + Math.cos(swirl) * spread * seedB;
  outPos[1] = y + Math.sin(swirl) * spread * 0.45 * (1.0 - t * 0.5);
  outPos[2] = z;
  return 0.16 - 0.08 * t;
}

// ---------------- GLSL SHADERS (faithful port of hydro_shaders.metal) ----------------

const SKY_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const SKY_FS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    float t = clamp(vUv.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 horizon = vec3(0.68, 0.78, 0.88);
    vec3 zenith  = vec3(0.16, 0.36, 0.70);
    vec3 ground  = vec3(0.18, 0.22, 0.25);
    vec3 col = (t < 0.45)
      ? mix(ground, horizon, smoothstep(0.0, 0.45, t))
      : mix(horizon, zenith, pow(clamp((t - 0.45) / 0.55, 0.0, 1.0), 0.75));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const SHADOW_VS = /* glsl */ `
  attribute vec4 aMatParams;
  uniform mat4 uLightViewProj;
  uniform float uCutaway;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    int grp = int(floor(aMatParams.w + 0.5));
    if (grp == 1 && uCutaway > 0.35) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    gl_Position = uLightViewProj * wp;
  }
`;

const SHADOW_FS = /* glsl */ `
  void main() {
    gl_FragColor = vec4(1.0);
  }
`;

const PBR_VS = /* glsl */ `
  attribute vec3 aColor;
  attribute vec4 aMatParams;

  uniform mat4 uLightViewProj;

  varying vec4 vLightPos;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec4 vMatParams;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
    vLightPos = uLightViewProj * wp;
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vColor = aColor;
    vMatParams = aMatParams;
  }
`;

const PBR_FS = /* glsl */ `
  uniform sampler2D uShadowMap;
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform float uTimeSec;
  uniform float uCutaway;
  uniform float uHeatmap;
  uniform float uFlowNorm;
  uniform float uPressureNorm;
  uniform float uSpillwayOpen;
  uniform float uCityLit;
  uniform float uElectricalNorm;
  uniform float uReservoirY;
  uniform float uRiverY;

  varying vec4 vLightPos;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec4 vMatParams;

  float D_GGX(float NdotH, float rough) {
    float a = rough * rough;
    float a2 = a * a;
    float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
    return a2 / max(3.14159265 * d * d, 1e-6);
  }

  float G_Schlick(float NdotV, float rough) {
    float r = rough + 1.0;
    float k = r * r * 0.125;
    return NdotV / max(NdotV * (1.0 - k) + k, 1e-5);
  }

  vec3 F_Schlick(float cosT, vec3 F0) {
    return F0 + (1.0 - F0) * pow(clamp(1.0 - cosT, 0.0, 1.0), 5.0);
  }

  vec3 acesTone(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  vec3 pressureColor(float p) {
    p = clamp(p, 0.0, 1.0);
    vec3 c0 = vec3(0.08, 0.25, 0.92);
    vec3 c1 = vec3(0.06, 0.85, 0.88);
    vec3 c2 = vec3(0.95, 0.72, 0.10);
    vec3 c3 = vec3(0.95, 0.16, 0.08);
    if (p < 0.35) return mix(c0, c1, p / 0.35);
    if (p < 0.70) return mix(c1, c2, (p - 0.35) / 0.35);
    return mix(c2, c3, (p - 0.70) / 0.30);
  }

  float sampleShadowPCF(vec4 lightClip) {
    vec3 proj = lightClip.xyz / max(lightClip.w, 1e-5);
    vec2 uv = proj.xy * 0.5 + 0.5;
    float curZ = proj.z * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || curZ < 0.0 || curZ > 1.0) {
      return 1.0;
    }
    float bias = 0.0028;
    float sum = 0.0;
    float texel = 1.0 / 2048.0;
    for (int y = -1; y <= 1; ++y) {
      for (int x = -1; x <= 1; ++x) {
        float d = texture2D(uShadowMap, uv + vec2(float(x), float(y)) * texel).r;
        sum += (curZ - bias <= d) ? 1.0 : 0.0;
      }
    }
    return sum / 9.0;
  }

  void main() {
    int grp = int(floor(vMatParams.w + 0.5));

    // Smooth Bayer-style screen-door cutaway for outer shells (group 1)
    if (grp == 1 && uCutaway > 0.01) {
      vec2 px = fract(gl_FragCoord.xy * 0.25) * 4.0;
      float bayer = fract(px.x * 0.25 + px.y * 0.5625 + sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 0.1);
      if (uCutaway > 0.85 || bayer < uCutaway * 1.12) discard;
    }

    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    if (dot(N, V) < 0.0) N = -N;
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(V + L);

    vec3 albedo = vColor;
    float metallic = vMatParams.x;
    float rough = clamp(vMatParams.y, 0.08, 0.96);
    float emis = vMatParams.z;
    vec3 emisCol = albedo * emis;

    // Pressure / Velocity Heatmap overlay on internal conduits & turbine
    if (uHeatmap > 0.01) {
      if (grp == 2) {
        float altFrac = clamp((42.0 - vWorldPos.y) / 40.0, 0.0, 1.0);
        float p = clamp(0.42 + 0.58 * altFrac * uPressureNorm, 0.0, 1.0);
        albedo = mix(albedo, pressureColor(p), uHeatmap * 0.85);
        emisCol += pressureColor(p) * 0.45 * uHeatmap;
      } else if (grp == 3) {
        albedo = mix(albedo, pressureColor(0.68 * uPressureNorm), uHeatmap * 0.85);
        emisCol += pressureColor(0.68 * uPressureNorm) * 0.40 * uHeatmap;
      } else if (grp == 4) {
        albedo = mix(albedo, pressureColor(0.14), uHeatmap * 0.85);
        emisCol += pressureColor(0.14) * 0.35 * uHeatmap;
      }
    }

    // Dynamic City Windows & HV Transmission Line glow
    if (grp == 7) {
      float flicker = 0.92 + 0.08 * sin(vWorldPos.x * 0.7 + vWorldPos.y * 1.1);
      emisCol = vec3(1.1, 0.82, 0.38) * uCityLit * 2.2 * flicker;
      albedo = mix(vec3(0.08, 0.10, 0.14), vec3(1.0, 0.85, 0.45), uCityLit);
      // Dim submerged ground-floor windows during town flooding
      if (vWorldPos.z > 28.0 && vWorldPos.y < uRiverY + 0.25) {
        emisCol *= 0.12;
        albedo = mix(albedo, vec3(0.06, 0.10, 0.14), 0.72);
      }
    } else if (grp == 9) {
      float pulse = 0.55 + 0.45 * sin(vWorldPos.z * 0.35 - uTimeSec * 10.0);
      emisCol = vec3(0.25, 0.82, 1.25) * uElectricalNorm * (0.4 + 0.9 * pulse);
    } else if (grp == 6 && uElectricalNorm > 0.05) {
      emisCol += vec3(0.95, 0.52, 0.15) * uElectricalNorm * 0.25;
    }

    // Wet freshly exposed upstream reservoir waterline when dam drains
    if (grp == 0 && vWorldPos.z < -12.0 && vWorldPos.y > uReservoirY && vWorldPos.y < 41.2) {
      float wetBand = 1.0 - smoothstep(40.2, 41.2, vWorldPos.y);
      albedo *= mix(1.0, 0.66, wetBand);
      rough = mix(rough, min(rough, 0.42), wetBand);
    }

    // Wet lower walls / roads when downstream city floods
    if (grp == 0 && vWorldPos.z > 28.0 && vWorldPos.y < uRiverY + 0.45) {
      float floodWet = 1.0 - smoothstep(uRiverY - 0.15, uRiverY + 0.45, vWorldPos.y);
      albedo *= mix(1.0, 0.64, floodWet);
      rough = mix(rough, min(rough, 0.35), floodWet);
    }

    float shadow = sampleShadowPCF(vLightPos);
    float NdotL = max(dot(N, L), 0.0);
    float NdotV = max(dot(N, V), 1e-4);
    float NdotH = max(dot(N, H), 0.0);
    float HdotV = max(dot(H, V), 0.0);

    vec3 F0 = mix(vec3(0.04), albedo, metallic);
    float D = D_GGX(NdotH, rough);
    float G = G_Schlick(NdotV, rough) * G_Schlick(NdotL, rough);
    vec3 F = F_Schlick(HdotV, F0);
    vec3 spec = (D * G * F) / max(4.0 * NdotV * NdotL, 1e-4);
    vec3 kD = (1.0 - F) * (1.0 - metallic);

    vec3 sunCol = vec3(1.06, 1.00, 0.90) * 3.1;
    vec3 direct = (kD * albedo / 3.14159265 + spec) * sunCol * NdotL * shadow;

    float hemi = N.y * 0.5 + 0.5;
    vec3 ambCol = mix(vec3(0.20, 0.21, 0.22), vec3(0.42, 0.56, 0.74), hemi);
    vec3 ambient = albedo * ambCol * (metallic > 0.5 ? 0.85 : 0.70);

    vec3 color = direct + ambient + emisCol;

    float dist = length(vWorldPos - uCamPos);
    float fog = 1.0 - exp(-dist * 0.0022);
    color = mix(color, vec3(0.56, 0.68, 0.82), clamp(fog * 0.65, 0.0, 0.65));

    gl_FragColor = vec4(acesTone(color), 1.0);
  }
`;

const WATER_FS = /* glsl */ `
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform float uTimeSec;
  uniform float uFlowNorm;
  uniform float uSpillwayOpen;
  uniform float uFloodLevel;
  uniform float uWaterKind; // 0 = reservoir, 1 = river, 2 = spillway, 3 = surge

  varying vec4 vLightPos;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec4 vMatParams;

  vec3 acesTone(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    bool isSpillway = (uWaterKind > 1.5 && uWaterKind < 2.5);
    bool isRiver = (uWaterKind > 0.5 && uWaterKind < 1.5);
    if (isSpillway && uSpillwayOpen < 0.02) discard;

    vec3 p = vWorldPos;
    float flowSpd = isSpillway
      ? (4.8 + 8.5 * uSpillwayOpen)
      : (isRiver ? (1.2 + 2.4 * uFlowNorm + 5.8 * uFloodLevel) : (0.7 + 1.4 * uFlowNorm));

    float w1 = sin(p.x * 0.55 + p.z * 0.35 - uTimeSec * flowSpd);
    float w2 = cos(p.x * 0.90 - p.z * 0.85 - uTimeSec * flowSpd * 1.4);
    float rippleAmp = isRiver ? (0.09 + 0.14 * uFloodLevel) : 0.09;
    vec3 N = normalize(vNormal + vec3(w1 * rippleAmp, 0.0, w2 * rippleAmp));
    vec3 V = normalize(uCamPos - p);
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(V + L);

    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.5);
    vec3 deepWater = isSpillway ? vec3(0.32, 0.68, 0.86) : vec3(0.03, 0.24, 0.40);
    if (isRiver && uFloodLevel > 0.02) {
      // Shift from clear blue-teal river to turbulent muddy/silty floodwater as spillway dumps water!
      deepWater = mix(deepWater, vec3(0.16, 0.30, 0.33), uFloodLevel * 0.65);
    }
    vec3 skyRefl = vec3(0.45, 0.68, 0.92);
    vec3 col = mix(deepWater, skyRefl, fresnel * 0.65);

    float spec = pow(max(dot(N, H), 0.0), 72.0) * 1.8;
    col += vec3(1.05, 1.0, 0.92) * spec;

    if (isSpillway) {
      float foam = smoothstep(0.15, 0.85, sin(p.z * 1.1 - uTimeSec * 14.0) * 0.5 + 0.5 + w2 * 0.35);
      col = mix(col, vec3(0.92, 0.96, 1.0), foam * 0.68);
    } else if (isRiver) {
      // Plunge pool churn near spillway exit
      float churn = exp(-pow((p.z - 30.0) / 11.0, 2.0)) * max(uSpillwayOpen, uFlowNorm * 0.45);
      col = mix(col, vec3(0.86, 0.94, 0.99), churn * 0.58);

      // Rushing organic whitecaps & flood foam streaks down straight channel & over flooded town banks
      if (uFloodLevel > 0.06) {
        float tSpd = uTimeSec * (6.8 + 4.2 * uFloodLevel);
        float wA = sin(p.z * 0.38 - tSpd + sin(p.x * 0.29 + p.z * 0.14) * 2.6);
        float wB = cos(p.x * 0.44 + p.z * 0.27 - tSpd * 0.72 + sin(p.z * 0.19) * 1.8);
        float streak = smoothstep(0.28, 0.88, (wA * 0.55 + wB * 0.45) * 0.5 + 0.5);
        float bankFoam = smoothstep(14.5, 19.0, abs(p.x)) * (1.0 - smoothstep(28.0, 40.0, abs(p.x)));
        float foamAmt = (streak * 0.34 + bankFoam * 0.38) * uFloodLevel;
        col = mix(col, vec3(0.88, 0.95, 0.99), clamp(foamAmt, 0.0, 0.68));
      }
    }

    float alpha = isSpillway
      ? (0.76 + 0.22 * uSpillwayOpen)
      : (isRiver ? (0.82 + 0.12 * uFloodLevel) : 0.82);
    gl_FragColor = vec4(acesTone(col), alpha);
  }
`;

const PARTICLE_VS = /* glsl */ `
  attribute vec2 aCorner;
  attribute vec4 aPosRadius;
  attribute vec4 aColorAlpha;

  uniform vec3 uCamPos;

  varying vec4 vColor;
  varying vec2 vUv;

  void main() {
    vec3 center = aPosRadius.xyz;
    float r = aPosRadius.w;
    vec3 toCam = normalize(uCamPos - center);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
    vec3 up = cross(toCam, right);
    vec3 wp = center + (right * aCorner.x + up * aCorner.y) * r;

    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
    vColor = aColorAlpha;
    vUv = aCorner;
  }
`;

const PARTICLE_FS = /* glsl */ `
  varying vec4 vColor;
  varying vec2 vUv;

  void main() {
    float d2 = dot(vUv, vUv);
    if (d2 > 1.0) discard;
    float soft = exp(-d2 * 2.8);
    gl_FragColor = vec4(vColor.rgb, vColor.a * soft);
  }
`;

function isPortraitAutoLandscape() {
  return window.matchMedia('(max-width: 920px) and (orientation: portrait)').matches;
}

function getLogicalPointerPos(e) {
  if (isPortraitAutoLandscape()) {
    return { x: e.clientY, y: window.innerWidth - e.clientX };
  }
  return { x: e.clientX, y: e.clientY };
}

export class HydroPlant3D {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.onUserInteract = callbacks.onUserInteract || (() => {});

    this.cutaway = 0.0;
    this.heatmap = 0.0;
    this.targetCutaway = 0.0;
    this.targetHeatmap = 0.0;
    this.smoothToTarget = false;

    const initial = CAMERA_PRESETS[0];
    this.camPos = new THREE.Vector3(...initial.pos);
    this.camTarget = new THREE.Vector3(...initial.target);
    this.goalCamPos = this.camPos.clone();
    this.goalCamTarget = this.camTarget.clone();

    this.disposed = false;
    this.dragging = false;
    this.panning = false;
    this.lastPtr = { x: 0, y: 0 };
    this.activePointers = new Map();
    this.lastPinchDist = null;

    this._initRenderer();
    this._initScene();
    this._initInteraction();
    this._bindResize();
  }

  _initRenderer() {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = false;
    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 650.0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    this.lightCamera = new THREE.OrthographicCamera(-95, 95, 85, -85, 10, 320);
    this.lightCamera.position.copy(SUN_DIR).multiplyScalar(140.0).add(new THREE.Vector3(0, 12, 20));
    this.lightCamera.lookAt(0, 10, 20);
    this.lightCamera.updateMatrixWorld();

    this.lightViewProj = new THREE.Matrix4().multiplyMatrices(
      this.lightCamera.projectionMatrix,
      this.lightCamera.matrixWorldInverse
    );

    const depthTexture = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType);
    depthTexture.format = THREE.DepthFormat;
    depthTexture.minFilter = THREE.NearestFilter;
    depthTexture.magFilter = THREE.NearestFilter;

    this.shadowRT = new THREE.WebGLRenderTarget(2048, 2048, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture,
    });
  }

  _initScene() {
    this.scene = new THREE.Scene();

    // Shared uniforms
    this.sharedUniforms = {
      uShadowMap: { value: this.shadowRT.depthTexture },
      uLightViewProj: { value: this.lightViewProj },
      uCamPos: { value: this.camPos.clone() },
      uSunDir: { value: SUN_DIR.clone() },
      uTimeSec: { value: 0.0 },
      uCutaway: { value: 0.0 },
      uHeatmap: { value: 0.0 },
      uFlowNorm: { value: 0.78 },
      uPressureNorm: { value: 0.67 },
      uSpillwayOpen: { value: 0.0 },
      uCityLit: { value: 1.0 },
      uElectricalNorm: { value: 0.78 },
      uReservoirY: { value: 40.5 },
      uRiverY: { value: 0.2 },
      uFloodLevel: { value: 0.0 },
    };

    // 1. Sky dome triangle
    const skyGeom = new THREE.BufferGeometry();
    skyGeom.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)
    );
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VS,
      fragmentShader: SKY_FS,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeom, skyMat);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -1000;
    this.scene.add(this.skyMesh);

    // 2. Shadow override material
    this.shadowMat = new THREE.ShaderMaterial({
      vertexShader: SHADOW_VS,
      fragmentShader: SHADOW_FS,
      uniforms: {
        uLightViewProj: this.sharedUniforms.uLightViewProj,
        uCutaway: this.sharedUniforms.uCutaway,
      },
      side: THREE.DoubleSide,
    });

    // 3. PBR solid material
    this.pbrMat = new THREE.ShaderMaterial({
      vertexShader: PBR_VS,
      fragmentShader: PBR_FS,
      uniforms: this.sharedUniforms,
      side: THREE.DoubleSide,
    });

    // 4. Animated water materials (sharing frame uniforms with explicit uWaterKind)
    const makeWaterMat = (kind) =>
      new THREE.ShaderMaterial({
        vertexShader: PBR_VS,
        fragmentShader: WATER_FS,
        uniforms: {
          ...this.sharedUniforms,
          uWaterKind: { value: kind },
        },
        side: THREE.DoubleSide,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });

    this.waterReservoirMat = makeWaterMat(0.0);
    this.waterRiverMat = makeWaterMat(1.0);
    this.waterSpillwayMat = makeWaterMat(2.0);
    this.waterSurgeMat = makeWaterMat(3.0);

    // Build exact procedural plant geometries
    const geoms = buildHydroPlantGeometries();
    this.geoms = geoms;
    this.towers = getTransmissionTowers();

    this.solidGroup = new THREE.Group();
    this.scene.add(this.solidGroup);

    this.staticWorldMesh = new THREE.Mesh(geoms.staticWorld, this.pbrMat);
    this.staticWorldMesh.frustumCulled = false;
    this.solidGroup.add(this.staticWorldMesh);

    this.runnerRotorMesh = new THREE.Mesh(geoms.runnerRotor, this.pbrMat);
    this.runnerRotorMesh.position.set(TURBINE_X, 0.0, TURBINE_Z);
    this.runnerRotorMesh.frustumCulled = false;
    this.solidGroup.add(this.runnerRotorMesh);

    this.intakeGateMesh = new THREE.Mesh(geoms.intakeGate, this.pbrMat);
    this.intakeGateMesh.position.set(PEN_X, PEN_TOP_Y + 6.4, PEN_TOP_Z - 5.2);
    this.intakeGateMesh.frustumCulled = false;
    this.solidGroup.add(this.intakeGateMesh);

    this.spillwayGateMeshes = [];
    for (let s = 0; s < 3; ++s) {
      const m = new THREE.Mesh(geoms.spillwayGate, this.pbrMat);
      m.position.set(-49.0 + s * 10.0, 39.5, -11.5);
      m.frustumCulled = false;
      this.solidGroup.add(m);
      this.spillwayGateMeshes.push(m);
    }

    // 16 Wicket Gates (excluded from shadow pass to match Metal)
    this.wicketGroup = new THREE.Group();
    this.scene.add(this.wicketGroup);
    this.wicketGateMeshes = [];
    for (let w = 0; w < 16; ++w) {
      const a = (TWO_PI * w) / 16.0;
      const m = new THREE.Mesh(geoms.wicketGateUnit, this.pbrMat);
      m.position.set(TURBINE_X + Math.cos(a) * 5.1, TURBINE_Y, TURBINE_Z + Math.sin(a) * 5.1);
      m.frustumCulled = false;
      this.wicketGroup.add(m);
      this.wicketGateMeshes.push({ mesh: m, baseAngle: a });
    }

    // Animated water surfaces (split so reservoir drains & river floods independently!)
    this.waterGroup = new THREE.Group();
    this.scene.add(this.waterGroup);

    this.reservoirWaterMesh = new THREE.Mesh(geoms.reservoirWater, this.waterReservoirMat);
    this.reservoirWaterMesh.position.y = 40.5;
    this.reservoirWaterMesh.renderOrder = 10;
    this.reservoirWaterMesh.frustumCulled = false;
    this.waterGroup.add(this.reservoirWaterMesh);

    this.riverWaterMesh = new THREE.Mesh(geoms.riverWater, this.waterRiverMat);
    this.riverWaterMesh.position.y = 0.2;
    this.riverWaterMesh.renderOrder = 10;
    this.riverWaterMesh.frustumCulled = false;
    this.waterGroup.add(this.riverWaterMesh);

    this.spillwayWaterMesh = new THREE.Mesh(geoms.spillwayWater, this.waterSpillwayMat);
    this.spillwayWaterMesh.renderOrder = 11;
    this.spillwayWaterMesh.frustumCulled = false;
    this.waterGroup.add(this.spillwayWaterMesh);

    this.surgeWaterMesh = new THREE.Mesh(geoms.surgeWater, this.waterSurgeMat);
    this.surgeWaterMesh.position.set(PEN_X, 1.5, SURGE_Z);
    this.surgeWaterMesh.renderOrder = 10;
    this.surgeWaterMesh.frustumCulled = false;
    this.waterGroup.add(this.surgeWaterMesh);

    // 5. Instanced flow/spray/cavitation/electricity billboard particles
    const pGeom = new THREE.InstancedBufferGeometry();
    const quadCorners = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
    // Provide dummy position attribute for Three.js compatibility
    pGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
    pGeom.setAttribute('aCorner', new THREE.BufferAttribute(quadCorners, 2));

    this.partPosRad = new Float32Array(MAX_PARTICLES * 4);
    this.partColAlpha = new Float32Array(MAX_PARTICLES * 4);

    this.posRadAttr = new THREE.InstancedBufferAttribute(this.partPosRad, 4);
    this.posRadAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAlphaAttr = new THREE.InstancedBufferAttribute(this.partColAlpha, 4);
    this.colAlphaAttr.setUsage(THREE.DynamicDrawUsage);

    pGeom.setAttribute('aPosRadius', this.posRadAttr);
    pGeom.setAttribute('aColorAlpha', this.colAlphaAttr);
    pGeom.instanceCount = 0;

    this.particleMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VS,
      fragmentShader: PARTICLE_FS,
      uniforms: {
        uCamPos: this.sharedUniforms.uCamPos,
      },
      side: THREE.DoubleSide,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    this.particleMesh = new THREE.Mesh(pGeom, this.particleMat);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.renderOrder = 20;
    this.scene.add(this.particleMesh);
    this.particleGeom = pGeom;
  }

  _bindResize() {
    this._onResize = () => {
      if (this.disposed) return;
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };
    this.resizeObserver = new ResizeObserver(this._onResize);
    this.resizeObserver.observe(this.container);
    window.addEventListener('resize', this._onResize);
  }

  _orbit(dx, dy) {
    const offset = this.camPos.clone().sub(this.camTarget);
    const radius = Math.max(10.0, offset.length());
    let yaw = Math.atan2(offset.x, offset.z) - dx * 0.0065;
    let pitch = Math.asin(clampf(offset.y / radius, -0.96, 0.96)) + dy * 0.0065;
    pitch = clampf(pitch, 0.06, 1.48);

    offset.x = Math.sin(yaw) * Math.cos(pitch) * radius;
    offset.y = Math.sin(pitch) * radius;
    offset.z = Math.cos(yaw) * Math.cos(pitch) * radius;
    this.camPos.copy(this.camTarget).add(offset);
    this.goalCamPos.copy(this.camPos);
    this.goalCamTarget.copy(this.camTarget);
  }

  _pan(dx, dy) {
    const fwd = this.camTarget.clone().sub(this.camPos).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
    const dist = this.camPos.distanceTo(this.camTarget);
    const scale = dist * 0.0014;
    const delta = right.multiplyScalar(-dx * scale).add(up.multiplyScalar(dy * scale));
    this.camTarget.add(delta);
    this.camPos.add(delta);
    this.goalCamPos.copy(this.camPos);
    this.goalCamTarget.copy(this.camTarget);
  }

  _zoom(factor) {
    const offset = this.camPos.clone().sub(this.camTarget);
    const newDist = clampf(offset.length() * factor, 11.0, 260.0);
    offset.normalize().multiplyScalar(newDist);
    this.camPos.copy(this.camTarget).add(offset);
    this.goalCamPos.copy(this.camPos);
  }

  _initInteraction() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';

    this._onContextMenu = (e) => e.preventDefault();
    el.addEventListener('contextmenu', this._onContextMenu);

    this._onPointerDown = (e) => {
      el.setPointerCapture(e.pointerId);
      const pt = getLogicalPointerPos(e);
      this.activePointers.set(e.pointerId, pt);
      if (this.activePointers.size === 1) {
        this.dragging = true;
        this.panning = e.button === 2 || e.shiftKey;
        this.lastPtr = pt;
      } else if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
      this.smoothToTarget = false;
      this.onUserInteract();
    };

    this._onPointerMove = (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      const pt = getLogicalPointerPos(e);
      this.activePointers.set(e.pointerId, pt);

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.lastPinchDist && dist > 1) {
          this._zoom(this.lastPinchDist / dist);
        }
        this.lastPinchDist = dist;
        return;
      }

      if (!this.dragging) return;
      const dx = pt.x - this.lastPtr.x;
      const dy = pt.y - this.lastPtr.y;
      this.lastPtr = pt;
      if (this.panning) this._pan(dx, dy);
      else this._orbit(dx, dy);
    };

    this._onPointerUp = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) this.lastPinchDist = null;
      if (this.activePointers.size === 0) {
        this.dragging = false;
        this.panning = false;
      }
    };

    this._onWheel = (e) => {
      e.preventDefault();
      this.smoothToTarget = false;
      this.onUserInteract();
      const factor = e.deltaY > 0 ? 1.09 : 0.92;
      this._zoom(factor);
    };

    el.addEventListener('pointerdown', this._onPointerDown);
    el.addEventListener('pointermove', this._onPointerMove);
    el.addEventListener('pointerup', this._onPointerUp);
    el.addEventListener('pointercancel', this._onPointerUp);
    el.addEventListener('wheel', this._onWheel, { passive: false });
  }

  applyPreset(idx) {
    const preset = CAMERA_PRESETS[clampf(idx, 0, CAMERA_PRESETS.length - 1)];
    this.goalCamPos.set(...preset.pos);
    this.goalCamTarget.set(...preset.target);
    this.targetCutaway = preset.cutaway;
    this.targetHeatmap = preset.heatmap;
    this.smoothToTarget = true;
    return preset;
  }

  setTourPose(pos, target, cutaway, heatmap) {
    this.camPos.set(...pos);
    this.camTarget.set(...target);
    this.goalCamPos.copy(this.camPos);
    this.goalCamTarget.copy(this.camTarget);
    this.cutaway = cutaway;
    this.targetCutaway = cutaway;
    this.heatmap = heatmap;
    this.targetHeatmap = heatmap;
    this.smoothToTarget = false;
  }

  setCutaway(v) {
    this.cutaway = clampf(v, 0.0, 1.0);
    this.targetCutaway = this.cutaway;
  }

  setHeatmap(v) {
    this.heatmap = clampf(v, 0.0, 1.0);
    this.targetHeatmap = this.heatmap;
  }

  _updateParticles(st, inputs, heatmap) {
    const pr = this.partPosRad;
    const ca = this.partColAlpha;
    let count = 0;

    const push = (px, py, pz, r, cr, cg, cb, a) => {
      if (count >= MAX_PARTICLES) return;
      const o = count * 4;
      pr[o] = px;
      pr[o + 1] = py;
      pr[o + 2] = pz;
      pr[o + 3] = r;
      ca[o] = cr;
      ca[o + 1] = cg;
      ca[o + 2] = cb;
      ca[o + 3] = a;
      count++;
    };

    const t = st.simTime;
    const flowNorm = clampf(st.flowM3s / RATED_FLOW_M3S, 0.0, 1.25);
    const pNorm = clampf(st.penstockPressureBar / 18.0, 0.0, 1.0);
    const tmpPos = [0, 0, 0];
    const tmpCol = [0, 0, 0];

    // 1. 2,400 Water Streamline Particles
    if (flowNorm > 0.02) {
      const speed = 0.06 + 0.16 * flowNorm;
      const alpha = 0.58 * clampf(flowNorm + 0.25, 0.0, 1.0);
      for (let i = 0; i < 2400; ++i) {
        const sa = hash1f(Math.imul(i, 1973) + 17);
        const sb = hash1f(Math.imul(i, 3571) + 89);
        const phase = (hash1f(Math.imul(i, 7919)) + t * speed) % 1.0;
        const pLocal = sampleHydraulicPath(phase, sa, sb, tmpPos);
        let cr = 0.24, cg = 0.78, cb = 0.98;
        if (heatmap > 0.01) {
          pressureColorCPU(pLocal * pNorm, tmpCol);
          cr = lerpNum(cr, tmpCol[0], heatmap);
          cg = lerpNum(cg, tmpCol[1], heatmap);
          cb = lerpNum(cb, tmpCol[2], heatmap);
        }
        const r = phase > 0.64 && phase < 0.80 ? 0.22 : 0.28;
        push(tmpPos[0], tmpPos[1], tmpPos[2], r, cr, cg, cb, alpha);
      }
    }

    // 2. 900 Spillway Waterfall Spray & Foam Particles (matching lowered y = 30.8 sill crest)
    if (inputs.spillwayGate > 0.02 && st.spillwayFlowM3s > 5.0) {
      const spOpen = inputs.spillwayGate;
      for (let i = 0; i < 900; ++i) {
        const chute = i % 3;
        const sx = -49.0 + chute * 10.0;
        const u = (hash1f(Math.imul(i, 4219)) + t * (0.48 + 0.48 * spOpen)) % 1.0;
        const lat = (hash1f(Math.imul(i, 6133)) - 0.5) * 6.8;
        let y = 30.8 * (1.0 - u * u * 0.99) + 0.9 + hash1f(Math.imul(i, 991)) * 1.4 * u;
        let z = -10.0 + u * 36.0;
        if (u > 0.84) {
          const bounce = (u - 0.84) / 0.16;
          y += Math.sin(bounce * Math.PI) * (3.2 + 4.4 * spOpen);
          z += bounce * 8.5;
        }
        push(sx + lat, y, z, 0.30 + 0.48 * u, 0.92, 0.97, 1.0, 0.38 * spOpen);
      }
    }

    // 2B. Up to 650 Churning Flood-Wave & Bank Overflow Foam Particles rushing past riverside houses
    if (st.floodLevel > 0.08) {
      const fl = st.floodLevel;
      const nFlood = Math.floor(fl * 650);
      for (let i = 0; i < nFlood; ++i) {
        const u = (hash1f(Math.imul(i, 3889)) + t * (0.28 + 0.28 * fl)) % 1.0;
        const z = 26.0 + u * 146.0;
        const spreadX = 14.0 + fl * 28.0; // spreads over both riverbanks & streets around houses!
        const x = (hash1f(Math.imul(i, 6763)) - 0.5) * 2.0 * spreadX;
        const y = st.riverWaterY + 0.12 + hash1f(Math.imul(i, 1217)) * (0.55 + 0.75 * fl);
        push(x, y, z, 0.35 + 0.45 * fl, 0.88, 0.95, 1.0, 0.34 * fl);
      }
    }

    // 3. Up to 400 Draft Tube Vortex Cavitation Bubbles
    if (st.cavitationIndex > 0.12) {
      const cav = st.cavitationIndex;
      const nBub = Math.floor(cav * 400);
      for (let i = 0; i < nBub; ++i) {
        const u = (hash1f(Math.imul(i, 2221)) + t * 0.55) % 1.0;
        const a = u * 12.0 + hash1f(Math.imul(i, 311)) * TWO_PI;
        const r = 0.8 + u * 1.6;
        push(
          TURBINE_X + Math.cos(a) * r,
          -0.6 - u * 4.5,
          TURBINE_Z + Math.sin(a) * r + u * u * 5.0,
          0.26,
          1.0, 0.95, 0.85, 0.72 * cav
        );
      }
    }

    // 4. 220 Generator Flux + 360 3-Phase Electricity Pulses
    const elecNorm = clampf(st.electricalOutputMW / RATED_POWER_MW, 0.0, 1.1);
    if (elecNorm > 0.04 && inputs.gridBreakerClosed) {
      for (let i = 0; i < 220; ++i) {
        const ph = i % 3;
        const a = ((hash1f(Math.imul(i, 5113)) + t * 0.85) % 1.0) * TWO_PI;
        const y = GEN_Y + (hash1f(Math.imul(i, 8089)) - 0.5) * 4.4;
        let cr, cg, cb;
        if (ph === 0) { cr = 1.0; cg = 0.74; cb = 0.24; }
        else if (ph === 1) { cr = 0.28; cg = 0.88; cb = 1.0; }
        else { cr = 1.0; cg = 0.42; cb = 0.55; }
        push(
          TURBINE_X + Math.cos(a) * 4.65,
          y,
          TURBINE_Z + Math.sin(a) * 4.65,
          0.19,
          cr, cg, cb, 0.68 * elecNorm
        );
      }

      const towers = this.towers;
      const txX = 22.0, txY = 7.0, txZ = 22.0;
      for (let i = 0; i < 360; ++i) {
        const ph = i % 3;
        const offX = (ph - 1) * 5.2;
        const txOff = (ph - 1) * 2.2;
        const pTxX = txX + txOff, pTxY = txY + 9.8, pTxZ = txZ;
        const tw0X = towers[0].base[0] + offX, tw0Y = towers[0].crossY - 2.6, tw0Z = towers[0].base[2];
        const tw1X = towers[1].base[0] + offX, tw1Y = towers[1].crossY - 2.6, tw1Z = towers[1].base[2];
        const tw2X = towers[2].base[0] + offX, tw2Y = towers[2].crossY - 2.6, tw2Z = towers[2].base[2];
        const u = (hash1f(Math.imul(i, 2999)) + t * 0.42) % 1.0;

        let px, py, pz;
        if (u < 0.25) {
          const k = u / 0.25;
          px = lerpNum(7.0, pTxX, k);
          py = lerpNum(14.5 + (ph - 1) * 0.4, pTxY, k);
          pz = lerpNum(14.0 + (ph - 1) * 1.2, pTxZ, k);
        } else if (u < 0.45) {
          const k = (u - 0.25) / 0.20;
          px = lerpNum(pTxX, tw0X, k);
          py = lerpNum(pTxY, tw0Y, k) - 2.0 * 4.0 * k * (1.0 - k);
          pz = lerpNum(pTxZ, tw0Z, k);
        } else if (u < 0.72) {
          const k = (u - 0.45) / 0.27;
          px = lerpNum(tw0X, tw1X, k);
          py = lerpNum(tw0Y, tw1Y, k) - 4.2 * 4.0 * k * (1.0 - k);
          pz = lerpNum(tw0Z, tw1Z, k);
        } else {
          const k = (u - 0.72) / 0.28;
          px = lerpNum(tw1X, tw2X, k);
          py = lerpNum(tw1Y, tw2Y, k) - 3.8 * 4.0 * k * (1.0 - k);
          pz = lerpNum(tw1Z, tw2Z, k);
        }

        let cr, cg, cb;
        if (ph === 0) { cr = 1.0; cg = 0.85; cb = 0.28; }
        else if (ph === 1) { cr = 0.32; cg = 0.92; cb = 1.0; }
        else { cr = 0.95; cg = 0.48; cb = 0.62; }
        push(px, py, pz, 0.34, cr, cg, cb, 0.86 * elecNorm);
      }
    }

    this.particleGeom.instanceCount = count;
    if (count > 0) {
      this.posRadAttr.clearUpdateRanges();
      this.posRadAttr.addUpdateRange(0, count * 4);
      this.posRadAttr.needsUpdate = true;

      this.colAlphaAttr.clearUpdateRanges();
      this.colAlphaAttr.addUpdateRange(0, count * 4);
      this.colAlphaAttr.needsUpdate = true;
    }
  }

  render(st, inputs, dt = 0.016) {
    if (this.disposed) return;

    if (this.smoothToTarget) {
      const k = 1.0 - Math.exp(-dt * 6.5);
      this.camPos.lerp(this.goalCamPos, k);
      this.camTarget.lerp(this.goalCamTarget, k);
      this.cutaway = lerpNum(this.cutaway, this.targetCutaway, k);
      this.heatmap = lerpNum(this.heatmap, this.targetHeatmap, k);
      if (
        this.camPos.distanceTo(this.goalCamPos) < 0.05 &&
        this.camTarget.distanceTo(this.goalCamTarget) < 0.05 &&
        Math.abs(this.cutaway - this.targetCutaway) < 0.005 &&
        Math.abs(this.heatmap - this.targetHeatmap) < 0.005
      ) {
        this.camPos.copy(this.goalCamPos);
        this.camTarget.copy(this.goalCamTarget);
        this.cutaway = this.targetCutaway;
        this.heatmap = this.targetHeatmap;
        this.smoothToTarget = false;
      }
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // Update uniforms
    const u = this.sharedUniforms;
    u.uCamPos.value.copy(this.camPos);
    u.uTimeSec.value = st.simTime;
    u.uCutaway.value = this.cutaway;
    u.uHeatmap.value = this.heatmap;
    u.uFlowNorm.value = clampf(st.flowM3s / RATED_FLOW_M3S, 0.0, 1.25);
    u.uPressureNorm.value = clampf(st.penstockPressureBar / 18.0, 0.0, 1.0);
    u.uSpillwayOpen.value = st.spillwayFlowM3s > 5.0 ? inputs.spillwayGate : 0.0;
    u.uCityLit.value = st.cityLitFactor;
    u.uElectricalNorm.value = clampf(st.electricalOutputMW / RATED_POWER_MW, 0.0, 1.1);
    u.uReservoirY.value = st.reservoirWaterY;
    u.uRiverY.value = st.riverWaterY;
    u.uFloodLevel.value = st.floodLevel;

    // Dynamic transforms
    this.runnerRotorMesh.rotation.y = st.runnerAngleRad;
    this.intakeGateMesh.position.y = PEN_TOP_Y + inputs.intakeGate * 6.4;
    for (let s = 0; s < 3; ++s) {
      this.spillwayGateMeshes[s].position.y = 35.8 + inputs.spillwayGate * 6.5;
    }

    // Dynamic reservoir drain & downstream straight river flood levels
    this.reservoirWaterMesh.position.y = st.reservoirWaterY;
    this.riverWaterMesh.position.y = st.riverWaterY;
    this.spillwayWaterMesh.visible = inputs.spillwayGate > 0.02 && st.spillwayFlowM3s > 5.0;

    const vaneAngleRad = (st.wicketAngleDeg * Math.PI) / 180.0;
    for (const w of this.wicketGateMeshes) {
      w.mesh.rotation.y = -w.baseAngle + 0.35 + vaneAngleRad;
    }

    const surgeH = clampf(((st.surgeLevelM - 75.0) / 93.0) * 44.0, 3.0, 45.5);
    this.surgeWaterMesh.scale.set(1.0, surgeH, 1.0);
    this.surgeWaterMesh.visible = this.cutaway > 0.1;

    this._updateParticles(st, inputs, this.heatmap);

    // PASS 1: 2048x2048 Directional Shadow Map
    this.skyMesh.visible = false;
    this.wicketGroup.visible = false;
    this.waterGroup.visible = false;
    this.particleMesh.visible = false;
    this.scene.overrideMaterial = this.shadowMat;

    this.renderer.setRenderTarget(this.shadowRT);
    this.renderer.clearDepth();
    this.renderer.render(this.scene, this.lightCamera);

    // PASS 2: Main 3D PBR + Sky + Water + Instanced Particles
    this.scene.overrideMaterial = null;
    this.skyMesh.visible = true;
    this.wicketGroup.visible = true;
    this.waterGroup.visible = true;
    this.particleMesh.visible = this.particleGeom.instanceCount > 0;

    this.renderer.setRenderTarget(null);
    this.renderer.setClearColor(0x2e4770, 1.0);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this._onResize);

    const el = this.renderer.domElement;
    el.removeEventListener('contextmenu', this._onContextMenu);
    el.removeEventListener('pointerdown', this._onPointerDown);
    el.removeEventListener('pointermove', this._onPointerMove);
    el.removeEventListener('pointerup', this._onPointerUp);
    el.removeEventListener('pointercancel', this._onPointerUp);
    el.removeEventListener('wheel', this._onWheel);

    for (const g of Object.values(this.geoms || {})) g.dispose();
    this.particleGeom?.dispose();
    this.skyMesh?.geometry?.dispose();
    this.skyMesh?.material?.dispose();
    this.shadowMat?.dispose();
    this.pbrMat?.dispose();
    this.waterReservoirMat?.dispose();
    this.waterRiverMat?.dispose();
    this.waterSpillwayMat?.dispose();
    this.waterSurgeMat?.dispose();
    this.particleMat?.dispose();
    this.shadowRT?.dispose();
    this.renderer.dispose();
    el.remove();
  }
}
