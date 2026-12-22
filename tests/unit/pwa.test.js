'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Pwa = require('../../assets/js/pwa.js');

test('the service worker is used over https or on localhost only', () => {
  const at = (href) => new URL(href);
  assert.equal(Pwa.canUseServiceWorker(at('https://xitas.github.io/unit-converter/'), true), true);
  assert.equal(Pwa.canUseServiceWorker(at('http://localhost:4173/unit-converter/'), true), true);
  assert.equal(Pwa.canUseServiceWorker(at('http://127.0.0.1:4173/unit-converter/'), true), true);
  assert.equal(Pwa.canUseServiceWorker(at('http://[::1]:4173/'), true), true);
  assert.equal(Pwa.canUseServiceWorker(at('http://example.com/'), true), false);
  assert.equal(Pwa.canUseServiceWorker(at('file:///E:/code/unit-converter/index.html'), true), false);
  assert.equal(Pwa.canUseServiceWorker(at('https://xitas.github.io/'), false), false);
  assert.equal(Pwa.canUseServiceWorker(null, true), false);
});

test('iPhone and iPad, including an iPad that says it is a Mac', () => {
  assert.equal(Pwa.isIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'iPhone', 5), true);
  assert.equal(Pwa.isIOS('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 'iPad', 5), true);
  assert.equal(Pwa.isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5), true);
  assert.equal(Pwa.isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0), false);
  assert.equal(Pwa.isIOS('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 0), false);
  assert.equal(Pwa.IOS_TIP, 'Tap Share, then Add to Home Screen.');
});

test('the Search units shortcut is read from the query, never the hash', () => {
  assert.equal(Pwa.launchAction('https://x/unit-converter/?action=search'), 'search');
  assert.equal(Pwa.launchAction('https://x/unit-converter/?action=search#c=length'), 'search');
  assert.equal(Pwa.launchAction('https://x/unit-converter/#action=search'), null);
  assert.equal(Pwa.launchAction('https://x/unit-converter/?action=other'), null);
  assert.equal(Pwa.launchAction('https://x/unit-converter/'), null);
  assert.equal(Pwa.launchAction(null), null);
});
