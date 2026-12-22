'use strict';
// Exact conversion: every result is compared as a fraction, so there is
// no tolerance anywhere.
const test = require('node:test');
const assert = require('node:assert/strict');
const Fraction = require('../../assets/js/fraction.js');
const Units = require('../../assets/js/units.js');
const Convert = require('../../assets/js/convert.js');
const { runRoundTrips, pairs } = require('../helpers/round-trip.js');

const q = Fraction.parse;
const unit = (catId, unitId) => Units.categories.find((c) => c.id === catId).units.find((u) => u.id === unitId);
const conv = (v, cat, a, b) => Convert.convert(q(v), unit(cat, a), unit(cat, b));

/* conv(...) is exactly the decimal text `want`. */
function is(v, cat, a, b, want) {
  const got = conv(v, cat, a, b);
  assert.ok(got.eq(q(want)), v + ' ' + a + ' → ' + b + ' gave ' + got + ', not ' + want);
}

test('exact conversions between linear units', () => {
  is('1', 'length', 'mi', 'km', '1.609344');
  is('1', 'length', 'km', 'm', '1000');
  is('1', 'length', 'ft', 'in', '12');
  is('1', 'length', 'mi', 'ft', '5280');
  is('1', 'length', 'yd', 'ft', '3');
  is('1', 'volume', 'gal', 'qt', '4');
  is('1', 'volume', 'gal', 'cup', '16');
  is('3.6', 'speed', 'kmh', 'ms', '1');
  is('1', 'speed', 'mph', 'kmh', '1.609344');
  is('1', 'data', 'kib', 'b', '1024');
  is('1', 'data', 'gib', 'mib', '1024');
  is('1', 'time', 'wk', 'h', '168');
  is('2', 'time', 'h', 'min', '120');
  is('1', 'mass', 'lb', 'kg', '0.45359237');
});

test('the old floating-point errors are gone', () => {
  is('1', 'length', 'ft', 'in', '12');            // was 12.000000000000002
  is('100', 'mass', 'mg', 'g', '0.1');            // was 0.09999999999999999
  is('1', 'area', 'in2', 'cm2', '6.4516');        // was 6.451599999999999
  is('100', 'temperature', 'k', 'c', '-173.15');  // was -173.14999999999998
  is('0', 'temperature', 'k', 'f', '-459.67');    // was -459.66999999999996
  is('0.1', 'length', 'm', 'cm', '10');
  assert.ok(conv('0', 'temperature', 'f', 'c').eq(q('-160/9')));
});

test('a result that is not a finite decimal stays an exact fraction', () => {
  assert.equal(String(conv('1', 'length', 'km', 'mi')), '15625/25146');
  assert.equal(String(conv('1', 'mass', 'kg', 'lb')), '100000000/45359237');
});

test('toBase and fromBase: multiply, then add', () => {
  const km = unit('length', 'km');
  assert.ok(Convert.toBase(km, q('2.5')).eq(q('2500')));
  assert.ok(Convert.fromBase(km, q('2500')).eq(q('2.5')));
  assert.ok(Convert.toBase(km, q('-3')).eq(q('-3000')));
  assert.ok(Convert.toBase(km, q('0')).isZero());
  const c = unit('temperature', 'c');
  const f = unit('temperature', 'f');
  assert.ok(Convert.toBase(c, q('0')).eq(q('273.15')));
  assert.ok(Convert.fromBase(c, q('0')).eq(q('-273.15')));
  assert.ok(Convert.toBase(f, q('32')).eq(q('273.15')));
  assert.ok(Convert.fromBase(f, q('373.15')).eq(q('212')));
});

test('toBase and fromBase are exact inverses for every unit', () => {
  for (const { a } of pairs()) {
    assert.ok(Convert.fromBase(a, Convert.toBase(a, q('3.5'))).eq(q('3.5')), a.id);
  }
});

test('negative numbers and zero', () => {
  is('-1', 'length', 'km', 'm', '-1000');
  is('-2.5', 'mass', 'kg', 'g', '-2500');
  is('-1', 'time', 'h', 's', '-3600');
  is('0', 'length', 'km', 'mi', '0');
  is('0', 'pressure', 'psi', 'bar', '0');
  is('0', 'temperature', 'c', 'f', '32');
  is('-10', 'temperature', 'c', 'k', '263.15');
});

test('temperature at known points, exactly', () => {
  is('-40', 'temperature', 'c', 'f', '-40');
  is('-40', 'temperature', 'f', 'c', '-40');
  is('0', 'temperature', 'k', 'c', '-273.15');
  is('-273.15', 'temperature', 'c', 'k', '0');
  is('-459.67', 'temperature', 'f', 'k', '0');
  is('0', 'temperature', 'c', 'k', '273.15');
  is('100', 'temperature', 'c', 'f', '212');
  is('212', 'temperature', 'f', 'c', '100');
  is('37', 'temperature', 'c', 'f', '98.6');
  is('98.6', 'temperature', 'f', 'c', '37');
});

test('psi comes out exactly from its definition', () => {
  // 1 psi = 0.45359237 kg × 9.80665 m/s² ÷ (0.0254 m)²
  const psi = q('0.45359237').mul(q('9.80665')).div(q('0.0254').pow(2));
  assert.ok(conv('1', 'pressure', 'psi', 'pa').eq(psi));
  assert.equal(String(psi), '8896443230521/1290320000');
});

test('converting a unit to itself returns the same value', () => {
  for (const { a } of pairs()) {
    const v = q('-12.75');
    assert.equal(Convert.convert(v, a, a), v);
  }
});

test('belowAbsoluteZero compares exactly, in the unit\'s own scale', () => {
  const c = unit('temperature', 'c');
  const f = unit('temperature', 'f');
  const k = unit('temperature', 'k');
  assert.equal(Convert.belowAbsoluteZero(q('-273.15'), c), false);
  assert.equal(Convert.belowAbsoluteZero(q('-273.1500000000000000001'), c), true);
  assert.equal(Convert.belowAbsoluteZero(q('-459.67'), f), false);
  assert.equal(Convert.belowAbsoluteZero(q('-459.68'), f), true);
  assert.equal(Convert.belowAbsoluteZero(q('0'), k), false);
  assert.equal(Convert.belowAbsoluteZero(q('-1e-300'), k), true);
  assert.equal(Convert.belowAbsoluteZero(q('-1e30'), unit('length', 'm')), false);
});

test('round trips over every unit pair are exact (quick sample)', () => {
  const { checked, failures } = runRoundTrips(10, 20261222);
  assert.ok(checked > 1000);
  assert.deepEqual(failures, []);
});

test('known values: length', () => {
  is('1', 'length', 'mi', 'km', '1.609344');
  is('1', 'length', 'mil', 'um', '25.4');
  is('1', 'length', 'fur', 'm', '201.168');
  is('8', 'length', 'fur', 'mi', '1');
  is('1', 'length', 'au', 'km', '149597870.7');
  is('1', 'length', 'ly', 'km', '9460730472580.8');
  is('1', 'length', 'um', 'nm', '1000');
});

test('known values: mass', () => {
  is('1', 'mass', 'gr', 'mg', '64.79891');
  is('7000', 'mass', 'gr', 'lb', '1');
  is('5', 'mass', 'ct', 'g', '1');
  is('1', 'mass', 'tonus', 'kg', '907.18474');
  is('1', 'mass', 'tonuk', 'kg', '1016.0469088');
  is('1', 'mass', 'tonuk', 'tonus', '1.12');
  is('1', 'mass', 'mg', 'ug', '1000');
});

test('known values: volume, with US and UK units kept apart', () => {
  is('1', 'volume', 'galuk', 'l', '4.54609');
  is('1', 'volume', 'gal', 'l', '3.785411784');
  is('1', 'volume', 'galuk', 'ptuk', '8');
  is('1', 'volume', 'ptuk', 'flozuk', '20');
  is('1', 'volume', 'in3', 'cm3', '16.387064');
  is('1', 'volume', 'ft3', 'in3', '1728');
  is('1', 'volume', 'gal', 'in3', '231');
  // 1 UK gal ≈ 1.20095 US gal, exactly 4.54609 ÷ 3.785411784.
  assert.ok(conv('1', 'volume', 'galuk', 'gal').eq(q('4.54609').div(q('3.785411784'))));
  assert.equal(conv('1', 'volume', 'galuk', 'gal').toNumber().toFixed(5), '1.20095');
});

test('known values: area and time', () => {
  is('1', 'area', 'yd2', 'ft2', '9');
  is('4840', 'area', 'yd2', 'ac', '1');
  is('1', 'time', 'mo', 'd', '30.436875');
  is('12', 'time', 'mo', 'yr', '1');           // 12 average months = 1 average year, exactly
  is('1', 'time', 'yr', 'd', '365.2425');
  is('400', 'time', 'yr', 'd', '146097');      // one Gregorian 400-year cycle
  is('1', 'time', 'yrj', 'd', '365.25');
  is('1', 'time', 'yrj', 's', '31557600');
  is('1', 'time', 'dec', 'yr', '10');
  // The light-year is a Julian year of light travel, not an average year.
  is('1', 'length', 'ly', 'm', String(299792458 * 31557600));
  is('1', 'time', 'usec', 'nsec', '1000');
  is('1', 'time', 's', 'nsec', '1000000000');
});

test('known values: data', () => {
  is('1', 'data', 'pib', 'b', '1125899906842624');
  is('1', 'data', 'pb', 'tb', '1000');
  is('1', 'data', 'mbit', 'kbit', '1000');
  is('8', 'data', 'mbit', 'mb', '1');
  is('1', 'data', 'kb', 'kbit', '8');
});

test('known values: energy', () => {
  is('1', 'energy', 'ftlbf', 'j', '1.3558179483314004');
  is('1', 'energy', 'kcal', 'cal', '1000');
  is('1', 'energy', 'calit', 'j', '4.1868');
  is('1', 'energy', 'kwh', 'wh', '1000');
  is('1', 'energy', 'ev', 'j', '1.602176634e-19');
  is('1', 'energy', 'thm', 'j', '105480400');
  // 1 therm = 29.300 111… kWh, a repeating decimal: exactly 105 480 400 ÷ 3 600 000.
  assert.ok(conv('1', 'energy', 'thm', 'kwh').eq(Fraction(105480400, 3600000)));
});

test('known values: pressure', () => {
  is('1', 'pressure', 'hpa', 'pa', '100');
  is('1013.25', 'pressure', 'hpa', 'atm', '1');
  is('760', 'pressure', 'torr', 'atm', '1');
  is('1', 'pressure', 'inhg', 'pa', '3386.388640341');
  is('1', 'pressure', 'inhg', 'mmhg', '25.4');
  is('1', 'pressure', 'mmhg', 'pa', '133.322387415');
});

test('known values: angle', () => {
  is('1', 'angle', 'turn', 'deg', '360');
  is('90', 'angle', 'deg', 'grad', '100');
  is('1', 'angle', 'deg', 'arcsec', '3600');
  is('1', 'angle', 'arcmin', 'arcsec', '60');
  // 180° is π rad, with the stored π.
  assert.ok(conv('180', 'angle', 'deg', 'rad').eq(Units.PI));
  assert.equal(conv('1', 'angle', 'rad', 'deg').toNumber().toFixed(10), '57.2957795131');
});

test('known values: frequency and power', () => {
  is('1', 'frequency', 'ghz', 'mhz', '1000');
  is('60', 'frequency', 'rpm', 'hz', '1');
  is('1', 'frequency', 'hz', 'rpm', '60');
  is('1', 'power', 'hp', 'w', '745.69987158227022');
  is('1', 'power', 'ps', 'w', '735.49875');
  is('1', 'power', 'mw', 'kw', '1000');
  // 1 hp ≈ 745.6999 W
  assert.equal(conv('1', 'power', 'hp', 'w').toNumber().toFixed(4), '745.6999');
  assert.ok(conv('3600', 'power', 'btuh', 'w').eq(q('1055.05585262')));
});

test('known values: force and torque', () => {
  is('1', 'force', 'lbf', 'n', '4.4482216152605');
  is('1', 'force', 'kgf', 'n', '9.80665');
  is('1', 'force', 'kn', 'n', '1000');
  is('1', 'torque', 'lbfft', 'nm', '1.3558179483314004');
  is('1', 'torque', 'lbfft', 'lbfin', '12');
  is('1', 'torque', 'lbfin', 'nm', '0.1129848290276167');
});

test('known values: density and flow rate', () => {
  is('1', 'density', 'gcm3', 'kgm3', '1000');
  // Water: about 62.43 lb/ft³ and 8.345 lb/US gal.
  assert.equal(conv('1', 'density', 'gcm3', 'lbft3').toNumber().toFixed(4), '62.4280');
  assert.equal(conv('1', 'density', 'gcm3', 'lbgal').toNumber().toFixed(4), '8.3454');
  is('1', 'flow', 'gpm', 'lmin', '3.785411784');
  is('1', 'flow', 'gpmuk', 'lmin', '4.54609');
  is('1', 'flow', 'm3h', 'lmin', '50/3');
  is('60', 'flow', 'lmin', 'm3h', '3.6');
});

test('known values: data rate', () => {
  is('100', 'datarate', 'mbits', 'mbs', '12.5');
  is('1', 'datarate', 'gbits', 'mbits', '1000');
  is('1', 'datarate', 'gbs', 'gbits', '8');
  is('1', 'datarate', 'kbs', 'bits', '8000');
});

test('known values: fuel economy, with L/100 km as the reciprocal', () => {
  is('10', 'fuel', 'l100km', 'kml', '10');
  is('4', 'fuel', 'l100km', 'kml', '25');
  is('25', 'fuel', 'kml', 'l100km', '4');
  // 10 L/100 km ≈ 23.5215 mpg (US) ≈ 28.2481 mpg (UK)
  assert.equal(conv('10', 'fuel', 'l100km', 'mpg').toNumber().toFixed(4), '23.5215');
  assert.equal(conv('10', 'fuel', 'l100km', 'mpguk').toNumber().toFixed(4), '28.2481');
  // Exactly: mpg (US) = 100 × 3.785411784 ÷ 1.609344 ÷ (L/100 km)
  assert.ok(conv('10', 'fuel', 'l100km', 'mpg').eq(q('378.5411784').div(q('1.609344')).div(q('10'))));
  // Round trip through the reciprocal is exact.
  assert.ok(Convert.convert(conv('7.3', 'fuel', 'l100km', 'mpguk'), unit('fuel', 'mpguk'), unit('fuel', 'l100km')).eq(q('7.3')));
});

test('zero fuel economy can\'t be converted to or from L/100 km', () => {
  assert.equal(conv('0', 'fuel', 'l100km', 'mpg'), null);
  assert.equal(conv('0', 'fuel', 'mpg', 'l100km'), null);
  assert.equal(conv('0', 'fuel', 'kml', 'l100km'), null);
  is('0', 'fuel', 'mpg', 'kml', '0');
  is('0', 'fuel', 'l100km', 'l100km', '0');
  assert.equal(Convert.toBase(unit('fuel', 'l100km'), q('0')), null);
  assert.equal(Convert.fromBase(unit('fuel', 'l100km'), q('0')), null);
});

test('fuel economy can\'t be negative; other categories can be', () => {
  const fuel = Units.categories.find((c) => c.id === 'fuel');
  assert.equal(Convert.negativeProblem(q('-5'), fuel), 'Fuel economy can\u2019t be negative.');
  assert.equal(Convert.negativeProblem(q('-0.000001'), fuel), 'Fuel economy can\u2019t be negative.');
  assert.equal(Convert.negativeProblem(q('0'), fuel), null);
  assert.equal(Convert.negativeProblem(q('5'), fuel), null);
  for (const c of Units.categories) {
    if (c.id !== 'fuel') assert.equal(Convert.negativeProblem(q('-5'), c), null, c.id);
  }
});

test('mixed units: the chain for a unit, and an exact split', () => {
  const cat = (id) => Units.categories.find((c) => c.id === id);
  const chain = (c, id) => (Convert.mixedChain(cat(c), unit(c, id)) || []).map((u) => u.id).join('+');
  assert.equal(chain('length', 'ft'), 'ft+in');
  assert.equal(chain('length', 'in'), 'ft+in');
  assert.equal(chain('length', 'm'), '');
  assert.equal(chain('mass', 'lb'), 'lb+oz');
  assert.equal(chain('mass', 'oz'), 'lb+oz');
  assert.equal(chain('mass', 'st'), 'st+lb');
  assert.equal(chain('time', 'min'), 'h+min+s');
  assert.equal(chain('volume', 'cup'), '');

  const split = (v, c, id, round) => {
    const r = Convert.split(q(v), unit(c, id), Convert.mixedChain(cat(c), unit(c, id)), round);
    return (r.negative ? '-' : '') + r.parts.map((p) => p.value + ' ' + p.unit.id).join(' ') + (r.exact ? '' : ' (rounded)');
  };
  assert.equal(split('5.25', 'length', 'ft'), '5 ft 3 in');
  assert.equal(split('63', 'length', 'in'), '5 ft 3 in');
  assert.equal(split('-5.25', 'length', 'ft'), '-5 ft 3 in');
  assert.equal(split('3661', 'time', 's'), '1 h 1 min 1 s');
  assert.equal(split('2.25', 'mass', 'lb'), '2 lb 4 oz');
  assert.equal(split('1.5', 'mass', 'st'), '1 st 7 lb');
  assert.equal(split('1/3', 'length', 'ft'), '0 ft 4 in');
  assert.equal(split('0.1', 'length', 'ft'), '0 ft 6/5 in');            // exact remainder
  // A rounded remainder that reaches the next unit carries over.
  const to4 = (x) => Fraction.parse(x.toNumber().toPrecision(4));
  assert.equal(split('11.99999', 'length', 'in', to4), '1 ft 0 in (rounded)');
  assert.equal(split('3599.99999', 'time', 's', to4), '1 h 0 min 0 s (rounded)');
});
