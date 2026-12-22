/* Finding units by what people type: symbols, names, plurals and common
   spellings (metre, litre, lbs, kph…). Exposes one global, Search.
   No DOM, so it also loads in Node. Uses Units (loaded before it). */
var Search = (function () {
  'use strict';

  const units = typeof Units !== 'undefined' ? Units : require('./units.js');

  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();

  /* Every word that names a unit, the symbol first. */
  function wordsOf(u) {
    const base = u.name.replace(/\s*\(.*\)$/, ''); // "Gallon (US)" is also "Gallon"
    const list = [u.sym, u.name, base, base + 's', ...u.aliases];
    return Array.from(new Set(list.filter(Boolean)));
  }

  /* Per category: symbols with their exact case, every word in lower case
     (the first unit to claim a word keeps it), and all words, longest
     first, for matching inside longer text. */
  const indexes = new Map();
  function indexOf(category) {
    let idx = indexes.get(category);
    if (idx) return idx;
    idx = { exact: new Map(), loose: new Map(), keys: [] };
    for (const u of category.units) {
      if (!idx.exact.has(u.sym)) idx.exact.set(u.sym, u);
      for (const w of wordsOf(u)) {
        const k = norm(w);
        if (!idx.loose.has(k)) { idx.loose.set(k, u); idx.keys.push(k); }
      }
    }
    // A word that matches a symbol exactly beats a looser match.
    idx.keys.sort((a, b) => b.length - a.length);
    indexes.set(category, idx);
    return idx;
  }

  /* The unit a word names in a category, or null. */
  function lookup(word, category) {
    const idx = indexOf(category);
    return idx.exact.get(word.trim()) || idx.loose.get(norm(word)) || null;
  }

  /* Every { category, unit } a word names, in category order. */
  function lookupAll(word) {
    const out = [];
    for (const c of units.categories) {
      const u = lookup(word, c);
      if (u) out.push({ category: c, unit: u });
    }
    return out;
  }

  /* The longest unit word at text[pos…] in a category, followed by
     something that isn't a letter. Returns { unit, length } or null. */
  function matchAt(text, pos, category) {
    const idx = indexOf(category);
    const rest = text.slice(pos);
    const lower = rest.toLowerCase();
    for (const k of idx.keys) {
      if (!lower.startsWith(k)) continue;
      const after = rest.charAt(k.length);
      if (after && /[\p{L}]/u.test(after) && /[\p{L}]$/u.test(k)) continue;
      // Prefer the exact-case symbol when two units share a lower-case word.
      const exact = idx.exact.get(rest.slice(0, k.length));
      return { unit: exact || idx.loose.get(k), length: k.length };
    }
    return null;
  }

  function distance(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const cur = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = cur;
      }
    }
    return row[b.length];
  }

  /* The symbol of the unit whose name is closest to a mistyped word in a
     category (at most 1 edit for short words, 2 for longer), or null. */
  function suggest(word, category) {
    const w = norm(word);
    const limit = w.length <= 4 ? 1 : 2;
    let best = null;
    for (const u of category.units) {
      wordsOf(u).forEach((candidate, i) => {
        const d = distance(w, norm(candidate));
        // Ties go to the symbol (i = 0), then to the earlier unit.
        if (d <= limit && (!best || d < best.d || (d === best.d && i === 0 && best.i !== 0))) best = { d, i, sym: u.sym };
      });
    }
    return best ? best.sym : null;
  }

  /* Units in every category matching a query, best first: an exact symbol,
     then an exact word, then words starting with it, then containing it. */
  function find(query, limit) {
    const q = norm(query);
    if (!q) return [];
    const out = [];
    units.categories.forEach((c, ci) => {
      c.units.forEach((u, ui) => {
        let score = 0;
        if (u.sym === query.trim()) score = 100;
        for (const w of wordsOf(u)) {
          const k = norm(w);
          if (k === q) score = Math.max(score, 90);
          else if (k.startsWith(q)) score = Math.max(score, 70 - Math.min(20, k.length - q.length));
          else if (k.includes(q)) score = Math.max(score, 40);
        }
        if (score > 0) out.push({ category: c, unit: u, score, order: ci * 1000 + ui });
      });
    });
    out.sort((a, b) => b.score - a.score || a.order - b.order);
    return out.slice(0, limit || 8).map(({ category, unit }) => ({ category, unit }));
  }

  return { lookup, lookupAll, matchAt, suggest, find, wordsOf };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Search;
