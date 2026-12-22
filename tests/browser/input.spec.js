'use strict';
// Reading what is typed: invalid input is explained in text next to the
// box, linked with aria-describedby, not only by its border.
const { test, expect, animationsDone, reload, reloadUnreliable, RELOAD_REASON } = require('./fixtures.js');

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

test('the number style changes how results are written', async ({ app }) => {
  await app.locator('#fromValue').fill('12.345');
  const to = app.locator('#toValue');
  await expect(to).toHaveValue('7.67083');
  await app.locator('#style').selectOption('engineering');
  await app.locator('#fromValue').fill('0.012345');
  await expect(to).toHaveValue('7.67083e-3');
  await expect(app.locator('#results .is-to .num')).toHaveText('7.67083e-3');
  await app.locator('#style').selectOption('scientific');
  await expect(to).toHaveValue('7.67083e-3');
  await expect(app.locator('#formula')).toHaveText('1 km = 6.21371e-1 mi');
  await app.locator('#style').selectOption('plain');
  await expect(to).toHaveValue('0.00767083');
});

test('choosing Comma reads the typed text again and writes results with a comma', async ({ app, browserName, baseURL }) => {
  test.skip(reloadUnreliable(browserName, baseURL), RELOAD_REASON);
  const decimal = app.locator('#decimal');
  await expect(decimal.locator('option[value="auto"]')).toHaveText('Auto (period)');
  await app.locator('#fromValue').fill('1,5');
  await expect(app.locator('#fromError')).toContainText('Did you mean 1.5?');

  await decimal.selectOption('comma');
  await expect(app.locator('#fromError')).toBeHidden();
  await expect(app.locator('#toValue')).toHaveValue('0,932057');
  await expect(app.locator('#formula')).toHaveText('1 km = 0,621371 mi');
  await expect(app.locator('#results .is-to .num')).toHaveText('0,932057');

  await app.locator('#toValue').fill('2.5');
  await expect(app.locator('#toError')).toContainText('Did you mean 2,5?');
  await app.locator('#toValue').fill('1.234,5');
  await expect(app.locator('#fromValue')).toHaveValue('1986,74');

  await reload(app);
  await expect(decimal).toHaveValue('comma');
});

test.describe('in a German-language browser', () => {
  test.use({ locale: 'de-DE' });

  test('Auto uses a decimal comma', async ({ app }) => {
    await expect(app.locator('#decimal option[value="auto"]')).toHaveText('Auto (comma)');
    await app.locator('#fromValue').fill('2,5');
    await expect(app.locator('#toValue')).toHaveValue('1,55343');
    await app.locator('#decimal').selectOption('period');
    await expect(app.locator('#fromError')).toContainText('Did you mean 2.5?');
  });
});

test('a message under one box does not move the other box', async ({ app }) => {
  await app.setViewportSize({ width: 1280, height: 800 });
  await animationsDone(app);
  const top = () => app.locator('#toValue').evaluate((e) => e.getBoundingClientRect().top);
  const before = await top();
  await app.locator('#fromValue').fill('1,5');
  await expect(app.locator('#fromError')).toBeVisible();
  await animationsDone(app);
  expect(await top()).toBe(before);
});

test('math and mixed units in the box, with a note saying how they were read', async ({ app }) => {
  const from = app.locator('#fromValue');
  const note = app.locator('#fromError');
  await app.locator('#fromUnit').selectOption('ft');
  await from.fill('5 ft 3 in');
  await expect(note).toHaveText('Read as 5.25 ft');
  await expect(note).toHaveClass(/is-note/);
  await expect(from).toHaveAttribute('aria-invalid', 'false');
  await expect(app.locator('#toValue')).toHaveValue('0.000994318');

  // Changing the unit reads the same text again in the new unit.
  await app.locator('#fromUnit').selectOption('m');
  await expect(note).toHaveText('Read as 1.6002 m');

  await from.fill('2 × (3 + 1)');
  await expect(note).toHaveText('Read as 8 m');
  await expect(app.locator('#toValue')).toHaveValue('0.00497097');

  await from.fill('5 fot');
  await expect(note).toHaveText('Unknown unit fot — did you mean ft?');
  await expect(note).not.toHaveClass(/is-note/);
  await expect(from).toHaveAttribute('aria-invalid', 'true');
  await expect(app.locator('#toValue')).toHaveValue('');
});

test('switching category after typing units carries the number, not the units', async ({ app }) => {
  await app.locator('#fromUnit').selectOption('ft');
  await app.locator('#fromValue').fill('5 ft 3 in');
  await expect(app.locator('#fromError')).toHaveText('Read as 5.25 ft');
  await app.locator('#categories button', { hasText: 'Volume' }).click();
  await expect(app.locator('#fromValue')).toHaveValue('5.25');
  await expect(app.locator('#fromError')).toBeHidden();
  await expect(app.locator('#toValue')).not.toHaveValue('');
  // A plain typed number is carried as typed, as before.
  await app.locator('#fromValue').fill('1,234.5');
  await app.locator('#categories button', { hasText: 'Mass' }).click();
  await expect(app.locator('#fromValue')).toHaveValue('1,234.5');
});
