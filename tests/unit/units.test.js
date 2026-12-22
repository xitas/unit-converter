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

/* Every unit, exactly as defined: id, name, symbol and factor (base units
   per unit). The factors are exact definitions from NIST SP 811 Appendix B,
   NIST Handbook 44 Appendix C, and the SI Brochure (prefixes, minute, hour,
   day). IEC 80000-13 for binary prefixes. A null symbol is checked in
   known-bugs.test.js instead. */
const TABLE = {
  length: { base: 'm', from: 'km', to: 'mi', units: [
    ['mm', 'Millimeter', 'mm', 0.001], ['cm', 'Centimeter', 'cm', 0.01], ['m', 'Meter', 'm', 1],
    ['km', 'Kilometer', 'km', 1000], ['in', 'Inch', 'in', 0.0254], ['ft', 'Foot', 'ft', 0.3048],
    ['yd', 'Yard', 'yd', 0.9144], ['mi', 'Mile', 'mi', 1609.344], ['nmi', 'Nautical mile', 'nmi', 1852]] },
  mass: { base: 'kg', from: 'kg', to: 'lb', units: [
    ['mg', 'Milligram', 'mg', 1e-6], ['g', 'Gram', 'g', 0.001], ['kg', 'Kilogram', 'kg', 1],
    ['t', 'Metric tonne', 't', 1000], ['oz', 'Ounce', 'oz', 0.028349523125], ['lb', 'Pound', 'lb', 0.45359237],
    ['st', 'Stone', 'st', 6.35029318]] },
  temperature: { base: 'k', from: 'c', to: 'f', units: [
    ['c', 'Celsius', '°C', null], ['f', 'Fahrenheit', '°F', null], ['k', 'Kelvin', 'K', 1]] },
  volume: { base: 'l', from: 'l', to: 'gal', units: [
    ['ml', 'Milliliter', 'mL', 0.001], ['l', 'Liter', 'L', 1], ['m3', 'Cubic meter', 'm³', 1000],
    ['tsp', 'Teaspoon (US)', 'tsp', 0.00492892159375], ['tbsp', 'Tablespoon (US)', 'tbsp', 0.01478676478125],
    ['floz', 'Fluid ounce (US)', 'fl oz', 0.0295735295625], ['cup', 'Cup (US)', 'cup', 0.2365882365],
    ['pt', 'Pint (US)', 'pt', 0.473176473], ['qt', 'Quart (US)', 'qt', 0.946352946],
    ['gal', 'Gallon (US)', 'gal', 3.785411784]] },
  area: { base: 'm2', from: 'm2', to: 'ft2', units: [
    ['mm2', 'Square millimeter', 'mm²', 1e-6], ['cm2', 'Square centimeter', 'cm²', 1e-4],
    ['m2', 'Square meter', 'm²', 1], ['ha', 'Hectare', 'ha', 10000], ['km2', 'Square kilometer', 'km²', 1e6],
    ['in2', 'Square inch', 'in²', 0.00064516], ['ft2', 'Square foot', 'ft²', 0.09290304],
    ['ac', 'Acre', 'ac', 4046.8564224], ['mi2', 'Square mile', 'mi²', 2589988.110336]] },
  speed: { base: 'ms', from: 'kmh', to: 'mph', units: [
    ['ms', 'Meter per second', 'm/s', 1], ['kmh', 'Kilometer per hour', 'km/h', 1 / 3.6],
    ['mph', 'Mile per hour', 'mph', 0.44704], ['kn', 'Knot', 'kn', 1852 / 3600], ['fts', 'Foot per second', 'ft/s', 0.3048]] },
  time: { base: 's', from: 'h', to: 'min', units: [
    ['msec', 'Millisecond', 'ms', 0.001], ['s', 'Second', 's', 1], ['min', 'Minute', 'min', 60],
    ['h', 'Hour', 'h', 3600], ['d', 'Day', 'd', 86400], ['wk', 'Week', 'wk', 604800],
    ['yr', 'Year (365.25 days)', 'yr', 31557600]] },
  data: { base: 'b', from: 'gb', to: 'mb', units: [
    ['bit', 'Bit', 'bit', 0.125], ['b', 'Byte', 'B', 1], ['kb', 'Kilobyte (1,000 B)', null, 1e3],
    ['mb', 'Megabyte', 'MB', 1e6], ['gb', 'Gigabyte', 'GB', 1e9], ['tb', 'Terabyte', 'TB', 1e12],
    ['kib', 'Kibibyte (1,024 B)', 'KiB', 1024], ['mib', 'Mebibyte', 'MiB', 1048576], ['gib', 'Gibibyte', 'GiB', 1073741824]] },
  energy: { base: 'j', from: 'kcal', to: 'kj', units: [
    ['j', 'Joule', 'J', 1], ['kj', 'Kilojoule', 'kJ', 1000], ['cal', 'Calorie', 'cal', 4.184],
    ['kcal', 'Kilocalorie', 'kcal', 4184], ['wh', 'Watt hour', 'Wh', 3600], ['kwh', 'Kilowatt hour', 'kWh', 3.6e6],
    ['btu', 'BTU', 'BTU', 1055.05585262]] },
  pressure: { base: 'pa', from: 'bar', to: 'psi', units: [
    ['pa', 'Pascal', 'Pa', 1], ['kpa', 'Kilopascal', 'kPa', 1000], ['bar', 'Bar', 'bar', 1e5],
    // psi is checked against its exact value in known-bugs.test.js.
    ['psi', 'Pound per sq. inch', 'psi', null], ['atm', 'Atmosphere', 'atm', 101325],
    ['mmhg', 'Millimeter of mercury', 'mmHg', 133.322387415]] }
};

test('every unit has exactly the expected id, name, symbol and factor', () => {
  assert.deepEqual(Units.categories.map((c) => c.id), Object.keys(TABLE));
  for (const c of Units.categories) {
    const want = TABLE[c.id];
    assert.deepEqual(c.units.map((u) => u.id), want.units.map((w) => w[0]), c.id + ' unit ids');
    for (const [id, name, sym, factor] of want.units) {
      const u = c.units.find((x) => x.id === id);
      assert.equal(u.name, name, id);
      if (sym !== null) assert.equal(u.sym, sym, id);
      if (factor !== null) assert.equal(u.f, factor, id + ' factor');
    }
  }
});

test('every category has the expected label and default pair', () => {
  const labels = ['Length', 'Mass', 'Temperature', 'Volume', 'Area', 'Speed', 'Time', 'Data', 'Energy', 'Pressure'];
  assert.deepEqual(Units.categories.map((c) => c.label), labels);
  for (const c of Units.categories) {
    assert.equal(c.from, TABLE[c.id].from, c.id + ' from');
    assert.equal(c.to, TABLE[c.id].to, c.id + ' to');
  }
});

test('Celsius and Fahrenheit convert to and from kelvin at known points', () => {
  const c = byId('temperature').units.find((u) => u.id === 'c');
  const fa = byId('temperature').units.find((u) => u.id === 'f');
  assert.equal(c.to(0), 273.15);
  assert.equal(c.to(100), 373.15);
  assert.equal(c.to(-273.15), 0);
  assert.equal(c.from(0), -273.15);
  assert.equal(c.from(273.15), 0);
  assert.equal(c.from(373.15), 100);
  assert.equal(fa.to(32), 273.15);
  assert.equal(fa.to(212), 373.15);
  assert.equal(fa.to(-459.67), 0);
  assert.equal(fa.from(273.15), 32);
  assert.equal(fa.from(373.15), 212);
  assert.equal(fa.from(310.15), 98.6);
});

test('temperature units know absolute zero in their own scale', () => {
  const t = byId('temperature').units;
  assert.deepEqual(t.map((u) => [u.id, u.zero]), [['c', -273.15], ['f', -459.67], ['k', 0]]);
  for (const c of Units.categories) {
    if (c.id === 'temperature') continue;
    for (const u of c.units) assert.equal(u.zero, undefined, u.id);
  }
});

test('the temperature formulas give the same results as the conversion', () => {
  const t = byId('temperature');
  const convert = require('../../assets/js/convert.js').convert;
  const ids = t.units.map((u) => u.id);
  const pairs = ids.flatMap((a) => ids.filter((b) => b !== a).map((b) => a + '>' + b));
  assert.deepEqual(Object.keys(t.formulas).sort(), pairs.sort());
  for (const [pair, formula] of Object.entries(t.formulas)) {
    const [a, b] = pair.split('>').map((id) => t.units.find((u) => u.id === id));
    const [left, right] = formula.split(' = ');
    assert.equal(left, b.sym, formula);
    assert.ok(right.includes(a.sym), formula);
    const expr = right.replace(a.sym, 'v').replace(/×/g, '*').replace(/−/g, '-');
    const f = new Function('v', 'return ' + expr);
    for (const v of [-40, 0, 32, 100, 273.15, 1234.5]) {
      assert.ok(Math.abs(f(v) - convert(v, a, b)) < 1e-9, formula + ' at ' + v);
    }
  }
});
