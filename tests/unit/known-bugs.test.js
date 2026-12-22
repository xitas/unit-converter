'use strict';
// Known bugs in the logic, not fixed yet. Each check states the correct
// behavior, so it fails today and is reported as a todo, not a failure.
// The guard test below fails if any check starts passing: then the bug
// is fixed and its check belongs with the regular tests.
// Bugs that need a page are in tests/browser/known-bugs.spec.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const Units = require('../../assets/js/units.js');

const BUGS = [];

function bug(name, check) {
  BUGS.push({ name, check });
  test(name, { todo: 'known bug' }, check);
}

test('every known bug in this file still fails', () => {
  const fixed = BUGS.filter((b) => {
    try { b.check(); return true; } catch (e) { return false; }
  });
  assert.deepEqual(fixed.map((b) => b.name), [], 'fixed now: move these checks into the regular tests');
});

const unit = (catId, unitId) => Units.categories.find((c) => c.id === catId).units.find((u) => u.id === unitId);

/* ---------- Unit data ---------- */

// SI prefix kilo is a lowercase k (SI Brochure; IEC 80000-13).
bug('the kilobyte symbol is kB, with the SI prefix k', () => {
  assert.equal(unit('data', 'kb').sym, 'kB');
});
