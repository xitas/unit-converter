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

const PRECISIONS = [4, 6, 8, 10];

/* [value, expected text at 4, 6, 8 and 10 digits] */
const AT_EVERY_PRECISION = [
  [0.621371192237334, ['0.6214', '0.621371', '0.62137119', '0.6213711922']],
  [2 / 3, ['0.6667', '0.666667', '0.66666667', '0.6666666667']],
  [-1234.56789, ['-1235', '-1234.57', '-1234.5679', '-1234.56789']],
  [-0.000123456789, ['-0.0001235', '-0.000123457', '-0.00012345679', '-0.000123456789']],
  [123456789012345, ['123500000000000', '123457000000000', '123456790000000', '123456789000000']],
  [-98765.4321, ['-98770', '-98765.4', '-98765.432', '-98765.4321']],
  [0, ['0', '0', '0', '0']],
  [-0, ['0', '0', '0', '0']],
  [1e15, ['1e+15', '1e+15', '1e+15', '1e+15']],
  [-1e15, ['-1e+15', '-1e+15', '-1e+15', '-1e+15']],
  [1.23456789e15, ['1.235e+15', '1.23457e+15', '1.2345679e+15', '1.23456789e+15']],
  [-6.02214076e23, ['-6.022e+23', '-6.02214e+23', '-6.0221408e+23', '-6.02214076e+23']],
  [9.99e-10, ['9.99e-10', '9.99e-10', '9.99e-10', '9.99e-10']],
  [-1.23456789e-10, ['-1.235e-10', '-1.23457e-10', '-1.2345679e-10', '-1.23456789e-10']],
  [1e-300, ['1e-300', '1e-300', '1e-300', '1e-300']]
];

test('format at every precision, with negatives and zero', () => {
  for (const [value, texts] of AT_EVERY_PRECISION) {
    PRECISIONS.forEach((p, i) => assert.equal(format(value, p), texts[i], value + ' at ' + p));
  }
});

test('format boundary at 1e15: exponent notation from 1e15 up, in both signs', () => {
  for (const p of PRECISIONS) {
    assert.match(format(1e15, p), /e\+15$/);
    assert.match(format(-1e15, p), /^-1e\+15$/);
    assert.doesNotMatch(format(9.99e14, p), /e/);
    assert.doesNotMatch(format(-9.99e14, p), /e/);
  }
});

test('format boundary at 1e-9: exponent notation below it, the right value at it', () => {
  for (const p of PRECISIONS) {
    assert.match(format(9.999e-10, p), /e-10$/);
    assert.match(format(-9.999e-10, p), /^-.*e-10$/);
    assert.equal(Number(format(1e-9, p)), 1e-9);
    assert.equal(Number(format(-1e-9, p)), -1e-9);
  }
});

test('format text always reads back as the rounded value', () => {
  for (const [value] of AT_EVERY_PRECISION) {
    for (const p of PRECISIONS) {
      assert.equal(parse(format(value, p)), Number(value.toPrecision(p)) || 0, value + ' at ' + p);
    }
  }
});

test('parse reads zero, negative numbers and other whitespace', () => {
  assert.equal(parse('0'), 0);
  assert.ok(Object.is(parse('-0'), -0));
  assert.equal(parse('-12.5'), -12.5);
  assert.equal(parse('-1,000'), -1000);
  assert.equal(parse('\t3\n'), 3);
  assert.equal(parse('1e-3'), 0.001);
  assert.equal(parse('-4.5e+2'), -450);
});
