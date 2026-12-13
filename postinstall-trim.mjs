import fs from 'fs';
import os from 'os';
import path from 'path';

const nmDir = path.resolve(process.cwd(), 'node_modules');
if (!fs.existsSync(nmDir)) {
  process.exit(0);
}

const isDevSandbox =
  Boolean(process.env.CONTROL_PLANE_PORT) ||
  (typeof process.env.K_SERVICE === 'string' && process.env.K_SERVICE.startsWith('ais-dev-'));

let removedBytes = 0;
let removedFiles = 0;

function rmSafe(target) {
  if (!fs.existsSync(target)) return;
  try {
    const stat = fs.lstatSync(target);
    if (stat.isDirectory() && !stat.isSymbolicLink()) {
      for (const entry of fs.readdirSync(target)) {
        rmSafe(path.join(target, entry));
      }
      fs.rmSync(target, { recursive: true, force: true });
    } else {
      removedBytes += stat.size;
      removedFiles += 1;
      fs.rmSync(target, { force: true });
    }
  } catch {
    // ignore read-only or race errors
  }
}

// 1. Remove orphaned packages not listed in package.json (e.g. legacy tsx/esbuild)
try {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
  const declared = new Set([
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
  ]);
  for (const orphan of ['tsx', 'esbuild', '@esbuild', 'escalade']) {
    if (!declared.has(orphan)) {
      rmSafe(path.join(nmDir, orphan));
    }
  }
} catch {
  // ignore
}

// 2. Remove unused non-browser Firebase & platform bundles (RN, Cordova, Node, gRPC, WASM fallback)
const alwaysUnusedPaths = [
  '@firebase/firestore/dist/index.node.cjs.js',
  '@firebase/firestore/dist/index.node.mjs',
  '@firebase/firestore/dist/index.rn.js',
  '@firebase/firestore/dist/index.cjs.js',
  '@firebase/firestore/dist/lite',
  '@firebase/firestore/dist/pipelines',
  '@firebase/auth/dist/rn',
  '@firebase/auth/dist/cordova',
  '@firebase/auth/dist/node',
  '@firebase/auth/dist/node-esm',
  '@firebase/auth/dist/web-extension-cjs',
  '@firebase/auth/dist/web-extension-esm2017',
  '@firebase/auth/dist/browser-cjs',
  '@firebase/auth/dist/index.webworker.js',
  '@firebase/storage/dist/index.node.cjs.js',
  '@firebase/storage/dist/index.cjs.js',
  '@firebase/storage/dist/index.browser.cjs.js',
  '@firebase/storage/dist/node-esm',
  '@grpc',
  'protobufjs',
  '@tailwindcss/oxide-wasm32-wasi',
  'framer-motion/dist/framer-motion.dev.js',
  'motion/dist/motion.dev.js',
  'pngjs/browser.js',
];
for (const rel of alwaysUnusedPaths) {
  rmSafe(path.join(nmDir, rel));
}

// 3. Remove unused non-English TypeScript compiler localization directories
const tsLib = path.join(nmDir, 'typescript/lib');
if (fs.existsSync(tsLib)) {
  for (const loc of ['cs', 'de', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt-br', 'ru', 'tr', 'zh-cn', 'zh-tw']) {
    rmSafe(path.join(tsLib, loc));
  }
}

// 4. In isolated production publish builds, trim build-unused TypeScript/types/dev React bundles
// directly during `npm install` so the container install layer stays well under 250 MB.
if (!isDevSandbox) {
  const prodBuildUnusedPaths = [
    'typescript',
    '@types',
    'csstype',
    'react-dom/cjs/react-dom-client.development.js',
    'react-dom/cjs/react-dom-profiling.development.js',
    'react-dom/cjs/react-dom-profiling.profiling.js',
    'react-dom/cjs/react-dom-server.browser.development.js',
    'react-dom/cjs/react-dom-server.node.development.js',
    'react-dom/cjs/react-dom-server-legacy.browser.development.js',
    'react-dom/cjs/react-dom-server-legacy.node.development.js',
    'react-dom/cjs/react-dom-test-utils.development.js',
    'react-dom/cjs/react-dom.development.js',
    'react/cjs/react.development.js',
    'react/cjs/react-jsx-runtime.development.js',
    'react/cjs/react-jsx-dev-runtime.development.js',
    '@capacitor/app/android',
    '@capacitor/app/ios',
    '@capacitor/core/android',
    '@capacitor/core/ios',
    '@capacitor/splash-screen/android',
    '@capacitor/splash-screen/ios',
    '@capacitor/status-bar/android',
    '@capacitor/status-bar/ios',
  ];
  for (const rel of prodBuildUnusedPaths) {
    rmSafe(path.join(nmDir, rel));
  }
}

// 5. Walk node_modules to strip source maps, docs, internal caches (and .d.ts in prod publish)
function walk(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      if (entry.name === '.cache' || entry.name === '.vite') {
        rmSafe(full);
        continue;
      }
      walk(full);
    } else {
      const lower = entry.name.toLowerCase();
      if (
        lower.endsWith('.map') ||
        lower.endsWith('.md') ||
        (!isDevSandbox && (lower.endsWith('.d.ts') || lower.endsWith('.d.mts') || lower.endsWith('.d.cts')))
      ) {
        rmSafe(full);
      }
    }
  }
}

walk(nmDir);

// 6. Clear npm/bun download caches inside container layers
const homeDir = os.homedir();
for (const cachePath of [
  process.env.npm_config_cache,
  process.env.NPM_CONFIG_CACHE,
  process.env.XDG_CACHE_HOME,
  process.env.BUN_INSTALL_CACHE_DIR,
  path.join(homeDir, '.npm'),
  path.join(homeDir, '.cache'),
  path.join(homeDir, '.bun', 'install', 'cache'),
  '/root/.npm',
  '/root/.cache',
  '/root/.bun/install/cache',
  '/tmp/.npm-cache',
  '/tmp/.vite-cache',
  '/tmp/node-compile-cache',
]) {
  if (cachePath) rmSafe(cachePath);
}

console.log(
  `[postinstall-trim] (${isDevSandbox ? 'dev' : 'prod'}) Removed ${removedFiles} files (${(removedBytes / 1048576).toFixed(1)} MB) from node_modules and caches.`
);
