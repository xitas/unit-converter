'use strict';
// Shared setup for browser tests: requests to other sites (web fonts) are
// blocked, and any page error or failed local request fails the test.
const base = require('@playwright/test');

const test = base.test.extend({
  problems: [async ({ context }, use) => {
    const problems = [];
    await context.route(/^https?:\/\//, (route) => {
      const host = new URL(route.request().url()).hostname;
      return host === '127.0.0.1' || host === 'localhost' ? route.continue() : route.abort();
    });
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

module.exports = { test, expect: base.expect, animationsDone };
