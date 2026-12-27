// Cho app mở được khi mất mạng. Luôn ưu tiên bản mới trên mạng, chỉ dùng bản lưu khi không có mạng.
// Chỉ lưu file của app; dữ liệu lớp học KHÔNG nằm ở đây.
const CACHE = 'so-chu-nhiem-v14';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const page = await fetch('./', { cache: 'no-cache' });
      const html = await page.clone().text();
      await cache.put('./', page);
      const files = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
      await cache.addAll([...new Set(files)]);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('so-chu-nhiem-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Chỉ xử lý file của app; đồng bộ và cổng gửi tin đi thẳng ra mạng
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const isPage = request.mode === 'navigate';
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request, isPage ? { cache: 'no-cache' } : undefined);
        if (response.ok) await cache.put(isPage ? './' : request, response.clone());
        return response;
      } catch (err) {
        const saved = await cache.match(isPage ? './' : request);
        if (saved) return saved;
        throw err;
      }
    })()
  );
});
