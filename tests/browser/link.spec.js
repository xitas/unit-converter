'use strict';
// Share links: opening one restores the conversion; Copy link makes one.
const { test, expect } = require('./fixtures.js');

test('opening a share link restores the conversion, and ignores what is invalid', async ({ page, baseURL }) => {
  await page.goto(baseURL + '#c=temperature&from=f&to=k&v=1/3');
  await expect(page.locator('#categories button[aria-pressed="true"]')).toHaveText('Temperature');
  await expect(page.locator('#fromUnit')).toHaveValue('f');
  await expect(page.locator('#toUnit')).toHaveValue('k');
  expect(await page.evaluate(() => App.values().from)).toBe('1/3');
  await expect(page.locator('#fromValue')).toHaveValue('0.333333');
  await expect(page.locator('#linkNote')).toBeHidden();

  // A new hash in the same tab is opened too; damaged parts are ignored.
  await page.evaluate(() => { location.hash = '#c=length&from=km&to=xx&v=2.5'; });
  await expect(page.locator('#categories button[aria-pressed="true"]')).toHaveText('Length');
  await expect(page.locator('#fromValue')).toHaveValue('2.5');
  await expect(page.locator('#linkNote')).toHaveText('Part of the link was ignored: the unit “xx”.');
});

test('Copy link makes a link of the current conversion, and typing never changes the address', async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    window.copied = [];
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.copied.push(t); return Promise.resolve(); } } });
  });
  await page.goto(baseURL);
  await page.locator('#fromValue').fill('1 1/2');
  await page.locator('#toUnit').selectOption('ft');
  expect(new URL(page.url()).hash).toBe('');
  await page.locator('#copyLink').click();
  await expect(page.locator('#copyLink')).toHaveText('Link copied');
  const [link] = await page.evaluate(() => window.copied);
  expect(link.split('#')[1]).toBe('c=length&from=km&to=ft&v=1.5');
  expect(new URL(page.url()).hash).toBe('');
});
