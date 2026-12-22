'use strict';
// The web app manifest: valid, every icon present at its stated size, the
// light theme's colors, the shortcuts, and no share target or file handlers.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.Fraction = require('../../assets/js/fraction.js');
global.Units = require('../../assets/js/units.js');
const Link = require('../../assets/js/link.js');
const Pwa = require('../../assets/js/pwa.js');
const icons = require('../../tools/make-icons.js');

const ROOT = path.resolve(__dirname, '../..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
const SITE = 'https://xitas.github.io/unit-converter/';
const resolve = (u) => new URL(u, SITE + 'manifest.webmanifest').href;

/* Width and height of a PNG, from its IHDR chunk. */
function pngSize(file) {
  const b = fs.readFileSync(path.join(ROOT, file));
  assert.equal(b.toString('latin1', 1, 4), 'PNG', file + ' is a PNG');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

test('the manifest has a name, description, start_url and scope for /unit-converter/', () => {
  assert.equal(manifest.name, 'Unit Converter');
  assert.ok(manifest.short_name && manifest.short_name.length <= 12);
  assert.ok(manifest.description.length > 20);
  assert.equal(resolve(manifest.start_url), SITE);
  assert.equal(resolve(manifest.scope), SITE);
  assert.equal(resolve(manifest.id), SITE);
  assert.equal(manifest.display, 'standalone');
});

test('its colors match the light theme', () => {
  const css = fs.readFileSync(path.join(ROOT, 'assets/css/style.css'), 'utf8');
  const lightBg = css.match(/--bg:\s*(#[0-9a-f]{6})/i)[1].toLowerCase();
  assert.equal(manifest.background_color, lightBg);
  assert.equal(manifest.theme_color, lightBg);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, new RegExp('<meta name="theme-color" content="' + lightBg + '" media="\\(prefers-color-scheme: light\\)">'));
});

test('every icon exists at its stated size, with any and maskable versions', () => {
  const all = manifest.icons.concat(...manifest.shortcuts.map((s) => s.icons || []));
  for (const icon of all) {
    assert.ok(fs.existsSync(path.join(ROOT, icon.src)), icon.src);
    assert.equal(icon.type, 'image/png');
    const [w, h] = pngSize(icon.src);
    assert.equal(icon.sizes, w + 'x' + h, icon.src);
  }
  const purposes = (size) => manifest.icons.filter((i) => i.sizes === size).map((i) => i.purpose).sort();
  assert.deepEqual(purposes('192x192'), ['any', 'maskable']);
  assert.deepEqual(purposes('512x512'), ['any', 'maskable']);
  assert.deepEqual(pngSize('assets/icons/apple-touch-icon.png'), [180, 180]);
  for (const f of icons.FILES) assert.ok(fs.existsSync(path.join(ROOT, icons.DIR, f)), f);
});

test('the favicon has 16, 32 and 48 px images, and the SVG a dark mode', () => {
  const ico = fs.readFileSync(path.join(ROOT, 'assets/icons/favicon.ico'));
  assert.equal(ico.readUInt16LE(2), 1);
  const count = ico.readUInt16LE(4);
  assert.deepEqual(Array.from({ length: count }, (_, i) => ico.readUInt8(6 + 16 * i)), [16, 32, 48]);
  const svg = fs.readFileSync(path.join(ROOT, 'assets/icons/favicon.svg'), 'utf8');
  assert.match(svg, /@media \(prefers-color-scheme:dark\)/);
  // The <head> links match what the icon script writes.
  assert.equal(icons.currentLinks(), icons.headLinks());
});

test('the maskable design stays inside the safe zone', () => {
  const { grid, offset } = icons.LAYOUTS.maskable;
  const half = 6; // the mark is 12 units
  const corner = Math.hypot(half, half);
  assert.ok(corner <= 0.4 * grid, 'mark corners ' + corner + ' within ' + 0.4 * grid);
  assert.equal(offset, grid / 2 - half);
});

test('shortcuts: Search units, Length and Temperature, opening straight there', () => {
  assert.deepEqual(manifest.shortcuts.map((s) => s.name), ['Search units', 'Length', 'Temperature']);
  const [search, length, temperature] = manifest.shortcuts.map((s) => resolve(s.url));
  assert.equal(Pwa.launchAction(search), 'search');
  assert.equal(Link.parse(new URL(length).hash).category.id, 'length');
  assert.equal(Link.parse(new URL(temperature).hash).category.id, 'temperature');
  for (const s of manifest.shortcuts) assert.ok(resolve(s.url).startsWith(SITE), s.name + ' stays in scope');
});

test('no share target, file handlers or other ways in', () => {
  for (const key of ['share_target', 'file_handlers', 'protocol_handlers', 'url_handlers', 'handle_links', 'launch_handler', 'related_applications']) {
    assert.equal(manifest[key], undefined, key);
  }
});
