/* The page UI: reads and writes the DOM, nothing else.
   Uses Theme, Units, Convert, NumberText and Settings, which load before it.
   Exposes one global, App. */
var App = (function () {
  'use strict';

  const CATEGORIES = Units.categories;
  const convert = Convert.convert;
  const fmt = NumberText.format;
  const parse = NumberText.parse;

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
  const load = () => Settings.load();
  const save = () => Settings.save({ cat: cat.id, prec: precSel.value });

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
  const saved = load();
  if (saved.prec && precSel.querySelector('option[value="' + saved.prec + '"]')) precSel.value = saved.prec;
  cat = CATEGORIES.find((c) => c.id === saved.cat) || CATEGORIES[0];
  renderCategories();
  fillSelects();
  update();

  return { update };
})();
