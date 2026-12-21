import fs from 'node:fs';
import path from 'node:path';
import { build as viteBuild } from 'vite';
import react from '@vitejs/plugin-react';
import { zipSync } from 'fflate';
import { MODULE_MANIFESTS } from './moduleManifests.mjs';
import {
  commitPackageMeta,
  getMimeType,
  savePackageFile
} from '../api/_packageStore.js';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const TMP_ROOT = path.join(REPO_ROOT, '.pack-tmp');
const ZIPS_ROOT = path.join(REPO_ROOT, 'packages-zips');
const LOCAL_PKG_ROOT = path.join(REPO_ROOT, '.data', 'packages');

function loadEnvLocal() {
  const envPath = path.join(REPO_ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required asset: ${src}`);
  }
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry === '.DS_Store' || entry.startsWith('._')) continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function collectFiles(dir, baseDir = dir, out = []) {
  for (const entry of fs.readdirSync(dir)) {
    if (entry === '.DS_Store' || entry.startsWith('._')) continue;
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      collectFiles(full, baseDir, out);
    } else if (stat.isFile()) {
      const rel = path.relative(baseDir, full).replace(/\\/g, '/');
      out.push({ full, rel, size: stat.size });
    }
  }
  return out;
}

function rewriteBuiltPaths(pkgDir) {
  const files = collectFiles(pkgDir);
  for (const f of files) {
    const ext = path.extname(f.rel).toLowerCase();
    if (ext === '.html') {
      let txt = fs.readFileSync(f.full, 'utf8');
      txt = txt
        .replace(/\.\.\/assets\//g, './assets/')
        .replace(/(['"(])\/assets\//g, '$1./assets/')
        .replace(/(['"(])\/anatomy\//g, '$1./anatomy/');
      fs.writeFileSync(f.full, txt, 'utf8');
    } else if (ext === '.js' || ext === '.mjs') {
      let txt = fs.readFileSync(f.full, 'utf8');
      txt = txt
        .replace(/(['"`])\/assets\//g, '$1./assets/')
        .replace(/(['"`])\/anatomy\//g, '$1./anatomy/');
      // Normalize digestive loaders that concatenate `${base}anatomy/...` where Vite BASE_URL is './'
      txt = txt.replace(/import\.meta\.env\.BASE_URL/g, '"./"');
      fs.writeFileSync(f.full, txt, 'utf8');
    } else if (ext === '.css') {
      let txt = fs.readFileSync(f.full, 'utf8');
      // CSS bundles live in assets/*.css, so /assets/ becomes ../assets/
      if (f.rel.startsWith('assets/')) {
        txt = txt.replace(/url\(\s*(['"]?)\/assets\//g, 'url($1../assets/');
      } else {
        txt = txt.replace(/url\(\s*(['"]?)\/assets\//g, 'url($1./assets/');
      }
      fs.writeFileSync(f.full, txt, 'utf8');
    }
  }
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      await fn(items[i], i);
    }
  });
  await Promise.all(workers);
}

async function packOne(mod, { upload = false } = {}) {
  const pkgOutDir = path.join(TMP_ROOT, mod.id);
  fs.rmSync(pkgOutDir, { recursive: true, force: true });
  fs.mkdirSync(pkgOutDir, { recursive: true });

  console.log(`\n📦 Building standalone package: ${mod.id}...`);
  await viteBuild({
    root: REPO_ROOT,
    configFile: false,
    plugins: [react()],
    base: './',
    publicDir: false,
    logLevel: 'warn',
    build: {
      outDir: pkgOutDir,
      emptyOutDir: true,
      rollupOptions: {
        input: {
          index: path.resolve(REPO_ROOT, mod.entryHtml)
        }
      }
    }
  });

  // Move nested entry HTML (games/*.html or sims/*.html) to root index.html
  const builtEntry = path.join(pkgOutDir, mod.entryHtml);
  const rootEntry = path.join(pkgOutDir, 'index.html');
  if (fs.existsSync(builtEntry) && builtEntry !== rootEntry) {
    fs.copyFileSync(builtEntry, rootEntry);
    fs.rmSync(builtEntry, { force: true });
    // Remove now-empty parent dirs (games/ or sims/)
    const parent = path.dirname(builtEntry);
    if (parent !== pkgOutDir && fs.readdirSync(parent).length === 0) {
      fs.rmdirSync(parent);
    }
  }

  // Copy per-app assets & anatomy files
  for (const cp of mod.assetCopies || []) {
    copyRecursive(path.resolve(REPO_ROOT, cp.from), path.join(pkgOutDir, cp.to));
  }

  // Copy cover thumbnail into package root
  if (mod.coverSrc) {
    copyRecursive(path.resolve(REPO_ROOT, mod.coverSrc), path.join(pkgOutDir, 'cover.jpg'));
  }

  // Rewrite root-relative paths to relative paths under <base href="/pkg/<id>/v1/">
  rewriteBuiltPaths(pkgOutDir);

  // Collect all files and create manifest.json
  const filesBeforeManifest = collectFiles(pkgOutDir);
  const totalBytes = filesBeforeManifest.reduce((s, f) => s + f.size, 0);
  const manifest = {
    id: mod.id,
    title: mod.title,
    shortTitle: mod.shortTitle,
    icon: mod.icon,
    category: mod.category,
    categories: mod.categories,
    featured: mod.featured,
    badge: mod.badge,
    subject: mod.subject,
    description: mod.description,
    outcomes: mod.outcomes,
    cta: mod.cta,
    entry: 'index.html',
    cover: mod.coverSrc ? 'cover.jpg' : '',
    version: 1,
    status: 'published',
    order: mod.order,
    fileCount: filesBeforeManifest.length + 1,
    totalBytes,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: new Date().toISOString()
  };

  fs.writeFileSync(path.join(pkgOutDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  const allFiles = collectFiles(pkgOutDir);
  manifest.fileCount = allFiles.length;
  manifest.totalBytes = allFiles.reduce((s, f) => s + f.size, 0);

  // Build portable .zip file
  fs.mkdirSync(ZIPS_ROOT, { recursive: true });
  const zipObj = {};
  for (const f of allFiles) {
    zipObj[f.rel] = new Uint8Array(fs.readFileSync(f.full));
  }
  const zipped = zipSync(zipObj, { level: 6 });
  const zipPath = path.join(ZIPS_ROOT, `${mod.id}.zip`);
  fs.writeFileSync(zipPath, zipped);

  // Always write local .data/packages/ copy for immediate localhost testing
  const localFilesDir = path.join(LOCAL_PKG_ROOT, 'files', mod.id, 'v1');
  fs.rmSync(localFilesDir, { recursive: true, force: true });
  for (const f of allFiles) {
    const dest = path.join(localFilesDir, f.rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(f.full, dest);
  }
  const localMetaDir = path.join(LOCAL_PKG_ROOT, 'meta');
  fs.mkdirSync(localMetaDir, { recursive: true });
  fs.writeFileSync(path.join(localMetaDir, `${mod.id}.json`), JSON.stringify(manifest, null, 2), 'utf8');

  console.log(
    `   ✓ Packed ${mod.id}.zip (${allFiles.length} files, ${(manifest.totalBytes / 1024 / 1024).toFixed(2)} MB raw, ${(zipped.byteLength / 1024 / 1024).toFixed(2)} MB zip)`
  );

  // Upload to Private Vercel Blob when --upload is requested
  if (upload) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new Error('BLOB_READ_WRITE_TOKEN missing! Run `npx vercel env pull .env.local` first.');
    }
    let done = 0;
    await runPool(allFiles, 8, async (f) => {
      const buf = fs.readFileSync(f.full);
      await savePackageFile(mod.id, 1, f.rel, buf, getMimeType(f.rel));
      done += 1;
      if (done === allFiles.length || done % 15 === 0) {
        process.stdout.write(`\r   ↑ Uploading to Private Blob: ${done}/${allFiles.length} files`);
      }
    });
    process.stdout.write('\n');
    await commitPackageMeta(manifest);
    console.log(`   ☁️ Uploaded & committed ${mod.id} to Private Vercel Blob!`);
  }
}

async function main() {
  loadEnvLocal();
  const args = process.argv.slice(2);
  const upload = args.includes('--upload');
  const onlyArg = args.find((a) => a.startsWith('--only='));
  const onlyId = onlyArg ? onlyArg.slice('--only='.length).trim() : '';

  const targets = onlyId
    ? MODULE_MANIFESTS.filter((m) => m.id === onlyId)
    : MODULE_MANIFESTS;

  if (targets.length === 0) {
    console.error(`No module found matching --only=${onlyId}`);
    process.exit(1);
  }

  for (const mod of targets) {
    await packOne(mod, { upload });
  }

  fs.rmSync(TMP_ROOT, { recursive: true, force: true });
  console.log(`\n✅ Done! Processed ${targets.length} package(s)${upload ? ' and uploaded to Private Vercel Blob' : ''}.`);
}

main().catch((err) => {
  console.error('\n❌ Pack failed:', err);
  process.exit(1);
});
