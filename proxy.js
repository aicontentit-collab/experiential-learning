import { next, rewrite } from '@vercel/functions';
import {
  PLAYER_ARENA_ORIGIN,
  SECURITY_HEADERS,
  buildSessionSetCookies,
  decryptSessionLinkToken,
  isLocalHostHeader,
  isPlayerArenaHost,
  renderRestrictedArenaHtml,
  verifyAdminCookie,
  verifyLockedSessionCookie
} from './api/_sessionAuth.js';
import { findInviteByTokenOrCode } from './api/_store.js';
import {
  getPackageMeta,
  injectPackageRuntimeHtml,
  readPackageFile,
  sanitizePkgId,
  sanitizeRelativePath
} from './api/_packageStore.js';

export const config = {
  runtime: 'nodejs'
};

function restrictedHtmlResponse(opts, status = 403) {
  return new Response(renderRestrictedArenaHtml(opts), {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      ...SECURITY_HEADERS
    }
  });
}

async function streamText(fileObj) {
  if (fileObj.buffer) return fileObj.buffer.toString('utf8');
  return await new Response(fileObj.stream).text();
}

async function servePackageEntry({ invite, pkg, isSecure, scrubUrl, locked = true }) {
  const entryObj = await readPackageFile(pkg.id, pkg.version, pkg.entry);
  if (!entryObj) {
    return restrictedHtmlResponse(
      {
        title: 'Package Files Missing',
        message: 'The entry file for this package could not be loaded from private storage.'
      },
      404
    );
  }
  const rawHtml = await streamText(entryObj);
  const html = injectPackageRuntimeHtml(rawHtml, {
    pkgId: pkg.id,
    version: pkg.version,
    locked,
    scrubUrl
  });

  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
    ...SECURITY_HEADERS
  });

  if (invite) {
    buildSessionSetCookies(invite, { isSecure, pkgVersion: pkg.version }).forEach((c) =>
      headers.append('Set-Cookie', c)
    );
  }

  return new Response(html, { status: 200, headers });
}

export default async function proxy(request) {
  const url = new URL(request.url);
  const host = request.headers.get('host') || url.host;
  const pathname = url.pathname;
  const onPlayerHost = isPlayerArenaHost(host);
  const isLocal = isLocalHostHeader(host);
  const isSecure = url.protocol === 'https:';
  const cookieHeader = request.headers.get('cookie');

  // 0. Allow shell UI bundles (Portal/Admin/Login JS/CSS/fonts ONLY — zero game files in /assets/)
  if (pathname.startsWith('/assets/') || pathname === '/favicon.ico') {
    return next();
  }

  // Always allow /api/auth so Admin can sign in / check status / sign out
  if (pathname === '/api/auth') {
    return next();
  }

  // 1. Long AES-256-GCM Encrypted Session Links: /v/<ciphertext>
  if (pathname.startsWith('/v/')) {
    const rawToken = pathname.slice(3).split('/')[0].trim();
    if (!onPlayerHost && !isLocal) {
      return Response.redirect(`${PLAYER_ARENA_ORIGIN}/v/${encodeURIComponent(rawToken)}`, 302);
    }

    const payload = decryptSessionLinkToken(rawToken);
    if (!payload) {
      return restrictedHtmlResponse(
        {
          title: 'Invalid or Expired Encrypted Link',
          message:
            'This encrypted demo link is invalid, tampered, or expired. Please request a fresh link.'
        },
        403
      );
    }

    const invite = await findInviteByTokenOrCode(payload.linkId || payload.code);
    if (!invite) {
      return restrictedHtmlResponse(
        {
          title: 'Session Link Revoked',
          message: 'This session link has been revoked by the administrator.'
        },
        403
      );
    }

    if (invite.expiresAt && Date.now() > new Date(invite.expiresAt).getTime()) {
      return restrictedHtmlResponse(
        {
          title: 'Session Link Expired',
          message: 'This encrypted session link has expired. Please request a new link.'
        },
        403
      );
    }

    const pkgId = payload.pkgId || invite.pkgId || invite.gameId;
    const pkg = await getPackageMeta(pkgId);
    const admin = verifyAdminCookie(cookieHeader);
    if (!pkg || (pkg.status === 'draft' && !admin)) {
      return restrictedHtmlResponse(
        {
          title: 'Module Unavailable',
          message: 'The assigned module package is currently unavailable.'
        },
        404
      );
    }

    return servePackageEntry({
      invite: { ...invite, pkgId: pkg.id, gameId: pkg.id },
      pkg,
      isSecure,
      scrubUrl: true,
      locked: true
    });
  }

  // 2. Legacy Session Links: /s/<tokenOrCode> (kept for backward compatibility, also scrubs URL!)
  if (pathname.startsWith('/s/')) {
    const rawSegment = pathname.slice(3).split('/')[0].trim();
    if (!onPlayerHost && !isLocal) {
      return Response.redirect(`${PLAYER_ARENA_ORIGIN}/s/${encodeURIComponent(rawSegment)}`, 302);
    }

    const invite = await findInviteByTokenOrCode(rawSegment);
    if (!invite) {
      return restrictedHtmlResponse(
        {
          title: 'Invalid or Expired Session Link',
          message:
            'This game session link is invalid or no longer active. Please request a valid link from your organizer.'
        },
        404
      );
    }
    if (invite.expiresAt && Date.now() > new Date(invite.expiresAt).getTime()) {
      return restrictedHtmlResponse(
        {
          title: 'Session Link Expired',
          message: 'This session link has expired. Please request a new link.'
        },
        403
      );
    }

    const pkg = await getPackageMeta(invite.pkgId || invite.gameId);
    if (!pkg) {
      return restrictedHtmlResponse(
        {
          title: 'Module Unavailable',
          message: 'The assigned module package could not be found.'
        },
        404
      );
    }

    return servePackageEntry({ invite, pkg, isSecure, scrubUrl: true, locked: true });
  }

  // 3. Scrubbed Active Session Route (/session) — supports F5 refresh without exposing encrypted URL!
  if (pathname === '/session' || pathname === '/session/') {
    const session = verifyLockedSessionCookie(cookieHeader);
    if (!session) {
      return restrictedHtmlResponse({
        title: 'Locked Game Session Only',
        message: 'No active encrypted session found. Please open the exact link shared with you.'
      });
    }

    const invite = await findInviteByTokenOrCode(session.linkId || session.code);
    if (!invite || (invite.expiresAt && Date.now() > new Date(invite.expiresAt).getTime())) {
      return restrictedHtmlResponse({
        title: 'Session Expired or Revoked',
        message: 'Your session is no longer active. Please request a new encrypted link.'
      });
    }

    const pkg = await getPackageMeta(session.pkgId || session.gameId);
    if (!pkg) {
      return restrictedHtmlResponse(
        { title: 'Module Unavailable', message: 'The assigned module package could not be found.' },
        404
      );
    }

    return servePackageEntry({ invite: null, pkg, isSecure, scrubUrl: false, locked: true });
  }

  // 4. Authenticated Private Blob Package Streaming: /pkg/<pkgId>/v<ver>/<filePath...>
  if (pathname.startsWith('/pkg/')) {
    const match = pathname.match(/^\/pkg\/([a-z0-9-]+)\/v(\d+)\/(.*)$/i);
    if (!match) {
      return new Response('Invalid package URL', { status: 400, headers: SECURITY_HEADERS });
    }
    const pkgId = sanitizePkgId(match[1]);
    const ver = Math.max(1, Number(match[2]) || 1);
    const rawRel = decodeURIComponent(match[3] || '');

    const admin = !onPlayerHost ? verifyAdminCookie(cookieHeader) : null;
    const player = verifyLockedSessionCookie(cookieHeader);
    const playerAllowed =
      player &&
      String(player.pkgId || player.gameId).toLowerCase() === pkgId &&
      Number(player.version || 1) === ver;

    if (!admin && !playerAllowed) {
      return restrictedHtmlResponse({
        title: 'Access Denied',
        message: 'Authentication or a matching encrypted session link is required to access this module.'
      });
    }

    const pkg = await getPackageMeta(pkgId);
    if (!pkg || (pkg.status === 'draft' && !admin)) {
      return new Response('Package not found', { status: 404, headers: SECURITY_HEADERS });
    }

    const relPath = rawRel ? sanitizeRelativePath(rawRel) : pkg.entry;
    if (!relPath) {
      return new Response('Invalid file path', { status: 400, headers: SECURITY_HEADERS });
    }

    // Inject <base href> on HTML entry file
    if (relPath === pkg.entry || (!rawRel && relPath.endsWith('.html'))) {
      return servePackageEntry({
        invite: null,
        pkg: { ...pkg, version: ver },
        isSecure,
        scrubUrl: false,
        locked: !admin
      });
    }

    const fileObj = await readPackageFile(pkgId, ver, relPath);
    if (!fileObj) {
      return new Response('File not found', { status: 404, headers: SECURITY_HEADERS });
    }

    const headers = new Headers({
      'Content-Type': fileObj.contentType,
      'Cache-Control': 'private, max-age=3600',
      ...SECURITY_HEADERS
    });
    return new Response(fileObj.buffer || fileObj.stream, { status: 200, headers });
  }

  // 5. Strict Zero-Escape Lockdown on Player Arena Domain
  if (onPlayerHost) {
    if (pathname === '/api/leaderboard' && request.method === 'POST') {
      const verified = verifyLockedSessionCookie(cookieHeader);
      if (!verified) {
        return Response.json(
          { ok: false, error: 'Active encrypted session required to submit score.' },
          { status: 403, headers: { 'Cache-Control': 'no-store', ...SECURITY_HEADERS } }
        );
      }
      return next();
    }

    if (pathname.startsWith('/api/')) {
      return Response.json(
        { ok: false, error: 'Endpoint disabled on player session domain.' },
        { status: 403, headers: { 'Cache-Control': 'no-store', ...SECURITY_HEADERS } }
      );
    }

    const existingSession = verifyLockedSessionCookie(cookieHeader);
    return restrictedHtmlResponse({
      title: 'Locked Game Session Only',
      message:
        'Portal and directory browsing are disabled on this domain. You can only access the specific module assigned to your encrypted link.',
      resumePath: existingSession ? '/session' : ''
    });
  }

  // 6. Main Portal & Admin Domain — Full Lockdown Behind Admin Sign-In!
  if (pathname === '/login' || pathname === '/login/') {
    return rewrite(new URL('/login.html', request.url));
  }
  if (pathname === '/login.html') {
    return next();
  }

  // Legacy ?invite=... / ?session=... bounce to player domain
  const legacyInvite = (url.searchParams.get('invite') || url.searchParams.get('session') || '').trim();
  if (legacyInvite && !pathname.startsWith('/api/') && !pathname.startsWith('/admin')) {
    const matched = await findInviteByTokenOrCode(legacyInvite);
    const targetPath = matched?.encryptedToken
      ? `/v/${encodeURIComponent(matched.encryptedToken)}`
      : `/s/${encodeURIComponent(matched?.sessionToken || legacyInvite)}`;
    if (!isLocal) {
      return Response.redirect(`${PLAYER_ARENA_ORIGIN}${targetPath}`, 302);
    }
    return Response.redirect(new URL(targetPath, request.url), 302);
  }

  const admin = verifyAdminCookie(cookieHeader);

  if (pathname.startsWith('/api/')) {
    if (pathname === '/api/leaderboard' && request.method === 'POST') {
      const player = verifyLockedSessionCookie(cookieHeader);
      if (admin || player) return next();
    }
    if (!admin) {
      return Response.json(
        { ok: false, error: 'Admin authentication required.' },
        { status: 401, headers: { 'Cache-Control': 'no-store', ...SECURITY_HEADERS } }
      );
    }
    return next();
  }

  if (!admin) {
    const nextUrl = `${pathname}${url.search}`;
    return Response.redirect(new URL(`/login.html?next=${encodeURIComponent(nextUrl)}`, request.url), 302);
  }

  if (pathname === '/admin' || pathname === '/admin/') {
    return rewrite(new URL('/admin.html', request.url));
  }

  return next();
}
