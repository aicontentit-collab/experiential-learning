import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'leaderboard.json');

const DEFAULT_DB = {
  invites: [
    {
      code: 'SEED2026',
      title: 'Seedstone Optics & Entrepreneurship Challenge',
      createdAt: new Date().toISOString()
    }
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
    return {
      invites: Array.isArray(parsed.invites) && parsed.invites.length > 0 ? parsed.invites : DEFAULT_DB.invites,
      entries: Array.isArray(parsed.entries) ? parsed.entries : []
    };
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
          return sendJson(res, 200, { ok: true, invites });
        }

        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          const title = String(body.title || '').trim() || 'Student Challenge Batch';
          const customCode = String(body.code || '')
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9-]/g, '');
          const code =
            customCode ||
            `SEED-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

          const existing = db.invites.find((i) => i.code === code);
          if (existing) {
            return sendJson(res, 200, { ok: true, invite: existing });
          }

          const invite = {
            code,
            title: title.slice(0, 80),
            createdAt: new Date().toISOString()
          };
          db.invites.unshift(invite);
          writeDb(db);
          return sendJson(res, 201, { ok: true, invite });
        }
      }

      if (pathname === '/api/leaderboard') {
        if (req.method === 'GET') {
          const inviteFilter = (parsedUrl.searchParams.get('invite') || '').trim().toUpperCase();
          const sorted = [...db.entries].sort(
            (a, b) => b.score - a.score || (b.netProfit || 0) - (a.netProfit || 0)
          );
          const filtered =
            inviteFilter && inviteFilter !== 'ALL'
              ? sorted.filter((e) => (e.inviteCode || 'DIRECT').toUpperCase() === inviteFilter)
              : sorted;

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
            inviteInfo,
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
          const phone = sanitizePhone(body.phone);

          if (name.length < 2) {
            return sendJson(res, 400, { ok: false, error: 'Please enter your full name (at least 2 characters).' });
          }
          if (!/^\d{10}$/.test(phone)) {
            return sendJson(res, 400, { ok: false, error: 'Please enter a valid 10-digit mobile number.' });
          }

          const entry = {
            id: `plr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name,
            phone,
            score: Math.max(0, Math.round(Number(body.score) || 0)),
            accuracyPct: Math.max(0, Math.min(100, Math.round(Number(body.accuracyPct) || 0))),
            reputationPct: Math.max(0, Math.min(100, Math.round(Number(body.reputationPct) || 0))),
            netProfit: Math.round(Number(body.netProfit) || 0),
            customersServed: Math.max(0, Math.round(Number(body.customersServed) || 0)),
            level: Math.max(1, Math.round(Number(body.level) || 1)),
            inviteCode: String(body.inviteCode || 'DIRECT').trim().toUpperCase() || 'DIRECT',
            createdAt: new Date().toISOString()
          };

          db.entries.push(entry);
          writeDb(db);

          const sorted = [...db.entries].sort(
            (a, b) => b.score - a.score || (b.netProfit || 0) - (a.netProfit || 0)
          );
          const rank = sorted.findIndex((e) => e.id === entry.id) + 1;
          const topEntries = sorted.slice(0, 10).map((e, idx) => ({ ...e, rank: idx + 1 }));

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
