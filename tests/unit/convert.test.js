'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Units = require('../../assets/js/units.js');
const Convert = require('../../assets/js/convert.js');
const { runRoundTrips, pairs } = require('../helpers/round-trip.js');

const unit = (catId, unitId) => Units.categories.find((c) => c.id === catId).units.find((u) => u.id === unitId);
const conv = (v, cat, a, b) => Convert.convert(v, unit(cat, a), unit(cat, b));

function near(actual, expected, tol) {
  assert.ok(Math.abs(actual - expected) <= (tol || 1e-12) * Math.max(1, Math.abs(expected)), actual + ' is not ' + expected);
}

test('linear units convert through the base unit', () => {
  near(conv(1, 'length', 'km', 'mi'), 1000 / 1609.344);
  near(conv(1, 'length', 'ft', 'in'), 12);
  near(conv(1, 'mass', 'kg', 'lb'), 1 / 0.45359237);
  near(conv(1, 'volume', 'gal', 'cup'), 16);
  near(conv(1, 'data', 'gib', 'mib'), 1024);
  near(conv(1, 'speed', 'mph', 'kmh'), 1.609344);
  near(conv(2, 'time', 'h', 'min'), 120);
});

test('temperature uses offsets', () => {
  near(conv(0, 'temperature', 'c', 'f'), 32);
  near(conv(100, 'temperature', 'c', 'f'), 212);
  near(conv(-40, 'temperature', 'c', 'f'), -40);
  near(conv(0, 'temperature', 'c', 'k'), 273.15);
  near(conv(32, 'temperature', 'f', 'k'), 273.15);
  near(conv(0, 'temperature', 'k', 'f'), -459.67);
});

test('toBase and fromBase are inverses', () => {
  for (const { a } of pairs()) {
    near(Convert.fromBase(a, Convert.toBase(a, 3.5)), 3.5);
  }
});

test('converting a unit to itself returns the value', () => {
  for (const { a, b } of pairs()) {
    if (a === b) near(Convert.convert(-12.75, a, b), -12.75);
  }
});

test('round trips over every unit pair (quick sample)', () => {
  const { checked, failures } = runRoundTrips(10, 20261221);
  assert.ok(checked > 5000);
  assert.deepEqual(failures, []);
});

test('toBase multiplies and fromBase divides by the factor, exactly', () => {
  const km = unit('length', 'km');
  assert.equal(Convert.toBase(km, 2.5), 2500);
  assert.equal(Convert.fromBase(km, 2500), 2.5);
  assert.equal(Convert.toBase(km, -3), -3000);
  assert.equal(Convert.fromBase(km, -3000), -3);
  assert.equal(Convert.toBase(km, 0), 0);
  assert.equal(Convert.fromBase(km, 0), 0);
  const lb = unit('mass', 'lb');
  assert.equal(Convert.toBase(lb, 1), 0.45359237);
  assert.equal(Convert.fromBase(lb, 0.45359237), 1);
});

test('toBase and fromBase use the functions of temperature units', () => {
  const c = unit('temperature', 'c');
  const f = unit('temperature', 'f');
  assert.equal(Convert.toBase(c, 0), 273.15);
  assert.equal(Convert.fromBase(c, 0), -273.15);
  assert.equal(Convert.toBase(f, 32), 273.15);
  assert.equal(Convert.fromBase(f, 373.15), 212);
});

test('exact conversions between linear units', () => {
  assert.equal(conv(1, 'length', 'km', 'm'), 1000);
  assert.equal(conv(1, 'length', 'mi', 'ft'), 5280);
  assert.equal(conv(1, 'length', 'yd', 'ft'), 3);
  assert.equal(conv(1, 'volume', 'gal', 'qt'), 4);
  assert.equal(conv(3.6, 'speed', 'kmh', 'ms'), 1);
  assert.equal(conv(1, 'data', 'kib', 'b'), 1024);
  assert.equal(conv(1, 'time', 'wk', 'h'), 168);
});

test('negative numbers and zero', () => {
  assert.equal(conv(-1, 'length', 'km', 'm'), -1000);
  assert.equal(conv(-2.5, 'mass', 'kg', 'g'), -2500);
  assert.equal(conv(-1, 'time', 'h', 's'), -3600);
  assert.equal(conv(0, 'length', 'km', 'mi'), 0);
  assert.equal(conv(0, 'pressure', 'psi', 'bar'), 0);
  assert.equal(conv(0, 'temperature', 'c', 'f'), 32);
  assert.equal(conv(-10, 'temperature', 'c', 'k'), 263.15);
});

test('temperature at known points, exactly', () => {
  assert.equal(conv(-40, 'temperature', 'c', 'f'), -40);
  assert.equal(conv(-40, 'temperature', 'f', 'c'), -40);
  assert.equal(conv(0, 'temperature', 'k', 'c'), -273.15);
  assert.equal(conv(-273.15, 'temperature', 'c', 'k'), 0);
  assert.equal(conv(-459.67, 'temperature', 'f', 'k'), 0);
  assert.equal(conv(0, 'temperature', 'c', 'k'), 273.15);
  assert.equal(conv(273.15, 'temperature', 'k', 'c'), 0);
  assert.equal(conv(100, 'temperature', 'c', 'f'), 212);
  assert.equal(conv(212, 'temperature', 'f', 'c'), 100);
  assert.equal(conv(32, 'temperature', 'f', 'c'), 0);
  assert.equal(conv(37, 'temperature', 'c', 'f'), 98.6);
  assert.equal(conv(98.6, 'temperature', 'f', 'c'), 37);
});

test('belowAbsoluteZero compares in the unit\'s own scale', () => {
  const c = unit('temperature', 'c');
  const f = unit('temperature', 'f');
  const k = unit('temperature', 'k');
  assert.equal(Convert.belowAbsoluteZero(-273.15, c), false);
  assert.equal(Convert.belowAbsoluteZero(-273.16, c), true);
  assert.equal(Convert.belowAbsoluteZero(-459.67, f), false);
  assert.equal(Convert.belowAbsoluteZero(-459.68, f), true);
  assert.equal(Convert.belowAbsoluteZero(0, k), false);
  assert.equal(Convert.belowAbsoluteZero(-1e-300, k), true);
  assert.equal(Convert.belowAbsoluteZero(-1e30, unit('length', 'm')), false);
});
