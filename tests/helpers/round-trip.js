'use strict';
// Shared by the quick sample in npm test and the full run in test:slow:
// convert a random value from unit a to unit b and back, for every pair.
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

/* Signed, log-uniform between 1e-6 and 1e12, plus a few plain numbers. */
function randomValue(rand) {
  if (rand() < 0.1) return Math.round(rand() * 2000 - 1000);
  const v = Math.pow(10, rand() * 18 - 6);
  return rand() < 0.5 ? -v : v;
}

function pairs() {
  const out = [];
  for (const c of Units.categories) {
    for (const a of c.units) for (const b of c.units) out.push({ cat: c.id, a, b });
  }
  return out;
}

/* Allowed error of a round trip. Offset scales (temperature) lose precision
   around their zero point, so the error is measured against the offset. */
function tolerance(v, a, b, rel) {
  const offset = a.to || b.to ? 500 : 0;
  return rel * Math.max(Math.abs(v), offset);
}

/* Runs `count` random values for every pair. Returns a list of failures. */
function runRoundTrips(count, seed) {
  const rand = mulberry32(seed);
  const failures = [];
  let checked = 0;
  for (const { cat, a, b } of pairs()) {
    for (let i = 0; i < count; i++) {
      const v = randomValue(rand);
      // Exact numbers: only float rounding error is allowed.
      const back = Convert.convert(Convert.convert(v, a, b), b, a);
      if (Math.abs(back - v) > tolerance(v, a, b, 1e-13)) {
        failures.push(cat + ' ' + a.id + '->' + b.id + '->' + a.id + ' ' + v + ' gave ' + back);
      }
      // Through the text the page shows at 10 digits and reads back.
      const text = NumberText.format(Convert.convert(v, a, b), 10);
      const shown = Convert.convert(NumberText.parse(text), b, a);
      if (Math.abs(shown - v) > tolerance(v, a, b, 2e-9)) {
        failures.push(cat + ' ' + a.id + '->' + b.id + ' as text ' + text + ' back to ' + shown + ' from ' + v);
      }
      checked++;
      if (failures.length > 20) return { checked, failures };
    }
  }
  return { checked, failures };
}

module.exports = { runRoundTrips, pairs };
