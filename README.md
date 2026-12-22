# Unit Converter

A fast unit converter built with plain HTML, CSS and JavaScript. No frameworks, no build step, and nothing leaves your browser.

**Live demo:** [https://xitas.github.io/unit-converter/](https://xitas.github.io/unit-converter/)

## Features

- **19 measurement types:** length, mass, temperature, volume, area, speed, time, data, energy, pressure, angle, frequency, power, force, torque, density, flow rate, data rate and fuel economy
- **Exact:** every unit is stored as an exact fraction and every conversion is exact, so 1 ft is exactly 12 in and A → B → A always gives back A. Rounding is only for display.
- **Sources:** the ⓘ button next to a unit shows its definition and where it comes from, such as "1 ft = 0.3048 m exactly. Source: NIST SP 811"
- **Two-way conversion:** type in either box and the other updates
- **Math and mixed units in the box:** 2 × (3 + 1), 1/3, 1 1/2, or 5 ft 3 in and 1h 30min, read exactly, with a note saying how it was read and clear messages when it can't be ("Unknown unit fot — did you mean ft?")
- **Find a unit:** search every category by name, symbol or common spelling (metre, litre, lbs, kph), or type a quick conversion such as 5 km to mi or 100 f in c
- **Favorites and recent:** save a pair with ☆, and switch back to any of the last 10 pairs in one click
- **Share links:** Copy link makes a link that opens the same conversion
- **Number style:** Auto, Plain, Scientific or Engineering; optional fractions for inches and cups (≈ 3 3/16 in, off by 0.0002) and mixed units for results (5 ft 3 in, 1 h 1 min 1 s)
- **Swap** the two units with one click
- **Every unit at once:** see the value in all units of the category and click one to use it
- **Precision control:** 4, 6, 8 or 10 significant digits
- **Copy** the result with its unit
- **Decimal separator:** Auto (from your browser's language), period or comma
- **Clear messages** for input that isn't a number, with the likely meaning ("Did you mean 1.5?")
- **System, Light and Dark** themes in black, white and soft grays
- Remembers your last category, precision, decimal separator and theme
- **Private:** no outside requests at all, enforced by a Content-Security-Policy

## Project structure

```
.
├── index.html               # Page markup, the theme script (global: Theme), then the scripts below in order
├── manifest.webmanifest     # Installing: name, colors, icons and shortcuts
├── sw.js                    # Service worker: keeps the app's files for offline use
├── assets/
│   ├── css/style.css        # Styles
│   ├── icons/               # App icons, made by tools/make-icons.js
│   └── js/
│       ├── fraction.js      # Exact fractions with BigInt (global: Fraction)
│       ├── units.js         # Categories and exact unit definitions, with sources (global: Units)
│       ├── convert.js       # Conversion through the base unit (global: Convert)
│       ├── number.js        # Parsing and formatting numbers, styles and fractions (global: NumberText)
│       ├── search.js        # Finding units by name, symbol and alias (global: Search)
│       ├── expression.js    # Reading math, mixed numbers, mixed units and quick conversions (global: Expression)
│       ├── link.js          # Share links in the address hash (global: Link)
│       ├── pwa.js           # Offline use and installing: the decisions (global: Pwa)
│       ├── settings.js      # Saving and loading settings (global: Settings)
│       └── app.js           # Page UI only (global: App)
├── tests/
│   ├── unit/                # Node tests for the logic (npm test), known bugs as todo
│   ├── slow/                # Large generated tests (npm run test:slow)
│   ├── browser/             # Playwright tests (npm run test:browser), known bugs as expected to fail
│   └── helpers/             # Shared test code
├── tools/
│   ├── server.js            # Local server that behaves like GitHub Pages
│   ├── build-sw.js          # Writes each app file's hash into sw.js (npm run build-sw)
│   ├── make-icons.js        # Makes the icons and their <head> links (npm run icons)
│   └── record-page.js       # Records page output to prove a refactor changes nothing
├── .github/workflows/
│   └── test.yml             # CI: all test suites on every push and pull request
├── LICENSE
└── README.md
```

The scripts are plain (not modules) so the page also works when opened from a file. Each one defines a single global. Every file but app.js has no DOM code and also loads in Node for testing.

After changing any file the page loads, run `npm run build-sw`: it writes the new file hashes into `sw.js`, so installed copies pick up the new version. `npm test` fails until you do.

See [Running tests](#running-tests) for the test suites.

## Getting started

No installation needed. You can use the [live demo](https://xitas.github.io/unit-converter/) or run it locally.

1. Clone the repository:
   ```bash
   git clone https://github.com/xitas/unit-converter.git
   cd unit-converter
   ```
2. Open `index.html` in your browser.

Optionally, serve it locally:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Running tests

Install the dev dependency (Playwright, used only for tests) and its browsers once:

```bash
npm install
npx playwright install chromium firefox
```

| Command | What it runs |
| --- | --- |
| `npm test` | Unit tests of the logic in Node, including a quick sample of round trips |
| `npm run test:slow` | Round trips with random values over every unit pair |
| `npm run test:browser` | Page tests in Chromium and Firefox over a local server; the tests about loading, the policy, storage and links also from `file://` |
| `npm run serve` | The local server alone, at http://localhost:4173/unit-converter/ |

The local server serves the site under `/unit-converter/` and rejects paths with the wrong letter case, as GitHub Pages does.

### Known bugs

Bugs that are known but not fixed yet have tests that state the correct behavior:

- In `tests/unit/known-bugs.test.js` they are reported as **todo**, so `npm test` still passes. A guard test fails if one of them starts passing.
- Bugs that need a page go in `tests/browser/known-bugs.spec.js` as `test.fail(...)` tests, which are **expected to fail**: Playwright reports an error if one passes. There are none at the moment.

When a bug is fixed, move its test into the regular tests.

### Browser tests on Linux with Docker

CI runs the browser tests in the official Playwright image. To run them the same way locally, use the image tag that matches the installed `@playwright/test` version (1.66.1). The second `-v` keeps the container's `node_modules` separate from yours.

```bash
docker run --rm --ipc=host -v "$PWD:/work" -v /work/node_modules -w /work \
  mcr.microsoft.com/playwright:v1.66.1-noble \
  bash -c "npm ci && npx playwright test"
```

In Git Bash on Windows, put `MSYS_NO_PATHCONV=1` in front of `docker`. Otherwise Git Bash rewrites `/work` into a Windows path and Docker stops with "the working directory … is invalid":

```bash
MSYS_NO_PATHCONV=1 docker run --rm --ipc=host -v "$PWD:/work" -v /work/node_modules -w /work \
  mcr.microsoft.com/playwright:v1.66.1-noble \
  bash -c "npm ci && npx playwright test"
```

In PowerShell, on one line:

```powershell
docker run --rm --ipc=host -v "${PWD}:/work" -v /work/node_modules -w /work mcr.microsoft.com/playwright:v1.66.1-noble bash -c "npm ci && npx playwright test"
```

### Continuous integration

[`.github/workflows/test.yml`](.github/workflows/test.yml) runs on every push and pull request, as parallel jobs:

- **Unit tests** on Node 22 and Node 24
- **Slow tests** on Node 24
- **Browser tests** in Chromium and in Firefox, from `file://` and from the local server, in the Playwright Docker image

Each job has a 5-minute limit and each step its own limit. When a browser test fails, its trace and screenshot are uploaded as an artifact and kept for 14 days. `npm test` checks that the workflow's Playwright image matches the installed version.

## Install and offline use

Opened from https://xitas.github.io/unit-converter/ (or a local server), the app works offline after the first visit: a service worker keeps a copy of its own files, and only those. Nothing you type is ever cached or sent. Opened from a file on disk, there is no service worker; everything else works the same.

**Installing:** where the browser offers it (Chrome and Edge on a computer or Android), an **Install app** button appears at the top right. You can also use the browser's own menu (Install, or Add to Home screen). On iPhone and iPad: tap **Share**, then **Add to Home Screen**. The installed app has shortcuts to Search units, Length and Temperature.

**Updates:** when a new version is ready, the page says "A new version is available." with **Reload** and **Not now**. It never reloads by itself, and Reload keeps your current conversion.

**Removing the app and its cache:**

- Installed on a computer (Chrome or Edge): open the app, then the ⋮ menu, **Uninstall Unit Converter**. Or go to `chrome://apps` (or `edge://apps`), right-click it, **Remove**.
- Android: long-press the icon, **Uninstall** (or drag it to Remove).
- iPhone and iPad: long-press the icon, **Remove App**, **Delete from Home Screen**.
- To clear the offline copy and settings in the browser: open the site, click the icon left of the address (or **Site settings**), **Delete data** or **Clear data**. In Firefox: Settings, Privacy & Security, Cookies and Site Data, **Manage Data**, then remove xitas.github.io. This also clears your favorites, recent pairs and settings (`unit-converter.settings` and `unit-converter.theme`).

The cache is named `unit-converter.` and a version number. A new version deletes the old one when it takes over, and never touches other sites' or apps' data.

## How it works

Numbers are exact fractions with BigInt numerators and denominators (`assets/js/fraction.js`). Typed text is read exactly: 0.1 is 1/10, and 1e3 is 1000.

Each category has a base unit, and each unit an exact factor: how many base units one of it equals. A value is converted to the base unit and then to the target unit; each pair of units is worked out once and cached.

- Temperatures multiply, then add an exact offset, because Celsius and Fahrenheit don't share a zero point with kelvin.
- L/100 km is the reciprocal of the other fuel economy units (km/L = 100 ÷ value), so 0 can't be converted to or from it.
- The radian needs π, which no fraction can hold exactly: it uses π to 50 decimal places, accurate to more than 40 digits. Every other unit is exact by definition.

Results are rounded only when written out, to the chosen number of significant digits, **half away from zero**: an exact half always rounds to the larger magnitude, as people round by hand (0.125 → 0.13 and −2.5 → −3).

## Add a unit or a category

Open `assets/js/units.js` and edit the `categories` list.

Add a unit with `u(id, name, symbol, factor, source)`. The factor is an exact Fraction, how many base units one of the new unit equals, written from its definition with `q('decimal text')` and the shared constants. The source gives the definition, the reference and, if needed, a note:

```js
u('fur', 'Furlong', 'fur', FT.mul(F(660)), src('1 furlong = 660 ft = 201.168 m', HB44))  // in Length
```

Then add the unit to the table in `tests/unit/units.test.js`, with its factor worked out again from the source, and a known value to `tests/unit/convert.test.js`.

Add a new category by adding an object with `id`, `label`, the default `from` and `to` unit ids, and a `units` list with one base unit of factor 1.

## Notes

- US and UK units are always marked, such as Gallon (US) and Gallon (UK).
- A year is the average Gregorian year, 365.2425 days, so 12 average months (30.436875 days each) make exactly one year, and a decade is 10 such years. The Julian year (365.25 days) is listed separately: astronomy uses it, and the light-year is defined with it.
- The calorie comes in two kinds, both listed: thermochemical (4.184 J, used for food) and international (4.1868 J).
- kB, MB and GB use 1,000 bytes. KiB, MiB and GiB use 1,024 bytes.
- Results are rounded to the chosen number of significant digits. Numbers from 0.000001 up to 1e15 are written in full; smaller and larger ones in exponent notation (1.5e-7, 2e+20).
- Typing: the decimal separator is a period or a comma (your choice). The other one, or a space, may separate thousands in groups of three: 1,234.5 or 1 234.5 with a period, 1.234,5 with a comma. Exponents such as 1e3 work; 0x, 0b and 0o numbers don't.
- Temperatures below absolute zero are rejected.
- Typed math (+ − × ÷ and parentheses) and mixed units are read by a small parser in `assets/js/expression.js`; text is never run as code. Mixed units are added up and converted to the box's unit.
- A unit name shared by US and UK units, such as "gallon", means the US one; write "UK gal" or "imperial gallon" for the other.
- Only settings are stored in your browser: `unit-converter.settings` (category, precision, decimal separator, number style, fractions, mixed units, favorites and recent pairs) and `unit-converter.theme`. Nothing you type is stored or sent; a share link holds a value only when you copy one.

## Contributing

Bug reports and ideas are welcome as issues. Pull requests aren't accepted at the moment.

## License

Free for personal and other non-commercial use. Commercial use needs permission: open a GitHub issue to ask. The full terms are in [LICENSE](LICENSE) (PolyForm Noncommercial License 1.0.0).
