/* The page UI: reads and writes the DOM, nothing else.
   Uses Theme, Fraction, Units, Convert, NumberText, Search, Expression and
   Settings, which load before it. Values are exact Fractions; rounding is only for display.
   Exposes one global, App. */
var App = (function () {
  'use strict';

  const CATEGORIES = Units.categories;
  const convert = Convert.convert;
  const fmt = NumberText.format;

  /* ---------- Elements and state ---------- */
  const $ = (id) => document.getElementById(id);
  const catsEl = $('categories');
  const catsWrap = $('catsWrap');
  const fromVal = $('fromValue');
  const toVal = $('toValue');
  const fromSel = $('fromUnit');
  const toSel = $('toUnit');
  const swapBtn = $('swap');
  const formulaEl = $('formula');
  const resultsEl = $('results');
  const resultsTitle = $('resultsTitle');
  const precSel = $('precision');
  const decimalSel = $('decimal');
  const styleSel = $('style');
  const fractionsBox = $('fractions');
  const mixedBox = $('mixed');
  const favoriteBtn = $('favorite');
  const favRow = $('favRow');
  const favList = $('favList');
  const recentRow = $('recentRow');
  const recentList = $('recentList');
  const extraEl = $('toExtra');
  const copyBtn = $('copy');
  const copyLinkBtn = $('copyLink');
  const linkNote = $('linkNote');
  const errorEl = { from: $('fromError'), to: $('toError') };
  const infoBtn = { from: $('fromInfo'), to: $('toInfo') };
  const noteEl = { from: $('fromNote'), to: $('toNote') };

  let cat = CATEGORIES[0];
  let favorites = [];
  let recent = [];
  let lastPair = null;   // the pair shown last, to notice when it changes
  let started = false;   // pairs shown while starting up aren't "used"
  let passing = false;   // a category's default pair on the way to another pair

  /* The source of truth: the box typed in last, the exact number in it
     and the text as typed (null when the text is only a display of the
     number). Everything else is computed from it at full precision;
     rounding is only for display. */
  let source = { side: 'from', text: fromVal.value, value: null, error: null };

  const digits = () => Number(precSel.value);

  /* The decimal separator, '.' or ','. Auto follows the browser's language. */
  const browserDecimal = NumberText.decimalFor(navigator.languages && navigator.languages[0] || navigator.language);
  const decimal = () => (decimalSel.value === 'comma' ? ',' : decimalSel.value === 'period' ? '.' : browserDecimal);
  const show = (n) => fmt(n, digits(), decimal(), styleSel.value);
  const unitById = (id) => cat.units.find((u) => u.id === id);
  /* "Mile (mi)", or "Mile per gallon (US) – mpg (US)" when the symbol has
     brackets of its own. */
  const label = (u) => (u.sym.includes('(') ? u.name + ' \u2013 ' + u.sym : u.name + ' (' + u.sym + ')');
  const units = () => ({ from: unitById(fromSel.value), to: unitById(toSel.value) });
  const other = (side) => (side === 'from' ? 'to' : 'from');
  const box = (side) => (side === 'from' ? fromVal : toVal);

  /* Exact conversion; the same unit returns the value untouched. */
  const exact = (v, a, b) => (a === b ? v : convert(v, a, b));

  /* Sets the source from text typed in a box. */
  /* Math and mixed units are read in the box's unit, so the text is read
     again whenever that unit changes (see update). */
  function typed(side, text) {
    const unit = unitById(box(side) === fromVal ? fromSel.value : toSel.value);
    const r = Expression.read(text, { decimal: decimal(), category: cat, unit });
    source = { side, text, value: r.value !== undefined ? r.value : null, error: r.error ? r : null, note: r.note || null };
  }

  /* Why the source can't be converted, or null. Checked on every update,
     since changing a unit can make a typed value impossible. */
  function problem() {
    if (source.error) return source.error.error;
    const u = units();
    const s = u[source.side];
    const o = u[other(source.side)];
    if (source.value === null) return null;
    const negative = Convert.negativeProblem(source.value, cat);
    if (negative) return negative;
    if (Convert.belowAbsoluteZero(source.value, s)) {
      const zero = (s.zero.sign() < 0 ? '\u2212' : '') + fmt(s.zero.abs(), 10, decimal());
      return 'Below absolute zero (' + zero + ' ' + s.sym + ')';
    }
    if (exact(source.value, s, o) === null) {
      // Zero into or out of a reciprocal unit, such as L/100 km.
      return show(source.value) + ' ' + s.sym + ' can\u2019t be converted to ' + o.sym + ': it would be infinite.';
    }
    return null;
  }

  /* The exact values of both boxes, or null. */
  function values() {
    const u = units();
    const v = source.value;
    if (v === null || problem() !== null) return { from: null, to: null };
    const s = u[source.side];
    const o = u[other(source.side)];
    return source.side === 'from' ? { from: v, to: exact(v, s, o) } : { from: exact(v, s, o), to: v };
  }

  /* ---------- Saved settings (optional) ---------- */
  const load = () => Settings.load();
  const save = () => Settings.save({
    cat: cat.id, prec: precSel.value, decimal: decimalSel.value, style: styleSel.value,
    fractions: fractionsBox.checked, mixed: mixedBox.checked, favorites, recent
  });

  /* ---------- Rendering ---------- */
  function renderCategories() {
    catsEl.innerHTML = '';
    CATEGORIES.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c.label;
      b.setAttribute('aria-pressed', String(c === cat));
      b.addEventListener('click', () => setCategory(c));
      catsEl.appendChild(b);
    });
    // In the scrolling row on phones, keep the chosen chip in view.
    const chosen = catsEl.querySelector('[aria-pressed="true"]');
    if (catsEl.scrollWidth > catsEl.clientWidth) {
      catsEl.scrollLeft = Math.max(0, chosen.offsetLeft - catsEl.offsetLeft - (catsEl.clientWidth - chosen.offsetWidth) / 2);
    }
    updateFades();
  }

  /* Fade the edge of the chip row where more chips are hidden. */
  function updateFades() {
    const end = catsEl.scrollWidth - catsEl.clientWidth;
    catsWrap.classList.toggle('more-left', catsEl.scrollLeft > 1);
    catsWrap.classList.toggle('more-right', end > 1 && catsEl.scrollLeft < end - 1);
  }

  function fillSelects() {
    const options = cat.units.map((u) => {
      const o = document.createElement('option');
      o.value = u.id;
      o.textContent = label(u);
      return o;
    });
    [fromSel, toSel].forEach((sel) => {
      sel.innerHTML = '';
      options.forEach((o) => sel.appendChild(o.cloneNode(true)));
    });
    fromSel.value = cat.from;
    toSel.value = cat.to;
  }

  /* Writes text into a box only when it changes, so the caret stays put. */
  function put(input, text) {
    if (input.value !== text) input.value = text;
  }

  function renderResults(u, vals) {
    const s = u[source.side];
    resultsTitle.textContent = vals.from === null ? 'In every unit' : show(vals.from) + ' ' + u.from.sym + ' in every unit';
    resultsEl.innerHTML = '';
    cat.units.forEach((unit) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      if (unit === u.to) btn.className = 'is-to';
      else if (unit === u.from) btn.className = 'is-from';
      btn.innerHTML = '<span class="name"></span><span class="tag"></span><span class="num"></span><span class="sym"></span>';
      btn.querySelector('.name').textContent = unit.name;
      btn.querySelector('.tag').textContent = unit === u.to ? 'To' : unit === u.from ? 'From' : '';
      const value = vals.from === null ? null : exact(source.value, s, unit);
      btn.querySelector('.num').textContent = value === null ? '—' : show(value);
      btn.querySelector('.sym').textContent = unit.sym;
      btn.addEventListener('click', () => useToUnit(unit));
      li.appendChild(btn);
      resultsEl.appendChild(li);
    });
  }

  function update() {
    if (source.text !== null) typed(source.side, source.text);
    const u = units();
    const vals = values();
    const side = source.side;
    const o = other(side);

    put(box(side), source.text !== null ? source.text : show(source.value));
    put(box(o), vals[o] === null ? '' : show(vals[o]));

    const why = problem();
    box(side).setAttribute('aria-invalid', String(why !== null));
    box(o).setAttribute('aria-invalid', 'false');
    // Under the box typed in: why it can't be read, or how it was read.
    const note = !why && source.note && source.value !== null ? 'Read as ' + show(source.value) + ' ' + u[side].sym : '';
    errorEl[side].textContent = why || note;
    errorEl[side].classList.toggle('is-note', !why && note !== '');
    errorEl[o].textContent = '';
    errorEl[o].classList.remove('is-note');

    formulaEl.textContent = formula(u.from, u.to);
    formulaEl.hidden = why !== null;
    copyBtn.disabled = vals.to === null;
    extraEl.textContent = extra(u.to, vals.to);
    renderInfo(u);
    renderResults(u, vals);
    notePair(u);
  }

  /* ---------- Favorites and recent pairs ---------- */
  const pairOf = (u) => ({ c: cat.id, from: u.from.id, to: u.to.id });

  /* Called on every update: a newly shown pair goes to the top of Recent. */
  function notePair(u) {
    const pair = pairOf(u);
    const changed = !lastPair || lastPair.c !== pair.c || lastPair.from !== pair.from || lastPair.to !== pair.to;
    lastPair = pair;
    if (changed && started && !passing) {
      recent = Settings.addRecent(recent, pair);
      save();
    }
    renderPairs();
  }

  function renderPairs() {
    const current = lastPair;
    const fav = current && Settings.isFavorite(favorites, current);
    favoriteBtn.setAttribute('aria-pressed', String(!!fav));
    favoriteBtn.querySelector('.star').textContent = fav ? '\u2605' : '\u2606';
    if (current) {
      const c = CATEGORIES.find((x) => x.id === current.c);
      const f = c.units.find((x) => x.id === current.from);
      const t = c.units.find((x) => x.id === current.to);
      favoriteBtn.setAttribute('aria-label', (fav ? 'Remove ' : 'Save ') + f.name + ' to ' + t.name + (fav ? ' from favorites' : ' as a favorite'));
    }
    fillPairs(favList, favRow, favorites);
    fillPairs(recentList, recentRow, recent);
  }

  function fillPairs(list, row, pairs) {
    list.innerHTML = '';
    for (const p of pairs) {
      const c = CATEGORIES.find((x) => x.id === p.c);
      const f = c.units.find((x) => x.id === p.from);
      const t = c.units.find((x) => x.id === p.to);
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = f.sym + ' \u2192 ' + t.sym;
      b.setAttribute('aria-label', c.label + ': ' + f.name + ' to ' + t.name);
      b.addEventListener('click', () => usePair(p));
      li.appendChild(b);
      list.appendChild(li);
    }
    row.hidden = pairs.length === 0;
  }

  /* Switches category without noting its default pair as used. */
  function switchTo(c) {
    if (c === cat) return;
    passing = true;
    setCategory(c);
    passing = false;
    lastPair = null; // so the pair set next counts, even if it is the default
  }

  function usePair(p) {
    switchTo(CATEGORIES.find((x) => x.id === p.c));
    fromSel.value = p.from;
    toSel.value = p.to;
    update();
  }

  /* The result again, when switched on: as the nearest fraction for units
     people measure in fractions ("≈ 3 3/16 in, off by 0.0002"), and in
     mixed units ("= 5 ft 3 in"). One line each. */
  function extra(unit, value) {
    if (value === null) return '';
    const lines = [];
    if (fractionsBox.checked && unit.fractions) lines.push(NumberText.fractionNote(value, unit.sym, decimal()));
    const chain = mixedBoxChain(unit);
    if (chain) {
      // The last part is rounded as the page rounds everything else.
      const r = Convert.split(value, unit, chain, (v) => NumberText.parse(show(v), decimal()));
      const parts = r.parts.slice(r.parts.findIndex((p, i) => !p.value.isZero() || i === r.parts.length - 1));
      const text = parts.map((p) => show(p.value) + ' ' + p.unit.sym).join(' ');
      lines.push((r.exact ? '= ' : '\u2248 ') + (r.negative ? '-' : '') + text);
    }
    return lines.join('\n');
  }
  const mixedBoxChain = (unit) => (mixedBox.checked ? Convert.mixedChain(cat, unit) : null);

  /* The note behind the ⓘ button: "1 ft = 0.3048 m exactly. Source: …". */
  function sourceText(unit) {
    const s = unit.source;
    const exactly = s.exact && /^1 /.test(s.def) ? ' exactly' : '';
    return s.def + exactly + '.' + (s.note ? ' ' + s.note : '') + ' Source: ' + s.ref + '.';
  }

  function renderInfo(u) {
    ['from', 'to'].forEach((side) => {
      infoBtn[side].setAttribute('aria-label', 'About ' + label(u[side]));
      noteEl[side].textContent = sourceText(u[side]);
    });
  }

  function toggleInfo(side, open) {
    infoBtn[side].setAttribute('aria-expanded', String(open));
    noteEl[side].hidden = !open;
  }

  /* "1 km = 0.621371 mi", or the real formula for scales with different
     zero points, such as "°F = °C × 9/5 + 32". */
  function formula(a, b) {
    if (cat.formulas) {
      const f = a === b ? a.sym + ' = ' + b.sym : cat.formulas[a.id + '>' + b.id];
      return decimal() === ',' ? f.replace(/(\d)\.(\d)/g, '$1,$2') : f;
    }
    const one = convert(Fraction(1), a, b);
    // Reciprocal pairs, such as mpg and L/100 km: b = k ÷ a.
    if (a !== b && (a.reciprocal || b.reciprocal)) return b.sym + ' = ' + show(one) + ' \u00F7 ' + a.sym;
    return '1 ' + a.sym + ' = ' + show(one) + ' ' + b.sym;
  }

  /* A unit clicked in the list becomes the To unit; the quantity stays. */
  function useToUnit(unit) {
    const u = units();
    if (source.side === 'to' && unit !== u.to && source.value !== null) {
      source = { side: 'to', text: null, value: exact(source.value, u.to, unit), error: null };
    }
    toSel.value = unit.id;
    update();
  }

  function setCategory(c) {
    // Carry the From number over, at full precision. Typed units (5 ft
    // 3 in) mean nothing in another category, so their number goes over,
    // not the text.
    const from = values().from;
    if (source.side === 'to' || (source.note === 'units' && from !== null)) {
      source = from === null ? { side: 'from', text: '', value: null, error: null } : { side: 'from', text: null, value: from, error: null };
    }
    cat = c;
    renderCategories();
    fillSelects();
    update();
    save();
  }

  /* ---------- Events ---------- */
  catsEl.addEventListener('scroll', updateFades, { passive: true });
  window.addEventListener('resize', updateFades);
  fromVal.addEventListener('input', () => { typed('from', fromVal.value); update(); });
  toVal.addEventListener('input', () => { typed('to', toVal.value); update(); });
  fromSel.addEventListener('change', update);
  toSel.addEventListener('change', update);
  precSel.addEventListener('change', () => { update(); save(); });
  styleSel.addEventListener('change', () => { update(); save(); });
  fractionsBox.addEventListener('change', () => { update(); save(); });
  mixedBox.addEventListener('change', () => { update(); save(); });
  // Typed text is read again with the new separator.
  decimalSel.addEventListener('change', () => {
    if (source.text !== null) typed(source.side, source.text);
    update();
    save();
  });

  // The ⓘ buttons open and close their note; Escape closes it.
  ['from', 'to'].forEach((side) => {
    infoBtn[side].addEventListener('click', () => toggleInfo(side, noteEl[side].hidden));
    infoBtn[side].addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !noteEl[side].hidden) { toggleInfo(side, false); e.stopPropagation(); }
    });
  });

  // Swap the units; each value moves with its unit, unchanged.
  swapBtn.addEventListener('click', () => {
    const f = fromSel.value;
    fromSel.value = toSel.value;
    toSel.value = f;
    source = Object.assign({}, source, { side: other(source.side) });
    update();
  });

  // One timer per button for its label, restarted by each click, so every
  // click gets the full message.
  const labelTimers = new Map();
  function flashLabel(btn, text, rest, ms) {
    clearTimeout(labelTimers.get(btn));
    btn.textContent = text;
    labelTimers.set(btn, setTimeout(() => { btn.textContent = rest; }, ms));
  }
  const copyLabel = (text, ms) => flashLabel(copyBtn, text, 'Copy result', ms);

  copyBtn.addEventListener('click', () => {
    const text = toVal.value + ' ' + unitById(toSel.value).sym;
    const done = () => copyLabel('Copied', 1500);
    const fallback = () => {
      toVal.focus();
      toVal.select();
      copyLabel('Press Ctrl/Cmd + C', 2500);
    };
    try {
      navigator.clipboard.writeText(text).then(done, fallback);
    } catch (e) { fallback(); }
  });

  /* ---------- Search ----------
     A combobox with a grid popup (WAI-ARIA): each result is a row of
     cells, the unit, From and To. Up and Down move between rows, Left and
     Right between cells; Enter uses the active cell (the unit or From sets
     the From unit, To the To unit); Escape closes, then clears. */
  const searchEl = $('search');
  const searchList = $('searchList');
  let found = [];   // [{ kind: 'quick' | 'unit' | 'error', … }]
  let active = { row: -1, col: 0 };
  const CELLS = { quick: 1, unit: 3, error: 1 };

  function cellId(row, col) { return 'search-' + row + '-' + col; }

  function renderSearch() {
    const text = searchEl.value;
    found = [];
    const q = Expression.quick(text, { decimal: decimal() });
    if (q && q.error) found.push({ kind: 'error', label: q.error });
    else if (q) found.push({ kind: 'quick', q, label: q.left + ' = ' + show(q.result) + ' ' + q.to.sym });
    for (const r of Search.find(text)) {
      found.push({ kind: 'unit', category: r.category, unit: r.unit, label: label(r.unit), where: r.category.label });
    }
    active = { row: found.findIndex((f) => f.kind !== 'error'), col: 0 };
    searchList.innerHTML = '';
    found.forEach((f, i) => {
      const tr = document.createElement('div');
      tr.setAttribute('role', 'row');
      tr.className = 'search-row ' + f.kind;
      const main = document.createElement('div');
      main.setAttribute('role', 'gridcell');
      main.id = cellId(i, 0);
      main.className = 'search-main';
      main.textContent = f.label;
      if (f.where) {
        const where = document.createElement('span');
        where.className = 'where';
        where.textContent = f.where;
        main.appendChild(document.createTextNode(' '));
        main.appendChild(where);
      }
      if (f.kind === 'error') main.setAttribute('aria-disabled', 'true');
      else main.addEventListener('click', () => choose(i, 'from'));
      tr.appendChild(main);
      if (f.kind === 'unit') {
        ['from', 'to'].forEach((side, k) => {
          const cell = document.createElement('div');
          cell.setAttribute('role', 'gridcell');
          cell.id = cellId(i, k + 1);
          cell.className = 'search-side';
          cell.textContent = side === 'from' ? 'From' : 'To';
          cell.setAttribute('aria-label', (side === 'from' ? 'Use as From: ' : 'Use as To: ') + f.unit.name);
          cell.addEventListener('click', () => choose(i, side));
          tr.appendChild(cell);
        });
      }
      // Keep focus in the box while choosing with the mouse.
      tr.addEventListener('mousedown', (e) => e.preventDefault());
      searchList.appendChild(tr);
    });
    const open = found.length > 0;
    searchList.hidden = !open;
    searchEl.setAttribute('aria-expanded', String(open));
    markActive();
  }

  function markActive() {
    searchList.querySelectorAll('.active').forEach((el) => el.classList.remove('active'));
    searchList.querySelectorAll('[aria-selected]').forEach((el) => el.removeAttribute('aria-selected'));
    const cell = active.row >= 0 ? $(cellId(active.row, active.col)) : null;
    if (cell) {
      cell.classList.add('active');
      cell.setAttribute('aria-selected', 'true');
      cell.parentNode.classList.add('active');
      searchEl.setAttribute('aria-activedescendant', cell.id);
      cell.scrollIntoView({ block: 'nearest' });
    } else searchEl.removeAttribute('aria-activedescendant');
  }

  function closeSearch() {
    found = [];
    active = { row: -1, col: 0 };
    searchList.hidden = true;
    searchList.innerHTML = '';
    searchEl.setAttribute('aria-expanded', 'false');
    searchEl.removeAttribute('aria-activedescendant');
  }

  /* A quick conversion sets both units and the From text; a unit becomes
     the From or To unit, in its category. */
  function choose(i, side) {
    const f = found[i];
    if (!f || f.kind === 'error') return;
    if (f.kind === 'quick') {
      switchTo(f.q.category);
      fromSel.value = f.q.from.id;
      toSel.value = f.q.to.id;
      typed('from', f.q.left);
      update();
      searchEl.value = '';
      closeSearch();
      return;
    }
    switchTo(f.category);
    const [mine, theirs] = side === 'to' ? [toSel, fromSel] : [fromSel, toSel];
    mine.value = f.unit.id;
    if (theirs.value === f.unit.id) theirs.value = cat.to !== f.unit.id ? cat.to : cat.from;
    update();
    searchEl.value = '';
    closeSearch();
    (side === 'to' ? toVal : fromVal).focus();
  }

  searchEl.addEventListener('input', renderSearch);
  searchEl.addEventListener('keydown', (e) => {
    const rows = found.map((f, i) => (f.kind === 'error' ? -1 : i)).filter((i) => i >= 0);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!found.length) { renderSearch(); return; }
      e.preventDefault();
      if (!rows.length) return;
      const at = rows.indexOf(active.row);
      const next = e.key === 'ArrowDown' ? (at + 1) % rows.length : (at - 1 + rows.length) % rows.length;
      active = { row: rows[next], col: Math.min(active.col, CELLS[found[rows[next]].kind] - 1) };
      markActive();
    } else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && active.row >= 0) {
      const cells = CELLS[found[active.row].kind];
      if (cells === 1) return; // the caret moves in the text, as usual
      e.preventDefault();
      active.col = (active.col + (e.key === 'ArrowRight' ? 1 : cells - 1)) % cells;
      markActive();
    } else if (e.key === 'Enter') {
      if (active.row >= 0) { e.preventDefault(); choose(active.row, active.col === 2 ? 'to' : 'from'); }
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      if (found.length) closeSearch(); else searchEl.value = '';
    }
  });
  searchEl.addEventListener('blur', closeSearch);

  favoriteBtn.addEventListener('click', () => {
    favorites = Settings.toggleFavorite(favorites, lastPair);
    save();
    renderPairs();
  });
  /* Clear empties a list at once; a short message offers Undo for 10 s,
     instead of asking first. */
  const undoBar = $('undoBar');
  const undoText = $('undoText');
  const undoBtn = $('undo');
  let undoAction = null;
  let undoTimer = null;

  function hideUndo() {
    clearTimeout(undoTimer);
    undoAction = null;
    undoBar.hidden = true;
    undoText.textContent = '';
  }

  function clearPairs(which) {
    const before = which === 'favorites' ? favorites : recent;
    if (!before.length) return;
    if (which === 'favorites') favorites = []; else recent = [];
    save();
    renderPairs();
    undoAction = () => {
      if (which === 'favorites') favorites = before; else recent = before;
      save();
      renderPairs();
      $(which === 'favorites' ? 'clearFavorites' : 'clearRecent').focus();
    };
    undoBar.hidden = false;
    undoText.textContent = (which === 'favorites' ? 'Favorites' : 'Recent pairs') + ' cleared.';
    clearTimeout(undoTimer);
    undoTimer = setTimeout(hideUndo, 10000);
    // The row with the Clear button is gone: focus goes to Undo.
    undoBtn.focus();
  }

  $('clearFavorites').addEventListener('click', () => clearPairs('favorites'));
  $('clearRecent').addEventListener('click', () => clearPairs('recent'));
  undoBtn.addEventListener('click', () => {
    const act = undoAction;
    hideUndo();
    if (act) act();
  });

  /* ---------- Share links ---------- */
  /* Only this button makes a link; typing never changes the address. */
  copyLinkBtn.addEventListener('click', () => {
    const u = units();
    const hash = Link.make({ category: cat, from: u.from, to: u.to, value: values().from });
    const url = location.href.split('#')[0] + '#' + hash;
    const done = () => { linkNote.textContent = ''; flashLabel(copyLinkBtn, 'Link copied', 'Copy link', 1500); };
    const fallback = () => { linkNote.textContent = 'Copy this link: ' + url; };
    try {
      navigator.clipboard.writeText(url).then(done, fallback);
    } catch (e) { fallback(); }
  });

  /* Opens the conversion in the address hash, if any. */
  function openLink() {
    const link = Link.parse(location.hash);
    if (!link) return;
    linkNote.textContent = Link.note(link);
    if (link.category && link.category !== cat) {
      passing = true;
      setCategory(link.category);
      passing = false;
    }
    if (link.from) fromSel.value = link.from.id;
    if (link.to) toSel.value = link.to.id;
    if (fromSel.value === toSel.value) toSel.value = cat.to !== fromSel.value ? cat.to : cat.from;
    if (link.value) source = { side: 'from', text: null, value: link.value, error: null, note: null };
    update();
  }
  window.addEventListener('hashchange', openLink);

  /* ---------- Offline use (the service worker, sw.js) ----------
     Over https or on localhost only. Opened from disk (file://) nothing
     happens, quietly, and the page works as before. */
  // Reading navigator.serviceWorker can throw where storage is blocked
  // (Firefox), so only `in` here.
  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  let worker = null;
  function registerWorker() {
    if (!Pwa.canUseServiceWorker(location, swSupported)) return;
    try {
      worker = navigator.serviceWorker;
    } catch (e) {
      return;
    }
    // Relative, so on GitHub Pages it is /unit-converter/sw.js with the
    // scope /unit-converter/.
    worker.register('sw.js', { scope: './' }).then((reg) => {
      // A new version waits; it's offered only when this page already runs
      // on an older one (not on the first visit).
      const offer = (w) => { if (w && worker.controller) showUpdate(w); };
      offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); });
      });
      // Look for a new version now and then, and when the page comes back.
      const check = () => reg.update().catch(() => {});
      setInterval(check, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    }).catch(() => { /* no offline use; everything else works */ });
    worker.addEventListener('controllerchange', () => {
      if (reloading) location.reload();
    });
  }

  /* ---------- Install app ----------
     Shown where the browser offers installing, hidden once installed. On
     iPhone and iPad (no offer there) it says how: Share, Add to Home Screen. */
  const installBtn = $('installApp');
  const installNote = $('installNote');
  let installPrompt = null;
  const overHttp = () => /^https?:$/.test(location.protocol);
  const isInstalled = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const isIOS = () => Pwa.isIOS(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);

  function syncInstall() {
    const wasFocused = document.activeElement === installBtn;
    installBtn.hidden = !overHttp() || isInstalled() || !(installPrompt || isIOS());
    // Focus doesn't vanish with the button.
    if (wasFocused && installBtn.hidden) themeButtons[0].focus();
  }

  installBtn.addEventListener('click', async () => {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null; // each offer can be used once
      try {
        prompt.prompt();
        await prompt.userChoice;
      } catch (e) { /* closed */ }
      syncInstall();
      return;
    }
    if (isIOS()) installNote.textContent = Pwa.IOS_TIP;
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // the page's own button instead of the browser's banner
    installPrompt = e;
    syncInstall();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    syncInstall();
    installNote.textContent = 'Unit Converter is installed.';
  });

  /* The Search units shortcut (?action=search): focus the search box, and
     drop the query, so reloading doesn't do it again. */
  function startupAction() {
    if (Pwa.launchAction(location.href) !== 'search') return;
    try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) { /* not allowed here */ }
    searchEl.focus();
  }

  /* ---------- Updates: "A new version is available." ----------
     Never reloads by itself. Reload keeps the conversion: it goes into the
     address hash, as Copy link makes it, and comes back like a share link. */
  const updateBar = $('updateBar');
  const updateText = $('updateText');
  let waitingWorker = null;
  let reloading = false;
  let focusBeforeUpdate = null;

  function showUpdate(w) {
    waitingWorker = w;
    updateBar.hidden = false;
    // Set after showing, so screen readers announce it.
    updateText.textContent = 'A new version is available.';
  }

  function hideUpdate() {
    updateBar.hidden = true;
    updateText.textContent = '';
    if (focusBeforeUpdate && focusBeforeUpdate.isConnected) focusBeforeUpdate.focus();
  }

  function reloadForUpdate() {
    $('updateReload').disabled = true;
    const u = units();
    const hash = Link.make({ category: cat, from: u.from, to: u.to, value: values().from });
    try { history.replaceState(history.state, '', '#' + hash); } catch (e) { /* not allowed here */ }
    if (!waitingWorker) { location.reload(); return; }
    reloading = true;
    // The new version takes over; controllerchange then reloads the page.
    waitingWorker.postMessage({ type: 'skip-waiting' });
  }

  document.addEventListener('focusin', (e) => { if (!updateBar.contains(e.target)) focusBeforeUpdate = e.target; });
  $('updateReload').addEventListener('click', reloadForUpdate);
  $('updateLater').addEventListener('click', hideUpdate);

  /* ---------- Theme switch (Theme comes from the inline script) ---------- */
  const themeEl = $('theme');
  const themeButtons = Array.from(themeEl.querySelectorAll('button[data-choice]'));
  function renderTheme(choice) {
    themeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.choice === choice)));
  }
  themeButtons.forEach((b) => b.addEventListener('click', () => Theme.set(b.dataset.choice)));
  Theme.onChange(renderTheme);
  renderTheme(Theme.get());
  // Escape hides the tooltips until the pointer or focus leaves.
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') themeEl.classList.add('tips-off'); });
  themeEl.addEventListener('pointerleave', () => themeEl.classList.remove('tips-off'));
  themeEl.addEventListener('focusout', () => themeEl.classList.remove('tips-off'));

  /* ---------- Start ---------- */
  // Settings.load checks every value, so they can be used as they are.
  const saved = load();
  precSel.value = saved.prec;
  decimalSel.value = saved.decimal;
  styleSel.value = saved.style;
  fractionsBox.checked = saved.fractions;
  mixedBox.checked = saved.mixed;
  favorites = saved.favorites;
  recent = saved.recent;
  decimalSel.options[0].textContent = 'Auto (' + (browserDecimal === ',' ? 'comma' : 'period') + ')';
  cat = CATEGORIES.find((c) => c.id === saved.cat);
  renderCategories();
  fillSelects();
  typed('from', fromVal.value);
  update();
  openLink();
  started = true;
  syncInstall();
  startupAction();
  registerWorker();
  document.documentElement.setAttribute('data-ready', '');

  /* update redraws the page; values gives the exact numbers behind both
     boxes as fraction text such as '1/10' (for tests and debugging). */
  return {
    update,
    values: () => {
      const v = values();
      return { from: v.from === null ? null : String(v.from), to: v.to === null ? null : String(v.to) };
    }
  };
})();
