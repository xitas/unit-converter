'use strict';
// Contrast in both themes: text meets WCAG AA (4.5:1), and control
// borders meet 3:1 against what surrounds them (WCAG 1.4.11).
const { test, expect, animationsDone } = require('./fixtures.js');

/* Runs in the page: every visible text and every control border, with its
   contrast ratio against the background behind it. */
function measureContrast() {
  const rgba = (c) => {
    const n = c.match(/[\d.]+/g).map(Number);
    return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 };
  };
  const lum = (c) => {
    const [r, g, b] = [c.r, c.g, c.b].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  /* The first opaque background at or above an element. */
  const backgroundOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = rgba(getComputedStyle(e).backgroundColor);
      if (c.a === 1) return c;
    }
    return rgba(getComputedStyle(document.documentElement).backgroundColor);
  };
  const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : '');

  const text = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (!visible(el) || el.closest('[disabled]') || el.tagName === 'OPTION' || el.tagName === 'SCRIPT') continue;
    const ownText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim() !== '');
    const isField = (el.tagName === 'INPUT' && el.value !== '') || el.tagName === 'SELECT';
    if (!ownText && !isField) continue;
    text.push({ el: name(el), ratio: ratio(rgba(getComputedStyle(el).color), backgroundOf(el)) });
  }

  const borders = [];
  for (const el of document.body.querySelectorAll('button, select, input')) {
    if (!visible(el) || el.disabled) continue;
    const s = getComputedStyle(el);
    if (parseFloat(s.borderTopWidth) === 0) continue;
    borders.push({ el: name(el), ratio: ratio(rgba(s.borderTopColor), backgroundOf(el.parentElement)) });
  }
  return { text, borders };
}

for (const scheme of ['light', 'dark']) {
  test('text and control borders have enough contrast in ' + scheme + ' mode', async ({ app }) => {
    await app.emulateMedia({ colorScheme: scheme });
    for (const state of ['default', 'invalid input']) {
      if (state === 'invalid input') await app.locator('#fromValue').fill('abc');
      await animationsDone(app);
      const { text, borders } = await app.evaluate(measureContrast);
      expect(text.length).toBeGreaterThan(20);
      expect(borders.length).toBeGreaterThan(10);
      expect(text.filter((t) => t.ratio < 4.5), state + ': text below 4.5:1').toEqual([]);
      expect(borders.filter((b) => b.ratio < 3), state + ': borders below 3:1').toEqual([]);
    }
  });
}
