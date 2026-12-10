// Studio-recorded ElevenLabs voice narration (/assets/plant-voices/*.mp3) + Web Audio chimes

let audioCtx = null;
let activeAudio = typeof Audio !== 'undefined' ? new Audio() : null;
let currentSpeakId = 0;
let currentOnEnd = null;
const preloadCache = new Map();

if (activeAudio) {
  activeAudio.preload = 'auto';
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function preloadVoiceClips(urls = []) {
  if (typeof Audio === 'undefined') return;
  for (const url of urls) {
    if (!url || preloadCache.has(url)) continue;
    const a = new Audio();
    a.preload = 'auto';
    a.src = url;
    preloadCache.set(url, a);
  }
}

export function playChime(type = 'tap', enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes =
      type === 'tap'
        ? [523.25, 659.25] // Cheerful C5 -> E5
        : type === 'magic'
          ? [523.25, 659.25, 783.99, 1046.5] // Sparkle C major arpeggio
          : type === 'water'
            ? [392.0, 523.25, 587.33] // Gentle droplet plink
            : [440.0, 554.37]; // Soft view switch

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'water' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);

      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.3);
    });
  } catch {
    // Gracefully ignore audio errors in restricted browsers
  }
}

export function stopSpeaking() {
  currentSpeakId += 1;
  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (currentOnEnd) {
    const endCb = currentOnEnd;
    currentOnEnd = null;
    endCb();
  }
}

export function speakText(text, { audioUrl = null, onStart, onEnd } = {}) {
  stopSpeaking();
  const id = ++currentSpeakId;
  currentOnEnd = onEnd || null;

  const finish = () => {
    if (currentSpeakId !== id) return;
    if (activeAudio) {
      activeAudio.onended = null;
      activeAudio.onerror = null;
    }
    const cb = currentOnEnd;
    currentOnEnd = null;
    cb?.();
  };

  // Primary Path: Studio ElevenLabs MP3 clips (Raju for part names, Sia for explanations)
  if (audioUrl && activeAudio) {
    try {
      activeAudio.muted = false;
      activeAudio.volume = 1.0;
      activeAudio.src = audioUrl;
      activeAudio.currentTime = 0;
      activeAudio.onended = () => finish();
      activeAudio.onerror = () => finish();

      onStart?.();
      const playPromise = activeAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => finish());
      }
      return;
    } catch {
      finish();
      return;
    }
  }

  // Fallback Web Speech path if no audioUrl is supplied
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onStart?.();
    setTimeout(finish, 1400);
    return;
  }

  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.pitch = 1.0;
    utterance.volume = 1;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /en[-_]IN/i.test(v.lang)) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (preferred) {
      utterance.voice = preferred;
    }

    utterance.onstart = () => {
      if (currentSpeakId === id) onStart?.();
    };
    utterance.onend = () => finish();
    utterance.onerror = () => finish();

    window.speechSynthesis.speak(utterance);
  } catch {
    finish();
  }
}
