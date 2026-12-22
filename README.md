# Unit Converter

A fast unit converter built with plain HTML, CSS and JavaScript. No frameworks, no build step, and nothing leaves your browser.

**Live demo:** [https://xitas.github.io/unit-converter/](https://xitas.github.io/unit-converter/)

## Features

- **10 measurement types:** length, mass, temperature, volume, area, speed, time, data, energy and pressure
- **Two-way conversion:** type in either box and the other updates
- **Full precision:** rounding is only for display, so Swap and the unit list never lose digits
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
├── assets/
│   ├── css/style.css        # Styles
│   └── js/
│       ├── units.js         # Categories and unit definitions (global: Units)
│       ├── convert.js       # Conversion through the base unit (global: Convert)
│       ├── number.js        # Parsing and formatting numbers (global: NumberText)
│       ├── settings.js      # Saving and loading settings (global: Settings)
│       └── app.js           # Page UI only (global: App)
├── tests/
│   ├── unit/                # Node tests for the logic (npm test), known bugs as todo
│   ├── slow/                # Large generated tests (npm run test:slow)
│   ├── browser/             # Playwright tests (npm run test:browser), known bugs as expected to fail
│   └── helpers/             # Shared test code
├── tools/
│   ├── server.js            # Local server that behaves like GitHub Pages
│   └── record-page.js       # Records page output to prove a refactor changes nothing
├── .github/workflows/
│   └── test.yml             # CI: all test suites on every push and pull request
├── LICENSE
└── README.md
```

The scripts are plain (not modules) so the page also works when opened from a file. Each one defines a single global. The four logic files have no DOM code and also load in Node for testing.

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
| `npm run test:browser` | Page tests in Chromium and Firefox, each from `file://` and from a local server |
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

## How it works

Each category has a base unit (meter, kilogram, kelvin, liter, square meter, meter per second, second, byte, joule, pascal). A value is converted to the base unit and then to the target unit.

Most units are a single factor. Temperature uses formulas instead, because Celsius and Fahrenheit do not share a zero point with Kelvin.

## Add a unit or a category

Open `assets/js/units.js` and edit the `CATEGORIES` list.

Add a unit to an existing category with `lin(id, name, symbol, factor)`, where `factor` is how many base units one of the new unit equals:

```js
lin('ly', 'Light year', 'ly', 9.4607304725808e15)  // in the Length category
```

Add a new category by adding an object with `id`, `label`, the default `from` and `to` unit ids, and a `units` list.

## Notes

- Volume units are US customary (US gallon, cup, pint and so on).
- A year is 365.25 days.
- KB, MB and GB use 1,000 bytes. KiB, MiB and GiB use 1,024 bytes.
- Results are rounded to the chosen number of significant digits. Numbers from 0.000001 up to 1e15 are written in full; smaller and larger ones in exponent notation (1.5e-7, 2e+20).
- Typing: the decimal separator is a period or a comma (your choice). The other one, or a space, may separate thousands in groups of three: 1,234.5 or 1 234.5 with a period, 1.234,5 with a comma. Exponents such as 1e3 work; 0x, 0b and 0o numbers don't.
- Temperatures below absolute zero are rejected.
- Only settings are stored in your browser: `unit-converter.settings` (category, precision, decimal separator) and `unit-converter.theme`. Nothing you type is stored or sent.

## Contributing

Bug reports and ideas are welcome as issues. Pull requests aren't accepted at the moment.

## License

Free for personal and other non-commercial use. Commercial use needs permission: open a GitHub issue to ask. The full terms are in [LICENSE](LICENSE) (PolyForm Noncommercial License 1.0.0).
