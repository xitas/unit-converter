'use strict';
// The page loads plain scripts in order, each exposing one global, and
// every path must match the file's case exactly (GitHub Pages is
// case-sensitive even when the local disk is not).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '../..');
const SCRIPTS = [
  ['assets/js/fraction.js', 'Fraction'],
  ['assets/js/units.js', 'Units'],
  ['assets/js/convert.js', 'Convert'],
  ['assets/js/number.js', 'NumberText'],
  ['assets/js/search.js', 'Search'],
  ['assets/js/expression.js', 'Expression'],
  ['assets/js/link.js', 'Link'],
  ['assets/js/pwa.js', 'Pwa'],
  ['assets/js/settings.js', 'Settings'],
  ['assets/js/app.js', 'App']
];
const PURE = SCRIPTS.slice(0, -1); // all but app.js

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

/* True when every segment of the path exists with exactly this case. */
function existsExact(rel) {
  let dir = ROOT;
  for (const seg of rel.split('/')) {
    if (!fs.readdirSync(dir).includes(seg)) return false;
    dir = path.join(dir, seg);
  }
  return true;
}

test('index.html loads the scripts in order, with defer, not as modules', () => {
  const tags = (html.match(/<script\b[^>]*>/g) || []).filter((t) => / src=/.test(t));
  assert.deepEqual(tags.map((t) => (t.match(/src="([^"]+)"/) || [])[1]), SCRIPTS.map((s) => s[0]));
  for (const t of tags) {
    assert.match(t, /\sdefer\b/);
    assert.doesNotMatch(t, /type="module"/);
  }
});

test('every local path in index.html exists with the exact case', () => {
  const refs = Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g), (m) => m[1])
    .filter((r) => !/^(https?:|#|mailto:)/.test(r));
  assert.ok(refs.length >= SCRIPTS.length + 1);
  for (const r of refs) {
    assert.ok(!r.startsWith('/'), r + ' must be relative');
    assert.ok(existsExact(r), r + ' not found with this exact case');
  }
});

test('each pure script, run as a plain script, exposes exactly its one global', () => {
  const context = vm.createContext({});
  const before = new Set(Object.keys(context));
  for (const [file, name] of PURE) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context, { filename: file });
    const added = Object.keys(context).filter((k) => !before.has(k));
    assert.deepEqual(added, [name], file);
    before.add(name);
  }
});

test('each pure script also loads in Node through module.exports', () => {
  for (const [file] of PURE) {
    const exported = require(path.join(ROOT, file));
    assert.ok(['object', 'function'].includes(typeof exported), file);
    assert.ok(Object.keys(exported).length > 0, file);
  }
});

test('app.js declares only its own global', () => {
  const src = fs.readFileSync(path.join(ROOT, 'assets/js/app.js'), 'utf8');
  const topLevel = src.split('\n').filter((l) => /^(var|let|const|function|class)\b/.test(l));
  assert.deepEqual(topLevel.map((l) => l.match(/^\w+\s+(\w+)/)[1]), ['App']);
});

test('the Content-Security-Policy meta tag comes before any stylesheet or script', () => {
  const csp = html.indexOf('http-equiv="Content-Security-Policy"');
  assert.ok(csp > 0, 'policy present');
  for (const tag of ['<link', '<script', '<style']) {
    const at = html.indexOf(tag);
    if (at !== -1) assert.ok(csp < at, tag + ' comes before the policy');
  }
});

test('the inline scripts are the theme script and the manifest link, in <head> before the stylesheet', () => {
  const starts = Array.from(html.matchAll(/<script>/g), (m) => m.index);
  assert.equal(starts.length, 2);
  const bodies = starts.map((at) => html.slice(at, html.indexOf('</script>', at)));
  for (const at of starts) {
    assert.ok(at < html.indexOf('</head>'));
    assert.ok(at < html.indexOf('<link rel="stylesheet"'));
  }
  assert.match(bodies[0], /var Theme = /);
  // The manifest only over http(s): from file:// the browser would log an error.
  assert.match(bodies[1], /if \(\/\^https\?:\$\/\.test\(location\.protocol\)\)/);
  assert.match(bodies[1], /manifest\.href = 'manifest\.webmanifest'/);
});
