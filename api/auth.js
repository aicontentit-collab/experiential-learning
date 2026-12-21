import {
  SECURITY_HEADERS,
  buildAdminClearCookie,
  buildAdminSetCookie,
  checkLoginRateLimit,
  clearLoginFailures,
  isPlayerArenaHost,
  recordLoginFailure,
  verifyAdminCookie,
  verifyAdminPassword
} from './_sessionAuth.js';

const BASE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  ...SECURITY_HEADERS
};

function getClientIp(request) {
  const fwd = request.headers.get('x-forwarded-for') || '';
  return fwd.split(',')[0].trim() || request.headers.get('x-real-ip') || 'unknown';
}

export async function GET(request) {
  const host = request.headers.get('host') || '';
  if (isPlayerArenaHost(host)) {
    return Response.json(
      { ok: false, authenticated: false, error: 'Admin login disabled on player session domain.' },
      { status: 403, headers: BASE_HEADERS }
    );
  }
  const session = verifyAdminCookie(request.headers.get('cookie'));
  return Response.json({ ok: true, authenticated: Boolean(session) }, { headers: BASE_HEADERS });
}

export async function POST(request) {
  const url = new URL(request.url);
  const host = request.headers.get('host') || url.host;
  if (isPlayerArenaHost(host)) {
    return Response.json(
      { ok: false, error: 'Admin login disabled on player session domain.' },
      { status: 403, headers: BASE_HEADERS }
    );
  }

  const ip = getClientIp(request);
  const limit = checkLoginRateLimit(ip);
  if (!limit.allowed) {
    return Response.json(
      {
        ok: false,
        error: `Too many failed attempts. Try again in ${limit.retryAfterSec}s.`
      },
      { status: 429, headers: BASE_HEADERS }
    );
  }

  try {
    const body = await request.json();
    const password = String(body?.password || '');
    if (!verifyAdminPassword(password)) {
      recordLoginFailure(ip);
      return Response.json(
        { ok: false, error: 'Invalid admin passcode. Please try again.' },
        { status: 401, headers: BASE_HEADERS }
      );
    }

    clearLoginFailures(ip);
    const isSecure = url.protocol === 'https:';
    const headers = new Headers(BASE_HEADERS);
    headers.set('Set-Cookie', buildAdminSetCookie({ isSecure }));
    return Response.json({ ok: true, authenticated: true }, { headers });
  } catch {
    return Response.json(
      { ok: false, error: 'Invalid login request payload.' },
      { status: 400, headers: BASE_HEADERS }
    );
  }
}

export async function DELETE(request) {
  const url = new URL(request.url);
  const isSecure = url.protocol === 'https:';
  const headers = new Headers(BASE_HEADERS);
  headers.set('Set-Cookie', buildAdminClearCookie({ isSecure }));
  return Response.json({ ok: true, authenticated: false }, { headers });
}
