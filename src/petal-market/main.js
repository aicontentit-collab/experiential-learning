import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './market.css';

import {
  DENOMINATIONS,
  FLOWERS,
  MISSIONS,
  NUMBER_WORDS,
  generateEndlessMission
} from './marketData.js';
import { soundFX } from '../utils/SoundFX.js';
import { voiceManager } from '../utils/VoiceManager.js';

const state = {
  missionIdx: 0,
  mission: MISSIONS[0],
  roundNumber: 1,
  phase: 'home_order', // 'home_order' | 'shop_pick' | 'checkout_pay' | 'exit_count' | 'round_complete'
  basket: {}, // flowerId -> qty
  paidCoins: [], // array of values e.g. [10, 5]
  countedIndex: 0, // 0 .. boughtItems.length
  isAutoCounting: false,
  voiceOn: true,
  score: 0
};

let autoCountToken = 0;
let toastTimer = null;

const stageEl = document.getElementById('stage-viewport');
const toastEl = document.getElementById('toast-banner');

// Preload all realistic photos + core shop voices
voiceManager.preloadClips([
  '/assets/flower-voices/mom_1.mp3',
  '/assets/flower-voices/florist_welcome.mp3',
  '/assets/flower-voices/florist_paid.mp3',
  '/assets/flower-voices/mom_done.mp3'
]);

function showToast(msg, ms = 2600) {
  clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms);
}

function getBasketCount() {
  return Object.values(state.basket).reduce((s, n) => s + n, 0);
}

function getBasketBill() {
  return FLOWERS.reduce((sum, f) => sum + (state.basket[f.id] || 0) * f.price, 0);
}

function getPaidTotal() {
  return state.paidCoins.reduce((s, v) => s + v, 0);
}

function expandBoughtFlowers() {
  const list = [];
  FLOWERS.forEach((f) => {
    const qty = state.basket[f.id] || 0;
    for (let i = 0; i < qty; i++) {
      list.push(f);
    }
  });
  return list;
}

function playClip(url, fallbackText, roleKey = 'shopkeeper') {
  if (!state.voiceOn) return Promise.resolve();
  return voiceManager.speak(fallbackText, roleKey, url);
}

function syncHud() {
  const m = state.mission;
  const count = getBasketCount();
  document.getElementById('stat-mission').textContent =
    state.roundNumber <= MISSIONS.length ? `${state.roundNumber} / ${MISSIONS.length}` : `#${state.roundNumber}`;
  document.getElementById('stat-target').textContent = `${m.targetCount} Flowers`;
  document.getElementById('stat-wallet').textContent = `₹${m.wallet}`;
  document.getElementById('stat-basket').textContent = `${count} / ${m.targetCount}`;
  document.getElementById('stat-score').textContent = String(state.score);
}

// --- Stage 1: Mom Gives Pocket Money & Order ---
function renderHomeOrder() {
  const m = state.mission;
  stageEl.innerHTML = `
    <section class="panel-card home-stage-card">
      <div class="portrait-frame">
        <img src="/assets/flower-shop/mom.jpg" alt="Mother giving pocket money and flower order" />
      </div>
      <div style="display:flex; flex-direction:column; gap:12px;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <span class="mission-chip">Mission ${state.roundNumber} · ${m.title}</span>
        </div>

        <div class="speech-bubble">“${m.momLine}”</div>

        <div class="order-stats-row">
          <div class="order-stat-box">
            <div class="order-stat-lbl">Pocket Money (Wallet)</div>
            <div class="order-stat-val">₹${m.wallet}</div>
          </div>
          <div class="order-stat-box green">
            <div class="order-stat-lbl">Flowers Needed</div>
            <div class="order-stat-val">${m.targetCount} Flowers</div>
          </div>
        </div>

        <p class="mom-tip-line" style="font-size:12.5px; color:#475569; font-weight:700;">💡 Tip: ${m.hint}</p>

        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn-primary" id="btn-go-shop">🚶 Walk to Petal Market →</button>
          <button type="button" class="btn-secondary" id="btn-quick-5" title="Quick ₹5 / 5 Flowers round">Try ₹5 Quick Mode</button>
        </div>
      </div>
    </section>
  `;

  document.getElementById('btn-go-shop').addEventListener('click', () => {
    voiceManager.unlock();
    soundFX.unlockAndStartMusic('shop');
    soundFX.doorBell();
    state.phase = 'shop_pick';
    state.basket = {};
    state.paidCoins = [];
    render();
    playClip('/assets/flower-voices/florist_welcome.mp3', 'Namaste! Welcome to Petal Market!', 'Raju');
  });

  document.getElementById('btn-quick-5').addEventListener('click', () => {
    voiceManager.unlock();
    soundFX.unlockAndStartMusic('shop');
    state.mission = {
      id: state.roundNumber,
      title: 'Quick ₹5 Pocket Money Run',
      wallet: 5,
      targetCount: 5,
      momLine: 'Here is ₹5! Bring 5 fresh flowers from the market!',
      voiceClip: null,
      hint: 'With ₹5 for 5 flowers, each flower can cost ₹1 (5 × ₹1 = ₹5)!'
    };
    soundFX.tick();
    syncHud();
    render();
    playClip(null, state.mission.momLine, 'Sia');
  });
}

// --- Stage 2: Flower Shop Shelves (₹1 to ₹5) ---
function adjustFlower(flower, delta) {
  const curQty = state.basket[flower.id] || 0;
  const totalCount = getBasketCount();
  const totalBill = getBasketBill();
  const wallet = state.mission.wallet;
  const target = state.mission.targetCount;

  if (delta > 0) {
    const allowedByCount = Math.min(delta, target - totalCount);
    if (allowedByCount <= 0) {
      soundFX.errorBuzz();
      showToast(`Your basket already has all ${target} flowers! Proceed to pay at the counter.`);
      return;
    }
    const maxByBudget = Math.floor((wallet - totalBill) / flower.price);
    if (maxByBudget <= 0) {
      soundFX.errorBuzz();
      showToast(`Wallet limit ₹${wallet} reached! Pick lower-price ₹1 Marigolds or remove a costly flower.`);
      return;
    }
    const addAmt = Math.min(allowedByCount, maxByBudget);
    state.basket[flower.id] = curQty + addAmt;
    soundFX.tick(520 + (totalCount + addAmt) * 28);
    if (addAmt < allowedByCount) {
      showToast(`Added ${addAmt} ${flower.name} (stopped at ₹${wallet} budget limit).`);
    }
  } else if (delta < 0 && curQty > 0) {
    state.basket[flower.id] = Math.max(0, curQty + delta);
    soundFX.tick(420);
  }

  syncHud();
  render();
}

function renderShopPick() {
  const m = state.mission;
  const totalCount = getBasketCount();
  const bill = getBasketBill();
  const remainingCash = m.wallet - bill;
  const readyToPay = totalCount === m.targetCount && bill <= m.wallet;
  const expanded = expandBoughtFlowers();

  // Preload 1..N counting clips smoothly while child shops
  const clipsToPreload = ['/assets/flower-voices/florist_paid.mp3', '/assets/flower-voices/mom_done.mp3'];
  for (let i = 1; i <= m.targetCount; i++) {
    clipsToPreload.push(`/assets/flower-voices/count_${i}.mp3`);
  }
  voiceManager.preloadClips(clipsToPreload);

  stageEl.innerHTML = `
    <section class="shop-layout">
      <div class="panel-card shopkeeper-banner">
        <div class="florist-left">
          <div class="portrait-sm">
            <img src="/assets/flower-shop/florist.jpg" alt="Friendly Flower Shopkeeper" />
          </div>
          <div>
            <div style="font-size:11px; font-weight:900; color:#0f766e; text-transform:uppercase;">
              Florist Raju · Fresh Flower Stalls
            </div>
            <div style="font-size:14.5px; font-weight:800;">
              Pick <strong>${m.targetCount} flowers</strong> from ₹1 to ₹5 keeping your bill within <strong>₹${m.wallet}</strong>!
            </div>
          </div>
        </div>
        <button type="button" class="btn-secondary" id="btn-clear-basket" ${totalCount === 0 ? 'disabled' : ''} style="padding:7px 13px; font-size:12.5px;">
          🗑 Empty Basket
        </button>
      </div>

      <div class="stalls-grid">
        ${FLOWERS.map((f) => {
          const qty = state.basket[f.id] || 0;
          const canAfford1 = remainingCash >= f.price && totalCount < m.targetCount;
          const canAdd5 = remainingCash >= f.price * 5 && totalCount + 5 <= m.targetCount;
          return `
            <article class="flower-stall-card ${qty > 0 ? 'selected-any' : ''}">
              <div class="flower-photo-box" data-add-one="${f.id}" title="Tap photo to add 1 ${f.name}">
                <img src="${f.photo}" alt="${f.name} realistic flower" />
                <span class="price-tag">₹${f.price}</span>
                ${qty > 0 ? `<span class="qty-badge">×${qty}</span>` : ''}
              </div>
              <div>
                <div class="stall-title-row">
                  <span class="stall-name">${f.name}</span>
                  <span class="stall-sub">${f.hindiHint}</span>
                </div>
                <div class="stall-sub note-line">${f.note}</div>
              </div>
              <div class="qty-controls">
                <button type="button" class="qty-btn" data-sub="${f.id}" ${qty === 0 ? 'disabled' : ''}>−1</button>
                <button type="button" class="qty-btn add-btn" data-add-one="${f.id}" ${!canAfford1 ? 'disabled' : ''}>+1</button>
                <button type="button" class="qty-btn" data-add-five="${f.id}" ${!canAdd5 ? 'disabled' : ''}>+5</button>
              </div>
            </article>
          `;
        }).join('')}
      </div>

      <div class="panel-card basket-dock">
        <div>
          <div style="font-size:11px; font-weight:900; color:#475569; text-transform:uppercase; margin-bottom:4px;">
            🧺 Your Shopping Basket (${totalCount} / ${m.targetCount} flowers)
          </div>
          <div class="basket-thumbs">
            ${
              expanded.length === 0
                ? `<span style="font-size:13px; color:#64748b; font-weight:700;">Tap any flower photo or +1 above to fill your basket!</span>`
                : expanded.map((f) => `<img class="basket-mini" src="${f.photo}" alt="${f.name}" title="${f.name} (₹${f.price})" />`).join('')
            }
          </div>
        </div>

        <div class="basket-summary-actions">
          <div class="bill-readout">
            <span>Total Bill / Cash Left</span>
            <strong>₹${bill} <span style="display:inline; font-size:13px; color:#15803d;">(Left: ₹${remainingCash})</span></strong>
          </div>
          <button type="button" class="btn-primary" id="btn-to-pay" ${!readyToPay ? 'disabled' : ''}>
            💳 Pay ₹${bill} at Counter →
          </button>
        </div>
      </div>
    </section>
  `;

  stageEl.querySelectorAll('[data-add-one]').forEach((el) => {
    el.addEventListener('click', () => {
      const f = FLOWERS.find((x) => x.id === el.dataset.addOne);
      if (f) adjustFlower(f, 1);
    });
  });

  stageEl.querySelectorAll('[data-add-five]').forEach((el) => {
    el.addEventListener('click', () => {
      const f = FLOWERS.find((x) => x.id === el.dataset.addFive);
      if (f) adjustFlower(f, 5);
    });
  });

  stageEl.querySelectorAll('[data-sub]').forEach((el) => {
    el.addEventListener('click', () => {
      const f = FLOWERS.find((x) => x.id === el.dataset.sub);
      if (f) adjustFlower(f, -1);
    });
  });

  document.getElementById('btn-clear-basket').addEventListener('click', () => {
    state.basket = {};
    soundFX.tick(380);
    syncHud();
    render();
  });

  document.getElementById('btn-to-pay').addEventListener('click', () => {
    soundFX.registerBeep();
    state.phase = 'checkout_pay';
    state.paidCoins = [];
    render();
  });
}

// --- Stage 3: Pay with Coins / Notes at Counter ---
function renderCheckoutPay() {
  const m = state.mission;
  const bill = getBasketBill();
  const paid = getPaidTotal();
  const change = Math.max(0, paid - bill);
  const canComplete = paid >= bill && paid <= m.wallet;

  const lines = FLOWERS.filter((f) => (state.basket[f.id] || 0) > 0);

  stageEl.innerHTML = `
    <section class="panel-card checkout-card">
      <div class="receipt-box">
        <div style="display:flex; align-items:center; justify-content:space-between;">
          <strong style="font-size:16px;">🧾 Petal Market Bill</strong>
          <span style="font-size:12px; font-weight:800; color:#b45309;">${m.targetCount} Flowers</span>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px; margin-top:4px; flex:1;">
          ${lines
            .map((f) => {
              const q = state.basket[f.id];
              return `
                <div class="receipt-line">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <img src="${f.photo}" alt="${f.name}" />
                    <span>${q} × ${f.name} (₹${f.price})</span>
                  </div>
                  <strong>₹${q * f.price}</strong>
                </div>
              `;
            })
            .join('')}
        </div>
        <div style="border-top:1.5px dashed #d97706; padding-top:8px; display:flex; justify-content:space-between; font-size:17px; font-weight:900;">
          <span>Total to Pay</span>
          <span style="color:#b45309;">₹${bill}</span>
        </div>
        <button type="button" class="btn-secondary" id="btn-back-shop" style="padding:7px 12px; font-size:12.5px;">
          ← Change Flowers
        </button>
      </div>

      <div style="display:flex; flex-direction:column; gap:12px; justify-content:space-between;">
        <div>
          <span class="mission-chip">Step 2 · Hand Over Money</span>
          <h2 style="font-size:21px; font-weight:900; margin-top:6px;">Pay from Your ₹${m.wallet} Wallet</h2>
          <p style="font-size:13px; color:#475569; margin-top:3px;">
            Tap coins &amp; notes below to pay at least <strong>₹${bill}</strong> (without exceeding your ₹${m.wallet} wallet).
          </p>

          <div class="currency-tray" style="margin-top:10px;">
            ${DENOMINATIONS.map((d) => {
              const disabled = paid + d.value > m.wallet || d.value > m.wallet;
              return `
                <button
                  type="button"
                  class="currency-btn ${d.kind}"
                  data-coin="${d.value}"
                  ${disabled ? 'disabled' : ''}
                >${d.label}</button>
              `;
            }).join('')}
          </div>
        </div>

        <div style="background:#f8fafc; border:1px solid rgba(30,41,59,0.12); border-radius:14px; padding:12px; display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; font-size:13.5px; font-weight:800;">
            <span>Money Given (${state.paidCoins.map((c) => `₹${c}`).join(' + ') || 'None yet'})</span>
            <strong style="color:#0f766e;">₹${paid}</strong>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:13.5px; font-weight:800;">
            <span>Change Back to You</span>
            <strong style="color:#15803d;">${paid >= bill ? `₹${change}` : `Need ₹${bill - paid} more`}</strong>
          </div>
        </div>

        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary" id="btn-clear-coins" ${state.paidCoins.length === 0 ? 'disabled' : ''}>
            Clear Coins
          </button>
          <button type="button" class="btn-secondary" id="btn-exact-pay">✨ Pay Exact ₹${bill}</button>
          <button type="button" class="btn-primary" id="btn-complete-pay" style="flex:1;" ${!canComplete ? 'disabled' : ''}>
            💵 Complete Payment →
          </button>
        </div>
      </div>
    </section>
  `;

  stageEl.querySelectorAll('[data-coin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.dataset.coin, 10);
      if (getPaidTotal() + val > m.wallet) return;
      state.paidCoins.push(val);
      soundFX.tick(700);
      render();
    });
  });

  document.getElementById('btn-clear-coins').addEventListener('click', () => {
    state.paidCoins = [];
    soundFX.tick(420);
    render();
  });

  document.getElementById('btn-exact-pay').addEventListener('click', () => {
    // Build greedy coin/note breakdown for exact bill
    let rem = bill;
    const coins = [];
    [20, 10, 5, 2, 1].forEach((d) => {
      while (rem >= d) {
        coins.push(d);
        rem -= d;
      }
    });
    state.paidCoins = coins;
    soundFX.tick(760);
    render();
  });

  document.getElementById('btn-back-shop').addEventListener('click', () => {
    state.phase = 'shop_pick';
    render();
  });

  document.getElementById('btn-complete-pay').addEventListener('click', () => {
    soundFX.cashKaChing();
    state.phase = 'exit_count';
    state.countedIndex = 0;
    state.isAutoCounting = false;
    render();
    playClip(
      '/assets/flower-voices/florist_paid.mp3',
      'Thank you for paying! Before you step out, let us count your flowers one by one!',
      'Raju'
    ).then(() => {
      // Automatically kick off the 1-by-1 voice-synchronized exit counting once the florist finishes!
      if (state.phase === 'exit_count' && state.countedIndex === 0 && !state.isAutoCounting) {
        startAutoExitCount();
      }
    });
  });
}

// --- Stage 4: Exit Verification — One-by-One Visual + Spoken Flower Counting (1, 2, 3, ..., N) ---
async function stepCountNextFlower(speakIt = true) {
  const bought = expandBoughtFlowers();
  if (state.countedIndex >= bought.length) return;
  state.countedIndex += 1;
  const num = state.countedIndex;
  const word = NUMBER_WORDS[num - 1] || String(num);

  soundFX.tick(520 + num * 22);
  render();

  if (speakIt) {
    await playClip(`/assets/flower-voices/count_${num}.mp3`, `${word}!`, 'Raju');
  }

  if (state.countedIndex >= bought.length) {
    state.isAutoCounting = false;
    onFinishedCountingRound();
  }
}

async function startAutoExitCount() {
  if (state.isAutoCounting) return;
  const bought = expandBoughtFlowers();
  const token = ++autoCountToken;
  state.isAutoCounting = true;
  render();

  while (state.phase === 'exit_count' && state.countedIndex < bought.length && token === autoCountToken) {
    await stepCountNextFlower(true);
    if (token !== autoCountToken || state.phase !== 'exit_count') break;
    await new Promise((r) => setTimeout(r, 150));
  }

  if (token === autoCountToken) {
    state.isAutoCounting = false;
    render();
  }
}

function onFinishedCountingRound() {
  const m = state.mission;
  const bill = getBasketBill();
  const saved = m.wallet - bill;
  state.score += 100 + saved * 5;
  syncHud();
  soundFX.chimeSuccess();
  render();
  playClip(
    '/assets/flower-voices/mom_done.mp3',
    `Shabash! You counted all ${m.targetCount} flowers accurately and saved ${saved} rupees!`,
    'Sia'
  );
}

function renderExitCount() {
  const m = state.mission;
  const bought = expandBoughtFlowers();
  const total = bought.length;
  const counted = state.countedIndex;
  const done = counted >= total;
  const bill = getBasketBill();
  const saved = m.wallet - bill;
  const word = counted > 0 ? NUMBER_WORDS[counted - 1] || String(counted) : 'Ready';

  stageEl.innerHTML = `
    <section class="panel-card exit-count-card">
      <div class="exit-top-row">
        <div style="display:flex; align-items:center; gap:12px;">
          <div class="portrait-sm">
            <img src="${done ? '/assets/flower-shop/mom.jpg' : '/assets/flower-shop/florist.jpg'}" alt="Guide portrait" />
          </div>
          <div>
            <span class="mission-chip">${done ? '🎉 Exit Check Complete!' : '🚪 Before Exiting Shop · Final Count'}</span>
            <h2 style="font-size:20px; font-weight:900; margin-top:4px;">
              ${done ? `All ${total} Flowers Counted! Ready to Go Home to Mom` : `Count Your Flowers Out Loud (1 to ${total})`}
            </h2>
          </div>
        </div>

        <div class="big-counter-box">
          <span class="big-counter-num">${counted} / ${total}</span>
          <span class="big-counter-word">${counted > 0 ? `· “${word}!”` : 'Tap or Auto-Count'}</span>
        </div>
      </div>

      <div class="counting-mat" id="counting-mat">
        ${bought
          .map((flower, idx) => {
            const num = idx + 1;
            if (idx < counted) {
              const isLatest = num === counted;
              return `
                <div class="counted-flower-slot ${isLatest ? 'latest' : ''}">
                  <span class="slot-num-badge">${num}</span>
                  <img src="${flower.photo}" alt="${flower.name} #${num}" />
                  <span class="slot-label">${flower.name}</span>
                </div>
              `;
            }
            return `<div class="waiting-slot">Flower #${num}</div>`;
          })
          .join('')}
      </div>

      ${
        done
          ? `
            <div style="background:#f0fdf4; border:1.5px solid #86efac; border-radius:16px; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
              <div>
                <div style="font-size:15px; font-weight:900; color:#166534;">
                  🌟 Shabash! Order Matched (${total} / ${m.targetCount} Flowers)
                </div>
                <div style="font-size:13px; color:#334155; font-weight:700;">
                  Wallet: ₹${m.wallet} · Spent: ₹${bill} · Change Saved: <strong>₹${saved}</strong> (+${100 + saved * 5} pts!)
                </div>
              </div>
              <div style="display:flex; gap:8px;">
                <button type="button" class="btn-secondary" id="btn-recount-exit">🔊 Count Again 1–${total}</button>
                <button type="button" class="btn-primary" id="btn-next-mission">🌸 Next Mom Order →</button>
              </div>
            </div>
          `
          : `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
              <span style="font-size:13px; color:#475569; font-weight:800;">
                ${state.isAutoCounting ? '🔊 Counting aloud one flower at a time...' : 'Tap "Place Next Flower" or start Auto-Count with voice!'}
              </span>
              <div style="display:flex; gap:8px;">
                <button type="button" class="btn-secondary" id="btn-step-count" ${state.isAutoCounting ? 'disabled' : ''}>
                  🌸 Place Next Flower (#${counted + 1})
                </button>
                <button type="button" class="btn-primary" id="btn-auto-count">
                  ${state.isAutoCounting ? '⏸ Pause Auto-Count' : '▶ Auto-Count Out Loud'}
                </button>
              </div>
            </div>
          `
      }
    </section>
  `;

  // Auto-scroll counting mat cleanly to keep latest counted flower visible
  const mat = document.getElementById('counting-mat');
  const latestEl = mat?.querySelector('.latest');
  if (latestEl) {
    latestEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  if (done) {
    document.getElementById('btn-recount-exit').addEventListener('click', () => {
      autoCountToken++;
      state.countedIndex = 0;
      state.isAutoCounting = false;
      startAutoExitCount();
    });
    document.getElementById('btn-next-mission').addEventListener('click', () => {
      autoCountToken++;
      state.isAutoCounting = false;
      state.roundNumber += 1;
      if (state.roundNumber <= MISSIONS.length) {
        state.missionIdx = state.roundNumber - 1;
        state.mission = MISSIONS[state.missionIdx];
      } else {
        state.mission = generateEndlessMission(state.roundNumber);
      }
      state.phase = 'home_order';
      state.basket = {};
      state.paidCoins = [];
      state.countedIndex = 0;
      syncHud();
      render();
      playClip(state.mission.voiceClip, state.mission.momLine, 'Sia');
    });
  } else {
    document.getElementById('btn-step-count').addEventListener('click', () => {
      autoCountToken++;
      state.isAutoCounting = false;
      stepCountNextFlower(true);
    });
    document.getElementById('btn-auto-count').addEventListener('click', () => {
      if (state.isAutoCounting) {
        autoCountToken++;
        state.isAutoCounting = false;
        voiceManager.stop();
        render();
      } else {
        startAutoExitCount();
      }
    });
  }
}

function render() {
  syncHud();
  if (state.phase === 'home_order') renderHomeOrder();
  else if (state.phase === 'shop_pick') renderShopPick();
  else if (state.phase === 'checkout_pay') renderCheckoutPay();
  else if (state.phase === 'exit_count') renderExitCount();
}

// Top bar controls
document.getElementById('btn-voice').addEventListener('click', (e) => {
  state.voiceOn = !state.voiceOn;
  soundFX.setMuted(!state.voiceOn);
  voiceManager.setMuted(!state.voiceOn);
  if (state.voiceOn) {
    voiceManager.unlock();
    soundFX.unlockAndStartMusic('shop');
  }
  e.target.textContent = state.voiceOn ? '🔊 Sound: ON' : '🔇 Muted';
});

document.getElementById('btn-reset').addEventListener('click', () => {
  autoCountToken++;
  voiceManager.stop();
  state.isAutoCounting = false;
  state.missionIdx = 0;
  state.roundNumber = 1;
  state.mission = MISSIONS[0];
  state.phase = 'home_order';
  state.basket = {};
  state.paidCoins = [];
  state.countedIndex = 0;
  state.score = 0;
  render();
  playClip(state.mission.voiceClip, state.mission.momLine, 'Sia');
});

render();

// Sound starts ON by default: play Mom's opening line immediately, and if initial ungestured autoplay
// is blocked by the browser, unlock & speak naturally on the very first touch/click anywhere.
let firstUnlockDone = false;
const unlockFirstAudio = (e) => {
  if (firstUnlockDone) return;
  firstUnlockDone = true;
  window.removeEventListener('pointerdown', unlockFirstAudio, true);
  if (!state.voiceOn) return;
  if (e?.target?.closest?.('#btn-voice')) return;
  voiceManager.unlock();
  soundFX.unlockAndStartMusic('shop');
  if (state.phase === 'home_order' && !e?.target?.closest?.('#btn-go-shop')) {
    playClip(state.mission.voiceClip, state.mission.momLine, 'Sia');
  }
};
window.addEventListener('pointerdown', unlockFirstAudio, true);
playClip(state.mission.voiceClip, state.mission.momLine, 'Sia');
