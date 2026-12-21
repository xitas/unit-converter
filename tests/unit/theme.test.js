'use strict';
// The inline theme script in index.html, run in Node against a fake
// document, storage and media query.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const start = html.indexOf('<script>') + '<script>'.length;
const source = html.slice(start, html.indexOf('</script>', start));

/* Runs the script. Returns the Theme global and the fakes. */
function run({ stored, systemDark = false, storageThrows = false, noMatchMedia = false } = {}) {
  const attrs = {};
  const data = stored === undefined ? {} : { 'unit-converter.theme': stored };
  const media = {
    matches: systemDark,
    handlers: [],
    addEventListener(type, fn) { this.handlers.push(fn); },
    change(dark) { this.matches = dark; this.handlers.forEach((fn) => fn()); }
  };
  const localStorage = storageThrows
    ? { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } }
    : { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
  const context = vm.createContext({
    document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } },
    window: noMatchMedia ? {} : { matchMedia: (q) => (assert.equal(q, '(prefers-color-scheme: dark)'), media) },
    localStorage
  });
  vm.runInContext(source, context);
  return { Theme: context.Theme, attrs, data, media };
}

test('follows the system setting by default', () => {
  assert.deepEqual(run({ systemDark: false }).attrs, { 'data-theme': 'light', 'data-theme-choice': 'system' });
  assert.deepEqual(run({ systemDark: true }).attrs, { 'data-theme': 'dark', 'data-theme-choice': 'system' });
});

test('applies a stored choice before anything else runs', () => {
  assert.deepEqual(run({ stored: 'dark' }).attrs, { 'data-theme': 'dark', 'data-theme-choice': 'dark' });
  assert.deepEqual(run({ stored: 'light', systemDark: true }).attrs, { 'data-theme': 'light', 'data-theme-choice': 'light' });
});

test('ignores an invalid stored value', () => {
  for (const stored of ['blue', '', 'DARK', '{"theme":"dark"}']) {
    const { Theme, attrs } = run({ stored, systemDark: true });
    assert.equal(Theme.get(), 'system', stored);
    assert.equal(attrs['data-theme'], 'dark');
  }
});

test('set stores the choice under unit-converter.theme and applies it', () => {
  const { Theme, attrs, data } = run();
  assert.equal(Theme.KEY, 'unit-converter.theme');
  const seen = [];
  Theme.onChange((c) => seen.push(c));
  Theme.set('dark');
  assert.equal(data['unit-converter.theme'], 'dark');
  assert.equal(attrs['data-theme'], 'dark');
  Theme.set('system');
  assert.equal(data['unit-converter.theme'], 'system');
  assert.equal(attrs['data-theme'], 'light');
  Theme.set('purple');
  assert.equal(Theme.get(), 'system');
  assert.deepEqual(seen, ['dark', 'system']);
});

test('follows system changes only while the choice is System', () => {
  const { Theme, attrs, media } = run();
  media.change(true);
  assert.equal(attrs['data-theme'], 'dark');
  Theme.set('light');
  media.change(true);
  assert.equal(attrs['data-theme'], 'light');
});

test('works when storage or matchMedia is unavailable', () => {
  const blocked = run({ storageThrows: true, systemDark: true });
  assert.equal(blocked.attrs['data-theme'], 'dark');
  assert.doesNotThrow(() => blocked.Theme.set('light'));
  assert.equal(blocked.attrs['data-theme'], 'light');
  assert.equal(run({ noMatchMedia: true }).attrs['data-theme'], 'light');
});
