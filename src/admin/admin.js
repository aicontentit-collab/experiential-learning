import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './admin.css';

import {
  createInviteLink,
  deleteLeaderboardEntry,
  fetchInvites,
  fetchLeaderboard
} from '../utils/LeaderboardClient.js';

let allEntries = [];
let allInvites = [];
let activeInviteFilter = 'ALL';
let searchQuery = '';

function buildGameInviteUrl(code) {
  const base = `${window.location.origin}/games/eyewear-entrepreneur.html`;
  return code && code !== 'DIRECT' ? `${base}?invite=${encodeURIComponent(code)}` : base;
}

function showCopyToast(msg) {
  const el = document.getElementById('copy-toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showCopyToast._t);
  showCopyToast._t = setTimeout(() => el.classList.add('hidden'), 2400);
}

function formatTime(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '—';
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInvites() {
  const listEl = document.getElementById('invites-list');
  const selectEl = document.getElementById('sel-invite-filter');

  // Update filter dropdown options
  const prevVal = selectEl.value || 'ALL';
  selectEl.innerHTML = [
    `<option value="ALL">All Invite Links</option>`,
    `<option value="DIRECT">Direct Portal Plays (DIRECT)</option>`,
    ...allInvites.map(
      (inv) => `<option value="${escapeHtml(inv.code)}">${escapeHtml(inv.title)} (${escapeHtml(inv.code)})</option>`
    )
  ].join('');
  selectEl.value = [...selectEl.options].some((o) => o.value === prevVal) ? prevVal : 'ALL';

  listEl.innerHTML = allInvites
    .map((inv) => {
      const linkUrl = buildGameInviteUrl(inv.code);
      const waText = encodeURIComponent(
        `Play "${inv.title}" on Optic Emporium & submit your score to the Leaderboard: ${linkUrl}`
      );
      return `
        <div class="invite-item">
          <div class="invite-item-top">
            <span class="invite-title">${escapeHtml(inv.title)}</span>
            <span class="invite-code-tag">${escapeHtml(inv.code)}</span>
          </div>
          <div class="invite-url-box">${escapeHtml(linkUrl)}</div>
          <div class="invite-actions">
            <span class="invite-plays">👥 ${inv.playsCount || 0} submission(s)</span>
            <div class="invite-btns">
              <button type="button" class="mini-action-btn primary" data-copy-url="${escapeHtml(linkUrl)}">📋 Copy Link</button>
              <a class="mini-action-btn" href="https://wa.me/?text=${waText}" target="_blank" rel="noopener">💬 Share</a>
              <a class="mini-action-btn" href="${escapeHtml(linkUrl)}">▶️ Open</a>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('[data-copy-url]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const url = btn.dataset.copyUrl;
      try {
        await navigator.clipboard.writeText(url);
        showCopyToast('✓ Player invite link copied to clipboard!');
      } catch {
        showCopyToast(`Link: ${url}`);
      }
    });
  });
}

function renderTable() {
  const tbody = document.getElementById('lb-tbody');
  const q = searchQuery.trim().toLowerCase();

  const filtered = allEntries.filter((e) => {
    if (activeInviteFilter !== 'ALL' && (e.inviteCode || 'DIRECT').toUpperCase() !== activeInviteFilter) {
      return false;
    }
    if (!q) return true;
    return (
      String(e.name || '').toLowerCase().includes(q) ||
      String(e.phone || '').toLowerCase().includes(q) ||
      String(e.inviteCode || '').toLowerCase().includes(q)
    );
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="empty-cell">
          No player scores submitted yet for this view. Copy an invite link on the left, play the game, and submit your score!
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map((row, idx) => {
      const rank = idx + 1;
      const rankCls = rank === 1 ? 'r1' : rank === 2 ? 'r2' : rank === 3 ? 'r3' : '';
      const medal = rank === 1 ? '🥇 ' : rank === 2 ? '🥈 ' : rank === 3 ? '🥉 ' : '#';
      const profitStr = `${(row.netProfit || 0) >= 0 ? '+' : '−'}₹${Math.abs(row.netProfit || 0)}`;

      return `
        <tr>
          <td><span class="rank-badge ${rankCls}">${medal}${rank}</span></td>
          <td><strong>${escapeHtml(row.name)}</strong></td>
          <td class="phone-cell">${escapeHtml(row.phone)}</td>
          <td class="score-cell">${Number(row.score || 0).toLocaleString('en-IN')} pts</td>
          <td>${row.accuracyPct ?? 0}% · ⭐${row.reputationPct ?? 0}%</td>
          <td style="color:${(row.netProfit || 0) >= 0 ? '#15803d' : '#b91c1c'};">${profitStr}</td>
          <td><span class="invite-code-tag">${escapeHtml(row.inviteCode || 'DIRECT')}</span></td>
          <td>${formatTime(row.createdAt)}</td>
          <td><button type="button" class="del-row-btn" data-del-id="${escapeHtml(row.id)}" title="Remove entry">✕</button></td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-del-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteLeaderboardEntry(btn.dataset.delId);
      await refreshAll();
    });
  });
}

function updateKpis(stats) {
  document.getElementById('kpi-players').textContent = String(stats.totalPlayers || 0);
  document.getElementById('kpi-top-score').textContent = `${Number(stats.highestScore || 0).toLocaleString('en-IN')} pts`;
  document.getElementById('kpi-avg-score').textContent = `${Number(stats.avgScore || 0).toLocaleString('en-IN')} pts`;
  document.getElementById('kpi-links').textContent = String(allInvites.length || 1);
}

async function refreshAll() {
  try {
    const [lbData, invites] = await Promise.all([fetchLeaderboard(''), fetchInvites()]);
    allEntries = lbData.entries || [];
    allInvites = invites;
    updateKpis(lbData.stats || {});
    renderInvites();
    renderTable();
  } catch (err) {
    console.error(err);
  }
}

document.getElementById('create-invite-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const titleInput = document.getElementById('inp-invite-title');
  const codeInput = document.getElementById('inp-invite-code');
  const btn = document.getElementById('btn-create-link');

  const title = titleInput.value.trim();
  if (!title) return;

  btn.disabled = true;
  try {
    const created = await createInviteLink({
      title,
      code: codeInput.value.trim()
    });
    titleInput.value = '';
    codeInput.value = '';
    await refreshAll();

    const newUrl = buildGameInviteUrl(created.code);
    try {
      await navigator.clipboard.writeText(newUrl);
      showCopyToast(`✓ Created & copied link: ${created.code}`);
    } catch {
      showCopyToast(`✓ Created invite code: ${created.code}`);
    }
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('sel-invite-filter').addEventListener('change', (e) => {
  activeInviteFilter = e.target.value;
  renderTable();
});

document.getElementById('inp-search-player').addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderTable();
});

document.getElementById('btn-refresh-lb').addEventListener('click', refreshAll);

document.getElementById('btn-export-csv').addEventListener('click', () => {
  const headers = ['Rank', 'Name', 'Mobile', 'Score', 'AccuracyPct', 'ReputationPct', 'NetProfit', 'CustomersServed', 'InviteCode', 'SubmittedAt'];
  const rows = allEntries.map((r, i) => [
    i + 1,
    `"${String(r.name || '').replace(/"/g, '""')}"`,
    r.phone || '',
    r.score || 0,
    r.accuracyPct || 0,
    r.reputationPct || 0,
    r.netProfit || 0,
    r.customersServed || 0,
    r.inviteCode || 'DIRECT',
    r.createdAt || ''
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `experiential-learning-leaderboard.csv`;
  a.click();
});

refreshAll();
