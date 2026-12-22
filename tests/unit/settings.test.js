'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Settings = require('../../assets/js/settings.js');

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

const DEFAULTS = { cat: 'length', prec: '6', decimal: 'auto' };

test('the keys start with "unit-converter."', () => {
  assert.equal(Settings.KEY, 'unit-converter.settings');
  assert.equal(Settings.OLD_KEY, 'unit-converter');
  assert.deepEqual(Settings.DEFAULTS, DEFAULTS);
});

test('saves the category, precision and decimal separator, and nothing else', () => {
  const s = memoryStorage();
  Settings.save({ cat: 'area', prec: '10', decimal: 'comma', typed: '123', extra: true }, s);
  assert.deepEqual(Object.keys(s.data), ['unit-converter.settings']);
  assert.equal(s.data['unit-converter.settings'], '{"cat":"area","prec":"10","decimal":"comma"}');
});

test('loads what it saved', () => {
  const s = memoryStorage();
  Settings.save({ cat: 'temperature', prec: '4', decimal: 'period' }, s);
  assert.deepEqual(Settings.load(s), { cat: 'temperature', prec: '4', decimal: 'period' });
});

test('reads the old key once, moves it to the new key and deletes it', () => {
  const s = memoryStorage({ 'unit-converter': '{"cat":"data","prec":"10"}' });
  assert.deepEqual(Settings.load(s), { cat: 'data', prec: '10', decimal: 'auto' });
  assert.deepEqual(s.data, { 'unit-converter.settings': '{"cat":"data","prec":"10","decimal":"auto"}' });
  // Later loads read the new key only.
  s.data['unit-converter'] = '{"cat":"mass"}';
  Settings.save({ cat: 'time', prec: '8', decimal: 'comma' }, s);
  assert.deepEqual(Settings.load(s), { cat: 'time', prec: '8', decimal: 'comma' });
  assert.equal(s.data['unit-converter'], undefined);
});

test('an invalid old value is deleted too', () => {
  const s = memoryStorage({ 'unit-converter': 'not json' });
  assert.deepEqual(Settings.load(s), DEFAULTS);
  assert.deepEqual(s.data, { 'unit-converter.settings': JSON.stringify(DEFAULTS) });
});

test('every loaded value is checked, with defaults for anything invalid', () => {
  const load = (value) => Settings.load(memoryStorage({ 'unit-converter.settings': value }));
  assert.deepEqual(load('{"cat":"bogus","prec":"7","decimal":"dot"}'), DEFAULTS);
  assert.deepEqual(load('{"cat":"mass","prec":"5"}'), { cat: 'mass', prec: '6', decimal: 'auto' });
  assert.deepEqual(load('{"cat":"MASS","prec":8,"decimal":"comma"}'), { cat: 'length', prec: '8', decimal: 'comma' });
  assert.deepEqual(load('{"cat":["mass"],"prec":{},"decimal":null}'), DEFAULTS);
  assert.deepEqual(load('{"cat":"__proto__","prec":"constructor"}'), DEFAULTS);
  for (const v of ['not json', 'null', '5', '"mass"', '[]', 'true', '']) assert.deepEqual(load(v), DEFAULTS, v);
  assert.deepEqual(Settings.load(memoryStorage()), DEFAULTS);
});

test('saving checks values too', () => {
  const s = memoryStorage();
  Settings.save({ cat: 'nope', prec: '3', decimal: 'x' }, s);
  assert.equal(s.data['unit-converter.settings'], JSON.stringify(DEFAULTS));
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
    Settings.save({ cat: 'energy', prec: '8', decimal: 'auto' });
    assert.deepEqual(Settings.load(), { cat: 'energy', prec: '8', decimal: 'auto' });
  });
  assert.equal(s.data[Settings.KEY], '{"cat":"energy","prec":"8","decimal":"auto"}');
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
  assert.deepEqual(JSON.parse(s.data[Settings.KEY]), { cat: 'time', prec: '6', decimal: 'auto' });
});
