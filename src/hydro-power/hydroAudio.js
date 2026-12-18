// Web Audio API port of HydroForge hydro_audio.cpp
import { RATED_FLOW_M3S, RATED_POWER_MW } from './hydroPhysics.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export class HydroAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.initialized = false;
    this.lastHammerTime = 0;

    this.masterGain = null;
    this.waterFilter = null;
    this.waterGain = null;
    this.spillGain = null;
    this.turbOsc1 = null;
    this.turbOsc2 = null;
    this.turbGain = null;
    this.genOsc1 = null;
    this.genOsc2 = null;
    this.genGain = null;
    this.cavGain = null;
    this.cavLfo = null;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0.0 : 0.36, this.ctx.currentTime, 0.05);
    }
  }

  unlock() {
    try {
      if (!this.initialized) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this._buildGraph();
        this.initialized = true;
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore autoplay / restricted environment errors
    }
  }

  _createNoiseBuffer(seconds = 2.0) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = this.ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2.0 - 1.0;
      }
    }
    return buffer;
  }

  _buildGraph() {
    const ctx = this.ctx;
    const now = ctx.currentTime;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0.0 : 0.36, now);
    this.masterGain.connect(ctx.destination);

    const noiseBuffer = this._createNoiseBuffer(2.0);

    // 1. Water rush (filtered white noise)
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = noiseBuffer;
    waterSrc.loop = true;
    this.waterFilter = ctx.createBiquadFilter();
    this.waterFilter.type = 'lowpass';
    this.waterFilter.frequency.setValueAtTime(600, now);
    this.waterGain = ctx.createGain();
    this.waterGain.gain.setValueAtTime(0.0, now);
    waterSrc.connect(this.waterFilter).connect(this.waterGain).connect(this.masterGain);
    waterSrc.start();

    // 2. Spillway roar (deep rushing noise)
    const spillSrc = ctx.createBufferSource();
    spillSrc.buffer = noiseBuffer;
    spillSrc.loop = true;
    const spillFilter = ctx.createBiquadFilter();
    spillFilter.type = 'lowpass';
    spillFilter.frequency.setValueAtTime(320, now);
    this.spillGain = ctx.createGain();
    this.spillGain.gain.setValueAtTime(0.0, now);
    spillSrc.connect(spillFilter).connect(this.spillGain).connect(this.masterGain);
    spillSrc.start();

    // 3. 13-blade Francis turbine hum
    this.turbOsc1 = ctx.createOscillator();
    this.turbOsc1.type = 'sine';
    this.turbOsc1.frequency.setValueAtTime(27.0, now);
    this.turbOsc2 = ctx.createOscillator();
    this.turbOsc2.type = 'triangle';
    this.turbOsc2.frequency.setValueAtTime(54.0, now);
    const turbMix1 = ctx.createGain();
    turbMix1.gain.setValueAtTime(0.6, now);
    const turbMix2 = ctx.createGain();
    turbMix2.gain.setValueAtTime(0.4, now);
    this.turbGain = ctx.createGain();
    this.turbGain.gain.setValueAtTime(0.0, now);
    this.turbOsc1.connect(turbMix1).connect(this.turbGain);
    this.turbOsc2.connect(turbMix2).connect(this.turbGain);
    this.turbGain.connect(this.masterGain);
    this.turbOsc1.start();
    this.turbOsc2.start();

    // 4. 50 Hz synchronous generator hum
    this.genOsc1 = ctx.createOscillator();
    this.genOsc1.type = 'sine';
    this.genOsc1.frequency.setValueAtTime(50.0, now);
    this.genOsc2 = ctx.createOscillator();
    this.genOsc2.type = 'sine';
    this.genOsc2.frequency.setValueAtTime(100.0, now);
    const genMix1 = ctx.createGain();
    genMix1.gain.setValueAtTime(0.55, now);
    const genMix2 = ctx.createGain();
    genMix2.gain.setValueAtTime(0.45, now);
    this.genGain = ctx.createGain();
    this.genGain.gain.setValueAtTime(0.0, now);
    this.genOsc1.connect(genMix1).connect(this.genGain);
    this.genOsc2.connect(genMix2).connect(this.genGain);
    this.genGain.connect(this.masterGain);
    this.genOsc1.start();
    this.genOsc2.start();

    // 5. Draft-tube cavitation crackle
    const cavSrc = ctx.createBufferSource();
    cavSrc.buffer = noiseBuffer;
    cavSrc.loop = true;
    const cavFilter = ctx.createBiquadFilter();
    cavFilter.type = 'highpass';
    cavFilter.frequency.setValueAtTime(2800, now);
    this.cavGain = ctx.createGain();
    this.cavGain.gain.setValueAtTime(0.0, now);
    cavSrc.connect(cavFilter).connect(this.cavGain).connect(this.masterGain);
    cavSrc.start();
  }

  _triggerHammer(intensity) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    if (now - this.lastHammerTime < 0.45) return;
    this.lastHammerTime = now;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    const amp = clamp(intensity * 0.26, 0.05, 0.28);
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  update(st, inputs) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const muted = this.muted || inputs.paused;
    this.masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.36, now, 0.05);
    if (muted) return;

    const flowNorm = clamp(st.flowM3s / RATED_FLOW_M3S, 0.0, 1.3);
    const spillOpen = clamp(inputs.spillwayGate, 0.0, 1.0);
    const bladeFreq = Math.max(12.0, (st.rpm / 60.0) * 13.0);
    const elecNorm = inputs.gridBreakerClosed ? clamp(st.electricalOutputMW / RATED_POWER_MW, 0.0, 1.2) : 0.0;
    const cav = clamp(st.cavitationIndex, 0.0, 1.0);

    this.waterFilter.frequency.setTargetAtTime(320 + flowNorm * 950, now, 0.08);
    this.waterGain.gain.setTargetAtTime(0.03 + 0.16 * flowNorm, now, 0.08);
    this.spillGain.gain.setTargetAtTime(0.24 * spillOpen, now, 0.08);

    this.turbOsc1.frequency.setTargetAtTime(bladeFreq * 0.5, now, 0.08);
    this.turbOsc2.frequency.setTargetAtTime(bladeFreq, now, 0.08);
    this.turbGain.gain.setTargetAtTime(0.055 * flowNorm, now, 0.08);

    this.genOsc1.frequency.setTargetAtTime(Math.max(25, st.gridFreqHz), now, 0.08);
    this.genOsc2.frequency.setTargetAtTime(Math.max(50, st.gridFreqHz * 2.0), now, 0.08);
    this.genGain.gain.setTargetAtTime(0.06 * elecNorm, now, 0.08);

    const crackle = cav > 0.18 && Math.random() > 0.72 ? cav * 0.14 : 0.0;
    this.cavGain.gain.setTargetAtTime(crackle, now, 0.03);

    const hammerNorm = Math.abs(st.hammerHeadM) / 25.0;
    if (hammerNorm > 0.35) {
      this._triggerHammer(hammerNorm);
    }
  }

  dispose() {
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch {
        // noop
      }
      this.ctx = null;
      this.initialized = false;
    }
  }
}
