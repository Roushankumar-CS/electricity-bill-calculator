(function () {
  'use strict';

  const VC = globalThis.VoiceCalc;
  let passed = 0;
  let failed = 0;

  function assertEqual(actual, expected, label) {
    if (actual === expected) {
      passed++;
    } else {
      failed++;
      print(`FAIL: ${label}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`);
    }
  }

  function assertThrows(fn, label) {
    try {
      fn();
      failed++;
      print(`FAIL: ${label} (expected throw, did not throw)`);
    } catch (e) {
      passed++;
    }
  }

  // 1. Calculator tests
  assertEqual(VC.Calculator.evaluate('2 + 3 * 4'), 14, 'calc precedence');
  assertEqual(VC.Calculator.evaluate('(2 + 3) * 4'), 20, 'calc parens');
  assertEqual(VC.Calculator.evaluate('2(3 + 4)'), 14, 'calc implicit mult');
  assertEqual(VC.Calculator.evaluate('0.1 + 0.2'), 0.3, 'calc float precision');
  assertEqual(VC.Calculator.evaluate('50% * 240'), 120, 'calc percent');
  assertEqual(VC.Calculator.evaluate('-5 + 12'), 7, 'calc unary minus');
  assertThrows(() => VC.Calculator.evaluate('10 / 0'), 'calc div by zero');

  // 2. Number to words across all 10 languages
  assertEqual(VC.numberToWords(0, 'en').text, 'zero', 'en 0');
  assertEqual(VC.numberToWords(1234.56, 'en').text, 'one thousand two hundred thirty-four point five six', 'en 1234.56');
  assertEqual(VC.numberToWords(-42, 'en').text, 'negative forty-two', 'en -42');

  assertEqual(VC.numberToWords(100, 'es').text, 'cien', 'es 100');
  assertEqual(VC.numberToWords(125, 'es').text, 'ciento veinticinco', 'es 125');
  assertEqual(VC.numberToWords(1000, 'es').text, 'mil', 'es 1000');

  assertEqual(VC.numberToWords(71, 'fr').text, 'soixante et onze', 'fr 71');
  assertEqual(VC.numberToWords(80, 'fr').text, 'quatre-vingts', 'fr 80');
  assertEqual(VC.numberToWords(81, 'fr').text, 'quatre-vingt-un', 'fr 81');

  assertEqual(VC.numberToWords(21, 'de').text, 'einundzwanzig', 'de 21');
  assertEqual(VC.numberToWords(101, 'de').text, 'einhunderteins', 'de 101');

  assertEqual(VC.numberToWords(100000, 'hi').text, 'एक लाख', 'hi 100000');
  assertEqual(VC.numberToWords(25, 'hi').translit, 'pachchees', 'hi 25 translit');

  assertEqual(VC.numberToWords(325, 'ja').text, '三百二十五', 'ja 325');
  assertEqual(VC.numberToWords(300, 'ja').translit, 'sanbyaku', 'ja 300 sanbyaku');

  assertEqual(VC.numberToWords(15, 'zh').text, '十五', 'zh 15');
  assertEqual(VC.numberToWords(1005, 'zh').text, '一千零五', 'zh 1005');

  assertEqual(VC.numberToWords(100, 'pt').text, 'cem', 'pt 100');
  assertEqual(VC.numberToWords(25, 'pt').text, 'vinte e cinco', 'pt 25');

  assertEqual(VC.numberToWords(21, 'it').text, 'ventuno', 'it 21');
  assertEqual(VC.numberToWords(28, 'it').text, 'ventotto', 'it 28');

  assertEqual(VC.numberToWords(25, 'ar').text, 'خمسة وعشرون', 'ar 25');

  // 3. Digit-by-digit words
  assertEqual(VC.numberToDigitWords('-40.5', 'en').text, 'negative four zero point five', 'en digit words');
  assertEqual(VC.numberToDigitWords('123', 'es').text, 'uno dos tres', 'es digit words');

  // 4. Words to number parser
  assertEqual(VC.wordsToNumber('two hundred forty five').value, '245', 'parse en cardinal');
  assertEqual(VC.wordsToNumber('one hundred and five').value, '105', 'parse en with and');
  assertEqual(VC.wordsToNumber('seven zero nine point four').value, '709.4', 'parse en digit sequence');
  assertEqual(VC.wordsToNumber('mil doscientos treinta').value, '1230', 'parse es cardinal');
  assertEqual(VC.wordsToNumber('vingt-cinq').value, '25', 'parse fr 25');
  assertEqual(VC.wordsToNumber('fünfundzwanzig').value, '25', 'parse de compound 25');
  assertEqual(VC.wordsToNumber('zweihundert').value, '200', 'parse de 200');
  assertEqual(VC.wordsToNumber('पाँच सौ बीस').value, '520', 'parse hi 520');
  assertEqual(VC.wordsToNumber('三百四十五').value, '345', 'parse cjk 345');

  // 5. Voice command parser
  const v1 = VC.parseVoiceCommand('twenty five times four plus twelve', 'en');
  assertEqual(v1.type, 'expression', 'voice expr type');
  assertEqual(VC.Calculator.evaluate(v1.expression), 112, 'voice expr eval');

  const v2 = VC.parseVoiceCommand('one hundred and five times two', 'en');
  assertEqual(VC.Calculator.evaluate(v2.expression), 210, 'voice and inside number');

  const v3 = VC.parseVoiceCommand('50 percent of 240', 'en');
  assertEqual(VC.Calculator.evaluate(v3.expression), 120, 'voice percent of');

  const v4 = VC.parseVoiceCommand('translate 2026 to spanish', 'en');
  assertEqual(v4.type, 'translate', 'voice translate type');
  assertEqual(v4.value, '2026', 'voice translate value');
  assertEqual(v4.targetLang, 'es', 'voice translate targetLang');

  const v5 = VC.parseVoiceCommand('veinticinco por cuatro más doce', 'es');
  assertEqual(v5.type, 'expression', 'voice es expr type');
  assertEqual(VC.Calculator.evaluate(v5.expression), 112, 'voice es expr eval');

  const v6 = VC.parseVoiceCommand('clear', 'en');
  assertEqual(v6.type, 'clear', 'voice clear');

  print(`Tests complete: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    throw new Error(`${failed} test(s) failed`);
  }
})();
