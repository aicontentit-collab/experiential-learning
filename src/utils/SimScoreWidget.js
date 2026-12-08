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
    .sim-mini-lb {
      background: #faf4ea;
      border: 1.5px solid #e4d7c3;
      border-radius: 13px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .sim-mini-lb-title {
      font-size: 11px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #3b5374;
    }
    .sim-mini-lb-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 9px;
      border-radius: 8px;
      background: #ffffff;
      border: 1px solid #e4d7c3;
      font-size: 12.5px;
      font-weight: 700;
    }
    .sim-mini-lb-row.me {
      border-color: #d60b1a;
      background: #fff5f5;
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
    sessionEntryId: `plr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    registered: false,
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
        openSubmitFlow({ exitUrl: null });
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
    submitBtn.addEventListener('click', () => openSubmitFlow({ exitUrl: null }));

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
      backBtn.remove();
    } else {
      backBtn.addEventListener('click', (e) => {
        if (!state.submitted && state.score > 0) {
          e.preventDefault();
          openSubmitFlow({ exitUrl: backBtn.getAttribute('href') || '/' });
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

  function openWelcomeModal() {
    try {
      if (sessionStorage.getItem('exp_sim_new_round') === '1') {
        sessionStorage.removeItem('exp_sim_new_round');
        const saved = JSON.parse(sessionStorage.getItem('exp_player_profile') || 'null');
        if (saved?.name && saved?.phone) {
          state.savedName = saved.name;
          state.savedPhone = saved.phone;
          state.registered = true;
          return;
        }
      }
    } catch {
      // ignore
    }

    const isMandatory = lockedSession || Boolean(inviteCode);

    backdrop.innerHTML = `
      <div class="sim-score-modal" role="dialog" aria-modal="true">
        <div class="sim-score-head">
          <h2>👋 Enter Your Details to Start</h2>
          ${
            !isMandatory
              ? `<button type="button" class="sim-score-close" id="sim-skip-welcome">✕</button>`
              : ''
          }
        </div>
        <div class="sim-score-banner">
          ${
            inviteCode ? `Session: <strong>${escapeHtml(inviteCode)}</strong> — ` : ''
          }Enter your <strong>Name</strong> &amp; <strong>Contact Number</strong> to start <strong>${escapeHtml(
            gameMeta.shortTitle
          )}</strong>. Your score &amp; leaderboard will appear when you click Submit Score!
        </div>
        <form id="sim-welcome-form" style="display:flex;flex-direction:column;gap:10px;" novalidate>
          <div class="sim-score-field">
            <label for="sim-welcome-name">Your Full Name *</label>
            <input type="text" id="sim-welcome-name" placeholder="e.g. Aarav Sharma" value="${escapeHtml(state.savedName)}" required />
          </div>
          <div class="sim-score-field">
            <label for="sim-welcome-phone">Contact Number (10 Digits) *</label>
            <input type="tel" id="sim-welcome-phone" inputmode="numeric" maxlength="14" placeholder="e.g. 9876543210" value="${escapeHtml(state.savedPhone)}" required />
          </div>
          <div class="sim-score-err hidden" id="sim-welcome-err"></div>
          <button type="submit" class="sim-score-cta">🚀 Start ${escapeHtml(gameMeta.shortTitle)} →</button>
        </form>
        ${
          !isMandatory
            ? `<div class="sim-score-links"><button type="button" class="sim-text-btn" id="sim-skip-welcome-link">Skip (Admin Preview)</button></div>`
            : ''
        }
      </div>
    `;
    backdrop.classList.remove('hidden');

    if (!isMandatory) {
      document.getElementById('sim-skip-welcome')?.addEventListener('click', closePopup);
      document.getElementById('sim-skip-welcome-link')?.addEventListener('click', closePopup);
    }

    const form = document.getElementById('sim-welcome-form');
    const errEl = document.getElementById('sim-welcome-err');

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const rawName = document.getElementById('sim-welcome-name').value.trim();
      const rawPhone = document.getElementById('sim-welcome-phone').value.trim();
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
        errEl.textContent = 'Please enter a valid 10-digit contact number.';
        errEl.classList.remove('hidden');
        return;
      }

      state.savedName = rawName;
      state.savedPhone = cleanDigits;
      state.registered = true;
      try {
        sessionStorage.setItem(
          'exp_player_profile',
          JSON.stringify({ name: rawName, phone: cleanDigits })
        );
      } catch {
        // ignore
      }
      closePopup();
    });
  }

  function renderResult(result, { exitUrl }) {
    const entry = result.entry;
    const topList = result.topEntries || [];
    const safeExitUrl = lockedSession ? null : exitUrl;

    backdrop.innerHTML = `
      <div class="sim-score-modal" role="dialog" aria-modal="true">
        <div class="sim-score-head">
          <h2>🎉 Score Submitted!</h2>
          <button type="button" class="sim-score-close" id="sim-close-res">✕</button>
        </div>
        <div class="sim-reveal-box">
          <div style="font-size:12.5px;font-weight:800;color:#3b5374;">
            ${escapeHtml(entry.name)} • 📱 ${escapeHtml(entry.phone)}
          </div>
          <div class="sim-reveal-pts">${Number(entry.score || 0).toLocaleString('en-IN')} pts</div>
          <span class="sim-reveal-rank">${gameMeta.icon} ${escapeHtml(gameMeta.shortTitle)} Rank #${result.rank} of ${result.totalPlayers}</span>
        </div>
        ${
          topList.length > 0
            ? `
              <div class="sim-mini-lb">
                <div class="sim-mini-lb-title">Live Top Leaderboard</div>
                ${topList
                  .slice(0, 5)
                  .map(
                    (row) => `
                    <div class="sim-mini-lb-row ${row.id === entry.id ? 'me' : ''}">
                      <span><strong>#${row.rank}</strong> ${escapeHtml(row.name)}</span>
                      <strong>${Number(row.score || 0).toLocaleString('en-IN')} pts</strong>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            `
            : ''
        }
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
      restartBtn.addEventListener('click', () => {
        try {
          sessionStorage.setItem('exp_sim_new_round', '1');
        } catch {
          // ignore
        }
        window.location.reload();
      });
    }
  }

  async function submitDirectNow({ exitUrl }) {
    backdrop.innerHTML = `
      <div class="sim-score-modal" role="dialog" aria-modal="true">
        <div class="sim-score-head"><h2>🏆 Submitting Score...</h2></div>
        <div class="sim-score-banner">Saving score for <strong>${escapeHtml(state.savedName)}</strong> and loading the Live Leaderboard...</div>
      </div>
    `;
    backdrop.classList.remove('hidden');

    try {
      const res = await submitPlayerScore({
        entryId: state.sessionEntryId,
        name: state.savedName,
        phone: state.savedPhone,
        gameId: gameMeta.id,
        score: state.score,
        accuracyPct: state.accuracyPct,
        reputationPct: state.accuracyPct,
        netProfit: state.netProfit,
        customersServed: 1,
        level: 1,
        inviteCode: inviteCode || 'DIRECT'
      });
      state.submitted = true;
      state.lastResult = res;
      renderResult(res, { exitUrl });
    } catch (err) {
      backdrop.innerHTML = `
        <div class="sim-score-modal" role="dialog" aria-modal="true">
          <div class="sim-score-head">
            <h2>⚠️ Could Not Submit Score</h2>
            <button type="button" class="sim-score-close" id="sim-err-close">✕</button>
          </div>
          <div class="sim-score-err">${escapeHtml(err.message || 'Please try again.')}</div>
          <button type="button" class="sim-score-cta" id="sim-retry-btn">↻ Retry Submit</button>
        </div>
      `;
      document.getElementById('sim-err-close')?.addEventListener('click', closePopup);
      document.getElementById('sim-retry-btn')?.addEventListener('click', () => submitDirectNow({ exitUrl }));
    }
  }

  function openSubmitFlow({ exitUrl = null } = {}) {
    const safeExitUrl = lockedSession ? null : exitUrl;
    if (state.submitted && state.lastResult) {
      renderResult(state.lastResult, { exitUrl: safeExitUrl });
      return;
    }

    if (state.registered && state.savedName && state.savedPhone) {
      submitDirectNow({ exitUrl: safeExitUrl });
      return;
    }

    // Fallback form only if admin skipped welcome gate in preview mode
    backdrop.innerHTML = `
      <div class="sim-score-modal" role="dialog" aria-modal="true">
        <div class="sim-score-head">
          <h2>🏆 Submit ${escapeHtml(gameMeta.shortTitle)} Score</h2>
          <button type="button" class="sim-score-close" id="sim-close-form">✕</button>
        </div>
        <div class="sim-score-banner">
          Enter your Name &amp; 10-digit Contact Number to reveal your score and Live Leaderboard rank.
        </div>
        <form id="sim-score-form" style="display:flex;flex-direction:column;gap:10px;" novalidate>
          <div class="sim-score-field">
            <label for="sim-inp-name">Your Full Name *</label>
            <input type="text" id="sim-inp-name" placeholder="e.g. Aarav Sharma" value="${escapeHtml(state.savedName)}" required />
          </div>
          <div class="sim-score-field">
            <label for="sim-inp-phone">Contact Number (10 Digits) *</label>
            <input type="tel" id="sim-inp-phone" inputmode="numeric" maxlength="14" placeholder="e.g. 9876543210" value="${escapeHtml(state.savedPhone)}" required />
          </div>
          <div class="sim-score-err hidden" id="sim-form-err"></div>
          <button type="submit" class="sim-score-cta" id="sim-submit-cta">🎯 Submit &amp; Reveal Leaderboard →</button>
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
        errEl.textContent = 'Please enter a valid 10-digit contact number.';
        errEl.classList.remove('hidden');
        return;
      }

      state.savedName = rawName;
      state.savedPhone = cleanDigits;
      state.registered = true;
      ctaBtn.disabled = true;
      await submitDirectNow({ exitUrl: safeExitUrl });
    });
  }

  // Open upfront Name & Contact Number prompt immediately when link opens!
  openWelcomeModal();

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
