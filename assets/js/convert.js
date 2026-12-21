/* Conversion through each category's base unit.
   Exposes one global, Convert. No DOM, so it also loads in Node. */
var Convert = (function () {
  'use strict';

  /* Linear units have a factor `f`; temperature units have to/from functions. */
  const toBase = (u, v) => (u.to ? u.to(v) : v * u.f);
  const fromBase = (u, b) => (u.from ? u.from(b) : b / u.f);
  const convert = (v, a, b) => fromBase(b, toBase(a, v));

  return { toBase, fromBase, convert };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Convert;
