/**
 * Persistent two-tier client cache (In-Memory + IndexedDB) for public, read-heavy
 * Firestore storefront collections (products, categories, slides, partners, ratings, promotions).
 *
 * Designed to slash Firestore read volume by 90%+ under high concurrent traffic
 * (e.g. thousands of simultaneous shoppers) without hitting localStorage's 5MB quota
 * or interfering with Firestore's long-polling transport.
 */

export const PUBLIC_CACHE_INVALIDATED_EVENT = 'sanad:public-cache-invalidated';

const IDB_NAME = 'sanad_public_cache_v1';
const IDB_STORE = 'entries';
const IDB_VERSION = 1;
const MAX_STALE_AGE_MS = 24 * 60 * 60 * 1000; // Discard entries older than 24h

interface StoredCacheEntry<T> {
  key: string;
  savedAt: number;
  data: T;
}

interface SerializedTimestamp {
  __sanadTs: true;
  seconds: number;
  nanoseconds: number;
  ms: number;
}

const memoryCache = new Map<string, StoredCacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
let idbPromise: Promise<IDBDatabase | null> | null = null;

function isTimestampLike(val: unknown): val is {
  seconds: number;
  nanoseconds: number;
  toMillis: () => number;
} {
  return (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  );
}

function isSerializedTimestamp(val: unknown): val is SerializedTimestamp {
  return (
    typeof val === 'object' &&
    val !== null &&
    (val as { __sanadTs?: unknown }).__sanadTs === true &&
    typeof (val as { ms?: unknown }).ms === 'number'
  );
}

function sanitizeForCache(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;

  if (isTimestampLike(value)) {
    const ms = value.toMillis();
    const seconds =
      typeof value.seconds === 'number' ? value.seconds : Math.floor(ms / 1000);
    const nanoseconds =
      typeof value.nanoseconds === 'number' ? value.nanoseconds : (ms % 1000) * 1_000_000;
    return {
      __sanadTs: true,
      seconds,
      nanoseconds,
      ms,
    } satisfies SerializedTimestamp;
  }

  if (value instanceof Date) {
    const ms = value.getTime();
    return {
      __sanadTs: true,
      seconds: Math.floor(ms / 1000),
      nanoseconds: (ms % 1000) * 1_000_000,
      ms,
    } satisfies SerializedTimestamp;
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeForCache);
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'function' || v === undefined) continue;
    out[k] = sanitizeForCache(v);
  }
  return out;
}

function hydrateFromCache(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;

  if (isSerializedTimestamp(value)) {
    const { seconds, nanoseconds, ms } = value;
    return {
      seconds,
      nanoseconds,
      toMillis: () => ms,
      toDate: () => new Date(ms),
    };
  }

  if (Array.isArray(value)) {
    return value.map(hydrateFromCache);
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = hydrateFromCache(v);
  }
  return out;
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (idbPromise) return idbPromise;

  idbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return idbPromise;
}

async function readFromIdb<T>(key: string): Promise<StoredCacheEntry<T> | null> {
  const db = await openCacheDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const entry = req.result as StoredCacheEntry<unknown> | undefined;
        if (!entry || typeof entry.savedAt !== 'number') {
          resolve(null);
          return;
        }
        resolve({
          key: entry.key,
          savedAt: entry.savedAt,
          data: hydrateFromCache(entry.data) as T,
        });
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIdb<T>(entry: StoredCacheEntry<T>): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put({
        key: entry.key,
        savedAt: entry.savedAt,
        data: sanitizeForCache(entry.data),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function deleteFromIdb(keys?: string[]): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      if (!keys || keys.length === 0) {
        store.clear();
      } else {
        for (const k of keys) {
          store.delete(k);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface PublicCacheLookup<T> {
  data: T;
  isFresh: boolean;
  savedAt: number;
}

export async function getCachedPublicData<T>(
  key: string,
  ttlMs: number
): Promise<PublicCacheLookup<T> | null> {
  const now = Date.now();
  const mem = memoryCache.get(key) as StoredCacheEntry<T> | undefined;
  if (mem) {
    const age = now - mem.savedAt;
    if (age <= MAX_STALE_AGE_MS) {
      return {
        data: mem.data,
        isFresh: age <= ttlMs,
        savedAt: mem.savedAt,
      };
    }
    memoryCache.delete(key);
  }

  const persisted = await readFromIdb<T>(key);
  if (!persisted) return null;

  const age = now - persisted.savedAt;
  if (age > MAX_STALE_AGE_MS) {
    void deleteFromIdb([key]);
    return null;
  }

  memoryCache.set(key, persisted as StoredCacheEntry<unknown>);
  return {
    data: persisted.data,
    isFresh: age <= ttlMs,
    savedAt: persisted.savedAt,
  };
}

export async function setCachedPublicData<T>(key: string, data: T): Promise<void> {
  const entry: StoredCacheEntry<T> = {
    key,
    savedAt: Date.now(),
    data,
  };
  memoryCache.set(key, entry as StoredCacheEntry<unknown>);
  await writeToIdb(entry);
}

/**
 * Deduplicates concurrent one-shot fetches for the same cache key (e.g., StrictMode double-mounts).
 */
export function dedupePublicFetch<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const existing = inFlightRequests.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = fetcher().finally(() => {
    inFlightRequests.delete(key);
  });
  inFlightRequests.set(key, promise);
  return promise;
}

/**
 * Invalidates specific cache keys (or all keys if omitted) across memory + IndexedDB
 * and notifies active hooks so fresh data is fetched immediately.
 */
export function invalidatePublicCache(keys?: string[]): void {
  if (!keys || keys.length === 0) {
    memoryCache.clear();
  } else {
    for (const k of keys) {
      memoryCache.delete(k);
    }
  }
  void deleteFromIdb(keys);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<{ keys?: string[] }>(PUBLIC_CACHE_INVALIDATED_EVENT, {
        detail: { keys },
      })
    );
  }
}
