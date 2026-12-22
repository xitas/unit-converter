/* Exact conversion through each category's base unit.
   Exposes one global, Convert. No DOM, so it also loads in Node.
   Values are Fractions (see fraction.js); nothing is rounded here.

   A unit maps a value v to the base unit as v × f + offset (offset only
   for temperatures), or as f ÷ v for a reciprocal unit such as L/100 km.
   A conversion that would divide by zero gives null: it can't be done. */
var Convert = (function () {
  'use strict';

  const F = typeof Fraction !== 'undefined' ? Fraction : require('./fraction.js');

  function toBase(u, v) {
    if (u.reciprocal) return v.isZero() ? null : u.f.div(v);
    const b = v.mul(u.f);
    return u.offset ? b.add(u.offset) : b;
  }

  function fromBase(u, b) {
    if (b === null) return null;
    if (u.reciprocal) return b.isZero() ? null : u.f.div(b);
    return (u.offset ? b.sub(u.offset) : b).div(u.f);
  }

  /* Each pair of units, worked out once: either b = v × m + c, or (when
     exactly one of them is reciprocal) b = k ÷ v. */
  const cache = new WeakMap();
  function pair(a, b) {
    let row = cache.get(a);
    if (!row) { row = new Map(); cache.set(a, row); }
    let p = row.get(b);
    if (!p) {
      if (a.reciprocal && b.reciprocal) p = { m: b.f.div(a.f), c: null };
      else if (a.reciprocal) p = { k: a.f.div(b.f) };
      else if (b.reciprocal) p = { k: b.f.div(a.f) };
      else {
        const c = (a.offset || F.ZERO).sub(b.offset || F.ZERO).div(b.f);
        p = { m: a.f.div(b.f), c: c.isZero() ? null : c };
      }
      row.set(b, p);
    }
    return p;
  }

  /* Converts the Fraction v from unit a to unit b, exactly. Null when it
     can't be converted (zero into or out of a reciprocal unit). */
  function convert(v, a, b) {
    if (a === b) return v;
    const p = pair(a, b);
    if (p.k) return v.isZero() ? null : p.k.div(v);
    const r = v.mul(p.m);
    return p.c ? r.add(p.c) : r;
  }

  /* True when a value lies below the unit's absolute zero, if it has one.
     Compared exactly, in the unit's own scale. */
  const belowAbsoluteZero = (v, u) => u.zero !== undefined && v.lt(u.zero);

  /* The category's message when a value is negative but can't be (such as
     fuel economy), or null. */
  const negativeProblem = (v, category) => (category.nonNegative && v.sign() < 0 ? category.nonNegative : null);

  return { toBase, fromBase, convert, belowAbsoluteZero, negativeProblem };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Convert;
