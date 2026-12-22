'use strict';
// Fuzzing the input reader: random text never throws or hangs, and random
// valid expressions (and mixed units) read exactly as computed directly.
const test = require('node:test');
const assert = require('node:assert/strict');
const Fraction = require('../../assets/js/fraction.js');
const Units = require('../../assets/js/units.js');
const Convert = require('../../assets/js/convert.js');
const Expression = require('../../assets/js/expression.js');

const TIMEOUT = 2 * 60 * 1000;
const F = Fraction;

function mulberry32(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const categories = Units.categories;
const PIECES = ['0', '1', '7', '12', '1,234', '3.5', '.5', '1e3', '2E-2', ' ', ' ', '+', '-', '−', '*', '×', '/', '÷', '(', ')',
  'ft', 'in', 'm', 'km', 'lb', 'oz', 'h', 'min', 's', 'cup', 'fot', 'alert', '"', "'", '#', ',', '.', 'e', '°', 'µ', '1/2',
  '\u00A0', '\u2009', '%', '=', '<', '>', '{', '[', '$', '\\', '\n', 'NaN', 'Infinity', '__proto__', '0x', 'gal'];

test('random text never throws, hangs or returns something odd', { timeout: TIMEOUT }, () => {
  const rand = mulberry32(42);
  let slowest = 0;
  for (let i = 0; i < 40000; i++) {
    let text = '';
    const n = 1 + Math.floor(rand() * 25);
    for (let j = 0; j < n; j++) text += PIECES[Math.floor(rand() * PIECES.length)];
    const c = categories[Math.floor(rand() * categories.length)];
    const options = rand() < 0.7 ? { category: c, unit: c.units[Math.floor(rand() * c.units.length)], decimal: rand() < 0.5 ? '.' : ',' } : {};
    const start = process.hrtime.bigint();
    let r;
    try {
      r = Expression.read(text, options);
    } catch (e) {
      assert.fail('threw on ' + JSON.stringify(text) + ': ' + e.message);
    }
    slowest = Math.max(slowest, Number(process.hrtime.bigint() - start) / 1e6);
    const kinds = ['value' in r && Fraction.isFraction(r.value), r.empty === true, typeof r.error === 'string'];
    assert.equal(kinds.filter(Boolean).length, 1, JSON.stringify(text) + ' gave ' + Object.keys(r));
  }
  assert.ok(slowest < 100, 'slowest read took ' + slowest.toFixed(1) + ' ms');
});

/* A random expression as text, with its exact value. */
function randomExpression(rand, depth) {
  if (depth > 3 || rand() < 0.35) {
    const kind = rand();
    if (kind < 0.5) { const n = String(Math.floor(rand() * 1000)); return { text: n, value: F.parse(n) }; }
    if (kind < 0.8) { const n = (rand() * 100).toFixed(Math.floor(rand() * 4)); return { text: n, value: F.parse(n) }; }
    const w = Math.floor(rand() * 9) + 1;
    const d = Math.floor(rand() * 15) + 2;
    const k = Math.floor(rand() * (d - 1)) + 1;
    return { text: w + ' ' + k + '/' + d, value: F(w).add(F(k, d)) };   // mixed number
  }
  const a = randomExpression(rand, depth + 1);
  const b = randomExpression(rand, depth + 1);
  const op = ['+', '−', '×', '÷', '*', '/', '-'][Math.floor(rand() * 7)];
  if ((op === '÷' || op === '/') && b.value.isZero()) return a;
  const value = op === '+' ? a.value.add(b.value) : op === '−' || op === '-' ? a.value.sub(b.value)
    : op === '×' || op === '*' ? a.value.mul(b.value) : a.value.div(b.value);
  return { text: '(' + a.text + ' ' + op + ' ' + b.text + ')', value };
}

test('random valid expressions read exactly as computed directly', { timeout: TIMEOUT }, () => {
  const rand = mulberry32(7);
  for (let i = 0; i < 20000; i++) {
    const e = randomExpression(rand, 0);
    const r = Expression.read(e.text, {});
    if (!r.value) assert.fail(e.text + ' gave ' + r.error);
    if (!r.value.eq(e.value)) assert.fail(e.text + ' gave ' + r.value + ', not ' + e.value);
  }
});

test('random mixed units read exactly as converting each part', { timeout: TIMEOUT }, () => {
  const rand = mulberry32(9);
  const linear = categories.filter((c) => c.id !== 'temperature' && c.id !== 'fuel');
  for (let i = 0; i < 5000; i++) {
    const c = linear[Math.floor(rand() * linear.length)];
    const target = c.units[Math.floor(rand() * c.units.length)];
    let text = '';
    let expected = F.ZERO;
    const parts = 1 + Math.floor(rand() * 3);
    for (let j = 0; j < parts; j++) {
      const u = c.units[Math.floor(rand() * c.units.length)];
      const amount = String(Math.floor(rand() * 500) + 1);
      text += (j ? ' ' : '') + amount + ' ' + u.sym;
      expected = expected.add(Convert.convert(F.parse(amount), u, target));
    }
    const r = Expression.read(text, { category: c, unit: target });
    if (!r.value) assert.fail(c.id + ': ' + text + ' gave ' + r.error);
    if (!r.value.eq(expected)) assert.fail(c.id + ': ' + text + ' gave ' + r.value + ', not ' + expected);
  }
});
