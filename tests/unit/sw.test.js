'use strict';
// The service worker: its file list is current (so a change can't be
// published without a new version), it lists exactly the app's files, and
// it only ever caches and serves those. sw.js runs here in a sandbox with
// fake caches and fetch.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const build = require('../../tools/build-sw.js');

const ROOT = build.ROOT;
const SCOPE = 'http://127.0.0.1:4173/unit-converter/';
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

test('the file list and version in sw.js are current (run npm run build-sw)', () => {
  assert.equal(build.currentBlock(), build.filesBlock());
});

test('it lists exactly what the page loads: page, styles, scripts, icons and manifest', () => {
  const files = build.files();
  const loaded = Array.from(html.matchAll(/(?:src|href)="([^"#?]+)"/g), (m) => m[1]).filter((r) => !/^https?:/.test(r));
  for (const f of loaded) assert.ok(files.includes(f), f + ' is loaded by the page but not kept');
  for (const f of files) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), f + ' is missing');
    assert.ok(f === 'index.html' || f === 'manifest.webmanifest' || f.startsWith('assets/'), f + ' should not be kept');
  }
  assert.ok(!files.includes('sw.js'));
  assert.equal(new Set(files).size, files.length);
});

/* Runs sw.js with fake browser parts. Returns the handlers and the fakes. */
function runWorker(existingCaches) {
  const stores = new Map((existingCaches || []).map((name) => [name, new Map()]));
  const fetched = [];
  const handlers = {};
  const caches = {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return { put: async (url, response) => { store.set(String(url), response); } };
    },
    keys: async () => Array.from(stores.keys()),
    delete: async (name) => stores.delete(name),
    match: async (url, options) => {
      const store = stores.get(options && options.cacheName);
      return store ? store.get(String(url)) : undefined;
    }
  };
  const self = {
    registration: { scope: SCOPE },
    location: { origin: new URL(SCOPE).origin },
    clients: { claim: async () => {} },
    skipped: false,
    skipWaiting() { self.skipped = true; },
    addEventListener: (type, fn) => { handlers[type] = fn; }
  };
  const context = vm.createContext({
    self, caches, URL, console,
    Request: class { constructor(url, init) { this.url = url; this.init = init; } },
    fetch: async (req) => { fetched.push(req.url || req); return { ok: true, from: 'network' }; }
  });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), context, { filename: 'sw.js' });
  return { handlers, stores, fetched, self, VERSION: context.VERSION, FILES: context.FILES };
}

const event = () => {
  const e = { waits: [], waitUntil(p) { e.waits.push(p); }, responded: null, respondWith(p) { e.responded = p; } };
  return e;
};

test('installing caches every listed file, and nothing else, in a unit-converter. cache', async () => {
  const w = runWorker();
  const e = event();
  w.handlers.install(e);
  await Promise.all(e.waits);
  const name = 'unit-converter.' + w.VERSION;
  assert.match(w.VERSION, /^[0-9a-f]{12}$/);
  assert.deepEqual(Array.from(w.stores.keys()), [name]);
  const kept = Array.from(w.stores.get(name).keys()).sort();
  assert.deepEqual(kept, build.files().map((f) => SCOPE + f).sort());
  // Each file was fetched once, past HTTP caches, with its hash.
  assert.deepEqual(w.fetched.sort(), build.files().map((f) => SCOPE + f + '?v=' + w.FILES[f]).sort());
});

test('it serves only the listed files; everything else goes to the network untouched', async () => {
  const w = runWorker();
  const fetchEvent = (url, init) => {
    const e = event();
    e.request = Object.assign({ url, method: 'GET', mode: 'no-cors' }, init);
    w.handlers.fetch(e);
    return e.responded !== null;
  };
  for (const f of build.files()) assert.ok(fetchEvent(SCOPE + f), f + ' should be served from the cache');
  // The page itself, also with a shortcut's query or a share link's hash.
  assert.ok(fetchEvent(SCOPE, { mode: 'navigate' }));
  assert.ok(fetchEvent(SCOPE + '?action=search', { mode: 'navigate' }));
  assert.ok(fetchEvent(SCOPE + '#c=length', { mode: 'navigate' }));
  const notServed = [SCOPE + 'sw.js', SCOPE + 'README.md', SCOPE + 'package.json', SCOPE + 'tools/build-sw.js',
    SCOPE + 'tests/unit/sw.test.js', SCOPE + 'assets/js/missing.js', SCOPE + 'assets/', SCOPE + '../other/index.html',
    'http://127.0.0.1:4173/other-app/index.html', 'https://example.com/unit-converter/index.html'];
  for (const url of notServed) assert.equal(fetchEvent(url), false, url + ' should not be served');
  assert.equal(fetchEvent(SCOPE + 'index.html', { method: 'POST' }), false);
  assert.equal(fetchEvent(SCOPE + 'other.html', { mode: 'navigate' }), false);
});

test('activating deletes only this app\'s older caches', async () => {
  const w = runWorker(['unit-converter.000000000000', 'unit-converter.settings-not-a-cache', 'quick-qr-abc', 'other']);
  const e = event();
  w.handlers.install(event());
  w.handlers.activate(e);
  await Promise.all(e.waits);
  assert.deepEqual(Array.from(w.stores.keys()).sort(), ['other', 'quick-qr-abc', 'unit-converter.' + w.VERSION].sort());
});

test('a new version waits for the page to ask', () => {
  const w = runWorker();
  w.handlers.message({ data: { type: 'something else' } });
  assert.equal(w.self.skipped, false);
  w.handlers.message({ data: { type: 'skip-waiting' } });
  assert.equal(w.self.skipped, true);
});
