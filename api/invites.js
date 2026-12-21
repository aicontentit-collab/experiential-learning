import { metric } from '@vercel/functions';
import {
  SECURITY_HEADERS,
  isPlayerArenaHost,
  verifyAdminCookie
} from './_sessionAuth.js';
import {
  createFreshInviteObject,
  deleteInviteByCode,
  listAvailablePackages,
  listEntries,
  listInvites,
  resolvePackageOrFallback,
  saveInvite
} from './_store.js';

const BASE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  ...SECURITY_HEADERS
};

function requireAdmin(request) {
  const host = request.headers.get('host') || '';
  if (isPlayerArenaHost(host)) {
    return Response.json(
      { ok: false, error: 'Invite administration is disabled on player session domain.' },
      { status: 403, headers: BASE_HEADERS }
    );
  }
  const admin = verifyAdminCookie(request.headers.get('cookie'));
  if (!admin) {
    return Response.json(
      { ok: false, error: 'Admin sign-in required.' },
      { status: 401, headers: BASE_HEADERS }
    );
  }
  return null;
}

export async function GET(request) {
  const blocked = requireAdmin(request);
  if (blocked) return blocked;

  try {
    const [invitesList, entriesList, packages] = await Promise.all([
      listInvites(),
      listEntries(),
      listAvailablePackages()
    ]);
    const counts = {};
    entriesList.forEach((e) => {
      const c = e.inviteCode || 'DIRECT';
      counts[c] = (counts[c] || 0) + 1;
    });
    const invites = invitesList.map((inv) => ({
      ...inv,
      playsCount: counts[inv.code] || 0
    }));
    return Response.json(
      {
        ok: true,
        invites,
        packages,
        games: packages
      },
      { headers: BASE_HEADERS }
    );
  } catch (err) {
    console.error('GET /api/invites failed:', err);
    return Response.json(
      { ok: false, error: 'Failed to load invites' },
      { status: 500, headers: BASE_HEADERS }
    );
  }
}

export async function POST(request) {
  const blocked = requireAdmin(request);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const title = String(body.title || '').trim() || 'Student Challenge Batch';
    const pkgMeta = await resolvePackageOrFallback(body.gameId || body.pkgId);
    const customCode = String(body.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
    const code =
      customCode ||
      `DEMO-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    const expiresInMinutes = Math.max(0, Number(body.expiresInMinutes) || 0);
    const expiresAt =
      expiresInMinutes > 0
        ? new Date(Date.now() + expiresInMinutes * 60 * 1000).toISOString()
        : null;

    const existingList = await listInvites();
    const existing = existingList.find((i) => i.code === code);
    const fresh = createFreshInviteObject({
      code,
      title: title.slice(0, 80),
      gameId: pkgMeta.id,
      gameMeta: pkgMeta,
      expiresAt
    });
    if (existing?.sessionToken) fresh.sessionToken = existing.sessionToken;

    const invite = await saveInvite(fresh);

    metric('leaderboard.invite_created', 1, {
      outcome: 'success',
      game: pkgMeta.id
    });

    return Response.json({ ok: true, invite }, { status: 201, headers: BASE_HEADERS });
  } catch (err) {
    console.error('POST /api/invites failed:', err);
    metric('leaderboard.invite_created', 1, { outcome: 'error' });
    return Response.json(
      { ok: false, error: 'Failed to create encrypted invite link' },
      { status: 500, headers: BASE_HEADERS }
    );
  }
}

export async function DELETE(request) {
  const blocked = requireAdmin(request);
  if (blocked) return blocked;

  try {
    const url = new URL(request.url);
    const code = url.searchParams.get('code');
    if (!code) {
      return Response.json(
        { ok: false, error: 'Invite code required' },
        { status: 400, headers: BASE_HEADERS }
      );
    }
    await deleteInviteByCode(code);
    return Response.json({ ok: true }, { headers: BASE_HEADERS });
  } catch (err) {
    console.error('DELETE /api/invites failed:', err);
    return Response.json(
      { ok: false, error: 'Failed to revoke invite link' },
      { status: 500, headers: BASE_HEADERS }
    );
  }
}
