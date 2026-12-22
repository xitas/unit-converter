'use strict';
// The ⓘ button next to each unit opens its definition and source.
const { test, expect } = require('./fixtures.js');

test('the ⓘ button opens and closes the source note with the mouse', async ({ app }) => {
  const button = app.getByRole('button', { name: 'About Mile (mi)' });
  const note = app.locator('#toNote');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(button).toHaveAttribute('aria-controls', 'toNote');
  await expect(note).toBeHidden();

  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(note).toBeVisible();
  await expect(note).toHaveText('1 mi = 1609.344 m exactly. Source: NIST SP 811 (2008), Appendix B.');

  // It follows the chosen unit.
  await app.locator('#toUnit').selectOption('nmi');
  await expect(app.getByRole('button', { name: 'About Nautical mile (nmi)' })).toBeVisible();
  await expect(note).toHaveText('1 nmi = 1852 m exactly. Source: NIST SP 811 (2008), Appendix B.');

  const renamed = app.locator('#toInfo');
  await renamed.click();
  await expect(note).toBeHidden();
  await expect(renamed).toHaveAttribute('aria-expanded', 'false');
});

test('the ⓘ button works with the keyboard, and Escape closes the note', async ({ app }) => {
  await app.locator('#fromUnit').focus();
  await app.keyboard.press('Tab');
  const button = app.getByRole('button', { name: 'About Kilometer (km)' });
  await expect(button).toBeFocused();
  await app.keyboard.press('Enter');
  await expect(app.locator('#fromNote')).toHaveText('1 km = 1000 m exactly. Source: SI Brochure (BIPM, 9th edition, 2019).');
  await app.keyboard.press('Escape');
  await expect(app.locator('#fromNote')).toBeHidden();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await app.keyboard.press('Space');
  await expect(app.locator('#fromNote')).toBeVisible();
});

test('a note explains units that need it', async ({ app }) => {
  await app.locator('#categories button', { hasText: 'Time' }).click();
  await app.locator('#toUnit').selectOption('yrj');
  await app.getByRole('button', { name: 'About Julian year (a)' }).click();
  await expect(app.locator('#toNote')).toHaveText(
    '1 a = 365.25 d = 31 557 600 s exactly. Used in astronomy: the light-year is defined with it. Source: IAU 2012 Resolution B2 and IAU Style Manual.');
});
