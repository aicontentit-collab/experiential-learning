/**
 * Web Audio synthesizer for cozy shop background game music,
 * shop doorbell, customer footsteps, POS billing beeps, thermal receipt printing,
 * and UI feedback chimes.
 */
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicGain = null;
    this.musicRunning = false;
    this._musicTimer = null;
    this._stepIdx = 0;
    this._baseMusicVol = 0.038;
    this._isDucked = false;
    this._musicTheme = 'shop';
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
    return this.muted ? null : this.ctx;
  }

  unlockAndStartMusic(theme = 'shop') {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    if (theme && this._musicTheme !== theme && this.musicRunning) {
      this.stopBackgroundMusic();
    }
    this._musicTheme = theme || this._musicTheme || 'shop';
    if (!this.musicRunning) {
      this.startBackgroundMusic(this._musicTheme);
    }
  }

  stopBackgroundMusic() {
    this.musicRunning = false;
    clearTimeout(this._musicTimer);
    this._musicTimer = null;
    if (this.musicGain && this.ctx) {
      try {
        this.musicGain.disconnect();
      } catch {
        // ignore
      }
    }
    this.musicGain = null;
    this._musicFilter = null;
  }

  setMuted(nextMuted) {
    this.muted = Boolean(nextMuted);
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      const target = this.muted ? 0.0001 : this._isDucked ? 0.013 : this._baseMusicVol;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(target, now, 0.08);
    }
    if (!this.muted) {
      this.unlockAndStartMusic(this._musicTheme);
    }
  }

  duckMusic(isDucked) {
    this._isDucked = Boolean(isDucked);
    if (!this.ctx || !this.musicGain || this.muted) return;
    const now = this.ctx.currentTime;
    const target = this._isDucked ? 0.013 : this._baseMusicVol;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(target, now, 0.12);
  }

  /**
   * Subtle, cozy background game music loop:
   * - 'shop': warm filtered Rhodes & marimba plucks
   * - 'garden': light sunny kalimba & breeze pads for Little Botanist Garden
   */
  startBackgroundMusic(theme = 'shop') {
    if (this.musicRunning) return;
    const rawCtx = this.ctx || this._ensureCtx();
    if (!rawCtx) return;

    this._musicTheme = theme;
    const isGarden = theme === 'garden';
    this._baseMusicVol = isGarden ? 0.032 : 0.038;

    this.musicRunning = true;
    this.musicGain = rawCtx.createGain();
    this.musicGain.gain.setValueAtTime(this.muted ? 0.0001 : this._baseMusicVol, rawCtx.currentTime);

    const filter = rawCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isGarden ? 1250 : 920, rawCtx.currentTime);
    filter.Q.setValueAtTime(0.65, rawCtx.currentTime);

    filter.connect(this.musicGain);
    this.musicGain.connect(rawCtx.destination);
    this._musicFilter = filter;

    const chords = isGarden
      ? [
          // Cheerful sunny Fmaj7 -> Dm7 -> Bbmaj7 -> C6 kalimba breeze
          { bass: 174.61, notes: [349.23, 440.0, 523.25, 659.25], melody: [698.46, 880.0, 1046.5, 880.0] },
          { bass: 146.83, notes: [293.66, 349.23, 440.0, 523.25], melody: [587.33, 698.46, 880.0, 783.99] },
          { bass: 116.54, notes: [233.08, 293.66, 349.23, 440.0], melody: [698.46, 587.33, 523.25, 698.46] },
          { bass: 130.81, notes: [261.63, 329.63, 392.0, 440.0], melody: [783.99, 659.25, 587.33, 523.25] }
        ]
      : [
          // 4-bar warm shop progression: Cmaj7 -> Am7 -> Fmaj7 -> G6
          { bass: 130.81, notes: [261.63, 329.63, 392.0, 493.88], melody: [523.25, 659.25, 587.33, 523.25] },
          { bass: 110.0, notes: [220.0, 261.63, 329.63, 392.0], melody: [440.0, 523.25, 493.88, 392.0] },
          { bass: 174.61, notes: [261.63, 349.23, 440.0, 523.25], melody: [523.25, 587.33, 659.25, 523.25] },
          { bass: 196.0, notes: [246.94, 293.66, 392.0, 440.0], melody: [587.33, 493.88, 440.0, 392.0] }
        ];

    const stepMs = isGarden ? 410 : 460;
    const playStep = () => {
      if (!this.musicRunning) return;
      if (this.ctx && !this.muted && this.ctx.state === 'running') {
        const t = this.ctx.currentTime;
        const barIdx = Math.floor(this._stepIdx / 4) % chords.length;
        const beatInBar = this._stepIdx % 4;
        const chord = chords[barIdx];

        // Soft warm chord pad on beat 0
        if (beatInBar === 0) {
          this._playMusicTone(chord.bass, t, 1.55, isGarden ? 0.28 : 0.34, 'sine');
          chord.notes.forEach((f) => {
            this._playMusicTone(f, t, 1.45, isGarden ? 0.10 : 0.14, 'triangle');
          });
        }

        // Gentle kalimba / marimba pluck on each beat
        const melFreq = chord.melody[beatInBar];
        if (melFreq) {
          this._playMusicTone(melFreq, t, isGarden ? 0.42 : 0.36, isGarden ? 0.15 : 0.16, 'sine');
          if (isGarden && beatInBar % 2 === 1) {
            this._playMusicTone(melFreq * 0.5, t + 0.19, 0.28, 0.08, 'triangle');
          }
        }
        this._stepIdx = (this._stepIdx + 1) % 16;
      }
      this._musicTimer = setTimeout(playStep, stepMs);
    };

    playStep();
  }

  _playMusicTone(freq, startTime, duration, relVol, type = 'sine') {
    if (!this.ctx || !this._musicFilter) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(relVol, startTime + 0.035);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(this._musicFilter);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  doorBell() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    // Classic shop entry ding-dong bell
    [
      { freq: 659.25, delay: 0, dur: 0.38 },
      { freq: 523.25, delay: 0.2, dur: 0.55 }
    ].forEach(({ freq, delay, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = ctx.currentTime + delay;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.09, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    });
  }

  footsteps(steps = 5, intervalMs = 270) {
    for (let i = 0; i < steps; i++) {
      setTimeout(() => {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t0 = ctx.currentTime;
        osc.frequency.setValueAtTime(i % 2 === 0 ? 155 : 138, t0);
        osc.frequency.exponentialRampToValueAtTime(65, t0 + 0.055);
        gain.gain.setValueAtTime(0.055, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.065);
      }, 180 + i * intervalMs);
    }
  }

  registerBeep() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const t0 = ctx.currentTime;
    osc.frequency.setValueAtTime(1046.5, t0);
    gain.gain.setValueAtTime(0.065, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.1);
  }

  receiptPrint() {
    // Rapid soft thermal printer ticks
    for (let i = 0; i < 8; i++) {
      setTimeout(() => {
        this.tick(360 + (i % 3) * 45);
      }, i * 75);
    }
  }

  cashKaChing() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    [987.77, 1318.51, 1567.98].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = ctx.currentTime + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.085, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.37);
    });
  }

  tick(pitch = 620) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, ctx.currentTime);
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  }

  chimeSuccess() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = ctx.currentTime + i * 0.07;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.08, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }

  errorBuzz() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(115, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
  }
}

export const soundFX = new SoundFX();
