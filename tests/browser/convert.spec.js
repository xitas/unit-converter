'use strict';
// Converting in the page: typing in both boxes, Swap, the unit list and
// the phone layout. The same over file:// and the server, so it runs over
// the server only. Conversion details are covered by the unit tests.
const { test, expect, animationsDone, colorScheme } = require('./fixtures.js');

test('converts both ways, swaps, and uses a unit clicked in the list', async ({ app }) => {
  const from = app.locator('#fromValue');
  const to = app.locator('#toValue');

  await from.fill('1,234.5');
  await expect(to).toHaveValue('767.083');
  await expect(app.locator('#resultsTitle')).toHaveText('1234.5 km in every unit');

  await to.fill('10');
  await expect(from).toHaveValue('16.0934');

  await from.fill('abc');
  await expect(from).toHaveAttribute('aria-invalid', 'true');
  await expect(to).toHaveValue('');
  await expect(app.locator('#copy')).toBeDisabled();

  await from.fill('2');
  await app.locator('#swap').click();
  await expect(app.locator('#fromUnit')).toHaveValue('mi');
  await expect(app.locator('#toUnit')).toHaveValue('km');
  await expect(from).toHaveValue('1.24274');

  await app.locator('#results .name').getByText('Meter', { exact: true }).click();
  await expect(app.locator('#toUnit')).toHaveValue('m');
  await expect(app.locator('#results button.is-to')).toContainText('Meter');

  await app.locator('#categories button', { hasText: 'Temperature' }).click();
  await from.fill('100');
  await expect(to).toHaveValue('212');
});

test('fits a 390 px phone screen in dark mode without sideways scrolling', async ({ app }) => {
  await app.setViewportSize({ width: 390, height: 844 });
  await colorScheme(app, 'dark');
  await animationsDone(app);
  const width = await app.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(390);
  const bg = await app.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(28, 28, 28)');
});

test('changing units after typing in To keeps the typed value and recalculates From from it', async ({ app }) => {
  await app.locator('#precision').selectOption('4');
  await app.locator('#toValue').fill('1');
  await expect(app.locator('#fromValue')).toHaveValue('1.609');
  await app.locator('#fromUnit').selectOption('m');
  await expect(app.locator('#toValue')).toHaveValue('1');
  await expect(app.locator('#fromValue')).toHaveValue('1609');
  await app.locator('#toUnit').selectOption('ft');
  await expect(app.locator('#toValue')).toHaveValue('1');
  await expect(app.locator('#fromValue')).toHaveValue('0.3048');
});

for (const [name, viewport] of [['desktop', { width: 1350, height: 940 }], ['a 412 px phone', { width: 412, height: 823 }]]) {
  test('nothing moves while the page loads on ' + name, async ({ page, baseURL, browserName }) => {
    test.skip(browserName !== 'chromium', 'layout shifts are measured in Chromium');
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      window.shifts = 0;
      new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.shifts += e.value; })
        .observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(baseURL);
    await expect(page.locator('#results button').first()).toBeVisible();
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(await page.evaluate(() => window.shifts)).toBe(0);
  });
}
