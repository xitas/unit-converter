'use strict';
// Finding a unit by name in any category, and quick conversions, from the
// search box, by keyboard and by mouse.
const { test, expect } = require('./fixtures.js');

test('the search box finds a unit by keyboard: arrows, Enter and Escape', async ({ app }) => {
  const box = app.getByRole('combobox', { name: 'Find a unit' });
  const list = app.getByRole('listbox', { name: 'Units found' });
  await box.fill('psi');
  await expect(box).toHaveAttribute('aria-expanded', 'true');
  await expect(list.getByRole('option').first()).toHaveText('Pound per sq. inch (psi) Pressure');
  await expect(box).toHaveAttribute('aria-activedescendant', 'searchOption0');
  await expect(list.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');

  // Escape closes the list, a second Escape clears the box.
  await box.press('Escape');
  await expect(list).toBeHidden();
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await box.press('Escape');
  await expect(box).toHaveValue('');

  // Arrow keys move through the options; Enter chooses one.
  await box.fill('gallon');
  await box.press('ArrowDown');
  const second = list.getByRole('option').nth(1);
  await expect(second).toHaveAttribute('aria-selected', 'true');
  const chosen = await second.textContent();
  await box.press('Enter');
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Volume');
  await expect(app.locator('#fromUnit option:checked')).toHaveText(chosen.replace(' Volume', ''));
  await expect(app.locator('#fromValue')).toBeFocused();
  await expect(list).toBeHidden();
});

test('a quick conversion shows in the search box, and Enter applies it', async ({ app }) => {
  const box = app.getByRole('combobox', { name: 'Find a unit' });
  await box.fill('100 f in c');
  const first = app.getByRole('option').first();
  await expect(first).toHaveText('100 f = 37.7778 °C');
  await box.press('Enter');
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Temperature');
  await expect(app.locator('#fromUnit')).toHaveValue('f');
  await expect(app.locator('#toUnit')).toHaveValue('c');
  await expect(app.locator('#fromValue')).toHaveValue('100 f');
  await expect(app.locator('#toValue')).toHaveValue('37.7778');

  // Impossible ones say why, and can't be chosen.
  await box.fill('5 km to lb');
  await expect(app.getByRole('option').first()).toHaveText('km and lb measure different things.');
  await expect(app.getByRole('option').first()).toHaveAttribute('aria-disabled', 'true');

  // The mouse works too.
  await box.fill('5 km to mi');
  await app.getByRole('option', { name: '5 km = 3.10686 mi' }).click();
  await expect(app.locator('#toValue')).toHaveValue('3.10686');
});
