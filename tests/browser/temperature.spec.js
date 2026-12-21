'use strict';
// Temperatures: absolute zero, and the formula line.
const { test, expect } = require('./fixtures.js');

test.beforeEach(async ({ app }) => {
  await app.locator('#categories button', { hasText: 'Temperature' }).click();
});

test('a temperature below absolute zero is explained and the result cleared', async ({ app }) => {
  const from = app.locator('#fromValue');
  await app.locator('#toUnit').selectOption('k');
  await from.fill('-300');
  await expect(app.locator('#fromError')).toHaveText('Below absolute zero (\u2212273.15 °C)');
  await expect(from).toHaveAttribute('aria-invalid', 'true');
  await expect(app.locator('#toValue')).toHaveValue('');
  await expect(app.locator('#results .num').first()).toHaveText('—');
  await expect(app.locator('#copy')).toBeDisabled();

  // Exactly absolute zero is fine.
  await from.fill('-273.15');
  await expect(app.locator('#fromError')).toBeHidden();
  await expect(app.locator('#toValue')).toHaveValue('0');

  // A unit change can make a typed value impossible: -300 °F is fine, -300 °C is not.
  await app.locator('#fromUnit').selectOption('f');
  await from.fill('-300');
  await expect(app.locator('#fromError')).toBeHidden();
  await app.locator('#fromUnit').selectOption('c');
  await expect(app.locator('#fromError')).toHaveText('Below absolute zero (\u2212273.15 °C)');

  await app.locator('#toValue').fill('-1');
  await expect(app.locator('#toError')).toHaveText('Below absolute zero (0 K)');
  await expect(app.locator('#fromValue')).toHaveValue('');
});

test('the formula line shows the real formula for temperature', async ({ app }) => {
  const formula = app.locator('#formula');
  await expect(formula).toHaveText('°F = °C × 9/5 + 32');
  await app.locator('#swap').click();
  await expect(formula).toHaveText('°C = (°F − 32) × 5/9');
  await app.locator('#toUnit').selectOption('k');
  await expect(formula).toHaveText('K = (°F + 459.67) × 5/9');
  await app.locator('#decimal').selectOption('comma');
  await expect(formula).toHaveText('K = (°F + 459,67) × 5/9');
  await app.locator('#toUnit').selectOption('f');
  await expect(formula).toHaveText('°F = °F');
});

test('the formula line is hidden for invalid input', async ({ app }) => {
  const formula = app.locator('#formula');
  await app.locator('#fromValue').fill('abc');
  await expect(formula).toBeHidden();
  await app.locator('#fromValue').fill('-500');
  await expect(formula).toBeHidden();
  await app.locator('#fromValue').fill('');
  await expect(formula).toBeVisible();
  await app.locator('#categories button', { hasText: 'Length' }).click();
  await app.locator('#fromValue').fill('1,5');
  await expect(formula).toBeHidden();
  await app.locator('#fromValue').fill('2');
  await expect(formula).toHaveText('1 km = 0.621371 mi');
});
