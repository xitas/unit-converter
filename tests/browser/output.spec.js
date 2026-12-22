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
