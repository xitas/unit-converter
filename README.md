# Unit Converter

A fast unit converter built with plain HTML, CSS and JavaScript. No frameworks, no build step, and nothing leaves your browser.

**Live demo:** [https://xitas.github.io/unit-converter/](https://xitas.github.io/unit-converter/)

## Features

- **10 measurement types:** length, mass, temperature, volume, area, speed, time, data, energy and pressure
- **Two-way conversion:** type in either box and the other updates
- **Swap** the two units with one click
- **Every unit at once:** see the value in all units of the category and click one to use it
- **Precision control:** 4, 6, 8 or 10 significant digits
- **Copy** the result with its unit
- **Light and dark** themes that follow your system setting
- Remembers your last category and precision

## Project structure

```
.
├── index.html               # Page markup; loads the scripts below in order
├── assets/
│   ├── css/style.css        # Styles
│   └── js/
│       ├── units.js         # Categories and unit definitions (global: Units)
│       ├── convert.js       # Conversion through the base unit (global: Convert)
│       ├── number.js        # Parsing and formatting numbers (global: NumberText)
│       ├── settings.js      # Saving and loading settings (global: Settings)
│       └── app.js           # Page UI only (global: App)
├── tests/
│   ├── unit/                # Node tests for the logic (npm test)
│   ├── slow/                # Large generated tests (npm run test:slow)
│   ├── browser/             # Playwright tests (npm run test:browser)
│   └── helpers/             # Shared test code
├── tools/
│   ├── server.js            # Local server that behaves like GitHub Pages
│   └── record-page.js       # Records page output to prove a refactor changes nothing
├── LICENSE
└── README.md
```

The scripts are plain (not modules) so the page also works when opened from a file. Each one defines a single global. The four logic files have no DOM code and also load in Node for testing.

To run the tests, install the dev dependency (Playwright) and its browsers once:

```bash
npm install
npx playwright install chromium firefox
npm test                  # unit tests
npm run test:slow         # full round trips over every unit pair
npm run test:browser      # Chromium and Firefox, from file:// and the local server
```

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
- Results are rounded to the chosen number of significant digits.

## Contributing

Bug reports and ideas are welcome as issues. Pull requests aren't accepted at the moment.

## License

Free for personal and other non-commercial use. Commercial use needs permission: open a GitHub issue to ask. The full terms are in [LICENSE](LICENSE) (PolyForm Noncommercial License 1.0.0).
