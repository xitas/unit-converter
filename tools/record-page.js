'use strict';
/*
 * Records what the page shows for a large set of inputs, plus screenshots,
 * so a refactor can be checked to change nothing a user can see.
 *
 *   node tools/record-page.js <out-dir> [--compare <dir>] [--browser chromium|firefox] [--server]
 *
 * Writes <out-dir>/outputs.json and <out-dir>/*.png. With --compare, checks
 * every output and every screenshot against an earlier recording and exits
 * with status 1 on any difference. Only the page's element ids are used, so
 * it works across file moves. Requests to other sites (web fonts) are
 * blocked, so results do not depend on the network.
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const playwright = require('@playwright/test');
const { createServer, PREFIX } = require('./server.js');

const ROOT = path.resolve(__dirname, '..');

const VALUES = ['0', '1', '-1', '-40', '2.5', '273.15', '123456.789', '0.000123',
  '1e20', '-3.7e-12', '1e-9', '9.99999e14', '99999999999999999999'];
const TO_VALUES = ['0', '1', '-1', '2.5e-11', '1e20', 'abc', ''];
const PARSE_INPUTS = ['1,234.5', ' 12 ', '1e3', '1E3', '-2e-3', 'abc', '', '   ', '-', '.',
  '5.', '.5', '+5', '-0', '1 000', '1,2,3', '0x10', '0b11', 'Infinity', '1e400', '12abc', '١٢'];
const PRECISIONS = ['4', '6', '8', '10'];
const SAVED = [null, '{"cat":"mass","prec":"10"}', '{"cat":"temperature","prec":"4"}',
  '{"cat":"bogus","prec":"7"}', '{"prec":"8"}', '{"cat":"data"}', 'not json', 'null', '5'];
const SHOTS = [
  { name: 'desktop', viewport: { width: 1280, height: 800 } },
  { name: 'phone', viewport: { width: 390, height: 844 } }
];

/* Runs inside the page. Drives the real UI through DOM events and returns
   a list of snapshots of everything visible. */
function recordInPage(opts) {
  const $ = (id) => document.getElementById(id);
  const fromVal = $('fromValue');
  const toVal = $('toValue');
  const fromSel = $('fromUnit');
  const toSel = $('toUnit');
  const prec = $('precision');
  const out = [];

  const input = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
  const change = (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
  const catButtons = () => Array.from(document.querySelectorAll('#categories button'));
  const listButtons = () => Array.from(document.querySelectorAll('#results button'));
  const options = (sel) => Array.from(sel.options).map((o) => o.value);
  const storage = () => {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) o[localStorage.key(i)] = localStorage.getItem(localStorage.key(i));
    return o;
  };
  const snap = (label) => out.push({
    label,
    cat: catButtons().map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join('|'),
    precision: prec.value,
    from: fromVal.value,
    to: toVal.value,
    fromUnit: fromSel.value,
    toUnit: toSel.value,
    fromInvalid: fromVal.getAttribute('aria-invalid'),
    toInvalid: toVal.getAttribute('aria-invalid'),
    formula: $('formula').textContent,
    title: $('resultsTitle').textContent,
    copyDisabled: $('copy').disabled,
    copyText: $('copy').textContent,
    results: listButtons().map((b) => [b.className].concat(Array.from(b.children).map((s) => s.className + ':' + s.textContent))),
    storage: storage()
  });
  const markup = (label) => out.push({ label, html: document.querySelector('main').outerHTML });

  snap('initial');
  markup('initial markup');
  const cats = catButtons().length;

  // 1. Every unit pair in every category, several values, every precision.
  for (let c = 0; c < cats; c++) {
    catButtons()[c].click();
    markup('markup cat ' + c);
    for (const p of opts.precisions) {
      change(prec, p);
      for (const a of options(fromSel)) {
        change(fromSel, a);
        for (const b of options(toSel)) {
          change(toSel, b);
          for (const v of opts.values) {
            input(fromVal, v);
            snap(['pair', c, p, a, b, v].join(' '));
          }
        }
      }
    }
  }

  // 2. Text handling in both boxes (commas, spaces, exponents, invalid, empty).
  for (let c = 0; c < cats; c++) {
    catButtons()[c].click();
    for (const p of opts.precisions) {
      change(prec, p);
      for (const t of opts.parseInputs) {
        input(fromVal, t);
        snap(['parse from', c, p, JSON.stringify(t)].join(' '));
        input(toVal, t);
        snap(['parse to', c, p, JSON.stringify(t)].join(' '));
      }
    }
  }

  // 3. Typing in the To box, every pair.
  for (let c = 0; c < cats; c++) {
    catButtons()[c].click();
    for (const p of ['6', '10']) {
      change(prec, p);
      for (const a of options(fromSel)) {
        change(fromSel, a);
        for (const b of options(toSel)) {
          change(toSel, b);
          for (const v of opts.toValues) {
            input(toVal, v);
            snap(['to box', c, p, a, b, JSON.stringify(v)].join(' '));
          }
        }
      }
    }
  }

  // 4. Swap, after typing in either box.
  for (let c = 0; c < cats; c++) {
    catButtons()[c].click();
    for (const p of ['4', '6']) {
      change(prec, p);
      for (const a of options(fromSel)) {
        for (const b of options(toSel)) {
          change(fromSel, a);
          change(toSel, b);
          input(fromVal, '1');
          $('swap').click();
          snap(['swap', c, p, a, b, 'once'].join(' '));
          $('swap').click();
          snap(['swap', c, p, a, b, 'twice'].join(' '));
          input(toVal, '123.456');
          $('swap').click();
          snap(['swap', c, p, a, b, 'after to'].join(' '));
        }
      }
    }
  }

  // 5. Clicking a unit in the list, after typing in either box.
  for (let c = 0; c < cats; c++) {
    catButtons()[c].click();
    change(prec, '6');
    input(fromVal, '2.5');
    for (let i = 0; i < listButtons().length; i++) {
      listButtons()[i].click();
      snap(['list', c, i, 'from'].join(' '));
    }
    input(toVal, '7.25');
    for (let i = 0; i < listButtons().length; i++) {
      listButtons()[i].click();
      snap(['list', c, i, 'to'].join(' '));
    }
  }

  // 6. Changing units after typing in the To box.
  for (let c = 0; c < cats; c++) {
    catButtons()[c].click();
    input(toVal, '3');
    for (const a of options(fromSel)) { change(fromSel, a); snap(['to then from unit', c, a].join(' ')); }
    for (const b of options(toSel)) { change(toSel, b); snap(['to then to unit', c, b].join(' ')); }
  }

  // 7. Switching category keeps the typed value; precision after typing in To.
  input(fromVal, '42');
  for (let c = 0; c < cats; c++) { catButtons()[c].click(); snap('switch after from ' + c); }
  input(toVal, '5');
  for (let c = cats - 1; c >= 0; c--) { catButtons()[c].click(); snap('switch after to ' + c); }
  input(toVal, '1.23456789123');
  for (const p of opts.precisions) { change(prec, p); snap('precision after to ' + p); }

  return out;
}

/* Runs inside the page: the start-up state only. */
function initialInPage() {
  const $ = (id) => document.getElementById(id);
  return {
    cat: Array.from(document.querySelectorAll('#categories button'))
      .map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join('|'),
    precision: $('precision').value,
    from: $('fromValue').value,
    to: $('toValue').value,
    fromUnit: $('fromUnit').value,
    toUnit: $('toUnit').value,
    formula: $('formula').textContent,
    stored: Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]))
  };
}

async function newContext(browser, options) {
  const context = await browser.newContext(options);
  await context.route(/^https?:\/\//, (route) => {
    const host = new URL(route.request().url()).hostname;
    return host === '127.0.0.1' || host === 'localhost' ? route.continue() : route.abort();
  });
  return context;
}

async function openPage(context, url, errors) {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|NS_ERROR|blocked/i.test(m.text())) errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => document.getElementById('toValue').value !== '');
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function record(outDir, opts) {
  fs.mkdirSync(outDir, { recursive: true });
  let server = null;
  let url = pathToFileURL(path.join(ROOT, 'index.html')).href;
  if (opts.server) {
    server = createServer();
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    url = 'http://127.0.0.1:' + server.address().port + PREFIX;
  }

  // Flags that make Chromium's text rendering repeatable from run to run.
  const args = opts.browser === 'chromium'
    ? ['--disable-lcd-text', '--disable-gpu', '--force-color-profile=srgb', '--font-render-hinting=none', '--disable-partial-raster', '--disable-skia-runtime-opts']
    : [];
  const browser = await playwright[opts.browser].launch({ args });
  const errors = [];
  const result = { url: opts.server ? 'server' : 'file', browser: opts.browser, saved: [], snaps: null };
  try {
    // Saved settings, including the format this version writes.
    for (const value of SAVED) {
      const context = await newContext(browser);
      if (value !== null) {
        await context.addInitScript((v) => { localStorage.setItem('unit-converter', v); }, value);
      }
      const page = await openPage(context, url, errors);
      result.saved.push({ value, state: await page.evaluate(initialInPage) });
      await context.close();
    }

    // The big interaction matrix.
    const context = await newContext(browser);
    const page = await openPage(context, url, errors);
    result.snaps = await page.evaluate(recordInPage, {
      values: VALUES, toValues: TO_VALUES, parseInputs: PARSE_INPUTS, precisions: PRECISIONS
    });
    await context.close();

    // Screenshots: both themes, desktop and phone, default and invalid input.
    for (const scheme of ['light', 'dark']) {
      for (const shot of SHOTS) {
        const ctx = await newContext(browser, { colorScheme: scheme, viewport: shot.viewport, reducedMotion: 'reduce' });
        const p = await openPage(ctx, url, errors);
        await p.screenshot({ path: path.join(outDir, [scheme, shot.name, 'default'].join('-') + '.png'), fullPage: true, animations: 'disabled', caret: 'hide' });
        await p.fill('#fromValue', 'abc');
        await p.locator('#fromValue').blur();
        await p.screenshot({ path: path.join(outDir, [scheme, shot.name, 'invalid'].join('-') + '.png'), fullPage: true, animations: 'disabled', caret: 'hide' });
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    if (server) server.close();
  }
  result.errors = errors;
  fs.writeFileSync(path.join(outDir, 'outputs.json'), JSON.stringify(result));
  return result;
}

/* Decodes two PNGs in the browser and counts pixels that differ at all. */
async function differentPixels(fileA, fileB) {
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage();
    const url = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
    return await page.evaluate(async ([a, b]) => {
      const pixels = async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
      };
      const pa = await pixels(a);
      const pb = await pixels(b);
      if (pa.w !== pb.w || pa.h !== pb.h) return 'size ' + pa.w + 'x' + pa.h + ' vs ' + pb.w + 'x' + pb.h;
      let n = 0;
      for (let i = 0; i < pa.d.length; i += 4) {
        if (pa.d[i] !== pb.d[i] || pa.d[i + 1] !== pb.d[i + 1] || pa.d[i + 2] !== pb.d[i + 2] || pa.d[i + 3] !== pb.d[i + 3]) n++;
      }
      return n;
    }, [url(fileA), url(fileB)]);
  } finally {
    await browser.close();
  }
}

async function compare(outDir, baseDir) {
  const a = JSON.parse(fs.readFileSync(path.join(baseDir, 'outputs.json'), 'utf8'));
  const b = JSON.parse(fs.readFileSync(path.join(outDir, 'outputs.json'), 'utf8'));
  const problems = [];
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

  if (!same(a.saved, b.saved)) problems.push('saved settings: ' + JSON.stringify(a.saved) + ' vs ' + JSON.stringify(b.saved));
  if (a.snaps.length !== b.snaps.length) problems.push('snapshot count ' + a.snaps.length + ' vs ' + b.snaps.length);
  for (let i = 0; i < Math.min(a.snaps.length, b.snaps.length); i++) {
    if (!same(a.snaps[i], b.snaps[i])) {
      problems.push('#' + i + ' ' + a.snaps[i].label + '\n  before ' + JSON.stringify(a.snaps[i]) + '\n  after  ' + JSON.stringify(b.snaps[i]));
      if (problems.length > 10) break;
    }
  }
  if (b.errors.length) problems.push('page errors: ' + b.errors.join('; '));

  const shots = fs.readdirSync(baseDir).filter((f) => f.endsWith('.png'));
  for (const f of shots) {
    const other = path.join(outDir, f);
    if (!fs.existsSync(other)) problems.push('missing screenshot ' + f);
    else if (!fs.readFileSync(path.join(baseDir, f)).equals(fs.readFileSync(other))) {
      const n = await differentPixels(path.join(baseDir, f), other);
      if (n !== 0) problems.push('screenshot differs: ' + f + ' (' + n + ' pixels)');
    }
  }

  console.log('Compared ' + b.snaps.length + ' snapshots, ' + b.saved.length + ' saved-settings loads and ' + shots.length + ' screenshots.');
  return { problems, shots: shots.length };
}

async function main() {
  const args = process.argv.slice(2);
  const outDir = args[0];
  if (!outDir || outDir.startsWith('--')) {
    console.error('Usage: node tools/record-page.js <out-dir> [--compare <dir>] [--browser chromium|firefox] [--server]');
    process.exit(2);
  }
  const flag = (name) => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; };
  const opts = { browser: flag('--browser') || 'chromium', server: args.includes('--server') };

  const started = Date.now();
  const result = await record(path.resolve(outDir), opts);
  console.log('Recorded ' + result.snaps.length + ' snapshots (' + opts.browser + ', ' + result.url + ') in ' +
    ((Date.now() - started) / 1000).toFixed(1) + ' s.');
  if (result.errors.length) console.log('Page errors: ' + result.errors.join('; '));

  const base = flag('--compare');
  if (base) {
    const { problems } = await compare(path.resolve(outDir), path.resolve(base));
    if (problems.length) {
      console.log('DIFFERENT:\n' + problems.join('\n'));
      process.exit(1);
    }
    console.log('Identical.');
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
