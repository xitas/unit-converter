(function () {
  'use strict';

  const CATEGORIES = Units.categories;

  /* ---------- Conversion ---------- */
  const toBase = (u, v) => (u.to ? u.to(v) : v * u.f);
  const fromBase = (u, b) => (u.from ? u.from(b) : b / u.f);
  const convert = (v, a, b) => fromBase(b, toBase(a, v));

  /* Round to N significant digits and drop trailing zeros. */
  function fmt(n, digits) {
    if (!isFinite(n)) return '';
    if (n === 0) return '0';
    const abs = Math.abs(n);
    if (abs >= 1e15 || abs < 1e-9) {
      return n.toExponential(Math.max(0, digits - 1)).replace(/\.?0+e/, 'e');
    }
    return String(Number(n.toPrecision(digits)));
  }

  /* Accept "1,234.5", "1e3" and surrounding spaces. Returns null when not a number. */
  function parse(text) {
    const t = text.replace(/[,\s]/g, '');
    if (!t) return null;
    const n = Number(t);
    return isFinite(n) ? n : null;
  }

  /* ---------- Elements and state ---------- */
  const $ = (id) => document.getElementById(id);
  const catsEl = $('categories');
  const fromVal = $('fromValue');
  const toVal = $('toValue');
  const fromSel = $('fromUnit');
  const toSel = $('toUnit');
  const swapBtn = $('swap');
  const formulaEl = $('formula');
  const resultsEl = $('results');
  const resultsTitle = $('resultsTitle');
  const precSel = $('precision');
  const copyBtn = $('copy');

  let cat = CATEGORIES[0];
  let edited = 'from'; // which box the user typed in last

  const digits = () => Number(precSel.value);
  const unitById = (id) => cat.units.find((u) => u.id === id);

  /* ---------- Saved settings (optional) ---------- */
  const KEY = 'unit-converter';
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ cat: cat.id, prec: precSel.value })); } catch (e) { /* ignore */ }
  }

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
  }

  function fillSelects() {
    const options = cat.units.map((u) => {
      const o = document.createElement('option');
      o.value = u.id;
      o.textContent = u.name + ' (' + u.sym + ')';
      return o;
    });
    [fromSel, toSel].forEach((sel) => {
      sel.innerHTML = '';
      options.forEach((o) => sel.appendChild(o.cloneNode(true)));
    });
    fromSel.value = cat.from;
    toSel.value = cat.to;
  }

  function renderResults(a, b) {
    const n = parse(fromVal.value);
    resultsTitle.textContent = n === null ? 'In every unit' : fmt(n, digits()) + ' ' + a.sym + ' in every unit';
    resultsEl.innerHTML = '';
    cat.units.forEach((u) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      if (u.id === b.id) btn.className = 'is-to';
      else if (u.id === a.id) btn.className = 'is-from';
      btn.innerHTML = '<span class="name"></span><span class="num"></span><span class="sym"></span>';
      btn.querySelector('.name').textContent = u.name;
      btn.querySelector('.num').textContent = n === null ? '—' : fmt(convert(n, a, u), digits());
      btn.querySelector('.sym').textContent = u.sym;
      btn.addEventListener('click', () => {
        toSel.value = u.id;
        edited = 'from';
        update();
      });
      li.appendChild(btn);
      resultsEl.appendChild(li);
    });
  }

  function update() {
    const a = unitById(fromSel.value);
    const b = unitById(toSel.value);

    if (edited === 'from') {
      const n = parse(fromVal.value);
      toVal.value = n === null ? '' : fmt(convert(n, a, b), digits());
    } else {
      const n = parse(toVal.value);
      fromVal.value = n === null ? '' : fmt(convert(n, b, a), digits());
    }

    fromVal.setAttribute('aria-invalid', String(fromVal.value.trim() !== '' && parse(fromVal.value) === null));
    toVal.setAttribute('aria-invalid', String(toVal.value.trim() !== '' && parse(toVal.value) === null));

    formulaEl.textContent = '1 ' + a.sym + ' = ' + fmt(convert(1, a, b), digits()) + ' ' + b.sym;
    copyBtn.disabled = toVal.value === '';
    renderResults(a, b);
  }

  function setCategory(c) {
    cat = c;
    edited = 'from';
    renderCategories();
    fillSelects();
    update();
    save();
  }

  /* ---------- Events ---------- */
  fromVal.addEventListener('input', () => { edited = 'from'; update(); });
  toVal.addEventListener('input', () => { edited = 'to'; update(); });
  fromSel.addEventListener('change', update);
  toSel.addEventListener('change', update);
  precSel.addEventListener('change', () => { update(); save(); });

  swapBtn.addEventListener('click', () => {
    const f = fromSel.value;
    fromSel.value = toSel.value;
    toSel.value = f;
    const v = fromVal.value;
    fromVal.value = toVal.value;
    toVal.value = v;
    edited = 'from';
    update();
  });

  copyBtn.addEventListener('click', () => {
    const text = toVal.value + ' ' + unitById(toSel.value).sym;
    const done = () => {
      copyBtn.textContent = 'Copied';
      setTimeout(() => { copyBtn.textContent = 'Copy result'; }, 1500);
    };
    const fallback = () => {
      toVal.focus();
      toVal.select();
      copyBtn.textContent = 'Press Ctrl/Cmd + C';
      setTimeout(() => { copyBtn.textContent = 'Copy result'; }, 2500);
    };
    try {
      navigator.clipboard.writeText(text).then(done, fallback);
    } catch (e) { fallback(); }
  });

  /* ---------- Start ---------- */
  const saved = load();
  if (saved.prec && precSel.querySelector('option[value="' + saved.prec + '"]')) precSel.value = saved.prec;
  cat = CATEGORIES.find((c) => c.id === saved.cat) || CATEGORIES[0];
  renderCategories();
  fillSelects();
  update();
})();
