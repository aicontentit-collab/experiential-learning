// Serverless storage helper supporting Upstash Redis REST (when connected on Vercel) with global state fallback
const GLOBAL_STORE = (globalThis.__EXP_LEARNING_DB__ ||= {
  invites: [
    {
      code: 'SEED2026',
      title: 'Seedstone Optics & Entrepreneurship Challenge',
      createdAt: new Date().toISOString()
    }
  ],
  entries: []
});

const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const DB_KEY = 'experiential_learning_leaderboard_v1';

export async function loadCloudDb() {
  if (KV_URL && KV_TOKEN) {
    try {
      const resp = await fetch(`${KV_URL}/get/${DB_KEY}`, {
        headers: { Authorization: `Bearer ${KV_TOKEN}` }
      });
      const data = await resp.json();
      if (data?.result) {
        const parsed = typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
        return {
          invites: Array.isArray(parsed.invites) && parsed.invites.length ? parsed.invites : GLOBAL_STORE.invites,
          entries: Array.isArray(parsed.entries) ? parsed.entries : []
        };
      }
    } catch (err) {
      console.error('KV read error:', err);
    }
  }
  return GLOBAL_STORE;
}

export async function saveCloudDb(db) {
  GLOBAL_STORE.invites = db.invites;
  GLOBAL_STORE.entries = db.entries;
  if (KV_URL && KV_TOKEN) {
    try {
      await fetch(`${KV_URL}/set/${DB_KEY}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${KV_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(JSON.stringify(db))
      });
    } catch (err) {
      console.error('KV write error:', err);
    }
  }
}

export function sanitizePhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}
