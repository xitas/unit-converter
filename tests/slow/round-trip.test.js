'use strict';
// Large generated tests over every unit pair with random values: exact
// round trips (A → B → A gives exactly A), and the 10-digit text the page
// writes reads back within half a unit in the last digit. npm test runs a
// small sample of the same checks.
const test = require('node:test');
const assert = require('node:assert/strict');
const { runRoundTrips, runDisplayTrips, pairs } = require('../helpers/round-trip.js');

const TIMEOUT = 2 * 60 * 1000;
const PAIRS = pairs().length;

for (const seed of [1, 2, 3, 4]) {
  test('exact round trips over every unit pair, seed ' + seed, { timeout: TIMEOUT }, () => {
    const { checked, failures } = runRoundTrips(1000, seed);
    assert.deepEqual(failures, []);
    assert.ok(checked > PAIRS * 900, checked + ' checked');
  });
}

for (const seed of [5, 6]) {
  test('10-digit text reads back within the last digit, seed ' + seed, { timeout: TIMEOUT }, () => {
    const { checked, failures } = runDisplayTrips(500, seed);
    assert.deepEqual(failures, []);
    assert.ok(checked > PAIRS * 400, checked + ' checked');
  });
}
