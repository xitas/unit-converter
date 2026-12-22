'use strict';
// The result shown another way, under the To box: as a fraction, or in
// mixed units.
const { test, expect } = require('./fixtures.js');

test('fractions for inches, cups and similar units, when switched on', async ({ app }) => {
  const extra = app.locator('#toExtra');
  await app.locator('#toUnit').selectOption('in');
  await app.locator('#fromUnit').selectOption('mm');
  await app.locator('#fromValue').fill('81');
  await expect(app.locator('#toValue')).toHaveValue('3.18898');
  await expect(extra).toBeHidden();

  await app.locator('#fractions').check();
  await expect(extra).toHaveText('≈ 3 3/16 in, off by 0.0015');
  await expect(app.locator('#toValue')).toHaveAccessibleDescription(/3 3\/16 in/);
  await app.locator('#fromValue').fill('76.2');
  await expect(extra).toHaveText('= 3 in');

  // Not for units nobody measures in fractions.
  await app.locator('#toUnit').selectOption('cm');
  await expect(extra).toBeHidden();
  await app.locator('#fractions').uncheck();
});

test('mixed units for results, when switched on, together with fractions', async ({ app }) => {
  const extra = app.locator('#toExtra');
  await app.locator('#mixed').check();
  await app.locator('#fromUnit').selectOption('m');
  await app.locator('#toUnit').selectOption('in');
  await app.locator('#fromValue').fill('1.6002');
  await expect(extra).toHaveText('= 5 ft 3 in');
  await app.locator('#fractions').check();
  await expect(extra).toHaveText('= 63 in\n= 5 ft 3 in');

  await app.locator('#categories button', { hasText: 'Time' }).click();
  await app.locator('#fromValue').fill('1.01694444444');   // hours: 3660.999999984 s
  await app.locator('#toUnit').selectOption('s');
  await expect(extra).toHaveText('≈ 1 h 1 min 1 s');
});
