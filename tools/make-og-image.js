#!/usr/bin/env node
'use strict';
/*
 * Makes og-image.png, the 1200 × 630 picture shown when a link to the app is
 * shared (Open Graph and Twitter cards). The file is committed; run this
 * again after changing the design or the app's look:
 *
 *     node tools/make-og-image.js        (or: npm run og-image)
 *
 * Monochrome like the app's light theme: the app icon, the name, a tagline,
 * and four example conversions. The examples are drawn by the real page
 * (opened from disk in Playwright's Chromium): each is a picture of its
 * converter card after typing the example.
 *
 * og-image.png is for link previews only: the service worker doesn't keep it
 * (tools/build-sw.js lists only what the app itself loads).
 */
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const icons = require('./make-icons.js');

const ROOT = path.join(__dirname, '..');
const FILE = 'og-image.png';
const WIDTH = 1200;
const HEIGHT = 630;
const PAGE = pathToFileURL(path.join(ROOT, 'index.html')).href;

// The light theme's colors (assets/css/style.css).
const C = { bg: '#f2f2f2', text: '#1f1f1f', muted: '#595959' };
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const TAGLINE = 'Exact conversions, 19 categories, in your browser';
const ALT = 'The Unit Converter app icon and name, with four example conversions: 5 ft 3 in to centimeters, 100 °C to °F with its formula, 2.5 kg in pounds and ounces, and 6.5 L/100 km in miles per gallon.';

/* The examples: what to do on the page before taking its picture. */
const EXAMPLES = [
  async (p) => {
    await p.locator('#fromUnit').selectOption('ft');
    await p.locator('#toUnit').selectOption('cm');
    await p.locator('#fromValue').fill('5 ft 3 in');
  },
  async (p) => {
    await p.locator('#categories button', { hasText: 'Temperature' }).click();
    await p.locator('#fromValue').fill('100');
  },
  async (p) => {
    await p.locator('#mixed').check();
    await p.locator('#categories button', { hasText: 'Mass' }).click();
    await p.locator('#fromValue').fill('2.5');
  },
  async (p) => {
    await p.locator('#categories button', { hasText: 'Fuel economy' }).click();
    await p.locator('#fromValue').fill('6.5');
  }
];

/* Pictures of the converter card (with its formula line) for each example. */
async function examplePictures(browser) {
  const out = [];
  for (const setup of EXAMPLES) {
    const context = await browser.newContext({ viewport: { width: 720, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.route(/^https?:/, (r) => r.abort());
    await page.goto(PAGE);
    await setup(page);
    // Only the conversion: the buttons beside the formula line stay out.
    await page.addStyleTag({ content: '.bar-actions{visibility:hidden}' });
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    const card = await page.locator('.converter').boundingBox();
    const formula = await page.locator('#formula').boundingBox();
    out.push(await page.screenshot({ clip: { x: card.x - 1, y: card.y - 1, width: card.width + 2, height: formula.y + formula.height - card.y + 6 } }));
    await context.close();
  }
  return out;
}

function composition(pictures) {
  const icon = icons.svgFor('tile').replace('<svg ', '<svg width="112" height="112" ');
  const tiles = pictures.map((png) => `<img src="data:image/png;base64,${png.toString('base64')}">`).join('');
  return `<!doctype html><html><head><style>
    body { margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; background: ${C.bg}; font-family: ${FONT}; color: ${C.text}; }
    .wrap { box-sizing: border-box; height: 100%; padding: 44px 52px; display: flex; flex-direction: column; gap: 28px; }
    .head { display: flex; align-items: center; gap: 28px; }
    h1 { margin: 0; font-size: 64px; font-weight: 700; letter-spacing: -0.02em; }
    p { margin: 6px 0 0; font-size: 28px; color: ${C.muted}; }
    .grid { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 20px 24px; min-height: 0; }
    .grid img { width: 100%; height: 100%; object-fit: contain; object-position: center top; }
  </style></head><body><div class="wrap">
    <div class="head">${icon}<div><h1>Unit Converter</h1><p>${TAGLINE}</p></div></div>
    <div class="grid">${tiles}</div>
  </div></body></html>`;
}

async function make() {
  const { chromium } = require('@playwright/test');
  const browser = await chromium.launch({ args: ['--force-color-profile=srgb', '--disable-lcd-text'] });
  try {
    const pictures = await examplePictures(browser);
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
    await page.setContent(composition(pictures));
    await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete && i.naturalWidth > 0));
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
    fs.writeFileSync(path.join(ROOT, FILE), png);
    console.log(FILE + ': ' + (png.length / 1024).toFixed(0) + ' KB');
  } finally {
    await browser.close();
  }
}

module.exports = { FILE, WIDTH, HEIGHT, TAGLINE, ALT };

if (require.main === module) make().catch((e) => { console.error(e); process.exit(1); });
