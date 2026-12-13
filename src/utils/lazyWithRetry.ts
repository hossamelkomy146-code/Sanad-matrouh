import React from 'react';

const CHUNK_RELOAD_STORAGE_KEY = 'sanad_chunk_reload_v1';
const CHUNK_RELOAD_COOLDOWN_MS = 25_000;

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const msg =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? `${error.name} ${error.message}`
        : String(error);
  const lower = msg.toLowerCase();
  return (
    lower.includes('chunkloaderror') ||
    lower.includes('loading chunk') ||
    lower.includes('loading css chunk') ||
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('unable to preload css')
  );
}

/**
 * Wraps React.lazy with automatic one-shot recovery when a newly deployed PWA
 * invalidates previously hashed chunk URLs in an open customer tab.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      const mod = await importer();
      try {
        window.sessionStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
      } catch {
        // Ignore restricted storage contexts
      }
      return mod;
    } catch (firstError) {
      if (!isChunkLoadError(firstError)) {
        throw firstError;
      }

      // Brief retry once before forcing a single clean page reload
      try {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        const retryMod = await importer();
        try {
          window.sessionStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
        } catch {
          // Ignore restricted storage contexts
        }
        return retryMod;
      } catch (secondError) {
        const now = Date.now();
        let lastReloadAt = 0;
        try {
          lastReloadAt = Number(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || '0');
        } catch {
          lastReloadAt = 0;
        }

        if (!Number.isFinite(lastReloadAt) || now - lastReloadAt > CHUNK_RELOAD_COOLDOWN_MS) {
          try {
            window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
          } catch {
            // Ignore restricted storage contexts
          }
          window.location.reload();
          // Keep Suspense pending while browser reloads to avoid flashing an error UI
          return new Promise<{ default: T }>(() => {});
        }

        throw secondError;
      }
    }
  });
}
