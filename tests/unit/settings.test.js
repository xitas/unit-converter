'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Settings = require('../../assets/js/settings.js');
const Units = require('../../assets/js/units.js');

function memoryStorage(initial) {
  const data = Object.assign({}, initial);
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; }
  };
}

const broken = {
  getItem: () => { throw new Error('denied'); },
  setItem: () => { throw new Error('denied'); },
  removeItem: () => { throw new Error('denied'); }
};

// Every setting with its default; tests below spell out only what differs.
const DEFAULTS = { cat: 'length', prec: '6', decimal: 'auto', style: 'auto', fractions: false, mixed: false, favorites: [], recent: [] };
const with_ = (o) => Object.assign({}, DEFAULTS, o);
const stored = (s) => JSON.parse(s.data['unit-converter.settings']);

test('the keys start with "unit-converter."', () => {
  assert.equal(Settings.KEY, 'unit-converter.settings');
  assert.equal(Settings.OLD_KEY, 'unit-converter');
  assert.deepEqual(Settings.DEFAULTS, DEFAULTS);
});

test('saves the category, precision and decimal separator, and nothing else', () => {
  const s = memoryStorage();
  Settings.save({ cat: 'area', prec: '10', decimal: 'comma', typed: '123', extra: true }, s);
  assert.deepEqual(Object.keys(s.data), ['unit-converter.settings']);
  assert.deepEqual(stored(s), with_({ cat: 'area', prec: '10', decimal: 'comma' }));
});

test('loads what it saved', () => {
  const s = memoryStorage();
  Settings.save(with_({ cat: 'temperature', prec: '4', decimal: 'period', style: 'engineering' }), s);
  assert.deepEqual(Settings.load(s), with_({ cat: 'temperature', prec: '4', decimal: 'period', style: 'engineering' }));
});

test('reads the old key once, moves it to the new key and deletes it', () => {
  const s = memoryStorage({ 'unit-converter': '{"cat":"data","prec":"10"}' });
  assert.deepEqual(Settings.load(s), with_({ cat: 'data', prec: '10' }));
  assert.deepEqual(Object.keys(s.data), ['unit-converter.settings']);
  assert.deepEqual(stored(s), with_({ cat: 'data', prec: '10' }));
  // Later loads read the new key only.
  s.data['unit-converter'] = '{"cat":"mass"}';
  Settings.save({ cat: 'time', prec: '8', decimal: 'comma' }, s);
  assert.deepEqual(Settings.load(s), with_({ cat: 'time', prec: '8', decimal: 'comma' }));
  assert.equal(s.data['unit-converter'], undefined);
});

test('an invalid old value is deleted too', () => {
  const s = memoryStorage({ 'unit-converter': 'not json' });
  assert.deepEqual(Settings.load(s), DEFAULTS);
  assert.deepEqual(stored(s), DEFAULTS);
});

test('every loaded value is checked, with defaults for anything invalid', () => {
  const load = (value) => Settings.load(memoryStorage({ 'unit-converter.settings': value }));
  assert.deepEqual(load('{"cat":"bogus","prec":"7","decimal":"dot"}'), DEFAULTS);
  assert.deepEqual(load('{"cat":"mass","prec":"5"}'), with_({ cat: 'mass' }));
  assert.deepEqual(load('{"cat":"MASS","prec":8,"decimal":"comma"}'), with_({ prec: '8', decimal: 'comma' }));
  assert.deepEqual(load('{"style":"roman"}'), DEFAULTS);
  assert.deepEqual(load('{"style":"scientific"}'), with_({ style: 'scientific' }));
  assert.deepEqual(load('{"fractions":true}'), with_({ fractions: true }));
  assert.deepEqual(load('{"mixed":true,"fractions":"true"}'), with_({ mixed: true }));
  for (const bad of ['"yes"', '1', 'null', '{}']) assert.deepEqual(load('{"fractions":' + bad + '}'), DEFAULTS, bad);
  assert.deepEqual(load('{"cat":["mass"],"prec":{},"decimal":null}'), DEFAULTS);
  assert.deepEqual(load('{"cat":"__proto__","prec":"constructor"}'), DEFAULTS);
  for (const v of ['not json', 'null', '5', '"mass"', '[]', 'true', '']) assert.deepEqual(load(v), DEFAULTS, v);
  assert.deepEqual(Settings.load(memoryStorage()), DEFAULTS);
});

test('saving checks values too', () => {
  const s = memoryStorage();
  Settings.save({ cat: 'nope', prec: '3', decimal: 'x', style: 'y' }, s);
  assert.deepEqual(stored(s), DEFAULTS);
});

test('copes with storage that refuses access', () => {
  assert.deepEqual(Settings.load(broken), DEFAULTS);
  assert.doesNotThrow(() => Settings.save({ cat: 'length', prec: '6' }, broken));
});

/* Runs fn with globalThis.localStorage replaced, then puts it back. */
function withGlobalStorage(descriptor, fn) {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', Object.assign({ configurable: true }, descriptor));
  try { fn(); } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
}

test('uses localStorage when no storage is passed', () => {
  const s = memoryStorage();
  withGlobalStorage({ value: s }, () => {
    Settings.save({ cat: 'energy', prec: '8' });
    assert.deepEqual(Settings.load(), with_({ cat: 'energy', prec: '8' }));
  });
  assert.deepEqual(stored(s), with_({ cat: 'energy', prec: '8' }));
});

test('copes when localStorage cannot even be reached', () => {
  withGlobalStorage({ get() { throw new Error('SecurityError'); } }, () => {
    assert.deepEqual(Settings.load(), DEFAULTS);
    assert.doesNotThrow(() => Settings.save({ cat: 'mass', prec: '4' }));
  });
});

test('no unit is ever stored, so changing a unit (such as the year) needs no migration', () => {
  const s = memoryStorage();
  Settings.save({ cat: 'time', prec: '6', decimal: 'auto', from: 'yr', to: 'yrj' }, s);
  assert.deepEqual(stored(s), with_({ cat: 'time' }));
});

/* ---------- Favorites and recent ---------- */

const pair = (c, from, to) => ({ c, from, to });

test('recent: newest first, no repeats, at most 10, only valid pairs', () => {
  let r = [];
  r = Settings.addRecent(r, pair('length', 'km', 'mi'));
  r = Settings.addRecent(r, pair('mass', 'kg', 'lb'));
  r = Settings.addRecent(r, pair('length', 'km', 'mi'));
  assert.deepEqual(r, [pair('length', 'km', 'mi'), pair('mass', 'kg', 'lb')]);
  for (const bad of [pair('nope', 'km', 'mi'), pair('length', 'km', 'lb'), pair('length', 'km', 'km'), null, 'length:km:mi']) {
    assert.deepEqual(Settings.addRecent(r, bad), r, JSON.stringify(bad));
  }
  const lengths = Units.categories.find((c) => c.id === 'length').units;
  for (let i = 1; i < lengths.length; i++) r = Settings.addRecent(r, pair('length', lengths[0].id, lengths[i].id));
  assert.equal(r.length, Settings.MAX_RECENT);
  assert.deepEqual(r[0], pair('length', lengths[0].id, lengths[lengths.length - 1].id));
});

test('favorites: the star adds a pair, and a second press removes it', () => {
  let f = Settings.toggleFavorite([], pair('length', 'km', 'mi'));
  f = Settings.toggleFavorite(f, pair('time', 'h', 'min'));
  assert.deepEqual(f, [pair('length', 'km', 'mi'), pair('time', 'h', 'min')]);
  assert.equal(Settings.isFavorite(f, pair('time', 'h', 'min')), true);
  f = Settings.toggleFavorite(f, pair('length', 'km', 'mi'));
  assert.deepEqual(f, [pair('time', 'h', 'min')]);
  assert.deepEqual(Settings.toggleFavorite(f, pair('length', 'km', 'nope')), f);
});

test('favorites and recent are stored in unit-converter.settings and checked when loaded', () => {
  const s = memoryStorage();
  Settings.save(with_({ favorites: [pair('length', 'km', 'mi')], recent: [pair('mass', 'kg', 'lb')] }), s);
  assert.deepEqual(Object.keys(s.data), ['unit-converter.settings']);
  assert.deepEqual(Settings.load(s).favorites, [pair('length', 'km', 'mi')]);
  assert.deepEqual(Settings.load(s).recent, [pair('mass', 'kg', 'lb')]);
  const load = (value) => Settings.load(memoryStorage({ 'unit-converter.settings': value }));
  const damaged = JSON.stringify({
    favorites: [pair('length', 'km', 'mi'), pair('length', 'km', 'mi'), pair('length', 'xx', 'mi'), 5, null, { c: 'mass' }],
    recent: 'not a list'
  });
  assert.deepEqual(load(damaged), with_({ favorites: [pair('length', 'km', 'mi')] }));
  // Extra fields in a pair are dropped.
  assert.deepEqual(load(JSON.stringify({ recent: [{ c: 'time', from: 'h', to: 's', value: '<b>' }] })).recent, [pair('time', 'h', 's')]);
});
