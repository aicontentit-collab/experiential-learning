import { metric } from '@vercel/functions';
import {
  SECURITY_HEADERS,
  isPlayerArenaHost,
  verifyAdminCookie,
  verifyLockedSessionCookie
} from './_sessionAuth.js';
import {
  deleteEntryById,
  listAvailablePackages,
  listEntries,
  listInvites,
  resolvePackageOrFallback,
  sanitizePhone,
  saveEntry
} from './_store.js';

const BASE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  ...SECURITY_HEADERS
};

function requireAdmin(request, message = 'Admin sign-in required.') {
  const host = request.headers.get('host') || '';
  if (isPlayerArenaHost(host)) {
    return Response.json(
      { ok: false, error: 'Leaderboard admin view is disabled on player session domain.' },
      { status: 403, headers: BASE_HEADERS }
    );
  }
  const admin = verifyAdminCookie(request.headers.get('cookie'));
  if (!admin) {
    return Response.json({ ok: false, error: message }, { status: 401, headers: BASE_HEADERS });
  }
  return null;
}

export async function GET(request) {
  const blocked = requireAdmin(request);
  if (blocked) return blocked;

  try {
    const url = new URL(request.url);
    const inviteFilter = (url.searchParams.get('invite') || '').trim().toUpperCase();
    const gameFilter = (url.searchParams.get('game') || '').trim().toLowerCase();

    const [entries, invites, packages] = await Promise.all([
      listEntries(),
      listInvites(),
      listAvailablePackages()
    ]);

    const sorted = [...entries].sort(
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
      ? invites.find((i) => i.code.toUpperCase() === inviteFilter) || null
      : null;

    return Response.json(
      {
        ok: true,
        entries: ranked,
        invites,
        packages,
        games: packages,
        inviteInfo,
        storageMode: process.env.BLOB_READ_WRITE_TOKEN ? 'vercel-blob' : 'memory-fallback',
        stats: {
          totalPlayers,
          highestScore,
          avgScore,
          activeLinks: invites.length
        }
      },
      { headers: BASE_HEADERS }
    );
  } catch (err) {
    console.error('GET /api/leaderboard failed:', err);
    metric('leaderboard.fetch', 1, { outcome: 'error' });
    return Response.json(
      { ok: false, error: 'Failed to load leaderboard' },
      { status: 500, headers: BASE_HEADERS }
    );
  }
}

export async function POST(request) {
  try {
    const cookieHeader = request.headers.get('cookie');
    const host = request.headers.get('host') || '';
    const onPlayerHost = isPlayerArenaHost(host);
    const verifiedSession = verifyLockedSessionCookie(cookieHeader);
    const adminSession = !onPlayerHost ? verifyAdminCookie(cookieHeader) : null;

    if (!verifiedSession && !adminSession) {
      return Response.json(
        { ok: false, error: 'Active session required to submit score.' },
        { status: 403, headers: BASE_HEADERS }
      );
    }

    const body = await request.json();
    const name = String(body.name || '').trim().slice(0, 60);
    const phone = body.phone ? sanitizePhone(body.phone) : '';

    if (name.length < 2) {
      return Response.json(
        { ok: false, error: 'Please enter your full name (at least 2 characters).' },
        { status: 400, headers: BASE_HEADERS }
      );
    }

    const effectiveInviteCode = verifiedSession?.code
      ? verifiedSession.code
      : String(body.inviteCode || 'DIRECT').trim().toUpperCase() || 'DIRECT';

    const targetGameId = verifiedSession?.pkgId || verifiedSession?.gameId || body.gameId;
    let resolvedGame = await resolvePackageOrFallback(targetGameId);

    if (!targetGameId && effectiveInviteCode !== 'DIRECT') {
      const invites = await listInvites();
      const matchedInvite = invites.find((i) => i.code === effectiveInviteCode);
      if (matchedInvite?.gameId) {
        resolvedGame = await resolvePackageOrFallback(matchedInvite.gameId);
      }
    }

    const requestedId = String(body.entryId || '').trim();
    const safeEntryId = /^plr_[a-zA-Z0-9_-]{8,40}$/.test(requestedId)
      ? requestedId
      : `plr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const entry = await saveEntry({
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
      inviteCode: effectiveInviteCode,
      createdAt: new Date().toISOString()
    });

    metric('leaderboard.score_submitted', 1, {
      outcome: 'success',
      game: entry.gameId
    });

    const allEntries = await listEntries();
    const existingIdx = allEntries.findIndex((e) => e.id === entry.id);
    if (existingIdx >= 0) allEntries[existingIdx] = entry;
    else allEntries.push(entry);

    const sameGameEntries = allEntries.filter((e) => e.gameId === entry.gameId);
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

    return Response.json(
      {
        ok: true,
        entry: { ...entry, rank },
        rank,
        totalPlayers: sorted.length,
        topEntries
      },
      { status: 201, headers: BASE_HEADERS }
    );
  } catch (err) {
    console.error('POST /api/leaderboard failed:', err);
    metric('leaderboard.score_submitted', 1, { outcome: 'error' });
    return Response.json(
      { ok: false, error: 'Failed to submit score' },
      { status: 500, headers: BASE_HEADERS }
    );
  }
}

export async function DELETE(request) {
  const blocked = requireAdmin(request, 'Admin sign-in required to delete entries.');
  if (blocked) return blocked;

  try {
    const url = new URL(request.url);
    const id = url.searchParams.get('id');
    await deleteEntryById(id);
    metric('leaderboard.entry_deleted', 1, {
      outcome: 'success',
      scope: id === 'ALL' ? 'all' : 'single'
    });
    return Response.json({ ok: true }, { headers: BASE_HEADERS });
  } catch (err) {
    console.error('DELETE /api/leaderboard failed:', err);
    metric('leaderboard.entry_deleted', 1, { outcome: 'error' });
    return Response.json(
      { ok: false, error: 'Failed to delete entry' },
      { status: 500, headers: BASE_HEADERS }
    );
  }
}
