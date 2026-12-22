'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Units = require('../../assets/js/units.js');
const Search = require('../../assets/js/search.js');

const cat = (id) => Units.categories.find((c) => c.id === id);
const ids = (results) => results.map((r) => r.category.id + ':' + r.unit.id);

test('lookup understands symbols, names, plurals and common spellings', () => {
  const cases = [
    ['length', 'm', 'm'], ['length', 'metre', 'm'], ['length', 'meters', 'm'], ['length', 'Meter', 'm'],
    ['length', 'ft', 'ft'], ['length', 'feet', 'ft'], ['length', "'", 'ft'], ['length', '"', 'in'],
    ['length', 'kilometres', 'km'], ['volume', 'litre', 'l'], ['volume', 'L', 'l'], ['volume', 'cc', 'cm3'],
    ['mass', 'lbs', 'lb'], ['mass', 'kilos', 'kg'], ['speed', 'kph', 'kmh'], ['speed', 'mph', 'mph'],
    ['speed', 'knot', 'kn'], ['speed', 'knots', 'kn'], ['pressure', 'psi', 'psi'], ['pressure', 'mbar', 'hpa'],
    ['temperature', 'f', 'f'], ['temperature', 'C', 'c'], ['temperature', 'celsius', 'c'],
    ['time', 'hrs', 'h'], ['time', 'min', 'min'], ['time', 'ms', 'msec'], ['fuel', 'l/100km', 'l100km']
  ];
  for (const [c, word, id] of cases) {
    const u = Search.lookup(word, cat(c));
    assert.ok(u, word + ' in ' + c);
    assert.equal(u.id, id, word);
  }
  assert.equal(Search.lookup('furlongz', cat('length')), null);
  assert.equal(Search.lookup('lb', cat('length')), null);
});

test('symbols keep their case where it matters', () => {
  assert.equal(Search.lookup('MB', cat('data')).id, 'mb');
  assert.equal(Search.lookup('Mbit', cat('data')).id, 'mbit');
  assert.equal(Search.lookup('mm', cat('length')).id, 'mm');
});

test('a bare name shared by US and UK (or two kinds) means the first listed', () => {
  // Decision: "gallon" is the US gallon, "ton" the short ton, "calorie"
  // the thermochemical calorie and "horsepower" the mechanical one; the
  // other is always reachable by its full name or symbol.
  assert.equal(Search.lookup('gallon', cat('volume')).id, 'gal');
  assert.equal(Search.lookup('UK gal', cat('volume')).id, 'galuk');
  assert.equal(Search.lookup('imperial gallon', cat('volume')).id, 'galuk');
  assert.equal(Search.lookup('ton', cat('mass')).id, 'tonus');
  assert.equal(Search.lookup('calorie', cat('energy')).id, 'cal');
  assert.equal(Search.lookup('horsepower', cat('power')).id, 'hp');
});

test('matchAt finds the longest unit name inside text', () => {
  const m = (text, pos, c) => { const r = Search.matchAt(text, pos, cat(c)); return r && [r.unit.id, r.length]; };
  assert.deepEqual(m('60 km/h', 3, 'speed'), ['kmh', 4]);
  assert.deepEqual(m('3 fl oz', 2, 'volume'), ['floz', 5]);
  assert.deepEqual(m('10 L/100 km', 3, 'fuel'), ['l100km', 8]);
  assert.deepEqual(m('5ft3in', 1, 'length'), ['ft', 2]);
  assert.deepEqual(m('5 minutes', 2, 'time'), ['min', 7]);
  assert.equal(m('5 mix', 2, 'time'), null);     // "mi" is not a time, "mix" no unit
});

test('suggest finds the nearest unit for a typo, or nothing', () => {
  assert.equal(Search.suggest('fot', cat('length')), 'ft');
  assert.equal(Search.suggest('metr', cat('length')), 'm');
  assert.equal(Search.suggest('kilogrm', cat('mass')), 'kg');
  assert.equal(Search.suggest('zzzz', cat('length')), null);
});

test('find searches every category, best match first', () => {
  assert.deepEqual(ids(Search.find('psi')).slice(0, 1), ['pressure:psi']);
  assert.deepEqual(ids(Search.find('metre')).slice(0, 1), ['length:m']);
  assert.deepEqual(ids(Search.find('litre')).slice(0, 1), ['volume:l']);
  assert.deepEqual(ids(Search.find('lbs')).slice(0, 1), ['mass:lb']);
  assert.deepEqual(ids(Search.find('kph')).slice(0, 1), ['speed:kmh']);
  assert.deepEqual(ids(Search.find('knot')).slice(0, 1), ['speed:kn']);
  assert.ok(ids(Search.find('gallon')).includes('volume:gal'));
  assert.ok(ids(Search.find('gallon')).includes('volume:galuk'));
  assert.ok(ids(Search.find('mph')).includes('speed:mph'));
  assert.deepEqual(Search.find('   '), []);
  assert.deepEqual(Search.find('qqqqq'), []);
  assert.equal(Search.find('m').length, 8);
  assert.equal(Search.find('m', 3).length, 3);
});

test('a name shared by US and UK units (or two kinds) lists both, next to each other, labelled', () => {
  const pairs = [
    ['gallon', 'volume:gal', 'volume:galuk'], ['pint', 'volume:pt', 'volume:ptuk'], ['quart', 'volume:qt', 'volume:qtuk'],
    ['fluid ounce', 'volume:floz', 'volume:flozuk'], ['fl oz', 'volume:floz', 'volume:flozuk'], ['ton', 'mass:tonus', 'mass:tonuk'],
    ['gallon per minute', 'flow:gpm', 'flow:gpmuk'], ['mile per gallon', 'fuel:mpg', 'fuel:mpguk'],
    ['calorie', 'energy:cal', 'energy:calit'], ['horsepower', 'power:hp', 'power:ps']
  ];
  for (const [query, a, b] of pairs) {
    const found = ids(Search.find(query));
    const i = found.indexOf(a);
    assert.ok(i >= 0 && i < 2, query + ': ' + a + ' near the top of ' + found.join(', '));
    assert.equal(found[i + 1], b, query + ': ' + b + ' right after ' + a);
    const [ua, ub] = Search.find(query).slice(i, i + 2).map((r) => r.unit.name);
    assert.notEqual(ua, ub);
    assert.match(ua + ' ' + ub, /\(US|\(UK|thermochemical|international|mechanical|metric/);
  }
});
