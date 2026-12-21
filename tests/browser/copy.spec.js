'use strict';
// The Copy button.
const { test, expect } = require('./fixtures.js');

test('Copy is disabled while To holds invalid text', async ({ app }) => {
  await app.locator('#toValue').fill('abc');
  await expect(app.locator('#copy')).toBeDisabled();
});

test('"Copied" lasts 1.5 s after the last click, not the first', async ({ page, baseURL }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.resolve() } });
  });
  await page.goto(baseURL);
  const copy = page.locator('#copy');
  await copy.click();
  await expect(copy).toHaveText('Copied');
  await page.clock.runFor(1000);
  await copy.click();
  await expect(copy).toHaveText('Copied');
  // 1.6 s after the first click, but only 0.6 s after the second.
  await page.clock.runFor(600);
  await expect(copy).toHaveText('Copied');
});

test('Copy puts the result and its unit on the clipboard', async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    window.copied = [];
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.copied.push(t); return Promise.resolve(); } } });
  });
  await page.goto(baseURL);
  await page.locator('#fromValue').fill('2');
  await page.locator('#copy').click();
  await expect(page.locator('#copy')).toHaveText('Copied');
  expect(await page.evaluate(() => window.copied)).toEqual(['1.24274 mi']);
});
