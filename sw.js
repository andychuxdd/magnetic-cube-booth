const CACHE_NAME = 'magnetic-cube-booth-v4';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=4',
  './puzzles.js?v=4',
  './engine3d.js?v=4',
  './app.js?v=4',
  './manifest.json?v=4'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// 網路優先策略 (Network-First)：有網路時永遠載入 GitHub Pages 最新版本並自動更新快取，禮堂斷網時自動切換離線快取
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: false }).then((r) => r || caches.match(event.request, { ignoreSearch: true })))
  );
});
