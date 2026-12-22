'use strict';
// Installing the app, over the local server: Chrome reports it installable,
// Install app appears where the browser offers it (without moving the
// header) and goes once installed, iPhone and iPad get the Share tip, and
// the manifest's shortcuts open straight where they say.
const { test, expect } = require('./fixtures.js');

test.use({ serviceWorkers: 'allow' });

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

test('Chrome reports the app as installable, with its manifest read without errors', async ({ app, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Chrome’s installability check');
  test.slow();
  const cdp = await context.newCDPSession(app);
  const manifest = await cdp.send('Page.getAppManifest');
  expect(manifest.url).toMatch(/\/unit-converter\/manifest\.webmanifest$/);
  expect(manifest.errors).toEqual([]);
  // Chrome checks the manifest, the icons and the service worker; it can take a moment.
  await expect.poll(async () => (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors, { timeout: 20000 }).toEqual([]);
});

test('Install app appears when the browser offers it, without moving the header, and goes once installed', async ({ app }) => {
  const button = app.getByRole('button', { name: 'Install app' });
  await expect(button).toBeHidden(); // until the browser offers it
  const header = () => app.locator('header').evaluate((h) => h.getBoundingClientRect().height);
  const before = await header();

  const prevented = await app.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true });
    e.prompt = () => { window.prompted = true; };
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(prevented).toBe(true); // the page's own button instead of the banner
  await expect(button).toBeVisible();
  expect(await header()).toBe(before);

  await button.focus();
  await app.keyboard.press('Enter');
  expect(await app.evaluate(() => window.prompted)).toBe(true);
  await app.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(button).toBeHidden();
  await expect(app.locator('#installNote')).toHaveText('Unit Converter is installed.');
  expect(await header()).toBe(before);
});

test.describe('on an iPhone', () => {
  test.use({ userAgent: IPHONE });
  test('Install app explains how: Share, then Add to Home Screen', async ({ app }) => {
    const button = app.getByRole('button', { name: 'Install app' });
    await expect(button).toBeVisible();
    await button.click();
    await expect(app.locator('#installNote')).toHaveText('Tap Share, then Add to Home Screen.');
  });
});

test('the shortcuts open the search, Length and Temperature', async ({ page, baseURL }) => {
  await page.goto(baseURL + '?action=search');
  await expect(page.getByRole('combobox', { name: 'Find a unit' })).toBeFocused();
  expect(new URL(page.url()).search).toBe(''); // reloading won't do it again

  await page.goto(baseURL + '#c=temperature');
  await expect(page.locator('#categories button[aria-pressed="true"]')).toHaveText('Temperature');
  await page.goto('about:blank');
  await page.goto(baseURL + '#c=length');
  await expect(page.locator('#categories button[aria-pressed="true"]')).toHaveText('Length');
  await expect(page.locator('#linkNote')).toBeHidden();
});
