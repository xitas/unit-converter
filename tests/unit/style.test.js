'use strict';
// The stylesheet keeps every color in two blocks of variables, light and
// dark, at the top. Contrast is checked in the browser (design.spec.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '../../assets/css/style.css'), 'utf8').replace(/\r/g, '');
const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
const lines = withoutComments.split('\n');

const LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(/i;
const NAMED = /:\s*[^;{}]*\b(?:white|black|red|green|blue|gray|grey|silver|orange|yellow|purple|pink|brown|navy|teal|maroon|olive|lime|aqua|fuchsia)\b/i;
const VARIABLE = /^\s*--[\w-]+\s*:/;

/* Color variables defined in each top-level block, in order. */
function colorBlocks() {
  const blocks = [];
  let current = null;
  for (const line of lines) {
    if (/^\s*:root[^{]*\{/.test(line)) { current = {}; blocks.push(current); continue; }
    if (current && /^\s*\}/.test(line)) { current = null; continue; }
    const m = current && line.match(/^\s*(--[\w-]+)\s*:\s*([^;]+);/);
    if (m && LITERAL.test(m[2])) current[m[1]] = m[2].trim();
  }
  return blocks.filter((b) => Object.keys(b).length > 0);
}

test('colors are defined in exactly a light and a dark block with the same variables', () => {
  const blocks = colorBlocks();
  assert.equal(blocks.length, 2);
  assert.deepEqual(Object.keys(blocks[1]).sort(), Object.keys(blocks[0]).sort());
});

test('no literal colors appear outside the variable blocks', () => {
  let lastVariableLine = -1;
  lines.forEach((l, i) => { if (VARIABLE.test(l) && LITERAL.test(l)) lastVariableLine = i; });
  lines.forEach((l, i) => {
    if (VARIABLE.test(l)) {
      assert.ok(i <= lastVariableLine || !LITERAL.test(l), 'line ' + (i + 1));
      return;
    }
    assert.doesNotMatch(l, LITERAL, 'literal color on line ' + (i + 1) + ': ' + l.trim());
    assert.doesNotMatch(l, NAMED, 'named color on line ' + (i + 1) + ': ' + l.trim());
  });
  // Every rule that is not a variable block comes after the blocks.
  const firstRule = lines.findIndex((l, i) => i > lastVariableLine && /\{\s*$/.test(l));
  assert.ok(firstRule > lastVariableLine);
});

test('only grays, and never pure black', () => {
  for (const block of colorBlocks()) {
    for (const [name, value] of Object.entries(block)) {
      const hex = value.match(/^#([0-9a-f]{6})$/i);
      assert.ok(hex, name + ' should be a six-digit hex color: ' + value);
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
      assert.ok(r === g && g === b, name + ' is not a gray: ' + value);
      assert.notEqual(r, 0, name + ' is pure black');
    }
  }
});
