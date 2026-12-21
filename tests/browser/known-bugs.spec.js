'use strict';
// Known bugs that need a page, not fixed yet. Each test states the correct
// behavior and is marked as expected to fail, so Playwright reports an
// error as soon as one passes: then the bug is fixed and the test belongs
// with the regular tests. Run with SHOW_KNOWN_BUGS=1 to see each failure.
// Logic bugs are in tests/unit/known-bugs.test.js.
const { test, expect } = require('./fixtures.js');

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
