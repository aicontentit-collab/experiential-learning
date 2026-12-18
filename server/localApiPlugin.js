import fs from 'fs';
import path from 'path';
import {
  buildSessionSetCookies,
  deterministicTokenForCode,
  generateSessionToken,
  renderRestrictedArenaHtml,
  verifyLockedSessionCookie
} from '../api/_sessionAuth.js';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'leaderboard.json');

const GAME_CATALOG = {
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
    title: '3D Human Digestive System — High-Contrast Atlas',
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

function resolveGameMeta(gameId) {
  const key = String(gameId || '').trim().toLowerCase();
  return GAME_CATALOG[key] || GAME_CATALOG['eyewear-entrepreneur'];
}

function normalizeInvite(inv) {
  const meta = resolveGameMeta(inv?.gameId);
  const code = String(inv?.code || 'SEED2026').trim().toUpperCase();
  const rawToken = String(inv?.sessionToken || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const sessionToken = rawToken.length >= 8 ? rawToken : deterministicTokenForCode(code);

  return {
    code,
    sessionToken,
    title: String(inv?.title || 'Seedstone Optics & Entrepreneurship Challenge').trim(),
    gameId: meta.id,
    gameTitle: inv?.gameTitle || meta.title,
    gameShortTitle: meta.shortTitle,
    gameIcon: meta.icon,
    gamePath: meta.path,
    createdAt: inv?.createdAt || '2026-01-01T00:00:00.000Z'
  };
}

function normalizeEntry(entry) {
  const meta = resolveGameMeta(entry?.gameId);
  return {
    ...entry,
    gameId: meta.id,
    gameTitle: entry?.gameTitle || meta.shortTitle,
    gameIcon: meta.icon,
    inviteCode: String(entry?.inviteCode || 'DIRECT').trim().toUpperCase() || 'DIRECT'
  };
}

const DEFAULT_DB = {
  invites: [
    normalizeInvite({
      code: 'SEED2026',
      title: 'Seedstone Optics & Entrepreneurship Challenge',
      gameId: 'eyewear-entrepreneur',
      createdAt: '2026-01-01T00:00:00.000Z'
    })
  ],
  entries: []
};

function readDb() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf8');
      return structuredClone(DEFAULT_DB);
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const invites =
      Array.isArray(parsed.invites) && parsed.invites.length > 0
        ? parsed.invites.map(normalizeInvite)
        : DEFAULT_DB.invites;
    const entries = Array.isArray(parsed.entries) ? parsed.entries.map(normalizeEntry) : [];
    return { invites, entries };
  } catch (err) {
    console.error('Failed reading local leaderboard DB:', err);
    return structuredClone(DEFAULT_DB);
  }
}

function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.end(JSON.stringify(payload));
}

function sanitizePhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function attachApiMiddleware(middlewares) {
  middlewares.use(async (req, res, next) => {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = parsedUrl.pathname;

    // 1. Local dev support for isolated /s/<tokenOrCode> session routes
    if (pathname.startsWith('/s/')) {
      const rawSeg = pathname.slice(3).split('/')[0].trim();
      const db = readDb();
      const lower = rawSeg.toLowerCase();
      const upper = rawSeg.toUpperCase();
      const invite =
        db.invites.find((i) => i.sessionToken === lower) ||
        db.invites.find((i) => i.code === upper) ||
        null;

      if (!invite) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, max-age=0');
        res.end(
          renderRestrictedArenaHtml({
            title: 'Invalid or Expired Session Link',
            message:
              'This game session link is invalid or no longer active. Please request a valid link from your organizer.'
          })
        );
        return;
      }

      const cookies = buildSessionSetCookies(invite, { isSecure: false });
      res.setHeader('Set-Cookie', cookies);
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      req.url = invite.gamePath;
      return next();
    }

    if (!pathname.startsWith('/api/')) {
      return next();
    }

    try {
      const db = readDb();

      if (pathname === '/api/invites') {
        if (req.method === 'GET') {
          const counts = {};
          db.entries.forEach((e) => {
            const c = e.inviteCode || 'DIRECT';
            counts[c] = (counts[c] || 0) + 1;
          });
          const invites = db.invites.map((inv) => ({
            ...inv,
            playsCount: counts[inv.code] || 0
          }));
          return sendJson(res, 200, {
            ok: true,
            invites,
            games: Object.values(GAME_CATALOG)
          });
        }

        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          const title = String(body.title || '').trim() || 'Student Challenge Batch';
          const gameMeta = resolveGameMeta(body.gameId);
          const customCode = String(body.code || '')
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9-]/g, '');
          const code =
            customCode ||
            `SEED-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

          const existingIdx = db.invites.findIndex((i) => i.code === code);
          const invite = normalizeInvite({
            code,
            sessionToken:
              existingIdx >= 0
                ? db.invites[existingIdx].sessionToken
                : generateSessionToken(),
            title: title.slice(0, 80),
            gameId: gameMeta.id,
            createdAt: new Date().toISOString()
          });

          if (existingIdx >= 0) {
            db.invites[existingIdx] = invite;
          } else {
            db.invites.unshift(invite);
          }
          writeDb(db);
          return sendJson(res, 201, { ok: true, invite });
        }

        if (req.method === 'DELETE') {
          const code = (parsedUrl.searchParams.get('code') || '').trim().toUpperCase();
          if (code && code !== 'SEED2026') {
            db.invites = db.invites.filter((i) => i.code !== code);
            writeDb(db);
          }
          return sendJson(res, 200, { ok: true });
        }
      }

      if (pathname === '/api/leaderboard') {
        if (req.method === 'GET') {
          const inviteFilter = (parsedUrl.searchParams.get('invite') || '').trim().toUpperCase();
          const gameFilter = (parsedUrl.searchParams.get('game') || '').trim().toLowerCase();

          const sorted = [...db.entries].sort(
            (a, b) => b.score - a.score || (b.netProfit || 0) - (a.netProfit || 0)
          );
          const filtered = sorted.filter((e) => {
            if (inviteFilter && inviteFilter !== 'ALL') {
              if ((e.inviteCode || 'DIRECT').toUpperCase() !== inviteFilter) return false;
            }
            if (gameFilter && gameFilter !== 'all') {
              if ((e.gameId || 'eyewear-entrepreneur').toLowerCase() !== gameFilter) return false;
            }
            return true;
          });

          const ranked = filtered.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
          const totalPlayers = ranked.length;
          const highestScore = totalPlayers > 0 ? ranked[0].score : 0;
          const avgScore =
            totalPlayers > 0
              ? Math.round(ranked.reduce((s, e) => s + e.score, 0) / totalPlayers)
              : 0;

          const inviteInfo = inviteFilter
            ? db.invites.find((i) => i.code.toUpperCase() === inviteFilter) || null
            : null;

          return sendJson(res, 200, {
            ok: true,
            entries: ranked,
            invites: db.invites,
            games: Object.values(GAME_CATALOG),
            inviteInfo,
            storageMode: 'local-file',
            stats: {
              totalPlayers,
              highestScore,
              avgScore,
              activeLinks: db.invites.length
            }
          });
        }

        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          const name = String(body.name || '').trim().slice(0, 60);
          const phone = body.phone ? sanitizePhone(body.phone) : '';

          if (name.length < 2) {
            return sendJson(res, 400, {
              ok: false,
              error: 'Please enter your full name (at least 2 characters).'
            });
          }

          const verifiedSession = verifyLockedSessionCookie(req.headers.cookie);
          const referer = req.headers.referer || '';
          const fromLockedPath = referer.includes('/s/');

          const inviteCode =
            fromLockedPath && verifiedSession?.code
              ? verifiedSession.code
              : String(body.inviteCode || 'DIRECT').trim().toUpperCase() || 'DIRECT';

          let resolvedGame =
            fromLockedPath && verifiedSession?.gameId
              ? resolveGameMeta(verifiedSession.gameId)
              : resolveGameMeta(body.gameId);

          if (!body.gameId && !verifiedSession?.gameId && inviteCode !== 'DIRECT') {
            const matchedInvite = db.invites.find((i) => i.code === inviteCode);
            if (matchedInvite?.gameId) {
              resolvedGame = resolveGameMeta(matchedInvite.gameId);
            }
          }

          const requestedId = String(body.entryId || '').trim();
          const safeEntryId = /^plr_[a-zA-Z0-9_-]{8,40}$/.test(requestedId)
            ? requestedId
            : `plr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

          const entry = normalizeEntry({
            id: safeEntryId,
            name,
            phone,
            gameId: resolvedGame.id,
            gameTitle: resolvedGame.shortTitle,
            gameIcon: resolvedGame.icon,
            score: Math.max(0, Math.round(Number(body.score) || 0)),
            accuracyPct: Math.max(0, Math.min(100, Math.round(Number(body.accuracyPct) || 0))),
            reputationPct: Math.max(0, Math.min(100, Math.round(Number(body.reputationPct) || 0))),
            netProfit: Math.round(Number(body.netProfit) || 0),
            customersServed: Math.max(0, Math.round(Number(body.customersServed) || 0)),
            level: Math.max(1, Math.round(Number(body.level) || 1)),
            inviteCode,
            createdAt: new Date().toISOString()
          });

          const existingEntryIdx = db.entries.findIndex((e) => e.id === entry.id);
          if (existingEntryIdx >= 0) {
            db.entries[existingEntryIdx] = entry;
          } else {
            db.entries.push(entry);
          }
          writeDb(db);

          const sameGameEntries = db.entries.filter((e) => e.gameId === entry.gameId);
          const sorted = [...sameGameEntries].sort(
            (a, b) => b.score - a.score || (b.netProfit || 0) - (a.netProfit || 0)
          );
          const rank = Math.max(1, sorted.findIndex((e) => e.id === entry.id) + 1);
          const topEntries = sorted.slice(0, 10).map((e, idx) => ({
            id: e.id,
            name: e.name,
            score: e.score,
            rank: idx + 1
          }));

          return sendJson(res, 201, {
            ok: true,
            entry: { ...entry, rank },
            rank,
            totalPlayers: sorted.length,
            topEntries
          });
        }

        if (req.method === 'DELETE') {
          const id = parsedUrl.searchParams.get('id');
          if (id === 'ALL') {
            db.entries = [];
          } else if (id) {
            db.entries = db.entries.filter((e) => e.id !== id);
          }
          writeDb(db);
          return sendJson(res, 200, { ok: true });
        }
      }

      return sendJson(res, 404, { ok: false, error: 'Not found' });
    } catch (err) {
      console.error('Local API error:', err);
      return sendJson(res, 500, { ok: false, error: 'Internal server error' });
    }
  });
}

export function localLeaderboardApiPlugin() {
  return {
    name: 'local-leaderboard-api',
    configureServer(server) {
      attachApiMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachApiMiddleware(server.middlewares);
    }
  };
}
