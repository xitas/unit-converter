'use strict';
// Favorites (☆) and the last 10 pairs used, near the top.
const { test, expect, reload, reloadUnreliable, RELOAD_REASON } = require('./fixtures.js');

test('the star saves a favorite, recent pairs appear, and both switch in one click', async ({ app, browserName, baseURL }) => {
  const star = app.locator('#favorite');
  await expect(app.locator('#pairs')).toBeHidden();       // nothing yet
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  await expect(star).toHaveAccessibleName('Save Kilometer to Mile as a favorite');

  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await expect(star).toHaveText('★ Favorite');
  const favs = app.getByRole('list', { name: 'Favorites' }).getByRole('button');
  await expect(favs).toHaveText(['km → mi']);

  // Using other pairs fills Recent, newest first, without in-between pairs.
  await app.locator('#categories button', { hasText: 'Mass' }).click();
  await app.locator('#toUnit').selectOption('oz');
  const recent = app.getByRole('list', { name: 'Recent' }).getByRole('button');
  await expect(recent).toHaveText(['kg → oz', 'kg → lb']);
  await expect(star).toHaveAttribute('aria-pressed', 'false');

  // One click switches back, category and units.
  await favs.first().click();
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Length');
  await expect(app.locator('#fromUnit')).toHaveValue('km');
  await expect(app.locator('#toUnit')).toHaveValue('mi');
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await expect(recent).toHaveText(['km → mi', 'kg → oz', 'kg → lb']);
  await expect(recent.first()).toHaveAccessibleName('Length: Kilometer to Mile');

  const stored = await app.evaluate(() => JSON.parse(localStorage.getItem('unit-converter.settings')));
  expect(stored.favorites).toEqual([{ c: 'length', from: 'km', to: 'mi' }]);
  expect(stored.recent.length).toBe(3);

  if (!reloadUnreliable(browserName, baseURL)) {
    await reload(app);
    await expect(favs).toHaveText(['km → mi']);
    await expect(recent).toHaveText(['km → mi', 'kg → oz', 'kg → lb']);
  } else test.info().annotations.push({ type: 'skipped part', description: RELOAD_REASON });

  await app.getByRole('button', { name: 'Clear' }).click();
  await expect(app.locator('#recentRow')).toBeHidden();
  await expect(favs).toHaveText(['km → mi']);   // Clear empties Recent only
  await star.click();
  await expect(app.locator('#pairs')).toBeHidden();
});
