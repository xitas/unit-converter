/* Reading what people type, beyond plain numbers: simple math (+ − × ÷
   and parentheses), fractions (1/3), mixed numbers (1 1/2), and mixed
   units (5 ft 3 in, 1h 30min). Exposes one global, Expression. No DOM, so
   it also loads in Node. Uses Fraction, Units, Convert, NumberText and
   Search (loaded before it).

   A small hand-written parser: text is never run as code, and every
   value stays an exact fraction. */
var Expression = (function () {
  'use strict';

  const F = typeof Fraction !== 'undefined' ? Fraction : require('./fraction.js');
  const Conv = typeof Convert !== 'undefined' ? Convert : require('./convert.js');
  const NT = typeof NumberText !== 'undefined' ? NumberText : require('./number.js');
  const S = typeof Search !== 'undefined' ? Search : require('./search.js');

  const MAX_LENGTH = 200;
  const MAX_DEPTH = 20;
  const OPS = { '+': '+', '-': '-', '\u2212': '-', '*': '*', '\u00D7': '*', '/': '/', '\u00F7': '/', '(': '(', ')': ')' };
  const SPACE = /[\s\u00A0\u2009\u202F]/;

  /* A number at text[pos…] with this decimal separator: digits, thousands
     groups of three (with the other separator or a space), a decimal
     part and an exponent. Returns its text, or null. */
  const NUMBER = {};
  function numberPattern(decimal) {
    if (NUMBER[decimal]) return NUMBER[decimal];
    const d = decimal === '.' ? '\\.' : ',';
    const g = decimal === '.' ? ',' : '\\.';
    const groups = '\\d{1,3}(?:' + g + '\\d{3})+(?!\\d)|\\d{1,3}(?:[ \\u00A0\\u2009\\u202F]\\d{3})+(?!\\d)';
    NUMBER[decimal] = new RegExp('^(?:(?:' + groups + '|\\d+)(?:' + d + '\\d*)?|' + d + '\\d+)(?:[eE][+-]?\\d+)?');
    return NUMBER[decimal];
  }

  class ReadError extends Error {}
  const fail = (message) => { throw new ReadError(message); };
  const quote = (t) => '\u201C' + t + '\u201D';

  /* Splits text into numbers, operators and words. A word is a unit name
     (the longest one known in the category) or an unknown run of letters. */
  function tokenize(text, decimal, category) {
    const tokens = [];
    let pos = 0;
    let space = false;
    while (pos < text.length) {
      const ch = text[pos];
      if (SPACE.test(ch)) { space = true; pos++; continue; }
      const num = text.slice(pos).match(numberPattern(decimal));
      if (num) {
        const t = num[0];
        const exp = t.match(/[eE]([+-]?\d+)$/);
        if (exp && Math.abs(Number(exp[1])) > 1000) fail('This number is too large.');
        const read = NT.read(t, decimal);
        if (read.value === undefined) fail('Can\u2019t read the number ' + t + '.');
        tokens.push({ type: 'num', text: t, value: read.value, integer: /^\d+$/.test(t), space });
        pos += t.length;
      } else if (OPS[ch]) {
        tokens.push({ type: 'op', op: OPS[ch], text: ch, space });
        pos++;
      } else {
        const unit = category && S.matchAt(text, pos, category);
        if (unit) {
          tokens.push({ type: 'unit', unit: unit.unit, text: text.substr(pos, unit.length), space });
          pos += unit.length;
        } else {
          const word = text.slice(pos).match(/^[\p{L}\p{M}°µ'"_$]+/u);
          if (!word) fail('Unexpected ' + quote(ch) + '.');
          tokens.push({ type: 'word', text: word[0], space });
          pos += word[0].length;
        }
      }
      space = false;
    }
    return tokens;
  }

  /* An unknown word: say what it might be. */
  function unknown(word, category) {
    if (category) {
      const elsewhere = S.lookupAll(word).filter((x) => x.category !== category);
      if (elsewhere.length) return word + ' isn\u2019t a unit of ' + category.label.toLowerCase() + '.';
      const near = S.suggest(word, category);
      return 'Unknown unit ' + word + (near ? ' \u2014 did you mean ' + near + '?' : '.');
    }
    return 'Unknown word ' + word + '.';
  }

  /* Recursive descent over the tokens:
       expr   := term (('+' | '-') term)*
       term   := factor (('*' | '/') factor)*
       factor := ('+' | '-') factor | primary
       primary:= number [fraction part of a mixed number] | '(' expr ')'  */
  function Parser(tokens, category) {
    this.t = tokens;
    this.i = 0;
    this.depth = 0;
    this.category = category;
  }
  Parser.prototype.peek = function () { return this.t[this.i]; };
  Parser.prototype.isOp = function (op) { const x = this.t[this.i]; return x && x.type === 'op' && x.op === op; };
  Parser.prototype.describe = function (tok) {
    if (!tok) return 'the end';
    return quote(tok.text);
  };
  Parser.prototype.expr = function () {
    if (++this.depth > MAX_DEPTH) fail('Too many parentheses.');
    let v = this.term();
    while (this.isOp('+') || this.isOp('-')) {
      const op = this.t[this.i++];
      const r = this.term(op);
      v = op.op === '+' ? v.add(r) : v.sub(r);
    }
    this.depth--;
    return v;
  };
  Parser.prototype.term = function (after) {
    let v = this.factor(after);
    while (this.isOp('*') || this.isOp('/')) {
      const op = this.t[this.i++];
      const r = this.factor(op);
      if (op.op === '/') {
        if (r.isZero()) fail('Can\u2019t divide by zero.');
        v = v.div(r);
      } else v = v.mul(r);
    }
    return v;
  };
  Parser.prototype.factor = function (after) {
    if (this.isOp('-')) { const op = this.t[this.i++]; return this.factor(op).neg(); }
    if (this.isOp('+')) { const op = this.t[this.i++]; return this.factor(op); }
    return this.primary(after);
  };
  Parser.prototype.primary = function (after) {
    const tok = this.t[this.i];
    if (!tok) fail(after ? 'Something is missing after ' + quote(after.text) + '.' : 'Enter a number.');
    if (tok.type === 'num') {
      this.i++;
      // A mixed number: a whole number, a space, then a fraction (1 1/2).
      const n = this.t[this.i];
      const slash = this.t[this.i + 1];
      const d = this.t[this.i + 2];
      if (tok.integer && n && n.type === 'num' && n.integer && n.space &&
          slash && slash.type === 'op' && slash.op === '/' && !slash.space &&
          d && d.type === 'num' && d.integer && !d.space) {
        if (d.value.isZero()) fail('Can\u2019t divide by zero.');
        this.i += 3;
        return tok.value.add(n.value.div(d.value));
      }
      return tok.value;
    }
    if (tok.type === 'op' && tok.op === '(') {
      this.i++;
      if (this.isOp(')')) fail('Empty parentheses.');
      const v = this.expr();
      if (!this.isOp(')')) fail('Missing ' + quote(')') + '.');
      this.i++;
      return v;
    }
    if (tok.type === 'word') fail(unknown(tok.text, this.category));
    if (tok.type === 'unit') fail('Put a number before ' + tok.text + '.');
    fail('Unexpected ' + quote(tok.text) + (after ? ' after ' + quote(after.text) : '') + '.');
  };

  /* Pure math: the whole text is one expression. */
  function readMath(tokens) {
    const p = new Parser(tokens, null);
    const v = p.expr();
    const rest = p.peek();
    if (rest) {
      if (rest.type === 'op' && rest.op === ')') fail('Unexpected ' + quote(')') + ': no ' + quote('(') + ' to close.');
      if (rest.type === 'num') fail('Missing an operator before ' + rest.text + '.');
      if (rest.type === 'word') fail(unknown(rest.text, null));
      fail('Unexpected ' + quote(rest.text) + '.');
    }
    return v;
  }

  /* Mixed units: amounts each followed by a unit, added up and converted
     to the target unit. An amount is a number, a mixed number, a fraction
     or an expression in parentheses; a sign in front applies to the whole. */
  function readUnits(tokens, category, target) {
    const p = new Parser(tokens, category);
    let sign = 1;
    if (p.isOp('-')) { sign = -1; p.i++; } else if (p.isOp('+')) p.i++;
    let total = F.ZERO;
    const parts = [];
    while (p.peek()) {
      if (parts.length && p.isOp('+')) p.i++;
      const start = p.peek();
      if (start && start.type === 'unit') fail('Put a number before ' + start.text + '.');
      const from = p.i;
      const amount = p.term();
      const u = p.peek();
      if (!u) fail('Add a unit after ' + quote(tokens.slice(0, p.i).map((t) => t.text).join(' ')) + ', or leave units out altogether.');
      if (u.type === 'word') fail(unknown(u.text, category));
      if (u.type !== 'unit') fail('Unexpected ' + quote(u.text) + '.');
      p.i++;
      if (u.unit.reciprocal || u.unit.offset) {
        if (parts.length || p.peek()) fail(u.text + ' can\u2019t be added to other units.');
      }
      parts.push(u.unit);
      const converted = Conv.convert(sign < 0 ? amount.neg() : amount, u.unit, target);
      if (converted === null) {
        const said = tokens.slice(from, p.i).map((x) => x.text).join(' ');
        fail(said + ' can\u2019t be converted to ' + target.sym + ': it would be infinite.');
      }
      total = parts.length === 1 && (u.unit.offset || u.unit.reciprocal) ? converted : total.add(converted);
    }
    if (!parts.length) fail('Enter a number.');
    return { value: total, units: parts };
  }

  /* Reads a box. Options: decimal ('.' or ','), category and unit (the
     box's unit). Returns { value } for a plain number; { value, note }
     for math or units, where note says how it was read; { empty: true };
     or { error }. */
  function read(text, options) {
    const o = options || {};
    const decimal = o.decimal === ',' ? ',' : '.';
    const plain = NT.read(text, decimal);
    if (plain.value !== undefined || plain.empty) return plain;
    const t = String(text).trim();
    // Plain-number problems (1,5 or 0x10) keep their own message: text
    // made only of what a plain number may hold goes no further.
    const body = t.replace(/^[+-]/, '');
    const onlyNumberChars = !/[^0-9.,\s\u00A0\u2009\u202F+\-eE]/.test(body) && !/(^|[^eE])[+-]/.test(body);
    if (/^[+-]?0[xbo]/i.test(t) || onlyNumberChars) return plain;
    if (t.length > MAX_LENGTH) return { error: 'This is too long to read.' };
    try {
      const tokens = tokenize(t, decimal, o.category || null);
      if (tokens.some((x) => x.type === 'unit') || (o.category && tokens.some((x) => x.type === 'word'))) {
        if (!o.category || !o.unit) return { error: 'Units can\u2019t be read here.' };
        const r = readUnits(tokens, o.category, o.unit);
        return { value: r.value, note: 'units', units: r.units };
      }
      return { value: readMath(tokens), note: 'math' };
    } catch (e) {
      if (e instanceof ReadError) return { error: e.message };
      throw e;
    }
  }

  // The separator word, between spaces that stay free for the next match
  // ("5 in in cm" has two candidates).
  const QUICK = /(?<=\s)(?:to|in|into|as|->|\u2192|=)(?=\s)/gi;

  /* A quick conversion typed in the search box, such as "5 km to mi",
     "100 f in c" or "5 ft 3 in to cm". Returns null when the text isn't
     one, { error } when it is but can't be done, or { category, from,
     to, amount, result, left }: amount is in the From unit, result in
     the To unit, and left is the text before the separator. */
  function quick(text, options) {
    const o = options || {};
    const t = String(text).trim();
    if (!t || t.length > MAX_LENGTH) return null;
    let found = null;
    let separators = 0;
    for (const m of t.matchAll(QUICK)) {
      separators++;
      const left = t.slice(0, m.index).trim();
      const right = t.slice(m.index + m[0].length).trim();
      if (!left || !right || !/\d/.test(left)) continue;
      const targets = S.lookupAll(right);
      if (!targets.length) continue;
      for (const { category, unit: to } of targets) {
        const r = read(left, { category, unit: to, decimal: o.decimal });
        if (r.value === undefined || !r.units) {
          if (r.error && !found) found = { error: r.error };
          continue;
        }
        const from = r.units[0];
        const amount = from === to ? r.value : Conv.convert(r.value, to, from);
        return { category, from, to, amount, result: r.value, left };
      }
      // Both sides name units, but never in the same category.
      const leftUnit = left.replace(/^[^\p{L}°µ'"]*/u, '').trim();
      const shared = S.lookupAll(leftUnit).some((x) => targets.some((y) => y.category === x.category));
      if (S.lookupAll(leftUnit).length && !shared) found = { error: leftUnit + ' and ' + right + ' measure different things.' };
    }
    return separators ? found : null;
  }

  return { read, quick, MAX_LENGTH };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Expression;
