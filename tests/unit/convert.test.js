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
