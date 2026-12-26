// Service worker: keeps a copy of the app so it opens with no signal.
// build.js stamps VERSION from the built files, so every deploy replaces the old copy.
var VERSION = '/*VERSION*/', CACHE = 'knitifi-' + VERSION, FONT_CACHE = 'knitifi-fonts';
var HOME = new URL('./', self.location).href;
var SHELL = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
var FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('knitifi-') === 0 && k !== CACHE && k !== FONT_CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// The page: try the network first so a new version shows up straight away,
// and fall back to the saved copy when offline or after 3 seconds of waiting.
function page(e) {
  var saved = caches.match(HOME);
  var fresh = fetch(e.request).then(function (res) {
    if (res.ok) {
      var copy = res.clone();
      e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(HOME, copy); }));
    }
    return res;
  });
  fresh.catch(function () {});
  var slow = new Promise(function (done) { setTimeout(done, 3000); }).then(function () { return saved; });
  return Promise.race([fresh, slow])
    .then(function (res) { return res || fresh; })
    .catch(function () { return saved; })
    .then(function (res) { return res || Response.error(); });
}

// Everything else: the saved copy if there is one, otherwise fetch it and keep it.
function asset(request, cacheName) {
  return caches.match(request).then(function (hit) {
    return hit || fetch(request).then(function (res) {
      if (res.ok || res.type === 'opaque') {
        var copy = res.clone();
        caches.open(cacheName).then(function (c) { return c.put(request, copy); });
      }
      return res;
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  if (FONTS.test(req.url)) e.respondWith(asset(req, FONT_CACHE));
  else if (req.url.indexOf(HOME) !== 0) return;
  else if (req.mode === 'navigate') e.respondWith(page(e));
  else e.respondWith(asset(req, CACHE));
});

// The fonts load before this worker takes over, so the page sends the stylesheet address
// and the worker saves it with the Latin font files it names (all of them if it cannot tell).
self.addEventListener('message', function (e) {
  var css = e.data && e.data.fontCss;
  if (!css || !FONTS.test(css)) return;
  e.waitUntil(caches.open(FONT_CACHE).then(function (c) {
    return fetch(css).then(function (res) {
      if (!res.ok) return;
      return res.clone().text().then(function (text) {
        var faces = text.split('@font-face').slice(1);
        var latin = faces.filter(function (f) { return f.indexOf('U+0000-00FF') >= 0; });
        var urls = (latin.length ? latin : faces).map(function (f) { return (/url\((https:[^)]+)\)/.exec(f) || [])[1]; })
          .filter(function (u) { return u && FONTS.test(u); });
        return Promise.all([c.put(css, res)].concat(urls.map(function (u) {
          return c.match(u).then(function (hit) {
            return hit || fetch(u).then(function (font) { if (font.ok) return c.put(u, font); });
          });
        })));
      });
    });
  }).catch(function () {}));
});
