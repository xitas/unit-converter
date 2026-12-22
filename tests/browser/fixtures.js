'use strict';
// Shared setup for browser tests: requests to other sites (web fonts) are
// recorded and blocked, and any page error or failed local request fails
// the test.
const base = require('@playwright/test');

const test = base.test.extend({
  /* URLs the page tried to load from other sites. */
  external: [async ({ context, serviceWorkers }, use) => {
    const urls = [];
    const local = (url) => /^(127\.0\.0\.1|localhost)$/.test(new URL(url).hostname);
    if (serviceWorkers === 'allow') {
      // Intercepting requests would bypass the service worker, so tests that
      // allow it only record outside requests (the page's policy blocks them).
      context.on('request', (r) => { if (/^https?:/.test(r.url()) && !local(r.url())) urls.push(r.url()); });
    } else {
      await context.route(/^https?:\/\//, (route) => {
        const url = route.request().url();
        if (local(url)) return route.continue();
        urls.push(url);
        return route.abort();
      });
    }
    await use(urls);
  }, { auto: true }],

  problems: [async ({ context }, use) => {
    const problems = [];
    context.on('weberror', (e) => problems.push('page error: ' + e.error().message));
    context.on('response', (r) => { if (r.status() >= 400) problems.push(r.status() + ' ' + r.url()); });
    await use(problems);
    base.expect(problems).toEqual([]);
  }, { auto: true }],

  /* Opens the page (the configured file:// or server URL) once it has run. */
  app: async ({ page, baseURL }, use) => {
    await page.goto(baseURL);
    await base.expect(page.locator('#toValue')).not.toHaveValue('');
    await use(page);
  }
});

/* Wait for running animations before reading colors or sizes. */
function animationsDone(page) {
  return page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
}

/* Emulate the system color scheme and wait until the page has followed it
   (the media change event arrives asynchronously). */
async function colorScheme(page, scheme) {
  await page.emulateMedia({ colorScheme: scheme });
  await base.expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
}

/* Reloads the page once everything it stored has really been saved.
   Chromium writes localStorage to its storage backend asynchronously, and
   a reload right after a write can (rarely, seen over file:// on Linux)
   read the old value. So a second page polls until it sees the same
   storage, then the page reloads. */
async function reload(page) {
  // Only the current keys: loading the page never changes them.
  const saved = () => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.startsWith('unit-converter.')).sort());
  const want = await page.evaluate(saved);
  const other = await page.context().newPage();
  await other.goto(page.url());
  await base.expect.poll(() => other.evaluate(saved)).toBe(want);
  await other.close();
  await page.reload();
}

/* Chromium on Linux sometimes loses localStorage writes of file:// pages
   (seen in about 1 run in 150: another page never sees the value, or a
   reload reads the old one). Over http, in Firefox, and on Windows it
   never happened. Tests that reload to check saved settings skip that
   one combination, so CI on Linux doesn't flake; they still run in the
   other seven setups. */
function reloadUnreliable(browserName, baseURL) {
  return browserName === 'chromium' && baseURL.startsWith('file:') && process.platform === 'linux';
}
const RELOAD_REASON = 'Chromium on Linux sometimes loses file:// localStorage writes across a reload';

module.exports = { test, expect: base.expect, animationsDone, colorScheme, reload, reloadUnreliable, RELOAD_REASON };
