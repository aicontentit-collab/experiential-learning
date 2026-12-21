import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './admin.css';

import { unzipSync } from 'fflate';
import {
  buildIsolatedSessionUrl,
  createInviteLink,
  deleteInviteLink,
  deleteLeaderboardEntry,
  fetchInvites,
  fetchLeaderboard
} from '../utils/LeaderboardClient.js';

let allPackages = [];
let allInvites = [];
let allEntries = [];
let activeGameFilter = 'ALL';
let activeInviteFilter = 'ALL';
let searchQuery = '';
let pendingZip = null; // { files: [{ relPath, bytes }], customCover: File|null }

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg, isError = false) {
  const el = document.getElementById('admin-toast');
  el.textContent = msg;
  el.classList.toggle('error', isError);
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 3200);
}

function formatBytes(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}

function formatTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '—';
  }
}

function findPkgMeta(id) {
  const key = String(id || '').toLowerCase();
  return (
    allPackages.find((p) => p.id === key) || {
      id: key,
      title: key,
      shortTitle: key,
      icon: '📦',
      version: 1
    }
  );
}

function handleAuthFailure(res) {
  if (res && res.status === 401) {
    window.location.replace('/login.html?next=/admin.html');
    return true;
  }
  return false;
}

// ---------------- TABS ----------------
function switchTab(tabName) {
  document.querySelectorAll('.admin-tab').forEach((b) => {
    const active = b.dataset.tab === tabName;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabName}`);
  });
}

document.querySelectorAll('.admin-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// ---------------- SIGN OUT ----------------
document.getElementById('btn-signout')?.addEventListener('click', async () => {
  await fetch('/api/auth', { method: 'DELETE' }).catch(() => {});
  window.location.replace('/login.html');
});

// ---------------- KPIs ----------------
function updateKpis() {
  document.getElementById('kpi-packages').textContent = String(allPackages.length);
  document.getElementById('kpi-links').textContent = String(allInvites.length);
  document.getElementById('kpi-players').textContent = String(allEntries.length);
  const top = allEntries.length > 0 ? Math.max(...allEntries.map((e) => Number(e.score) || 0)) : 0;
  document.getElementById('kpi-top-score').textContent = `${top.toLocaleString('en-IN')} pts`;
}

// ---------------- PACKAGES ----------------
function renderPackageSelects() {
  const inviteSel = document.getElementById('sel-invite-game');
  const prevInv = inviteSel.value;
  inviteSel.innerHTML = allPackages
    .map(
      (p) =>
        `<option value="${escapeHtml(p.id)}">${escapeHtml(p.icon || '📦')} ${escapeHtml(p.title)}${p.status === 'draft' ? ' (Draft)' : ''}</option>`
    )
    .join('');
  if (prevInv && allPackages.some((p) => p.id === prevInv)) inviteSel.value = prevInv;

  const filterSel = document.getElementById('sel-game-filter');
  const prevFilter = filterSel.value || 'ALL';
  filterSel.innerHTML = [
    `<option value="ALL">All Packages</option>`,
    ...allPackages.map(
      (p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.icon || '📦')} ${escapeHtml(p.shortTitle || p.title)}</option>`
    )
  ].join('');
  filterSel.value = [...filterSel.options].some((o) => o.value === prevFilter) ? prevFilter : 'ALL';
}

function renderPackagesGrid() {
  const grid = document.getElementById('packages-grid');
  if (allPackages.length === 0) {
    grid.innerHTML = `<div class="empty-pkg">No packages installed yet. Drag a <code>.zip</code> file above to publish your first module!</div>`;
    return;
  }

  grid.innerHTML = allPackages
    .map((pkg) => {
      const ver = Number(pkg.version) || 1;
      const base = `/pkg/${encodeURIComponent(pkg.id)}/v${ver}/`;
      const cover = pkg.cover ? `${base}${pkg.cover}` : '';
      const isPub = pkg.status === 'published';

      return `
        <article class="pkg-card ${isPub ? '' : 'draft'}">
          <div class="pkg-thumb">
            ${
              cover
                ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(pkg.title)}" loading="lazy" />`
                : `<span>${escapeHtml(pkg.icon || '📦')}</span>`
            }
            <span class="pkg-status-tag ${isPub ? 'pub' : 'drf'}">${isPub ? 'Live' : 'Draft'}</span>
          </div>
          <div class="pkg-info">
            <div class="pkg-meta-line">
              <code>${escapeHtml(pkg.id)}</code> · v${ver} · ${pkg.fileCount || 0} files · ${formatBytes(pkg.totalBytes)}
            </div>
            <h3>${escapeHtml(pkg.icon || '📦')} ${escapeHtml(pkg.title)}</h3>
            <p>${escapeHtml(pkg.description || pkg.subject || '')}</p>
            <div class="pkg-actions">
              <a class="mini-action-btn primary" href="${escapeHtml(base)}" target="_blank" rel="noopener">▶️ Launch</a>
              <button type="button" class="mini-action-btn" data-quick-link="${escapeHtml(pkg.id)}">🔐 Demo Link</button>
              <button type="button" class="mini-action-btn" data-toggle-status="${escapeHtml(pkg.id)}" data-next-status="${isPub ? 'draft' : 'published'}">
                ${isPub ? 'Hide' : 'Publish'}
              </button>
              <button type="button" class="mini-action-btn danger" data-del-pkg="${escapeHtml(pkg.id)}">🗑</button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-toggle-status]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.toggleStatus;
      const status = btn.dataset.nextStatus;
      const res = await fetch('/api/packages', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status })
      });
      if (handleAuthFailure(res)) return;
      if (!res.ok) return showToast('Failed to update visibility.', true);
      showToast(`Package "${id}" marked as ${status}.`);
      await refreshAll();
    });
  });

  grid.querySelectorAll('[data-quick-link]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const pkgId = btn.dataset.quickLink;
      const pkg = findPkgMeta(pkgId);
      try {
        const inv = await createInviteLink({
          title: `Quick Demo — ${pkg.shortTitle || pkg.title}`,
          gameId: pkgId,
          expiresInMinutes: 120
        });
        const url = buildIsolatedSessionUrl(inv);
        await navigator.clipboard.writeText(url).catch(() => {});
        showToast(`✓ Encrypted 2h demo link copied for ${pkg.shortTitle || pkg.title}!`);
        await refreshAll();
        switchTab('links');
      } catch (err) {
        showToast(err.message || 'Could not create link.', true);
      }
    });
  });

  grid.querySelectorAll('[data-del-pkg]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.delPkg;
      if (!confirm(`Delete package "${id}" and ALL its files from storage?`)) return;
      const res = await fetch(`/api/packages?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (handleAuthFailure(res)) return;
      if (!res.ok) return showToast('Failed to delete package.', true);
      showToast(`Deleted package: ${id}`);
      await refreshAll();
    });
  });
}

// ---------------- CLIENT-SIDE ZIP PARSER & UPLOADER ----------------
function normalizeZipEntries(rawEntries) {
  const cleaned = [];
  for (const [name, bytes] of Object.entries(rawEntries)) {
    if (name.endsWith('/')) continue;
    let p = name.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
    if (!p || p.includes('__MACOSX/') || p.endsWith('.DS_Store') || p.includes('/._') || p.startsWith('._')) {
      continue;
    }
    if (p.includes('..')) continue;
    cleaned.push({ relPath: p, bytes });
  }

  // Auto-strip single common wrapper directory (e.g. my-app/index.html -> index.html)
  if (cleaned.length > 0 && cleaned.every((f) => f.relPath.includes('/'))) {
    const firstDir = cleaned[0].relPath.split('/')[0];
    if (cleaned.every((f) => f.relPath.startsWith(`${firstDir}/`))) {
      cleaned.forEach((f) => {
        f.relPath = f.relPath.slice(firstDir.length + 1);
      });
    }
  }
  return cleaned;
}

function slugFromFilename(name) {
  return String(name || 'new-module')
    .replace(/\.zip$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'new-module';
}

async function handleZipFile(file) {
  if (!file || !file.name.toLowerCase().endsWith('.zip')) {
    return showToast('Please choose a valid .zip file.', true);
  }
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    const raw = unzipSync(buf);
    const files = normalizeZipEntries(raw);
    if (files.length === 0) {
      return showToast('This ZIP file contains no usable files.', true);
    }

    const totalBytes = files.reduce((s, f) => s + f.bytes.byteLength, 0);
    const oversized = files.find((f) => f.bytes.byteLength > 4.2 * 1024 * 1024);
    if (oversized) {
      return showToast(
        `File "${oversized.relPath}" is ${formatBytes(oversized.bytes.byteLength)} (max 4.2 MB per file).`,
        true
      );
    }

    const manifestFile = files.find((f) => f.relPath.toLowerCase() === 'manifest.json');
    let manifest = {};
    if (manifestFile) {
      try {
        manifest = JSON.parse(new TextDecoder().decode(manifestFile.bytes));
      } catch {
        // ignore invalid manifest JSON
      }
    }

    const guessedEntry =
      manifest.entry ||
      files.find((f) => f.relPath.toLowerCase() === 'index.html')?.relPath ||
      files.find((f) => f.relPath.toLowerCase().endsWith('.html'))?.relPath ||
      'index.html';

    const guessedCover =
      manifest.cover ||
      files.find((f) => /^cover\.(jpg|jpeg|png|webp)$/i.test(f.relPath))?.relPath ||
      '';

    pendingZip = { files, guessedCover, totalBytes };

    document.getElementById('zip-summary-bar').innerHTML = `
      <strong>📦 ${escapeHtml(file.name)}</strong> — ${files.length} files (${formatBytes(totalBytes)})
      ${manifestFile ? ' · <span>manifest.json detected</span>' : ''}
      ${guessedCover ? ` · <span>cover: ${escapeHtml(guessedCover)}</span>` : ''}
    `;

    const fallbackId = slugFromFilename(manifest.id || file.name);
    document.getElementById('pkg-id').value = fallbackId;
    document.getElementById('pkg-title').value = manifest.title || file.name.replace(/\.zip$/i, '');
    document.getElementById('pkg-category').value = manifest.category || 'game';
    document.getElementById('pkg-icon').value = manifest.icon || '📦';
    document.getElementById('pkg-status').value = manifest.status === 'draft' ? 'draft' : 'published';
    document.getElementById('pkg-badge').value = manifest.badge || 'UPLOADED PACKAGE';
    document.getElementById('pkg-subject').value = manifest.subject || 'Interactive Module';
    document.getElementById('pkg-desc').value = manifest.description || '';
    document.getElementById('pkg-outcomes').value = Array.isArray(manifest.outcomes)
      ? manifest.outcomes.join(', ')
      : '';
    document.getElementById('pkg-entry').value = guessedEntry;
    document.getElementById('inp-custom-cover').value = '';
    document.getElementById('zip-meta-form').classList.remove('hidden');
  } catch (err) {
    console.error(err);
    showToast(`Failed to read ZIP: ${err.message}`, true);
  }
}

const dropzone = document.getElementById('zip-dropzone');
const zipInput = document.getElementById('inp-zip-file');
dropzone.addEventListener('click', () => zipInput.click());
dropzone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    zipInput.click();
  }
});
zipInput.addEventListener('change', () => {
  if (zipInput.files?.[0]) void handleZipFile(zipInput.files[0]);
});
['dragenter', 'dragover'].forEach((ev) => {
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
});
['dragleave', 'drop'].forEach((ev) => {
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
  });
});
dropzone.addEventListener('drop', (e) => {
  const f = e.dataTransfer?.files?.[0];
  if (f) void handleZipFile(f);
});

document.getElementById('btn-cancel-zip').addEventListener('click', () => {
  pendingZip = null;
  zipInput.value = '';
  document.getElementById('zip-meta-form').classList.add('hidden');
  document.getElementById('upload-progress-wrap').classList.add('hidden');
});

async function uploadPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      await fn(items[i], i);
    }
  });
  await Promise.all(workers);
}

document.getElementById('zip-meta-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!pendingZip) return;

  const pkgId = slugFromFilename(document.getElementById('pkg-id').value);
  const existing = allPackages.find((p) => p.id === pkgId);
  const version = existing ? (Number(existing.version) || 1) + 1 : 1;

  const uploadBtn = document.getElementById('btn-upload-zip');
  const progWrap = document.getElementById('upload-progress-wrap');
  const progText = document.getElementById('upload-progress-text');
  const progFill = document.getElementById('upload-progress-fill');

  uploadBtn.disabled = true;
  progWrap.classList.remove('hidden');
  progFill.style.width = '0%';

  try {
    const filesToUpload = [...pendingZip.files];
    let coverRel = pendingZip.guessedCover;
    const customCoverFile = document.getElementById('inp-custom-cover').files?.[0];
    if (customCoverFile) {
      const ext = (customCoverFile.name.split('.').pop() || 'jpg').toLowerCase();
      coverRel = `cover.${ext}`;
      const coverBytes = new Uint8Array(await customCoverFile.arrayBuffer());
      filesToUpload.push({ relPath: coverRel, bytes: coverBytes });
    }

    let uploaded = 0;
    const total = filesToUpload.length;
    await uploadPool(filesToUpload, 6, async (f) => {
      const qs = new URLSearchParams({
        action: 'file',
        pkgId,
        version: String(version),
        path: f.relPath
      });
      const res = await fetch(`/api/packages?${qs.toString()}`, {
        method: 'POST',
        body: f.bytes
      });
      if (handleAuthFailure(res)) throw new Error('Session expired');
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || `Failed uploading ${f.relPath}`);
      }
      uploaded += 1;
      const pct = Math.round((uploaded / total) * 100);
      progFill.style.width = `${pct}%`;
      progText.textContent = `Uploading files to private storage: ${uploaded}/${total} (${pct}%)`;
    });

    progText.textContent = 'Committing package manifest...';
    const outcomes = document
      .getElementById('pkg-outcomes')
      .value.split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const cat = document.getElementById('pkg-category').value;
    const commitRes = await fetch('/api/packages?action=commit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: pkgId,
        title: document.getElementById('pkg-title').value.trim(),
        shortTitle: document.getElementById('pkg-title').value.trim().slice(0, 32),
        icon: document.getElementById('pkg-icon').value.trim() || '📦',
        category: cat,
        categories: [cat],
        status: document.getElementById('pkg-status').value,
        badge: document.getElementById('pkg-badge').value.trim() || 'UPLOADED PACKAGE',
        subject: document.getElementById('pkg-subject').value.trim() || 'Interactive Module',
        description: document.getElementById('pkg-desc').value.trim(),
        outcomes,
        cta: 'Launch Module →',
        entry: document.getElementById('pkg-entry').value.trim() || 'index.html',
        cover: coverRel,
        version,
        fileCount: total,
        totalBytes: filesToUpload.reduce((s, f) => s + f.bytes.byteLength, 0)
      })
    });
    if (handleAuthFailure(commitRes)) return;
    if (!commitRes.ok) {
      const d = await commitRes.json().catch(() => ({}));
      throw new Error(d.error || 'Failed committing manifest');
    }

    pendingZip = null;
    zipInput.value = '';
    document.getElementById('zip-meta-form').classList.add('hidden');
    progWrap.classList.add('hidden');
    showToast(`✅ Published "${pkgId}" (v${version}) live from private storage!`);
    await refreshAll();
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Upload failed.', true);
  } finally {
    uploadBtn.disabled = false;
  }
});

// ---------------- ENCRYPTED LINKS ----------------
function renderInvites() {
  const listEl = document.getElementById('invites-list');
  const selectEl = document.getElementById('sel-invite-filter');

  const prevVal = selectEl.value || 'ALL';
  selectEl.innerHTML = [
    `<option value="ALL">All Links</option>`,
    `<option value="DIRECT">Direct Plays</option>`,
    ...allInvites.map((inv) => {
      const meta = findPkgMeta(inv.pkgId || inv.gameId);
      return `<option value="${escapeHtml(inv.code)}">${escapeHtml(meta.icon || '📦')} ${escapeHtml(inv.title)} (${escapeHtml(inv.code)})</option>`;
    })
  ].join('');
  selectEl.value = [...selectEl.options].some((o) => o.value === prevVal) ? prevVal : 'ALL';

  listEl.innerHTML = allInvites
    .map((inv) => {
      const meta = findPkgMeta(inv.pkgId || inv.gameId);
      const linkUrl = buildIsolatedSessionUrl(inv);
      const isExpired = inv.expiresAt && Date.now() > new Date(inv.expiresAt).getTime();
      const expiryLabel = inv.expiresAt
        ? `${isExpired ? 'Expired ' : 'Expires '}${formatTime(inv.expiresAt)}`
        : 'No Expiry';
      const waText = encodeURIComponent(`Open "${inv.title}": ${linkUrl}`);
      const canDelete = inv.code !== 'SEED2026';

      return `
        <div class="invite-item">
          <div class="invite-item-top">
            <span class="invite-title">${escapeHtml(inv.title)}</span>
            <div class="invite-top-tags">
              <span class="invite-code-tag">${escapeHtml(inv.code)}</span>
              ${
                canDelete
                  ? `<button type="button" class="del-invite-btn" data-del-invite="${escapeHtml(inv.code)}" title="Revoke encrypted link">Revoke</button>`
                  : ''
              }
            </div>
          </div>
          <div class="invite-game-row">
            <span class="game-pill-badge">${escapeHtml(meta.icon || '📦')} ${escapeHtml(meta.title)}</span>
            <span class="game-pill-badge sm enc-pill">🔐 AES-256-GCM (${(inv.encryptedToken || '').length} chars)</span>
            <span class="game-pill-badge sm ${isExpired ? 'exp-pill' : 'ok-pill'}">${escapeHtml(expiryLabel)}</span>
          </div>
          <div class="invite-url-box">${escapeHtml(linkUrl)}</div>
          <div class="invite-actions">
            <span class="invite-plays">👥 ${inv.playsCount || 0} submission(s) · URL auto-hides to <code>/session</code></span>
            <div class="invite-btns">
              <button type="button" class="mini-action-btn primary" data-copy-url="${escapeHtml(linkUrl)}">📋 Copy Encrypted Link</button>
              <a class="mini-action-btn" href="https://wa.me/?text=${waText}" target="_blank" rel="noopener">💬 Share</a>
              <a class="mini-action-btn" href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener">▶️ Open Demo</a>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('[data-copy-url]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const url = btn.dataset.copyUrl;
      await navigator.clipboard.writeText(url).catch(() => {});
      showToast('✓ Long encrypted demo link copied to clipboard!');
    });
  });

  listEl.querySelectorAll('[data-del-invite]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.dataset.delInvite;
      await deleteInviteLink(code);
      if (activeInviteFilter === code) activeInviteFilter = 'ALL';
      showToast(`Revoked encrypted link: ${code}`);
      await refreshAll();
    });
  });
}

document.getElementById('create-invite-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const gameId = document.getElementById('sel-invite-game').value;
  const title = document.getElementById('inp-invite-title').value.trim();
  const code = document.getElementById('inp-invite-code').value.trim();
  const expiresInMinutes = Number(document.getElementById('sel-invite-expiry').value) || 0;
  try {
    const invite = await createInviteLink({ title, code, gameId, expiresInMinutes });
    document.getElementById('inp-invite-title').value = '';
    document.getElementById('inp-invite-code').value = '';
    const url = buildIsolatedSessionUrl(invite);
    await navigator.clipboard.writeText(url).catch(() => {});
    showToast(`✓ Generated & copied AES-256-GCM link (${invite.code})!`);
    await refreshAll();
  } catch (err) {
    showToast(err.message || 'Could not generate encrypted link.', true);
  }
});

// ---------------- LEADERBOARD ----------------
function getFilteredEntries() {
  const q = searchQuery.trim().toLowerCase();
  return allEntries.filter((e) => {
    if (activeGameFilter !== 'ALL' && String(e.gameId || '').toLowerCase() !== activeGameFilter.toLowerCase()) {
      return false;
    }
    if (activeInviteFilter !== 'ALL' && String(e.inviteCode || 'DIRECT').toUpperCase() !== activeInviteFilter) {
      return false;
    }
    if (!q) return true;
    const meta = findPkgMeta(e.gameId);
    return (
      String(e.name || '').toLowerCase().includes(q) ||
      String(e.inviteCode || '').toLowerCase().includes(q) ||
      meta.title.toLowerCase().includes(q)
    );
  });
}

function renderTable() {
  const tbody = document.getElementById('lb-tbody');
  const filtered = getFilteredEntries();
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="empty-cell">No player scores submitted yet for this filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((row, idx) => {
      const rank = idx + 1;
      const rankCls = rank === 1 ? 'r1' : rank === 2 ? 'r2' : rank === 3 ? 'r3' : '';
      const medal = rank === 1 ? '🥇 ' : rank === 2 ? '🥈 ' : rank === 3 ? '🥉 ' : '#';
      const meta = findPkgMeta(row.gameId);
      const profitVal = Number(row.netProfit || 0);
      const profitStr = profitVal ? `${profitVal >= 0 ? '+' : '−'}₹${Math.abs(profitVal).toLocaleString('en-IN')}` : '—';
      return `
        <tr>
          <td><span class="rank-badge ${rankCls}">${medal}${rank}</span></td>
          <td><strong>${escapeHtml(row.name)}</strong></td>
          <td><span class="game-pill-badge sm">${escapeHtml(meta.icon || '📦')} ${escapeHtml(meta.shortTitle || meta.title)}</span></td>
          <td class="score-cell">${Number(row.score || 0).toLocaleString('en-IN')} pts</td>
          <td>${row.accuracyPct ?? 0}%</td>
          <td>${profitStr}</td>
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
document.getElementById('btn-refresh-pkgs').addEventListener('click', () => void refreshAll());
document.getElementById('btn-refresh-lb').addEventListener('click', () => void refreshAll());

document.getElementById('btn-export-csv').addEventListener('click', () => {
  const rows = getFilteredEntries();
  const header = ['Rank', 'Name', 'Package', 'Score', 'AccuracyPct', 'Profit', 'LinkCode', 'Submitted'];
  const csv = [
    header.join(','),
    ...rows.map((r, i) =>
      [
        i + 1,
        `"${String(r.name || '').replace(/"/g, '""')}"`,
        `"${String(r.gameId || '')}"`,
        r.score || 0,
        r.accuracyPct || 0,
        r.netProfit || 0,
        r.inviteCode || 'DIRECT',
        `"${r.createdAt || ''}"`
      ].join(',')
    )
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `leaderboard-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
});

// ---------------- REFRESH ALL ----------------
async function refreshAll() {
  try {
    const pkgRes = await fetch('/api/packages?includeDrafts=1', { cache: 'no-store' });
    if (handleAuthFailure(pkgRes)) return;
    const pkgData = await pkgRes.json();
    allPackages = Array.isArray(pkgData.packages) ? pkgData.packages : [];

    const pill = document.getElementById('storage-pill');
    pill.textContent =
      pkgData.storageMode === 'vercel-blob-private'
        ? '☁️ Private Vercel Blob'
        : '💾 Local Package Store';

    const [lbData, invites] = await Promise.all([fetchLeaderboard(''), fetchInvites()]);
    allEntries = lbData.entries || [];
    allInvites = invites || [];

    renderPackageSelects();
    renderPackagesGrid();
    renderInvites();
    renderTable();
    updateKpis();
  } catch (err) {
    console.error(err);
    showToast('Failed loading admin data.', true);
  }
}

void refreshAll();
