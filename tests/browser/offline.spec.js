'use strict';
// Offline use over the local server: after one visit the service worker has
// kept the app's files, so with the connection off and the page reloaded,
// every category, the search, share links and favorites still work, and the
// cache holds only the app's own files. From file:// there is no service
// worker and no console errors.
const { test, expect } = require('./fixtures.js');
const build = require('../../tools/build-sw.js');

test.use({ serviceWorkers: 'allow' });

const overServer = (baseURL) => /^http/.test(baseURL);

/** Open the app, wait for the service worker to take over, go offline and reload. */
async function openOffline(page, context, baseURL) {
  await page.goto(baseURL);
  await page.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 30000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#toValue')).not.toHaveValue('');
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
}

test('offline after one visit: every category, the search, links and favorites work', async ({ page, context, baseURL, external }) => {
  test.skip(!overServer(baseURL), 'service workers need http');
  test.slow();
  await openOffline(page, context, baseURL);

  // Every category converts.
  const chips = page.locator('#categories button');
  const count = await chips.count();
  expect(count).toBe(19);
  for (let i = 0; i < count; i++) {
    await chips.nth(i).click();
    await page.locator('#fromValue').fill('2');
    await expect(page.locator('#toValue')).not.toHaveValue('');
  }

  // The search and a quick conversion.
  await page.locator('#search').fill('5 km to mi');
  await page.locator('#search').press('Enter');
  await expect(page.locator('#toValue')).toHaveValue('3.10686');

  // Favorites, kept across an offline reload.
  await page.locator('#favorite').click();
  await page.reload();
  await expect(page.getByRole('list', { name: 'Favorites' }).getByRole('button')).toHaveText(['km → mi']);

  // A share link opened offline.
  await page.goto(baseURL + '#c=temperature&from=c&to=f&v=100');
  await expect(page.locator('#toValue')).toHaveValue('212');

  // The cache holds the app's files and nothing else, in a unit-converter. cache.
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const files = [];
    for (const n of names) for (const r of await (await caches.open(n)).keys()) files.push(new URL(r.url).pathname);
    return { names, files: files.sort() };
  });
  expect(cached.names).toEqual([expect.stringMatching(/^unit-converter\.[0-9a-f]{12}$/)]);
  expect(cached.files).toEqual(build.files().map((f) => '/unit-converter/' + f).sort());
  await context.setOffline(false);
  expect(external).toEqual([]);
});

test('from file:// there is no service worker, and no console errors', async ({ page, baseURL }) => {
  test.skip(overServer(baseURL), 'only from file://');
  const messages = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') messages.push(m.text()); });
  await page.goto(baseURL);
  await expect(page.locator('#toValue')).not.toHaveValue('');
  const state = await page.evaluate(async () => ({
    controlled: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
    registrations: navigator.serviceWorker && navigator.serviceWorker.getRegistrations
      ? (await navigator.serviceWorker.getRegistrations().catch(() => [])).length : 0,
    manifest: !!document.querySelector('link[rel="manifest"]')
  }));
  expect(state).toEqual({ controlled: false, registrations: 0, manifest: false });
  expect(messages).toEqual([]);
});
