'use strict';
// Reading what is typed: invalid input is explained in text next to the
// box, linked with aria-describedby, not only by its border.
const { test, expect } = require('./fixtures.js');

test('invalid input is explained in text next to the box', async ({ app }) => {
  const from = app.locator('#fromValue');
  const message = app.locator('#fromError');
  await expect(message).toBeHidden();
  await expect(from).toHaveAccessibleDescription('');

  await from.fill('1,5');
  const text = 'Commas only separate thousands, in groups of three (1,234.5). Did you mean 1.5?';
  await expect(message).toBeVisible();
  await expect(message).toHaveText(text);
  await expect(from).toHaveAttribute('aria-invalid', 'true');
  await expect(from).toHaveAccessibleDescription(text);
  await expect(app.locator('#toValue')).toHaveValue('');

  await from.fill('0x10');
  await expect(message).toHaveText('Only decimal numbers are allowed, not 0x, 0b or 0o.');

  await from.fill('1,234.5');
  await expect(message).toBeHidden();
  await expect(from).toHaveAttribute('aria-invalid', 'false');
  await expect(from).toHaveAccessibleDescription('');
  await expect(app.locator('#toValue')).toHaveValue('767.083');
});

test('the To box explains its own invalid input', async ({ app }) => {
  await app.locator('#toValue').fill('1 2.3 4');
  await expect(app.locator('#toError')).toHaveText('Spaces only separate thousands, in groups of three (1 234.5).');
  await expect(app.locator('#toValue')).toHaveAccessibleDescription(/^Spaces only/);
  await expect(app.locator('#fromError')).toBeHidden();
  await expect(app.locator('#fromValue')).toHaveValue('');
  await app.locator('#fromValue').fill('2');
  await expect(app.locator('#toError')).toBeHidden();
});
