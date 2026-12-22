'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const NumberText = require('../../assets/js/number.js');
const Fraction = require('../../assets/js/fraction.js');
const { format } = NumberText;

// read and parse return exact Fractions. These adapters turn them into
// doubles, so the tests below can compare with plain numbers; every value
// compared this way is exactly representable as a double.
const parse = (text, decimal) => {
  const v = NumberText.parse(text, decimal);
  return v === null ? null : v.toNumber();
};
const readExact = NumberText.read;
const read = (text, decimal) => {
  const r = readExact(text, decimal);
  return r.value ? { value: r.value.toNumber() } : r;
};

test('typed numbers are read exactly', () => {
  const exact = (t, d) => String(NumberText.parse(t, d));
  assert.equal(exact('0.1'), '1/10');
  assert.equal(exact('1e3'), '1000');
  assert.equal(exact('1,234.5'), '2469/2');
  assert.equal(exact('0,3', ','), '3/10');
  assert.equal(exact('-2.5E-3'), '-1/400');
  assert.equal(exact('0.1000000000000000000001'), '1000000000000000000001/10000000000000000000000');
  assert.ok(NumberText.parse('0.1').add(NumberText.parse('0.2')).eq(NumberText.parse('0.3')));
});

test('format writes exact fractions, rounding half away from zero', () => {
  const q = Fraction.parse;
  assert.equal(format(q('1/3'), 6), '0.333333');
  assert.equal(format(q('2/3'), 4), '0.6667');
  assert.equal(format(q('0.125'), 2), '0.13');
  assert.equal(format(q('-0.125'), 2), '-0.13');
  assert.equal(format(q('2.5'), 1), '3');
  assert.equal(format(q('-2.5'), 1), '-3');
  assert.equal(format(q('3.5'), 1), '4');
  assert.equal(format(q('1.00005'), 5), '1.0001');
  assert.equal(format(q('999999.5'), 6), '1000000');
  assert.equal(format(q('0.0000012345'), 4), '0.000001235');
  assert.equal(format(q('15625/25146'), 10), '0.6213711922');
  assert.equal(format(q('1e400'), 6), '1e+400');
  assert.equal(format(q('-1e-400'), 6), '-1e-400');
  assert.equal(format(null, 6), '');
});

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
  assert.equal(format(1.5e-7, 6), '1.5e-7');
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
  assert.equal(parse('1e1001'), null);
  assert.equal(parse('1e-1001'), null);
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

test('format boundary at 1e-6: plain from 1e-6 up, exponent notation below it', () => {
  for (const p of PRECISIONS) {
    assert.equal(format(1e-6, p), '0.000001');
    assert.equal(format(-1e-6, p), '-0.000001');
    assert.equal(format(1.23e-6, p), '0.00000123');
    assert.equal(format(1.23e-7, p), '1.23e-7');
    assert.equal(format(-1.23e-7, p), '-1.23e-7');
    assert.equal(format(1.23e-10, p), '1.23e-10');
    assert.match(format(9.99e-7, p), /^9\.99e-7$/);
  }
});

test('the notation follows the rounded value', () => {
  // Rounds up to 1e15: written like 1e15.
  assert.equal(format(999999999999999.9, 6), '1e+15');
  assert.equal(format(-999999999999999.9, 10), '-1e+15');
  assert.equal(format(999999999999999.9, 6), format(1e15, 6));
  // Rounds up to 1e-6: written like 1e-6.
  assert.equal(format(9.99999e-7, 4), '0.000001');
  assert.equal(format(9.99999e-7, 4), format(1e-6, 4));
  assert.equal(format(9.99999e-7, 10), '9.99999e-7');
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
  assert.equal(parse('-0'), 0);
  assert.equal(parse('-12.5'), -12.5);
  assert.equal(parse('-1,000'), -1000);
  assert.equal(parse('\t3\n'), 3);
  assert.equal(parse('1e-3'), 0.001);
  assert.equal(parse('-4.5e+2'), -450);
});

/* ---------- read: separators, prefixes and messages ---------- */


test('with a period: commas and spaces only as thousands separators', () => {
  assert.deepEqual(read('1,234.5', '.'), { value: 1234.5 });
  assert.deepEqual(read('1,234,567', '.'), { value: 1234567 });
  assert.deepEqual(read('1,234', '.'), { value: 1234 });
  assert.deepEqual(read('-12,345.678', '.'), { value: -12345.678 });
  assert.deepEqual(read('1 234.5', '.'), { value: 1234.5 });
  assert.deepEqual(read('1\u00A0234.5', '.'), { value: 1234.5 });   // no-break space
  assert.deepEqual(read('1\u2009234.5', '.'), { value: 1234.5 });   // thin space
  assert.deepEqual(read('1\u202F234\u202F567', '.'), { value: 1234567 }); // narrow no-break space
  assert.deepEqual(read('1,234e3', '.'), { value: 1234000 });
});

test('with a comma: the reverse', () => {
  assert.deepEqual(read('1.234,5', ','), { value: 1234.5 });
  assert.deepEqual(read('1,5', ','), { value: 1.5 });
  assert.deepEqual(read('1 234,5', ','), { value: 1234.5 });
  assert.deepEqual(read('-0,25', ','), { value: -0.25 });
  assert.deepEqual(read('2,5e-3', ','), { value: 0.0025 });
  assert.equal(read('1,234.5', ',').value, undefined);
});

test('the separator defaults to a period', () => {
  assert.deepEqual(read('1,234.5'), { value: 1234.5 });
  assert.equal(parse('1,5'), null);
});

test('a decimal comma with the period setting is rejected, with the likely meaning', () => {
  assert.deepEqual(read('1,5', '.'), {
    error: 'Commas only separate thousands, in groups of three (1,234.5). Did you mean 1.5?',
    suggestion: '1.5'
  });
  assert.equal(read('12,75', '.').suggestion, '12.75');
  assert.equal(read('1.234,5', '.').suggestion, '1234.5');
  assert.deepEqual(read('1.5', ','), {
    error: 'Periods only separate thousands, in groups of three (1.234,5). Did you mean 1,5?',
    suggestion: '1,5'
  });
});

test('separators in the wrong places are rejected', () => {
  assert.deepEqual(read('1,2,3', '.'), { error: 'Commas only separate thousands, in groups of three (1,234.5).', suggestion: undefined });
  assert.deepEqual(read('1 2.3 4', '.'), { error: 'Spaces only separate thousands, in groups of three (1 234.5).', suggestion: undefined });
  assert.equal(read('1,234 567', '.').value, undefined);   // two kinds of separator
  assert.equal(read('12,34.5', '.').value, undefined);
  assert.equal(read('1,234.567,8', '.').value, undefined); // none after the decimal point
  assert.equal(read('1  234', '.').value, undefined);
  assert.equal(read('1.2.3', '.').value, undefined);
  assert.equal(parse('1,2,3'), null);
  assert.equal(parse('1 2.3 4'), null);
});

test('0x, 0b and 0o prefixes are rejected; exponents are kept', () => {
  for (const t of ['0x10', '0b10', '0o10', '0X1F', '-0x10', '+0b1']) {
    assert.deepEqual(read(t, '.'), { error: 'Only decimal numbers are allowed, not 0x, 0b or 0o.' }, t);
  }
  assert.deepEqual(read('1e3', '.'), { value: 1000 });
  assert.deepEqual(read('0.5e1', '.'), { value: 5 });
  assert.deepEqual(read('0', '.'), { value: 0 });
});

test('empty, too large and other text', () => {
  assert.deepEqual(read('', '.'), { empty: true });
  assert.deepEqual(read(' \t ', '.'), { empty: true });
  // Read exactly, even beyond the range of a double.
  assert.ok(readExact('1e400', '.').value.eq(Fraction.parse('1e400')));
  assert.ok(readExact('-1e-1000', '.').value.eq(Fraction.parse('-1e-1000')));
  assert.deepEqual(read('1e1001', '.'), { error: 'This number is too large.' });
  assert.deepEqual(read('1e-1001', '.'), { error: 'This number is too small.' });
  assert.deepEqual(read('abc', '.'), { error: 'Enter a number, such as 1,234.5 or 1e3.', suggestion: undefined });
  assert.deepEqual(read('abc', ','), { error: 'Enter a number, such as 1.234,5 or 1e3.', suggestion: undefined });
  for (const t of ['-', '.', 'e3', '1e', '1e3e4', '12abc', 'Infinity', 'NaN', '1_000']) {
    assert.equal(read(t, '.').value, undefined, t);
  }
});

/* ---------- Decimal separator ---------- */

test('format writes a decimal comma when asked', () => {
  assert.equal(format(1234.5, 6, ','), '1234,5');
  assert.equal(format(-0.621371192, 6, ','), '-0,621371');
  assert.equal(format(1.5e20, 6, ','), '1,5e+20');
  assert.equal(format(42, 6, ','), '42');
  assert.equal(format(1234.5, 6, '.'), '1234.5');
  assert.equal(format(1234.5, 6), '1234.5');
});

test('text formatted with either separator reads back the same', () => {
  for (const decimal of ['.', ',']) {
    for (const [value] of AT_EVERY_PRECISION) {
      for (const p of PRECISIONS) {
        assert.equal(parse(format(value, p, decimal), decimal), parse(format(value, p)), value + ' ' + decimal);
      }
    }
  }
});

test('decimalFor finds the separator of a language', () => {
  const { decimalFor } = NumberText;
  assert.equal(decimalFor('en-US'), '.');
  assert.equal(decimalFor('en-GB'), '.');
  assert.equal(decimalFor('de-DE'), ',');
  assert.equal(decimalFor('fr-FR'), ',');
  assert.equal(decimalFor('pt-BR'), ',');
  assert.equal(decimalFor('ja-JP'), '.');
  assert.equal(decimalFor('not a language'), '.');
  assert.equal(decimalFor(undefined), decimalFor(Intl.NumberFormat().resolvedOptions().locale));
});

/* ---------- Number styles ---------- */

test('number styles: auto, plain, scientific and engineering', () => {
  const q = Fraction.parse;
  const all = (v, digits) => NumberText.STYLES.map((s) => format(q(v), digits || 6, '.', s));
  assert.deepEqual(NumberText.STYLES, ['auto', 'plain', 'scientific', 'engineering']);
  assert.deepEqual(all('12345'), ['12345', '12345', '1.2345e+4', '12.345e+3']);
  assert.deepEqual(all('0.00012'), ['0.00012', '0.00012', '1.2e-4', '120e-6']);
  assert.deepEqual(all('1.5e-7'), ['1.5e-7', '0.00000015', '1.5e-7', '150e-9']);
  assert.deepEqual(all('6.02214076e23'), ['6.02214e+23', '602214000000000000000000', '6.02214e+23', '602.214e+21']);
  assert.deepEqual(all('1'), ['1', '1', '1e+0', '1e+0']);
  assert.deepEqual(all('-0.000999999'), ['-0.000999999', '-0.000999999', '-9.99999e-4', '-999.999e-6']);
  assert.deepEqual(all('1e15'), ['1e+15', '1000000000000000', '1e+15', '1e+15']);
  assert.deepEqual(all('0'), ['0', '0', '0', '0']);
  // Rounding happens first: 999.9996 to 6 digits is 1000.
  assert.deepEqual(all('999.9996'), ['1000', '1000', '1e+3', '1e+3']);
  // Engineering always keeps 1 to 3 digits before the point.
  for (const v of ['1', '10', '100', '1000', '0.1', '0.01', '0.001', '123456000', '0.000045']) {
    const text = format(q(v), 6, '.', 'engineering');
    const [mantissa, exp] = text.split('e');
    assert.ok(Number(exp) % 3 === 0, text);
    assert.ok(Math.abs(Number(mantissa)) >= 1 && Math.abs(Number(mantissa)) < 1000, text);
    assert.ok(NumberText.parse(text).eq(q(v)), text + ' reads back');
  }
  assert.equal(format(q('12345'), 6, ',', 'engineering'), '12,345e+3');
  assert.equal(format(q('12345'), 6, '.', 'unknown'), format(q('12345'), 6), 'an unknown style is auto');
});

/* ---------- Fractions ---------- */

test('nearest fraction: the nearest 1/64, reduced, with how far off it is', () => {
  const q = Fraction.parse;
  const f = (v) => NumberText.nearestFraction(q(v));
  assert.deepEqual([f('3.1875').text, f('3.1875').exact], ['3 3/16', true]);
  assert.deepEqual([f('0.5').text, f('0.25').text, f('0.125').text, f('1/64').text], ['1/2', '1/4', '1/8', '1/64']);
  assert.equal(f('12').text, '12');
  assert.equal(f('-1.25').text, '-1 1/4');
  assert.equal(f('3.1877').text, '3 3/16');
  assert.ok(f('3.1877').off.eq(q('0.0002')));
  assert.equal(f('1/3').text, '21/64');
  assert.ok(f('1/3').off.eq(q('1/3').sub(q('21/64'))));
  // An exact half of 1/64 rounds away from zero.
  assert.equal(f('1/128').text, '1/64');
  assert.equal(f('-1/128').text, '-1/64');
  assert.equal(f('1/256').text, '0');
  assert.equal(f('63/64').text, '63/64');
  assert.equal(f('0.999').text, '1');
});

test('fraction note: "=" when exact, "≈ … off by …" when not', () => {
  const q = Fraction.parse;
  assert.equal(NumberText.fractionNote(q('3.1875'), 'in'), '= 3 3/16 in');
  assert.equal(NumberText.fractionNote(q('3.1877'), 'in'), '≈ 3 3/16 in, off by 0.0002');
  assert.equal(NumberText.fractionNote(q('0.33'), 'US cup', ','), '≈ 21/64 US cup, off by 0,0019');
});
