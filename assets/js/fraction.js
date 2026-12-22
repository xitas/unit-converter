/* Exact fractions with BigInt numerator and denominator, so conversions
   never pick up floating-point errors. Exposes one global, Fraction.
   No DOM, so it also loads in Node.

   Fraction(n, d) makes a fraction from integers (BigInt, or safe Number
   integers); it is always reduced, with a positive denominator.
   Fraction.parse('0.1') is exactly 1/10; it also reads '1e3', '-2.5E-4'
   and '5/9'. Fraction.fromNumber(x) is the exact value of a double. */
var Fraction = (function () {
  'use strict';

  const ZERO_N = BigInt(0);
  const ONE_N = BigInt(1);
  const TEN_N = BigInt(10);

  const abs = (x) => (x < ZERO_N ? -x : x);

  function gcd(a, b) {
    a = abs(a);
    b = abs(b);
    while (b !== ZERO_N) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  /* Powers of ten, cached: rounding and parsing use them a lot. */
  const tens = [ONE_N];
  function pow10(k) {
    while (tens.length <= k) tens.push(tens[tens.length - 1] * TEN_N);
    return tens[k];
  }

  function Frac(n, d) {
    this.n = n;
    this.d = d;
  }

  function make(n, d) {
    n = BigInt(n);
    d = d === undefined ? ONE_N : BigInt(d);
    if (d === ZERO_N) throw new RangeError('Fraction with denominator 0');
    if (d < ZERO_N) { n = -n; d = -d; }
    const g = gcd(n, d);
    if (g !== ONE_N && g !== ZERO_N) { n /= g; d /= g; }
    if (n === ZERO_N) d = ONE_N;
    return Object.freeze(new Frac(n, d));
  }

  Frac.prototype.add = function (o) { return make(this.n * o.d + o.n * this.d, this.d * o.d); };
  Frac.prototype.sub = function (o) { return make(this.n * o.d - o.n * this.d, this.d * o.d); };
  Frac.prototype.mul = function (o) { return make(this.n * o.n, this.d * o.d); };
  Frac.prototype.div = function (o) {
    if (o.n === ZERO_N) throw new RangeError('Division by zero');
    return make(this.n * o.d, this.d * o.n);
  };
  Frac.prototype.neg = function () { return make(-this.n, this.d); };
  Frac.prototype.abs = function () { return this.n < ZERO_N ? this.neg() : this; };
  Frac.prototype.inv = function () { return make(ONE_N, ONE_N).div(this); };
  Frac.prototype.pow = function (k) {
    let r = make(1);
    for (let i = 0; i < Math.abs(k); i++) r = r.mul(this);
    return k < 0 ? r.inv() : r;
  };
  Frac.prototype.sign = function () { return this.n > ZERO_N ? 1 : this.n < ZERO_N ? -1 : 0; };
  Frac.prototype.isZero = function () { return this.n === ZERO_N; };
  Frac.prototype.cmp = function (o) {
    const l = this.n * o.d;
    const r = o.n * this.d;
    return l < r ? -1 : l > r ? 1 : 0;
  };
  Frac.prototype.eq = function (o) { return this.n === o.n && this.d === o.d; };
  Frac.prototype.lt = function (o) { return this.cmp(o) < 0; };
  Frac.prototype.toString = function () { return this.d === ONE_N ? String(this.n) : this.n + '/' + this.d; };
  /* A double close to the value (for display and debugging only). */
  Frac.prototype.toNumber = function () {
    const r = this.round(17);
    return Number((r.negative ? '-' : '') + r.digits + 'e' + (r.exponent - 16));
  };

  /* Rounds to `digits` significant digits, half away from zero: an exact
     half (0.5 of the last digit) always rounds to the larger magnitude, as
     people round by hand. Returns { negative, digits, exponent } meaning
     ±0.d1d2… × 10^(exponent + 1), i.e. d1 is in the 10^exponent place.
     Zero gives digits '0' and exponent 0. */
  Frac.prototype.round = function (digits) {
    if (this.n === ZERO_N) return { negative: false, digits: '0', exponent: 0 };
    const negative = this.n < ZERO_N;
    const n = abs(this.n);
    const d = this.d;
    // Estimate the exponent from the lengths, then correct it.
    let e = String(n).length - String(d).length;
    const atLeast = (k) => (k >= 0 ? n >= d * pow10(k) : n * pow10(-k) >= d);
    while (!atLeast(e)) e--;
    while (atLeast(e + 1)) e++;
    // Scale so the wanted digits are the integer part.
    const shift = digits - 1 - e;
    const num = shift >= 0 ? n * pow10(shift) : n;
    const den = shift >= 0 ? d : d * pow10(-shift);
    let q = num / den;
    const r = num % den;
    if (r * BigInt(2) >= den) q += ONE_N;
    if (q === pow10(digits)) { q /= TEN_N; e += 1; }
    return { negative, digits: String(q), exponent: e };
  };

  const DECIMAL = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/;

  /* Exact value of decimal text such as '0.3048', '-1.5e-3' or '5/9'. */
  function parse(text) {
    const t = String(text).trim();
    const slash = t.indexOf('/');
    if (slash > 0) return parse(t.slice(0, slash)).div(parse(t.slice(slash + 1)));
    const m = t.match(DECIMAL);
    if (!m || (m[2] === '' && (m[3] === undefined || m[3] === ''))) throw new SyntaxError('Not a decimal number: ' + text);
    const frac = m[3] || '';
    let n = BigInt((m[2] || '0') + frac);
    if (m[1] === '-') n = -n;
    const exp = (m[4] ? parseInt(m[4], 10) : 0) - frac.length;
    if (Math.abs(exp) > 100000) throw new RangeError('Exponent too large: ' + text);
    return exp >= 0 ? make(n * pow10(exp)) : make(n, pow10(-exp));
  }

  /* The exact value of a finite double. */
  function fromNumber(x) {
    if (!isFinite(x)) throw new RangeError('Not a finite number: ' + x);
    if (Number.isInteger(x)) return make(BigInt(x));
    // A double is m × 2^e; find it through its exact binary expansion.
    let e = 0;
    let m = x;
    while (!Number.isInteger(m)) { m *= 2; e++; }
    return make(BigInt(m), BigInt(2) ** BigInt(e));
  }

  const isFraction = (x) => x instanceof Frac;

  make.parse = parse;
  make.fromNumber = fromNumber;
  make.isFraction = isFraction;
  make.ZERO = make(0);
  make.ONE = make(1);
  return make;
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Fraction;
