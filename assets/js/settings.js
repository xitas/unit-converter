/* Saving and loading settings. Only settings are stored, never anything typed.
   Exposes one global, Settings. No DOM, so it also loads in Node.
   `storage` defaults to localStorage; tests pass their own. */
var Settings = (function () {
  'use strict';

  const KEY = 'unit-converter';

  function load(storage) {
    try { return JSON.parse((storage || localStorage).getItem(KEY)) || {}; } catch (e) { return {}; }
  }

  function save(settings, storage) {
    try { (storage || localStorage).setItem(KEY, JSON.stringify({ cat: settings.cat, prec: settings.prec, decimal: settings.decimal })); } catch (e) { /* ignore */ }
  }

  return { KEY, load, save };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Settings;
