/* Unit data: the measurement categories and their units.
   Exposes one global, Units. No DOM, so it also loads in Node.
   Uses Fraction (loaded before it).

   Every category converts through a base unit. Every unit has an exact
   factor `f`, a Fraction: how many base units one of it equals.
   Temperatures also have an exact `offset`: base = v × f + offset. */
var Units = (function () {
  'use strict';

  const F = typeof Fraction !== 'undefined' ? Fraction : require('./fraction.js');
  const q = F.parse; // exact decimal text: q('0.3048') is 381/1250
  const lin = (id, name, sym, f) => ({ id, name, sym, f: typeof f === 'string' ? q(f) : f });

  const CATEGORIES = [
    {
      id: 'length', label: 'Length', from: 'km', to: 'mi', // base: meter
      units: [
        lin('mm', 'Millimeter', 'mm', '0.001'),
        lin('cm', 'Centimeter', 'cm', '0.01'),
        lin('m', 'Meter', 'm', '1'),
        lin('km', 'Kilometer', 'km', '1000'),
        lin('in', 'Inch', 'in', '0.0254'),
        lin('ft', 'Foot', 'ft', '0.3048'),
        lin('yd', 'Yard', 'yd', '0.9144'),
        lin('mi', 'Mile', 'mi', '1609.344'),
        lin('nmi', 'Nautical mile', 'nmi', '1852')
      ]
    },
    {
      id: 'mass', label: 'Mass', from: 'kg', to: 'lb', // base: kilogram
      units: [
        lin('mg', 'Milligram', 'mg', '1e-6'),
        lin('g', 'Gram', 'g', '0.001'),
        lin('kg', 'Kilogram', 'kg', '1'),
        lin('t', 'Metric tonne', 't', '1000'),
        lin('oz', 'Ounce', 'oz', '0.028349523125'),
        lin('lb', 'Pound', 'lb', '0.45359237'),
        lin('st', 'Stone', 'st', '6.35029318')
      ]
    },
    {
      id: 'temperature', label: 'Temperature', from: 'c', to: 'f', // base: kelvin
      units: [
        // `zero` is absolute zero in the unit's own scale. SI Brochure (2019),
        // 2.3.1: t/°C = T/K − 273.15. NIST SP 811, B.9: t/°F = 1.8 t/°C + 32,
        // so 0 K = −273.15 °C = −459.67 °F, exactly.
        // Kelvin = °C + 273.15, and = (°F + 459.67) × 5/9: multiply, then add.
        Object.assign(lin('c', 'Celsius', '°C', '1'), { offset: q('273.15'), zero: q('-273.15') }),
        Object.assign(lin('f', 'Fahrenheit', '°F', F(5, 9)), { offset: q('459.67').mul(F(5, 9)), zero: q('-459.67') }),
        Object.assign(lin('k', 'Kelvin', 'K', '1'), { zero: F(0) })
      ],
      // The scales have different zero points, so "1 °C = 33.8 °F" would
      // mislead: the formula line shows these instead (from the
      // definitions above).
      formulas: {
        'c>f': '°F = °C × 9/5 + 32',
        'f>c': '°C = (°F − 32) × 5/9',
        'c>k': 'K = °C + 273.15',
        'k>c': '°C = K − 273.15',
        'f>k': 'K = (°F + 459.67) × 5/9',
        'k>f': '°F = K × 9/5 − 459.67'
      }
    },
    {
      id: 'volume', label: 'Volume', from: 'l', to: 'gal', // base: liter
      units: [
        lin('ml', 'Milliliter', 'mL', '0.001'),
        lin('l', 'Liter', 'L', '1'),
        lin('m3', 'Cubic meter', 'm³', '1000'),
        lin('tsp', 'Teaspoon (US)', 'tsp', '0.00492892159375'),
        lin('tbsp', 'Tablespoon (US)', 'tbsp', '0.01478676478125'),
        lin('floz', 'Fluid ounce (US)', 'fl oz', '0.0295735295625'),
        lin('cup', 'Cup (US)', 'cup', '0.2365882365'),
        lin('pt', 'Pint (US)', 'pt', '0.473176473'),
        lin('qt', 'Quart (US)', 'qt', '0.946352946'),
        lin('gal', 'Gallon (US)', 'gal', '3.785411784')
      ]
    },
    {
      id: 'area', label: 'Area', from: 'm2', to: 'ft2', // base: square meter
      units: [
        lin('mm2', 'Square millimeter', 'mm²', '1e-6'),
        lin('cm2', 'Square centimeter', 'cm²', '1e-4'),
        lin('m2', 'Square meter', 'm²', '1'),
        lin('ha', 'Hectare', 'ha', '10000'),
        lin('km2', 'Square kilometer', 'km²', '1e6'),
        lin('in2', 'Square inch', 'in²', '0.00064516'),
        lin('ft2', 'Square foot', 'ft²', '0.09290304'),
        lin('ac', 'Acre', 'ac', '4046.8564224'),
        lin('mi2', 'Square mile', 'mi²', '2589988.110336')
      ]
    },
    {
      id: 'speed', label: 'Speed', from: 'kmh', to: 'mph', // base: meter per second
      units: [
        lin('ms', 'Meter per second', 'm/s', '1'),
        lin('kmh', 'Kilometer per hour', 'km/h', F(1000, 3600)),
        lin('mph', 'Mile per hour', 'mph', '0.44704'),
        lin('kn', 'Knot', 'kn', F(1852, 3600)),
        lin('fts', 'Foot per second', 'ft/s', '0.3048')
      ]
    },
    {
      id: 'time', label: 'Time', from: 'h', to: 'min', // base: second
      units: [
        lin('msec', 'Millisecond', 'ms', '0.001'),
        lin('s', 'Second', 's', '1'),
        lin('min', 'Minute', 'min', '60'),
        lin('h', 'Hour', 'h', '3600'),
        lin('d', 'Day', 'd', '86400'),
        lin('wk', 'Week', 'wk', '604800'),
        lin('yr', 'Year (365.25 days)', 'yr', '31557600')
      ]
    },
    {
      id: 'data', label: 'Data', from: 'gb', to: 'mb', // base: byte
      units: [
        lin('bit', 'Bit', 'bit', '0.125'),
        lin('b', 'Byte', 'B', '1'),
        lin('kb', 'Kilobyte (1,000 B)', 'kB', '1e3'),
        lin('mb', 'Megabyte', 'MB', '1e6'),
        lin('gb', 'Gigabyte', 'GB', '1e9'),
        lin('tb', 'Terabyte', 'TB', '1e12'),
        lin('kib', 'Kibibyte (1,024 B)', 'KiB', '1024'),
        lin('mib', 'Mebibyte', 'MiB', '1048576'),
        lin('gib', 'Gibibyte', 'GiB', '1073741824')
      ]
    },
    {
      id: 'energy', label: 'Energy', from: 'kcal', to: 'kj', // base: joule
      units: [
        lin('j', 'Joule', 'J', '1'),
        lin('kj', 'Kilojoule', 'kJ', '1000'),
        lin('cal', 'Calorie', 'cal', '4.184'),
        lin('kcal', 'Kilocalorie', 'kcal', '4184'),
        lin('wh', 'Watt hour', 'Wh', '3600'),
        lin('kwh', 'Kilowatt hour', 'kWh', '3.6e6'),
        lin('btu', 'BTU', 'BTU', '1055.05585262')
      ]
    },
    {
      id: 'pressure', label: 'Pressure', from: 'bar', to: 'psi', // base: pascal
      units: [
        lin('pa', 'Pascal', 'Pa', '1'),
        lin('kpa', 'Kilopascal', 'kPa', '1000'),
        lin('bar', 'Bar', 'bar', '1e5'),
        lin('psi', 'Pound per sq. inch', 'psi', q('0.45359237').mul(q('9.80665')).div(q('0.0254').pow(2))),
        lin('atm', 'Atmosphere', 'atm', '101325'),
        lin('mmhg', 'Millimeter of mercury', 'mmHg', '133.322387415')
      ]
    }
  ];

  return { categories: CATEGORIES };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Units;
