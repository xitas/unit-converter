'use strict';
// Reading what people type: math, fractions, mixed numbers and mixed
// units, all exact, with clear messages. Never runs text as code.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Fraction = require('../../assets/js/fraction.js');
const Units = require('../../assets/js/units.js');
const Expression = require('../../assets/js/expression.js');

const q = Fraction.parse;
const cat = (id) => Units.categories.find((c) => c.id === id);
const unit = (c, id) => cat(c).units.find((u) => u.id === id);
const read = (text, c, u, decimal) => Expression.read(text, c ? { category: cat(c), unit: unit(c, u), decimal } : { decimal });

/* The text reads exactly as the fraction or decimal `want`. */
function is(text, want, c, u, decimal) {
  const r = read(text, c, u, decimal);
  if (!r.value) assert.fail(JSON.stringify(text) + ' gave ' + (r.error || 'nothing'));
  if (!r.value.eq(q(want))) assert.fail(JSON.stringify(text) + ' gave ' + r.value + ', not ' + want);
  return r;
}
function error(text, message, c, u, decimal) {
  const r = read(text, c, u, decimal);
  assert.equal(r.value, undefined, JSON.stringify(text) + ' should not be read');
  assert.equal(r.error, message, JSON.stringify(text));
}

test('plain numbers are read as before, with no note', () => {
  const r = is('1,234.5', '1234.5');
  assert.equal(r.note, undefined);
  is('0.1', '1/10');
  assert.deepEqual(read(''), { empty: true });
  assert.deepEqual(read('  '), { empty: true });
});

test('math: + − × ÷ (and * /), with precedence and parentheses, exactly', () => {
  assert.equal(is('2+3', '5').note, 'math');
  is('2 + 3 × 4', '14');
  is('(2 + 3) * 4', '20');
  is('10 ÷ 4', '2.5');
  is('10 / 4', '2.5');
  is('7 − 2 - 1', '4');
  is('1-2', '-1');
  is('2e3-1', '1999');
  is('2 * -3', '-6');
  is('-(1 + 2)', '-3');
  is('--2', '2');
  is('+5', '5');
  is('0.1 + 0.2', '0.3');
  is('1/3 + 1/3 + 1/3', '1');
  is('1e3 * 2', '2000');
  is('((((1))))', '1');
  is('2 × 3 ÷ 4 − 1', '0.5');
  is('1,234.5 + 0.5', '1235');
  is('1.234,5 + 0,5', '1235', null, null, ',');
});

test('fractions and mixed numbers', () => {
  is('1/3', '1/3');
  is('1 1/2', '1.5');
  is('-1 1/2', '-1.5');
  is('2 3/4 + 1/4', '3');
  is('10 1/16', '10.0625');
  // A space and three digits are a thousands group, not a mixed number.
  is('1 234', '1234');
});

test('mixed units are added up and converted to the box\'s unit', () => {
  const r = is('5 ft 3 in', '5.25', 'length', 'ft');
  assert.equal(r.note, 'units');
  assert.deepEqual(r.units.map((u) => u.id), ['ft', 'in']);
  is('5 ft 3 in', '1.6002', 'length', 'm');
  is('5ft3in', '5.25', 'length', 'ft');
  is("5' 3\"", '63', 'length', 'in');
  is('1h 30min', '1.5', 'time', 'h');
  is('1 h 30 min 30 s', '181/120', 'time', 'h');
  is('2 lb 4 oz', '2.25', 'mass', 'lb');
  is('1 st 7 lb', '21', 'mass', 'lb');
  is('1 1/2 cup', '1.5', 'volume', 'cup');
  is('(1 + 2) ft', '3', 'length', 'ft');
  is('5 ft + 3 in', '5.25', 'length', 'ft');
  is('-5 ft 3 in', '-5.25', 'length', 'ft');      // the sign applies to the whole
  is('2 kilometres 500 metres', '2.5', 'length', 'km');
  is('100 f', '340/9', 'temperature', 'c');       // one unit with an offset is fine
});

test('mixed units stay exact', () => {
  const r = read('60 km/h', 'speed', 'mph');
  assert.ok(r.value.eq(q('60000').div(q('1609.344'))));
  const g = read('1 gallon 1 cup', 'volume', 'l');
  assert.ok(g.value.eq(q('3.785411784').mul(q('17/16'))));
});

test('every error message', () => {
  error('(1+2', 'Missing “)”.');
  error('1+2)', 'Unexpected “)”: no “(” to close.');
  error('()', 'Empty parentheses.');
  error('5+', 'Something is missing after “+”.');
  error('5 × ', 'Something is missing after “×”.');
  error('1/0', 'Can’t divide by zero.');
  error('1 1/0', 'Can’t divide by zero.');
  error('(1+2)3', 'Missing an operator before 3.');
  error('2 ** 3', 'Unexpected “*” after “*”.');
  error('5 fot', 'Unknown unit fot — did you mean ft?', 'length', 'm');
  error('5 zz', 'Unknown unit zz.', 'length', 'm');
  error('5 lb', 'lb isn’t a unit of length.', 'length', 'm');
  error('ft', 'Put a number before ft.', 'length', 'm');
  error('5 ft 3', 'Add a unit after “5 ft 3”, or leave units out altogether.', 'length', 'm');
  error('5 ft 3 c', 'c isn’t a unit of length.', 'length', 'm');
  error('20 °C 5 K', '°C can’t be added to other units.', 'temperature', 'k');
  error('0 L/100 km', '0 L/100 km can’t be converted to mpg (US): it would be infinite.', 'fuel', 'mpg');
  error('abc', 'Unknown word abc.');
  error('5 ft', 'Unknown word ft.');                  // no category: units can't be read
  error('1e5000 + 1', 'This number is too large.');
  error('1' + '+1'.repeat(150), 'This is too long to read.');
  error('('.repeat(30) + '1' + ')'.repeat(30), 'Too many parentheses.');
  error('5 # 3', 'Unexpected “#”.');
  // Plain-number problems keep their own messages.
  error('1,5', 'Commas only separate thousands, in groups of three (1,234.5). Did you mean 1.5?');
  error('0x10', 'Only decimal numbers are allowed, not 0x, 0b or 0o.');
});

test('input that looks like code is rejected, never run', () => {
  const attempts = ['alert(1)', 'alert`1`', '(() => 1)()', 'constructor.constructor("x")()', 'globalThis', '__proto__',
    'Math.PI', '1; alert(1)', '<script>', 'eval("1")', '${1}', 'Function("x")', '0||1', '1&&1', '2**3', '1 == 1'];
  for (const t of attempts) {
    const r = read(t);
    assert.equal(r.value, undefined, t + ' was read as a value');
    assert.equal(typeof r.error, 'string', t);
    const withUnits = read(t, 'length', 'm');
    assert.equal(withUnits.value, undefined, t + ' (with units) was read as a value');
  }
  // The parser itself never uses eval or the Function constructor.
  const source = fs.readFileSync(path.join(__dirname, '../../assets/js/expression.js'), 'utf8');
  assert.doesNotMatch(source, /\beval\s*\(|new Function|Function\s*\(/);
});

/* ---------- Quick conversions ---------- */

test('quick conversions: "5 km to mi", "100 f in c" and more', () => {
  const quick = (t) => {
    const r = Expression.quick(t);
    if (r === null || r.error) return r;
    return [r.category.id, r.from.id, r.to.id, String(r.amount), String(r.result), r.left].join(' | ');
  };
  assert.equal(quick('5 km to mi'), 'length | km | mi | 5 | 78125/25146 | 5 km');
  assert.equal(quick('100 f in c'), 'temperature | f | c | 100 | 340/9 | 100 f');
  assert.equal(quick('5 in in cm'), 'length | in | cm | 5 | 127/10 | 5 in');
  assert.equal(quick('5 ft 3 in to cm'), 'length | ft | cm | 21/4 | 8001/50 | 5 ft 3 in');
  assert.equal(quick('100 kph in mph'), 'speed | kmh | mph | 100 | 781250/12573 | 100 kph');
  assert.equal(quick('3 cups as ml'), 'volume | cup | ml | 3 | 1419529419/2000000 | 3 cups');
  assert.equal(quick('2 × 3 km → m'), 'length | km | m | 6 | 6000 | 2 × 3 km');
  assert.equal(quick('1 gallon = l'), 'volume | gal | l | 1 | 473176473/125000000 | 1 gallon');
});

test('quick conversions that don\'t apply give null, and impossible ones say why', () => {
  for (const t of ['', 'km to mi', 'hello', 'mile', '5 km', 'to in to', '5 km to', 'alert(1) to x']) {
    assert.equal(Expression.quick(t), null, t);
  }
  assert.deepEqual(Expression.quick('5 km to lb'), { error: 'km and lb measure different things.' });
  assert.deepEqual(Expression.quick('0 l/100km to mpg'), { error: '0 l/100km can’t be converted to mpg (US): it would be infinite.' });
  assert.deepEqual(Expression.quick('5 fot to m'), { error: 'Unknown unit fot — did you mean ft?' });
});
