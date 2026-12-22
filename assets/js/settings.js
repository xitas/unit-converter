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
  const DEFAULTS = { cat: 'length', prec: '6', decimal: 'auto', style: 'auto', fractions: false, mixed: false, favorites: [], recent: [] };
  const MAX_RECENT = 10;
  const MAX_FAVORITES = 30;

  const units = typeof Units !== 'undefined' ? Units : require('./units.js');
  const categoryIds = units.categories.map((c) => c.id);

  /* A pair is { c, from, to }: a category id and two different unit ids in
     it. Returns a clean copy, or null when anything about it is wrong. */
  function cleanPair(p) {
    if (!p || typeof p !== 'object') return null;
    const category = units.categories.find((c) => c.id === p.c);
    if (!category || p.from === p.to) return null;
    const has = (id) => typeof id === 'string' && category.units.some((u) => u.id === id);
    return has(p.from) && has(p.to) ? { c: p.c, from: p.from, to: p.to } : null;
  }
  const sameKey = (a, b) => a.c === b.c && a.from === b.from && a.to === b.to;

  /* Valid pairs only, without repeats, at most `max`. */
  function cleanList(list, max) {
    const out = [];
    for (const p of Array.isArray(list) ? list : []) {
      const c = cleanPair(p);
      if (c && !out.some((x) => sameKey(x, c))) out.push(c);
      if (out.length >= max) break;
    }
    return out;
  }

  /* The recent list with this pair first (moved up if it was there). */
  function addRecent(list, pair) {
    const p = cleanPair(pair);
    if (!p) return cleanList(list, MAX_RECENT);
    return cleanList([p].concat(list || []), MAX_RECENT);
  }

  const isFavorite = (list, pair) => (list || []).some((x) => sameKey(x, pair));

  /* The favorites with this pair added at the end, or removed if there. */
  function toggleFavorite(list, pair) {
    const p = cleanPair(pair);
    const clean = cleanList(list, MAX_FAVORITES);
    if (!p) return clean;
    return isFavorite(clean, p) ? clean.filter((x) => !sameKey(x, p)) : cleanList(clean.concat([p]), MAX_FAVORITES);
  }

  /* Known settings only, each checked; anything invalid gets its default. */
  function clean(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    return {
      cat: categoryIds.includes(s.cat) ? s.cat : DEFAULTS.cat,
      prec: PRECISIONS.includes(String(s.prec)) ? String(s.prec) : DEFAULTS.prec,
      decimal: DECIMALS.includes(s.decimal) ? s.decimal : DEFAULTS.decimal,
      style: STYLES.includes(s.style) ? s.style : DEFAULTS.style,
      fractions: s.fractions === true,
      mixed: s.mixed === true,
      favorites: cleanList(s.favorites, MAX_FAVORITES),
      recent: cleanList(s.recent, MAX_RECENT)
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

  return { KEY, OLD_KEY, DEFAULTS, MAX_RECENT, load, save, addRecent, toggleFavorite, isFavorite };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Settings;
