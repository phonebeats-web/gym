const CACHE_NAME = 'gym-cache-v13';
const CORE_ASSETS = ['./', './index.html', './manifest.json', './icon.png'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

function putInCache(request, response) {
  // 200 = běžná odpověď, 'opaque' = skript z CDN bez CORS (Chart.js) – i ten chceme offline
  if (response && (response.status === 200 || response.type === 'opaque')) {
    const copy = response.clone();
    caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
  }
  return response;
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;

  // Stránka samotná: nejdřív síť (ať se nová verze projeví hned), offline z cache.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => putInCache(req, res))
        .catch(() => caches.match(req).then(c => c || caches.match('./index.html')))
    );
    return;
  }

  // Ostatní (ikony, fonty, Chart.js, čtečka textu): cache-first, na pozadí obnovit.
  event.respondWith(
    caches.match(req).then(cached => {
      const fetchPromise = fetch(req).then(res => putInCache(req, res)).catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
