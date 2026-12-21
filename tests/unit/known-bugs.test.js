'use strict';
// Known bugs in the logic, not fixed yet. Each check states the correct
// behavior, so it fails today and is reported as a todo, not a failure.
// The guard test below fails if any check starts passing: then the bug
// is fixed and its check belongs with the regular tests.
// Bugs that need a page are in tests/browser/known-bugs.spec.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const Units = require('../../assets/js/units.js');
const Convert = require('../../assets/js/convert.js');
const NumberText = require('../../assets/js/number.js');
const Settings = require('../../assets/js/settings.js');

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
const conv = (v, cat, a, b) => Convert.convert(v, unit(cat, a), unit(cat, b));
const { parse, format } = NumberText;

/* ---------- Reading numbers ---------- */

bug('a decimal comma is not read as a thousands separator: "1,5" is not 15', () => {
  assert.notEqual(parse('1,5'), 15);
});

bug('commas in the wrong places are not dropped: "1,2,3" is not 123', () => {
  assert.notEqual(parse('1,2,3'), 123);
});

bug('"0x10" is not read as hexadecimal', () => {
  assert.equal(parse('0x10'), null);
});

bug('"0b10" is not read as binary', () => {
  assert.equal(parse('0b10'), null);
});

bug('"0o10" is not read as octal', () => {
  assert.equal(parse('0o10'), null);
});

bug('spaces inside a number are not dropped anywhere: "1 2.3 4" is not 12.34', () => {
  assert.notEqual(parse('1 2.3 4'), 12.34);
});
