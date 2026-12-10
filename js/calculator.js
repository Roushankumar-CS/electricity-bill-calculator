(function (global) {
  'use strict';

  const VC = (global.VoiceCalc = global.VoiceCalc || {});

  function tokenize(expr) {
    const tokens = [];
    const s = String(expr || '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').trim();
    let i = 0;

    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        let num = '';
        let dots = 0;
        while (i < s.length && ((s[i] >= '0' && s[i] <= '9') || s[i] === '.')) {
          if (s[i] === '.') dots++;
          if (dots > 1) throw new Error('Invalid decimal number');
          num += s[i++];
        }
        if (num === '.') throw new Error('Invalid decimal point');
        tokens.push({ type: 'num', value: parseFloat(num) });
        continue;
      }
      if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '(' || ch === ')') {
        tokens.push({ type: 'op', value: ch });
        i++;
        continue;
      }
      throw new Error('Unexpected character: ' + ch);
    }
    return tokens;
  }

  function evaluate(expr) {
    const tokens = tokenize(expr);
    if (!tokens.length) return null;

    let pos = 0;
    function peek() {
      return tokens[pos] || null;
    }
    function consume() {
      return tokens[pos++];
    }

    function parseExpression() {
      let left = parseTerm();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parseUnary();
      while (true) {
        const next = peek();
        if (next && next.type === 'op' && (next.value === '*' || next.value === '/')) {
          const op = consume().value;
          const right = parseUnary();
          if (op === '/') {
            if (right === 0) throw new Error('Division by zero');
            left = left / right;
          } else {
            left = left * right;
          }
        } else if (next && (next.type === 'num' || (next.type === 'op' && next.value === '('))) {
          // Implicit multiplication: e.g., 2(3+4) or (2)(3)
          const right = parseUnary();
          left = left * right;
        } else {
          break;
        }
      }
      return left;
    }

    function parseUnary() {
      const next = peek();
      if (next && next.type === 'op' && (next.value === '+' || next.value === '-')) {
        const op = consume().value;
        const val = parseUnary();
        return op === '-' ? -val : val;
      }
      return parsePostfix();
    }

    function parsePostfix() {
      let val = parsePrimary();
      while (peek() && peek().type === 'op' && peek().value === '%') {
        consume();
        val = val / 100;
      }
      return val;
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of expression');
      if (tok.type === 'num') {
        consume();
        return tok.value;
      }
      if (tok.type === 'op' && tok.value === '(') {
        consume();
        const val = parseExpression();
        const close = peek();
        if (!close || close.type !== 'op' || close.value !== ')') {
          throw new Error('Missing closing parenthesis');
        }
        consume();
        return val;
      }
      throw new Error('Unexpected token: ' + tok.value);
    }

    const result = parseExpression();
    if (pos < tokens.length) {
      throw new Error('Unexpected token: ' + tokens[pos].value);
    }
    if (!Number.isFinite(result)) {
      throw new Error('Result is out of range');
    }
    return cleanFloat(result);
  }

  function cleanFloat(num) {
    if (Object.is(num, -0) || num === 0) return 0;
    const rounded = Number(num.toPrecision(12));
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  function formatDisplayNumber(num) {
    if (num === null || num === undefined || num === '') return '0';
    if (typeof num === 'string') return num;
    if (!Number.isFinite(num)) return 'Error';
    const cleaned = cleanFloat(num);
    return String(cleaned);
  }

  function formatExpressionForDisplay(expr) {
    return String(expr || '')
      .replace(/\*/g, '×')
      .replace(/\//g, '÷');
  }

  VC.Calculator = {
    evaluate,
    cleanFloat,
    formatDisplayNumber,
    formatExpressionForDisplay
  };
})(typeof window !== 'undefined' ? window : globalThis);
