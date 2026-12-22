'use strict';
// The license: LICENSE is the unmodified PolyForm Noncommercial License
// 1.0.0 with its Required Notice, package.json says so, other licenses
// appear only for dev dependencies, and no file calls this project open
// source.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '../..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

// SHA-256 of PolyForm-Noncommercial-1.0.0.md at the 1.0.0 tag of
// github.com/polyformproject/polyform-licenses.
const OFFICIAL_SHA256 = 'c0ea4a896d2c8c394b29f9427589996db826cd501c512279ff0ed3ef48fabbe5';
const NOTICE = 'Required Notice: Copyright (c) 2026 xitas\n\n';

test('LICENSE is the Required Notice and the unmodified PolyForm Noncommercial License 1.0.0', () => {
  const license = read('LICENSE');
  assert.ok(license.startsWith(NOTICE), 'starts with the Required Notice');
  const body = license.slice(NOTICE.length);
  assert.equal(crypto.createHash('sha256').update(body).digest('hex'), OFFICIAL_SHA256);
  assert.match(body, /^# PolyForm Noncommercial License 1\.0\.0\n/);
});

test('package.json and the lockfile say PolyForm-Noncommercial-1.0.0', () => {
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(pkg.license, 'PolyForm-Noncommercial-1.0.0');
  assert.equal(lock.packages[''].license, 'PolyForm-Noncommercial-1.0.0');
  assert.equal(pkg.private, true);
  assert.equal(pkg.dependencies, undefined, 'no runtime dependencies');
});

test('other licenses appear only for dev dependencies', () => {
  const lock = JSON.parse(read('package-lock.json'));
  for (const [name, entry] of Object.entries(lock.packages)) {
    if (!name) continue;
    assert.equal(entry.dev, true, name + ' is not a dev dependency');
  }
});

test('no file calls this project open source', () => {
  // Every tracked file but the license itself, as git lists them (or, where
  // git isn't installed, every file outside ignored folders).
  let all;
  try {
    all = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n');
  } catch (e) {
    const SKIP = new Set(['.git', 'node_modules', 'scratch', 'screenshots', 'test-results', '.claude']);
    const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
      const rel = dir ? dir + '/' + d.name : d.name;
      if (d.isDirectory()) return SKIP.has(d.name) ? [] : walk(rel);
      return rel === 'CLAUDE.md' ? [] : [rel];
    });
    all = walk('');
  }
  const files = all.filter(Boolean)
    // This file names the phrase to describe the rule, so it is left out.
    .filter((f) => f !== 'LICENSE' && f !== 'tests/unit/license.test.js' && !/\.(png|ico|gif)$/.test(f) && fs.existsSync(path.join(ROOT, f)));
  assert.ok(files.length > 20);
  const phrase = new RegExp('open' + '[\\s-]*' + 'source', 'i');
  for (const f of files) assert.doesNotMatch(read(f), phrase, f);
  // And the README says what the license allows, in plain words.
  const readme = read('README.md');
  assert.match(readme, /PolyForm Noncommercial License 1\.0\.0/);
  assert.match(readme, /non-commercial use/i);
});
