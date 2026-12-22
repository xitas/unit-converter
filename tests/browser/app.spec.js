'use strict';
// Loading the page and keeping settings: what can differ between file://
// and the server, so this runs in both. Conversion in the page is in
// convert.spec.js (server only).
const { test, expect, reload, reloadUnreliable, RELOAD_REASON } = require('./fixtures.js');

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
