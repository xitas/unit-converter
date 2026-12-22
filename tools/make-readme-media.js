#!/usr/bin/env node
'use strict';
/*
 * Takes the README's pictures with Playwright (the project's only dev
 * dependency), from the page opened from disk:
 *
 *     node tools/make-readme-media.js        (or: npm run readme-media)
 *
 *   media/hero-light.png, media/hero-dark.png   the same conversion in each theme
 *   media/demo.gif   choose feet, type 5 ft 3 in → convert to centimeters → search "gal"
 *                    and pick the UK gallon → open its source note → copy a
 *                    share link
 *
 * The files are committed. They are for the README only: the service worker
 * doesn't keep them (tools/build-sw.js lists only what the app loads).
 */
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const png = require('./png.js');
const gif = require('./gif.js');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'media');
const PAGE = pathToFileURL(path.join(ROOT, 'index.html')).href;

/* A pointer that follows the mouse, since screenshots don't show the real one. */
function addPointer() {
  const make = () => {
    const p = document.createElement('div');
    p.id = '__pointer';
    p.style.cssText = 'position:fixed;left:-40px;top:-40px;width:22px;height:30px;z-index:2147483647;pointer-events:none;';
    p.innerHTML = '<svg width="22" height="30" viewBox="0 0 22 30"><path d="M2 2v22l6-6 4 9 4-2-4-9h8z" fill="#1f1f1f" stroke="#fafafa" stroke-width="2" stroke-linejoin="round"/></svg>';
    document.body.appendChild(p);
    addEventListener('mousemove', (e) => { p.style.left = e.clientX - 2 + 'px'; p.style.top = e.clientY - 2 + 'px'; }, true);
  };
  if (document.body) make(); else addEventListener('DOMContentLoaded', make);
}

/* Copy works without asking, as it would after the user's click. */
function stubClipboard() {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.resolve() } });
}

async function newPage(browser, options) {
  const context = await browser.newContext(Object.assign({ reducedMotion: 'reduce', serviceWorkers: 'block' }, options));
  const page = await context.newPage();
  await page.route(/^https?:/, (r) => r.abort());
  return { context, page };
}

async function heroes(browser) {
  for (const theme of ['light', 'dark']) {
    const { context, page } = await newPage(browser, { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2, colorScheme: theme });
    await page.goto(PAGE);
    await page.locator('#fromUnit').selectOption('ft');
    await page.locator('#toUnit').selectOption('cm');
    await page.locator('#fromValue').fill('5 ft 3 in');
    await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    await page.screenshot({ path: path.join(OUT, `hero-${theme}.png`) });
    console.log(`media/hero-${theme}.png`);
    await context.close();
  }
}

async function demo(browser) {
  const { context, page } = await newPage(browser, { viewport: { width: 960, height: 640 }, deviceScaleFactor: 1, colorScheme: 'light' });
  await page.addInitScript(addPointer);
  await page.addInitScript(stubClipboard);
  await page.goto(PAGE);
  await page.waitForSelector('#__pointer');
  const frames = [];
  const shot = async (delay) => frames.push({ pixels: png.decode(await page.screenshot()), delay });
  const moveTo = async (locator, delay = 60) => {
    const box = await locator.boundingBox();
    const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const from = await page.evaluate(() => {
      const p = document.querySelector('#__pointer');
      return { x: parseFloat(p.style.left) + 2 || 480, y: parseFloat(p.style.top) + 2 || 320 };
    });
    for (let i = 1; i <= 6; i++) {
      await page.mouse.move(from.x + ((to.x - from.x) * i) / 6, from.y + ((to.y - from.y) * i) / 6);
      await shot(delay);
    }
  };
  const type = async (locator, text) => {
    for (let i = 0; i < text.length; i += 2) {
      await locator.pressSequentially(text.slice(i, i + 2));
      await shot(110);
    }
  };

  await page.mouse.move(480, 320);
  await shot(900);
  // Feet as the From unit, then type 5 ft 3 in.
  const fromUnit = page.locator('#fromUnit');
  await moveTo(fromUnit);
  await fromUnit.selectOption('ft');
  await shot(500);
  const from = page.locator('#fromValue');
  await moveTo(from);
  await from.click();
  await from.fill('');
  await shot(300);
  await type(from, '5 ft 3 in');
  await shot(1200);
  // Convert to centimeters.
  const to = page.locator('#toUnit');
  await moveTo(to);
  await to.selectOption('cm');
  await shot(1800);
  // Search "gal" and pick the UK gallon.
  const search = page.locator('#search');
  await moveTo(search);
  await search.click();
  await type(search, 'gal');
  await shot(900);
  await search.press('ArrowDown');
  await shot(1100);
  await search.press('Enter');
  await shot(1400);
  // Its source note.
  const info = page.locator('#fromInfo');
  await moveTo(info);
  await info.click();
  await shot(2400);
  // Copy a share link.
  const link = page.locator('#copyLink');
  await moveTo(link);
  await link.click();
  await shot(2500);
  await context.close();

  const file = gif.encode(frames);
  fs.writeFileSync(path.join(OUT, 'demo.gif'), file);
  console.log(`media/demo.gif: ${frames.length} frames, ${(file.length / 1024 / 1024).toFixed(2)} MB`);
}

async function main() {
  const { chromium } = require('@playwright/test');
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--force-color-profile=srgb'] });
  try {
    await heroes(browser);
    await demo(browser);
  } finally {
    await browser.close();
  }
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
