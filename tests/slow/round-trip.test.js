'use strict';
// Large generated round trips over every unit pair with random values.
// npm test runs a small sample of the same check.
const test = require('node:test');
const assert = require('node:assert/strict');
const { runRoundTrips } = require('../helpers/round-trip.js');

const TIMEOUT = 2 * 60 * 1000;

for (const seed of [1, 2, 3, 4]) {
  test('round trips over every unit pair, seed ' + seed, { timeout: TIMEOUT }, () => {
    const { checked, failures } = runRoundTrips(5000, seed);
    assert.ok(checked > 2e6);
    assert.deepEqual(failures, []);
  });
}
