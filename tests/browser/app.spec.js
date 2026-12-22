'use strict';
// Few, broad tests of what needs a real page. Conversion details are
// covered by the unit tests.
const { test, expect, animationsDone, colorScheme, reload, reloadUnreliable, RELOAD_REASON } = require('./fixtures.js');

test('loads every script in order and shows the default conversion', async ({ app }) => {
  const globals = await app.evaluate(() => [typeof Units, typeof Convert, typeof NumberText, typeof Settings, typeof App]);
  expect(globals).toEqual(['object', 'object', 'object', 'object', 'object']);
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Length');
  await expect(app.locator('#fromValue')).toHaveValue('1');
  await expect(app.locator('#fromUnit')).toHaveValue('km');
  await expect(app.locator('#toUnit')).toHaveValue('mi');
  await expect(app.locator('#toValue')).toHaveValue('0.621371');
  await expect(app.locator('#formula')).toHaveText('1 km = 0.621371 mi');
  await expect(app.locator('#results button')).toHaveCount(15);
  await expect(app.locator('#results .is-from .tag')).toHaveText('From');
  await expect(app.locator('#results .is-to .tag')).toHaveText('To');
  await expect(app.locator('#results .tag:not(:empty)')).toHaveCount(2);
});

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

test('remembers settings, moving those saved by earlier versions to the new key', async ({ app, browserName, baseURL }) => {
  test.skip(reloadUnreliable(browserName, baseURL), RELOAD_REASON);
  // The key and format written before Step 2, in place before the page's
  // scripts run (once: sessionStorage survives the later reloads).
  await app.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('unit-converter', '{"cat":"temperature","prec":"4"}');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await app.reload();
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Temperature');
  await expect(app.locator('#precision')).toHaveValue('4');
  const stored = () => app.evaluate(() => [localStorage.getItem('unit-converter'), JSON.parse(localStorage.getItem('unit-converter.settings'))]);
  expect(await stored()).toEqual([null, expect.objectContaining({ cat: 'temperature', prec: '4', decimal: 'auto' })]);

  await app.locator('#categories button', { hasText: 'Mass' }).click();
  await app.locator('#precision').selectOption('8');
  await app.locator('#decimal').selectOption('comma');
  expect(await stored()).toEqual([null, expect.objectContaining({ cat: 'mass', prec: '8', decimal: 'comma' })]);
  await reload(app);
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Mass');
  await expect(app.locator('#precision')).toHaveValue('8');
  await expect(app.locator('#decimal')).toHaveValue('comma');

  // Invalid values fall back to the defaults.
  await app.evaluate(() => localStorage.setItem('unit-converter.settings', '{"cat":"nope","prec":"3","decimal":"x"}'));
  await reload(app);
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Length');
  await expect(app.locator('#precision')).toHaveValue('6');
  await expect(app.locator('#decimal')).toHaveValue('auto');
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
