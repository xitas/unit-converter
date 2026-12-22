/* Unit data: the measurement categories and their units.
   Exposes one global, Units. No DOM, so it also loads in Node.
   Uses Fraction (loaded before it).

   Every category converts through a base unit. Every unit has an exact
   factor `f`, a Fraction: how many base units one of it equals.
   Temperatures also have an exact `offset`: base = v × f + offset.

   Every unit has a `source`: its definition (`def`), where it comes from
   (`ref`), whether the stored fraction is exact by definition (`exact`),
   and sometimes a short explanation (`note`). */
var Units = (function () {
  'use strict';

  const F = typeof Fraction !== 'undefined' ? Fraction : require('./fraction.js');
  const q = F.parse; // exact decimal text: q('0.3048') is 381/1250

  /* ---------- Sources ---------- */
  const SI = 'SI Brochure (BIPM, 9th edition, 2019)';
  const SP811 = 'NIST SP 811 (2008), Appendix B';
  const HB44 = 'NIST Handbook 44 (2024), Appendix C';
  const IEC = 'IEC 80000-13:2008';
  const UK = 'UK Weights and Measures Act 1985, Schedule 1';
  const IAU = 'IAU 2012 Resolution B2 and IAU Style Manual';
  const ISO8601 = 'ISO 8601-1:2019';
  const SOURCES = [SI, SP811, HB44, IEC, UK, IAU, ISO8601];

  const src = (def, ref, extra) => Object.assign({ def, ref, exact: true }, extra);
  const u = (id, name, sym, f, source, extra) => Object.assign({ id, name, sym, f, source }, extra);

  /* ---------- Exact constants used in several definitions ---------- */
  const IN = q('0.0254');          // m, international inch
  const FT = q('0.3048');          // m, international foot
  const MI = q('1609.344');        // m, international mile
  const LB = q('0.45359237');      // kg, international pound
  const GN = q('9.80665');         // m/s², standard gravity
  const GAL_US = q('3.785411784'); // L, 231 in³
  const GAL_UK = q('4.54609');     // L, imperial gallon
  const HG = q('13595.1');         // kg/m³, conventional density of mercury
  const BTU = q('1055.05585262');  // J, International Table BTU
  // π is irrational: this is π to 50 decimal places, accurate to 51
  // significant digits. Only the radian needs it.
  const PI = q('3.14159265358979323846264338327950288419716939937510');

  const categories = [
    {
      id: 'length', label: 'Length', from: 'km', to: 'mi', // base: meter
      units: [
        u('nm', 'Nanometer', 'nm', q('1e-9'), src('1 nm = 0.000000001 m', SI)),
        u('um', 'Micrometer', 'µm', q('1e-6'), src('1 µm = 0.000001 m', SI)),
        u('mm', 'Millimeter', 'mm', q('0.001'), src('1 mm = 0.001 m', SI)),
        u('cm', 'Centimeter', 'cm', q('0.01'), src('1 cm = 0.01 m', SI)),
        u('m', 'Meter', 'm', F(1), src('The SI base unit of length', SI)),
        u('km', 'Kilometer', 'km', F(1000), src('1 km = 1000 m', SI)),
        u('mil', 'Mil (thousandth of an inch)', 'mil', IN.div(F(1000)), src('1 mil = 0.001 in = 0.0000254 m', SP811)),
        u('in', 'Inch', 'in', IN, src('1 in = 0.0254 m', SP811)),
        u('ft', 'Foot', 'ft', FT, src('1 ft = 0.3048 m', SP811)),
        u('yd', 'Yard', 'yd', q('0.9144'), src('1 yd = 0.9144 m', SP811)),
        u('fur', 'Furlong', 'fur', FT.mul(F(660)), src('1 furlong = 660 ft = 201.168 m', HB44)),
        u('mi', 'Mile', 'mi', MI, src('1 mi = 1609.344 m', SP811)),
        u('nmi', 'Nautical mile', 'nmi', F(1852), src('1 nmi = 1852 m', SP811)),
        u('au', 'Astronomical unit', 'au', F(149597870700), src('1 au = 149 597 870 700 m', IAU)),
        u('ly', 'Light-year', 'ly', F(299792458).mul(q('365.25')).mul(F(86400)),
          src('1 ly = 299 792 458 m/s × 365.25 d = 9 460 730 472 580 800 m', IAU,
            { note: 'The distance light travels in a vacuum in one Julian year (365.25 days, not the average calendar year).' }))
      ]
    },
    {
      id: 'mass', label: 'Mass', from: 'kg', to: 'lb', // base: kilogram
      units: [
        u('ug', 'Microgram', 'µg', q('1e-9'), src('1 µg = 0.000000001 kg', SI)),
        u('mg', 'Milligram', 'mg', q('1e-6'), src('1 mg = 0.000001 kg', SI)),
        u('g', 'Gram', 'g', q('0.001'), src('1 g = 0.001 kg', SI)),
        u('kg', 'Kilogram', 'kg', F(1), src('The SI base unit of mass', SI)),
        u('t', 'Metric tonne', 't', F(1000), src('1 t = 1000 kg', SI)),
        u('gr', 'Grain', 'gr', LB.div(F(7000)), src('1 gr = 1/7000 lb = 64.798 91 mg', SP811)),
        u('ct', 'Carat (metric)', 'ct', q('0.0002'), src('1 ct = 200 mg = 0.0002 kg', SP811,
          { note: 'The metric carat, for gemstones (not the karat of gold purity).' })),
        u('oz', 'Ounce', 'oz', LB.div(F(16)), src('1 oz = 1/16 lb = 28.349 523 125 g', SP811)),
        u('lb', 'Pound', 'lb', LB, src('1 lb = 0.453 592 37 kg', SP811)),
        u('st', 'Stone', 'st', LB.mul(F(14)), src('1 st = 14 lb = 6.350 293 18 kg', UK)),
        u('tonus', 'Ton (US, short)', 'US ton', LB.mul(F(2000)), src('1 short ton = 2000 lb = 907.184 74 kg', HB44)),
        u('tonuk', 'Ton (UK, long)', 'UK ton', LB.mul(F(2240)), src('1 long ton = 2240 lb = 1016.046 908 8 kg', UK))
      ]
    },
    {
      id: 'temperature', label: 'Temperature', from: 'c', to: 'f', // base: kelvin
      units: [
        // `zero` is absolute zero in the unit's own scale. Kelvin = °C +
        // 273.15, and = (°F + 459.67) × 5/9: multiply, then add.
        u('c', 'Celsius', '°C', F(1), src('t/°C = T/K − 273.15', SI),
          { offset: q('273.15'), zero: q('-273.15') }),
        u('f', 'Fahrenheit', '°F', F(5, 9), src('t/°F = 1.8 × t/°C + 32, so T/K = (t/°F + 459.67) × 5/9', SP811),
          { offset: q('459.67').mul(F(5, 9)), zero: q('-459.67') }),
        u('k', 'Kelvin', 'K', F(1), src('The SI base unit of temperature; 0 K is absolute zero', SI),
          { zero: F(0) })
      ],
      // The scales have different zero points, so "1 °C = 33.8 °F" would
      // mislead: the formula line shows these instead.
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
      // US and UK units share names, so both are always marked.
      units: [
        u('ml', 'Milliliter', 'mL', q('0.001'), src('1 mL = 0.001 L', SI)),
        u('cm3', 'Cubic centimeter', 'cm³', q('0.001'), src('1 cm³ = 1 mL = 0.001 L', SI)),
        u('l', 'Liter', 'L', F(1), src('1 L = 1 dm³ = 0.001 m³', SI)),
        u('m3', 'Cubic meter', 'm³', F(1000), src('1 m³ = 1000 L', SI)),
        u('in3', 'Cubic inch', 'in³', IN.pow(3).mul(F(1000)), src('1 in³ = (0.0254 m)³ = 0.016 387 064 L', SP811)),
        u('ft3', 'Cubic foot', 'ft³', FT.pow(3).mul(F(1000)), src('1 ft³ = (0.3048 m)³ = 28.316 846 592 L', SP811)),
        u('tsp', 'Teaspoon (US)', 'US tsp', GAL_US.div(F(768)), src('1 US tsp = 1/3 US tbsp = 0.004 928 921 593 75 L', HB44)),
        u('tbsp', 'Tablespoon (US)', 'US tbsp', GAL_US.div(F(256)), src('1 US tbsp = 1/2 US fl oz = 0.014 786 764 781 25 L', HB44)),
        u('floz', 'Fluid ounce (US)', 'US fl oz', GAL_US.div(F(128)), src('1 US fl oz = 1/128 US gal = 0.029 573 529 562 5 L', HB44)),
        u('cup', 'Cup (US)', 'US cup', GAL_US.div(F(16)), src('1 US cup = 8 US fl oz = 0.236 588 236 5 L', HB44)),
        u('pt', 'Pint (US)', 'US pt', GAL_US.div(F(8)), src('1 US pt = 1/8 US gal = 0.473 176 473 L', HB44)),
        u('qt', 'Quart (US)', 'US qt', GAL_US.div(F(4)), src('1 US qt = 1/4 US gal = 0.946 352 946 L', HB44)),
        u('gal', 'Gallon (US)', 'US gal', GAL_US, src('1 US gal = 231 in³ = 3.785 411 784 L', HB44)),
        u('flozuk', 'Fluid ounce (UK)', 'UK fl oz', GAL_UK.div(F(160)), src('1 UK fl oz = 1/160 UK gal = 0.028 413 062 5 L', UK)),
        u('ptuk', 'Pint (UK)', 'UK pt', GAL_UK.div(F(8)), src('1 UK pt = 1/8 UK gal = 0.568 261 25 L', UK)),
        u('qtuk', 'Quart (UK)', 'UK qt', GAL_UK.div(F(4)), src('1 UK qt = 1/4 UK gal = 1.136 522 5 L', UK)),
        u('galuk', 'Gallon (UK)', 'UK gal', GAL_UK, src('1 UK gal = 4.546 09 L', UK))
      ]
    },
    {
      id: 'area', label: 'Area', from: 'm2', to: 'ft2', // base: square meter
      units: [
        u('mm2', 'Square millimeter', 'mm²', q('1e-6'), src('1 mm² = 0.000001 m²', SI)),
        u('cm2', 'Square centimeter', 'cm²', q('1e-4'), src('1 cm² = 0.0001 m²', SI)),
        u('m2', 'Square meter', 'm²', F(1), src('The SI unit of area', SI)),
        u('ha', 'Hectare', 'ha', F(10000), src('1 ha = 10 000 m²', SI)),
        u('km2', 'Square kilometer', 'km²', q('1e6'), src('1 km² = 1 000 000 m²', SI)),
        u('in2', 'Square inch', 'in²', IN.pow(2), src('1 in² = (0.0254 m)² = 6.4516 cm²', SP811)),
        u('ft2', 'Square foot', 'ft²', FT.pow(2), src('1 ft² = (0.3048 m)² = 0.092 903 04 m²', SP811)),
        u('yd2', 'Square yard', 'yd²', q('0.9144').pow(2), src('1 yd² = (0.9144 m)² = 0.836 127 36 m²', SP811)),
        u('ac', 'Acre', 'ac', FT.pow(2).mul(F(43560)), src('1 acre = 43 560 ft² = 4046.856 422 4 m²', SP811)),
        u('mi2', 'Square mile', 'mi²', MI.pow(2), src('1 mi² = (1609.344 m)² = 2.589 988 110 336 km²', SP811))
      ]
    },
    {
      id: 'speed', label: 'Speed', from: 'kmh', to: 'mph', // base: meter per second
      units: [
        u('ms', 'Meter per second', 'm/s', F(1), src('The SI unit of speed', SI)),
        u('kmh', 'Kilometer per hour', 'km/h', F(1000, 3600), src('1 km/h = 1000 m ÷ 3600 s', SI)),
        u('mph', 'Mile per hour', 'mph', MI.div(F(3600)), src('1 mph = 1609.344 m ÷ 3600 s = 0.447 04 m/s', SP811)),
        u('kn', 'Knot', 'kn', F(1852, 3600), src('1 kn = 1 nmi per hour = 1852 m ÷ 3600 s', SP811)),
        u('fts', 'Foot per second', 'ft/s', FT, src('1 ft/s = 0.3048 m/s', SP811))
      ]
    },
    {
      id: 'time', label: 'Time', from: 'h', to: 'min', // base: second
      units: [
        u('nsec', 'Nanosecond', 'ns', q('1e-9'), src('1 ns = 0.000000001 s', SI)),
        u('usec', 'Microsecond', 'µs', q('1e-6'), src('1 µs = 0.000001 s', SI)),
        u('msec', 'Millisecond', 'ms', q('0.001'), src('1 ms = 0.001 s', SI)),
        u('s', 'Second', 's', F(1), src('The SI base unit of time', SI)),
        u('min', 'Minute', 'min', F(60), src('1 min = 60 s', SI)),
        u('h', 'Hour', 'h', F(3600), src('1 h = 60 min = 3600 s', SI)),
        u('d', 'Day', 'd', F(86400), src('1 d = 24 h = 86 400 s', SI)),
        u('wk', 'Week', 'wk', F(604800), src('1 wk = 7 d = 604 800 s', ISO8601)),
        u('mo', 'Month (average)', 'mo', q('30.436875').mul(F(86400)), src('1 mo = 30.436 875 d = 2 629 746 s', ISO8601,
          { note: 'An average month: 365.2425 days (the average Gregorian calendar year) ÷ 12. Calendar months have 28 to 31 days.' })),
        u('yr', 'Year (average)', 'yr', q('365.2425').mul(F(86400)), src('1 yr = 365.2425 d = 31 556 952 s', ISO8601,
          { note: 'The average Gregorian calendar year: 97 leap years in every 400. 12 average months make exactly one year. A common calendar year has 365 days.' })),
        u('yrj', 'Julian year', 'a', q('365.25').mul(F(86400)), src('1 a = 365.25 d = 31 557 600 s', IAU,
          { note: 'Used in astronomy: the light-year is defined with it.' })),
        u('dec', 'Decade', 'dec', q('3652.425').mul(F(86400)), src('1 decade = 10 yr = 3652.425 d = 315 569 520 s', ISO8601,
          { note: 'Ten average Gregorian years.' }))
      ]
    },
    {
      id: 'data', label: 'Data', from: 'gb', to: 'mb', // base: byte
      units: [
        u('bit', 'Bit', 'bit', F(1, 8), src('1 bit = 1/8 B', IEC)),
        u('kbit', 'Kilobit', 'kbit', F(125), src('1 kbit = 1000 bit = 125 B', IEC)),
        u('mbit', 'Megabit', 'Mbit', F(125000), src('1 Mbit = 1 000 000 bit = 125 000 B', IEC)),
        u('b', 'Byte', 'B', F(1), src('1 B = 8 bit', IEC)),
        u('kb', 'Kilobyte (1,000 B)', 'kB', F(1000), src('1 kB = 1000 B (SI prefix kilo)', IEC)),
        u('mb', 'Megabyte', 'MB', q('1e6'), src('1 MB = 1 000 000 B', IEC)),
        u('gb', 'Gigabyte', 'GB', q('1e9'), src('1 GB = 10⁹ B', IEC)),
        u('tb', 'Terabyte', 'TB', q('1e12'), src('1 TB = 10¹² B', IEC)),
        u('pb', 'Petabyte', 'PB', q('1e15'), src('1 PB = 10¹⁵ B', IEC)),
        u('kib', 'Kibibyte (1,024 B)', 'KiB', F(1024), src('1 KiB = 2¹⁰ B = 1024 B (binary prefix kibi)', IEC)),
        u('mib', 'Mebibyte', 'MiB', F(1024).pow(2), src('1 MiB = 2²⁰ B = 1 048 576 B', IEC)),
        u('gib', 'Gibibyte', 'GiB', F(1024).pow(3), src('1 GiB = 2³⁰ B', IEC)),
        u('pib', 'Pebibyte', 'PiB', F(1024).pow(5), src('1 PiB = 2⁵⁰ B', IEC))
      ]
    },
    {
      id: 'energy', label: 'Energy', from: 'kcal', to: 'kj', // base: joule
      units: [
        u('ev', 'Electronvolt', 'eV', q('1.602176634e-19'), src('1 eV = 1.602 176 634 × 10⁻¹⁹ J', SI,
          { note: 'Exact since 2019, when the SI fixed the elementary charge.' })),
        u('j', 'Joule', 'J', F(1), src('The SI unit of energy', SI)),
        u('kj', 'Kilojoule', 'kJ', F(1000), src('1 kJ = 1000 J', SI)),
        u('ftlbf', 'Foot-pound', 'ft·lbf', FT.mul(LB).mul(GN), src('1 ft·lbf = 0.3048 m × 0.453 592 37 kg × 9.806 65 m/s² = 1.355 817 948 331 400 4 J', SP811)),
        u('cal', 'Calorie (thermochemical)', 'cal', q('4.184'), src('1 cal = 4.184 J', SP811,
          { note: 'The thermochemical calorie. Food labels use the kilocalorie.' })),
        u('calit', 'Calorie (international)', 'cal (IT)', q('4.1868'), src('1 cal (IT) = 4.1868 J', SP811,
          { note: 'The International Table calorie, used in engineering and steam tables.' })),
        u('kcal', 'Kilocalorie (thermochemical)', 'kcal', F(4184), src('1 kcal = 1000 cal = 4184 J', SP811,
          { note: 'The food "Calorie".' })),
        u('wh', 'Watt hour', 'Wh', F(3600), src('1 Wh = 1 W × 3600 s = 3600 J', SI)),
        u('kwh', 'Kilowatt hour', 'kWh', q('3.6e6'), src('1 kWh = 3.6 MJ = 3 600 000 J', SI)),
        u('btu', 'BTU (international)', 'BTU', BTU, src('1 BTU (International Table) = 1055.055 852 62 J', SP811)),
        u('thm', 'Therm (US)', 'thm', q('105480400'), src('1 therm (US) = 105 480 400 J', SP811,
          { note: 'Used to bill natural gas in the US.' }))
      ]
    },
    {
      id: 'pressure', label: 'Pressure', from: 'bar', to: 'psi', // base: pascal
      units: [
        u('pa', 'Pascal', 'Pa', F(1), src('The SI unit of pressure', SI)),
        u('hpa', 'Hectopascal (millibar)', 'hPa', F(100), src('1 hPa = 1 mbar = 100 Pa', SI)),
        u('kpa', 'Kilopascal', 'kPa', F(1000), src('1 kPa = 1000 Pa', SI)),
        u('bar', 'Bar', 'bar', q('1e5'), src('1 bar = 100 000 Pa', SI)),
        u('psi', 'Pound per sq. inch', 'psi', LB.mul(GN).div(IN.pow(2)),
          src('1 psi = 0.453 592 37 kg × 9.806 65 m/s² ÷ (0.0254 m)²', SP811)),
        u('atm', 'Atmosphere', 'atm', F(101325), src('1 atm = 101 325 Pa', SP811)),
        u('torr', 'Torr', 'Torr', F(101325, 760), src('1 Torr = 1/760 atm = 101 325/760 Pa', SP811,
          { note: 'Very close to, but not the same as, 1 mmHg.' })),
        u('mmhg', 'Millimeter of mercury', 'mmHg', HG.mul(GN).mul(q('0.001')),
          src('1 mmHg = 13 595.1 kg/m³ × 9.806 65 m/s² × 0.001 m = 133.322 387 415 Pa', SP811,
            { note: 'Conventional: mercury at 0 °C under standard gravity.' })),
        u('inhg', 'Inch of mercury', 'inHg', HG.mul(GN).mul(IN),
          src('1 inHg = 13 595.1 kg/m³ × 9.806 65 m/s² × 0.0254 m = 3386.388 640 341 Pa', SP811,
            { note: 'Conventional: mercury at 0 °C under standard gravity.' }))
      ]
    },
    {
      id: 'angle', label: 'Angle', from: 'deg', to: 'rad', // base: turn
      units: [
        u('arcsec', 'Arcsecond', '″', F(1, 1296000), src('1″ = 1/60′ = 1/1 296 000 turn', SI)),
        u('arcmin', 'Arcminute', '′', F(1, 21600), src('1′ = 1/60° = 1/21 600 turn', SI)),
        u('deg', 'Degree', '°', F(1, 360), src('1° = 1/360 turn = π/180 rad', SI)),
        u('grad', 'Gradian', 'gon', F(1, 400), src('1 gon = 1/400 turn', SP811)),
        u('rad', 'Radian', 'rad', F(1, 2).div(PI), src('1 rad = 1/(2π) turn', SI,
          { exact: false, note: 'π is irrational, so this uses π to 50 decimal places: accurate to more than 40 significant digits.' })),
        u('turn', 'Turn', 'tr', F(1), src('1 turn = 360° = 2π rad, a full circle', SI))
      ]
    },
    {
      id: 'frequency', label: 'Frequency', from: 'mhz', to: 'khz', // base: hertz
      units: [
        u('hz', 'Hertz', 'Hz', F(1), src('The SI unit of frequency: one per second', SI)),
        u('khz', 'Kilohertz', 'kHz', F(1000), src('1 kHz = 1000 Hz', SI)),
        u('mhz', 'Megahertz', 'MHz', q('1e6'), src('1 MHz = 1 000 000 Hz', SI)),
        u('ghz', 'Gigahertz', 'GHz', q('1e9'), src('1 GHz = 1 000 000 000 Hz', SI)),
        u('rpm', 'Revolutions per minute', 'rpm', F(1, 60), src('1 rpm = 1 turn per 60 s = 1/60 Hz', SP811,
          { note: 'Counts whole turns per minute, so 60 rpm = 1 Hz.' }))
      ]
    },
    {
      id: 'power', label: 'Power', from: 'kw', to: 'hp', // base: watt
      units: [
        u('w', 'Watt', 'W', F(1), src('The SI unit of power: one joule per second', SI)),
        u('kw', 'Kilowatt', 'kW', F(1000), src('1 kW = 1000 W', SI)),
        u('mw', 'Megawatt', 'MW', q('1e6'), src('1 MW = 1 000 000 W', SI)),
        u('hp', 'Horsepower (mechanical)', 'hp', FT.mul(LB).mul(GN).mul(F(550)),
          src('1 hp = 550 ft·lbf/s = 745.699 871 582 270 22 W', SP811)),
        u('ps', 'Horsepower (metric)', 'PS', GN.mul(F(75)), src('1 PS = 75 kgf·m/s = 735.498 75 W', SP811)),
        u('btuh', 'BTU per hour', 'BTU/h', BTU.div(F(3600)), src('1 BTU/h = 1055.055 852 62 J ÷ 3600 s', SP811))
      ]
    },
    {
      id: 'force', label: 'Force', from: 'kn', to: 'lbf', // base: newton
      units: [
        u('n', 'Newton', 'N', F(1), src('The SI unit of force: 1 kg·m/s²', SI)),
        u('kn', 'Kilonewton', 'kN', F(1000), src('1 kN = 1000 N', SI)),
        u('lbf', 'Pound-force', 'lbf', LB.mul(GN), src('1 lbf = 0.453 592 37 kg × 9.806 65 m/s² = 4.448 221 615 260 5 N', SP811)),
        u('kgf', 'Kilogram-force', 'kgf', GN, src('1 kgf = 1 kg × 9.806 65 m/s² = 9.806 65 N', SP811))
      ]
    },
    {
      id: 'torque', label: 'Torque', from: 'nm', to: 'lbfft', // base: newton meter
      units: [
        u('nm', 'Newton meter', 'N·m', F(1), src('The SI unit of torque', SI)),
        u('lbfft', 'Pound-force foot', 'lbf·ft', LB.mul(GN).mul(FT), src('1 lbf·ft = 4.448 221 615 260 5 N × 0.3048 m = 1.355 817 948 331 400 4 N·m', SP811)),
        u('lbfin', 'Pound-force inch', 'lbf·in', LB.mul(GN).mul(IN), src('1 lbf·in = 4.448 221 615 260 5 N × 0.0254 m = 0.112 984 829 027 616 7 N·m', SP811))
      ]
    },
    {
      id: 'density', label: 'Density', from: 'gcm3', to: 'lbft3', // base: kilogram per cubic meter
      units: [
        u('kgm3', 'Kilogram per cubic meter', 'kg/m³', F(1), src('The SI unit of density', SI)),
        u('gcm3', 'Gram per cubic centimeter', 'g/cm³', F(1000), src('1 g/cm³ = 1000 kg/m³', SI)),
        u('lbft3', 'Pound per cubic foot', 'lb/ft³', LB.div(FT.pow(3)), src('1 lb/ft³ = 0.453 592 37 kg ÷ (0.3048 m)³', SP811)),
        u('lbgal', 'Pound per gallon (US)', 'lb/US gal', LB.div(GAL_US).mul(F(1000)), src('1 lb/US gal = 0.453 592 37 kg ÷ 0.003 785 411 784 m³', SP811))
      ]
    },
    {
      id: 'flow', label: 'Flow rate', from: 'lmin', to: 'gpm', // base: liter per minute
      units: [
        u('lmin', 'Liter per minute', 'L/min', F(1), src('1 L/min = 0.001 m³ per 60 s', SI)),
        u('m3h', 'Cubic meter per hour', 'm³/h', F(1000, 60), src('1 m³/h = 1000 L per 60 min', SI)),
        u('gpm', 'Gallon per minute (US)', 'US gal/min', GAL_US, src('1 US gal/min = 3.785 411 784 L/min', HB44)),
        u('gpmuk', 'Gallon per minute (UK)', 'UK gal/min', GAL_UK, src('1 UK gal/min = 4.546 09 L/min', UK))
      ]
    },
    {
      id: 'datarate', label: 'Data rate', from: 'mbits', to: 'mbs', // base: bit per second
      units: [
        u('bits', 'Bit per second', 'bit/s', F(1), src('1 bit/s = 1 bit per second', IEC)),
        u('kbits', 'Kilobit per second', 'kbit/s', F(1000), src('1 kbit/s = 1000 bit/s', IEC)),
        u('mbits', 'Megabit per second', 'Mbit/s', q('1e6'), src('1 Mbit/s = 1 000 000 bit/s', IEC)),
        u('gbits', 'Gigabit per second', 'Gbit/s', q('1e9'), src('1 Gbit/s = 1 000 000 000 bit/s', IEC)),
        u('bs', 'Byte per second', 'B/s', F(8), src('1 B/s = 8 bit/s', IEC)),
        u('kbs', 'Kilobyte per second', 'kB/s', F(8000), src('1 kB/s = 8000 bit/s', IEC)),
        u('mbs', 'Megabyte per second', 'MB/s', q('8e6'), src('1 MB/s = 8 000 000 bit/s', IEC)),
        u('gbs', 'Gigabyte per second', 'GB/s', q('8e9'), src('1 GB/s = 8 000 000 000 bit/s', IEC))
      ]
    },
    {
      id: 'fuel', label: 'Fuel economy', from: 'l100km', to: 'mpg', // base: kilometer per liter
      // A distance per fuel (or fuel per distance) can't be below zero.
      nonNegative: 'Fuel economy can\u2019t be negative.',
      // L/100 km measures fuel per distance, the others distance per fuel:
      // it is `reciprocal` (base = 100 ÷ value), so 0 can't be converted.
      units: [
        u('kml', 'Kilometer per liter', 'km/L', F(1), src('Distance in kilometers per liter of fuel', SI)),
        u('l100km', 'Liter per 100 kilometers', 'L/100 km', F(100), src('x L/100 km = 100 ÷ x km/L', SI,
          { note: 'Fuel used per distance, the reciprocal of the others: lower is better, and 0 can’t be converted.' }),
          { reciprocal: true }),
        u('mpg', 'Mile per gallon (US)', 'mpg (US)', MI.div(GAL_US).div(F(1000)), src('1 mpg (US) = 1.609 344 km ÷ 3.785 411 784 L', HB44)),
        u('mpguk', 'Mile per gallon (UK)', 'mpg (UK)', MI.div(GAL_UK).div(F(1000)), src('1 mpg (UK) = 1.609 344 km ÷ 4.546 09 L', UK))
      ]
    }
  ];

  /* Other names and spellings people type, by category and unit id (the
     unit's own name, plural and symbol are always understood too). */
  const ALIASES = {
    length: {
      nm: ['nanometre'], um: ['um', 'micron', 'microns', 'micrometre'], mm: ['millimetre'], cm: ['centimetre'],
      m: ['metre', 'metres'], km: ['kilometre', 'kilometres', 'kms', 'klick'], mil: ['thou', 'mils'],
      in: ['inch', 'inches', '"'], ft: ['feet', "'"], yd: ['yards'], fur: ['furlongs'], mi: ['miles'],
      nmi: ['nautical miles', 'nm (nautical)'], au: ['AU'], ly: ['lightyear', 'light year', 'light years']
    },
    mass: {
      ug: ['ug', 'mcg', 'microgramme'], mg: ['milligramme'], g: ['gramme', 'grammes'], kg: ['kilo', 'kilos', 'kilogramme'],
      t: ['tonne', 'tonnes', 'metric ton'], gr: ['grains'], ct: ['carats'], oz: ['ounces'], lb: ['lbs', 'pounds'],
      st: ['stones'], tonus: ['short ton', 'short tons'], tonuk: ['long ton', 'long tons']
    },
    temperature: {
      c: ['c', 'celsius', 'centigrade', 'degc', 'deg c'], f: ['f', 'fahrenheit', 'degf', 'deg f'], k: ['k', 'kelvins']
    },
    volume: {
      ml: ['millilitre', 'millilitres'], cm3: ['cc', 'cm3'], l: ['litre', 'litres', 'liters', 'ltr', 'l'], m3: ['m3', 'cubic metre'],
      in3: ['in3', 'cu in'], ft3: ['ft3', 'cu ft'], tsp: ['tsp', 'teaspoons'], tbsp: ['tbsp', 'tablespoons'],
      floz: ['fl oz', 'fluid ounces'], cup: ['cup', 'cups'], pt: ['pint', 'pints'], qt: ['quart', 'quarts'],
      gal: ['gal', 'gallon', 'gallons', 'us gallon'], flozuk: ['imperial fluid ounce'], ptuk: ['imperial pint'],
      qtuk: ['imperial quart'], galuk: ['imperial gallon', 'uk gallon']
    },
    area: {
      mm2: ['mm2'], cm2: ['cm2'], m2: ['m2', 'sq m', 'square metre', 'square metres'], ha: ['hectares'],
      km2: ['km2', 'sq km'], in2: ['in2', 'sq in'], ft2: ['ft2', 'sq ft', 'sqft'], yd2: ['yd2', 'sq yd'],
      ac: ['acres'], mi2: ['mi2', 'sq mi']
    },
    speed: {
      ms: ['mps', 'metres per second'], kmh: ['kph', 'kmph', 'km/hr', 'kmh'], mph: ['mi/h'], kn: ['knot', 'knots', 'kt', 'kts'],
      fts: ['fps']
    },
    time: {
      nsec: ['nanoseconds'], usec: ['us', 'microseconds'], msec: ['msec', 'milliseconds'], s: ['sec', 'secs', 'seconds'],
      min: ['mins', 'minutes'], h: ['hr', 'hrs', 'hour', 'hours'], d: ['day', 'days'], wk: ['week', 'weeks'],
      mo: ['month', 'months'], yr: ['year', 'years', 'y'], yrj: ['julian years'], dec: ['decades']
    },
    data: { b: ['byte', 'bytes'], bit: ['bits'], kib: ['kib'], mib: ['mib'], gib: ['gib'], pib: ['pib'] },
    energy: { j: ['joules'], kcal: ['calories (food)', 'food calories'], kwh: ['kw h'], btu: ['btus'], ev: ['ev'] },
    pressure: { pa: ['pascals'], hpa: ['mbar', 'millibar', 'millibars'], psi: ['psi'], mmhg: ['mm hg'], inhg: ['in hg'], atm: ['atmospheres'] },
    angle: { deg: ['deg', 'degree', 'degrees'], rad: ['radians'], grad: ['grad', 'gradians'], turn: ['turns', 'revolution', 'revolutions'] },
    frequency: { hz: ['hz'], rpm: ['rpm'] },
    power: { w: ['watts'], kw: ['kilowatts'], hp: ['bhp'], ps: ['metric horsepower'] },
    force: { n: ['newtons'], lbf: ['pound force'], kgf: ['kilopond'] },
    torque: { nm: ['nm', 'newton metre'], lbfft: ['ft lb', 'ft-lb', 'lb ft'], lbfin: ['in lb', 'in-lb'] },
    density: {},
    flow: { lmin: ['lpm', 'l/min'], gpm: ['gpm'] },
    datarate: { bits: ['bps'], kbits: ['kbps'], mbits: ['mbps'], gbits: ['gbps'] },
    fuel: { kml: ['kmpl', 'km/l'], l100km: ['l/100km', 'l/100 km'], mpg: ['mpg', 'miles per gallon'], mpguk: ['imperial mpg'] }
  };
  for (const c of categories) {
    for (const unit of c.units) unit.aliases = (ALIASES[c.id] && ALIASES[c.id][unit.id]) || [];
  }

  /* Mixed units for results, largest first: ft + in, lb + oz, st + lb and
     h + min + s. */
  const MIXED = { length: [['ft', 'in']], mass: [['lb', 'oz'], ['st', 'lb']], time: [['h', 'min', 's']] };
  for (const c of categories) {
    c.mixed = (MIXED[c.id] || []).map((ids) => ids.map((id) => c.units.find((x) => x.id === id)));
  }

  /* Units people measure in fractions (3/16 in, 1/2 cup): the page can
     show the nearest 1/64 for these. */
  const FRACTIONS = {
    length: ['in', 'ft', 'yd', 'mi'],
    mass: ['oz', 'lb'],
    volume: ['tsp', 'tbsp', 'floz', 'cup', 'pt', 'qt', 'gal', 'flozuk', 'ptuk', 'qtuk', 'galuk']
  };
  for (const c of categories) {
    for (const unit of c.units) unit.fractions = !!(FRACTIONS[c.id] && FRACTIONS[c.id].includes(unit.id));
  }

  return { categories, SOURCES, PI };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Units;
