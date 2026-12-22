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

  /* The mixed units to show a unit's value in: the category's chain that
     starts with the unit (lb → lb + oz), else the first that contains it
     (in → ft + in), or null. */
  function mixedChain(category, unit) {
    const chains = category.mixed || [];
    return chains.find((c) => c[0] === unit) || chains.find((c) => c.includes(unit)) || null;
  }

  /* Splits a value in unit `from` into whole numbers of each unit in
     `chain` (largest first) and an exact remainder in the last one.
     roundLast(remainder) may round the remainder for display; a rounded
     remainder that reaches the next unit up carries over (11.9999 in
     becomes 1 ft 0 in). Returns { negative, parts: [{ unit, value }],
     exact }, where exact says the remainder needed no rounding. */
  function split(value, from, chain, roundLast) {
    const last = chain[chain.length - 1];
    const sizes = chain.map((u) => convert(F.ONE, u, last)); // in units of `last`
    let rest = convert(value.abs(), from, last);
    const counts = [];
    for (let i = 0; i < chain.length - 1; i++) {
      const q = rest.div(sizes[i]);
      const n = F(q.n / q.d); // whole number, rounded down (q ≥ 0)
      counts.push(n);
      rest = rest.sub(n.mul(sizes[i]));
    }
    const shown = roundLast ? roundLast(rest) : rest;
    let lastValue = shown;
    // Carry a rounded-up remainder into the larger units.
    for (let i = chain.length - 2; i >= 0; i--) {
      const unitSize = i === chain.length - 2 ? sizes[i] : sizes[i].div(sizes[i + 1]);
      const current = i === chain.length - 2 ? lastValue : counts[i + 1];
      if (current.cmp(unitSize) < 0) break;
      if (i === chain.length - 2) lastValue = lastValue.sub(unitSize);
      else counts[i + 1] = counts[i + 1].sub(unitSize);
      counts[i] = counts[i].add(F.ONE);
    }
    const parts = counts.map((n, i) => ({ unit: chain[i], value: n })).concat([{ unit: last, value: lastValue }]);
    return { negative: value.sign() < 0, parts, exact: shown.eq(rest) };
  }

  return { toBase, fromBase, convert, belowAbsoluteZero, negativeProblem, mixedChain, split };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Convert;
