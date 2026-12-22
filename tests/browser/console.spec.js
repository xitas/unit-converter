'use strict';
// No console errors or warnings in normal use: both themes, every
// category, from file:// and over http.
const { test, expect, colorScheme } = require('./fixtures.js');

// Normal use, so the service worker runs too (over http).
test.use({ serviceWorkers: 'allow' });

for (const scheme of ['light', 'dark']) {
  test('no console errors or warnings in normal use, ' + scheme + ' theme', async ({ page, baseURL }) => {
    test.slow();
    const messages = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') messages.push(m.type() + ': ' + m.text()); });
    page.on('pageerror', (e) => messages.push('page error: ' + e.message));
    await page.goto(baseURL);
    await expect(page.locator('#toValue')).not.toHaveValue('');
    await colorScheme(page, scheme);

    const chips = page.locator('#categories button');
    for (let i = 0; i < await chips.count(); i++) {
      await chips.nth(i).click();
      await page.locator('#fromValue').fill('12.5');
      await expect(page.locator('#toValue')).not.toHaveValue('');
      await page.locator('#toValue').fill('3');
      await page.locator('#swap').click();
    }
    // A few other things people do.
    await page.locator('#categories button', { hasText: 'Length' }).click();
    await page.locator('#fromValue').fill('5 ft 3 in');
    await page.locator('#fromInfo').click();
    await page.locator('#search').fill('100 f in c');
    await page.locator('#search').press('Enter');
    await page.locator('#favorite').click();
    await page.locator('#style').selectOption('engineering');
    await page.locator('#mixed').check();
    await page.locator('#fractions').check();
    await page.locator('#theme button[data-choice="' + (scheme === 'light' ? 'dark' : 'light') + '"]').click();
    await page.locator('#copyLink').click();
    await page.reload();
    await expect(page.locator('#toValue')).not.toHaveValue('');
    expect(messages).toEqual([]);
  });
}
