import { loadCloudDb, saveCloudDb } from './_store.js';

export async function GET() {
  try {
    const db = await loadCloudDb();
    const counts = {};
    db.entries.forEach((e) => {
      const c = e.inviteCode || 'DIRECT';
      counts[c] = (counts[c] || 0) + 1;
    });
    const invites = db.invites.map((inv) => ({
      ...inv,
      playsCount: counts[inv.code] || 0
    }));
    return Response.json({ ok: true, invites });
  } catch (err) {
    console.error('GET /api/invites failed:', err);
    return Response.json({ ok: false, error: 'Failed to load invites' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const title = String(body.title || '').trim() || 'Student Challenge Batch';
    const customCode = String(body.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
    const code =
      customCode ||
      `SEED-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const db = await loadCloudDb();
    const existing = db.invites.find((i) => i.code === code);
    if (existing) {
      return Response.json({ ok: true, invite: existing });
    }

    const invite = {
      code,
      title: title.slice(0, 80),
      createdAt: new Date().toISOString()
    };
    db.invites.unshift(invite);
    await saveCloudDb(db);

    return Response.json({ ok: true, invite }, { status: 201 });
  } catch (err) {
    console.error('POST /api/invites failed:', err);
    return Response.json({ ok: false, error: 'Failed to create invite link' }, { status: 500 });
  }
}
