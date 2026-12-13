import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const brandingDataFile = path.join(rootDir, 'src', 'data', 'brandingData.ts');
const androidPublicDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'public');
const androidAssetsDir = path.join(androidPublicDir, 'assets');
const androidAiStudioDir = path.join(androidPublicDir, 'assets', 'aistudio');

function run(command) {
  execSync(command, { cwd: rootDir, stdio: 'inherit' });
}

function getDirSize(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += getDirSize(full);
    } else {
      total += fs.statSync(full).size;
    }
  }
  return total;
}

function removeIfExists(targetPath) {
  if (!fs.existsSync(targetPath)) return 0;
  const stat = fs.statSync(targetPath);
  const size = stat.isDirectory() ? getDirSize(targetPath) : stat.size;
  fs.rmSync(targetPath, { recursive: true, force: true });
  return size;
}

/**
 * Extracts active `/assets/aistudio/<filename>` references from brandingData.ts
 * so Android keeps all live hero slides while pruning unreferenced screenshots/uploads.
 */
function getReferencedAiStudioFiles() {
  const referenced = new Set();
  if (!fs.existsSync(brandingDataFile)) return referenced;
  const content = fs.readFileSync(brandingDataFile, 'utf8');
  const matches = content.matchAll(/\/assets\/aistudio\/([A-Za-z0-9._-]+)/g);
  for (const m of matches) {
    if (m[1]) referenced.add(m[1]);
  }
  return referenced;
}

console.log('1/4 Cleaning stale dist/ and Android web assets...');
removeIfExists(distDir);
removeIfExists(androidPublicDir);

console.log('2/4 Building fresh production web bundle...');
run('npm run build');

console.log('3/4 Syncing Capacitor Android project...');
run('npx cap sync android');

console.log('4/4 Pruning web-only PWA/SEO files and unreferenced uploads from Android assets...');
let bytesRemoved = 0;

if (fs.existsSync(androidAssetsDir)) {
  for (const fileName of fs.readdirSync(androidAssetsDir)) {
    if (/^ort.*\.(wasm|js|mjs)$/i.test(fileName)) {
      bytesRemoved += removeIfExists(path.join(androidAssetsDir, fileName));
    }
  }
}

// Keep ONLY actively referenced hero/brand files inside assets/aistudio/
const referencedAiStudioFiles = getReferencedAiStudioFiles();
let keptAiStudioCount = 0;
if (fs.existsSync(androidAiStudioDir)) {
  for (const fileName of fs.readdirSync(androidAiStudioDir)) {
    if (referencedAiStudioFiles.has(fileName)) {
      keptAiStudioCount += 1;
    } else {
      bytesRemoved += removeIfExists(path.join(androidAiStudioDir, fileName));
    }
  }
}

const webOnlyEntries = [
  'sw.js',
  'sw-notifications.js',
  'manifest.webmanifest',
  'robots.txt',
  'og-share.png',
  'og-share-v2.png',
  '.well-known',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
  'apple-touch-icon.png',
  'favicon-32x32.png',
  'favicon-64x64.png',
];

for (const entry of webOnlyEntries) {
  bytesRemoved += removeIfExists(path.join(androidPublicDir, entry));
}

if (fs.existsSync(androidPublicDir)) {
  for (const fileName of fs.readdirSync(androidPublicDir)) {
    if (/^workbox-.*\.js$/i.test(fileName)) {
      bytesRemoved += removeIfExists(path.join(androidPublicDir, fileName));
    }
  }
}

const finalBytes = getDirSize(androidPublicDir);
console.log(
  `Android assets synced cleanly: kept ${keptAiStudioCount} active slide assets | pruned ${(bytesRemoved / (1024 * 1024)).toFixed(2)} MB | final Android web assets size: ${(finalBytes / (1024 * 1024)).toFixed(2)} MB`
);
