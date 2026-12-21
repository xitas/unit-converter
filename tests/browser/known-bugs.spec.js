'use strict';
// Known bugs that need a page, not fixed yet. Each test states the correct
// behavior and is marked as expected to fail, so Playwright reports an
// error as soon as one passes: then the bug is fixed and the test belongs
// with the regular tests. Run with SHOW_KNOWN_BUGS=1 to see each failure.
// Logic bugs are in tests/unit/known-bugs.test.js.
const { test, expect, animationsDone } = require('./fixtures.js');

const bug = process.env.SHOW_KNOWN_BUGS ? test : test.fail;

// The values are already on the page; no need to wait the full 5 s.
const quick = expect.configure({ timeout: 1000 });

/* ---------- Rounded values reused ---------- */

bug('Swap twice gives back the value you typed', async ({ app }) => {
  await app.locator('#precision').selectOption('4');
  await app.locator('#fromUnit').selectOption('in');
  await app.locator('#toUnit').selectOption('mi');
  await app.locator('#fromValue').fill('1');
  await app.locator('#swap').click();
  await app.locator('#swap').click();
  await quick(app.locator('#fromValue')).toHaveValue('1');
});

bug('clicking the To unit in the list keeps the value typed in To', async ({ app }) => {
  await app.locator('#precision').selectOption('4');
  await app.locator('#toValue').fill('1');
  await app.locator('#results .name').getByText('Mile', { exact: true }).click();
  await quick(app.locator('#toValue')).toHaveValue('1');
});

bug('after typing in To, the list shows the typed value for the To unit', async ({ app }) => {
  await app.locator('#precision').selectOption('4');
  await app.locator('#toValue').fill('1');
  await quick(app.locator('#results .is-to .num')).toHaveText('1');
});

/* ---------- Temperature and the formula line ---------- */

bug('temperatures below absolute zero are not accepted', async ({ app }) => {
  await app.locator('#categories button', { hasText: 'Temperature' }).click();
  await app.locator('#toUnit').selectOption('k');
  await app.locator('#fromValue').fill('-300');
  // -300 °C would be -26.85 K, which cannot exist.
  await quick(app.locator('#toValue')).not.toHaveValue(/^-/);
});

bug('the formula line does not claim a ratio for temperature scales', async ({ app }) => {
  await app.locator('#categories button', { hasText: 'Temperature' }).click();
  // 2 °C is not 2 × 33.8 °F, so "1 °C = 33.8 °F" misleads.
  await quick(app.locator('#formula')).not.toHaveText('1 °C = 33.8 °F');
});

bug('the formula line is not shown for invalid input', async ({ app }) => {
  await app.locator('#fromValue').fill('abc');
  await quick.poll(() => app.locator('#formula').evaluate((e) => e.offsetParent === null || e.textContent.trim() === ''))
    .toBe(true);
});

/* ---------- Copy ---------- */

bug('Copy is disabled while To holds invalid text', async ({ app }) => {
  await app.locator('#toValue').fill('abc');
  await quick(app.locator('#copy')).toBeDisabled();
});

bug('"Copied" lasts 1.5 s after the last click, not the first', async ({ page, baseURL }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.resolve() } });
  });
  await page.goto(baseURL);
  const copy = page.locator('#copy');
  await copy.click();
  await expect(copy).toHaveText('Copied');
  await page.clock.runFor(1000);
  await copy.click();
  await expect(copy).toHaveText('Copied');
  // 1.6 s after the first click, but only 0.6 s after the second.
  await page.clock.runFor(600);
  await quick(copy).toHaveText('Copied');
});

/* ---------- Swap icon ---------- */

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
  bug('the swap arrows point from one box to the other on ' + name, async ({ app }) => {
    await app.setViewportSize(viewport);
    await animationsDone(app);
    const layout = await swapIconLayout(app);
    expect(layout.arrowsHorizontal, JSON.stringify(layout)).toBe(layout.boxesSideBySide);
  });
}

/* ---------- Outside requests ---------- */

// Google Fonts is allowed until the design step removes it (CLAUDE.md),
// but the README promises that nothing leaves the browser.
bug('the page loads nothing from other sites', async ({ app, external }) => {
  await app.evaluate(() => document.fonts.ready);
  expect(external).toEqual([]);
});

/* ---------- Accessibility ---------- */

/* Contrast of each control's border against what surrounds it. */
function borderContrasts(page) {
  return page.evaluate(() => {
    const rgb = (c) => c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    const lum = (c) => {
      const [r, g, b] = rgb(c).map((v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    const border = (sel) => getComputedStyle(document.querySelector(sel)).borderTopColor;
    const bg = (sel) => getComputedStyle(document.querySelector(sel)).backgroundColor;
    return {
      valueBox: ratio(border('#fromValue'), bg('.converter')),
      unitSelect: ratio(border('#fromUnit'), bg('.converter')),
      categoryButton: ratio(border('#categories button[aria-pressed="false"]'), bg('body'))
    };
  });
}

// WCAG 2.2 SC 1.4.11 Non-text Contrast: 3:1 for the edges of controls.
for (const scheme of ['light', 'dark']) {
  bug('control borders have 3:1 contrast in ' + scheme + ' mode', async ({ app }) => {
    await app.emulateMedia({ colorScheme: scheme });
    await animationsDone(app);
    const c = await borderContrasts(app);
    expect(Math.min(c.valueBox, c.unitSelect, c.categoryButton), JSON.stringify(c)).toBeGreaterThanOrEqual(3);
  });
}

// WCAG 2.2 SC 1.4.1 Use of Color, and 3.3.1 Error Identification.
bug('invalid input is explained in text, not only by a red border', async ({ app }) => {
  await app.locator('#fromValue').fill('abc');
  await quick(app.locator('#fromValue')).toHaveAccessibleDescription(/\S/);
});
