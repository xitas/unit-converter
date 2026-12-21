'use strict';
// Unit data: structure, and each factor checked against its definition.
// Exact definitions: NIST SP 811 (2008), Appendix B, and NIST Handbook 44,
// Appendix C (international yard and pound, US liquid measure).
const test = require('node:test');
const assert = require('node:assert/strict');
const Units = require('../../assets/js/units.js');

const byId = (catId) => Units.categories.find((c) => c.id === catId);
const f = (catId, unitId) => byId(catId).units.find((u) => u.id === unitId).f;

/* Equal within a few units in the last place. */
function near(actual, expected, rel) {
  const tol = Math.abs(expected) * (rel || 1e-15);
  assert.ok(Math.abs(actual - expected) <= tol, actual + ' is not ' + expected);
}

test('has the ten categories in order', () => {
  assert.deepEqual(Units.categories.map((c) => c.id),
    ['length', 'mass', 'temperature', 'volume', 'area', 'speed', 'time', 'data', 'energy', 'pressure']);
});

test('every category is well formed', () => {
  for (const c of Units.categories) {
    const ids = c.units.map((u) => u.id);
    assert.equal(new Set(ids).size, ids.length, c.id + ' has duplicate unit ids');
    assert.ok(ids.includes(c.from), c.id + ' default from unit');
    assert.ok(ids.includes(c.to), c.id + ' default to unit');
    assert.equal(typeof c.label, 'string');
    for (const u of c.units) {
      assert.equal(typeof u.name, 'string');
      assert.equal(typeof u.sym, 'string');
      if (u.to || u.from) {
        assert.equal(typeof u.to, 'function', u.id);
        assert.equal(typeof u.from, 'function', u.id);
      } else {
        assert.ok(Number.isFinite(u.f) && u.f > 0, u.id + ' factor');
      }
    }
  }
});

test('each category has exactly one base unit with factor 1', () => {
  const base = { length: 'm', mass: 'kg', temperature: 'k', volume: 'l', area: 'm2', speed: 'ms', time: 's', data: 'b', energy: 'j', pressure: 'pa' };
  for (const c of Units.categories) {
    assert.deepEqual(c.units.filter((u) => u.f === 1).map((u) => u.id), [base[c.id]], c.id);
  }
});

test('length: international yard and nautical mile', () => {
  assert.equal(f('length', 'in'), 0.0254);
  assert.equal(f('length', 'ft'), 0.3048);
  assert.equal(f('length', 'yd'), 0.9144);
  assert.equal(f('length', 'mi'), 1609.344);
  assert.equal(f('length', 'nmi'), 1852);
  assert.equal(f('length', 'mm'), 1e-3);
  assert.equal(f('length', 'km'), 1e3);
});

test('mass: international pound', () => {
  assert.equal(f('mass', 'lb'), 0.45359237);
  near(f('mass', 'oz'), 0.45359237 / 16);
  near(f('mass', 'st'), 0.45359237 * 14);
  assert.equal(f('mass', 't'), 1000);
  assert.equal(f('mass', 'mg'), 1e-6);
});

test('volume: US gallon is 231 cubic inches', () => {
  const gal = 231 * Math.pow(0.254, 3); // liters
  near(f('volume', 'gal'), gal);
  near(f('volume', 'qt'), gal / 4);
  near(f('volume', 'pt'), gal / 8);
  near(f('volume', 'cup'), gal / 16);
  near(f('volume', 'floz'), gal / 128);
  near(f('volume', 'tbsp'), gal / 256);
  near(f('volume', 'tsp'), gal / 768);
  assert.equal(f('volume', 'm3'), 1000);
});

test('area: squares of the length units and the international acre', () => {
  near(f('area', 'in2'), 0.0254 * 0.0254);
  near(f('area', 'ft2'), 0.3048 * 0.3048);
  near(f('area', 'mi2'), 1609.344 * 1609.344);
  near(f('area', 'ac'), 43560 * 0.3048 * 0.3048);
  assert.equal(f('area', 'ha'), 1e4);
});

test('speed, time and data', () => {
  near(f('speed', 'kmh'), 1000 / 3600);
  near(f('speed', 'mph'), 1609.344 / 3600);
  near(f('speed', 'kn'), 1852 / 3600);
  assert.equal(f('speed', 'fts'), 0.3048);
  assert.equal(f('time', 'yr'), 365.25 * 86400);
  assert.equal(f('time', 'wk'), 7 * 86400);
  assert.equal(f('data', 'bit'), 1 / 8);
  assert.equal(f('data', 'gib'), Math.pow(1024, 3));
  assert.equal(f('data', 'tb'), 1e12);
});

test('energy and pressure', () => {
  assert.equal(f('energy', 'cal'), 4.184); // thermochemical calorie
  assert.equal(f('energy', 'kwh'), 3.6e6);
  assert.equal(f('energy', 'btu'), 1055.05585262); // International Table BTU
  near(f('pressure', 'psi'), 0.45359237 * 9.80665 / (0.0254 * 0.0254), 1e-12);
  assert.equal(f('pressure', 'atm'), 101325);
  assert.equal(f('pressure', 'bar'), 1e5);
  assert.equal(f('pressure', 'mmhg'), 133.322387415);
});
