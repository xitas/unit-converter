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

/* ---------- Writing numbers ---------- */

// The code switches to exponent notation below 1e-9, but String() already
// does so below 1e-6, so 0.00000123 and 1.23e-7 look different although
// both are above the coded boundary.
bug('small numbers use one notation down to the 1e-9 boundary: 1.23e-7 is 0.000000123', () => {
  assert.equal(format(1.23e-6, 6), '0.00000123');
  assert.equal(format(1.23e-7, 6), '0.000000123');
  assert.equal(format(1.23e-8, 6), '0.0000000123');
});

bug('a value that rounds up to 1e15 uses exponent notation like 1e15 does', () => {
  assert.equal(format(1e15, 6), '1e+15');
  assert.equal(format(999999999999999.9, 6), '1e+15');
});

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
