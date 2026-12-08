import {
  getActiveInviteCode,
  isLockedPlayerSession,
  resolveGameMeta,
  submitPlayerScore
} from './LeaderboardClient.js';

function injectSimScoreStyles() {
  if (document.getElementById('sim-score-widget-styles')) return;
  const style = document.createElement('style');
  style.id = 'sim-score-widget-styles';
  style.textContent = `
    .sim-score-bar-group {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .sim-live-score-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 11px;
      border-radius: 999px;
      background: #fffdf9;
      border: 2px solid #e4d7c3;
      color: #0b2d56;
      font-size: 12px;
      font-weight: 800;
      white-space: nowrap;
    }
    .sim-live-score-pill strong {
      color: #d60b1a;
      font-weight: 900;
    }
    .sim-submit-score-btn {
      font-family: inherit;
      padding: 7px 13px;
      border-radius: 999px;
      border: 2px solid #b30815;
      background: #d60b1a;
      color: #ffffff;
      font-size: 12px;
      font-weight: 900;
      cursor: pointer;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(214, 11, 26, 0.22);
      transition: transform 0.12s ease, background 0.12s ease;
    }
    .sim-submit-score-btn:hover {
      background: #b30815;
      transform: translateY(-1px);
    }
    .sim-score-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9999;
      background: rgba(11, 45, 86, 0.56);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .sim-score-backdrop.hidden {
      display: none !important;
    }
    .sim-score-modal {
      width: 100%;
      max-width: 450px;
      max-height: 92vh;
      overflow-y: auto;
      background: #fffdf9;
      border: 2.5px solid #e4d7c3;
      border-radius: 22px;
      padding: 20px 22px;
      color: #0b2d56;
      box-shadow: 0 22px 50px rgba(11, 45, 86, 0.25);
      display: flex;
      flex-direction: column;
      gap: 13px;
      font-family: 'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .sim-score-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .sim-score-head h2 {
      font-size: 18px;
      font-weight: 900;
      color: #0b2d56;
      margin: 0;
    }
    .sim-score-close {
      border: none;
      background: #eef3f9;
      color: #0b2d56;
      width: 30px;
      height: 30px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 900;
      cursor: pointer;
    }
    .sim-score-banner {
      background: #faf4ea;
      border: 1.5px solid #e4d7c3;
      border-radius: 12px;
      padding: 10px 12px;
      font-size: 12.5px;
      font-weight: 700;
      line-height: 1.45;
      color: #3b5374;
    }
    .sim-score-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .sim-score-field label {
      font-size: 12px;
      font-weight: 800;
      color: #0b2d56;
    }
    .sim-score-field input {
      font-family: inherit;
      width: 100%;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1.8px solid #cbd5e1;
      font-size: 14px;
      font-weight: 700;
      color: #0b2d56;
      outline: none;
    }
    .sim-score-field input:focus {
      border-color: #0b2d56;
    }
    .sim-score-err {
      padding: 8px 10px;
      border-radius: 9px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #b91c1c;
      font-size: 12px;
      font-weight: 800;
    }
    .sim-score-err.hidden {
      display: none;
    }
    .sim-score-cta {
      width: 100%;
      padding: 11px 16px;
      border-radius: 12px;
      border: 2px solid #b30815;
      background: #d60b1a;
      color: #ffffff;
      font-family: inherit;
      font-size: 14px;
      font-weight: 900;
      cursor: pointer;
      margin-top: 4px;
    }
    .sim-score-cta:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }
    .sim-score-links {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .sim-text-btn {
      background: none;
      border: none;
      color: #0b2d56;
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
      text-decoration: underline;
      padding: 0;
    }
    .sim-reveal-box {
      text-align: center;
      background: linear-gradient(135deg, #fff5f5 0%, #faf4ea 100%);
      border: 2px solid #fecaca;
      border-radius: 16px;
      padding: 16px 14px;
    }
    .sim-reveal-pts {
      font-size: 34px;
      font-weight: 900;
      color: #d60b1a;
      line-height: 1.1;
      margin: 4px 0;
    }
    .sim-reveal-rank {
      display: inline-block;
      padding: 3px 11px;
      border-radius: 999px;
      background: #0b2d56;
      color: #ffffff;
      font-size: 12px;
      font-weight: 800;
    }
    .sim-footer-actions {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }
    .sim-btn-outline {
      font-family: inherit;
      text-decoration: none;
      padding: 9px 14px;
      border-radius: 10px;
      border: 1.8px solid #0b2d56;
      background: #ffffff;
      color: #0b2d56;
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
    }
    .sim-btn-primary {
      font-family: inherit;
      text-decoration: none;
      padding: 9px 15px;
      border-radius: 10px;
      border: 1.8px solid #0b2d56;
      background: #0b2d56;
      color: #ffffff;
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
    }
  `;
  document.head.appendChild(style);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function attachSimScoreWidget({ gameId }) {
  injectSimScoreStyles();
  const gameMeta = resolveGameMeta(gameId);
  const inviteCode = getActiveInviteCode();
  const lockedSession = isLockedPlayerSession();

  const state = {
    score: 0,
    accuracyPct: 0,
    netProfit: 0,
    submitted: false,
    savedName: '',
    savedPhone: '',
    lastResult: null
  };

  if (lockedSession) {
    try {
      window.history.pushState({ simSessionLock: true }, '');
      window.addEventListener('popstate', () => {
        try {
          window.history.pushState({ simSessionLock: true }, '');
        } catch {
          // ignore
        }
        openPopup({ exitUrl: null });
      });
    } catch {
      // ignore
    }
  }

  const backBtn = document.querySelector('.portal-link-btn');
  const scoreValEl = document.createElement('strong');
  scoreValEl.textContent = '0';

  if (backBtn && backBtn.parentElement) {
    const pill = document.createElement('span');
    pill.className = 'sim-live-score-pill';
    pill.append('SCORE: ', scoreValEl);

    const submitBtn = document.createElement('button');
    submitBtn.type = 'button';
    submitBtn.className = 'sim-submit-score-btn';
    submitBtn.id = 'btn-sim-submit-score';
    submitBtn.textContent = '🏆 Submit Score';
    submitBtn.addEventListener('click', () => openPopup({ exitUrl: null }));

    const parent = backBtn.parentElement;
    if (parent.classList.contains('top-right-actions')) {
      parent.insertBefore(pill, backBtn);
      parent.insertBefore(submitBtn, backBtn);
    } else {
      const group = document.createElement('div');
      group.className = 'sim-score-bar-group';
      parent.insertBefore(group, backBtn);
      group.append(pill, submitBtn, backBtn);
    }

    if (lockedSession) {
      // Completely remove portal exit button in shared player sessions
      backBtn.remove();
    } else {
      backBtn.addEventListener('click', (e) => {
        if (!state.submitted && state.score > 0) {
          e.preventDefault();
          openPopup({ exitUrl: backBtn.getAttribute('href') || '/' });
        }
      });
    }
  }

  const backdrop = document.createElement('div');
  backdrop.className = 'sim-score-backdrop hidden';
  document.body.appendChild(backdrop);

  function closePopup() {
    backdrop.classList.add('hidden');
    backdrop.innerHTML = '';
  }

  function renderResult(result, { exitUrl }) {
    const entry = result.entry;
    const safeExitUrl = lockedSession ? null : exitUrl;

    backdrop.innerHTML = `
      <div class="sim-score-modal" role="dialog" aria-modal="true">
        <div class="sim-score-head">
          <h2>🎉 Score Saved to Leaderboard!</h2>
          <button type="button" class="sim-score-close" id="sim-close-res">✕</button>
        </div>
        <div class="sim-reveal-box">
          <div style="font-size:12.5px;font-weight:800;color:#3b5374;">
            ${escapeHtml(entry.name)} • 📱 ${escapeHtml(entry.phone)}
          </div>
          <div class="sim-reveal-pts">${Number(entry.score || 0).toLocaleString('en-IN')} pts</div>
          <span class="sim-reveal-rank">${gameMeta.icon} ${escapeHtml(gameMeta.shortTitle)} Rank #${result.rank} of ${result.totalPlayers}</span>
        </div>
        <div class="sim-footer-actions">
          ${
            lockedSession
              ? `
                <button type="button" class="sim-btn-outline" id="sim-restart-btn">🔄 Play Again</button>
                <button type="button" class="sim-btn-primary" id="sim-continue-btn">🎮 Continue Exploring →</button>
              `
              : `
                <a class="sim-btn-outline" href="/admin.html">🏆 Full Leaderboard</a>
                <div style="display:flex;gap:8px;">
                  <button type="button" class="sim-btn-outline" id="sim-continue-btn">Continue</button>
                  <a class="sim-btn-primary" href="${safeExitUrl || '/'}">🏠 Home Portal →</a>
                </div>
              `
          }
        </div>
      </div>
    `;
    backdrop.classList.remove('hidden');
    document.getElementById('sim-close-res').addEventListener('click', closePopup);
    document.getElementById('sim-continue-btn').addEventListener('click', closePopup);
    const restartBtn = document.getElementById('sim-restart-btn');
    if (restartBtn) {
      restartBtn.addEventListener('click', () => window.location.reload());
    }
  }

  function openPopup({ exitUrl = null } = {}) {
    const safeExitUrl = lockedSession ? null : exitUrl;
    if (state.submitted && state.lastResult) {
      renderResult(state.lastResult, { exitUrl: safeExitUrl });
      return;
    }

    backdrop.innerHTML = `
      <div class="sim-score-modal" role="dialog" aria-modal="true">
        <div class="sim-score-head">
          <h2>🏆 Submit ${escapeHtml(gameMeta.shortTitle)} Score</h2>
          <button type="button" class="sim-score-close" id="sim-close-form">✕</button>
        </div>
        <div class="sim-score-banner">
          ${
            inviteCode
              ? `Session Code: <strong>${escapeHtml(inviteCode)}</strong> — `
              : ''
          }Enter your Name &amp; 10-digit Mobile Number to reveal your <strong>${escapeHtml(gameMeta.shortTitle)}</strong> score and save it permanently on the Leaderboard.
        </div>
        <form id="sim-score-form" style="display:flex;flex-direction:column;gap:10px;">
          <div class="sim-score-field">
            <label for="sim-inp-name">Your Full Name *</label>
            <input type="text" id="sim-inp-name" placeholder="e.g. Aarav Sharma" value="${escapeHtml(state.savedName)}" required />
          </div>
          <div class="sim-score-field">
            <label for="sim-inp-phone">Mobile Number (10 Digits) *</label>
            <input type="tel" id="sim-inp-phone" inputmode="numeric" maxlength="14" placeholder="e.g. 9876543210" value="${escapeHtml(state.savedPhone)}" required />
          </div>
          <div class="sim-score-err hidden" id="sim-form-err"></div>
          <button type="submit" class="sim-score-cta" id="sim-submit-cta">🎯 Submit &amp; Reveal Score →</button>
        </form>
        <div class="sim-score-links">
          <button type="button" class="sim-text-btn" id="sim-keep-exploring">← Keep Exploring</button>
          ${safeExitUrl ? `<a class="sim-text-btn" href="${safeExitUrl}">Exit without submitting</a>` : ''}
        </div>
      </div>
    `;
    backdrop.classList.remove('hidden');

    document.getElementById('sim-close-form').addEventListener('click', closePopup);
    document.getElementById('sim-keep-exploring').addEventListener('click', closePopup);

    const form = document.getElementById('sim-score-form');
    const errEl = document.getElementById('sim-form-err');
    const ctaBtn = document.getElementById('sim-submit-cta');

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const rawName = document.getElementById('sim-inp-name').value.trim();
      const rawPhone = document.getElementById('sim-inp-phone').value.trim();
      const cleanDigits = rawPhone
        .replace(/\D/g, '')
        .replace(/^91(\d{10})$/, '$1')
        .replace(/^0(\d{10})$/, '$1');

      if (rawName.length < 2) {
        errEl.textContent = 'Please enter your full name (at least 2 characters).';
        errEl.classList.remove('hidden');
        return;
      }
      if (!/^\d{10}$/.test(cleanDigits)) {
        errEl.textContent = 'Please enter a valid 10-digit mobile number.';
        errEl.classList.remove('hidden');
        return;
      }

      errEl.classList.add('hidden');
      ctaBtn.disabled = true;
      ctaBtn.textContent = 'Saving Score...';

      try {
        const res = await submitPlayerScore({
          name: rawName,
          phone: cleanDigits,
          gameId: gameMeta.id,
          score: state.score,
          accuracyPct: state.accuracyPct,
          reputationPct: state.accuracyPct,
          netProfit: state.netProfit,
          customersServed: 1,
          level: 1,
          inviteCode: inviteCode || 'DIRECT'
        });
        state.savedName = rawName;
        state.savedPhone = cleanDigits;
        state.submitted = true;
        state.lastResult = res;
        renderResult(res, { exitUrl: safeExitUrl });
      } catch (err) {
        errEl.textContent = err.message || 'Could not save score. Please try again.';
        errEl.classList.remove('hidden');
        ctaBtn.disabled = false;
        ctaBtn.textContent = '🎯 Submit & Reveal Score →';
      }
    });
  }

  return {
    updateMetrics({ score, accuracyPct = 0, netProfit = 0 }) {
      const nextScore = Math.max(state.score, Math.round(score || 0));
      if (nextScore > state.score) {
        state.submitted = false;
      }
      state.score = nextScore;
      state.accuracyPct = Math.max(state.accuracyPct, Math.min(100, Math.round(accuracyPct || 0)));
      state.netProfit = Math.round(netProfit || 0);
      scoreValEl.textContent = state.score.toLocaleString('en-IN');
    }
  };
}
