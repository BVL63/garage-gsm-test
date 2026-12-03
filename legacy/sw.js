/* Cache the application shell only. Supabase responses never enter this cache. */
var scopeUrl = new URL(self.registration.scope);
var legacy = scopeUrl.pathname.endsWith('/legacy/');
var cacheName = 'allo-garage-shell:' + scopeUrl.pathname + ':0.8.0.1';
var files = ['index.html','garage-cloud.js?v=080','garage-reconcile.js?v=080'].concat(
  legacy ? ['polyfills.js','app.js','xlsx.js'].map(function (p) {return p+'?v=0.8.0-legacy.1';}) : ['legacy/xlsx.js']
);
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(cacheName).then(function(c){return c.addAll(files);}).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});
self.addEventListener('fetch',function(e){
  var url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==scopeUrl.origin||!url.pathname.startsWith(scopeUrl.pathname))return;
  var path=url.pathname.slice(scopeUrl.pathname.length);
  var page=path===''||path==='index.html';
  if(!page && !files.some(function(f){return path+url.search===f;}))return;
  e.respondWith(caches.open(cacheName).then(function(cache){
    if(page)return fetch(e.request).catch(function(){return cache.match('index.html');});
    return cache.match(e.request).then(function(hit){return hit||fetch(e.request);});
  }));
});
