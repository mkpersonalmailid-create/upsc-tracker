// Version badal diya hai taaki browser force update kare aur purana cache clear ho jaye
const CACHE_NAME = 'upsc-tracker-v7';
const PRECACHE_URLS = ['/', '/index.html', '/auth.html', '/app.html'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_URLS).catch(() => {});
    }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
    }),
  );
  self.clients.claim();
});

// 👇 FIXED FETCH EVENT: Ab yeh pehle Cache check karega, phir Network (Cache-First Strategy) 👇
self.addEventListener('fetch', (event) => {
  // Sirf GET requests handle karein (POST, API requests ko touch mat karein)
  if (event.request.method !== 'GET') return;

  // HTML pages (navigation) ke liye Network-First taaki latest HTML mile
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    return;
  }

  // Baaki static files (CSS, JS, Images, Fonts) ke liye Cache-First
  event.respondWith(
    caches
      .match(event.request)
      .then((cachedResponse) => {
        // Agar cache mein hai, turant dikhao (0ms load, koi network wait nahi)
        if (cachedResponse) {
          return cachedResponse;
        }
        // Agar cache mein nahi hai, toh network se laao aur cache mein save karo
        return fetch(event.request).then((networkResponse) => {
          return caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, networkResponse.clone());
            return networkResponse;
          });
        });
      })
      .catch(() => {
        // Agar network aur cache dono fail ho jayein
        return new Response('Network error', { status: 408, headers: { 'Content-Type': 'text/plain' } });
      }),
  );
});
// 👆 FIXED FETCH EVENT KHATAM 👆

// ⬇️ Notification receive karne ka code (Bilkul waisa hi hai, kuch nahi badla) ⬇️
self.addEventListener('push', function (event) {
  console.log('[Service Worker] Push Received.');

  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'UPSC Tracker', body: event.data.text() };
    }
  }

  const title = data.title || 'UPSC Tracker';
  const options = {
    body: data.body || 'Naya update aaya hai!',
    icon: '/android-chrome-192x192.png',
    badge: '/favicon-32x32.png',
    vibrate: [100, 50, 100],
    data: { url: data.url || '/' },
  };

  event.waitUntil(
    self.registration
      .showNotification(title, options)
      .then(() => console.log('✅ Notification shown successfully'))
      .catch((err) => console.error('❌ Notification error:', err)),
  );
});

// ⬇️ Notification click hone par app kholne ka code (Bilkul waisa hi hai) ⬇️
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data.url));
});
