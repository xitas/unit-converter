/*
 * Unit Converter — service worker: keeps the app's own files so it works
 * offline. Registered by app.js over https or on localhost only; opened
 * from disk (file://) there is none.
 *
 * It never keeps anything the user types: only the files listed below are
 * ever cached, all of them when this version installs.
 *
 * The list, with a hash of each file's contents, is written by
 * tools/build-sw.js (npm run build-sw); a unit test fails if a file changed
 * without it.
 *
 * - The files are kept in a cache named after the version. Other versions'
 *   caches (and only this app's: names start with "unit-converter.") are
 *   deleted when a new version activates.
 * - A new version waits until the user clicks Reload in the page (the
 *   "skip-waiting" message): nothing reloads by itself.
 * - Share links live in the address's hash, which never reaches the service
 *   worker or a server.
 */
'use strict';

// <files> written by tools/build-sw.js; do not edit by hand
var VERSION = "e06cb7911d3c";
var FILES = {
  "index.html": "c29275374fb8b206",
  "manifest.webmanifest": "4d4c185a41f7983b",
  "assets/css/style.css": "d14fd4f3d12d32c7",
  "assets/js/app.js": "e24a0287bdc30d73",
  "assets/js/convert.js": "86d52b0ef15e832f",
  "assets/js/expression.js": "a66670e4a1f38e09",
  "assets/js/fraction.js": "446a74890423e540",
  "assets/js/link.js": "a474a5374d1e560f",
  "assets/js/number.js": "9ce5f78498432539",
  "assets/js/pwa.js": "538e989e88707c55",
  "assets/js/search.js": "d636a89fda0ab17c",
  "assets/js/settings.js": "a3bc133ba0d8afef",
  "assets/js/units.js": "c7c74464684ac0ea",
  "assets/icons/apple-touch-icon.png": "bfa4f0abf4375def",
  "assets/icons/favicon.ico": "51149aa27187301b",
  "assets/icons/favicon.svg": "b77db999668be343",
  "assets/icons/icon-192.png": "43eb746b489c092b",
  "assets/icons/icon-512.png": "46c1c3a092d3cde8",
  "assets/icons/maskable-192.png": "2249f10871151fdc",
  "assets/icons/maskable-512.png": "47b538c99b53165d"
};
// </files>

var PREFIX = 'unit-converter.';
var CACHE = PREFIX + VERSION;
var SCOPE = self.registration.scope; // https://xitas.github.io/unit-converter/
var INDEX = SCOPE + 'index.html';

self.addEventListener('install', function (event) {
  // Each file is fetched fresh (the hash in the query gets past HTTP caches)
  // and kept under its plain address.
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return Promise.all(Object.keys(FILES).map(function (file) {
      return fetch(new Request(SCOPE + file + '?v=' + FILES[file], { cache: 'no-cache' })).then(function (response) {
        if (!response.ok) throw new Error('Could not fetch ' + file);
        return cache.put(SCOPE + file, response);
      });
    }));
  }));
});

self.addEventListener('activate', function (event) {
  // Only this app's caches from other versions go.
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) {
      return k.indexOf(PREFIX) === 0 && k !== CACHE;
    }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (event) {
  // The page asks the waiting version to take over, after the user clicked Reload.
  if (event.data && event.data.type === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin || url.href.indexOf(SCOPE) !== 0) return;
  var file = decodeURIComponent(url.pathname.slice(new URL(SCOPE).pathname.length));

  // The page itself, with any query (the manifest's shortcuts): the kept index.html.
  if (req.mode === 'navigate' && (file === '' || file === 'index.html')) {
    event.respondWith(caches.match(INDEX, { cacheName: CACHE }).then(function (kept) {
      return kept || fetch(req);
    }));
    return;
  }
  if (Object.prototype.hasOwnProperty.call(FILES, file)) {
    event.respondWith(caches.match(SCOPE + file, { cacheName: CACHE }).then(function (kept) {
      return kept || fetch(req);
    }));
  }
  // Anything else goes to the network as usual, and is never kept.
});
