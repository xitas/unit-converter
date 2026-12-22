#!/usr/bin/env node
'use strict';
/*
 * Makes the app's icons and writes the <head> links between the app-icon
 * markers in index.html. The files are committed; run this again after
 * changing the design:
 *
 *     node tools/make-icons.js        (or: npm run icons)
 *
 * Then run `npm run build-sw`, since the icons are part of what the service
 * worker keeps for offline use.
 *
 * The design: two arrows pointing apart between two end marks, a length
 * being measured. It sits on a 12-unit grid; at 16 px each unit is one
 * pixel, so the favicon stays sharp. Monochrome, from the light theme's
 * colors: an off-white mark on a dark gray tile. favicon.svg swaps them in
 * dark mode, so it stands out on a dark tab bar.
 *
 * The PNG files are drawn by Playwright's Chromium (the project's only dev
 * dependency); the .ico file packs PNG images.
 *
 * Files (assets/icons/):
 *   favicon.ico            16, 32 and 48 px (PNG inside)
 *   favicon.svg            any size, with the dark mode version
 *   apple-touch-icon.png   180 px, square (iOS rounds the corners itself)
 *   icon-192.png, icon-512.png           rounded tile, for "any" use
 *   maskable-192.png, maskable-512.png   full bleed, the mark inside the safe zone
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DIR = 'assets/icons/';

// The light theme's --accent and --bg, and the dark theme's, for favicon.svg.
const COLORS = {
  tile: '#262626',
  mark: '#f2f2f2',
  darkTile: '#e0e0e0',
  darkMark: '#1c1c1c'
};

/* The mark: 12 × 12 units. End marks at the left and right edges, and a
   double arrow between them: a shaft and two heads pointing outwards. */
function markPath() {
  // Whole units only where it matters at 16 px: the marks and the shaft
  // sit exactly on pixels; only the heads' slopes are smoothed.
  return [
    'M0 1h1v10h-1z',         // left end mark
    'M11 1h1v10h-1z',        // right end mark
    'M5 5h2v2h-2z',          // shaft
    'M2 6l3-3v6z',           // left head
    'M10 6l-3-3v6z'          // right head
  ].join(' ');
}

/* The layouts, in grid units: the canvas is `grid` units wide, the mark
   (12 units) starts at `offset`, and the tile's corner radius is `radius`
   (0: full bleed).
   - tile (favicon and "any" icons): a rounded tile, the mark at 75%.
   - apple: full bleed, the mark at 60%.
   - maskable: full bleed, the mark at 50%, so its corners (6√2 ≈ 8.5 units
     from the centre) stay inside the safe zone (a circle of 40% of 24 = 9.6). */
const LAYOUTS = {
  tile: { grid: 16, offset: 2, radius: 3 },
  apple: { grid: 20, offset: 4, radius: 0 },
  maskable: { grid: 24, offset: 6, radius: 0 }
};

function svgFor(layout, options) {
  const dark = !!(options && options.dark);
  const { grid, offset, radius } = LAYOUTS[layout];
  const tile = radius
    ? `<rect class="tile" width="${grid}" height="${grid}" rx="${radius}"/>`
    : `<rect class="tile" width="${grid}" height="${grid}"/>`;
  const style = `.tile{fill:${COLORS.tile}}.mark{fill:${COLORS.mark}}` +
    (dark ? `@media (prefers-color-scheme:dark){.tile{fill:${COLORS.darkTile}}.mark{fill:${COLORS.darkMark}}}` : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${grid} ${grid}"><style>${style}</style>` +
    `${tile}<path class="mark" transform="translate(${offset} ${offset})" d="${markPath()}"/></svg>\n`;
}

/* Draws SVGs as PNGs in Chromium: { key: { svg, size } } → { key: Buffer }. */
async function pngs(jobs) {
  const { chromium } = require('@playwright/test');
  const browser = await chromium.launch({ args: ['--force-color-profile=srgb', '--disable-lcd-text', '--disable-gpu'] });
  const out = {};
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    for (const [key, { svg, size }] of Object.entries(jobs)) {
      await page.setViewportSize({ width: size, height: size });
      const sized = svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
      await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${sized}</body></html>`);
      out[key] = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
    }
  } finally {
    await browser.close();
  }
  return out;
}

/* An .ico file holding PNG images (supported by every current browser and Windows). */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // 1: icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt8(0, e + 2);      // no palette
    header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4);   // planes
    header.writeUInt16LE(32, e + 6);  // bits per pixel
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((im) => im.data)]);
}

/* Every icon file: { name: Buffer }. */
async function build() {
  const tile = svgFor('tile');
  const p = await pngs({
    ico16: { svg: tile, size: 16 }, ico32: { svg: tile, size: 32 }, ico48: { svg: tile, size: 48 },
    apple: { svg: svgFor('apple'), size: 180 },
    any192: { svg: tile, size: 192 }, any512: { svg: tile, size: 512 },
    mask192: { svg: svgFor('maskable'), size: 192 }, mask512: { svg: svgFor('maskable'), size: 512 }
  });
  return {
    'favicon.ico': ico([16, 32, 48].map((size) => ({ size, data: p['ico' + size] }))),
    'favicon.svg': Buffer.from(svgFor('tile', { dark: true })),
    'apple-touch-icon.png': p.apple,
    'icon-192.png': p.any192,
    'icon-512.png': p.any512,
    'maskable-192.png': p.mask192,
    'maskable-512.png': p.mask512
  };
}

const START = '<!-- app-icon: written by tools/make-icons.js -->';
const END = '<!-- /app-icon -->';

/* The <head> links. Relative paths: the site lives in a folder on GitHub Pages. */
function headLinks() {
  return [
    START,
    `<link rel="icon" href="${DIR}favicon.ico" sizes="16x16 32x32 48x48">`,
    `<link rel="icon" href="${DIR}favicon.svg" type="image/svg+xml">`,
    `<link rel="apple-touch-icon" href="${DIR}apple-touch-icon.png">`,
    END
  ].map((l) => '  ' + l).join('\n');
}

/* The links block as it is in index.html now. */
function currentLinks(root) {
  const html = fs.readFileSync(path.join(root || ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
  const a = html.lastIndexOf('\n', html.indexOf(START)) + 1;
  const b = html.indexOf(END);
  if (html.indexOf(START) < 0 || b < a) throw new Error('index.html has no app-icon markers');
  return html.slice(a, b + END.length);
}

async function writeAll(root) {
  root = root || ROOT;
  fs.mkdirSync(path.join(root, DIR), { recursive: true });
  for (const [name, data] of Object.entries(await build())) {
    fs.writeFileSync(path.join(root, DIR, name), data);
    console.log(DIR + name);
  }
  const file = path.join(root, 'index.html');
  const html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  fs.writeFileSync(file, html.replace(currentLinks(root), headLinks()));
  console.log('index.html: <head> links written');
}

module.exports = { DIR, COLORS, LAYOUTS, markPath, svgFor, ico, headLinks, currentLinks, FILES: [
  'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'maskable-192.png', 'maskable-512.png'
] };

if (require.main === module) writeAll().catch((e) => { console.error(e); process.exit(1); });
