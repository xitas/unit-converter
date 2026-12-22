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
     `decimal` is the decimal separator, '.' (the default) or ','.
     `style` is the number style:
       'auto'        plain from 1e-6 up to 1e15, exponent notation outside
       'plain'       always plain (0.000000012, 120000000000000000)
       'scientific'  always one digit before the point (1.2e+4)
       'engineering' exponents in steps of 3 (12e+3, 120e-9)
     Null, NaN and infinities give ''. */
  function fmt(x, digits, decimal, style) {
    const text = styled(x, digits, STYLES.includes(style) ? style : 'auto');
    return decimal === ',' ? text.replace('.', ',') : text;
  }

  const STYLES = ['auto', 'plain', 'scientific', 'engineering'];

  function styled(x, digits, style) {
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
    // The notation is chosen after rounding, so a value that rounds up to
    // 1e15 is written like 1e15 itself.
    if (style === 'plain' || (style === 'auto' && e < 15 && e >= -6)) return sign + plainText(d, e);
    // Engineering: the exponent is a multiple of 3, with 1 to 3 digits
    // before the point.
    const shift = style === 'engineering' ? e - 3 * Math.floor(e / 3) : 0;
    const exp = e - shift;
    const int = d.slice(0, shift + 1).padEnd(shift + 1, '0');
    const frac = d.slice(shift + 1);
    return sign + int + (frac ? '.' + frac : '') + 'e' + (exp < 0 ? '-' : '+') + Math.abs(exp);
  }

  /* Significant digits `d` with the first in the 10^e place, written out. */
  function plainText(d, e) {
    if (e < 0) return '0.' + '0'.repeat(-e - 1) + d;
    const int = d.slice(0, e + 1).padEnd(e + 1, '0');
    const frac = d.slice(e + 1);
    return int + (frac ? '.' + frac : '');
  }

  /* The nearest fraction with a denominator of 2, 4, 8, 16, 32 or 64 (the
     nearest 1/64, reduced), for units people measure in fractions. Returns
     { text, exact, off } where text is like "3 3/16" or "-1/2", exact
     says whether it is the exact value, and off is the difference
     (value − fraction) as a Fraction. Halves of 1/64 round away from zero. */
  function nearestFraction(x, maxDenominator) {
    const den = BigInt(maxDenominator || 64);
    const scaled = x.mul(F(den));
    const r = scaled.abs();
    let n = r.n / r.d;
    if ((r.n % r.d) * BigInt(2) >= r.d) n += BigInt(1);
    if (scaled.sign() < 0) n = -n;
    const approx = F(n, den);
    const neg = approx.sign() < 0;
    const a = approx.abs();
    const whole = a.n / a.d;
    const rest = a.sub(F(whole));
    let text = rest.isZero() ? String(whole) : (whole ? whole + ' ' : '') + rest.n + '/' + rest.d;
    if (neg) text = '-' + text;
    return { text, exact: approx.eq(x), off: x.sub(approx) };
  }

  /* "= 3 3/16 in" when exact, else "≈ 3 3/16 in, off by 0.0002". */
  function fractionNote(x, sym, decimal) {
    const f = nearestFraction(x, 64);
    if (f.exact) return '= ' + f.text + ' ' + sym;
    return '\u2248 ' + f.text + ' ' + sym + ', off by ' + fmt(f.off.abs(), 2, decimal);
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

  return { format: fmt, read, parse, decimalFor, STYLES, nearestFraction, fractionNote };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = NumberText;
