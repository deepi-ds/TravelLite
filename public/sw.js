const IS_DEV_PREVIEW =
  self.location.hostname === 'localhost' ||
  self.location.hostname === '127.0.0.1' ||
  self.location.hostname.startsWith('ais-dev-');

if (IS_DEV_PREVIEW) {
  self.addEventListener('install', () => {
    self.skipWaiting();
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
        .then(() => self.clients.claim())
        .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
        .then(async (clients) => {
          await self.registration.unregister();
          await Promise.all(
            clients.map((client) =>
              'navigate' in client ? client.navigate(client.url).catch(() => {}) : undefined
            )
          );
        })
    );
  });
} else {
  const CACHE_NAME = 'travellite-shell-v4';
  const IMAGE_CACHE_NAME = 'travellite-media-v3';

  const HTML_ASSETS = ['/', '/index.html'];
  const STATIC_ASSETS = [
    '/manifest.json',
    '/favicon.ico',
    '/icon.svg',
    '/pwa-192x192.png',
    '/pwa-512x512.png',
    '/pwa-maskable-192x192.png',
    '/pwa-maskable-512x512.png',
    '/apple-touch-icon.png',
    '/brand-logo.png',
    '/og-image.png',
    '/assets/aistudio/TravelLite_logo_square_under_1MB_49000f45.jpg',
    '/src/assets/images/hero_kodaikanal_mist_1797048963925.jpg',
    '/src/assets/images/dest_mahabalipuram_temple_1797048962922.jpg',
    '/src/assets/images/dest_munnar_tea_hills_1797048964887.jpg',
    '/src/assets/images/dest_hogenakkal_falls_1797048966889.jpg',
    '/src/assets/images/dest_pondicherry_quarter_1797048966446.jpg',
    '/src/assets/images/dest_boutique_resort_1797048966308.jpg',
  ];

  async function isValidAppHtml(response) {
    if (!response || !response.ok || response.type !== 'basic' || response.redirected) {
      return false;
    }
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html')) {
      return false;
    }
    try {
      const html = await response.clone().text();
      if (
        html.includes('Starting Server...') ||
        html.includes('Your application failed to start') ||
        html.includes('warmup_failed')
      ) {
        return false;
      }
      return html.includes('id="root"') || html.includes("id='root'");
    } catch {
      return false;
    }
  }

  async function cacheCoreAssets(cache) {
    await Promise.allSettled([
      ...HTML_ASSETS.map(async (url) => {
        const res = await fetch(url, { cache: 'no-store' });
        if (await isValidAppHtml(res)) {
          await cache.put(url, res);
        }
      }),
      ...STATIC_ASSETS.map(async (url) => {
        const res = await fetch(url);
        if (res.ok && res.type === 'basic') {
          await cache.put(url, res);
        }
      }),
    ]);
  }

  self.addEventListener('install', (event) => {
    event.waitUntil(
      caches.open(CACHE_NAME).then(async (cache) => {
        await cacheCoreAssets(cache);
        await self.skipWaiting();
      })
    );
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key !== CACHE_NAME && key !== IMAGE_CACHE_NAME)
              .map((key) => caches.delete(key))
          )
        )
        .then(() => self.clients.claim())
    );
  });

  self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
    if (event.data && event.data.type === 'CACHE_CORE_NOW') {
      event.waitUntil(caches.open(CACHE_NAME).then((cache) => cacheCoreAssets(cache)));
    }
  });

  self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);

    // Never intercept platform helper paths or dev-server module endpoints
    if (
      url.origin === self.location.origin &&
      (url.pathname.startsWith('/__') ||
        url.pathname.startsWith('/_aistudio') ||
        url.pathname.startsWith('/@vite') ||
        url.pathname.startsWith('/@react-refresh') ||
        url.pathname.startsWith('/@fs') ||
        url.pathname.startsWith('/@id') ||
        url.pathname.startsWith('/node_modules/') ||
        url.pathname === '/sw.js' ||
        (url.pathname.startsWith('/src/') && !url.pathname.startsWith('/src/assets/')))
    ) {
      return;
    }

    // Never serve spoofed live API responses from cache when offline
    if (url.pathname.startsWith('/api/')) {
      event.respondWith(
        fetch(request).catch(
          () =>
            new Response(JSON.stringify({ source: 'offline', error: 'Device is offline' }), {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            })
        )
      );
      return;
    }

    // App navigation: network-first, caching only verified app HTML shells
    if (request.mode === 'navigate') {
      if (url.search) return;
      event.respondWith(
        fetch(request)
          .then(async (response) => {
            if (await isValidAppHtml(response)) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
            }
            return response;
          })
          .catch(async () => {
            const cache = await caches.open(CACHE_NAME);
            const cached = (await cache.match('/index.html')) || (await cache.match('/'));
            if (await isValidAppHtml(cached)) {
              return cached;
            }
            await cache.delete('/index.html');
            await cache.delete('/');
            return new Response('Offline — please reconnect to reload TravelLite.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            });
          })
      );
      return;
    }

    // Destination photography and icons: cache-first
    if (request.destination === 'image' || url.pathname.includes('/assets/images/')) {
      event.respondWith(
        caches.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request)
            .then((response) => {
              if (response.ok) {
                const copy = response.clone();
                caches.open(IMAGE_CACHE_NAME).then((cache) => cache.put(request, copy));
              }
              return response;
            })
            .catch(() => new Response('', { status: 404 }));
        })
      );
      return;
    }

    // Google Fonts & static bundles: stale-while-revalidate
    if (
      url.origin === self.location.origin ||
      url.origin === 'https://fonts.googleapis.com' ||
      url.origin === 'https://fonts.gstatic.com'
    ) {
      event.respondWith(
        caches.match(request).then((cached) => {
          const networkPromise = fetch(request)
            .then((response) => {
              if (response.ok || response.type === 'opaque') {
                const copy = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
              }
              return response;
            })
            .catch(() => cached);
          return cached || networkPromise;
        })
      );
    }
  });
}
