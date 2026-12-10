import { next, rewrite } from '@vercel/functions';
import {
  PLAYER_ARENA_ORIGIN,
  buildSessionSetCookies,
  isPlayerArenaHost,
  renderRestrictedArenaHtml,
  verifyLockedSessionCookie
} from './api/_sessionAuth.js';
import { findInviteByTokenOrCode } from './api/_store.js';

export const config = {
  runtime: 'nodejs'
};

export default async function proxy(request) {
  const url = new URL(request.url);
  const host = request.headers.get('host') || url.host;
  const pathname = url.pathname;
  const onPlayerHost = isPlayerArenaHost(host);

  // Always allow static bundle/image/font assets so games render at full CDN speed
  if (pathname.startsWith('/assets/') || pathname.startsWith('/anatomy/') || pathname === '/favicon.ico') {
    return next();
  }

  // 1. Handle opaque isolated session links: /s/<tokenOrCode>
  if (pathname.startsWith('/s/')) {
    const rawSegment = pathname.slice(3).split('/')[0].trim();

    // If someone opened /s/... on the main portal domain, bounce immediately to the separate player domain
    if (!onPlayerHost && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
      return Response.redirect(`${PLAYER_ARENA_ORIGIN}/s/${encodeURIComponent(rawSegment)}`, 302);
    }

    const invite = await findInviteByTokenOrCode(rawSegment);
    if (!invite) {
      return new Response(
        renderRestrictedArenaHtml({
          title: 'Invalid or Expired Session Link',
          message:
            'This game session link is invalid or no longer active. Please request a valid link from your organizer.'
        }),
        {
          status: 404,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store, max-age=0',
            'X-Robots-Tag': 'noindex, nofollow'
          }
        }
      );
    }

    const isSecure = url.protocol === 'https:';
    const setCookies = buildSessionSetCookies(invite, { isSecure });
    const headers = new Headers();
    setCookies.forEach((c) => headers.append('Set-Cookie', c));
    headers.set('Cache-Control', 'no-store, max-age=0');
    headers.set('X-Robots-Tag', 'noindex, nofollow');

    const dest = new URL(invite.gamePath, request.url);
    return rewrite(dest, { headers });
  }

  // 2. Strict zero-escape lockdown on the Player Arena domain (play-challenge-arena.vercel.app)
  if (onPlayerHost) {
    // Allow ONLY authenticated score submission API call
    if (pathname === '/api/leaderboard' && request.method === 'POST') {
      const verified = verifyLockedSessionCookie(request.headers.get('cookie'));
      if (!verified) {
        return Response.json(
          { ok: false, error: 'Active game session required to submit score.' },
          { status: 403, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      return next();
    }

    // Block ALL other API routes (/api/invites, GET/DELETE /api/leaderboard, etc.)
    if (pathname.startsWith('/api/')) {
      return Response.json(
        { ok: false, error: 'Endpoint disabled on player session domain.' },
        { status: 403, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Block ALL other HTML/root/admin/direct-game paths (/, /index.html, /admin.html, /games/*, /sims/*)
    // Even if the user strips the URL back to https://play-challenge-arena.vercel.app/, they CANNOT see any portal!
    const existingSession = verifyLockedSessionCookie(request.headers.get('cookie'));
    const resumePath = existingSession?.sessionToken
      ? `/s/${existingSession.sessionToken}`
      : '';

    return new Response(
      renderRestrictedArenaHtml({
        title: 'Locked Game Session Only',
        message:
          'Portal and directory browsing are disabled on this domain. You can only access the specific game assigned to your session link.',
        resumePath
      }),
      {
        status: 403,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, max-age=0',
          'X-Robots-Tag': 'noindex, nofollow'
        }
      }
    );
  }

  // 3. On the main portal domain (experiential-learning.vercel.app):
  // If any old invite link with ?invite=... or ?session=... is opened here, redirect immediately
  // onto the isolated player domain so players never stay on the main portal domain!
  const legacyInvite = (
    url.searchParams.get('invite') ||
    url.searchParams.get('session') ||
    ''
  ).trim();
  if (legacyInvite && !pathname.startsWith('/api/') && !pathname.startsWith('/admin')) {
    const matched = await findInviteByTokenOrCode(legacyInvite);
    const targetSegment = matched ? matched.sessionToken : legacyInvite;
    if (!host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
      return Response.redirect(
        `${PLAYER_ARENA_ORIGIN}/s/${encodeURIComponent(targetSegment)}`,
        302
      );
    }
    return Response.redirect(new URL(`/s/${encodeURIComponent(targetSegment)}`, request.url), 302);
  }

  return next();
}
