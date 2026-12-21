import {
  SECURITY_HEADERS,
  isPlayerArenaHost,
  verifyAdminCookie
} from './_sessionAuth.js';
import {
  commitPackageMeta,
  deletePackage,
  hasBlobStorage,
  listPackages,
  sanitizePkgId,
  sanitizeRelativePath,
  savePackageFile,
  updatePackageMeta
} from './_packageStore.js';

const BASE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  ...SECURITY_HEADERS
};

const MAX_FILE_BYTES = 4.2 * 1024 * 1024;

function requireAdmin(request) {
  const host = request.headers.get('host') || '';
  if (isPlayerArenaHost(host)) {
    return Response.json(
      { ok: false, error: 'Package API is disabled on player session domain.' },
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
    const url = new URL(request.url);
    const includeDrafts = url.searchParams.get('includeDrafts') !== '0';
    const packages = await listPackages({ includeDrafts });
    return Response.json(
      {
        ok: true,
        packages,
        storageMode: hasBlobStorage() ? 'vercel-blob-private' : 'local-disk'
      },
      { headers: BASE_HEADERS }
    );
  } catch (err) {
    console.error('GET /api/packages failed:', err);
    return Response.json(
      { ok: false, error: 'Failed to load packages.' },
      { status: 500, headers: BASE_HEADERS }
    );
  }
}

export async function POST(request) {
  const blocked = requireAdmin(request);
  if (blocked) return blocked;

  try {
    const url = new URL(request.url);
    const action = url.searchParams.get('action') || 'commit';

    if (action === 'file') {
      const pkgId = sanitizePkgId(url.searchParams.get('pkgId'));
      const version = Math.max(1, Math.round(Number(url.searchParams.get('version')) || 1));
      const relPath = sanitizeRelativePath(url.searchParams.get('path'));

      if (!pkgId || !relPath) {
        return Response.json(
          { ok: false, error: 'Invalid package ID or file path.' },
          { status: 400, headers: BASE_HEADERS }
        );
      }

      const arrayBuf = await request.arrayBuffer();
      if (arrayBuf.byteLength > MAX_FILE_BYTES) {
        return Response.json(
          { ok: false, error: `File "${relPath}" exceeds 4.2 MB single-file upload limit.` },
          { status: 413, headers: BASE_HEADERS }
        );
      }

      const saved = await savePackageFile(pkgId, version, relPath, Buffer.from(arrayBuf));
      return Response.json({ ok: true, file: saved }, { status: 201, headers: BASE_HEADERS });
    }

    if (action === 'commit') {
      const body = await request.json();
      const pkgId = sanitizePkgId(body?.id);
      if (!pkgId) {
        return Response.json(
          { ok: false, error: 'Valid package slug ID is required (lowercase letters, numbers, hyphens).' },
          { status: 400, headers: BASE_HEADERS }
        );
      }
      const entry = sanitizeRelativePath(body?.entry || 'index.html');
      if (!entry) {
        return Response.json(
          { ok: false, error: 'Valid entry HTML path is required (e.g. index.html).' },
          { status: 400, headers: BASE_HEADERS }
        );
      }

      const meta = await commitPackageMeta({
        ...body,
        id: pkgId,
        entry
      });
      return Response.json({ ok: true, package: meta }, { status: 201, headers: BASE_HEADERS });
    }

    return Response.json(
      { ok: false, error: `Unknown action "${action}".` },
      { status: 400, headers: BASE_HEADERS }
    );
  } catch (err) {
    console.error('POST /api/packages failed:', err);
    return Response.json(
      { ok: false, error: err?.message || 'Package upload failed.' },
      { status: 500, headers: BASE_HEADERS }
    );
  }
}

export async function PATCH(request) {
  const blocked = requireAdmin(request);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const pkgId = sanitizePkgId(body?.id);
    if (!pkgId) {
      return Response.json(
        { ok: false, error: 'Package ID required.' },
        { status: 400, headers: BASE_HEADERS }
      );
    }

    const updated = await updatePackageMeta(pkgId, body);
    if (!updated) {
      return Response.json(
        { ok: false, error: 'Package not found.' },
        { status: 404, headers: BASE_HEADERS }
      );
    }
    return Response.json({ ok: true, package: updated }, { headers: BASE_HEADERS });
  } catch (err) {
    console.error('PATCH /api/packages failed:', err);
    return Response.json(
      { ok: false, error: 'Failed to update package.' },
      { status: 500, headers: BASE_HEADERS }
    );
  }
}

export async function DELETE(request) {
  const blocked = requireAdmin(request);
  if (blocked) return blocked;

  try {
    const url = new URL(request.url);
    const pkgId = sanitizePkgId(url.searchParams.get('id'));
    if (!pkgId) {
      return Response.json(
        { ok: false, error: 'Package ID required.' },
        { status: 400, headers: BASE_HEADERS }
      );
    }
    await deletePackage(pkgId);
    return Response.json({ ok: true }, { headers: BASE_HEADERS });
  } catch (err) {
    console.error('DELETE /api/packages failed:', err);
    return Response.json(
      { ok: false, error: 'Failed to delete package.' },
      { status: 500, headers: BASE_HEADERS }
    );
  }
}
