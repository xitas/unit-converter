'use strict';
// Nothing typed leaves the browser: the page loads nothing from other sites.
const { test, expect } = require('./fixtures.js');

test('the page loads nothing from other sites', async ({ app, external }) => {
  await app.evaluate(() => document.fonts.ready);
  await app.locator('#fromValue').fill('42');
  await app.locator('#categories button', { hasText: 'Mass' }).click();
  expect(external).toEqual([]);
});
