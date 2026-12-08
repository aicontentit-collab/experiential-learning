import crypto from 'node:crypto';

export const PLAYER_ARENA_HOST = 'play-challenge-arena.vercel.app';
export const PLAYER_ARENA_ORIGIN = `https://${PLAYER_ARENA_HOST}`;

export const SESSION_SIG_COOKIE = 'exp_session_sig';
export const CLIENT_LOCK_COOKIE = 'exp_locked_client';

function getSigningSecret() {
  return (
    process.env.SESSION_SIGNING_SECRET ||
    process.env.BLOB_READ_WRITE_TOKEN ||
    'local-dev-session-lock-secret-v1'
  );
}

export function isPlayerArenaHost(hostHeader) {
  const cleanHost = String(hostHeader || '')
    .trim()
    .toLowerCase()
    .split(':')[0];
  return cleanHost === PLAYER_ARENA_HOST;
}

export function generateSessionToken() {
  return crypto
    .randomBytes(12)
    .toString('base64url')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 12);
}

export function deterministicTokenForCode(code) {
  const clean = String(code || 'SEED2026').trim().toUpperCase();
  return crypto
    .createHmac('sha256', `${getSigningSecret()}:invite-token`)
    .update(clean)
    .digest('hex')
    .slice(0, 12);
}

export function signLockedSession(payload) {
  const dataB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(dataB64)
    .digest('base64url');
  return `${dataB64}.${sig}`;
}

export function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  String(cookieHeader)
    .split(';')
    .forEach((part) => {
      const idx = part.indexOf('=');
      if (idx <= 0) return;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k) out[k] = decodeURIComponent(v);
    });
  return out;
}

export function verifyLockedSessionCookie(cookieHeader) {
  try {
    const cookies = parseCookies(cookieHeader);
    const raw = cookies[SESSION_SIG_COOKIE];
    if (!raw || !raw.includes('.')) return null;
    const [dataB64, providedSig] = raw.split('.');
    if (!dataB64 || !providedSig) return null;

    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(dataB64)
      .digest('base64url');

    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const parsed = JSON.parse(Buffer.from(dataB64, 'base64url').toString('utf8'));
    if (!parsed || !parsed.code || !parsed.gameId || !parsed.gamePath) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildSessionSetCookies(invite, { isSecure = true } = {}) {
  const signedValue = signLockedSession({
    code: invite.code,
    sessionToken: invite.sessionToken,
    gameId: invite.gameId,
    gamePath: invite.gamePath,
    iat: Date.now()
  });
  const clientInfo = encodeURIComponent(
    `${invite.code}|${invite.gameId}|${invite.sessionToken}`
  );
  const secFlag = isSecure ? '; Secure' : '';

  return [
    `${SESSION_SIG_COOKIE}=${signedValue}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secFlag}`,
    `${CLIENT_LOCK_COOKIE}=${clientInfo}; Path=/s; SameSite=Lax; Max-Age=43200${secFlag}`
  ];
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderRestrictedArenaHtml({
  title = 'Restricted Challenge Session',
  message = 'Direct navigation is disabled on this session server. Please open the exact session link shared with you.',
  resumePath = ''
} = {}) {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <title>${escapeHtml(title)}</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: linear-gradient(180deg, #faf4ea 0%, #f1e5d2 100%);
        color: #0b2d56;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      .gate-card {
        width: 100%;
        max-width: 440px;
        background: #fffdf9;
        border: 2px solid #e4d7c3;
        border-radius: 22px;
        padding: 28px 24px;
        text-align: center;
        box-shadow: 0 18px 42px rgba(11, 45, 86, 0.1);
      }
      .lock-icon {
        width: 54px;
        height: 54px;
        margin: 0 auto 14px;
        border-radius: 999px;
        background: #fef2f2;
        border: 2px solid #fecaca;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 24px;
      }
      h1 {
        font-size: 20px;
        font-weight: 900;
        margin-bottom: 8px;
        color: #0b2d56;
      }
      p {
        font-size: 14px;
        line-height: 1.5;
        color: #3b5374;
        font-weight: 600;
      }
      .resume-btn {
        display: inline-block;
        margin-top: 18px;
        text-decoration: none;
        padding: 11px 20px;
        border-radius: 999px;
        background: #d60b1a;
        border: 2px solid #b30815;
        color: #ffffff;
        font-size: 13.5px;
        font-weight: 800;
      }
    </style>
  </head>
  <body>
    <main class="gate-card">
      <div class="lock-icon" aria-hidden="true">🔒</div>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(message)}</p>
      ${
        resumePath
          ? `<a class="resume-btn" href="${escapeHtml(resumePath)}">↩ Return to Assigned Game Session</a>`
          : ''
      }
    </main>
  </body>
</html>`;
}
