// @ts-check
// CSAR 3.0 — Service Worker PWA (P02: cache offline controlado e bloqueio de fallback HTML em JS/GLB)
// Mantém em cache apenas o conjunto offline acordado, rejeita respostas HTML para assets/scripts
// e ativa novas versões sob coordenação do CSUpdater (SKIP_WAITING) sem interromper partidas.
// Desenvolvido pela FGDeveloper's.

/** @type {ServiceWorkerGlobalScope} */
const sw = /** @type {any} */ (self);

const CACHE_NAME = 'csar-pwa-bf5d0b75d';

/** Conjunto offline mínimo acordado (shell + manifesto + ícones principais) */
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  '/assets/icons/logo-square.png',
  '/assets/icons/logo-wide.png'
];

const CORE_ASSET_SET = new Set(CORE_ASSETS);
const NON_HTML_ASSET_RE = /\.(?:js|mjs|css|glb|gltf|mp3|wav|ogg|json|png|jpg|jpeg|webp|svg|ico|woff2)$/i;
const CACHEABLE_MEDIA_RE = /^\/assets\/(?:icons|backgrounds)\/.*\.(?:png|webp|ico)$/i;
const CODE_OR_DATA_RE = /\.(?:js|mjs|css|json)$/i;

/** @param {Response | undefined} res */
function isHtmlResponse(res) {
  if (!res) return false;
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  return ct.includes('text/html');
}

/** @param {string} reason */
function assetUnavailableResponse(reason) {
  return new Response(reason, {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

sw.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
      .then(() => {
        // Primeira instalação ativa imediatamente; atualizações aguardam coordenação do CSUpdater
        if (!sw.registration.active) return sw.skipWaiting();
        return undefined;
      })
  );
});

sw.addEventListener('message', (event) => {
  const data = event.data;
  if (data && data.type === 'SKIP_WAITING') {
    sw.skipWaiting();
  }
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => sw.clients.claim())
  );
});

sw.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== sw.location.origin) return;

  // version.json e sw.js nunca passam por cache
  if (url.pathname === '/version.json' || url.pathname === '/sw.js') {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // Scripts, estilos, modelos GLB, áudio e imagens: NUNCA aceitar fallback HTML (A11)
  if (NON_HTML_ASSET_RE.test(url.pathname)) {
    const fetchOpts = CODE_OR_DATA_RE.test(url.pathname) ? { cache: /** @type {RequestCache} */ ('no-cache') } : undefined;
    event.respondWith(
      fetch(req, fetchOpts)
        .then((res) => {
          if (isHtmlResponse(res)) {
            return assetUnavailableResponse(`Fallback HTML bloqueado para asset: ${url.pathname}`);
          }
          const canCache = res.status === 200 && (CORE_ASSET_SET.has(url.pathname) || CACHEABLE_MEDIA_RE.test(url.pathname));
          if (canCache) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached && !isHtmlResponse(cached)) return cached;
          return assetUnavailableResponse(`Asset offline indisponível: ${url.pathname}`);
        })
    );
    return;
  }

  // Navegação HTML: network-first com fallback para o shell offline acordado
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .catch(async () => {
        const cached = await caches.match(req) || await caches.match('/index.html');
        return cached || assetUnavailableResponse('Aplicação offline indisponível');
      })
  );
});
