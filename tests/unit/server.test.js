'use strict';
// The local test server must behave like GitHub Pages: site under
// /unit-converter/ and case-sensitive paths, even on Windows.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createServer } = require('../../tools/server.js');

let server;
let port;

test.before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

test.after(() => new Promise((resolve) => server.close(resolve)));

/* Raw request, so the path is sent exactly as written (no URL clean-up). */
function get(rawPath, method) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: rawPath, method: method || 'GET' }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('serves index.html for the site root', async () => {
  const r = await get('/unit-converter/');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /^text\/html/);
  assert.match(r.body, /<title>Unit Converter<\/title>/);
});

test('redirects the bare prefix to the trailing-slash URL', async () => {
  const r = await get('/unit-converter');
  assert.equal(r.status, 301);
  assert.equal(r.headers.location, '/unit-converter/');
});

test('serves files with the exact case', async () => {
  assert.equal((await get('/unit-converter/index.html')).status, 200);
  assert.equal((await get('/unit-converter/LICENSE')).status, 200);
});

test('rejects wrong-case paths like GitHub Pages does', async () => {
  assert.equal((await get('/unit-converter/INDEX.html')).status, 404);
  assert.equal((await get('/unit-converter/Index.html')).status, 404);
  assert.equal((await get('/unit-converter/license')).status, 404);
  assert.equal((await get('/Unit-Converter/')).status, 404);
});

test('rejects paths outside the site and hidden files', async () => {
  assert.equal((await get('/index.html')).status, 404);
  assert.equal((await get('/unit-converter/%2e%2e/package.json')).status, 404);
  assert.equal((await get('/unit-converter/..%5Cpackage.json')).status, 404);
  assert.equal((await get('/unit-converter/.git/HEAD')).status, 404);
  assert.equal((await get('/unit-converter/missing.js')).status, 404);
});

test('answers HEAD without a body and refuses other methods', async () => {
  const head = await get('/unit-converter/index.html', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal((await get('/unit-converter/index.html', 'POST')).status, 405);
});
