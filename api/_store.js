import { put, list, get, del } from '@vercel/blob';
import {
  deterministicTokenForCode,
  encryptSessionLinkPayload,
  generateLinkId,
  generateSessionToken
} from './_sessionAuth.js';
import { getPackageMeta, listPackages } from './_packageStore.js';

export const GAME_CATALOG = {
  'eyewear-entrepreneur': {
    id: 'eyewear-entrepreneur',
    title: 'Optic Emporium — Eyewear Game',
    shortTitle: 'Optic Emporium',
    icon: '🎮',
    path: '/pkg/eyewear-entrepreneur/v1/'
  },
  'little-botanist-garden': {
    id: 'little-botanist-garden',
    title: 'Little Botanist Garden — From Seed to Plant',
    shortTitle: 'Little Botanist',
    icon: '🌻',
    path: '/pkg/little-botanist-garden/v1/'
  },
  'real-botany-lab': {
    id: 'real-botany-lab',
    title: 'Real Botanist Lab — Photo Plant Cycle & Counter (1–30)',
    shortTitle: 'Real Botanist Lab',
    icon: '📸',
    path: '/pkg/real-botany-lab/v1/'
  },
  'petal-market': {
    id: 'petal-market',
    title: 'Petal Market — Flower Shop Maths & Counting',
    shortTitle: 'Petal Market',
    icon: '🌸',
    path: '/pkg/petal-market/v1/'
  },
  'smart-food-shopper': {
    id: 'smart-food-shopper',
    title: 'The Smart Food Shopper — Supermarket Adventure',
    shortTitle: 'Smart Food Shopper',
    icon: '🛒',
    path: '/pkg/smart-food-shopper/v1/'
  },
  'hydro-power-game': {
    id: 'hydro-power-game',
    title: 'HydroForge 3D — Hydroelectric Power Plant',
    shortTitle: 'HydroForge 3D',
    icon: '💧',
    path: '/pkg/hydro-power-game/v1/'
  },
  'eye-explorer': {
    id: 'eye-explorer',
    title: '3D Human Eye Explorer',
    shortTitle: '3D Eye Explorer',
    icon: '👁️',
    path: '/pkg/eye-explorer/v1/'
  },
  'plant-explorer': {
    id: 'plant-explorer',
    title: 'Plant Explorer 3D — Interactive Plant Model',
    shortTitle: 'Plant Explorer 3D',
    icon: '🌱',
    path: '/pkg/plant-explorer/v1/'
  },
  'digestive-explorer': {
    id: 'digestive-explorer',
    title: '3D Human Digestive System — Interactive Anatomy',
    shortTitle: '3D Digestive System',
    icon: '🧬',
    path: '/pkg/digestive-explorer/v1/'
  },
  'digestive-process': {
    id: 'digestive-process',
    title: '3D Digestion System Complete Process',
    shortTitle: '3D Digestion Process',
    icon: '🧬',
    path: '/pkg/digestive-process/v1/'
  },
  'digestive-skeleton': {
    id: 'digestive-skeleton',
    title: '3D Digestive System & Skeleton — Full Atlas',
    shortTitle: '3D Digestion + Bones',
    icon: '🦴',
    path: '/pkg/digestive-skeleton/v1/'
  },
  'digestive-body': {
    id: 'digestive-body',
    title: '3D Human Body & Digestion — Full Silhouette',
    shortTitle: '3D Human Body',
    icon: '🧍',
    path: '/pkg/digestive-body/v1/'
  },
  'unit-economics': {
    id: 'unit-economics',
    title: 'Unit Economics & Break-Even Lab',
    shortTitle: 'Unit Economics Lab',
    icon: '📊',
    path: '/pkg/unit-economics/v1/'
  }
};

export function resolveGameMeta(gameId) {
  const key = String(gameId || '').trim().toLowerCase();
  if (GAME_CATALOG[key]) return GAME_CATALOG[key];
  if (key && /^[a-z0-9-]{2,64}$/.test(key)) {
    return {
      id: key,
      title: key,
      shortTitle: key,
      icon: '📦',
      path: `/pkg/${key}/v1/`
    };
  }
  return GAME_CATALOG['eyewear-entrepreneur'];
}

export async function resolvePackageOrFallback(gameId) {
  const key = String(gameId || '').trim().toLowerCase();
  const pkg = await getPackageMeta(key);
  if (pkg) {
    return {
      id: pkg.id,
      title: pkg.title,
      shortTitle: pkg.shortTitle || pkg.title,
      icon: pkg.icon || '📦',
      path: `/pkg/${pkg.id}/v${pkg.version}/`,
      version: pkg.version,
      entry: pkg.entry,
      status: pkg.status
    };
  }
  return { ...resolveGameMeta(key), version: 1, entry: 'index.html', status: 'published' };
}

export async function listAvailablePackages() {
  const pkgs = await listPackages({ includeDrafts: true });
  if (pkgs.length > 0) return pkgs;
  return Object.values(GAME_CATALOG);
}

export function normalizeInvite(inv) {
  const rawPkgId = String(inv?.pkgId || inv?.gameId || 'eyewear-entrepreneur')
    .trim()
    .toLowerCase();
  const meta = resolveGameMeta(rawPkgId);
  const code = String(inv?.code || 'SEED2026').trim().toUpperCase();
  const id = String(inv?.id || '').trim() || `lnk_${deterministicTokenForCode(code)}`;
  const rawToken = String(inv?.sessionToken || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const sessionToken = rawToken.length >= 8 ? rawToken : deterministicTokenForCode(code);
  const expiresAt = inv?.expiresAt ? String(inv.expiresAt) : null;
  const expMs = expiresAt ? new Date(expiresAt).getTime() : 0;

  let encryptedToken = String(inv?.encryptedToken || '').trim();
  if (encryptedToken.length < 48) {
    encryptedToken = encryptSessionLinkPayload({
      linkId: id,
      code,
      pkgId: meta.id,
      exp: Number.isFinite(expMs) ? expMs : 0
    });
  }

  return {
    id,
    code,
    sessionToken,
    encryptedToken,
    title: String(inv?.title || 'Seedstone Optics & Entrepreneurship Challenge').trim(),
    pkgId: meta.id,
    gameId: meta.id,
    gameTitle: inv?.gameTitle || meta.title,
    gameShortTitle: inv?.gameShortTitle || meta.shortTitle,
    gameIcon: inv?.gameIcon || meta.icon,
    gamePath: inv?.gamePath || meta.path,
    expiresAt: expiresAt && Number.isFinite(expMs) ? new Date(expMs).toISOString() : null,
    createdAt: inv?.createdAt || '2026-01-01T00:00:00.000Z'
  };
}

export function createFreshInviteObject({ code, title, gameId, gameMeta, expiresAt = null }) {
  const id = generateLinkId();
  const pkgId = String(gameMeta?.id || gameId || 'eyewear-entrepreneur').trim().toLowerCase();
  const expMs = expiresAt ? new Date(expiresAt).getTime() : 0;
  const encryptedToken = encryptSessionLinkPayload({
    linkId: id,
    code: String(code || '').trim().toUpperCase(),
    pkgId,
    exp: Number.isFinite(expMs) ? expMs : 0
  });

  return normalizeInvite({
    id,
    code,
    sessionToken: generateSessionToken(),
    encryptedToken,
    title,
    pkgId,
    gameId: pkgId,
    gameTitle: gameMeta?.title,
    gameShortTitle: gameMeta?.shortTitle,
    gameIcon: gameMeta?.icon,
    gamePath: gameMeta?.path,
    expiresAt: expMs > 0 ? new Date(expMs).toISOString() : null,
    createdAt: new Date().toISOString()
  });
}

export function normalizeEntry(entry) {
  const meta = resolveGameMeta(entry?.gameId);
  return {
    ...entry,
    gameId: meta.id,
    gameTitle: entry?.gameTitle || meta.shortTitle,
    gameIcon: entry?.gameIcon || meta.icon,
    inviteCode: String(entry?.inviteCode || 'DIRECT').trim().toUpperCase() || 'DIRECT'
  };
}

const DEFAULT_SEED_INVITE = normalizeInvite({
  code: 'SEED2026',
  title: 'Seedstone Optics & Entrepreneurship Challenge',
  gameId: 'eyewear-entrepreneur',
  createdAt: '2026-01-01T00:00:00.000Z'
});

const GLOBAL_FALLBACK = (globalThis.__EXP_LEARNING_DB__ ||= {
  invites: [DEFAULT_SEED_INVITE],
  entries: []
});

const ENTRIES_PREFIX = 'leaderboard/entries/';
const INVITES_PREFIX = 'leaderboard/invites/';

function hasBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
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

async function readPrivateBlobJson(pathname, { useCache = true } = {}) {
  try {
    const res = await get(pathname, { access: 'private', useCache });
    if (!res || res.statusCode !== 200 || !res.stream) return null;
    return await new Response(res.stream).json();
  } catch (err) {
    console.error(`Failed reading blob ${pathname}:`, err);
    return null;
  }
}

async function mapInBatches(items, batchSize, fn) {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    results.push(...(await Promise.all(slice.map(fn))));
  }
  return results;
}

export async function listEntries() {
  if (hasBlobStorage()) {
    const blobs = await listAllBlobs(ENTRIES_PREFIX);
    const rawItems = await mapInBatches(blobs, 25, (b) =>
      readPrivateBlobJson(b.pathname, { useCache: false })
    );
    return rawItems.filter((item) => item && item.id).map(normalizeEntry);
  }
  return GLOBAL_FALLBACK.entries.map(normalizeEntry);
}

export async function saveEntry(rawEntry) {
  const entry = normalizeEntry(rawEntry);
  if (hasBlobStorage()) {
    await put(`${ENTRIES_PREFIX}${entry.id}.json`, JSON.stringify(entry), {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json'
    });
    return entry;
  }
  const existingIdx = GLOBAL_FALLBACK.entries.findIndex((e) => e.id === entry.id);
  if (existingIdx >= 0) GLOBAL_FALLBACK.entries[existingIdx] = entry;
  else GLOBAL_FALLBACK.entries.push(entry);
  return entry;
}

export async function deleteEntryById(id) {
  if (hasBlobStorage()) {
    if (id === 'ALL') {
      const blobs = await listAllBlobs(ENTRIES_PREFIX);
      if (blobs.length > 0) await del(blobs.map((b) => b.url));
      return;
    }
    if (id) {
      const cleanId = String(id).replace(/[^a-zA-Z0-9_-]/g, '');
      const blobs = await listAllBlobs(`${ENTRIES_PREFIX}${cleanId}.json`);
      if (blobs.length > 0) await del(blobs.map((b) => b.url));
    }
    return;
  }

  if (id === 'ALL') GLOBAL_FALLBACK.entries = [];
  else if (id) GLOBAL_FALLBACK.entries = GLOBAL_FALLBACK.entries.filter((e) => e.id !== id);
}

export async function listInvites() {
  if (hasBlobStorage()) {
    const blobs = await listAllBlobs(INVITES_PREFIX);
    const rawInvites = await mapInBatches(blobs, 25, (b) =>
      readPrivateBlobJson(b.pathname, { useCache: false })
    );
    const valid = rawInvites.filter((inv) => inv && inv.code).map(normalizeInvite);
    if (!valid.some((i) => i.code === DEFAULT_SEED_INVITE.code)) {
      valid.push(DEFAULT_SEED_INVITE);
    }
    valid.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return valid;
  }
  return GLOBAL_FALLBACK.invites.map(normalizeInvite);
}

export async function findInviteByTokenOrCode(tokenOrCode) {
  const clean = String(tokenOrCode || '').trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  const upper = clean.toUpperCase();
  const invites = await listInvites();
  return (
    invites.find((inv) => inv.id === clean) ||
    invites.find((inv) => inv.sessionToken === lower) ||
    invites.find((inv) => inv.code === upper) ||
    null
  );
}

export async function saveInvite(rawInvite) {
  const invite = normalizeInvite(rawInvite);
  if (hasBlobStorage()) {
    await put(`${INVITES_PREFIX}${invite.code}.json`, JSON.stringify(invite), {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json'
    });
    return invite;
  }
  const idx = GLOBAL_FALLBACK.invites.findIndex((i) => i.code === invite.code);
  if (idx >= 0) GLOBAL_FALLBACK.invites[idx] = invite;
  else GLOBAL_FALLBACK.invites.unshift(invite);
  return invite;
}

export async function deleteInviteByCode(code) {
  const cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleanCode || cleanCode === DEFAULT_SEED_INVITE.code) return;

  if (hasBlobStorage()) {
    const blobs = await listAllBlobs(`${INVITES_PREFIX}${cleanCode}.json`);
    if (blobs.length > 0) await del(blobs.map((b) => b.url));
    return;
  }
  GLOBAL_FALLBACK.invites = GLOBAL_FALLBACK.invites.filter((i) => i.code !== cleanCode);
}

export function sanitizePhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}
