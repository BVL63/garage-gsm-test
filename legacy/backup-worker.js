self.addEventListener('install', function (event) {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', function (event) {
  var url = new URL(event.request.url);
  var folder = new URL('backup-files/', self.registration.scope);
  if (event.request.method !== 'GET' || url.origin !== folder.origin ||
      url.pathname.indexOf(folder.pathname) !== 0) return;
  event.respondWith(caches.open('allo-legacy-json-v2').then(function (cache) {
    return cache.match(event.request).then(function (result) {
      return result || new Response('Файл не найден', {status: 404});
    });
  }));
});
