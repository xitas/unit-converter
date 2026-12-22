'use strict';
// The category picker holds 19 categories. On a 390 px phone it is one
// row that scrolls sideways, with fades where more chips are hidden.
const { test, expect, animationsDone, reload, reloadUnreliable, RELOAD_REASON } = require('./fixtures.js');

test.use({ viewport: { width: 390, height: 844 } });

const state = (page) => page.evaluate(() => {
  const nav = document.getElementById('categories');
  const wrap = document.getElementById('catsWrap');
  const chips = Array.from(nav.querySelectorAll('button'));
  const navBox = nav.getBoundingClientRect();
  const chosen = nav.querySelector('[aria-pressed="true"]').getBoundingClientRect();
  return {
    count: chips.length,
    rows: new Set(chips.map((b) => Math.round(b.getBoundingClientRect().top))).size,
    scrolls: nav.scrollWidth > nav.clientWidth,
    pageWidth: document.documentElement.scrollWidth,
    left: wrap.classList.contains('more-left'),
    right: wrap.classList.contains('more-right'),
    chosenVisible: chosen.left >= navBox.left - 1 && chosen.right <= navBox.right + 1
  };
});

test('on a phone the chips are one row that scrolls, with fade hints', async ({ app }) => {
  await animationsDone(app);
  let s = await state(app);
  expect(s.count).toBe(19);
  expect(s.rows).toBe(1);
  expect(s.scrolls).toBe(true);
  expect(s.pageWidth).toBeLessThanOrEqual(390);
  expect([s.left, s.right]).toEqual([false, true]);

  await app.locator('#categories').evaluate((nav) => { nav.scrollLeft = nav.scrollWidth; });
  await expect.poll(async () => { const x = await state(app); return [x.left, x.right]; }).toEqual([true, false]);
});

test('the keyboard reaches every chip, and the chosen one stays in view', async ({ app, browserName, baseURL }) => {
  test.skip(reloadUnreliable(browserName, baseURL), RELOAD_REASON);
  await app.locator('#categories button').first().focus();
  for (let i = 0; i < 18; i++) await app.keyboard.press('Tab');
  const last = app.locator('#categories button', { hasText: 'Fuel economy' });
  await expect(last).toBeFocused();
  await app.keyboard.press('Enter');
  await expect(last).toHaveAttribute('aria-pressed', 'true');
  await expect(app.locator('#toUnit')).toHaveValue('mpg');
  await expect.poll(async () => (await state(app)).chosenVisible).toBe(true);

  // After a reload the saved category is scrolled into view too.
  await reload(app);
  await expect(app.locator('#categories button[aria-pressed="true"]')).toHaveText('Fuel economy');
  await expect.poll(async () => (await state(app)).chosenVisible).toBe(true);
  await expect.poll(async () => (await state(app)).left).toBe(true);
});

test('on desktop the chips wrap and nothing scrolls', async ({ app }) => {
  await app.setViewportSize({ width: 1280, height: 800 });
  await animationsDone(app);
  await expect.poll(async () => { const s = await state(app); return [s.scrolls, s.left, s.right]; }).toEqual([false, false, false]);
  expect((await state(app)).rows).toBeGreaterThan(1);
});
