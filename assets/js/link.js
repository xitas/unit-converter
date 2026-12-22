/* Share links: a conversion in the address hash, such as
   #c=length&from=km&to=mi&v=5. Exposes one global, Link. No DOM, so it
   also loads in Node. Uses Fraction and Units (loaded before it).

   The value is exact: a decimal when it has one (5, 0.25), otherwise a
   fraction (1/3). Everything read from a link is checked, and anything
   invalid is ignored with a short note. */
var Link = (function () {
  'use strict';

  const F = typeof Fraction !== 'undefined' ? Fraction : require('./fraction.js');
  const units = typeof Units !== 'undefined' ? Units : require('./units.js');

  const MAX_LENGTH = 300;
  const NUMBER = /^-?(?:\d{1,60}(?:\.\d{1,60})?|\.\d{1,60})(?:e[+-]?\d{1,4})?$/i;
  const FRACTION = /^-?\d{1,60}\/\d{1,60}$/;
  const KEYS = ['c', 'from', 'to', 'v'];

  /* The exact value as short text: a terminating decimal if there is one,
     else n/d. */
  function valueText(v) {
    let d = v.d;
    let twos = 0;
    let fives = 0;
    while (d % BigInt(2) === BigInt(0)) { d /= BigInt(2); twos++; }
    while (d % BigInt(5) === BigInt(0)) { d /= BigInt(5); fives++; }
    if (d !== BigInt(1)) return v.toString();
    const places = Math.max(twos, fives);
    const scaled = v.mul(F(BigInt(10) ** BigInt(places)));
    const neg = scaled.n < BigInt(0);
    const digits = String(neg ? -scaled.n : scaled.n).padStart(places + 1, '0');
    const int = digits.slice(0, digits.length - places);
    const frac = digits.slice(digits.length - places).replace(/0+$/, '');
    return (neg ? '-' : '') + int + (frac ? '.' + frac : '');
  }

  /* The hash for a conversion (without the leading #). */
  function make(state) {
    const parts = ['c=' + encodeURIComponent(state.category.id), 'from=' + encodeURIComponent(state.from.id),
      'to=' + encodeURIComponent(state.to.id)];
    if (state.value) parts.push('v=' + encodeURIComponent(valueText(state.value)));
    return parts.join('&');
  }

  /* Reads a hash (with or without the #). Returns { category, from, to,
     value, ignored } with whatever is valid; ignored lists what was not.
     An empty hash gives null. */
  function parse(hash) {
    const text = String(hash || '').replace(/^#/, '');
    if (!text) return null;
    const out = { category: null, from: null, to: null, value: null, ignored: [] };
    if (text.length > MAX_LENGTH) { out.ignored.push('the link is too long'); return out; }
    const fields = {};
    for (const part of text.split('&')) {
      const eq = part.indexOf('=');
      let key;
      let val;
      try {
        key = decodeURIComponent(eq < 0 ? part : part.slice(0, eq));
        val = eq < 0 ? '' : decodeURIComponent(part.slice(eq + 1));
      } catch (e) {
        out.ignored.push('a damaged part');
        continue;
      }
      if (!KEYS.includes(key)) { if (key) out.ignored.push('“' + key.slice(0, 20) + '”'); continue; }
      if (key in fields) { out.ignored.push('a second “' + key + '”'); continue; }
      fields[key] = val;
    }
    const short = (s) => '“' + String(s).slice(0, 20) + '”';
    if (fields.c !== undefined) {
      out.category = units.categories.find((c) => c.id === fields.c) || null;
      if (!out.category) out.ignored.push('the category ' + short(fields.c));
    }
    for (const side of ['from', 'to']) {
      if (fields[side] === undefined) continue;
      const unit = out.category && out.category.units.find((u) => u.id === fields[side]);
      if (unit) out[side] = unit;
      else out.ignored.push('the unit ' + short(fields[side]));
    }
    if (out.from && out.from === out.to) { out.ignored.push('the same unit twice'); out.to = null; }
    if (fields.v !== undefined) {
      const v = fields.v.trim();
      if (NUMBER.test(v) || FRACTION.test(v)) {
        try { out.value = F.parse(v); } catch (e) { out.value = null; }
      }
      if (!out.value) out.ignored.push('the value ' + short(v));
    }
    return out;
  }

  /* A short note about what a link had that was ignored, or ''. */
  function note(parsed) {
    if (!parsed || !parsed.ignored.length) return '';
    return 'Part of the link was ignored: ' + parsed.ignored.join(', ') + '.';
  }

  return { make, parse, note, valueText };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Link;
