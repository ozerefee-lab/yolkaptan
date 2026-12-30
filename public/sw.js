const SHELL_CACHE = 'yolkaptan-shell-v25';
const TILE_CACHE = 'yolkaptan-tiles-v1';
const FONT_CACHE = 'yolkaptan-fonts-v1';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const allowed = new Set([SHELL_CACHE, TILE_CACHE, FONT_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !allowed.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function cacheFirstWithLimit(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === 'opaque')) {
      cache.put(request, response.clone()).then(async () => {
        if (maxEntries) {
          const keys = await cache.keys();
          if (keys.length > maxEntries) {
            await cache.delete(keys[0]);
          }
        }
      });
    }
    return response;
  } catch {
    return new Response('', { status: 503, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept WebSocket or backend API routes
  if (url.pathname.startsWith('/ws') || url.pathname.startsWith('/api/')) return;

  // Cache external map tiles (Esri ArcGIS / OSM)
  if (
    url.hostname.includes('server.arcgisonline.com') ||
    url.hostname.includes('tile.openstreetmap.org')
  ) {
    event.respondWith(cacheFirstWithLimit(request, TILE_CACHE, 250));
    return;
  }

  // Cache Google Fonts stylesheets & font files
  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
    event.respondWith(cacheFirstWithLimit(request, FONT_CACHE, 40));
    return;
  }

  // SPA navigation: network-first bypassing HTTP cache so iOS Safari/PWA always picks up new deploys immediately
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('/index.html', copy));
          }
          return resp;
        })
        .catch(() => caches.match('/index.html').then((r) => r || Response.error()))
    );
    return;
  }

  // Same-origin static assets: network-first with cache fallback so deploys reflect immediately
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        try {
          const resp = await fetch(request, { cache: 'no-cache' });
          if (resp && resp.ok) {
            cache.put(request, resp.clone());
          }
          return resp;
        } catch {
          const cached = await cache.match(request);
          return cached || Response.error();
        }
      })
    );
  }
});
