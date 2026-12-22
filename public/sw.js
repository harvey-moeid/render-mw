// Render Studio service worker.
// - Caches the app shell (HTML, JS, CSS, icons) so the app opens offline.
// - Never touches cross-origin requests: GitHub API calls, uploads, artifact
//   downloads and the token are never cached.
// - A new version waits until the user taps "Update" (SKIP_WAITING message).
// The cache name is scoped to this app: other apps share the same github.io origin.
const CACHE = 'render-mw-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './logo-mark.png'];
const NAVIGATION_TIMEOUT = 3000;

async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  // Also cache the hashed JS/CSS the page needs, so the very first visit already works offline.
  try {
    const html = await (await fetch('./index.html', { cache: 'reload' })).text();
    const urls = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => new URL(m[1], self.registration.scope).href);
    await Promise.all(urls.map((url) => cache.add(url).catch(() => undefined)));
  } catch { /* offline while installing: the shell is still cached */ }
}

self.addEventListener('install', (event) => { event.waitUntil(precache()); });

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('render-mw-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// Pages: network first (new deploys show up at once), falling back to the cached shell
// when offline or when the network takes longer than NAVIGATION_TIMEOUT.
function networkFirstPage(request) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (response) => { if (!settled) { settled = true; resolve(response); } };
    const timer = setTimeout(async () => { const cached = await caches.match('./index.html'); if (cached) done(cached); }, NAVIGATION_TIMEOUT);
    fetch(request).then((response) => {
      clearTimeout(timer);
      if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put('./index.html', copy)); }
      done(response);
    }).catch(async () => {
      clearTimeout(timer);
      done((await caches.match('./index.html')) || Response.error());
    });
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') { event.respondWith(networkFirstPage(request)); return; }

  // Hashed build assets and icons: cache first, then network.
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put(request, copy)); }
      return response;
    })),
  );
});

// Web Push: ready for a push service. Payload: { title, body, url }.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* plain text payload */ }
  event.waitUntil(self.registration.showNotification(data.title || 'Render Studio', {
    body: data.body || '', icon: './icon-192.png', badge: './icon-192.png', tag: 'render-status', data: { url: data.url || './' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const client of list) if ('focus' in client) return client.focus();
    return self.clients.openWindow(target);
  }));
});
