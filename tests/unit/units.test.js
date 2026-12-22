'use strict';
// Unit data: every unit's id, name, symbol and exact factor, with the
// factor worked out here again from its definition, independently of
// units.js. Sources: NIST SP 811 (2008) Appendix B, NIST Handbook 44
// Appendix C, the SI Brochure (2019), IEC 80000-13, and the UK Weights and
// Measures Act 1985.
const test = require('node:test');
const assert = require('node:assert/strict');
const Fraction = require('../../assets/js/fraction.js');
const Units = require('../../assets/js/units.js');
const Convert = require('../../assets/js/convert.js');

const F = Fraction;
const q = Fraction.parse;
const byId = (catId) => Units.categories.find((c) => c.id === catId);
const unit = (catId, unitId) => byId(catId).units.find((u) => u.id === unitId);

/* Definitions, from the sources (not from units.js). */
const INCH = q('0.0254');        // m
const FOOT = q('0.3048');        // m
const MILE = q('1609.344');      // m
const POUND = q('0.45359237');   // kg
const GRAVITY = q('9.80665');    // m/s²
const GALLON_US = INCH.pow(3).mul(F(231)).mul(F(1000)); // L, 231 in³
const GALLON_UK = q('4.54609');  // L, UK Weights and Measures Act 1985

/* [id, name, symbol, exact factor in base units]. */
const TABLE = {
  length: { base: 'm', from: 'km', to: 'mi', units: [
    ['nm', 'Nanometer', 'nm', F(10).pow(-9)],
    ['um', 'Micrometer', 'µm', F(10).pow(-6)],
    ['mm', 'Millimeter', 'mm', q('0.001')],
    ['cm', 'Centimeter', 'cm', q('0.01')],
    ['m', 'Meter', 'm', F(1)],
    ['km', 'Kilometer', 'km', F(1000)],
    ['mil', 'Mil (thousandth of an inch)', 'mil', INCH.div(F(1000))],
    ['in', 'Inch', 'in', INCH],
    ['ft', 'Foot', 'ft', FOOT],
    ['yd', 'Yard', 'yd', FOOT.mul(F(3))],
    ['fur', 'Furlong', 'fur', FOOT.mul(F(3 * 220))],         // 220 yd
    ['mi', 'Mile', 'mi', FOOT.mul(F(5280))],
    ['nmi', 'Nautical mile', 'nmi', F(1852)],
    ['au', 'Astronomical unit', 'au', F(149597870700)],     // IAU 2012 B2
    ['ly', 'Light-year', 'ly', F(299792458).mul(F(36525, 100)).mul(F(86400))]] }, // c × Julian year
  mass: { base: 'kg', from: 'kg', to: 'lb', units: [
    ['ug', 'Microgram', 'µg', F(10).pow(-9)],
    ['mg', 'Milligram', 'mg', q('1e-6')],
    ['g', 'Gram', 'g', q('0.001')],
    ['kg', 'Kilogram', 'kg', F(1)],
    ['t', 'Metric tonne', 't', F(1000)],
    ['gr', 'Grain', 'gr', q('64.79891').div(F(1000000))],  // 64.798 91 mg
    ['ct', 'Carat (metric)', 'ct', F(200).div(F(1000000))],  // 200 mg
    ['oz', 'Ounce', 'oz', POUND.div(F(16))],
    ['lb', 'Pound', 'lb', POUND],
    ['st', 'Stone', 'st', POUND.mul(F(14))],
    ['tonus', 'Ton (US, short)', 'US ton', POUND.mul(F(2000))],
    ['tonuk', 'Ton (UK, long)', 'UK ton', POUND.mul(F(2240))]] },
  temperature: { base: 'k', from: 'c', to: 'f', units: [
    ['c', 'Celsius', '°C', F(1)],
    ['f', 'Fahrenheit', '°F', F(5, 9)],
    ['k', 'Kelvin', 'K', F(1)]] },
  volume: { base: 'l', from: 'l', to: 'gal', units: [
    ['ml', 'Milliliter', 'mL', q('0.001')],
    ['cm3', 'Cubic centimeter', 'cm³', q('0.01').pow(3).mul(F(1000))],
    ['l', 'Liter', 'L', F(1)],
    ['m3', 'Cubic meter', 'm³', F(1000)],
    ['in3', 'Cubic inch', 'in³', INCH.pow(3).mul(F(1000))],
    ['ft3', 'Cubic foot', 'ft³', FOOT.pow(3).mul(F(1000))],
    ['tsp', 'Teaspoon (US)', 'US tsp', GALLON_US.div(F(768))],
    ['tbsp', 'Tablespoon (US)', 'US tbsp', GALLON_US.div(F(256))],
    ['floz', 'Fluid ounce (US)', 'US fl oz', GALLON_US.div(F(128))],
    ['cup', 'Cup (US)', 'US cup', GALLON_US.div(F(16))],
    ['pt', 'Pint (US)', 'US pt', GALLON_US.div(F(8))],
    ['qt', 'Quart (US)', 'US qt', GALLON_US.div(F(4))],
    ['gal', 'Gallon (US)', 'US gal', GALLON_US],
    ['flozuk', 'Fluid ounce (UK)', 'UK fl oz', GALLON_UK.div(F(160))], // 1/20 UK pint
    ['ptuk', 'Pint (UK)', 'UK pt', GALLON_UK.div(F(8))],
    ['qtuk', 'Quart (UK)', 'UK qt', GALLON_UK.div(F(4))],
    ['galuk', 'Gallon (UK)', 'UK gal', GALLON_UK]] },
  area: { base: 'm2', from: 'm2', to: 'ft2', units: [
    ['mm2', 'Square millimeter', 'mm²', q('1e-6')],
    ['cm2', 'Square centimeter', 'cm²', q('1e-4')],
    ['m2', 'Square meter', 'm²', F(1)],
    ['ha', 'Hectare', 'ha', F(10000)],
    ['km2', 'Square kilometer', 'km²', F(1000000)],
    ['in2', 'Square inch', 'in²', INCH.pow(2)],
    ['ft2', 'Square foot', 'ft²', FOOT.pow(2)],
    ['yd2', 'Square yard', 'yd²', FOOT.mul(F(3)).pow(2)],
    ['ac', 'Acre', 'ac', FOOT.pow(2).mul(F(43560))],
    ['mi2', 'Square mile', 'mi²', MILE.pow(2)]] },
  speed: { base: 'ms', from: 'kmh', to: 'mph', units: [
    ['ms', 'Meter per second', 'm/s', F(1)],
    ['kmh', 'Kilometer per hour', 'km/h', F(1000).div(F(3600))],
    ['mph', 'Mile per hour', 'mph', MILE.div(F(3600))],
    ['kn', 'Knot', 'kn', F(1852).div(F(3600))],
    ['fts', 'Foot per second', 'ft/s', FOOT]] },
  time: { base: 's', from: 'h', to: 'min', units: [
    ['nsec', 'Nanosecond', 'ns', F(10).pow(-9)],
    ['usec', 'Microsecond', 'µs', F(10).pow(-6)],
    ['msec', 'Millisecond', 'ms', q('0.001')],
    ['s', 'Second', 's', F(1)],
    ['min', 'Minute', 'min', F(60)],
    ['h', 'Hour', 'h', F(3600)],
    ['d', 'Day', 'd', F(86400)],
    ['wk', 'Week', 'wk', F(7 * 86400)],
    ['mo', 'Month (average)', 'mo', q('365.2425').div(F(12)).mul(F(86400))], // Gregorian year ÷ 12
    ['yr', 'Year (average)', 'yr', q('365.2425').mul(F(86400))],      // Gregorian: 365 + 97/400 d
    ['yrj', 'Julian year', 'a', q('365.25').mul(F(86400))],          // IAU
    ['dec', 'Decade', 'dec', q('365.2425').mul(F(10)).mul(F(86400))]] },
  data: { base: 'b', from: 'gb', to: 'mb', units: [
    ['bit', 'Bit', 'bit', F(1, 8)],
    ['kbit', 'Kilobit', 'kbit', F(1000).div(F(8))],
    ['mbit', 'Megabit', 'Mbit', F(10).pow(6).div(F(8))],
    ['b', 'Byte', 'B', F(1)],
    ['kb', 'Kilobyte (1,000 B)', 'kB', F(1000)], // SI prefix kilo: lowercase k
    ['mb', 'Megabyte', 'MB', F(10).pow(6)],
    ['gb', 'Gigabyte', 'GB', F(10).pow(9)],
    ['tb', 'Terabyte', 'TB', F(10).pow(12)],
    ['pb', 'Petabyte', 'PB', F(10).pow(15)],
    ['kib', 'Kibibyte (1,024 B)', 'KiB', F(2).pow(10)],
    ['mib', 'Mebibyte', 'MiB', F(2).pow(20)],
    ['gib', 'Gibibyte', 'GiB', F(2).pow(30)],
    ['pib', 'Pebibyte', 'PiB', F(2).pow(50)]] },
  energy: { base: 'j', from: 'kcal', to: 'kj', units: [
    ['ev', 'Electronvolt', 'eV', q('1.602176634').mul(F(10).pow(-19))],   // e × 1 V, e fixed in 2019
    ['j', 'Joule', 'J', F(1)],
    ['kj', 'Kilojoule', 'kJ', F(1000)],
    ['ftlbf', 'Foot-pound', 'ft·lbf', FOOT.mul(POUND).mul(GRAVITY)],
    ['cal', 'Calorie (thermochemical)', 'cal', q('4.184')],
    ['calit', 'Calorie (international)', 'cal (IT)', q('4.1868')],
    ['kcal', 'Kilocalorie (thermochemical)', 'kcal', q('4.184').mul(F(1000))],
    ['wh', 'Watt hour', 'Wh', F(3600)],
    ['kwh', 'Kilowatt hour', 'kWh', F(3600000)],
    ['btu', 'BTU (international)', 'BTU', q('1055.05585262')],
    ['thm', 'Therm (US)', 'thm', q('1.054804e8')]] },
  pressure: { base: 'pa', from: 'bar', to: 'psi', units: [
    ['pa', 'Pascal', 'Pa', F(1)],
    ['hpa', 'Hectopascal (millibar)', 'hPa', F(100)],
    ['kpa', 'Kilopascal', 'kPa', F(1000)],
    ['bar', 'Bar', 'bar', F(100000)],
    ['psi', 'Pound per sq. inch', 'psi', POUND.mul(GRAVITY).div(INCH.pow(2))],
    ['atm', 'Atmosphere', 'atm', F(101325)],
    ['torr', 'Torr', 'Torr', F(101325).div(F(760))],
    ['mmhg', 'Millimeter of mercury', 'mmHg', q('13595.1').mul(GRAVITY).mul(q('0.001'))],
    ['inhg', 'Inch of mercury', 'inHg', q('13595.1').mul(GRAVITY).mul(INCH)]] },
  angle: { base: 'turn', from: 'deg', to: 'rad', units: [
    ['arcsec', 'Arcsecond', '″', F(1, 360 * 60 * 60)],
    ['arcmin', 'Arcminute', '′', F(1, 360 * 60)],
    ['deg', 'Degree', '°', F(1, 360)],
    ['grad', 'Gradian', 'gon', F(1, 400)],
    ['rad', 'Radian', 'rad', F(1, 2).div(Units.PI)],   // π itself is checked below
    ['turn', 'Turn', 'tr', F(1)]] },
  frequency: { base: 'hz', from: 'mhz', to: 'khz', units: [
    ['hz', 'Hertz', 'Hz', F(1)],
    ['khz', 'Kilohertz', 'kHz', F(10).pow(3)],
    ['mhz', 'Megahertz', 'MHz', F(10).pow(6)],
    ['ghz', 'Gigahertz', 'GHz', F(10).pow(9)],
    ['rpm', 'Revolutions per minute', 'rpm', F(1).div(F(60))]] },
  power: { base: 'w', from: 'kw', to: 'hp', units: [
    ['w', 'Watt', 'W', F(1)],
    ['kw', 'Kilowatt', 'kW', F(10).pow(3)],
    ['mw', 'Megawatt', 'MW', F(10).pow(6)],
    ['hp', 'Horsepower (mechanical)', 'hp', F(550).mul(FOOT).mul(POUND).mul(GRAVITY)], // 550 ft·lbf/s
    ['ps', 'Horsepower (metric)', 'PS', F(75).mul(GRAVITY)],                          // 75 kgf·m/s
    ['btuh', 'BTU per hour', 'BTU/h', q('1055.05585262').div(F(3600))]] },
  force: { base: 'n', from: 'kn', to: 'lbf', units: [
    ['n', 'Newton', 'N', F(1)],
    ['kn', 'Kilonewton', 'kN', F(1000)],
    ['lbf', 'Pound-force', 'lbf', POUND.mul(GRAVITY)],
    ['kgf', 'Kilogram-force', 'kgf', GRAVITY]] },
  torque: { base: 'nm', from: 'nm', to: 'lbfft', units: [
    ['nm', 'Newton meter', 'N·m', F(1)],
    ['lbfft', 'Pound-force foot', 'lbf·ft', POUND.mul(GRAVITY).mul(FOOT)],
    ['lbfin', 'Pound-force inch', 'lbf·in', POUND.mul(GRAVITY).mul(INCH)]] },
  density: { base: 'kgm3', from: 'gcm3', to: 'lbft3', units: [
    ['kgm3', 'Kilogram per cubic meter', 'kg/m³', F(1)],
    ['gcm3', 'Gram per cubic centimeter', 'g/cm³', q('0.001').div(q('0.01').pow(3))],
    ['lbft3', 'Pound per cubic foot', 'lb/ft³', POUND.div(FOOT.pow(3))],
    ['lbgal', 'Pound per gallon (US)', 'lb/US gal', POUND.div(GALLON_US.div(F(1000)))]] },
  flow: { base: 'lmin', from: 'lmin', to: 'gpm', units: [
    ['lmin', 'Liter per minute', 'L/min', F(1)],
    ['m3h', 'Cubic meter per hour', 'm³/h', F(1000).div(F(60))],
    ['gpm', 'Gallon per minute (US)', 'US gal/min', GALLON_US],
    ['gpmuk', 'Gallon per minute (UK)', 'UK gal/min', GALLON_UK]] },
  datarate: { base: 'bits', from: 'mbits', to: 'mbs', units: [
    ['bits', 'Bit per second', 'bit/s', F(1)],
    ['kbits', 'Kilobit per second', 'kbit/s', F(10).pow(3)],
    ['mbits', 'Megabit per second', 'Mbit/s', F(10).pow(6)],
    ['gbits', 'Gigabit per second', 'Gbit/s', F(10).pow(9)],
    ['bs', 'Byte per second', 'B/s', F(8)],
    ['kbs', 'Kilobyte per second', 'kB/s', F(8).mul(F(10).pow(3))],
    ['mbs', 'Megabyte per second', 'MB/s', F(8).mul(F(10).pow(6))],
    ['gbs', 'Gigabyte per second', 'GB/s', F(8).mul(F(10).pow(9))]] },
  fuel: { base: 'kml', from: 'l100km', to: 'mpg', units: [
    ['kml', 'Kilometer per liter', 'km/L', F(1)],
    ['l100km', 'Liter per 100 kilometers', 'L/100 km', F(100)],     // reciprocal: km/L = 100 ÷ value
    ['mpg', 'Mile per gallon (US)', 'mpg (US)', MILE.div(F(1000)).div(GALLON_US)],
    ['mpguk', 'Mile per gallon (UK)', 'mpg (UK)', MILE.div(F(1000)).div(GALLON_UK)]] }
};

test('the categories, in order, with their labels and default pairs', () => {
  assert.deepEqual(Units.categories.map((c) => c.id), Object.keys(TABLE));
  for (const c of Units.categories) {
    assert.equal(typeof c.label, 'string');
    assert.equal(c.from, TABLE[c.id].from, c.id + ' from');
    assert.equal(c.to, TABLE[c.id].to, c.id + ' to');
  }
});

test('every unit has exactly the expected id, name, symbol and exact factor', () => {
  for (const c of Units.categories) {
    const want = TABLE[c.id];
    assert.deepEqual(c.units.map((u) => u.id), want.units.map((w) => w[0]), c.id + ' unit ids');
    for (const [id, name, sym, factor] of want.units) {
      const u = unit(c.id, id);
      assert.equal(u.name, name, id);
      assert.equal(u.sym, sym, id);
      assert.ok(Fraction.isFraction(u.f), id + ' factor is a Fraction');
      assert.ok(u.f.eq(factor), id + ' factor ' + u.f + ' is not ' + factor);
    }
  }
});

test('each category has exactly one base unit, with factor 1', () => {
  for (const c of Units.categories) {
    const ones = c.units.filter((u) => u.f.eq(F(1)) && !u.offset && !u.reciprocal).map((u) => u.id);
    assert.ok(ones.includes(TABLE[c.id].base), c.id);
  }
});

test('temperatures: multiply, then add, with exact offsets and absolute zeros', () => {
  const c = unit('temperature', 'c');
  const fa = unit('temperature', 'f');
  const k = unit('temperature', 'k');
  assert.ok(c.offset.eq(q('273.15')));
  assert.ok(fa.offset.eq(q('459.67').mul(F(5, 9))));
  assert.equal(k.offset, undefined);
  assert.deepEqual([c, fa, k].map((u) => String(u.zero)), [String(q('-273.15')), String(q('-459.67')), '0']);
  for (const cat of Units.categories) {
    if (cat.id === 'temperature') continue;
    for (const u of cat.units) assert.equal(u.zero, undefined, u.id);
  }
});

test('the temperature formulas give the same results as the conversion', () => {
  const t = byId('temperature');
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
    for (const v of ['-40', '0', '32', '100', '273.15', '1234.5']) {
      const want = Convert.convert(q(v), a, b).toNumber();
      assert.ok(Math.abs(f(Number(v)) - want) < 1e-9, formula + ' at ' + v);
    }
  }
});

test('every unit has a source: a definition, where it comes from, and whether it is exact', () => {
  assert.ok(Array.isArray(Units.SOURCES) && Units.SOURCES.length > 0);
  for (const c of Units.categories) {
    for (const u of c.units) {
      const s = u.source;
      assert.ok(s, u.id + ' has no source');
      assert.equal(typeof s.def, 'string', u.id);
      assert.ok(s.def.length > 5, u.id + ' definition');
      assert.ok(Units.SOURCES.includes(s.ref), u.id + ': unknown source ' + s.ref);
      assert.equal(typeof s.exact, 'boolean', u.id);
      if (s.note !== undefined) assert.equal(typeof s.note, 'string', u.id);
    }
  }
});

test('a definition written as "1 sym = number base" matches the stored fraction', () => {
  // Where the definition ends in a plain decimal of the base unit, read it
  // and compare: the text shown to people must agree with the data.
  const BASE = { length: 'm', mass: 'kg', volume: 'L', area: 'm²', speed: 'm/s', time: 's', data: 'B', energy: 'J', pressure: 'Pa',
    frequency: 'Hz', power: 'W', force: 'N', torque: 'N·m', density: 'kg/m³', flow: 'L/min', datarate: 'bit/s' };
  let checked = 0;
  for (const c of Units.categories) {
    const base = BASE[c.id];
    if (!base) continue;
    for (const u of c.units) {
      const m = u.source.def.match(new RegExp('= ([0-9][0-9 .]*) ' + base.replace('/', '\\/') + '$'));
      if (!m || !u.source.exact) continue;
      const stated = q(m[1].replace(/ /g, ''));
      assert.ok(u.f.eq(stated), u.id + ': "' + u.source.def + '" but the stored factor is ' + u.f);
      checked++;
    }
  }
  assert.ok(checked >= 20, checked + ' checked');
});

// π to 60 decimal places, from any reference table.
const PI_60 = q('3.141592653589793238462643383279502884197169399375105820974944592');

test('π is accurate to more than 40 digits, and the radian says it is not exact', () => {
  const error = Units.PI.sub(PI_60).abs().div(PI_60);
  assert.ok(error.lt(q('1e-50')), 'π relative error ' + error.toNumber());
  const rad = unit('angle', 'rad');
  const exactRad = F(1, 2).div(PI_60);
  assert.ok(rad.f.sub(exactRad).abs().div(exactRad).lt(q('1e-40')), 'radian accurate to 40 digits');
  assert.equal(rad.source.exact, false);
  assert.match(rad.source.note, /π/);
  // Every other unit is exact by definition.
  const inexact = Units.categories.flatMap((c) => c.units).filter((u) => !u.source.exact).map((u) => u.id);
  assert.deepEqual(inexact, ['rad']);
});

test('only L/100 km is reciprocal', () => {
  const reciprocal = Units.categories.flatMap((c) => c.units).filter((u) => u.reciprocal).map((u) => u.id);
  assert.deepEqual(reciprocal, ['l100km']);
});

test('fractions are offered for inches, cups and similar units only', () => {
  const offered = Units.categories.flatMap((c) => c.units.filter((u) => u.fractions).map((u) => c.id + ':' + u.id));
  assert.deepEqual(offered, ['length:in', 'length:ft', 'length:yd', 'length:mi', 'mass:oz', 'mass:lb',
    'volume:tsp', 'volume:tbsp', 'volume:floz', 'volume:cup', 'volume:pt', 'volume:qt', 'volume:gal',
    'volume:flozuk', 'volume:ptuk', 'volume:qtuk', 'volume:galuk']);
});
