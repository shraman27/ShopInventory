const CACHE_NAME = 'tailorstock-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/color-manager.js',
  '/utilFns/state.js',
  '/utilFns/dom.js',
  '/utilFns/db.js',
  '/utilFns/ui-helpers.js',
  '/utilFns/image-logic.js',
  '/utilFns/data-logic.js',
  '/utilFns/navigation.js',
  '/utilFns/category-logic.js',
  '/utilFns/shade-logic.js',
  '/utilFns/inventory-logic.js',
  '/utilFns/quick-zoom-logic.js',
  '/utilFns/gallery-logic.js',
  '/utilFns/form-logic.js',
  '/utilFns/bill-logic.js',
  '/utilFns/event-listeners.js',
  '/utilFns/service-db.js',
  '/utilFns/service-logic.js',
  '/utilFns/khata-service.js',
  '/utilFns/khata-logic.js',
  '/utilFns/khata-reports.js',
  '/utilFns/history-logic.js',
  '/manifest.json',
  'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap',
  'https://fonts.googleapis.com/icon?family=Material+Icons+Round'
];

// Install: cache all static assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

// Activate: delete old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: cache-first for assets, network-first for navigation
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (!response || response.status !== 200 || response.type === 'opaque') {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        return response;
      }).catch(() => {
        // Offline fallback for navigation requests
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html');
        }
      });
    })
  );
});
