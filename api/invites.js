import { metric } from '@vercel/functions';
import { isPlayerArenaHost } from './_sessionAuth.js';
import {
  GAME_CATALOG,
  createFreshInviteObject,
  deleteInviteByCode,
  listEntries,
  listInvites,
  resolveGameMeta,
  saveInvite
} from './_store.js';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0'
};

function rejectIfPlayerHost(request) {
  const host = request.headers.get('host') || '';
  if (isPlayerArenaHost(host)) {
    return Response.json(
      { ok: false, error: 'Invite administration is disabled on player session domain.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }
  return null;
}

export async function GET(request) {
  const blocked = rejectIfPlayerHost(request);
  if (blocked) return blocked;

  try {
    const [invitesList, entriesList] = await Promise.all([listInvites(), listEntries()]);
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
        games: Object.values(GAME_CATALOG)
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('GET /api/invites failed:', err);
    return Response.json(
      { ok: false, error: 'Failed to load invites' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request) {
  const blocked = rejectIfPlayerHost(request);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const title = String(body.title || '').trim() || 'Student Challenge Batch';
    const gameMeta = resolveGameMeta(body.gameId);
    const customCode = String(body.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
    const code =
      customCode ||
      `SEED-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const existingList = await listInvites();
    const existing = existingList.find((i) => i.code === code);
    if (existing && !body.overwrite) {
      if (existing.gameId === gameMeta.id && existing.title === title.slice(0, 80)) {
        return Response.json({ ok: true, invite: existing }, { headers: NO_STORE_HEADERS });
      }
    }

    const fresh = createFreshInviteObject({
      code,
      title: title.slice(0, 80),
      gameId: gameMeta.id
    });
    if (existing?.sessionToken) {
      fresh.sessionToken = existing.sessionToken;
    }

    const invite = await saveInvite(fresh);

    metric('leaderboard.invite_created', 1, {
      outcome: 'success',
      game: gameMeta.id
    });

    return Response.json({ ok: true, invite }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error('POST /api/invites failed:', err);
    metric('leaderboard.invite_created', 1, { outcome: 'error' });
    return Response.json(
      { ok: false, error: 'Failed to create invite link' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request) {
  const blocked = rejectIfPlayerHost(request);
  if (blocked) return blocked;

  try {
    const url = new URL(request.url);
    const code = url.searchParams.get('code');
    if (!code) {
      return Response.json(
        { ok: false, error: 'Invite code required' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    await deleteInviteByCode(code);
    return Response.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error('DELETE /api/invites failed:', err);
    return Response.json(
      { ok: false, error: 'Failed to delete invite link' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
