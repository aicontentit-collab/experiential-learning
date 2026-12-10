import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './garden.css';

import { SEEDS, GROWTH_STAGES, evaluateEnvironment } from './gardenData.js';
import { GardenCanvas } from './gardenCanvas.js';
import { soundFX } from '../utils/SoundFX.js';

const state = {
  seedId: 'bean',
  seed: SEEDS.bean,
  week: 0,
  sowingStep: 0, // 0: Ready to dig, 1: Hole dug, 2: Seed dropped, 3: Covered, 4: Watered -> Week 1!
  unlockedWeek: 0,
  paused: false,
  speed: 1,
  dayNight: 15, // 0..100
  showRuler: false,
  wateringAnim: 0,
  weekProgressTimer: 0,
  fruitPeeked: false,
  env: {
    sunlight: 'on',
    water: 'enough',
    air: 'enough'
  },
  healthTone: 'happy'
};

const canvas = document.getElementById('garden-canvas');
const renderer = new GardenCanvas(canvas);

// --- Welcome Modal ---
function showWelcomeModal() {
  const backdrop = document.getElementById('garden-modal-backdrop');
  const box = document.getElementById('garden-modal-box');
  box.innerHTML = `
    <div style="text-align:center; display:flex; flex-direction:column; gap:10px; align-items:center;">
      <span class="stage-chip">Grade 1–2 Nature Explorer</span>
      <h1 style="font-size:26px; font-weight:900; color:#2e7d32;">From Seed to Plant</h1>
      <p style="font-size:14px; color:#57534e; line-height:1.5; max-width:410px;">
        Plant a magic seed, give it sunlight, water, and fresh air, and watch roots and shoots grow week by week!
      </p>
      <button class="action-pill green" id="btn-start-growing" style="font-size:15px; padding:12px 26px; margin-top:6px;">
        🌱 Start Growing!
      </button>
    </div>
  `;
  backdrop.classList.remove('hidden');
  document.getElementById('btn-start-growing').addEventListener('click', () => {
    soundFX.unlockAndStartMusic('garden');
    soundFX.chimeSuccess();
    backdrop.classList.add('hidden');
  });
}

// --- Diary Modal ---
function showDiaryModal() {
  const backdrop = document.getElementById('garden-modal-backdrop');
  const box = document.getElementById('garden-modal-box');
  box.innerHTML = `
    <div class="modal-header">
      <h2 style="font-size:19px; font-weight:900;">📖 My Plant Growth Diary</h2>
      <button class="circle-pill" id="btn-close-modal" type="button">✕</button>
    </div>
    <p style="font-size:12.5px; color:#57534e;">
      Unlocked stages for <strong>${state.seed.emoji} ${state.seed.name}</strong> (${Math.min(10, state.unlockedWeek + 1)} / 11 entries discovered):
    </p>
    <div class="diary-grid">
      ${GROWTH_STAGES.slice(0, 10)
        .map((st) => {
          const unlocked = state.unlockedWeek >= st.week;
          return `
            <div class="diary-card ${unlocked ? '' : 'locked'}">
              <strong>${st.icon} Week ${st.week}: ${st.title} ${unlocked ? '✅' : '🔒'}</strong>
              <span>${unlocked ? st.diary : 'Keep growing your plant to unlock this stage!'}</span>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
  backdrop.classList.remove('hidden');
  document.getElementById('btn-close-modal').addEventListener('click', () => {
    backdrop.classList.add('hidden');
  });
}

// --- Fruit Seeds Peek Modal ---
function showFruitPeekModal() {
  state.fruitPeeked = true;
  soundFX.chimeSuccess();
  const backdrop = document.getElementById('garden-modal-backdrop');
  const box = document.getElementById('garden-modal-box');
  box.innerHTML = `
    <div class="modal-header">
      <h2 style="font-size:19px; font-weight:900;">✨ Seeds Inside!</h2>
      <button class="circle-pill" id="btn-close-modal" type="button">✕</button>
    </div>
    <div style="text-align:center; padding:8px 0;">
      <div style="font-size:48px;">${state.seed.fruitEmoji} ➡️ 🌱</div>
      <h3 style="margin:8px 0 4px; color:#2e7d32;">Inside the ${state.seed.fruitName}!</h3>
      <p style="font-size:13.5px; color:#57534e; line-height:1.5;">
        Every ripe fruit holds brand-new seeds inside. When planted in soil with water, sunlight, and air, a whole new plant life cycle begins!
      </p>
    </div>
    <button class="action-pill green" id="btn-peek-done" style="align-self:center; padding:10px 22px;">
      Awesome! Keep Exploring
    </button>
  `;
  backdrop.classList.remove('hidden');
  const close = () => backdrop.classList.add('hidden');
  document.getElementById('btn-close-modal').addEventListener('click', close);
  document.getElementById('btn-peek-done').addEventListener('click', close);
}

// --- HUD & Prompt Updates ---
function syncUI() {
  const stage = GROWTH_STAGES[Math.min(10, state.week)];
  const envEval = evaluateEnvironment(state.env);
  state.healthTone = envEval.healthTone;

  // Week Card
  document.getElementById('hud-week-title').textContent = `Week ${state.week} • ${state.seed.name}`;
  document.getElementById('hud-stage-pill').textContent =
    state.week === 0 && state.sowingStep < 4 ? 'Sowing Time' : `${stage.icon} ${stage.title}`;

  // 10 Weekly Dots
  const dotsEl = document.getElementById('week-dots');
  dotsEl.innerHTML = Array.from({ length: 10 }, (_, i) => {
    const wk = i + 1;
    const cls = wk < state.week ? 'w-dot done' : wk === state.week ? 'w-dot current' : 'w-dot';
    return `<span class="${cls}">${wk}</span>`;
  }).join('');

  // Telemetry
  const heightCm = state.week === 0 ? 0 : Math.round(stage.heightPct * state.seed.maxHeightCm);
  document.getElementById('tele-leaves').textContent = stage.leaves;
  document.getElementById('tele-height').textContent = `${heightCm} cm`;

  const healthEl = document.getElementById('tele-health');
  healthEl.textContent = envEval.healthLabel;
  healthEl.className = `health-${envEval.healthTone}`;
  const bar = document.getElementById('tele-health-bar');
  bar.style.width = `${envEval.healthPct}%`;
  bar.style.background =
    envEval.healthTone === 'happy'
      ? 'linear-gradient(90deg, #4ade80, #22c55e)'
      : envEval.healthTone === 'care'
      ? '#f59e0b'
      : '#ef5350';

  // Coaching Prompt Toast
  const toast = document.getElementById('prompt-toast');
  const iconEl = document.getElementById('toast-icon');
  const textEl = document.getElementById('toast-text');

  if (state.week === 0 && state.sowingStep < 4) {
    toast.classList.remove('warn');
    const prompts = [
      ['⛏️', 'Pick a seed below, then click "Dig a Hole!" or tap the soil!'],
      ['🌰', 'Nice hole! Now click "Drop Seed!" to plant your seed.'],
      ['🪴', 'Great! Click "Cover with Soil!" to tuck the seed in safely.'],
      ['🚿', 'Now click "Water the Seed!" so it wakes up and starts growing!']
    ];
    [iconEl.textContent, textEl.textContent] = prompts[state.sowingStep];
  } else if (envEval.issues.length > 0) {
    toast.classList.add('warn');
    iconEl.textContent = '⚠️';
    textEl.textContent = envEval.issues[0];
  } else if (state.week >= 9) {
    toast.classList.remove('warn');
    iconEl.textContent = state.seed.fruitEmoji;
    textEl.textContent = state.fruitPeeked
      ? 'You discovered the seeds inside! Try planting another seed or resetting!'
      : 'Now your plant has fruit with new seeds inside! Tap the fruit to peek!';
  } else {
    toast.classList.remove('warn');
    iconEl.textContent = stage.icon;
    textEl.textContent = stage.diary;
  }

  // Ruler button active styling
  document.getElementById('btn-ruler').classList.toggle('dim', !state.showRuler);

  // Bottom Dock
  renderBottomDock();
}

function renderBottomDock() {
  const dock = document.getElementById('bottom-dock');
  if (state.week === 0 && state.sowingStep < 4) {
    const stepLabels = ['⛏️ Dig a Hole!', '🌰 Drop Seed!', '🪴 Cover with Soil!', '🚿 Water the Seed!'];
    dock.innerHTML = `
      ${Object.values(SEEDS)
        .map(
          (s) =>
            `<button class="seed-chip ${s.id === state.seedId ? 'active' : ''}" data-seed="${s.id}" type="button">${s.emoji} ${s.shortName}</button>`
        )
        .join('')}
      <button class="action-pill green" id="btn-sow-step" type="button">${stepLabels[state.sowingStep]}</button>
    `;

    dock.querySelectorAll('[data-seed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.tick(640);
        state.seedId = btn.dataset.seed;
        state.seed = SEEDS[state.seedId];
        syncUI();
      });
    });

    document.getElementById('btn-sow-step').addEventListener('click', advanceSowingStep);
  } else {
    const isGrown = state.week >= 10;
    dock.innerHTML = `
      <button class="action-pill green" id="btn-play-pause" type="button">
        ${state.paused ? '▶ Play' : '⏸ Pause'}
      </button>
      <button class="action-pill amber" id="btn-speed" type="button">
        ⏩ ${state.speed}x
      </button>
      <button class="action-pill blue" id="btn-skip-week" type="button" ${isGrown ? 'disabled' : ''}>
        ${isGrown ? '🎉 Grown!' : '📅 Skip 1 Week'}
      </button>
      <button class="action-pill amber" id="btn-next-stage" type="button" ${isGrown ? 'disabled' : ''}>
        ✨ Next Stage
      </button>
      <button class="action-pill blue" id="btn-water-can" type="button">
        🚿 Water
      </button>
    `;

    document.getElementById('btn-play-pause').addEventListener('click', () => {
      soundFX.tick(580);
      state.paused = !state.paused;
      renderBottomDock();
    });

    document.getElementById('btn-speed').addEventListener('click', () => {
      soundFX.tick(660);
      state.speed = state.speed === 1 ? 2 : 1;
      renderBottomDock();
    });

    document.getElementById('btn-skip-week').addEventListener('click', () => {
      advanceWeek(1);
    });

    document.getElementById('btn-next-stage').addEventListener('click', () => {
      advanceWeek(1);
    });

    document.getElementById('btn-water-can').addEventListener('click', () => {
      soundFX.tick(720);
      state.wateringAnim = 1.6;
      if (state.env.water === 'low') {
        state.env.water = 'enough';
        syncEnvButtons();
        syncUI();
      }
    });
  }
}

function advanceSowingStep() {
  if (state.sowingStep >= 4) return;
  state.sowingStep += 1;
  soundFX.tick(660);

  if (state.sowingStep === 4) {
    state.wateringAnim = 1.8;
    state.week = 1;
    state.unlockedWeek = Math.max(state.unlockedWeek, 1);
    soundFX.chimeSuccess();
  }
  syncUI();
}

function advanceWeek(delta) {
  if (state.week >= 10) return;
  state.week = Math.min(10, state.week + delta);
  state.unlockedWeek = Math.max(state.unlockedWeek, state.week);
  state.weekProgressTimer = 0;
  soundFX.chimeSuccess();
  syncUI();
}

function syncEnvButtons() {
  document.querySelectorAll('.env-btn-row').forEach((row) => {
    const key = row.dataset.env;
    row.querySelectorAll('.env-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.val === state.env[key]);
    });
  });
}

// --- Event Listeners ---
document.querySelectorAll('.env-btn-row').forEach((row) => {
  const key = row.dataset.env;
  row.querySelectorAll('.env-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.env[key] = btn.dataset.val;
      soundFX.tick(btn.dataset.val === 'too_much' || btn.dataset.val === 'low' ? 420 : 660);
      syncEnvButtons();
      syncUI();
    });
  });
});

document.getElementById('slider-daynight').addEventListener('input', (e) => {
  state.dayNight = parseInt(e.target.value, 10);
  document.getElementById('daynight-label').textContent = state.dayNight > 55 ? '🌙 Night' : '☀️ Day';
});

document.getElementById('btn-diary').addEventListener('click', () => {
  soundFX.tick(640);
  showDiaryModal();
});

document.getElementById('btn-ruler').addEventListener('click', () => {
  soundFX.tick(640);
  state.showRuler = !state.showRuler;
  syncUI();
});

document.getElementById('btn-sound').addEventListener('click', (e) => {
  const nextMuted = !soundFX.muted;
  soundFX.setMuted(nextMuted);
  if (!nextMuted) {
    soundFX.unlockAndStartMusic('garden');
  }
  e.target.textContent = soundFX.muted ? '🔇' : '🔊';
});

const startMusicOnce = () => {
  if (!soundFX.muted) {
    soundFX.unlockAndStartMusic('garden');
  }
};
window.addEventListener('pointerdown', startMusicOnce, { once: true });
window.addEventListener('keydown', startMusicOnce, { once: true });

document.getElementById('btn-reset').addEventListener('click', () => {
  soundFX.tick(500);
  state.week = 0;
  state.sowingStep = 0;
  state.paused = false;
  state.wateringAnim = 0;
  state.weekProgressTimer = 0;
  state.fruitPeeked = false;
  state.env = { sunlight: 'on', water: 'enough', air: 'enough' };
  syncEnvButtons();
  syncUI();
});

// Canvas tap interactions (soil during sowing, fruit at Week 9-10!)
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  if (renderer.fruitHitBox) {
    const b = renderer.fruitHitBox;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      showFruitPeekModal();
      return;
    }
  }

  if (state.week === 0 && state.sowingStep < 4 && renderer.soilHitBox) {
    const s = renderer.soilHitBox;
    if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) {
      advanceSowingStep();
    }
  }
});

// --- Animation Loop ---
let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  if (state.wateringAnim > 0) {
    state.wateringAnim = Math.max(0, state.wateringAnim - dt);
  }

  if (state.week >= 1 && state.week < 10 && !state.paused) {
    const envEval = evaluateEnvironment(state.env);
    const rate = envEval.isOptimal ? 1 : 0.45;
    state.weekProgressTimer += dt * state.speed * rate;
    // Gently cycle day/night slider while growing
    state.dayNight = (state.dayNight + dt * state.speed * 7) % 100;
    const slider = document.getElementById('slider-daynight');
    slider.value = Math.round(state.dayNight);
    document.getElementById('daynight-label').textContent = state.dayNight > 55 ? '🌙 Night' : '☀️ Day';

    if (state.weekProgressTimer >= 7.5) {
      advanceWeek(1);
    }
  }

  renderer.render(state, now * 0.001);
}

syncEnvButtons();
syncUI();
showWelcomeModal();
requestAnimationFrame(loop);
