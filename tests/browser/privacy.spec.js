'use strict';
// Nothing typed leaves the browser: the page loads nothing from other sites.
const { test, expect } = require('./fixtures.js');

test('the page loads nothing from other sites', async ({ app, external }) => {
  await app.evaluate(() => document.fonts.ready);
  await app.locator('#fromValue').fill('42');
  await app.locator('#categories button', { hasText: 'Mass' }).click();
  expect(external).toEqual([]);
});

const POLICY = "connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'; frame-src 'none'";

test('the Content-Security-Policy and referrer policy are present', async ({ app }) => {
  await expect(app.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', POLICY);
  await expect(app.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
});

// Outside URLs, because Firefox exempts the page's own file:// URL from
// connect-src. The test fixture would also block these requests, so the
// violation reports are the proof that the policy blocked them first.
test('the Content-Security-Policy is enforced', async ({ app }) => {
  const result = await app.evaluate(async () => {
    const outside = 'https://example.com/';
    const violations = [];
    document.addEventListener('securitypolicyviolation', (e) => violations.push(e.effectiveDirective));
    let fetched = 'allowed';
    try { await fetch(outside); } catch (e) { fetched = 'blocked'; }

    const frame = document.createElement('iframe');
    frame.src = outside;
    document.body.appendChild(frame);

    const object = document.createElement('object');
    object.data = outside;
    document.body.appendChild(object);

    const form = document.createElement('form');
    form.action = outside;
    form.method = 'post';
    document.body.appendChild(form);
    form.requestSubmit();

    const base = document.createElement('base');
    base.href = outside;
    document.head.appendChild(base);
    const baseIgnored = document.baseURI !== outside;

    // Violation reports are delivered as tasks; wait until all four arrive.
    const want = ['connect-src', 'frame-src', 'object-src', 'form-action'];
    for (let i = 0; i < 100 && !want.every((d) => violations.includes(d)); i++) {
      await new Promise((r) => requestAnimationFrame(r));
    }
    frame.remove(); object.remove(); form.remove(); base.remove();
    return { fetched, baseIgnored, violations: [...new Set(violations)].sort() };
  });
  expect(result.fetched).toBe('blocked');
  expect(result.baseIgnored).toBe(true);
  expect(result.violations).toEqual(expect.arrayContaining(['connect-src', 'form-action', 'frame-src', 'object-src']));
});

test('the link-preview tags and structured data cause no policy violation', async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    window.violations = [];
    document.addEventListener('securitypolicyviolation', (e) => window.violations.push(e.effectiveDirective + ' ' + e.blockedURI));
  });
  await page.goto(baseURL);
  await expect(page.locator('#toValue')).not.toHaveValue('');
  const data = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent));
  expect(data['@type']).toBe('WebApplication');
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', POLICY);
  expect(await page.evaluate(() => window.violations)).toEqual([]);
});
