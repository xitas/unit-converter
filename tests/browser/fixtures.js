'use strict';
// Shared setup for browser tests: requests to other sites (web fonts) are
// recorded and blocked, and any page error or failed local request fails
// the test.
const base = require('@playwright/test');

const test = base.test.extend({
  /* URLs the page tried to load from other sites. */
  external: [async ({ context }, use) => {
    const urls = [];
    await context.route(/^https?:\/\//, (route) => {
      const url = route.request().url();
      const host = new URL(url).hostname;
      if (host === '127.0.0.1' || host === 'localhost') return route.continue();
      urls.push(url);
      return route.abort();
    });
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

module.exports = { test, expect: base.expect, animationsDone, colorScheme };
