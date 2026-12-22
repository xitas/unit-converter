'use strict';
// Share links: round trips, and damaged or hostile links.
const test = require('node:test');
const assert = require('node:assert/strict');
const Fraction = require('../../assets/js/fraction.js');
const Units = require('../../assets/js/units.js');
const Link = require('../../assets/js/link.js');

const q = Fraction.parse;
const cat = (id) => Units.categories.find((c) => c.id === id);
const unit = (c, id) => cat(c).units.find((u) => u.id === id);

test('a link holds the category, units and exact value', () => {
  const hash = Link.make({ category: cat('length'), from: unit('length', 'km'), to: unit('length', 'mi'), value: q('5') });
  assert.equal(hash, 'c=length&from=km&to=mi&v=5');
  const back = Link.parse('#' + hash);
  assert.equal(back.category.id, 'length');
  assert.equal(back.from.id, 'km');
  assert.equal(back.to.id, 'mi');
  assert.ok(back.value.eq(q('5')));
  assert.deepEqual(back.ignored, []);
  assert.equal(Link.note(back), '');
});

test('values round-trip exactly: decimals when they exist, fractions otherwise', () => {
  assert.equal(Link.valueText(q('0.25')), '0.25');
  assert.equal(Link.valueText(q('-1234.5')), '-1234.5');
  assert.equal(Link.valueText(q('1e-7')), '0.0000001');
  assert.equal(Link.valueText(q('1/3')), '1/3');
  assert.equal(Link.valueText(q('-2/7')), '-2/7');
  assert.equal(Link.valueText(q('0')), '0');
  for (const v of ['0.1', '1/3', '-5/9', '1234567.891', '0.000000000001', '22/7', '-0.5', '1e20']) {
    const hash = Link.make({ category: cat('mass'), from: unit('mass', 'kg'), to: unit('mass', 'lb'), value: q(v) });
    assert.ok(Link.parse(hash).value.eq(q(v)), v);
  }
  // Without a value, the link has none.
  assert.equal(Link.make({ category: cat('time'), from: unit('time', 'h'), to: unit('time', 's'), value: null }), 'c=time&from=h&to=s');
});

test('every category and unit round-trips', () => {
  for (const c of Units.categories) {
    for (const u of c.units) {
      const other = c.units.find((x) => x !== u);
      const back = Link.parse(Link.make({ category: c, from: u, to: other, value: q('2.5') }));
      assert.equal(back.from, u, c.id + ':' + u.id);
      assert.equal(back.to, other);
      assert.deepEqual(back.ignored, []);
    }
  }
});

test('damaged links keep what is valid and say what was ignored', () => {
  assert.equal(Link.parse(''), null);
  assert.equal(Link.parse('#'), null);
  const p = (h) => { const r = Link.parse(h); return [r.category && r.category.id, r.from && r.from.id, r.to && r.to.id, r.value && String(r.value), Link.note(r)]; };
  assert.deepEqual(p('c=length&from=km&to=xx&v=5'), ['length', 'km', null, '5', 'Part of the link was ignored: the unit “xx”.']);
  assert.deepEqual(p('c=nope&from=km&to=mi'), [null, null, null, null, 'Part of the link was ignored: the category “nope”, the unit “km”, the unit “mi”.']);
  assert.deepEqual(p('c=mass&from=km&to=lb'), ['mass', null, 'lb', null, 'Part of the link was ignored: the unit “km”.']);
  assert.deepEqual(p('c=length&from=km&to=km'), ['length', 'km', null, null, 'Part of the link was ignored: the same unit twice.']);
  assert.deepEqual(p('c=length&v=abc'), ['length', null, null, null, 'Part of the link was ignored: the value “abc”.']);
  assert.deepEqual(p('c=length&v=1/0'), ['length', null, null, null, 'Part of the link was ignored: the value “1/0”.']);
  assert.deepEqual(p('c=length&v=1e99999'), ['length', null, null, null, 'Part of the link was ignored: the value “1e99999”.']);
  assert.deepEqual(p('c=length&c=mass'), ['length', null, null, null, 'Part of the link was ignored: a second “c”.']);
  assert.deepEqual(p('c=length&evil=1&v=2'), ['length', null, null, '2', 'Part of the link was ignored: “evil”.']);
  assert.deepEqual(p('c=%E0%A4%A'), [null, null, null, null, 'Part of the link was ignored: a damaged part.']);
  assert.match(Link.note(Link.parse('c=' + 'x'.repeat(400))), /too long/);
});

test('hostile values are never read as anything but a plain number', () => {
  for (const v of ['alert(1)', '<script>', '1;2', '0x10', 'Infinity', 'NaN', '1+1', '(1)', '1 000', '1,5', '__proto__', '%00']) {
    const r = Link.parse('c=length&from=km&to=mi&v=' + encodeURIComponent(v));
    assert.equal(r.value, null, v);
    assert.equal(r.ignored.length, 1, v);
  }
  // A long note never repeats more than 20 characters of what was in the link.
  assert.ok(Link.note(Link.parse('c=' + 'a'.repeat(200))).length < 80);
});
