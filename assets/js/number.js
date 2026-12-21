/* Reading and writing numbers as text.
   Exposes one global, NumberText. No DOM, so it also loads in Node. */
var NumberText = (function () {
  'use strict';

  /* Round to N significant digits and drop trailing zeros. */
  function fmt(n, digits) {
    if (!isFinite(n)) return '';
    if (n === 0) return '0';
    const abs = Math.abs(n);
    if (abs >= 1e15 || abs < 1e-9) {
      return n.toExponential(Math.max(0, digits - 1)).replace(/\.?0+e/, 'e');
    }
    return String(Number(n.toPrecision(digits)));
  }

  /* Accept "1,234.5", "1e3" and surrounding spaces. Returns null when not a number. */
  function parse(text) {
    const t = text.replace(/[,\s]/g, '');
    if (!t) return null;
    const n = Number(t);
    return isFinite(n) ? n : null;
  }

  return { format: fmt, parse };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = NumberText;
