'use strict';
// The newer categories in the page: fuel economy (with a reciprocal unit)
// and a quick pass over each new category's default conversion.
const { test, expect } = require('./fixtures.js');

const pick = (page, label) => page.locator('#categories button', { hasText: label }).first().click();

test('fuel economy converts L/100 km to mpg, and zero is explained, not infinite', async ({ app }) => {
  await pick(app, 'Fuel economy');
  await expect(app.locator('#fromUnit')).toHaveValue('l100km');
  await expect(app.locator('#toUnit')).toHaveValue('mpg');
  // Symbols with brackets of their own get a dash, not a second pair.
  await expect(app.locator('#toUnit option:checked')).toHaveText('Mile per gallon (US) – mpg (US)');
  await expect(app.locator('#fromUnit option:checked')).toHaveText('Liter per 100 kilometers (L/100 km)');

  await app.locator('#fromValue').fill('10');
  await expect(app.locator('#toValue')).toHaveValue('23.5215');
  await expect(app.locator('#formula')).toHaveText('mpg (US) = 235.215 ÷ L/100 km');
  await expect(app.locator('#results .num').first()).toHaveText('10'); // km/L

  await app.locator('#fromValue').fill('0');
  await expect(app.locator('#fromError')).toHaveText('0 L/100 km can’t be converted to mpg (US): it would be infinite.');
  await expect(app.locator('#fromValue')).toHaveAttribute('aria-invalid', 'true');
  await expect(app.locator('#toValue')).toHaveValue('');
  await expect(app.locator('#formula')).toBeHidden();
  await expect(app.locator('#copy')).toBeDisabled();
  await expect(app.locator('#results .num')).toHaveText(['—', '—', '—', '—']);
  await expect(app.locator('body')).not.toContainText('Infinity');

  await app.locator('#fromValue').fill('-5');
  await expect(app.locator('#fromError')).toHaveText('Fuel economy can’t be negative.');
  await expect(app.locator('#toValue')).toHaveValue('');

  // Typing a fuel economy in To works the other way round.
  await app.locator('#toValue').fill('47.0429');
  await expect(app.locator('#fromValue')).toHaveValue('5');
  await expect(app.locator('#fromError')).toBeHidden();
});

test('each new category converts its default pair', async ({ app }) => {
  const cases = [
    ['Angle', '180', '3.14159'],
    ['Frequency', '1', '1000'],
    ['Power', '1', '1.34102'],
    ['Force', '1', '224.809'],
    ['Torque', '1', '0.737562'],
    ['Density', '1', '62.428'],
    ['Flow rate', '3.785411784', '1'],
    ['Data rate', '100', '12.5']
  ];
  for (const [label, from, to] of cases) {
    await pick(app, label);
    await app.locator('#fromValue').fill(from);
    await expect(app.locator('#toValue'), label).toHaveValue(to);
  }
});
