import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './admin.css';

import {
  buildIsolatedSessionUrl,
  createInviteLink,
  deleteInviteLink,
  deleteLeaderboardEntry,
  fetchInvites,
  fetchLeaderboard,
  resolveGameMeta
} from '../utils/LeaderboardClient.js';

let allEntries = [];
let allInvites = [];
let activeGameFilter = 'ALL';
let activeInviteFilter = 'ALL';
let searchQuery = '';

function buildGameInviteUrl(inv) {
  return buildIsolatedSessionUrl(inv);
}

function showCopyToast(msg) {
  const el = document.getElementById('copy-toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showCopyToast._t);
  showCopyToast._t = setTimeout(() => el.classList.add('hidden'), 2600);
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

function getFilteredEntries() {
  const q = searchQuery.trim().toLowerCase();
  return allEntries.filter((e) => {
    const entryGame = (e.gameId || 'eyewear-entrepreneur').toLowerCase();
    if (activeGameFilter !== 'ALL' && entryGame !== activeGameFilter.toLowerCase()) {
      return false;
    }
    if (activeInviteFilter !== 'ALL' && (e.inviteCode || 'DIRECT').toUpperCase() !== activeInviteFilter) {
      return false;
    }
    if (!q) return true;
    const gameMeta = resolveGameMeta(entryGame);
    return (
      String(e.name || '').toLowerCase().includes(q) ||
      String(e.phone || '').toLowerCase().includes(q) ||
      String(e.inviteCode || '').toLowerCase().includes(q) ||
      gameMeta.title.toLowerCase().includes(q)
    );
  });
}

function renderInvites() {
  const listEl = document.getElementById('invites-list');
  const selectEl = document.getElementById('sel-invite-filter');

  const prevVal = selectEl.value || 'ALL';
  selectEl.innerHTML = [
    `<option value="ALL">All Invite Links</option>`,
    `<option value="DIRECT">Direct Portal Plays (DIRECT)</option>`,
    ...allInvites.map((inv) => {
      const meta = resolveGameMeta(inv.gameId);
      return `<option value="${escapeHtml(inv.code)}">${meta.icon} ${escapeHtml(inv.title)} (${escapeHtml(inv.code)})</option>`;
    })
  ].join('');
  selectEl.value = [...selectEl.options].some((o) => o.value === prevVal) ? prevVal : 'ALL';

  listEl.innerHTML = allInvites
    .map((inv) => {
      const meta = resolveGameMeta(inv.gameId);
      const linkUrl = buildGameInviteUrl(inv);
      const waText = encodeURIComponent(
        `Play "${inv.title}" (${meta.title}) & submit your score to the Leaderboard: ${linkUrl}`
      );
      const canDelete = inv.code !== 'SEED2026';

      return `
        <div class="invite-item">
          <div class="invite-item-top">
            <span class="invite-title">${escapeHtml(inv.title)}</span>
            <div class="invite-top-tags">
              <span class="invite-code-tag">${escapeHtml(inv.code)}</span>
              ${
                canDelete
                  ? `<button type="button" class="del-invite-btn" data-del-invite="${escapeHtml(inv.code)}" title="Delete invite link">✕</button>`
                  : ''
              }
            </div>
          </div>
          <div class="invite-game-row">
            <span class="game-pill-badge ${escapeHtml(meta.id)}">${meta.icon} ${escapeHtml(meta.title)}</span>
            <span class="game-pill-badge sm" style="background:#f0fdf4;color:#15803d;border-color:#bbf7d0;">🔒 Locked Link</span>
          </div>
          <div class="invite-url-box">${escapeHtml(linkUrl)}</div>
          <div class="invite-actions">
            <span class="invite-plays">👥 ${inv.playsCount || 0} submission(s)</span>
            <div class="invite-btns">
              <button type="button" class="mini-action-btn primary" data-copy-url="${escapeHtml(linkUrl)}">📋 Copy Link</button>
              <a class="mini-action-btn" href="https://wa.me/?text=${waText}" target="_blank" rel="noopener">💬 Share</a>
              <a class="mini-action-btn" href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener">▶️ Open</a>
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

  listEl.querySelectorAll('[data-del-invite]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.dataset.delInvite;
      await deleteInviteLink(code);
      if (activeInviteFilter === code) {
        activeInviteFilter = 'ALL';
      }
      await refreshAll();
      showCopyToast(`Removed invite link: ${code}`);
    });
  });
}

function renderTable() {
  const tbody = document.getElementById('lb-tbody');
  const filtered = getFilteredEntries();
  updateKpisFromEntries(filtered);

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="empty-cell">
          No player scores submitted yet for this view. Select a game on the left, copy an invite link, play, and submit your score!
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
      const gameMeta = resolveGameMeta(row.gameId);
      const hasProfit =
        gameMeta.id !== 'eye-explorer' &&
        gameMeta.id !== 'plant-explorer' &&
        gameMeta.id !== 'digestive-explorer' &&
        gameMeta.id !== 'digestive-process' &&
        gameMeta.id !== 'digestive-skeleton' &&
        gameMeta.id !== 'digestive-body';
      const profitVal = Number(row.netProfit || 0);
      const profitStr = hasProfit
        ? `${profitVal >= 0 ? '+' : '−'}₹${Math.abs(profitVal).toLocaleString('en-IN')}`
        : '—';
      const profitColor = !hasProfit ? '#64748b' : profitVal >= 0 ? '#15803d' : '#b91c1c';
      const accuracyDisplay =
        gameMeta.id === 'eyewear-entrepreneur'
          ? `${row.accuracyPct ?? 0}% · ⭐${row.reputationPct ?? 0}%`
          : `${row.accuracyPct ?? 0}% mastery`;

      return `
        <tr>
          <td><span class="rank-badge ${rankCls}">${medal}${rank}</span></td>
          <td><strong>${escapeHtml(row.name)}</strong></td>
          <td><span class="game-pill-badge sm ${escapeHtml(gameMeta.id)}">${gameMeta.icon} ${escapeHtml(gameMeta.shortTitle)}</span></td>
          <td class="score-cell">${Number(row.score || 0).toLocaleString('en-IN')} pts</td>
          <td>${accuracyDisplay}</td>
          <td style="color:${profitColor};">${profitStr}</td>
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

function updateKpisFromEntries(entriesSubset) {
  const count = entriesSubset.length;
  const highest = count > 0 ? Math.max(...entriesSubset.map((e) => Number(e.score) || 0)) : 0;
  const avg =
    count > 0
      ? Math.round(entriesSubset.reduce((s, e) => s + (Number(e.score) || 0), 0) / count)
      : 0;

  document.getElementById('kpi-players').textContent = String(count);
  document.getElementById('kpi-top-score').textContent = `${highest.toLocaleString('en-IN')} pts`;
  document.getElementById('kpi-avg-score').textContent = `${avg.toLocaleString('en-IN')} pts`;
  document.getElementById('kpi-links').textContent = String(allInvites.length || 1);
}

async function refreshAll() {
  try {
    const [lbData, invites] = await Promise.all([fetchLeaderboard(''), fetchInvites()]);
    allEntries = lbData.entries || [];
    allInvites = invites;
    renderInvites();
    renderTable();
  } catch (err) {
    console.error(err);
  }
}

const gameSelectEl = document.getElementById('sel-invite-game');
const titleInputEl = document.getElementById('inp-invite-title');
const PLACEHOLDERS_BY_GAME = {
  'eyewear-entrepreneur': 'e.g. Grade 7 Section A — Optic Emporium Challenge',
  'little-botanist-garden': 'e.g. Grade 2 Section A — Little Botanist Garden',
  'real-botany-lab': 'e.g. Grade 1 Science — Real Botanist Lab Counting',
  'petal-market': 'e.g. Grade 2 Maths — Petal Market Flower Shop',
  'smart-food-shopper': 'e.g. Grade 5 Nutrition — Smart Food Shopper Challenge',
  'hydro-power-game': 'e.g. Grade 7 Science — Hydro Power Dam to City Challenge',
  'eye-explorer': 'e.g. Grade 7 Biology — 3D Human Eye Exploration',
  'plant-explorer': 'e.g. Grade 2 Science — Plant Explorer 3D Discovery',
  'digestive-explorer': 'e.g. Grade 6 Biology — 3D Human Digestive System Lab',
  'digestive-process': 'e.g. Grade 6 Biology — 3D Digestion System Complete Process',
  'digestive-skeleton': 'e.g. Grade 6 Biology — 3D Digestive System & Skeleton Atlas',
  'digestive-body': 'e.g. Grade 6 Biology — 3D Human Body & Digestion Silhouette',
  'unit-economics': 'e.g. Entrepreneurship Club — Break-Even Lab'
};

gameSelectEl.addEventListener('change', () => {
  titleInputEl.placeholder =
    PLACEHOLDERS_BY_GAME[gameSelectEl.value] || PLACEHOLDERS_BY_GAME['eyewear-entrepreneur'];
});

document.getElementById('create-invite-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const codeInput = document.getElementById('inp-invite-code');
  const btn = document.getElementById('btn-create-link');

  const title = titleInputEl.value.trim();
  const gameId = gameSelectEl.value || 'eyewear-entrepreneur';
  if (!title) return;

  btn.disabled = true;
  try {
    const created = await createInviteLink({
      title,
      code: codeInput.value.trim(),
      gameId
    });
    titleInputEl.value = '';
    codeInput.value = '';
    await refreshAll();

    const newUrl = buildGameInviteUrl(created);
    const meta = resolveGameMeta(created.gameId);
    try {
      await navigator.clipboard.writeText(newUrl);
      showCopyToast(`✓ Created & copied ${meta.shortTitle} link (${created.code})`);
    } catch {
      showCopyToast(`✓ Created ${meta.shortTitle} code: ${created.code}`);
    }
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('sel-game-filter').addEventListener('change', (e) => {
  activeGameFilter = e.target.value;
  renderTable();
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
  const filtered = getFilteredEntries();
  const headers = [
    'Rank',
    'Name',
    'Mobile',
    'Game',
    'Score',
    'AccuracyPct',
    'ReputationPct',
    'NetProfit',
    'CustomersServed',
    'InviteCode',
    'SubmittedAt'
  ];
  const rows = filtered.map((r, i) => {
    const meta = resolveGameMeta(r.gameId);
    return [
      i + 1,
      `"${String(r.name || '').replace(/"/g, '""')}"`,
      r.phone || '',
      `"${meta.shortTitle}"`,
      r.score || 0,
      r.accuracyPct || 0,
      r.reputationPct || 0,
      r.netProfit || 0,
      r.customersServed || 0,
      r.inviteCode || 'DIRECT',
      r.createdAt || ''
    ];
  });
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `experiential-learning-leaderboard.csv`;
  a.click();
});

refreshAll();
