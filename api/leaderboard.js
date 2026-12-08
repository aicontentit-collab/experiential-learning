import { loadCloudDb, saveCloudDb, sanitizePhone } from './_store.js';

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const inviteFilter = (url.searchParams.get('invite') || '').trim().toUpperCase();
    const db = await loadCloudDb();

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

    return Response.json({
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
  } catch (err) {
    console.error('GET /api/leaderboard failed:', err);
    return Response.json({ ok: false, error: 'Failed to load leaderboard' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim().slice(0, 60);
    const phone = sanitizePhone(body.phone);

    if (name.length < 2) {
      return Response.json(
        { ok: false, error: 'Please enter your full name (at least 2 characters).' },
        { status: 400 }
      );
    }
    if (!/^\d{10}$/.test(phone)) {
      return Response.json(
        { ok: false, error: 'Please enter a valid 10-digit mobile number.' },
        { status: 400 }
      );
    }

    const db = await loadCloudDb();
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
    await saveCloudDb(db);

    const sorted = [...db.entries].sort(
      (a, b) => b.score - a.score || (b.netProfit || 0) - (a.netProfit || 0)
    );
    const rank = sorted.findIndex((e) => e.id === entry.id) + 1;
    const topEntries = sorted.slice(0, 10).map((e, idx) => ({ ...e, rank: idx + 1 }));

    return Response.json(
      {
        ok: true,
        entry: { ...entry, rank },
        rank,
        totalPlayers: sorted.length,
        topEntries
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/leaderboard failed:', err);
    return Response.json({ ok: false, error: 'Failed to submit score' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get('id');
    const db = await loadCloudDb();
    if (id === 'ALL') db.entries = [];
    else if (id) db.entries = db.entries.filter((e) => e.id !== id);
    await saveCloudDb(db);
    return Response.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/leaderboard failed:', err);
    return Response.json({ ok: false, error: 'Failed to delete entry' }, { status: 500 });
  }
}
