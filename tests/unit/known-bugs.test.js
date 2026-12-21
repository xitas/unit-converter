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

/* ---------- Floating-point errors in conversions (before rounding) ---------- */

bug('1 ft is exactly 12 in', () => {
  assert.equal(conv(1, 'length', 'ft', 'in'), 12);
});

bug('100 mg is exactly 0.1 g', () => {
  assert.equal(conv(100, 'mass', 'mg', 'g'), 0.1);
});

bug('1 in² is exactly 6.4516 cm²', () => {
  assert.equal(conv(1, 'area', 'in2', 'cm2'), 6.4516);
});

bug('100 K is exactly -173.15 °C', () => {
  assert.equal(conv(100, 'temperature', 'k', 'c'), -173.15);
});

bug('0 K is exactly -459.67 °F', () => {
  assert.equal(conv(0, 'temperature', 'k', 'f'), -459.67);
});

bug('0 °F is -160/9 °C, to the nearest double', () => {
  assert.equal(conv(0, 'temperature', 'f', 'c'), -160 / 9);
});

/* ---------- Unit data ---------- */

// 1 psi = 1 lbf/in² = 0.45359237 kg × 9.80665 m/s² / (0.0254 m)², exactly
// 6894.757293168361... Pa (NIST SP 811 Appendix B). The stored factor
// stops at 6894.757293168.
bug('psi uses the full value of its definition', () => {
  assert.equal(unit('pressure', 'psi').f, 6894.757293168361);
});

// SI prefix kilo is a lowercase k (SI Brochure; IEC 80000-13).
bug('the kilobyte symbol is kB, with the SI prefix k', () => {
  assert.equal(unit('data', 'kb').sym, 'kB');
});

/* ---------- Storage ---------- */

bug('the storage key starts with "unit-converter."', () => {
  assert.ok(Settings.KEY.startsWith('unit-converter.'), Settings.KEY);
});
