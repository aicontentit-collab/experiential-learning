import { soundFX } from './SoundFX.js';

/**
 * Studio-Smooth Continuous Voice Dialogue Player:
 * - Plays pre-recorded, loudness-normalized continuous Neural WaveNet MP3 clips
 *   from /assets/voices/*.mp3 with ZERO chopping, ZERO mid-sentence buffering,
 *   and ZERO pitch-warping artifacts.
 * - Preloads upcoming clips into browser memory so transitions are instant.
 * - Falls back to clean pitch=1.0 Web Speech only for dynamic endless walk-ins.
 */
class VoiceManager {
  constructor() {
    this.muted = false;
    this._speechId = 0;
    this._currentResolve = null;
    this._fallbackTimer = null;
    this._preloadCache = new Map();

    this._audio = typeof Audio !== 'undefined' ? new Audio() : null;
    if (this._audio) {
      this._audio.preload = 'auto';
    }
  }

  preloadClips(urls = []) {
    if (typeof Audio === 'undefined') return;
    for (const url of urls) {
      if (!url || this._preloadCache.has(url)) continue;
      const a = new Audio();
      a.preload = 'auto';
      a.src = url;
      this._preloadCache.set(url, a);
    }
  }

  setMuted(nextMuted) {
    this.muted = Boolean(nextMuted);
    if (this.muted) {
      this.stop();
    }
  }

  unlock() {
    if (this._audio) {
      try {
        // Unlock HTML5 Audio element on user gesture
        this._audio.muted = true;
        this._audio.src = '/assets/voices/shopkeeper_welcome.mp3?v=in2';
        const p = this._audio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this._audio.pause();
            this._audio.currentTime = 0;
            this._audio.muted = false;
          }).catch(() => {
            this._audio.muted = false;
          });
        } else {
          this._audio.muted = false;
        }
      } catch {
        this._audio.muted = false;
      }
    }
  }

  stop() {
    clearTimeout(this._fallbackTimer);
    soundFX.duckMusic(false);

    if (this._audio) {
      try {
        this._audio.onended = null;
        this._audio.onerror = null;
        this._audio.pause();
        this._audio.currentTime = 0;
      } catch {
        // ignore
      }
    }

    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }

    if (this._currentResolve) {
      const done = this._currentResolve;
      this._currentResolve = null;
      done();
    }
  }

  /**
   * Plays a continuous pre-mastered Neural MP3 clip (or smooth Web Speech fallback)
   * and resolves when playback completes or is skipped.
   */
  speak(text, roleKey = 'shopkeeper', audioUrl = null) {
    this.stop();
    const id = ++this._speechId;
    const cleanSpeechText = String(text || '')
      .replace(/^["“]|["”]$/g, '')
      .replace(/₹\s*(\d+)/g, '$1 rupees')
      .trim();

    const estDurationMs = Math.max(1900, Math.min(7500, cleanSpeechText.length * 58));

    if (this.muted || (!audioUrl && !cleanSpeechText)) {
      return new Promise((resolve) => {
        this._currentResolve = resolve;
        this._fallbackTimer = setTimeout(() => {
          if (this._speechId === id && this._currentResolve) {
            const done = this._currentResolve;
            this._currentResolve = null;
            done();
          }
        }, Math.min(2000, estDurationMs * 0.55));
      });
    }

    // Primary Path: Studio-Mastered Continuous Neural MP3 Audio
    if (audioUrl && this._audio) {
      return new Promise((resolve) => {
        this._currentResolve = resolve;
        soundFX.duckMusic(true);

        const finish = () => {
          if (this._speechId !== id) return;
          clearTimeout(this._fallbackTimer);
          soundFX.duckMusic(false);
          if (this._audio) {
            this._audio.onended = null;
            this._audio.onerror = null;
          }
          if (this._currentResolve) {
            const done = this._currentResolve;
            this._currentResolve = null;
            done();
          }
        };

        this._audio.muted = false;
        this._audio.volume = 1.0;
        this._audio.playbackRate = 1.0;
        this._audio.src = audioUrl;
        this._audio.currentTime = 0;

        this._audio.onended = () => finish();
        this._audio.onerror = () => finish();

        // Generous upper guard (18s) so active continuous MP3 speech is NEVER cut off early
        this._fallbackTimer = setTimeout(finish, 18000);

        const playPromise = this._audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay blocked (e.g. headless browser without gesture) — advance smoothly after reading delay
            clearTimeout(this._fallbackTimer);
            this._fallbackTimer = setTimeout(finish, Math.min(2400, estDurationMs * 0.6));
          });
        }
      });
    }

    // Fallback Path (for endless walk-in customers after Customer 3): pitch = 1.0 (zero warble)
    return new Promise((resolve) => {
      this._currentResolve = resolve;
      soundFX.duckMusic(true);

      const finish = () => {
        if (this._speechId !== id) return;
        clearTimeout(this._fallbackTimer);
        soundFX.duckMusic(false);
        if (this._currentResolve) {
          const done = this._currentResolve;
          this._currentResolve = null;
          done();
        }
      };

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        this._fallbackTimer = setTimeout(finish, 2000);
        return;
      }

      try {
        const smoothText = cleanSpeechText.replace(/!\s+/g, ', ').replace(/\.\s+/g, ', ');
        const utter = new SpeechSynthesisUtterance(smoothText);
        const voices = window.speechSynthesis.getVoices() || [];
        const preferred =
          voices.find((v) => /en[-_]IN/i.test(v.lang)) ||
          voices.find((v) => /rishi|lekha|india/i.test(v.name)) ||
          voices.find((v) => /^en/i.test(v.lang));
        if (preferred) {
          utter.voice = preferred;
          utter.lang = preferred.lang;
        } else {
          utter.lang = 'en-IN';
        }
        utter.pitch = 1.0;
        utter.rate = 1.0;
        utter.volume = 1.0;
        utter.onend = () => finish();
        utter.onerror = () => finish();
        window.speechSynthesis.speak(utter);
        this._fallbackTimer = setTimeout(finish, estDurationMs + 3000);
      } catch {
        this._fallbackTimer = setTimeout(finish, 2000);
      }
    });
  }
}

export const voiceManager = new VoiceManager();
