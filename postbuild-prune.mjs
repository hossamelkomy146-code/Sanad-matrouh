import fs from 'fs';
import os from 'os';
import path from 'path';

const cwd = process.cwd();

function rmForce(target) {
  try {
    if (target && fs.existsSync(target)) {
      fs.rmSync(target, { recursive: true, force: true });
    }
  } catch {
    // ignore permission or race errors
  }
}

// Always clean transient Vite/npm caches so they never accumulate in the workspace
for (const tmpCache of [
  path.join(cwd, 'node_modules', '.vite'),
  path.join(cwd, 'node_modules', '.vite-temp'),
  process.env.npm_config_cache,
  process.env.NPM_CONFIG_CACHE,
  '/tmp/.npm-cache',
  '/tmp/node-compile-cache',
]) {
  rmForce(tmpCache);
}

// Always purge archived chat video logs & temporary media frames under .aistudio/artifacts/brain/*
// (these can grow to 750+ MB after container hydration and trigger the 250 MB Cloud Run publish limit)
try {
  const brainRoot = path.join(cwd, '.aistudio', 'artifacts', 'brain');
  if (fs.existsSync(brainRoot)) {
    for (const entry of fs.readdirSync(brainRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const brainDir = path.join(brainRoot, entry.name);
      rmForce(path.join(brainDir, '.system_generated', 'logs', 'media'));
      rmForce(path.join(brainDir, '.tempmediaStorage'));
    }
  }
} catch {
  // ignore permission errors
}

// Remove any straggler .webp files under public/assets/ already packed inside public/assets-bundle.pack
try {
  const packPath = path.join(cwd, 'public', 'assets-bundle.pack');
  const assetsDir = path.join(cwd, 'public', 'assets');
  if (fs.existsSync(packPath) && fs.existsSync(assetsDir)) {
    const fd = fs.openSync(packPath, 'r');
    try {
      const hdr = Buffer.alloc(8);
      fs.readSync(fd, hdr, 0, 8, 0);
      if (hdr.toString('ascii', 0, 4) === 'SNDP') {
        const idxLen = hdr.readUInt32BE(4);
        const idxBuf = Buffer.alloc(idxLen);
        fs.readSync(fd, idxBuf, 0, idxLen, 8);
        const packIndex = JSON.parse(idxBuf.toString('utf8'));
        const prunePackedWebps = (dir) => {
          for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, ent.name);
            if (ent.isDirectory()) {
              prunePackedWebps(full);
              try {
                if (full !== assetsDir && fs.readdirSync(full).length === 0) {
                  fs.rmdirSync(full);
                }
              } catch {
                // ignore
              }
            } else if (ent.name.endsWith('.webp')) {
              const rel = '/' + path.relative(path.join(cwd, 'public'), full).replace(/\\/g, '/');
              if (Object.prototype.hasOwnProperty.call(packIndex, rel)) {
                rmForce(full);
              }
            }
          }
        };
        prunePackedWebps(assetsDir);
      }
    } finally {
      fs.closeSync(fd);
    }
  }
} catch {
  // ignore
}

// Never prune devDependencies/src inside the live AI Studio dev sandbox — only during isolated production publish builds.
const isDevSandbox =
  Boolean(process.env.CONTROL_PLANE_PORT) ||
  (typeof process.env.K_SERVICE === 'string' && process.env.K_SERVICE.startsWith('ais-dev-'));

if (isDevSandbox) {
  console.log('[postbuild-prune] Dev sandbox detected — cleared transient caches and archived media while keeping devDependencies and src intact.');
  process.exit(0);
}

console.log('[postbuild-prune] Production publish build detected — trimming dev-only weight and caches...');

// 1. Deterministically keep ONLY recursive runtime dependencies declared in package.json "dependencies"
// (Works cleanly with both npm and bun without invoking npm prune or re-populating ~/.npm cache)
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
  const nmPath = fs.realpathSync(path.join(cwd, 'node_modules'));
  const keep = new Set();

  function collectDeps(pkgName) {
    if (!pkgName || keep.has(pkgName)) return;
    const pkgDir = path.join(nmPath, pkgName);
    if (!fs.existsSync(pkgDir)) return;
    keep.add(pkgName);
    try {
      const p = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
      for (const dep of Object.keys(p.dependencies || {})) {
        collectDeps(dep);
      }
      for (const dep of Object.keys(p.optionalDependencies || {})) {
        collectDeps(dep);
      }
    } catch {
      // ignore malformed package.json
    }
  }

  for (const dep of Object.keys(pkg.dependencies || {})) {
    collectDeps(dep);
  }

  if (keep.size > 0) {
    let removedCount = 0;
    for (const entry of fs.readdirSync(nmPath, { withFileTypes: true })) {
      const name = entry.name;
      if (name === '.package-lock.json') continue;
      if (name === '.bin' || name === '.cache' || name === '.vite') {
        rmForce(path.join(nmPath, name));
        continue;
      }
      if (name.startsWith('@')) {
        const scopeDir = path.join(nmPath, name);
        let remaining = 0;
        for (const sub of fs.readdirSync(scopeDir, { withFileTypes: true })) {
          const fullName = `${name}/${sub.name}`;
          if (!keep.has(fullName)) {
            rmForce(path.join(scopeDir, sub.name));
            removedCount++;
          } else {
            remaining++;
          }
        }
        if (remaining === 0) {
          rmForce(scopeDir);
        }
      } else if (!keep.has(name)) {
        rmForce(path.join(nmPath, name));
        removedCount++;
      }
    }
    console.log(`[postbuild-prune] Kept ${keep.size} prod packages, removed ${removedCount} dev packages.`);
  }
} catch (err) {
  console.warn('[postbuild-prune] Direct node_modules cleanup skipped:', err?.message || err);
}

// 2. Remove already-compiled frontend source files (preserve src/assets because server.ts serves /src/assets)
const srcDir = path.join(cwd, 'src');
if (fs.existsSync(srcDir)) {
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.name === 'assets') continue;
    rmForce(path.join(srcDir, entry.name));
  }
}

// 3. Remove dev/non-runtime files if present in the build container
const nonRuntimePaths = [
  '.aistudio',
  'android',
  'scripts',
  '.github',
  'dev-dist',
  'bun.lock',
  'package-lock.json',
  'firebase-blueprint.json',
  'firestore.rules',
  'security_spec.md',
  'STORE_PUBLISHING_GUIDE.md',
  'capacitor.config.ts',
  'eslint.config.mjs',
  'tsconfig.json',
  'vite.config.ts',
  'postinstall-trim.mjs',
];
for (const rel of nonRuntimePaths) {
  rmForce(path.join(cwd, rel));
}

// 4. Clear package manager & build caches so they never bloat the Cloud Run production image
const homeDir = os.homedir();
const cacheDirs = [
  process.env.npm_config_cache,
  process.env.NPM_CONFIG_CACHE,
  process.env.XDG_CACHE_HOME,
  process.env.BUN_INSTALL_CACHE_DIR,
  path.join(homeDir, '.npm'),
  path.join(homeDir, '.bun', 'install', 'cache'),
  path.join(homeDir, '.cache'),
  '/root/.npm',
  '/root/.bun/install/cache',
  '/root/.cache',
  '/tmp/.npm-cache',
  '/tmp/.vite-cache',
  '/tmp/node-compile-cache',
];
for (const dir of cacheDirs) {
  rmForce(dir);
}

console.log('[postbuild-prune] Production build cleanup complete.');
