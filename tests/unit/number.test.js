'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const NumberText = require('../../assets/js/number.js');
const { format, parse } = NumberText;

test('format rounds to significant digits and drops trailing zeros', () => {
  assert.equal(format(0.621371192237334, 6), '0.621371');
  assert.equal(format(0.621371192237334, 4), '0.6214');
  assert.equal(format(2.5, 10), '2.5');
  assert.equal(format(12.000000000000002, 10), '12');
  assert.equal(format(-17.77777777777778, 6), '-17.7778');
  assert.equal(format(123456789, 4), '123500000');
});

test('format writes zero as 0 and non-finite values as empty', () => {
  assert.equal(format(0, 6), '0');
  assert.equal(format(-0, 6), '0');
  assert.equal(format(NaN, 6), '');
  assert.equal(format(Infinity, 6), '');
  assert.equal(format(-Infinity, 6), '');
});

test('format switches to exponent notation for very large and very small values', () => {
  assert.equal(format(1e15, 6), '1e+15');
  assert.equal(format(1.5e20, 6), '1.5e+20');
  assert.equal(format(-2.345678e30, 4), '-2.346e+30');
  assert.equal(format(1e-10, 6), '1e-10');
  assert.equal(format(9.99e14, 6), '999000000000000');
  assert.equal(format(1e-9, 6), '1e-9');
});

test('parse accepts thousands commas, spaces and exponents', () => {
  assert.equal(parse('1,234.5'), 1234.5);
  assert.equal(parse('  12 '), 12);
  assert.equal(parse('1e3'), 1000);
  assert.equal(parse('-2.5E-3'), -0.0025);
  assert.equal(parse('.5'), 0.5);
  assert.equal(parse('+5'), 5);
});

test('parse returns null for empty or invalid text', () => {
  assert.equal(parse(''), null);
  assert.equal(parse('   '), null);
  assert.equal(parse('abc'), null);
  assert.equal(parse('12abc'), null);
  assert.equal(parse('-'), null);
  assert.equal(parse('Infinity'), null);
  assert.equal(parse('1e400'), null);
});
