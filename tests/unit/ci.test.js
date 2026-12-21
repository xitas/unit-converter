'use strict';
// Keeps the CI workflow in line with the rules: the Playwright image
// matches the installed version, and every job and step has a time limit.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/test.yml'), 'utf8').replace(/\r/g, '');
const lines = workflow.split('\n');

/* Lines from `start` while they are blank or indented deeper than `indent`. */
function block(start, indent) {
  const out = [lines[start]];
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.trim() !== '' && l.search(/\S/) <= indent) break;
    out.push(l);
  }
  return out;
}

test('the Playwright image matches the installed @playwright/test', () => {
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
  const installed = lock.packages['node_modules/@playwright/test'].version;
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.devDependencies['@playwright/test'], installed, 'package.json pins the exact version');
  const images = Array.from(workflow.matchAll(/mcr\.microsoft\.com\/playwright:v([\w.-]+?)-noble/g), (m) => m[1]);
  assert.ok(images.length > 0);
  for (const v of images) assert.equal(v, installed);
});

test('every job has a time limit of at most 5 minutes', () => {
  const jobsAt = lines.indexOf('jobs:');
  const jobStarts = lines.map((l, i) => (i > jobsAt && /^ {2}[\w-]+:$/.test(l) ? i : -1)).filter((i) => i >= 0);
  assert.ok(jobStarts.length >= 3);
  for (const i of jobStarts) {
    const limit = block(i, 2).map((l) => l.match(/^ {4}timeout-minutes: (\d+)$/)).find(Boolean);
    assert.ok(limit, lines[i] + ' has no timeout-minutes');
    assert.ok(Number(limit[1]) <= 5, lines[i] + ' allows more than 5 minutes');
  }
});

test('every step has its own time limit', () => {
  const stepStarts = lines.map((l, i) => (/^ {6}- /.test(l) ? i : -1)).filter((i) => i >= 0);
  assert.ok(stepStarts.length >= 10);
  for (const i of stepStarts) {
    const step = block(i, 6).join('\n');
    assert.match(step, /\n {8}timeout-minutes: \d+/, 'step without timeout-minutes: ' + lines[i].trim());
  }
});

test('the unit tests run on Node 22 and 24', () => {
  assert.match(workflow, /node: \[22, 24\]/);
});
