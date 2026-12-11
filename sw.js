/* Offline support: keeps a copy of the page so the planner works underground. */
var CACHE = 'nm-5d1b247b53';
var FILES = ["./", "index.html", "assets/app.js", "assets/data.js", "assets/style.css", "assets/basemap.svg", "assets/favicon.svg", "assets/fonts/anek-latin.woff2", "assets/fonts/noto-sans-kannada.woff2", "assets/fonts/public-sans-latin.woff2", "assets/icon-192.png"];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // Network first, so updates show up; fall back to the saved copy when offline.
  e.respondWith(fetch(r).then(function (res) {
    if (res.ok && !/\/data\//.test(r.url)) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(r, { ignoreSearch: true }).then(function (m) { return m || caches.match('index.html'); });
  }));
});
