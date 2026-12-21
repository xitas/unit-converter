'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Settings = require('../../assets/js/settings.js');

function memoryStorage(initial) {
  const data = Object.assign({}, initial);
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); }
  };
}

const broken = {
  getItem: () => { throw new Error('denied'); },
  setItem: () => { throw new Error('denied'); }
};

test('saves the category and precision under the existing key', () => {
  const s = memoryStorage();
  Settings.save({ cat: 'mass', prec: '8' }, s);
  assert.deepEqual(Object.keys(s.data), ['unit-converter']);
  assert.equal(s.data['unit-converter'], '{"cat":"mass","prec":"8"}');
});

test('loads what it saved', () => {
  const s = memoryStorage();
  Settings.save({ cat: 'temperature', prec: '4' }, s);
  assert.deepEqual(Settings.load(s), { cat: 'temperature', prec: '4' });
});

test('loads settings written by the previous version', () => {
  const s = memoryStorage({ 'unit-converter': '{"cat":"data","prec":"10"}' });
  assert.deepEqual(Settings.load(s), { cat: 'data', prec: '10' });
});

test('loads an empty object when nothing usable is stored', () => {
  assert.deepEqual(Settings.load(memoryStorage()), {});
  assert.deepEqual(Settings.load(memoryStorage({ 'unit-converter': 'not json' })), {});
  assert.deepEqual(Settings.load(memoryStorage({ 'unit-converter': 'null' })), {});
  assert.deepEqual(Settings.load(broken), {});
});

test('ignores storage that refuses writes', () => {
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

test('stores only the category, precision and decimal separator', () => {
  const s = memoryStorage();
  Settings.save({ cat: 'area', prec: '10', decimal: 'comma', typed: '123', extra: true }, s);
  assert.deepEqual(JSON.parse(s.data[Settings.KEY]), { cat: 'area', prec: '10', decimal: 'comma' });
});

test('KEY is the key save writes and load reads', () => {
  const s = memoryStorage();
  Settings.save({ cat: 'time', prec: '6' }, s);
  assert.deepEqual(Object.keys(s.data), [Settings.KEY]);
  assert.deepEqual(Settings.load(s), { cat: 'time', prec: '6' });
});

test('uses localStorage when no storage is passed', () => {
  const s = memoryStorage();
  withGlobalStorage({ value: s }, () => {
    Settings.save({ cat: 'energy', prec: '8' });
    assert.deepEqual(Settings.load(), { cat: 'energy', prec: '8' });
  });
  assert.equal(s.data[Settings.KEY], '{"cat":"energy","prec":"8"}');
});

test('copes when localStorage cannot even be reached', () => {
  withGlobalStorage({ get() { throw new Error('SecurityError'); } }, () => {
    assert.deepEqual(Settings.load(), {});
    assert.doesNotThrow(() => Settings.save({ cat: 'mass', prec: '4' }));
  });
});
