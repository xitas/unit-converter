'use strict';
// The theme switch: System, Light and Dark icon buttons.
const { test, expect, animationsDone, colorScheme, reload, reloadUnreliable, RELOAD_REASON } = require('./fixtures.js');

const bg = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const LIGHT_BG = 'rgb(242, 242, 242)';
const DARK_BG = 'rgb(28, 28, 28)';

test('three labelled buttons with tooltips, the chosen one pressed and marked by shape', async ({ app }) => {
  const group = app.getByRole('group', { name: 'Theme' });
  const buttons = group.getByRole('button');
  await expect(buttons).toHaveCount(3);
  for (const [name, tip] of [['System theme', 'System theme'], ['Light theme', 'Light theme'], ['Dark theme', 'Dark theme']]) {
    const b = group.getByRole('button', { name, exact: true });
    await expect(b).toBeVisible();
    await expect(b.locator('.tip')).toBeHidden();
    await b.hover();
    await expect(b.locator('.tip')).toBeVisible();
    await expect(b.locator('.tip')).toHaveText(tip);
  }
  await expect(group.getByRole('button', { name: 'System theme' })).toHaveAttribute('aria-pressed', 'true');

  await group.getByRole('button', { name: 'Dark theme' }).click();
  await expect(group.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true');
  await expect(group.getByRole('button', { name: 'System theme' })).toHaveAttribute('aria-pressed', 'false');
  await animationsDone(app);
  // A bar under the chosen button, not only a different color.
  const bar = (name) => group.getByRole('button', { name }).evaluate((b) => getComputedStyle(b, '::after').borderBottomWidth);
  expect(await bar('Dark theme')).toBe('2px');
  expect(await bar('Light theme')).toBe('0px');
});

test('the tooltip shows on keyboard focus and Escape hides it', async ({ app }) => {
  const light = app.getByRole('button', { name: 'Light theme' });
  await app.getByRole('button', { name: 'System theme' }).focus();
  await app.keyboard.press('Tab');
  await expect(light).toBeFocused();
  await expect(light.locator('.tip')).toBeVisible();
  await app.keyboard.press('Escape');
  await expect(light.locator('.tip')).toBeHidden();
});

test('the choice is stored, applied before the page is drawn, and System follows the system', async ({ app, browserName, baseURL }) => {
  test.skip(reloadUnreliable(browserName, baseURL), RELOAD_REASON);
  await colorScheme(app, 'light');
  await app.getByRole('button', { name: 'Dark theme' }).click();
  await animationsDone(app);
  await expect.poll(() => bg(app)).toBe(DARK_BG);
  expect(await app.evaluate(() => localStorage.getItem('unit-converter.theme'))).toBe('dark');

  // Record the theme at the moment <body> starts, before any paint.
  await app.addInitScript(() => {
    new MutationObserver((records, observer) => {
      if (document.body) {
        window.themeAtBody = document.documentElement.getAttribute('data-theme');
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await reload(app);
  expect(await app.evaluate(() => window.themeAtBody)).toBe('dark');
  await expect(app.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true');

  await app.getByRole('button', { name: 'System theme' }).click();
  await animationsDone(app);
  await expect.poll(() => bg(app)).toBe(LIGHT_BG);
  await colorScheme(app, 'dark');
  await animationsDone(app);
  await expect.poll(() => bg(app)).toBe(DARK_BG);

  await app.getByRole('button', { name: 'Light theme' }).click();
  await animationsDone(app);
  await expect.poll(() => bg(app)).toBe(LIGHT_BG);
});
