import fs from 'node:fs';
import path from 'node:path';
import {
  SECURITY_HEADERS,
  buildAdminClearCookie,
  buildAdminSetCookie,
  buildSessionSetCookies,
  checkLoginRateLimit,
  clearLoginFailures,
  decryptSessionLinkToken,
  deterministicTokenForCode,
  encryptSessionLinkPayload,
  generateLinkId,
  generateSessionToken,
  recordLoginFailure,
  renderRestrictedArenaHtml,
  verifyAdminCookie,
  verifyAdminPassword,
  verifyLockedSessionCookie
} from '../api/_sessionAuth.js';
import {
  commitPackageMeta,
  deletePackage,
  getPackageMeta,
  injectPackageRuntimeHtml,
  listPackages,
  readPackageFile,
  sanitizePkgId,
  sanitizeRelativePath,
  savePackageFile,
  updatePackageMeta
} from '../api/_packageStore.js';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'leaderboard.json');

function readRawBodyBuffer(req, maxBytes = 4.5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const buf = await readRawBodyBuffer(req, 1_500_000);
  const txt = buf.toString('utf8');
  return txt ? JSON.parse(txt) : {};
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  Object.entries({ ...SECURITY_HEADERS, ...extraHeaders }).forEach(([k, v]) => res.setHeader(k, v));
  res.end(JSON.stringify(payload));
}

function sendRestrictedHtml(res, opts, status = 403) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  Object.entries(SECURITY_HEADERS).forEach(([k, v]) => res.setHeader(k, v));
  res.end(renderRestrictedArenaHtml(opts));
}

async function resolvePkgMeta(gameId) {
  const key = String(gameId || 'eyewear-entrepreneur').trim().toLowerCase();
  const pkg = await getPackageMeta(key);
  if (pkg) {
    return {
      id: pkg.id,
      title: pkg.title,
      shortTitle: pkg.shortTitle || pkg.title,
      icon: pkg.icon || '📦',
      path: `/pkg/${pkg.id}/v${pkg.version}/`,
      version: pkg.version,
      entry: pkg.entry,
      status: pkg.status
    };
  }
  return {
    id: key,
    title: key,
    shortTitle: key,
    icon: '📦',
    path: `/pkg/${key}/v1/`,
    version: 1,
    entry: 'index.html',
    status: 'published'
  };
}

function normalizeInvite(inv) {
  const pkgId = String(inv?.pkgId || inv?.gameId || 'eyewear-entrepreneur').trim().toLowerCase();
  const code = String(inv?.code || 'SEED2026').trim().toUpperCase();
  const id = String(inv?.id || '').trim() || `lnk_${deterministicTokenForCode(code)}`;
  const rawToken = String(inv?.sessionToken || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const sessionToken = rawToken.length >= 8 ? rawToken : deterministicTokenForCode(code);
  const expiresAt = inv?.expiresAt ? String(inv.expiresAt) : null;
  const expMs = expiresAt ? new Date(expiresAt).getTime() : 0;

  let encryptedToken = String(inv?.encryptedToken || '').trim();
  if (encryptedToken.length < 48) {
    encryptedToken = encryptSessionLinkPayload({
      linkId: id,
      code,
      pkgId,
      exp: Number.isFinite(expMs) ? expMs : 0
    });
  }

  return {
    id,
    code,
    sessionToken,
    encryptedToken,
    title: String(inv?.title || 'Seedstone Optics & Entrepreneurship Challenge').trim(),
    pkgId,
    gameId: pkgId,
    gameTitle: inv?.gameTitle || pkgId,
    gameShortTitle: inv?.gameShortTitle || pkgId,
    gameIcon: inv?.gameIcon || '📦',
    gamePath: inv?.gamePath || `/pkg/${pkgId}/v1/`,
    expiresAt: expiresAt && Number.isFinite(expMs) ? new Date(expMs).toISOString() : null,
    createdAt: inv?.createdAt || '2026-01-01T00:00:00.000Z'
  };
}

const DEFAULT_DB = {
  invites: [
    normalizeInvite({
      code: 'SEED2026',
      title: 'Seedstone Optics & Entrepreneurship Challenge',
      gameId: 'eyewear-entrepreneur',
      gameTitle: 'Optic Emporium — The Eyewear Entrepreneur',
      gameShortTitle: 'Optic Emporium',
      gameIcon: '🎮',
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
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    return {
      invites:
        Array.isArray(parsed.invites) && parsed.invites.length > 0
          ? parsed.invites.map(normalizeInvite)
          : DEFAULT_DB.invites,
      entries: Array.isArray(parsed.entries) ? parsed.entries : []
    };
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function findInvite(db, raw) {
  const clean = String(raw || '').trim();
  const lower = clean.toLowerCase();
  const upper = clean.toUpperCase();
  return (
    db.invites.find((i) => i.id === clean) ||
    db.invites.find((i) => i.sessionToken === lower) ||
    db.invites.find((i) => i.code === upper) ||
    null
  );
}

async function serveLocalEntry(res, { pkg, invite, locked = true, scrubUrl = false }) {
  const fileObj = await readPackageFile(pkg.id, pkg.version, pkg.entry);
  if (!fileObj) {
    return sendRestrictedHtml(
      res,
      { title: 'Package Files Missing', message: 'Run `npm run pack` to build package files.' },
      404
    );
  }
  const html = injectPackageRuntimeHtml(fileObj.buffer.toString('utf8'), {
    pkgId: pkg.id,
    version: pkg.version,
    locked,
    scrubUrl
  });
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  Object.entries(SECURITY_HEADERS).forEach(([k, v]) => res.setHeader(k, v));
  if (invite) {
    res.setHeader('Set-Cookie', buildSessionSetCookies(invite, { isSecure: false, pkgVersion: pkg.version }));
  }
  res.end(html);
}

function attachApiMiddleware(middlewares) {
  middlewares.use(async (req, res, next) => {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = parsedUrl.pathname;
    const cookieHeader = req.headers.cookie || '';

    // Always allow shell assets and login page
    if (pathname.startsWith('/assets/') || pathname === '/favicon.ico') {
      return next();
    }

    // ---------- /api/auth ----------
    if (pathname === '/api/auth') {
      if (req.method === 'GET') {
        return sendJson(res, 200, { ok: true, authenticated: Boolean(verifyAdminCookie(cookieHeader)) });
      }
      if (req.method === 'POST') {
        const ip = req.socket?.remoteAddress || 'local';
        const lim = checkLoginRateLimit(ip);
        if (!lim.allowed) {
          return sendJson(res, 429, { ok: false, error: `Too many attempts. Wait ${lim.retryAfterSec}s.` });
        }
        try {
          const body = await readJsonBody(req);
          if (!verifyAdminPassword(body?.password)) {
            recordLoginFailure(ip);
            return sendJson(res, 401, { ok: false, error: 'Invalid admin passcode. Please try again.' });
          }
          clearLoginFailures(ip);
          res.setHeader('Set-Cookie', buildAdminSetCookie({ isSecure: false }));
          return sendJson(res, 200, { ok: true, authenticated: true });
        } catch {
          return sendJson(res, 400, { ok: false, error: 'Invalid login payload.' });
        }
      }
      if (req.method === 'DELETE') {
        res.setHeader('Set-Cookie', buildAdminClearCookie({ isSecure: false }));
        return sendJson(res, 200, { ok: true, authenticated: false });
      }
    }

    // ---------- Encrypted Links /v/<token> ----------
    if (pathname.startsWith('/v/')) {
      const rawToken = pathname.slice(3).split('/')[0].trim();
      const payload = decryptSessionLinkToken(rawToken);
      if (!payload) {
        return sendRestrictedHtml(res, {
          title: 'Invalid or Expired Encrypted Link',
          message: 'This encrypted demo link is invalid, tampered, or expired.'
        });
      }
      const db = readDb();
      const invite = findInvite(db, payload.linkId || payload.code);
      if (!invite) {
        return sendRestrictedHtml(res, {
          title: 'Session Link Revoked',
          message: 'This session link has been revoked by the administrator.'
        });
      }
      if (invite.expiresAt && Date.now() > new Date(invite.expiresAt).getTime()) {
        return sendRestrictedHtml(res, {
          title: 'Session Link Expired',
          message: 'This encrypted session link has expired.'
        });
      }
      const pkg = await getPackageMeta(payload.pkgId || invite.pkgId);
      if (!pkg) {
        return sendRestrictedHtml(res, { title: 'Module Unavailable', message: 'Package not found.' }, 404);
      }
      return serveLocalEntry(res, { pkg, invite: { ...invite, pkgId: pkg.id, gameId: pkg.id }, locked: true, scrubUrl: true });
    }

    // ---------- Legacy /s/<token> ----------
    if (pathname.startsWith('/s/')) {
      const rawSeg = pathname.slice(3).split('/')[0].trim();
      const db = readDb();
      const invite = findInvite(db, rawSeg);
      if (!invite) {
        return sendRestrictedHtml(res, { title: 'Invalid Session Link', message: 'Link not found or revoked.' }, 404);
      }
      const pkg = await getPackageMeta(invite.pkgId || invite.gameId);
      if (!pkg) {
        return sendRestrictedHtml(res, { title: 'Module Unavailable', message: 'Package not found.' }, 404);
      }
      return serveLocalEntry(res, { pkg, invite, locked: true, scrubUrl: true });
    }

    // ---------- Scrubbed /session route ----------
    if (pathname === '/session' || pathname === '/session/') {
      const session = verifyLockedSessionCookie(cookieHeader);
      if (!session) {
        return sendRestrictedHtml(res, {
          title: 'Locked Game Session Only',
          message: 'No active encrypted session found. Please open the exact link shared with you.'
        });
      }
      const db = readDb();
      const invite = findInvite(db, session.linkId || session.code);
      if (!invite || (invite.expiresAt && Date.now() > new Date(invite.expiresAt).getTime())) {
        return sendRestrictedHtml(res, {
          title: 'Session Expired or Revoked',
          message: 'Your session is no longer active.'
        });
      }
      const pkg = await getPackageMeta(session.pkgId || session.gameId);
      if (!pkg) {
        return sendRestrictedHtml(res, { title: 'Module Unavailable', message: 'Package not found.' }, 404);
      }
      return serveLocalEntry(res, { pkg, invite: null, locked: true, scrubUrl: false });
    }

    // ---------- Authenticated Private Package Route /pkg/<id>/v<ver>/* ----------
    if (pathname.startsWith('/pkg/')) {
      const match = pathname.match(/^\/pkg\/([a-z0-9-]+)\/v(\d+)\/(.*)$/i);
      if (!match) {
        res.statusCode = 400;
        res.end('Invalid package URL');
        return;
      }
      const pkgId = sanitizePkgId(match[1]);
      const ver = Math.max(1, Number(match[2]) || 1);
      const rawRel = decodeURIComponent(match[3] || '');

      const admin = verifyAdminCookie(cookieHeader);
      const player = verifyLockedSessionCookie(cookieHeader);
      const playerAllowed =
        player &&
        String(player.pkgId || player.gameId).toLowerCase() === pkgId &&
        Number(player.version || 1) === ver;

      if (!admin && !playerAllowed) {
        return sendRestrictedHtml(res, {
          title: 'Access Denied',
          message: 'Authentication or a matching encrypted session link is required to access this module.'
        });
      }

      const pkg = await getPackageMeta(pkgId);
      if (!pkg || (pkg.status === 'draft' && !admin)) {
        res.statusCode = 404;
        res.end('Package not found');
        return;
      }

      const relPath = rawRel ? sanitizeRelativePath(rawRel) : pkg.entry;
      if (!relPath) {
        res.statusCode = 400;
        res.end('Invalid path');
        return;
      }

      if (relPath === pkg.entry || (!rawRel && relPath.endsWith('.html'))) {
        return serveLocalEntry(res, {
          pkg: { ...pkg, version: ver },
          invite: null,
          locked: !admin,
          scrubUrl: false
        });
      }

      const fileObj = await readPackageFile(pkgId, ver, relPath);
      if (!fileObj) {
        res.statusCode = 404;
        res.end('File not found');
        return;
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', fileObj.contentType);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      Object.entries(SECURITY_HEADERS).forEach(([k, v]) => res.setHeader(k, v));
      res.end(fileObj.buffer);
      return;
    }

    // ---------- Protected /api/* routes ----------
    if (pathname.startsWith('/api/')) {
      const admin = verifyAdminCookie(cookieHeader);

      if (pathname === '/api/packages') {
        if (!admin) return sendJson(res, 401, { ok: false, error: 'Admin sign-in required.' });
        try {
          if (req.method === 'GET') {
            const includeDrafts = parsedUrl.searchParams.get('includeDrafts') !== '0';
            const packages = await listPackages({ includeDrafts });
            return sendJson(res, 200, { ok: true, packages, storageMode: 'local-disk' });
          }
          if (req.method === 'POST') {
            const action = parsedUrl.searchParams.get('action') || 'commit';
            if (action === 'file') {
              const pkgId = sanitizePkgId(parsedUrl.searchParams.get('pkgId'));
              const version = Math.max(1, Math.round(Number(parsedUrl.searchParams.get('version')) || 1));
              const relPath = sanitizeRelativePath(parsedUrl.searchParams.get('path'));
              if (!pkgId || !relPath) return sendJson(res, 400, { ok: false, error: 'Invalid pkgId or path' });
              const buf = await readRawBodyBuffer(req, 4.3 * 1024 * 1024);
              const saved = await savePackageFile(pkgId, version, relPath, buf);
              return sendJson(res, 201, { ok: true, file: saved });
            }
            if (action === 'commit') {
              const body = await readJsonBody(req);
              const meta = await commitPackageMeta(body);
              return sendJson(res, 201, { ok: true, package: meta });
            }
          }
          if (req.method === 'PATCH') {
            const body = await readJsonBody(req);
            const updated = await updatePackageMeta(body?.id, body);
            if (!updated) return sendJson(res, 404, { ok: false, error: 'Package not found' });
            return sendJson(res, 200, { ok: true, package: updated });
          }
          if (req.method === 'DELETE') {
            const id = sanitizePkgId(parsedUrl.searchParams.get('id'));
            if (!id) return sendJson(res, 400, { ok: false, error: 'Package ID required' });
            await deletePackage(id);
            return sendJson(res, 200, { ok: true });
          }
        } catch (err) {
          console.error('Local /api/packages error:', err);
          return sendJson(res, 500, { ok: false, error: err?.message || 'Package error' });
        }
      }

      const db = readDb();

      if (pathname === '/api/invites') {
        if (!admin) return sendJson(res, 401, { ok: false, error: 'Admin sign-in required.' });
        if (req.method === 'GET') {
          const packages = await listPackages({ includeDrafts: true });
          const counts = {};
          db.entries.forEach((e) => {
            const c = e.inviteCode || 'DIRECT';
            counts[c] = (counts[c] || 0) + 1;
          });
          const invites = db.invites.map((inv) => ({ ...inv, playsCount: counts[inv.code] || 0 }));
          return sendJson(res, 200, { ok: true, invites, packages, games: packages });
        }
        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          const title = String(body.title || '').trim() || 'Demo Session';
          const pkgMeta = await resolvePkgMeta(body.gameId || body.pkgId);
          const customCode = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
          const code = customCode || `DEMO-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
          const expiresInMinutes = Math.max(0, Number(body.expiresInMinutes) || 0);
          const expiresAt = expiresInMinutes > 0
            ? new Date(Date.now() + expiresInMinutes * 60 * 1000).toISOString()
            : null;
          const id = generateLinkId();
          const expMs = expiresAt ? new Date(expiresAt).getTime() : 0;
          const existingIdx = db.invites.findIndex((i) => i.code === code);
          const invite = normalizeInvite({
            id,
            code,
            sessionToken: existingIdx >= 0 ? db.invites[existingIdx].sessionToken : generateSessionToken(),
            encryptedToken: encryptSessionLinkPayload({ linkId: id, code, pkgId: pkgMeta.id, exp: expMs }),
            title: title.slice(0, 80),
            pkgId: pkgMeta.id,
            gameId: pkgMeta.id,
            gameTitle: pkgMeta.title,
            gameShortTitle: pkgMeta.shortTitle,
            gameIcon: pkgMeta.icon,
            gamePath: pkgMeta.path,
            expiresAt,
            createdAt: new Date().toISOString()
          });
          if (existingIdx >= 0) db.invites[existingIdx] = invite;
          else db.invites.unshift(invite);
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
        if (req.method === 'POST') {
          const player = verifyLockedSessionCookie(cookieHeader);
          if (!admin && !player) {
            return sendJson(res, 403, { ok: false, error: 'Active session required to submit score.' });
          }
          const body = await readJsonBody(req);
          const name = String(body.name || '').trim().slice(0, 60);
          if (name.length < 2) {
            return sendJson(res, 400, { ok: false, error: 'Please enter your full name.' });
          }
          const inviteCode = player?.code || String(body.inviteCode || 'DIRECT').trim().toUpperCase();
          const pkgMeta = await resolvePkgMeta(player?.pkgId || player?.gameId || body.gameId);
          const safeId = /^plr_[a-zA-Z0-9_-]{8,40}$/.test(String(body.entryId || ''))
            ? body.entryId
            : `plr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const entry = {
            id: safeId,
            name,
            phone: String(body.phone || '').replace(/\D/g, '').slice(-10),
            gameId: pkgMeta.id,
            gameTitle: pkgMeta.shortTitle,
            gameIcon: pkgMeta.icon,
            score: Math.max(0, Math.round(Number(body.score) || 0)),
            accuracyPct: Math.max(0, Math.min(100, Math.round(Number(body.accuracyPct) || 0))),
            reputationPct: Math.max(0, Math.min(100, Math.round(Number(body.reputationPct) || 0))),
            netProfit: Math.round(Number(body.netProfit) || 0),
            customersServed: Math.max(0, Math.round(Number(body.customersServed) || 0)),
            level: Math.max(1, Math.round(Number(body.level) || 1)),
            inviteCode,
            createdAt: new Date().toISOString()
          };
          const idx = db.entries.findIndex((e) => e.id === entry.id);
          if (idx >= 0) db.entries[idx] = entry;
          else db.entries.push(entry);
          writeDb(db);
          return sendJson(res, 201, { ok: true, entry, rank: 1, totalPlayers: db.entries.length, topEntries: [] });
        }

        if (!admin) return sendJson(res, 401, { ok: false, error: 'Admin sign-in required.' });

        if (req.method === 'GET') {
          const packages = await listPackages({ includeDrafts: true });
          const sorted = [...db.entries].sort((a, b) => b.score - a.score);
          return sendJson(res, 200, {
            ok: true,
            entries: sorted.map((e, i) => ({ ...e, rank: i + 1 })),
            invites: db.invites,
            packages,
            games: packages,
            storageMode: 'local-file',
            stats: {
              totalPlayers: sorted.length,
              highestScore: sorted.length ? sorted[0].score : 0,
              avgScore: sorted.length ? Math.round(sorted.reduce((s, e) => s + e.score, 0) / sorted.length) : 0,
              activeLinks: db.invites.length
            }
          });
        }
        if (req.method === 'DELETE') {
          const id = parsedUrl.searchParams.get('id');
          if (id === 'ALL') db.entries = [];
          else if (id) db.entries = db.entries.filter((e) => e.id !== id);
          writeDb(db);
          return sendJson(res, 200, { ok: true });
        }
      }

      return sendJson(res, 404, { ok: false, error: 'Not found' });
    }

    // ---------- Login page allowed without auth ----------
    if (pathname === '/login' || pathname === '/login/') {
      req.url = '/login.html';
      return next();
    }
    if (pathname === '/login.html') {
      return next();
    }

    // ---------- Protect all other HTML routes (/, /index.html, /admin, /admin.html) ----------
    if (!pathname.startsWith('/@') && !pathname.startsWith('/src/') && !pathname.startsWith('/node_modules/')) {
      const admin = verifyAdminCookie(cookieHeader);
      if (!admin) {
        res.statusCode = 302;
        res.setHeader('Location', `/login.html?next=${encodeURIComponent(pathname)}`);
        res.end();
        return;
      }
      if (pathname === '/admin' || pathname === '/admin/') {
        req.url = '/admin.html';
      }
    }

    return next();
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
