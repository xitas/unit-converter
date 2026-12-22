'use strict';
// Full precision is kept behind each box. Swap, list clicks and the
// "In every unit" list use it, never the rounded text.
const { test, expect } = require('./fixtures.js');

test('Swap twice gives back the value you typed', async ({ app }) => {
  await app.locator('#precision').selectOption('4');
  await app.locator('#fromUnit').selectOption('in');
  await app.locator('#toUnit').selectOption('mi');
  await app.locator('#fromValue').fill('1');
  await app.locator('#swap').click();
  await app.locator('#swap').click();
  await expect(app.locator('#fromValue')).toHaveValue('1');
});

test('clicking the To unit in the list keeps the value typed in To', async ({ app }) => {
  await app.locator('#precision').selectOption('4');
  await app.locator('#toValue').fill('1');
  await app.locator('#results .name').getByText('Mile', { exact: true }).click();
  await expect(app.locator('#toValue')).toHaveValue('1');
});

test('after typing in To, the list shows the typed value for the To unit', async ({ app }) => {
  await app.locator('#precision').selectOption('4');
  await app.locator('#toValue').fill('1');
  await expect(app.locator('#results .is-to .num')).toHaveText('1');
});

test('swapping back and forth many times returns exactly the typed value', async ({ app }) => {
  await app.locator('#precision').selectOption('4');
  await app.locator('#fromUnit').selectOption('ft');
  await app.locator('#toUnit').selectOption('in');
  await app.locator('#fromValue').fill('0.1');
  const start = await app.evaluate(() => App.values());
  expect(start.from).toBe('1/10');
  for (let i = 0; i < 25; i++) await app.locator('#swap').click();
  // An odd number of swaps: the typed value is now in To, with its unit.
  await expect(app.locator('#toUnit')).toHaveValue('ft');
  expect(await app.evaluate(() => App.values())).toEqual({ from: start.to, to: '1/10' });
  await expect(app.locator('#toValue')).toHaveValue('0.1');
  await app.locator('#swap').click();
  expect(await app.evaluate(() => App.values())).toEqual(start);
  await expect(app.locator('#fromValue')).toHaveValue('0.1');
});

test('rounding is only for display: a higher precision shows more of the same value', async ({ app }) => {
  await app.locator('#precision').selectOption('4');
  await app.locator('#toValue').fill('1.23456789');
  await expect(app.locator('#fromValue')).toHaveValue('1.987');
  await app.locator('#precision').selectOption('10');
  // 1.23456789 mi in km, from the typed value, not from 1.987.
  await expect(app.locator('#fromValue')).toHaveValue('1.986844426');
  // Exactly 1.23456789 × 1.609344 = 1.98684442636416.
  expect(await app.evaluate(() => App.values().from)).toBe('1552222208097/781250000000');
  await expect(app.locator('#toValue')).toHaveValue('1.23456789');
});

test('clicking another unit in the list keeps the quantity, at full precision', async ({ app }) => {
  await app.locator('#toValue').fill('1');
  await app.locator('#results .name').getByText('Foot', { exact: true }).click();
  await expect(app.locator('#toUnit')).toHaveValue('ft');
  await expect(app.locator('#toValue')).toHaveValue('5280');
  await app.locator('#results .name').getByText('Mile', { exact: true }).click();
  // Exactly 1 again: no rounding error on the way.
  expect(await app.evaluate(() => App.values().to)).toBe('1');
  await expect(app.locator('#toValue')).toHaveValue('1');
});
