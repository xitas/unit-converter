'use strict';
// Updates: a copy of the site is served, the app is opened, then a new
// version is "published" into the copy. The page says so with Reload and
// Not now, and never reloads by itself. Reload keeps the conversion (it goes
// into the address hash, like a share link), and the old cache is deleted.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, expect } = require('./fixtures.js');
const { createServer } = require('../../tools/server.js');
const build = require('../../tools/build-sw.js');

test.use({ serviceWorkers: 'allow' });

let dir;
let server;
let url;
test.beforeEach(async ({ baseURL }) => {
  test.skip(!/^http/.test(baseURL), 'service workers need http');
  test.slow();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unit-converter-update-'));
  for (const f of build.files().concat(['sw.js'])) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(build.ROOT, f), path.join(dir, f));
  }
  server = createServer({ root: dir });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  url = 'http://127.0.0.1:' + server.address().port + '/unit-converter/';
});
test.afterEach(async () => {
  if (server) await new Promise((r) => { server.closeAllConnections(); server.close(r); });
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
  server = null;
  dir = null;
});

/** Publish a new version into the copy, and have the page look for it. */
async function publish(page) {
  fs.appendFileSync(path.join(dir, 'assets/css/style.css'), '\n/* a new version */\n');
  expect(build.writeBlock(dir)).toBe(true);
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
}

const version = (root) => build.currentBlock(root).match(/VERSION = "([0-9a-f]+)"/)[1];

test('a new version is offered and never loads by itself; Reload keeps the conversion', async ({ page }) => {
  await page.goto(url);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  const bar = page.locator('#updateBar');
  await expect(bar).toBeHidden(); // nothing on the first visit

  await page.locator('#categories button', { hasText: 'Mass' }).click();
  await page.locator('#toUnit').selectOption('oz');
  await page.locator('#fromValue').fill('2.5');
  await expect(page.locator('#toValue')).toHaveValue('88.1849');
  await page.evaluate(() => { window.notReloaded = true; });
  const before = version(dir);

  await publish(page);
  await expect(bar).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#updateText')).toHaveText('A new version is available.');
  await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible();
  // It never reloads by itself.
  expect(await page.evaluate(() => window.notReloaded)).toBe(true);
  expect(new URL(page.url()).hash).toBe('');

  // Not now hides it, and focus goes back where it was.
  await page.locator('#fromValue').focus();
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(bar).toBeHidden();
  await expect(page.locator('#fromValue')).toBeFocused();
  expect(await page.evaluate(() => window.notReloaded)).toBe(true);

  // Reloaded by hand, the page offers the waiting version again; Reload
  // switches to it and keeps the conversion.
  await page.reload();
  await expect(bar).toBeVisible({ timeout: 30000 });
  await page.locator('#categories button', { hasText: 'Mass' }).click();
  await page.locator('#toUnit').selectOption('oz');
  await page.locator('#fromValue').fill('2.5');
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('button', { name: 'Reload' }).click()
  ]);
  await expect(page.locator('#categories button[aria-pressed="true"]')).toHaveText('Mass');
  await expect(page.locator('#fromUnit')).toHaveValue('kg');
  await expect(page.locator('#toUnit')).toHaveValue('oz');
  await expect(page.locator('#fromValue')).toHaveValue('2.5');
  await expect(page.locator('#toValue')).toHaveValue('88.1849');
  await expect(bar).toBeHidden();

  // The new version's cache, and only it.
  const after = version(dir);
  expect(after).not.toBe(before);
  await expect.poll(() => page.evaluate(() => caches.keys())).toEqual(['unit-converter.' + after]);
});
