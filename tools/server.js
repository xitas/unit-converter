'use strict';
/*
 * Small static server for local testing that behaves like GitHub Pages for
 * this project: the site lives under /unit-converter/ and paths are
 * case-sensitive, even on Windows where the file system is not.
 *
 *   node tools/server.js [port]     (default 4173, or the PORT variable)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PREFIX = '/unit-converter/';
const DEFAULT_PORT = 4173;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

/* Walk the path one segment at a time and require each name to exist with
   exactly this case. Returns the absolute path, or null. Hidden names (such
   as .git) and dot segments are never served. */
function resolveExact(relPath, root) {
  let current = root;
  for (const seg of relPath.split('/')) {
    if (seg === '') continue;
    if (seg.startsWith('.') || seg.includes('\\')) return null;
    let names;
    try { names = fs.readdirSync(current); } catch (e) { return null; }
    if (!names.includes(seg)) return null;
    current = path.join(current, seg);
  }
  return current;
}

function send(res, status, body, headers) {
  res.writeHead(status, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, headers));
  res.end(body);
}

function handle(root, req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch (e) {
    return send(res, 400, 'Bad request');
  }

  if (pathname === PREFIX.slice(0, -1)) return send(res, 301, '', { Location: PREFIX });
  if (!pathname.startsWith(PREFIX)) return send(res, 404, 'Not found');

  let file = resolveExact(pathname.slice(PREFIX.length), root);
  if (!file) return send(res, 404, 'Not found');

  let stat = fs.statSync(file);
  if (stat.isDirectory()) {
    if (!pathname.endsWith('/')) return send(res, 301, '', { Location: pathname + '/' });
    file = resolveExact(pathname.slice(PREFIX.length) + 'index.html', root);
    if (!file) return send(res, 404, 'Not found');
    stat = fs.statSync(file);
  }

  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, 'Cache-Control': 'no-store' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

/* A server for the project, or for another folder ({ root }): the update
   test publishes a new version into a copy of the site. */
function createServer(options) {
  const root = path.resolve((options && options.root) || ROOT);
  return http.createServer((req, res) => handle(root, req, res));
}

if (require.main === module) {
  const port = Number(process.argv[2] || process.env.PORT || DEFAULT_PORT);
  createServer().listen(port, '127.0.0.1', () => {
    console.log('Serving ' + ROOT + ' at http://localhost:' + port + PREFIX);
  });
}

module.exports = { createServer, PREFIX, DEFAULT_PORT };
