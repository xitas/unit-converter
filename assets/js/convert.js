/* Conversion through each category's base unit.
   Exposes one global, Convert. No DOM, so it also loads in Node. */
var Convert = (function () {
  'use strict';

  /* Linear units have a factor `f`; temperature units have to/from functions. */
  const toBase = (u, v) => (u.to ? u.to(v) : v * u.f);
  const fromBase = (u, b) => (u.from ? u.from(b) : b / u.f);
  const convert = (v, a, b) => fromBase(b, toBase(a, v));

  /* True when a value lies below the unit's absolute zero, if it has one.
     Compared in the unit's own scale, so no rounding error can creep in. */
  const belowAbsoluteZero = (v, u) => u.zero !== undefined && v < u.zero;

  return { toBase, fromBase, convert, belowAbsoluteZero };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Convert;
