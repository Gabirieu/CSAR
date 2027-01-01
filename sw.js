// CSAR 3.0 — Service Worker PWA (compatível com Cloudflare Pages e Netlify)
// Desenvolvido por FGDeveloper's.
const CACHE_NAME = 'csar-pwa-bf5d0b75d';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  '/assets/icons/logo-square.png',
  '/assets/icons/logo-wide.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // version.json e sw.js nunca passam por cache
  if (url.pathname === '/version.json' || url.pathname === '/sw.js') {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // HTML, JS e CSS: sempre frescos da rede (no-cache), com fallback offline
  const isCode = url.pathname === '/' || url.pathname.endsWith('.html') || url.pathname.endsWith('.js') || url.pathname.endsWith('.css');
  if (isCode) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Assets estáticos (imagens/áudio/manifest): network-first com fallback offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && (url.pathname.endsWith('.png') || url.pathname.endsWith('.webp'))) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
