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

  // Clear empties a list at once, and Undo brings it back.
  await app.getByRole('button', { name: 'Clear recent' }).click();
  await expect(app.locator('#recentRow')).toBeHidden();
  await expect(favs).toHaveText(['km → mi']);
  await expect(app.locator('#undoText')).toHaveText('Recent pairs cleared.');
  await expect(app.getByRole('button', { name: 'Undo' })).toBeFocused();
  await app.keyboard.press('Enter');
  await expect(recent).toHaveText(['km → mi', 'kg → oz', 'kg → lb']);
  await expect(app.locator('#undoBar')).toBeHidden();
  await expect(app.getByRole('button', { name: 'Clear recent' })).toBeFocused();

  await app.locator('#categories button', { hasText: 'Mass' }).click();
  await star.click();                            // a second favorite
  await expect(favs).toHaveText(['km → mi', 'kg → lb']);
  await app.getByRole('button', { name: 'Clear favorites' }).click();
  await expect(app.locator('#favRow')).toBeHidden();
  await expect(app.locator('#undoText')).toHaveText('Favorites cleared.');
  expect(await app.evaluate(() => JSON.parse(localStorage.getItem('unit-converter.settings')).favorites)).toEqual([]);
  await app.getByRole('button', { name: 'Undo' }).click();
  await expect(favs).toHaveText(['km → mi', 'kg → lb']);
  expect((await app.evaluate(() => JSON.parse(localStorage.getItem('unit-converter.settings')).favorites)).length).toBe(2);
});
