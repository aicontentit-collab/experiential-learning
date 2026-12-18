// HydroForge physics engine (manual wicket gate control + responsive reservoir drain, pressure drop & city flooding)

export const RHO_WATER = 1000.0;      // kg/m^3
export const GRAVITY = 9.80665;       // m/s^2
export const PENSTOCK_DIAM = 5.2;     // m
export const PENSTOCK_AREA = Math.PI * (PENSTOCK_DIAM * 0.5) * (PENSTOCK_DIAM * 0.5);
export const PENSTOCK_LENGTH = 240.0; // m
export const DARCY_F = 0.014;         // welded steel friction factor
export const WAVE_CELERITY = 1050.0;  // m/s acoustic water hammer speed in steel penstock
export const RATED_FLOW_M3S = 225.0;  // m^3/s
export const RATED_POWER_MW = 250.0;  // MW
export const GRID_NOMINAL_HZ = 50.0;  // Hz
export const GENERATOR_POLES = 24;    // poles
export const SYNC_RPM = (120.0 * GRID_NOMINAL_HZ) / GENERATOR_POLES; // 250.0 RPM
export const STATOR_KV = 13.8;        // kV
export const GRID_KV = 400.0;         // kV

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function computeReservoirWaterY(headwaterM) {
  if (headwaterM <= 125.0) {
    return 24.0 + ((headwaterM - 80.0) / 45.0) * 16.5; // 125m -> 40.5, 95m -> 29.5, 82m -> 24.7
  }
  return 40.5 + ((headwaterM - 125.0) / 30.0) * 4.5; // 155m -> 45.0
}

export function createDefaultInputs() {
  return {
    intakeGate: 1.0,        // 0..1 main intake head gate
    wicketGateTarget: 0.78, // 0..1 direct manual wicket gate setpoint (0..35 deg)
    spillwayGate: 0.0,      // 0..1 flood spillway radial gates
    riverInflowM3s: 175.0,  // m^3/s incoming river water into reservoir
    gridBreakerClosed: true,// true = synchronized to 400 kV city grid
    challengeMode: false,   // dynamic city load + flood event game mode
    paused: false,
  };
}

export function computeSynchronousRPM(freqHz, poles = GENERATOR_POLES) {
  return (120.0 * freqHz) / Math.max(2, poles);
}

export function computePowerMW(eta, flowM3s, netHeadM) {
  return (eta * RHO_WATER * GRAVITY * flowM3s * netHeadM) / 1e6;
}

export function computeFrancisEfficiency(flowRatio, speedRatio) {
  const q = clamp(flowRatio, 0.0, 1.35);
  if (q < 0.03) return 0.10;
  const dq = q - 0.78;
  const flowFactor = 0.935 - 0.85 * dq * dq - 0.35 * Math.max(0.0, 0.30 - q);
  const ds = speedRatio - 1.0;
  const speedFactor = Math.exp(-2.8 * ds * ds);
  return clamp(flowFactor * speedFactor, 0.12, 0.935);
}

export class HydroPhysicsEngine {
  constructor() {
    this.st = {};
    this.reset();
  }

  get state() {
    return this.st;
  }

  reset() {
    const st = {
      simTime: 0.0,

      // Hydraulic
      headwaterM: 125.0,
      tailwaterM: 0.0,
      grossHeadM: 125.0,
      frictionLossM: 0.0,
      netHeadM: 121.3,
      wicketGateActual: 0.78,
      wicketAngleDeg: 0.78 * 35.0,
      flowM3s: 175.5,
      prevFlowM3s: 175.5,
      penstockVelMps: 0.0,
      spillwayFlowM3s: 0.0,

      // Dynamic water surfaces & flooding
      reservoirWaterY: computeReservoirWaterY(125.0),
      floodLevel: 0.0,
      riverWaterY: 0.2,

      // Transient Surge Tank & Joukowsky Water Hammer
      surgeLevelM: 122.0,
      surgeVelMps: 0.0,
      hammerHeadM: 0.0,
      penstockPressureBar: 12.1,

      // Turbine & Efficiency
      efficiency: 0.935,
      hydraulicPowerMW: 208.0,
      mechanicalPowerMW: 194.0,
      rpm: SYNC_RPM,
      omegaRadSec: SYNC_RPM * ((2.0 * Math.PI) / 60.0),
      runnerAngleRad: 0.0,
      cavitationIndex: 0.0,

      // Electrical & Grid
      gridDemandMW: 195.0,
      electricalOutputMW: 194.0,
      gridFreqHz: GRID_NOMINAL_HZ,
      acPhaseRad: 0.0,
      statorVoltageKV: STATOR_KV,
      gridVoltageKV: GRID_KV,

      // Challenge Mode & Alarms
      alarmWaterHammer: false,
      alarmCavitation: false,
      alarmFlood: false,
      alarmFreqTrip: false,
      alarmBlackout: false,
      stabilityScore: 100.0,
      challengeClock: 0.0,
      cityLitFactor: 1.0,
    };

    st.penstockVelMps = st.flowM3s / PENSTOCK_AREA;
    st.frictionLossM =
      DARCY_F *
      (PENSTOCK_LENGTH / PENSTOCK_DIAM) *
      ((st.penstockVelMps * st.penstockVelMps) / (2.0 * GRAVITY));
    st.netHeadM = st.grossHeadM - st.frictionLossM;
    st.surgeLevelM = st.netHeadM;
    st.penstockPressureBar = (RHO_WATER * GRAVITY * st.netHeadM) / 1e5;
    st.efficiency = computeFrancisEfficiency(st.flowM3s / RATED_FLOW_M3S, 1.0);
    st.hydraulicPowerMW = (RHO_WATER * GRAVITY * st.flowM3s * st.netHeadM) / 1e6;
    st.mechanicalPowerMW = st.efficiency * st.hydraulicPowerMW;
    st.electricalOutputMW = st.mechanicalPowerMW;
    st.gridDemandMW = st.electricalOutputMW;

    this.st = st;
  }

  step(dt, inputs) {
    if (inputs.paused || dt <= 0.0) return;
    dt = Math.min(dt, 0.05);
    const st = this.st;
    st.simTime += dt;

    // 1. Dynamic City Demand & Monsoon Inflow in Challenge Mode
    if (inputs.challengeMode) {
      st.challengeClock += dt;
      const ct = st.challengeClock;
      const baseLoad = 165.0 + 48.0 * Math.sin(ct * 0.18) + 22.0 * Math.sin(ct * 0.43 + 1.1);
      st.gridDemandMW = clamp(baseLoad, 95.0, 240.0);
      const floodPulse = Math.max(0.0, Math.sin(ct * 0.11 - 1.2));
      inputs.riverInflowM3s = 180.0 + 240.0 * floodPulse * floodPulse;
    } else {
      st.gridDemandMW = 185.0 + 18.0 * Math.sin(st.simTime * 0.12);
    }

    // 2. Direct manual wicket gate hydraulic actuator (no Auto-Governor PID override)
    const gateRate = 1.25;
    const dg = inputs.wicketGateTarget - st.wicketGateActual;
    const maxDg = gateRate * dt;
    st.wicketGateActual = clamp(st.wicketGateActual + clamp(dg, -maxDg, maxDg), 0.0, 1.0);
    st.wicketAngleDeg = st.wicketGateActual * 35.0;

    // 3. Reservoir Water Balance (clearly responsive drain when spillway flood gates open!)
    const spillwayDischarge =
      clamp(inputs.spillwayGate, 0.0, 1.0) *
      480.0 *
      Math.pow(Math.max(0.0, (st.headwaterM - 86.0) / 39.0), 1.15);
    st.spillwayFlowM3s = spillwayDischarge;

    const netInflow = inputs.riverInflowM3s - (st.flowM3s + spillwayDischarge);
    st.headwaterM = clamp(st.headwaterM + (netInflow / 145.0) * dt, 82.0, 155.0);
    st.grossHeadM = st.headwaterM - st.tailwaterM;
    st.reservoirWaterY = computeReservoirWaterY(st.headwaterM);

    // 4. Downstream Straight River Flood Surge
    const totalOutflow = st.flowM3s + st.spillwayFlowM3s;
    const targetFlood = clamp(
      (st.spillwayFlowM3s - 25.0) / 280.0 + Math.max(0.0, (totalOutflow - 245.0) / 320.0),
      0.0,
      1.0
    );
    const floodRate = targetFlood > st.floodLevel ? 0.55 : 0.30;
    st.floodLevel += (targetFlood - st.floodLevel) * Math.min(1.0, dt * floodRate);
    st.riverWaterY = 0.2 + st.floodLevel * 5.2; // 0.2 normal (inside 2.45 levee), up to 5.4 (flooding town!)

    // 5. Discharge Q through Intake & Wicket Gates + Darcy-Weisbach Friction Loss
    const effOpen = clamp(inputs.intakeGate, 0.0, 1.0) * st.wicketGateActual;
    const qMaxAtHead = 248.0 * Math.sqrt(Math.max(0.1, st.grossHeadM / 125.0));
    const qTarget = effOpen * qMaxAtHead;

    st.prevFlowM3s = st.flowM3s;
    st.flowM3s += (qTarget - st.flowM3s) * Math.min(1.0, dt * 2.8);
    st.penstockVelMps = st.flowM3s / PENSTOCK_AREA;
    st.frictionLossM =
      DARCY_F *
      (PENSTOCK_LENGTH / PENSTOCK_DIAM) *
      ((st.penstockVelMps * st.penstockVelMps) / (2.0 * GRAVITY));
    st.netHeadM = Math.max(10.0, st.grossHeadM - st.frictionLossM);

    // 6. Joukowsky Water Hammer & Damped Surge Tank Oscillation
    const dQdt = (st.flowM3s - st.prevFlowM3s) / dt;
    const dvdt = dQdt / PENSTOCK_AREA;
    const instHammer = clamp(-(WAVE_CELERITY / GRAVITY) * (dvdt * 0.085), -25.0, 68.0);
    if (Math.abs(instHammer) > Math.abs(st.hammerHeadM)) {
      st.hammerHeadM = instHammer;
    } else {
      st.hammerHeadM *= Math.exp(-dt * 1.45);
    }

    const omegaSurge = 0.85;
    const zetaSurge = 0.34;
    const surgeAccel =
      omegaSurge * omegaSurge * (st.netHeadM - st.surgeLevelM) -
      2.0 * zetaSurge * omegaSurge * st.surgeVelMps -
      dvdt * 1.25;
    st.surgeVelMps += surgeAccel * dt;
    st.surgeLevelM = clamp(st.surgeLevelM + st.surgeVelMps * dt, 75.0, 168.0);

    const effectivePressureHead = Math.max(2.0, st.netHeadM + st.hammerHeadM);
    st.penstockPressureBar = (RHO_WATER * GRAVITY * effectivePressureHead) / 1e5;

    // 7. Francis Efficiency, Cavitation & Hydro Power P = eta * rho * g * Q * H
    const flowRatio = st.flowM3s / RATED_FLOW_M3S;
    const speedRatio = st.rpm / SYNC_RPM;
    st.efficiency = computeFrancisEfficiency(flowRatio, speedRatio);
    st.hydraulicPowerMW = (RHO_WATER * GRAVITY * st.flowM3s * st.netHeadM) / 1e6;
    st.mechanicalPowerMW = computePowerMW(st.efficiency, st.flowM3s, st.netHeadM);

    const lowLoadRisk = effOpen > 0.04 && flowRatio < 0.30 ? (0.30 - flowRatio) / 0.25 : 0.0;
    const overLoadRisk = flowRatio > 1.04 ? (flowRatio - 1.04) / 0.25 : 0.0;
    st.cavitationIndex = clamp(Math.max(lowLoadRisk, overLoadRisk), 0.0, 1.0);

    // 8. 24-Pole Synchronous AC Generator Swing Equation (50.00 Hz nominal)
    const pElec = inputs.gridBreakerClosed ? Math.min(st.gridDemandMW, st.mechanicalPowerMW * 1.35 + 15.0) : 0.0;
    const inertiaH = 120.0;
    const accelMW = st.mechanicalPowerMW - pElec - 18.0 * (st.gridFreqHz - GRID_NOMINAL_HZ);
    const dFreq = (accelMW / inertiaH) * (GRID_NOMINAL_HZ / 2.0) * 0.22;
    st.gridFreqHz = clamp(st.gridFreqHz + dFreq * dt, 35.0, 65.0);

    st.rpm = computeSynchronousRPM(st.gridFreqHz, GENERATOR_POLES);
    st.omegaRadSec = st.rpm * ((2.0 * Math.PI) / 60.0);
    st.runnerAngleRad += st.omegaRadSec * dt * 0.12;

    st.electricalOutputMW = inputs.gridBreakerClosed ? st.mechanicalPowerMW : 0.0;
    const vFactor = clamp(st.rpm / SYNC_RPM, 0.0, 1.15);
    st.statorVoltageKV = inputs.gridBreakerClosed ? STATOR_KV * vFactor : STATOR_KV * vFactor * 0.85;
    st.gridVoltageKV = inputs.gridBreakerClosed ? GRID_KV * vFactor : 0.0;

    // 3-phase AC phase advance
    const visualFreq = 2.0 * Math.PI * (st.gridFreqHz / 50.0) * 3.2;
    st.acPhaseRad += visualFreq * dt;

    // City lights brightness follows delivered power vs demand (slightly reduced under severe flooding)
    const supplyRatio = st.gridDemandMW > 1.0 ? st.electricalOutputMW / st.gridDemandMW : 0.0;
    st.cityLitFactor = inputs.gridBreakerClosed ? clamp(supplyRatio, 0.08, 1.05) : 0.04;

    // 9. Alarms & Stability Score
    st.alarmWaterHammer = Math.abs(st.hammerHeadM) > 12.0 || st.penstockPressureBar > 15.8;
    st.alarmCavitation = st.cavitationIndex > 0.35;
    st.alarmFlood = st.headwaterM > 142.0 || st.floodLevel > 0.25;
    st.alarmFreqTrip = Math.abs(st.gridFreqHz - GRID_NOMINAL_HZ) > 1.5;
    st.alarmBlackout = !inputs.gridBreakerClosed || supplyRatio < 0.65;

    let penalty = 0.0;
    if (st.alarmWaterHammer) penalty += 10.0;
    if (st.alarmCavitation) penalty += 5.0;
    if (st.alarmFlood) penalty += 8.0;
    if (st.alarmFreqTrip) penalty += 12.0;
    if (st.alarmBlackout) penalty += 15.0;
    if (penalty > 0.0) st.stabilityScore = Math.max(0.0, st.stabilityScore - penalty * dt);
    else st.stabilityScore = Math.min(100.0, st.stabilityScore + 2.5 * dt);
  }
}
