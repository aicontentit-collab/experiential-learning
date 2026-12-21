import fs from 'node:fs';
import path from 'node:path';
import { put, list, get, del } from '@vercel/blob';

const META_PREFIX = 'packages/meta/';
const FILES_PREFIX = 'packages/files/';
const LOCAL_ROOT = path.resolve(process.cwd(), '.data', 'packages');

const BLOCKED_EXTENSIONS = new Set([
  '.php', '.phtml', '.exe', '.sh', '.bash', '.bat', '.cmd', '.dll', '.so', '.dylib', '.msi', '.scr', '.ps1'
]);

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

export function hasBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function sanitizePkgId(raw) {
  const clean = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean.length >= 2 ? clean : '';
}

export function sanitizeRelativePath(raw) {
  if (!raw) return null;
  let p = String(raw).replace(/\\/g, '/').trim();
  // Remove leading ./ or /
  while (p.startsWith('./')) p = p.slice(2);
  while (p.startsWith('/')) p = p.slice(1);
  if (!p || p.length > 260) return null;
  if (/[\x00-\x1f\x7f]/.test(p)) return null;

  const segments = p.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return null;
    if (seg === '__MACOSX' || seg === '.DS_Store' || seg === 'Thumbs.db') return null;
  }

  const base = segments[segments.length - 1].toLowerCase();
  if (base.startsWith('._')) return null;

  const ext = path.posix.extname(p).toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) return null;

  return segments.join('/');
}

export function getMimeType(filePath) {
  const ext = path.posix.extname(String(filePath || '')).toLowerCase();
  return MIME_MAP[ext] || 'application/octet-stream';
}

export function normalizePackageMeta(raw) {
  const id = sanitizePkgId(raw?.id);
  if (!id) return null;
  const entry = sanitizeRelativePath(raw?.entry || 'index.html') || 'index.html';
  const cover = raw?.cover ? sanitizeRelativePath(raw.cover) : '';
  const cats = Array.isArray(raw?.categories) && raw.categories.length > 0
    ? raw.categories.map((c) => String(c || '').trim().toLowerCase()).filter(Boolean)
    : [String(raw?.category || 'game').trim().toLowerCase() || 'game'];
  const outcomes = Array.isArray(raw?.outcomes)
    ? raw.outcomes.map((o) => String(o || '').trim()).filter(Boolean).slice(0, 6)
    : [];

  return {
    id,
    title: String(raw?.title || id).trim().slice(0, 120),
    shortTitle: String(raw?.shortTitle || raw?.title || id).trim().slice(0, 40),
    icon: String(raw?.icon || '📦').trim().slice(0, 8),
    category: cats[0] || 'game',
    categories: [...new Set(cats)],
    featured: Boolean(raw?.featured),
    badge: String(raw?.badge || 'UPLOADED PACKAGE').trim().slice(0, 48),
    subject: String(raw?.subject || 'Interactive Module').trim().slice(0, 64),
    description: String(raw?.description || '').trim().slice(0, 500),
    outcomes,
    cta: String(raw?.cta || 'Launch Module →').trim().slice(0, 40),
    entry,
    cover: cover || '',
    version: Math.max(1, Math.round(Number(raw?.version) || 1)),
    status: raw?.status === 'draft' ? 'draft' : 'published',
    fileCount: Math.max(0, Math.round(Number(raw?.fileCount) || 0)),
    totalBytes: Math.max(0, Math.round(Number(raw?.totalBytes) || 0)),
    order: Number.isFinite(Number(raw?.order)) ? Number(raw.order) : 999,
    createdAt: raw?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

async function listAllBlobs(prefix) {
  const all = [];
  let cursor;
  do {
    const page = await list({ prefix, cursor, limit: 1000 });
    if (Array.isArray(page.blobs)) all.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return all;
}

async function mapInBatches(items, batchSize, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const chunk = await Promise.all(items.slice(i, i + batchSize).map(fn));
    out.push(...chunk);
  }
  return out;
}

function localMetaDir() {
  return path.join(LOCAL_ROOT, 'meta');
}

function localMetaPath(pkgId) {
  return path.join(localMetaDir(), `${pkgId}.json`);
}

function localFilePath(pkgId, version, relPath) {
  const root = path.resolve(LOCAL_ROOT, 'files', pkgId, `v${version}`);
  const resolved = path.resolve(root, relPath);
  if (!resolved.startsWith(root + path.sep)) return null;
  return resolved;
}

export async function listPackages({ includeDrafts = true } = {}) {
  let items = [];
  if (hasBlobStorage()) {
    const blobs = await listAllBlobs(META_PREFIX);
    const rawItems = await mapInBatches(blobs, 20, async (b) => {
      try {
        const res = await get(b.pathname, { access: 'private', useCache: false });
        if (!res || res.statusCode !== 200 || !res.stream) return null;
        return await new Response(res.stream).json();
      } catch {
        return null;
      }
    });
    items = rawItems.map(normalizePackageMeta).filter(Boolean);
  } else {
    const dir = localMetaDir();
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
      items = files
        .map((f) => {
          try {
            return normalizePackageMeta(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
          } catch {
            return null;
          }
        })
        .filter(Boolean);
    }
  }

  if (!includeDrafts) {
    items = items.filter((p) => p.status === 'published');
  }

  return items.sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    if (a.order !== b.order) return a.order - b.order;
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
}

export async function getPackageMeta(pkgId) {
  const id = sanitizePkgId(pkgId);
  if (!id) return null;

  if (hasBlobStorage()) {
    try {
      const res = await get(`${META_PREFIX}${id}.json`, { access: 'private', useCache: false });
      if (!res || res.statusCode !== 200 || !res.stream) return null;
      return normalizePackageMeta(await new Response(res.stream).json());
    } catch {
      return null;
    }
  }

  const p = localMetaPath(id);
  if (!fs.existsSync(p)) return null;
  try {
    return normalizePackageMeta(JSON.parse(fs.readFileSync(p, 'utf8')));
  } catch {
    return null;
  }
}

export async function commitPackageMeta(rawMeta) {
  const meta = normalizePackageMeta(rawMeta);
  if (!meta) throw new Error('Invalid package metadata');

  if (hasBlobStorage()) {
    await put(`${META_PREFIX}${meta.id}.json`, JSON.stringify(meta, null, 2), {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json'
    });
    return meta;
  }

  fs.mkdirSync(localMetaDir(), { recursive: true });
  fs.writeFileSync(localMetaPath(meta.id), JSON.stringify(meta, null, 2), 'utf8');
  return meta;
}

export async function updatePackageMeta(pkgId, patch) {
  const existing = await getPackageMeta(pkgId);
  if (!existing) return null;
  const merged = normalizePackageMeta({
    ...existing,
    ...patch,
    id: existing.id,
    version: existing.version,
    entry: existing.entry,
    cover: patch.cover !== undefined ? patch.cover : existing.cover,
    fileCount: existing.fileCount,
    totalBytes: existing.totalBytes,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString()
  });
  return commitPackageMeta(merged);
}

export async function savePackageFile(pkgId, version, relPath, bodyBuffer, contentType) {
  const id = sanitizePkgId(pkgId);
  const ver = Math.max(1, Math.round(Number(version) || 1));
  const safePath = sanitizeRelativePath(relPath);
  if (!id || !safePath) {
    throw new Error('Invalid package ID or relative file path');
  }
  const mime = contentType || getMimeType(safePath);

  if (hasBlobStorage()) {
    const pathname = `${FILES_PREFIX}${id}/v${ver}/${safePath}`;
    await put(pathname, bodyBuffer, {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: mime
    });
    return { pathname, path: safePath, contentType: mime };
  }

  const fullPath = localFilePath(id, ver, safePath);
  if (!fullPath) throw new Error('Resolved path escaped package root');
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, Buffer.isBuffer(bodyBuffer) ? bodyBuffer : Buffer.from(bodyBuffer));
  return { pathname: fullPath, path: safePath, contentType: mime };
}

export async function readPackageFile(pkgId, version, relPath) {
  const id = sanitizePkgId(pkgId);
  const ver = Math.max(1, Math.round(Number(version) || 1));
  const safePath = sanitizeRelativePath(relPath);
  if (!id || !safePath) return null;

  const mime = getMimeType(safePath);

  if (hasBlobStorage()) {
    try {
      const pathname = `${FILES_PREFIX}${id}/v${ver}/${safePath}`;
      const res = await get(pathname, { access: 'private', useCache: false });
      if (!res || res.statusCode !== 200 || !res.stream) return null;
      return {
        stream: res.stream,
        contentType: mime
      };
    } catch {
      return null;
    }
  }

  const fullPath = localFilePath(id, ver, safePath);
  if (!fullPath || !fs.existsSync(fullPath)) return null;
  const stat = fs.statSync(fullPath);
  if (!stat.isFile()) return null;
  return {
    buffer: fs.readFileSync(fullPath),
    contentType: mime
  };
}

export async function deletePackage(pkgId) {
  const id = sanitizePkgId(pkgId);
  if (!id) return false;

  if (hasBlobStorage()) {
    const [metaBlobs, fileBlobs] = await Promise.all([
      listAllBlobs(`${META_PREFIX}${id}.json`),
      listAllBlobs(`${FILES_PREFIX}${id}/`)
    ]);
    const urls = [...metaBlobs, ...fileBlobs].map((b) => b.url);
    // Delete in batches of 100
    for (let i = 0; i < urls.length; i += 100) {
      await del(urls.slice(i, i + 100));
    }
    return true;
  }

  const metaP = localMetaPath(id);
  if (fs.existsSync(metaP)) fs.unlinkSync(metaP);
  const filesDir = path.resolve(LOCAL_ROOT, 'files', id);
  if (fs.existsSync(filesDir)) fs.rmSync(filesDir, { recursive: true, force: true });
  return true;
}

export function injectPackageRuntimeHtml(
  rawHtml,
  { pkgId, version, locked = false, scrubUrl = false } = {}
) {
  let html = String(rawHtml || '');
  // Strip any pre-existing <base> tag so package relative resolution is deterministic
  html = html.replace(/<base\b[^>]*>/gi, '');

  const baseHref = `/pkg/${encodeURIComponent(pkgId)}/v${Number(version) || 1}/`;
  const parts = [`<base href="${baseHref}" />`];

  if (locked) {
    parts.push(
      `<script>document.documentElement.classList.add('locked-session');</script>`,
      `<style>html.locked-session #btn-back-portal, html.locked-session .back-pill, html.locked-session .back-link, html.locked-session a[href="/"] { display: none !important; }</style>`
    );
  }

  if (scrubUrl) {
    parts.push(
      `<script>try{if(location.pathname.indexOf('/v/')===0||location.pathname.indexOf('/s/')===0){history.replaceState(null,'','/session');}}catch(e){}</script>`
    );
  }

  const injection = `\n    ${parts.join('\n    ')}\n`;
  const headMatch = html.match(/<head\b[^>]*>/i);
  if (headMatch) {
    const idx = headMatch.index + headMatch[0].length;
    return html.slice(0, idx) + injection + html.slice(idx);
  }
  return injection + html;
}
