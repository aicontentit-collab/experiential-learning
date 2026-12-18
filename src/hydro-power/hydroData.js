// Exact HydroForge camera presets and 8-stage guided tour metadata

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

function lerpVec(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export const CAMERA_PRESETS = [
  {
    name: '1. Overview',
    desc: 'Full Arch-Gravity Dam, Reservoir, Powerhouse, Switchyard & Valley City.',
    pos: [68.0, 44.0, 94.0],
    target: [4.0, 12.0, 10.0],
    cutaway: 0.0,
    heatmap: 0.0,
  },
  {
    name: '2. Cutaway',
    desc: 'Internal hydraulic path: Penstock, Surge Tank, Spiral Case, Turbine & Generator.',
    pos: [-9.0, 24.0, 68.0],
    target: [-4.0, 14.0, 6.0],
    cutaway: 0.96,
    heatmap: 0.0,
  },
  {
    name: '3. Turbine',
    desc: '13-blade sculpted Francis runner, 16 pivoting wicket gates & spiral volute.',
    pos: [3.8, 6.2, 34.0],
    target: [-0.5, 1.8, 13.5],
    cutaway: 1.0,
    heatmap: 0.0,
  },
  {
    name: '4. Generator',
    desc: '24-pole electromagnet rotor spinning inside 36 copper stator windings (50 Hz).',
    pos: [4.5, 17.5, 29.5],
    target: [0.0, 13.5, 14.0],
    cutaway: 1.0,
    heatmap: 0.0,
  },
  {
    name: '5. Spillway',
    desc: '3 concrete flood spillway chutes, reservoir drain level & surge into straight river.',
    pos: [-62.0, 56.0, 48.0],
    target: [-32.0, 22.0, 0.0],
    cutaway: 0.0,
    heatmap: 0.0,
  },
  {
    name: '6. City Grid',
    desc: 'Straight river, riverside houses on both banks & 400 kV valley grid.',
    pos: [0.0, 44.0, 178.0],
    target: [0.0, 8.0, 72.0],
    cutaway: 0.0,
    heatmap: 0.0,
  },
];

export const TOUR_STAGES = [
  {
    title: 'Dam Reservoir — Stored Potential Energy',
    subtitle: 'Water held high behind the curved arch-gravity dam stores gravitational potential energy (Head H = 125 m).',
    pos: [46.0, 76.0, -86.0],
    target: [-4.0, 36.0, -18.0],
    cutaway: 0.0,
    heatmap: 0.0,
    durationSec: 6.0,
  },
  {
    title: 'Intake Trash Racks & Control Gate',
    subtitle: 'Debris is filtered by steel trash racks while the intake head gate admits water into the steel penstock.',
    pos: [-26.0, 44.0, -54.0],
    target: [-10.5, 30.0, -24.0],
    cutaway: 0.85,
    heatmap: 0.0,
    durationSec: 6.0,
  },
  {
    title: 'High-Pressure Penstock & Surge Tank',
    subtitle: 'Gravity converts head into high-pressure flow (~12 bar). The surge tank absorbs Joukowsky water-hammer spikes.',
    pos: [-26.0, 48.0, 18.0],
    target: [-10.5, 20.0, -10.0],
    cutaway: 0.98,
    heatmap: 0.85,
    durationSec: 6.0,
  },
  {
    title: '360° Spiral Case & 16 Wicket Gates',
    subtitle: 'The tapering scroll case distributes water evenly 360°; pivoting wicket gates throttle discharge Q (0°–35°).',
    pos: [-6.5, 8.5, 35.0],
    target: [-1.0, 1.8, 13.5],
    cutaway: 1.0,
    heatmap: 0.25,
    durationSec: 6.0,
  },
  {
    title: 'Francis Reaction Turbine & Draft Tube',
    subtitle: 'Water pushes 13 sculpted runner blades radially inward, spinning the shaft at 250 RPM before exiting via draft tube.',
    pos: [3.8, 6.2, 34.0],
    target: [-0.5, 1.8, 13.5],
    cutaway: 1.0,
    heatmap: 0.0,
    durationSec: 6.0,
  },
  {
    title: 'Forged Shaft & 24-Pole AC Generator',
    subtitle: 'Mechanical torque spins the 24-pole rotor inside 36 copper stator coils, inducing 3-phase 50 Hz AC at 13.8 kV.',
    pos: [4.5, 17.5, 29.5],
    target: [0.0, 13.5, 14.0],
    cutaway: 1.0,
    heatmap: 0.0,
    durationSec: 6.0,
  },
  {
    title: 'Step-Up Transformer & 400 kV Towers',
    subtitle: 'Voltage is stepped up from 13.8 kV to 400 kV to minimize losses across steel-lattice transmission towers.',
    pos: [56.0, 34.0, 52.0],
    target: [26.0, 14.0, 28.0],
    cutaway: 0.0,
    heatmap: 0.0,
    durationSec: 6.0,
  },
  {
    title: 'Electricity Reaching Homes — Valley Grid',
    subtitle: 'Three-phase power flows down catenary cables into the valley substation, illuminating riverside homes along both banks.',
    pos: [0.0, 44.0, 178.0],
    target: [0.0, 8.0, 72.0],
    cutaway: 0.0,
    heatmap: 0.0,
    durationSec: 6.0,
  },
];

export function getTourTotalDuration() {
  return TOUR_STAGES.reduce((acc, s) => acc + s.durationSec, 0.0);
}

export function getTourStageStartTime(stageIdx) {
  const clamped = Math.max(0, Math.min(TOUR_STAGES.length - 1, stageIdx));
  let acc = 0.0;
  for (let i = 0; i < clamped; ++i) acc += TOUR_STAGES[i].durationSec;
  return acc;
}

export function evaluateTourAtTime(tourSec) {
  const totalDur = getTourTotalDuration();
  const t = clamp(tourSec, 0.0, Math.max(0.01, totalDur));

  let acc = 0.0;
  let idx = TOUR_STAGES.length - 1;
  let localT = TOUR_STAGES[idx].durationSec;
  for (let i = 0; i < TOUR_STAGES.length; ++i) {
    if (t <= acc + TOUR_STAGES[i].durationSec || i === TOUR_STAGES.length - 1) {
      idx = i;
      localT = t - acc;
      break;
    }
    acc += TOUR_STAGES[i].durationSec;
  }

  const cur = TOUR_STAGES[idx];
  const dur = Math.max(0.1, cur.durationSec);
  const glideStart = dur * 0.60;

  let pos = cur.pos;
  let target = cur.target;
  let cutaway = cur.cutaway;
  let heatmap = cur.heatmap;

  if (idx + 1 < TOUR_STAGES.length && localT > glideStart) {
    const u = smoothstep(glideStart, dur, localT);
    const nxt = TOUR_STAGES[idx + 1];
    pos = lerpVec(cur.pos, nxt.pos, u);
    target = lerpVec(cur.target, nxt.target, u);
    cutaway = cur.cutaway + (nxt.cutaway - cur.cutaway) * u;
    heatmap = cur.heatmap + (nxt.heatmap - cur.heatmap) * u;
  }

  return {
    stageIdx: idx,
    localProgress: clamp(localT / dur, 0.0, 1.0),
    totalDur,
    pos,
    target,
    cutaway,
    heatmap,
  };
}
