import crypto from 'node:crypto';

export const PLAYER_ARENA_HOST = 'play-challenge-arena.vercel.app';
export const PLAYER_ARENA_ORIGIN = `https://${PLAYER_ARENA_HOST}`;

export const SESSION_SIG_COOKIE = 'exp_session_sig';
export const CLIENT_LOCK_COOKIE = 'exp_locked_client';
export const ADMIN_AUTH_COOKIE = 'exp_admin_sig';

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

const LOGIN_RATE_MAP = (globalThis.__EXP_LOGIN_RATE__ ||= new Map());
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;

function getSigningSecret() {
  return (
    process.env.ENCRYPTION_SECRET ||
    process.env.SESSION_SIGNING_SECRET ||
    process.env.BLOB_READ_WRITE_TOKEN ||
    'local-dev-encryption-secret-v2'
  );
}

function getAesKey() {
  return crypto
    .createHash('sha256')
    .update(`${getSigningSecret()}:aes-256-gcm-v2`)
    .digest();
}

export function isPlayerArenaHost(hostHeader) {
  const cleanHost = String(hostHeader || '')
    .trim()
    .toLowerCase()
    .split(':')[0];
  return cleanHost === PLAYER_ARENA_HOST;
}

export function isLocalHostHeader(hostHeader) {
  const cleanHost = String(hostHeader || '')
    .trim()
    .toLowerCase()
    .split(':')[0];
  return cleanHost === 'localhost' || cleanHost === '127.0.0.1';
}

// ---------------- ADMIN PASSWORD HASHING & RATE LIMIT ----------------

export function hashAdminPassword(plain) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(String(plain || ''), salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export function verifyAdminPassword(plain) {
  const input = String(plain || '');
  if (!input) return false;

  const configuredHash = String(process.env.ADMIN_PASSWORD_HASH || '').trim();
  if (configuredHash.startsWith('scrypt$')) {
    const parts = configuredHash.split('$');
    if (parts.length !== 3) return false;
    try {
      const salt = Buffer.from(parts[1], 'hex');
      const expected = Buffer.from(parts[2], 'hex');
      const actual = crypto.scryptSync(input, salt, expected.length);
      return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
  }

  const configuredPlain = String(process.env.ADMIN_PASSWORD || '').trim();
  const target = configuredPlain || 'Seedstone@2026';
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(target).digest();
  return crypto.timingSafeEqual(a, b);
}

export function checkLoginRateLimit(ip) {
  const key = String(ip || 'unknown');
  const now = Date.now();
  const entry = LOGIN_RATE_MAP.get(key);
  if (!entry || now > entry.resetAt) {
    return { allowed: true, remaining: LOGIN_MAX_ATTEMPTS };
  }
  if (entry.count >= LOGIN_MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, remaining: LOGIN_MAX_ATTEMPTS - entry.count };
}

export function recordLoginFailure(ip) {
  const key = String(ip || 'unknown');
  const now = Date.now();
  const entry = LOGIN_RATE_MAP.get(key);
  if (!entry || now > entry.resetAt) {
    LOGIN_RATE_MAP.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(ip) {
  LOGIN_RATE_MAP.delete(String(ip || 'unknown'));
}

// ---------------- COOKIE PARSING & HMAC SIGNING ----------------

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
      if (k) {
        try {
          out[k] = decodeURIComponent(v);
        } catch {
          out[k] = v;
        }
      }
    });
  return out;
}

function signHmacToken(payload) {
  const dataB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(dataB64)
    .digest('base64url');
  return `${dataB64}.${sig}`;
}

function verifyHmacToken(raw) {
  try {
    if (!raw || !raw.includes('.')) return null;
    const dotIdx = raw.indexOf('.');
    const dataB64 = raw.slice(0, dotIdx);
    const providedSig = raw.slice(dotIdx + 1);
    if (!dataB64 || !providedSig) return null;

    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(dataB64)
      .digest('base64url');

    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    return JSON.parse(Buffer.from(dataB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

// ---------------- ADMIN SESSION COOKIE ----------------

export function signAdminSession() {
  const now = Date.now();
  return signHmacToken({
    role: 'admin',
    iat: now,
    exp: now + 12 * 3600 * 1000
  });
}

export function verifyAdminCookie(cookieHeader) {
  const cookies = parseCookies(cookieHeader);
  const parsed = verifyHmacToken(cookies[ADMIN_AUTH_COOKIE]);
  if (!parsed || parsed.role !== 'admin') return null;
  if (!parsed.exp || Date.now() > parsed.exp) return null;
  return parsed;
}

export function buildAdminSetCookie({ isSecure = true } = {}) {
  const val = signAdminSession();
  const secFlag = isSecure ? '; Secure' : '';
  return `${ADMIN_AUTH_COOKIE}=${val}; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200${secFlag}`;
}

export function buildAdminClearCookie({ isSecure = true } = {}) {
  const secFlag = isSecure ? '; Secure' : '';
  return `${ADMIN_AUTH_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secFlag}`;
}

// ---------------- LONG AES-256-GCM ENCRYPTED SESSION LINKS ----------------

export function generateSessionToken() {
  return crypto
    .randomBytes(12)
    .toString('base64url')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 12);
}

export function generateLinkId() {
  return `lnk_${crypto.randomBytes(8).toString('hex')}`;
}

export function deterministicTokenForCode(code) {
  const clean = String(code || 'SEED2026').trim().toUpperCase();
  return crypto
    .createHmac('sha256', `${getSigningSecret()}:invite-token`)
    .update(clean)
    .digest('hex')
    .slice(0, 12);
}

export function encryptSessionLinkPayload({ linkId, code, pkgId, exp = 0 }) {
  const payload = JSON.stringify({
    l: String(linkId || ''),
    c: String(code || '').toUpperCase(),
    p: String(pkgId || ''),
    e: Number(exp) || 0,
    i: Date.now(),
    n: crypto.randomBytes(16).toString('hex'),
    pad: crypto.randomBytes(24).toString('base64url')
  });
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString('base64url');
}

export function decryptSessionLinkToken(tokenStr) {
  try {
    const raw = String(tokenStr || '').trim();
    if (raw.length < 48 || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
    const buf = Buffer.from(raw, 'base64url');
    if (buf.length < 40) return null;

    const iv = buf.subarray(0, 12);
    const authTag = buf.subarray(12, 28);
    const ciphertext = buf.subarray(28);

    const decipher = crypto.createDecipheriv('aes-256-gcm', getAesKey(), iv);
    decipher.setAuthTag(authTag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(plaintext);

    if (!parsed || !parsed.c || !parsed.p) return null;
    if (parsed.e && Number(parsed.e) > 0 && Date.now() > Number(parsed.e)) return null;

    return {
      linkId: String(parsed.l || ''),
      code: String(parsed.c).toUpperCase(),
      pkgId: String(parsed.p).toLowerCase(),
      exp: Number(parsed.e) || 0,
      iat: Number(parsed.i) || 0
    };
  } catch {
    return null;
  }
}

// ---------------- LOCKED PLAYER SESSION COOKIES ----------------

export function signLockedSession(payload) {
  return signHmacToken(payload);
}

export function verifyLockedSessionCookie(cookieHeader) {
  const cookies = parseCookies(cookieHeader);
  const parsed = verifyHmacToken(cookies[SESSION_SIG_COOKIE]);
  if (!parsed || !parsed.code || !(parsed.pkgId || parsed.gameId)) return null;
  if (parsed.exp && Number(parsed.exp) > 0 && Date.now() > Number(parsed.exp)) return null;
  return parsed;
}

export function buildSessionSetCookies(invite, { isSecure = true, pkgVersion = 1 } = {}) {
  const pkgId = invite.pkgId || invite.gameId || 'eyewear-entrepreneur';
  const expMs = invite.expiresAt ? new Date(invite.expiresAt).getTime() : 0;
  const cookieMaxAge = expMs > 0
    ? Math.max(60, Math.min(43200, Math.floor((expMs - Date.now()) / 1000)))
    : 43200;

  const signedValue = signLockedSession({
    code: invite.code,
    linkId: invite.id || '',
    sessionToken: invite.sessionToken || '',
    pkgId,
    gameId: pkgId,
    version: Number(pkgVersion) || 1,
    exp: expMs || 0,
    iat: Date.now()
  });

  const clientInfo = encodeURIComponent(
    `${invite.code}|${pkgId}|${invite.sessionToken || ''}`
  );
  const secFlag = isSecure ? '; Secure' : '';

  // Path=/ on BOTH cookies so LeaderboardClient still reads them after URL bar scrubs to /session!
  return [
    `${SESSION_SIG_COOKIE}=${signedValue}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${cookieMaxAge}${secFlag}`,
    `${CLIENT_LOCK_COOKIE}=${clientInfo}; Path=/; SameSite=Lax; Max-Age=${cookieMaxAge}${secFlag}`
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
  message = 'Direct navigation is disabled on this session server. Please open the exact encrypted session link shared with you.',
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
      h1 { font-size: 20px; font-weight: 900; margin-bottom: 8px; color: #0b2d56; }
      p { font-size: 14px; line-height: 1.5; color: #3b5374; font-weight: 600; }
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
