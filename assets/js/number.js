/* Reading and writing numbers as text, exactly.
   Exposes one global, NumberText. No DOM, so it also loads in Node.
   Uses Fraction (loaded before it): typed text is read as an exact
   fraction, and values are rounded only when written out. */
var NumberText = (function () {
  'use strict';

  const F = typeof Fraction !== 'undefined' ? Fraction : require('./fraction.js');

  /* Writes a value (a Fraction, or a Number) to N significant digits and
     drops trailing zeros. Rounding is half away from zero on the exact
     value: 0.125 to 2 digits is 0.13, and -2.5 to 1 digit is -3.
     `decimal` is the decimal separator, '.' (the default) or ','. Null,
     NaN and infinities give ''. */
  function fmt(x, digits, decimal) {
    const text = plainOrExponent(x, digits);
    return decimal === ',' ? text.replace('.', ',') : text;
  }

  /* Plain numbers from 1e-6 up to (not including) 1e15, exponent notation
     outside that range. The notation is chosen after rounding, so a value
     that rounds up to 1e15 is written like 1e15 itself. */
  function plainOrExponent(x, digits) {
    if (x === null || x === undefined) return '';
    if (!F.isFraction(x)) {
      if (!isFinite(x)) return '';
      x = F.fromNumber(x);
    }
    const r = x.round(Math.max(1, digits));
    if (r.digits === '0') return '0';
    const d = r.digits.replace(/0+$/, '');
    const e = r.exponent;
    const sign = r.negative ? '-' : '';
    if (e >= 15 || e < -6) {
      return sign + d[0] + (d.length > 1 ? '.' + d.slice(1) : '') + 'e' + (e < 0 ? '-' : '+') + Math.abs(e);
    }
    if (e < 0) return sign + '0.' + '0'.repeat(-e - 1) + d;
    const int = d.slice(0, e + 1).padEnd(e + 1, '0');
    const frac = d.slice(e + 1);
    return sign + int + (frac ? '.' + frac : '');
  }

  /* The decimal separator of a language, such as 'en-US' or 'de-DE', from
     Intl.NumberFormat: ',' or '.'. Anything else (or an unknown language)
     gives '.'. */
  function decimalFor(locale) {
    try {
      const part = new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal');
      return part && part.value === ',' ? ',' : '.';
    } catch (e) {
      return '.';
    }
  }

  /* ---------- Reading ----------
     `decimal` is the decimal separator, '.' or ','. The other one may
     separate thousands, in groups of three, and so may spaces (including
     no-break and thin spaces), but not both in one number. An exponent
     (1e3, 2.5E-4) is allowed; 0x, 0b and 0o prefixes are not. */

  const SPACE = '[ \\u00A0\\u2009\\u202F]';
  const escape = (c) => (c === '.' ? '\\.' : c);

  function mantissaPattern(decimal) {
    const d = escape(decimal);
    const g = escape(decimal === '.' ? ',' : '.');
    const int = '(?:\\d{1,3}(?:' + g + '\\d{3})+|\\d{1,3}(?:' + SPACE + '\\d{3})+|\\d+)';
    return new RegExp('^(?:(' + int + ')(?:' + d + '(\\d*))?|' + d + '(\\d+))$');
  }
  const MANTISSA = { '.': mantissaPattern('.'), ',': mantissaPattern(',') };
  const HAS_SPACE = new RegExp(SPACE);

  /* The number in the text as plain decimal text with a period and no
     separators ('-1234.5e3'), or null. */
  function canonical(text, decimal) {
    const m = text.match(/^([+-]?)([^eE]*)(?:[eE]([+-]?\d+))?$/);
    if (!m) return null;
    const parts = m[2].match(MANTISSA[decimal]);
    if (!parts) return null;
    const int = (parts[1] || '0').replace(/\D/g, '');
    const frac = parts[2] !== undefined ? parts[2] : (parts[3] || '');
    return (m[1] === '-' ? '-' : '') + int + (frac ? '.' + frac : '') + (m[3] !== undefined ? 'e' + m[3] : '');
  }

  /* Exponents beyond this are refused: they would only make huge numbers. */
  const MAX_EXPONENT = 1000;

  const example = (decimal) => (decimal === '.' ? '1,234.5' : '1.234,5');

  /* Reads text typed by the user. Returns { value } with the exact value as
     a Fraction (0.1 is 1/10), { empty: true }, or { error, suggestion }
     where suggestion is the likely meaning, if any. */
  function read(text, decimal) {
    decimal = decimal === ',' ? ',' : '.';
    const other = decimal === '.' ? ',' : '.';
    const t = String(text).trim();
    if (t === '') return { empty: true };
    if (/^[+-]?0[xbo]/i.test(t)) return { error: 'Only decimal numbers are allowed, not 0x, 0b or 0o.' };

    const exact = canonical(t, decimal);
    if (exact !== null) {
      const exp = /e/.test(exact) ? Number(exact.split('e')[1]) : 0;
      if (exp > MAX_EXPONENT) return { error: 'This number is too large.' };
      if (exp < -MAX_EXPONENT) return { error: 'This number is too small.' };
      return { value: F.parse(exact) };
    }

    // Written with the other decimal separator, such as 1,5 for 1.5.
    const meant = canonical(t, other);
    const suggestion = meant !== null ? meant.replace('.', decimal) : undefined;
    const hint = suggestion !== undefined ? ' Did you mean ' + suggestion + '?' : '';

    if (t.includes(other)) {
      const name = other === ',' ? 'Commas' : 'Periods';
      return { error: name + ' only separate thousands, in groups of three (' + example(decimal) + ').' + hint, suggestion };
    }
    if (HAS_SPACE.test(t)) {
      return { error: 'Spaces only separate thousands, in groups of three (' + example(decimal).replace(other, ' ') + ').' + hint, suggestion };
    }
    return { error: 'Enter a number, such as ' + example(decimal) + ' or 1e3.' + hint, suggestion };
  }

  /* The number in the text as a Fraction, or null when it is empty or not
     a number. */
  function parse(text, decimal) {
    const r = read(text, decimal);
    return r.value !== undefined ? r.value : null;
  }

  return { format: fmt, read, parse, decimalFor };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = NumberText;
