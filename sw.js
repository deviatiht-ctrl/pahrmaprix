// ============================================================
// SERVICE WORKER — Pharma prix PWA
// Version: 1.0.0
// ============================================================

const CACHE_NAME = 'pharmaplus-v1';
const OFFLINE_URL = '/offline.html';

const STATIC_ASSETS = [
  '/index.html',
  '/boutique.html',
  '/ordonnance.html',
  '/contact.html',
  '/login.html',
  '/register.html',
  '/offline.html',
  '/manifest.json',
  '/icons/icon.svg',
  // CSS
  '/css/variables.css',
  '/css/reset.css',
  '/css/global.css',
  '/css/components.css',
  '/css/animations.css',
  '/css/navbar.css',
  '/css/mobile-nav.css',
  '/css/hero.css',
  '/css/boutique.css',
  '/css/produit.css',
  '/css/panier.css',
  '/css/commande.css',
  '/css/profil.css',
  '/css/ordonnance.css',
  '/css/contact.css',
  '/css/auth.css',
  // JS
  '/js/config.js',
  '/js/utils.js',
  '/js/navbar.js',
  '/js/pwa.js'
];

// ===== INSTALL =====
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return Promise.allSettled(
          STATIC_ASSETS.map(url =>
            cache.add(url).catch(() => {})
          )
        );
      })
      .then(() => self.skipWaiting())
  );
});

// ===== ACTIVATE =====
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(cacheNames =>
        Promise.all(
          cacheNames
            .filter(name => name !== CACHE_NAME)
            .map(name => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

// ===== FETCH =====
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET, non-same-origin, Supabase/CDN requests
  if (
    request.method !== 'GET' ||
    !url.origin.startsWith(self.location.origin) ||
    url.pathname.startsWith('/rest/') ||
    url.pathname.startsWith('/auth/')
  ) {
    return;
  }

  // HTML: Network-first → cache → offline fallback
  if (request.headers.get('Accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const cloned = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, cloned));
          }
          return response;
        })
        .catch(() =>
          caches.match(request)
            .then(cached => cached || caches.match(OFFLINE_URL))
        )
    );
    return;
  }

  // Static assets: Cache-first → network
  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok && response.type !== 'opaque') {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, cloned));
        }
        return response;
      }).catch(() => new Response('', { status: 408 }));
    })
  );
});

// ===== BACKGROUND SYNC (cart) =====
self.addEventListener('sync', event => {
  if (event.tag === 'sync-cart') {
    event.waitUntil(syncCartData());
  }
});

async function syncCartData() {
  // Placeholder for future cart sync logic
}

// ===== PUSH NOTIFICATIONS =====
self.addEventListener('push', event => {
  const data = event.data?.json() || {};
  const title = data.title || 'Pharma prix';
  const options = {
    body: data.body || 'Vous avez une nouvelle notification.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-96.png',
    vibrate: [100, 50, 100],
    data: { url: data.url || '/' },
    actions: [
      { action: 'open', title: 'Ouvrir' },
      { action: 'close', title: 'Fermer' }
    ]
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then(windowClients => {
      const client = windowClients.find(c => c.url === url && 'focus' in c);
      if (client) return client.focus();
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});
