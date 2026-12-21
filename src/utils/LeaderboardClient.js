const LOCAL_DB_KEY = 'exp_learning_local_db_v3';

export const PLAYER_ARENA_HOST = 'play-challenge-arena.vercel.app';
export const PLAYER_ARENA_ORIGIN = `https://${PLAYER_ARENA_HOST}`;

export const GAME_CATALOG = {
  'eyewear-entrepreneur': {
    id: 'eyewear-entrepreneur',
    title: 'Optic Emporium — Eyewear Game',
    shortTitle: 'Optic Emporium',
    icon: '🎮',
    path: '/games/eyewear-entrepreneur.html'
  },
  'little-botanist-garden': {
    id: 'little-botanist-garden',
    title: 'Little Botanist Garden — From Seed to Plant',
    shortTitle: 'Little Botanist',
    icon: '🌻',
    path: '/games/little-botanist-garden.html'
  },
  'real-botany-lab': {
    id: 'real-botany-lab',
    title: 'Real Botanist Lab — Photo Plant Cycle & Counter (1–30)',
    shortTitle: 'Real Botanist Lab',
    icon: '📸',
    path: '/games/real-botany-lab.html'
  },
  'petal-market': {
    id: 'petal-market',
    title: 'Petal Market — Flower Shop Maths & Counting',
    shortTitle: 'Petal Market',
    icon: '🌸',
    path: '/games/petal-market.html'
  },
  'smart-food-shopper': {
    id: 'smart-food-shopper',
    title: 'The Smart Food Shopper — Supermarket Adventure',
    shortTitle: 'Smart Food Shopper',
    icon: '🛒',
    path: '/games/smart-food-shopper.html'
  },
  'hydro-power-game': {
    id: 'hydro-power-game',
    title: 'Hydro Power Quest — Water to Electricity (3D)',
    shortTitle: 'Hydro Power 3D',
    icon: '💧',
    path: '/games/hydro-power-game.html'
  },
  'eye-explorer': {
    id: 'eye-explorer',
    title: '3D Human Eye Explorer',
    shortTitle: '3D Eye Explorer',
    icon: '👁️',
    path: '/sims/eye-explorer.html'
  },
  'plant-explorer': {
    id: 'plant-explorer',
    title: 'Plant Explorer 3D — Interactive Plant Model',
    shortTitle: 'Plant Explorer 3D',
    icon: '🌱',
    path: '/sims/plant-explorer.html'
  },
  'digestive-explorer': {
    id: 'digestive-explorer',
    title: '3D Human Digestive System — Interactive Anatomy',
    shortTitle: '3D Digestive System',
    icon: '🧬',
    path: '/sims/digestive-explorer.html'
  },
  'digestive-process': {
    id: 'digestive-process',
    title: '3D Digestion System Complete Process',
    shortTitle: '3D Digestion Process',
    icon: '🧬',
    path: '/sims/digestive-process.html'
  },
  'digestive-skeleton': {
    id: 'digestive-skeleton',
    title: '3D Digestive System & Skeleton — Full Atlas',
    shortTitle: '3D Digestion + Bones',
    icon: '🦴',
    path: '/sims/digestive-skeleton.html'
  },
  'digestive-body': {
    id: 'digestive-body',
    title: '3D Human Body & Digestion — Full Silhouette',
    shortTitle: '3D Human Body',
    icon: '🧍',
    path: '/sims/digestive-body.html'
  },
  'unit-economics': {
    id: 'unit-economics',
    title: 'Unit Economics & Break-Even Lab',
    shortTitle: 'Unit Economics Lab',
    icon: '📊',
    path: '/sims/unit-economics.html'
  }
};

export function resolveGameMeta(gameId) {
  const key = String(gameId || '').trim().toLowerCase();
  return GAME_CATALOG[key] || GAME_CATALOG['eyewear-entrepreneur'];
}

function readClientLockCookie() {
  try {
    const rawCookie = document.cookie || '';
    const match = rawCookie
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith('exp_locked_client='));
    if (!match) return null;
    const decoded = decodeURIComponent(match.slice('exp_locked_client='.length));
    const [code, gameId, sessionToken] = decoded.split('|');
    if (!code) return null;
    return { code, gameId, sessionToken };
  } catch {
    return null;
  }
}

export function isLockedPlayerSession() {
  const host = window.location.hostname.toLowerCase();
  if (host === PLAYER_ARENA_HOST) return true;
  if (
    window.location.pathname.startsWith('/s/') ||
    window.location.pathname.startsWith('/v/') ||
    window.location.pathname === '/session' ||
    window.location.pathname === '/session/'
  ) {
    return true;
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('locked') === '1') return true;
  return Boolean(readClientLockCookie());
}

export function buildIsolatedSessionUrl(invite) {
  const host = window.location.hostname.toLowerCase();
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const origin = isLocal ? window.location.origin : PLAYER_ARENA_ORIGIN;
  if (invite?.encryptedToken) {
    return `${origin}/v/${encodeURIComponent(invite.encryptedToken)}`;
  }
  const tokenOrCode = invite?.sessionToken || invite?.code || 'SEED2026';
  return `${origin}/s/${encodeURIComponent(tokenOrCode)}`;
}

const DEFAULT_INVITES = [
  {
    code: 'SEED2026',
    sessionToken: 'seed2026play',
    title: 'Seedstone Optics & Entrepreneurship Challenge',
    gameId: 'eyewear-entrepreneur',
    gameTitle: GAME_CATALOG['eyewear-entrepreneur'].title,
    gameShortTitle: GAME_CATALOG['eyewear-entrepreneur'].shortTitle,
    gameIcon: GAME_CATALOG['eyewear-entrepreneur'].icon,
    gamePath: GAME_CATALOG['eyewear-entrepreneur'].path,
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];

function readLocalDb() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) return { invites: [...DEFAULT_INVITES], entries: [] };
    const parsed = JSON.parse(raw);
    return {
      invites:
        Array.isArray(parsed.invites) && parsed.invites.length
          ? parsed.invites
          : [...DEFAULT_INVITES],
      entries: Array.isArray(parsed.entries) ? parsed.entries : []
    };
  } catch {
    return { invites: [...DEFAULT_INVITES], entries: [] };
  }
}

function writeLocalDb(db) {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
}

async function tryJsonFetch(url, options) {
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      ...options
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return null;
    }
    const data = await res.json();
    return { res, data };
  } catch {
    return null;
  }
}

export function getActiveInviteCode() {
  const lockInfo = readClientLockCookie();
  if (lockInfo?.code) {
    return lockInfo.code.trim().toUpperCase();
  }

  const params = new URLSearchParams(window.location.search);
  const code = (params.get('invite') || params.get('session') || '').trim().toUpperCase();
  if (code) {
    return code;
  }

  if (window.location.pathname.startsWith('/s/')) {
    const seg = window.location.pathname.slice(3).split('/')[0].trim();
    if (seg) return seg.toUpperCase();
  }

  return '';
}

export async function fetchLeaderboard(inviteCode = '', gameId = '') {
  const params = new URLSearchParams();
  if (inviteCode) params.set('invite', inviteCode);
  if (gameId && gameId !== 'ALL') params.set('game', gameId);
  const qs = params.toString() ? `?${params.toString()}` : '';

  const apiRes = await tryJsonFetch(`/api/leaderboard${qs}`);
  if (apiRes) {
    if (!apiRes.res.ok || !apiRes.data.ok) {
      throw new Error(apiRes.data.error || 'Unable to load leaderboard');
    }
    return apiRes.data;
  }

  const db = readLocalDb();
  const filter = inviteCode.trim().toUpperCase();
  const gFilter = gameId.trim().toLowerCase();
  const sorted = [...db.entries].sort(
    (a, b) => b.score - a.score || (b.netProfit || 0) - (a.netProfit || 0)
  );
  const filtered = sorted.filter((e) => {
    if (filter && filter !== 'ALL' && (e.inviteCode || 'DIRECT').toUpperCase() !== filter) {
      return false;
    }
    if (
      gFilter &&
      gFilter !== 'all' &&
      (e.gameId || 'eyewear-entrepreneur').toLowerCase() !== gFilter
    ) {
      return false;
    }
    return true;
  });
  const ranked = filtered.map((e, i) => ({ ...e, rank: i + 1 }));
  const totalPlayers = ranked.length;
  return {
    ok: true,
    entries: ranked,
    invites: db.invites,
    games: Object.values(GAME_CATALOG),
    stats: {
      totalPlayers,
      highestScore: totalPlayers > 0 ? ranked[0].score : 0,
      avgScore:
        totalPlayers > 0
          ? Math.round(ranked.reduce((s, e) => s + e.score, 0) / totalPlayers)
          : 0,
      activeLinks: db.invites.length
    }
  };
}

export async function submitPlayerScore(payload) {
  const apiRes = await tryJsonFetch('/api/leaderboard', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (apiRes) {
    if (!apiRes.res.ok || !apiRes.data.ok) {
      throw new Error(apiRes.data.error || 'Could not submit score');
    }
    const db = readLocalDb();
    const idx = db.entries.findIndex((e) => e.id === apiRes.data.entry?.id);
    if (idx >= 0) db.entries[idx] = apiRes.data.entry;
    else db.entries.push(apiRes.data.entry);
    writeLocalDb(db);
    return apiRes.data;
  }

  const db = readLocalDb();
  const meta = resolveGameMeta(payload.gameId);
  const reqId = String(payload.entryId || '').trim();
  const safeId = /^plr_[a-zA-Z0-9_-]{8,40}$/.test(reqId)
    ? reqId
    : `plr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const entry = {
    id: safeId,
    name: String(payload.name || '').trim(),
    phone: String(payload.phone || '').replace(/\D/g, '').slice(-10),
    gameId: meta.id,
    gameTitle: meta.shortTitle,
    gameIcon: meta.icon,
    score: Math.max(0, Math.round(Number(payload.score) || 0)),
    accuracyPct: Math.round(Number(payload.accuracyPct) || 0),
    reputationPct: Math.round(Number(payload.reputationPct) || 0),
    netProfit: Math.round(Number(payload.netProfit) || 0),
    customersServed: Math.round(Number(payload.customersServed) || 0),
    level: Math.round(Number(payload.level) || 1),
    inviteCode: String(payload.inviteCode || 'DIRECT').trim().toUpperCase() || 'DIRECT',
    createdAt: new Date().toISOString()
  };
  const existingIdx = db.entries.findIndex((e) => e.id === entry.id);
  if (existingIdx >= 0) db.entries[existingIdx] = entry;
  else db.entries.push(entry);
  writeLocalDb(db);

  const sameGame = db.entries.filter((e) => (e.gameId || 'eyewear-entrepreneur') === meta.id);
  const sorted = [...sameGame].sort(
    (a, b) => b.score - a.score || (b.netProfit || 0) - (a.netProfit || 0)
  );
  const rank = Math.max(1, sorted.findIndex((e) => e.id === entry.id) + 1);
  return {
    ok: true,
    entry: { ...entry, rank },
    rank,
    totalPlayers: sorted.length,
    topEntries: sorted.slice(0, 10).map((e, i) => ({
      id: e.id,
      name: e.name,
      score: e.score,
      rank: i + 1
    }))
  };
}

export async function fetchInvites() {
  const apiRes = await tryJsonFetch('/api/invites');
  if (apiRes) {
    if (!apiRes.res.ok || !apiRes.data.ok) {
      throw new Error(apiRes.data.error || 'Unable to load invite links');
    }
    return apiRes.data.invites || [];
  }

  const db = readLocalDb();
  const counts = {};
  db.entries.forEach((e) => {
    const c = e.inviteCode || 'DIRECT';
    counts[c] = (counts[c] || 0) + 1;
  });
  return db.invites.map((inv) => ({ ...inv, playsCount: counts[inv.code] || 0 }));
}

export async function createInviteLink({
  title,
  code,
  gameId = 'eyewear-entrepreneur',
  expiresInMinutes = 0
}) {
  const apiRes = await tryJsonFetch('/api/invites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, code, gameId, expiresInMinutes })
  });

  if (apiRes) {
    if (!apiRes.res.ok || !apiRes.data.ok) {
      throw new Error(apiRes.data.error || 'Unable to create invite link');
    }
    return apiRes.data.invite;
  }

  const db = readLocalDb();
  const meta = resolveGameMeta(gameId);
  const cleanCode =
    String(code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '') ||
    `SEED-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

  const randomToken = `${Math.random().toString(36).slice(2, 8)}${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  const invite = {
    code: cleanCode,
    sessionToken: randomToken,
    title: String(title || 'Student Challenge Batch').trim().slice(0, 80),
    gameId: meta.id,
    gameTitle: meta.title,
    gameShortTitle: meta.shortTitle,
    gameIcon: meta.icon,
    gamePath: meta.path,
    createdAt: new Date().toISOString()
  };

  const existingIdx = db.invites.findIndex((i) => i.code === cleanCode);
  if (existingIdx >= 0) {
    invite.sessionToken = db.invites[existingIdx].sessionToken || randomToken;
    db.invites[existingIdx] = invite;
  } else {
    db.invites.unshift(invite);
  }
  writeLocalDb(db);
  return invite;
}

export async function deleteInviteLink(code) {
  const apiRes = await tryJsonFetch(`/api/invites?code=${encodeURIComponent(code)}`, {
    method: 'DELETE'
  });
  const db = readLocalDb();
  db.invites = db.invites.filter((i) => i.code !== code);
  writeLocalDb(db);
  if (apiRes && (!apiRes.res.ok || !apiRes.data.ok)) {
    throw new Error(apiRes.data.error || 'Unable to delete invite link');
  }
  return { ok: true };
}

export async function deleteLeaderboardEntry(id) {
  const apiRes = await tryJsonFetch(`/api/leaderboard?id=${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
  const db = readLocalDb();
  db.entries = id === 'ALL' ? [] : db.entries.filter((e) => e.id !== id);
  writeLocalDb(db);
  if (apiRes && (!apiRes.res.ok || !apiRes.data.ok)) {
    throw new Error(apiRes.data.error || 'Unable to delete entry');
  }
  return { ok: true };
}
