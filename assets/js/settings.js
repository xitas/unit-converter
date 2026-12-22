/* Saving and loading settings. Only settings are stored, never anything typed.
   Exposes one global, Settings. No DOM, so it also loads in Node.
   Uses Units (loaded before it) to check the category.
   `storage` defaults to localStorage; tests pass their own. */
var Settings = (function () {
  'use strict';

  /* Every key starts with "unit-converter." because all my apps share one
     origin. The theme has its own key, read by the inline script. */
  const KEY = 'unit-converter.settings';
  const OLD_KEY = 'unit-converter'; // before Step 2: read once, then deleted

  const PRECISIONS = ['4', '6', '8', '10'];
  const DECIMALS = ['auto', 'period', 'comma'];
  const STYLES = ['auto', 'plain', 'scientific', 'engineering'];
  const DEFAULTS = { cat: 'length', prec: '6', decimal: 'auto', style: 'auto', fractions: false, mixed: false };

  const units = typeof Units !== 'undefined' ? Units : require('./units.js');
  const categoryIds = units.categories.map((c) => c.id);

  /* Known settings only, each checked; anything invalid gets its default. */
  function clean(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    return {
      cat: categoryIds.includes(s.cat) ? s.cat : DEFAULTS.cat,
      prec: PRECISIONS.includes(String(s.prec)) ? String(s.prec) : DEFAULTS.prec,
      decimal: DECIMALS.includes(s.decimal) ? s.decimal : DEFAULTS.decimal,
      style: STYLES.includes(s.style) ? s.style : DEFAULTS.style,
      fractions: s.fractions === true,
      mixed: s.mixed === true
    };
  }

  function parse(text) {
    try { return JSON.parse(text); } catch (e) { return null; }
  }

  function load(storage) {
    let text = null;
    try {
      const store = storage || localStorage;
      text = store.getItem(KEY);
      const old = store.getItem(OLD_KEY);
      if (old !== null) {
        if (text === null) {
          text = JSON.stringify(clean(parse(old)));
          store.setItem(KEY, text);
        }
        store.removeItem(OLD_KEY);
      }
    } catch (e) { /* storage blocked: use the defaults */ }
    return clean(parse(text));
  }

  function save(settings, storage) {
    try { (storage || localStorage).setItem(KEY, JSON.stringify(clean(settings))); } catch (e) { /* ignore */ }
  }

  return { KEY, OLD_KEY, DEFAULTS, load, save };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Settings;
