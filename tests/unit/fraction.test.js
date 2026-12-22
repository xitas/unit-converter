'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Fraction = require('../../assets/js/fraction.js');

const F = Fraction;
const p = Fraction.parse;
const str = (f) => f.toString();

test('fractions are reduced, with a positive denominator', () => {
  assert.equal(str(F(6, 4)), '3/2');
  assert.equal(str(F(3, -6)), '-1/2');
  assert.equal(str(F(0, 7)), '0');
  assert.equal(str(F(10n, 5n)), '2');
  assert.throws(() => F(1, 0), RangeError);
});

test('parse reads decimal text exactly', () => {
  assert.equal(str(p('0.1')), '1/10');
  assert.equal(str(p('1e3')), '1000');
  assert.equal(str(p('-2.5E-4')), '-1/4000');
  assert.equal(str(p('0.3048')), '381/1250');
  assert.equal(str(p('.5')), '1/2');
  assert.equal(str(p('3.')), '3');
  assert.equal(str(p('+7')), '7');
  assert.equal(str(p('5/9')), '5/9');
  assert.equal(str(p('1.5e-300')).length > 300, true);
  for (const bad of ['', '.', 'e3', '1e', 'abc', '0x10', '1,5', '--1']) assert.throws(() => p(bad), bad);
});

test('arithmetic is exact', () => {
  assert.ok(p('0.1').add(p('0.2')).eq(p('0.3')));
  assert.ok(p('0.3').sub(p('0.1')).eq(p('0.2')));
  assert.ok(p('0.3048').div(p('0.0254')).eq(F(12)));
  assert.ok(p('1/3').mul(F(3)).eq(F(1)));
  assert.ok(F(2).pow(10).eq(F(1024)));
  assert.ok(F(2).pow(-2).eq(p('0.25')));
  assert.ok(p('-1.5').abs().eq(p('1.5')));
  assert.ok(p('4').inv().eq(p('0.25')));
  assert.throws(() => F(1).div(F(0)), RangeError);
});

test('comparison and sign', () => {
  assert.equal(p('0.1').cmp(p('1/10')), 0);
  assert.equal(p('1/3').cmp(p('0.333')), 1);
  assert.ok(p('-273.16').lt(p('-273.15')));
  assert.equal(p('-2').sign(), -1);
  assert.equal(F(0).sign(), 0);
  assert.ok(F(0).isZero());
});

test('fromNumber gives the exact value of a double', () => {
  assert.equal(str(Fraction.fromNumber(0.5)), '1/2');
  assert.equal(str(Fraction.fromNumber(-3)), '-3');
  assert.equal(str(Fraction.fromNumber(0.1)), '3602879701896397/36028797018963968');
  assert.equal(Fraction.fromNumber(1e-300).toNumber(), 1e-300);
  assert.throws(() => Fraction.fromNumber(Infinity));
});

test('toNumber gives the nearest double', () => {
  assert.equal(p('1/3').toNumber(), 1 / 3);
  assert.equal(p('0.1').toNumber(), 0.1);
  assert.equal(p('-2.5e-300').toNumber(), -2.5e-300);
  assert.equal(p('6.02214076e23').toNumber(), 6.02214076e23);
});

test('round: half away from zero, tested at exact halves', () => {
  const r = (t, d) => { const x = p(t).round(d); return (x.negative ? '-' : '') + x.digits + 'e' + x.exponent; };
  assert.equal(r('2.5', 1), '3e0');
  assert.equal(r('-2.5', 1), '-3e0');
  assert.equal(r('3.5', 1), '4e0');     // not to even
  assert.equal(r('0.125', 2), '13e-1');
  assert.equal(r('-0.125', 2), '-13e-1');
  assert.equal(r('1.0005', 4), '1001e0');
  assert.equal(r('1.00049999999', 4), '1000e0');
  assert.equal(r('12345', 4), '1235e4');
  assert.equal(r('9.995', 3), '100e1');   // carries into a new digit
  assert.equal(r('99.95', 3), '100e2');
  assert.equal(r('0.000123456', 3), '123e-4');
  assert.equal(r('0', 6), '0e0');
  assert.equal(r('1/3', 6), '333333e-1');
  assert.equal(r('2/3', 4), '6667e-1');
});
