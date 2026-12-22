'use strict';
// Shared by the quick sample in npm test and the full run in test:slow:
// convert a random value from unit a to unit b and back, for every pair,
// and require exactly the starting value.
const Fraction = require('../../assets/js/fraction.js');
const Units = require('../../assets/js/units.js');
const Convert = require('../../assets/js/convert.js');
const NumberText = require('../../assets/js/number.js');

/* Small seeded generator, so a failure can be repeated. */
function mulberry32(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Random decimal text, as a person might type it: up to 12 significant
   digits, signed, from about 1e-6 to 1e12, sometimes a whole number. */
function randomText(rand) {
  if (rand() < 0.1) return String(Math.round(rand() * 2000 - 1000));
  const digits = String(Math.floor(rand() * 1e12) + 1);
  const exp = Math.floor(rand() * 18) - 6 - digits.length;
  return (rand() < 0.5 ? '-' : '') + digits + 'e' + exp;
}

function pairs() {
  const out = [];
  for (const c of Units.categories) {
    for (const a of c.units) for (const b of c.units) out.push({ cat: c.id, a, b });
  }
  return out;
}

/* Runs `count` random values for every pair. Returns a list of failures. */
function runRoundTrips(count, seed) {
  const rand = mulberry32(seed);
  const failures = [];
  let checked = 0;
  for (const { cat, a, b } of pairs()) {
    for (let i = 0; i < count; i++) {
      const v = Fraction.parse(randomText(rand));
      const there = Convert.convert(v, a, b);
      // Zero can't go into or out of a reciprocal unit (such as L/100 km).
      if (there === null) {
        if (!v.isZero()) failures.push(cat + ' ' + a.id + '->' + b.id + ' refused ' + v);
        continue;
      }
      const back = Convert.convert(there, b, a);
      if (back === null || !back.eq(v)) {
        failures.push(cat + ' ' + a.id + '->' + b.id + '->' + a.id + ' ' + v + ' gave ' + back);
      }
      checked++;
      if (failures.length > 20) return { checked, failures };
    }
  }
  return { checked, failures };
}

/* The page writes 10 significant digits; reading that text back and
   converting it must stay within half a unit in the 10th digit. */
function runDisplayTrips(count, seed) {
  const rand = mulberry32(seed);
  const failures = [];
  let checked = 0;
  const tolerance = Fraction.parse('1e-9');
  for (const { cat, a, b } of pairs()) {
    for (let i = 0; i < count; i++) {
      const v = Fraction.parse(randomText(rand));
      const there = Convert.convert(v, a, b);
      if (there === null || there.isZero()) continue;
      const text = NumberText.format(there, 10);
      const read = NumberText.parse(text);
      const error = read.sub(there).abs().div(there.abs());
      if (tolerance.lt(error)) failures.push(cat + ' ' + a.id + '->' + b.id + ' ' + there + ' written as ' + text);
      checked++;
      if (failures.length > 20) return { checked, failures };
    }
  }
  return { checked, failures };
}

module.exports = { runRoundTrips, runDisplayTrips, pairs };
