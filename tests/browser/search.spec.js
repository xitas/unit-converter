'use strict';
// Finding a unit by name in any category, and quick conversions, from the
// search box (a combobox with a grid popup), by keyboard and by mouse.
const { test, expect } = require('./fixtures.js');

const box = (page) => page.getByRole('combobox', { name: 'Find a unit' });
const grid = (page) => page.getByRole('grid', { name: 'Units found' });

test('each result has From and To; arrows move, Enter uses the active cell, Escape closes', async ({ app }) => {
  const search = box(app);
  await search.fill('psi');
  await expect(search).toHaveAttribute('aria-expanded', 'true');
  const first = grid(app).getByRole('row').first();
  await expect(first.getByRole('gridcell')).toHaveText(['Pound per sq. inch (psi) Pressure', 'From', 'To']);
  await expect(search).toHaveAttribute('aria-activedescendant', 'search-0-0');

  // Escape closes the list, a second Escape clears the box.
  await search.press('Escape');
  await expect(grid(app)).toBeHidden();
  await expect(search).toHaveAttribute('aria-expanded', 'false');
  await search.press('Escape');
  await expect(search).toHaveValue('');

  // Enter on a row sets the From unit, in its category.
  await search.fill('pint');
  await expect(grid(app).getByRole('row')).toHaveCount(2);   // US and UK, both labelled
  await expect(grid(app).getByRole('row').nth(1).getByRole('gridcell').first()).toHaveText('Pint (UK) (UK pt) Volume');
  await search.press('ArrowDown');
  await expect(search).toHaveAttribute('aria-activedescendant', 'search-1-0');
  await search.press('Enter');
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Volume');
  await expect(app.locator('#fromUnit')).toHaveValue('ptuk');
  await expect(app.locator('#fromValue')).toBeFocused();

  // Right moves to From, then To; Enter on To sets the To unit.
  await search.fill('kph');
  await search.press('ArrowRight');
  await search.press('ArrowRight');
  await expect(search).toHaveAttribute('aria-activedescendant', 'search-0-2');
  await expect(app.locator('#search-0-2')).toHaveAccessibleName('Use as To: Kilometer per hour');
  await search.press('Enter');
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Speed');
  await expect(app.locator('#toUnit')).toHaveValue('kmh');
  await expect(app.locator('#toValue')).toBeFocused();

  // The mouse works too.
  await search.fill('metre');
  await grid(app).getByRole('gridcell', { name: 'Use as To: Meter', exact: true }).click();
  await expect(app.locator('#toUnit')).toHaveValue('m');
});

test('a quick conversion shows in the search box, and Enter applies it', async ({ app }) => {
  const search = box(app);
  await search.fill('100 f in c');
  const first = grid(app).getByRole('gridcell').first();
  await expect(first).toHaveText('100 f = 37.7778 °C');
  await search.press('Enter');
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Temperature');
  await expect(app.locator('#fromUnit')).toHaveValue('f');
  await expect(app.locator('#toUnit')).toHaveValue('c');
  await expect(app.locator('#fromValue')).toHaveValue('100 f');
  await expect(app.locator('#toValue')).toHaveValue('37.7778');

  // Impossible ones say why, and can't be chosen.
  await search.fill('5 km to lb');
  await expect(grid(app).getByRole('gridcell').first()).toHaveText('km and lb measure different things.');
  await expect(grid(app).getByRole('gridcell').first()).toHaveAttribute('aria-disabled', 'true');

  await search.fill('5 km to mi');
  await grid(app).getByRole('gridcell', { name: '5 km = 3.10686 mi' }).click();
  await expect(app.locator('#toValue')).toHaveValue('3.10686');
});
