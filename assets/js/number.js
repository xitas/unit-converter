/* Reading and writing numbers as text.
   Exposes one global, NumberText. No DOM, so it also loads in Node. */
var NumberText = (function () {
  'use strict';

  /* Round to N significant digits and drop trailing zeros. `decimal` is
     the decimal separator, '.' (the default) or ','. */
  function fmt(n, digits, decimal) {
    const text = plainOrExponent(n, digits);
    return decimal === ',' ? text.replace('.', ',') : text;
  }

  /* Plain numbers from 1e-6 up to (not including) 1e15, exponent notation
     outside that range. The notation is chosen after rounding, so a value
     that rounds up to 1e15 is written like 1e15 itself. */
  function plainOrExponent(n, digits) {
    if (!isFinite(n)) return '';
    const rounded = Number(n.toPrecision(digits));
    if (rounded === 0) return '0';
    const abs = Math.abs(rounded);
    if (abs >= 1e15 || abs < 1e-6) {
      return rounded.toExponential(Math.max(0, digits - 1)).replace(/\.?0+e/, 'e');
    }
    return String(rounded);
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

  /* The number in the text, or null. */
  function strictValue(text, decimal) {
    const m = text.match(/^([+-]?)([^eE]*)(?:[eE]([+-]?\d+))?$/);
    if (!m) return null;
    const parts = m[2].match(MANTISSA[decimal]);
    if (!parts) return null;
    const int = (parts[1] || '0').replace(/\D/g, '');
    const frac = parts[2] !== undefined ? parts[2] : (parts[3] || '');
    return Number(m[1] + int + '.' + (frac || '0') + (m[3] !== undefined ? 'e' + m[3] : ''));
  }

  const example = (decimal) => (decimal === '.' ? '1,234.5' : '1.234,5');
  const plain = (n, decimal) => (decimal === '.' ? String(n) : String(n).replace('.', ','));

  /* Reads text typed by the user. Returns { value }, { empty: true }, or
     { error, suggestion } where suggestion is the likely meaning, if any. */
  function read(text, decimal) {
    decimal = decimal === ',' ? ',' : '.';
    const other = decimal === '.' ? ',' : '.';
    const t = String(text).trim();
    if (t === '') return { empty: true };
    if (/^[+-]?0[xbo]/i.test(t)) return { error: 'Only decimal numbers are allowed, not 0x, 0b or 0o.' };

    const value = strictValue(t, decimal);
    if (value !== null) {
      return isFinite(value) ? { value } : { error: 'This number is too large.' };
    }

    // Written with the other decimal separator, such as 1,5 for 1.5.
    const meant = strictValue(t, other);
    const suggestion = meant !== null && isFinite(meant) ? plain(meant, decimal) : undefined;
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

  /* The number in the text, or null when it is empty or not a number. */
  function parse(text, decimal) {
    const r = read(text, decimal);
    return r.value !== undefined ? r.value : null;
  }

  return { format: fmt, read, parse, decimalFor };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = NumberText;
