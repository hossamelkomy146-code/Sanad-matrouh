/* Sanad PWA Service Worker (lightweight native implementation replacing workbox/vite-plugin-pwa) */
try {
  importScripts('/sw-notifications.js');
} catch (_) {
  // Ignore if notification helper is unavailable
}

const CACHE_VERSION = 'sanad-sw-v3';
const FONT_CACHE = 'sanad-fonts-v1';
const IMAGE_CACHE = 'sanad-images-v1';
const CHUNK_CACHE = 'sanad-chunks-v1';
const VALID_CACHES = new Set([CACHE_VERSION, FONT_CACHE, IMAGE_CACHE, CHUNK_CACHE]);

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('sanad-') && !VALID_CACHES.has(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

async function cacheFirst(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && (response.status === 200 || response.type === 'opaque')) {
    cache.put(request, response.clone()).catch(() => {});
    if (maxEntries) {
      cache.keys().then((keys) => {
        if (keys.length > maxEntries) {
          cache.delete(keys[0]).catch(() => {});
        }
      }).catch(() => {});
    }
  }
  return response;
}

async function staleWhileRevalidate(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && (response.status === 200 || response.type === 'opaque')) {
        cache.put(request, response.clone()).catch(() => {});
        if (maxEntries) {
          cache.keys().then((keys) => {
            if (keys.length > maxEntries) {
              cache.delete(keys[0]).catch(() => {});
            }
          }).catch(() => {});
        }
      }
      return response;
    })
    .catch(() => cached);
  return cached || networkPromise;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (_) {
    return;
  }

  // Never intercept API calls or Firestore/Auth traffic
  if (url.pathname.startsWith('/api/')) return;
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com')
  ) {
    return;
  }

  // Google Fonts: CacheFirst
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request, FONT_CACHE, 20));
    return;
  }

  // Same-origin lazy JS/CSS chunks: StaleWhileRevalidate
  if (url.origin === self.location.origin && /^\/assets\/.*\.(?:js|css)$/i.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request, CHUNK_CACHE, 80));
    return;
  }

  // Local images: CacheFirst
  if (
    url.origin === self.location.origin &&
    /^\/(?:src\/)?assets\/.*\.(?:png|jpg|jpeg|webp|svg|gif)$/i.test(url.pathname)
  ) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE, 250));
    return;
  }

  // External images: StaleWhileRevalidate
  if (
    url.origin !== self.location.origin &&
    url.protocol === 'https:' &&
    /\.(?:png|jpg|jpeg|webp|avif)$/i.test(url.pathname)
  ) {
    event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE, 250));
  }
});
