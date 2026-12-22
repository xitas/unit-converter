'use strict';
// Contrast in both themes: text meets WCAG AA (4.5:1), control borders
// meet 3:1 against what surrounds them (WCAG 1.4.11), and a selected
// item's fill meets 3:1 against the unselected ones.
const { test, expect, animationsDone, colorScheme } = require('./fixtures.js');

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
  // A selected item (aria-pressed) against an unselected one in its group:
  // the fill must stand out at 3:1, and the text on it meet AA.
  const selected = [];
  for (const group of document.querySelectorAll('#categories, #theme')) {
    const on = group.querySelector('[aria-pressed="true"]');
    const off = group.querySelector('[aria-pressed="false"]');
    if (!on || !off || !visible(on)) continue;
    const onBg = rgba(getComputedStyle(on).backgroundColor);
    selected.push({
      el: group.id,
      fill: ratio(onBg, rgba(getComputedStyle(off).backgroundColor)),
      text: ratio(rgba(getComputedStyle(on).color), onBg),
      underline: getComputedStyle(on, '::after').content
    });
  }
  return { text, borders, selected };
}

for (const scheme of ['light', 'dark']) {
  test('text and control borders have enough contrast in ' + scheme + ' mode', async ({ app }) => {
    await colorScheme(app, scheme);
    for (const state of ['default', 'invalid input', 'source note open', 'search open']) {
      if (state === 'invalid input') await app.locator('#fromValue').fill('abc');
      if (state === 'source note open') await app.locator('#fromInfo').click();
      if (state === 'search open') await app.locator('#search').fill('gal');
      await animationsDone(app);
      const { text, borders, selected } = await app.evaluate(measureContrast);
      expect(selected.map((x) => x.el)).toEqual(['theme', 'categories']);
      expect(selected.filter((x) => x.fill < 3 || x.text < 4.5), state + ': selected items').toEqual([]);
      expect(selected.map((x) => x.underline), 'no underline under selected items').toEqual(['none', 'none']);
      expect(text.length).toBeGreaterThan(20);
      expect(borders.length).toBeGreaterThan(10);
      expect(text.filter((t) => t.ratio < 4.5), state + ': text below 4.5:1').toEqual([]);
      expect(borders.filter((b) => b.ratio < 3), state + ': borders below 3:1').toEqual([]);
    }
  });
}

// Swap icon: left and right when the boxes sit side by side, up and down
// when they are stacked.
/* Measures the icon on screen: are its strokes mostly horizontal, and are
   the From and To boxes side by side? */
function swapIconLayout(page) {
  return page.evaluate(() => {
    let dx = 0;
    let dy = 0;
    for (const path of document.querySelectorAll('#swap svg path')) {
      const m = path.getScreenCTM();
      const length = path.getTotalLength();
      let prev = null;
      for (let i = 0; i <= 200; i++) {
        const p = path.getPointAtLength((length * i) / 200);
        const s = new DOMPoint(p.x, p.y).matrixTransform(m);
        // Skip the jumps between sub-paths.
        if (prev && Math.hypot(s.x - prev.x, s.y - prev.y) < 3) {
          dx += Math.abs(s.x - prev.x);
          dy += Math.abs(s.y - prev.y);
        }
        prev = s;
      }
    }
    const from = document.getElementById('fromValue').getBoundingClientRect();
    const to = document.getElementById('toValue').getBoundingClientRect();
    return { arrowsHorizontal: dx > dy, boxesSideBySide: Math.abs(from.top - to.top) < 1 };
  });
}

for (const [name, viewport] of [['desktop', { width: 1280, height: 800 }], ['a 390 px phone', { width: 390, height: 844 }]]) {
  test('the swap arrows point from one box to the other on ' + name, async ({ app }) => {
    await app.setViewportSize(viewport);
    await animationsDone(app);
    const layout = await swapIconLayout(app);
    expect(layout.arrowsHorizontal, JSON.stringify(layout)).toBe(layout.boxesSideBySide);
  });
}
