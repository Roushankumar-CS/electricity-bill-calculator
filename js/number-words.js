(function (global) {
  'use strict';

  const VC = (global.VoiceCalc = global.VoiceCalc || {});

  function normalizeNumberString(input) {
    if (input === null || input === undefined) return null;
    let str = String(input).trim().replace(/,/g, '');
    if (!str) return null;
    if (str === 'Infinity' || str === '-Infinity' || str === 'NaN') return null;

    // Handle scientific notation if present
    if (/^[+-]?\d+(\.\d+)?[eE][+-]?\d+$/.test(str)) {
      const n = Number(str);
      if (!Number.isFinite(n)) return null;
      str = n.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 12 });
    }

    const match = str.match(/^([+-])?(\d+)(?:\.(\d+))?$/);
    if (!match) return null;

    const negative = match[1] === '-';
    let intPart = match[2].replace(/^0+(?=\d)/, '');
    let decPart = match[3] ? match[3].replace(/0+$/, '') : '';

    if (intPart === '0' && !decPart) {
      return { negative: false, intPart: '0', decPart: '' };
    }
    return { negative, intPart, decPart };
  }

  function numberToDigitWords(input, langCode) {
    const lang = VC.LANGUAGES[langCode] || VC.LANGUAGES.en;
    const raw = String(input === null || input === undefined ? '' : input).trim();
    if (!raw) return { text: '', translit: '' };

    const norm = normalizeNumberString(raw);
    const source = norm
      ? (norm.negative ? '-' : '') + norm.intPart + (norm.decPart ? '.' + norm.decPart : '')
      : raw;

    const words = [];
    const translitWords = [];
    for (const ch of source) {
      if (ch >= '0' && ch <= '9') {
        const idx = Number(ch);
        words.push(lang.digits[idx]);
        if (lang.digitsTranslit) translitWords.push(lang.digitsTranslit[idx]);
      } else if (ch === '.' || ch === ',') {
        words.push(lang.pointWord);
        if (lang.pointTranslit) translitWords.push(lang.pointTranslit);
      } else if (ch === '-') {
        words.push(lang.minusWord);
        if (lang.minusTranslit) translitWords.push(lang.minusTranslit);
      }
    }

    const sep = langCode === 'zh' || langCode === 'ja' ? ' ' : ' ';
    return {
      text: words.join(sep),
      translit: translitWords.length ? translitWords.join(' ') : ''
    };
  }

  // ---------------- ENGLISH ----------------
  function intToEnglish(n) {
    if (n === 0n) return 'zero';
    const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
      'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
    const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    const scales = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion'];

    function under1000(num) {
      const parts = [];
      const h = Math.floor(num / 100);
      const rem = num % 100;
      if (h > 0) parts.push(ones[h] + ' hundred');
      if (rem >= 20) {
        const t = Math.floor(rem / 10);
        const u = rem % 10;
        parts.push(u > 0 ? tens[t] + '-' + ones[u] : tens[t]);
      } else if (rem > 0) {
        parts.push(ones[rem]);
      }
      return parts.join(' ');
    }

    const groups = [];
    let idx = 0;
    while (n > 0n) {
      const chunk = Number(n % 1000n);
      if (chunk > 0) {
        const scale = idx < scales.length ? scales[idx] : ('×10^' + (idx * 3));
        groups.unshift(scale ? under1000(chunk) + ' ' + scale : under1000(chunk));
      }
      n = n / 1000n;
      idx++;
    }
    return groups.join(' ');
  }

  // ---------------- SPANISH ----------------
  function intToSpanish(n) {
    if (n === 0n) return 'cero';
    const units = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
    const teens = ['diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve'];
    const twenties = ['veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
    const tens = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
    const hundreds = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

    function under1000(num, apocopate) {
      if (num === 0) return '';
      if (num === 100) return 'cien';
      const parts = [];
      const h = Math.floor(num / 100);
      const rem = num % 100;
      if (h > 0) parts.push(hundreds[h]);
      if (rem >= 1 && rem <= 9) {
        parts.push(apocopate && rem === 1 ? 'un' : units[rem]);
      } else if (rem >= 10 && rem <= 19) {
        parts.push(teens[rem - 10]);
      } else if (rem >= 20 && rem <= 29) {
        if (apocopate && rem === 21) parts.push('veintiún');
        else parts.push(twenties[rem - 20]);
      } else if (rem >= 30) {
        const t = Math.floor(rem / 10);
        const u = rem % 10;
        if (u === 0) parts.push(tens[t]);
        else parts.push(tens[t] + ' y ' + (apocopate && u === 1 ? 'un' : units[u]));
      }
      return parts.join(' ');
    }

    const scaleNames = [
      ['', ''],
      ['mil', 'mil'],
      ['millón', 'millones'],
      ['mil millones', 'mil millones'],
      ['billón', 'billones']
    ];

    const parts = [];
    let idx = 0;
    while (n > 0n) {
      const chunk = Number(n % 1000n);
      if (chunk > 0) {
        if (idx === 0) {
          parts.unshift(under1000(chunk, false));
        } else if (idx === 1) {
          parts.unshift(chunk === 1 ? 'mil' : under1000(chunk, true) + ' mil');
        } else {
          const s = scaleNames[idx] || ['×10^' + (idx * 3), '×10^' + (idx * 3)];
          const word = chunk === 1 ? s[0] : s[1];
          parts.unshift(under1000(chunk, true) + ' ' + word);
        }
      }
      n = n / 1000n;
      idx++;
    }
    return parts.join(' ');
  }

  // ---------------- FRENCH ----------------
  function intToFrench(n) {
    if (n === 0n) return 'zéro';
    const units = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf',
      'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
    const tens = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];

    function under100(num) {
      if (num < 20) return units[num];
      if (num < 70) {
        const t = Math.floor(num / 10);
        const u = num % 10;
        if (u === 0) return tens[t];
        if (u === 1) return tens[t] + ' et un';
        return tens[t] + '-' + units[u];
      }
      if (num < 80) {
        const u = num - 60;
        if (u === 11) return 'soixante et onze';
        return 'soixante-' + units[u];
      }
      const u = num - 80;
      if (u === 0) return 'quatre-vingts';
      return 'quatre-vingt-' + units[u];
    }

    function under1000(num, allowPluralCent) {
      const h = Math.floor(num / 100);
      const rem = num % 100;
      const parts = [];
      if (h === 1) {
        parts.push('cent');
      } else if (h > 1) {
        parts.push(units[h] + (rem === 0 && allowPluralCent ? ' cents' : ' cent'));
      }
      if (rem > 0) parts.push(under100(rem));
      return parts.join(' ');
    }

    const scales = ['', 'mille', 'million', 'milliard', 'billion'];
    const parts = [];
    let idx = 0;
    while (n > 0n) {
      const chunk = Number(n % 1000n);
      if (chunk > 0) {
        if (idx === 0) {
          parts.unshift(under1000(chunk, true));
        } else if (idx === 1) {
          parts.unshift(chunk === 1 ? 'mille' : under1000(chunk, false) + ' mille');
        } else {
          const s = idx < scales.length ? scales[idx] : ('×10^' + (idx * 3));
          parts.unshift(under1000(chunk, false) + ' ' + s + (chunk > 1 ? 's' : ''));
        }
      }
      n = n / 1000n;
      idx++;
    }
    return parts.join(' ');
  }

  // ---------------- GERMAN ----------------
  function intToGerman(n) {
    if (n === 0n) return 'null';
    const ones = ['', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun',
      'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
    const tens = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];

    function under1000(num, isStandalone) {
      if (num === 0) return '';
      const h = Math.floor(num / 100);
      const rem = num % 100;
      let res = '';
      if (h > 0) {
        res += (h === 1 ? 'ein' : ones[h]) + 'hundert';
      }
      if (rem > 0) {
        if (rem < 20) {
          res += (rem === 1 && !isStandalone) ? 'ein' : ones[rem];
        } else {
          const t = Math.floor(rem / 10);
          const u = rem % 10;
          res += u > 0 ? (u === 1 ? 'ein' : ones[u]) + 'und' + tens[t] : tens[t];
        }
      }
      return res;
    }

    const bigScales = [
      ['Million', 'Millionen'],
      ['Milliarde', 'Milliarden'],
      ['Billion', 'Billionen']
    ];

    const parts = [];
    let idx = 0;
    while (n > 0n) {
      const chunk = Number(n % 1000n);
      if (chunk > 0) {
        if (idx === 0) {
          parts.unshift(under1000(chunk, true));
        } else if (idx === 1) {
          parts.unshift(chunk === 1 ? 'eintausend' : under1000(chunk, false) + 'tausend');
        } else {
          const pair = bigScales[idx - 2] || ['×10^' + (idx * 3), '×10^' + (idx * 3)];
          if (chunk === 1) {
            parts.unshift('eine ' + pair[0]);
          } else {
            parts.unshift(under1000(chunk, false) + ' ' + pair[1]);
          }
        }
      }
      n = n / 1000n;
      idx++;
    }
    return parts.join(' ');
  }

  // ---------------- HINDI (Devanagari + Transliteration) ----------------
  const HI_0_99 = [
    ['शून्य', 'shunya'], ['एक', 'ek'], ['दो', 'do'], ['तीन', 'teen'], ['चार', 'chaar'],
    ['पाँच', 'paanch'], ['छह', 'chhah'], ['सात', 'saat'], ['आठ', 'aath'], ['नौ', 'nau'],
    ['दस', 'das'], ['ग्यारह', 'gyaarah'], ['बारह', 'baarah'], ['तेरह', 'terah'], ['चौदह', 'chaudah'],
    ['पंद्रह', 'pandrah'], ['सोलह', 'solah'], ['सत्रह', 'satrah'], ['अठारह', 'athaarah'], ['उन्नीस', 'unnees'],
    ['बीस', 'bees'], ['इक्कीस', 'ikkees'], ['बाईस', 'baais'], ['तेईस', 'teis'], ['चौबीस', 'chaubees'],
    ['पच्चीस', 'pachchees'], ['छब्बीस', 'chhabbees'], ['सत्ताईस', 'sattaais'], ['अट्ठाईस', 'atthaais'], ['उनतीस', 'untees'],
    ['तीस', 'tees'], ['इकतीस', 'iktees'], ['बत्तीस', 'battees'], ['तैंतीस', 'taintees'], ['चौंतीस', 'chauntees'],
    ['पैंतीस', 'paintees'], ['छत्तीस', 'chhattees'], ['सैंतीस', 'saintees'], ['अड़तीस', 'adtees'], ['उनतालीस', 'untaalees'],
    ['चालीस', 'chaalees'], ['इकतालीस', 'iktaalees'], ['बयालीस', 'bayaalees'], ['तैंतालीस', 'taintaalees'], ['चवालीस', 'chawaalees'],
    ['पैंतालीस', 'paintaalees'], ['छियालीस', 'chhiyaalees'], ['सैंतालीस', 'saintaalees'], ['अड़तालीस', 'adtaalees'], ['उनचास', 'unchaas'],
    ['पचास', 'pachaas'], ['इक्यावन', 'ikyaawan'], ['बावन', 'baawan'], ['तिरेपन', 'tirepan'], ['चौवन', 'chauwan'],
    ['पचपन', 'pachpan'], ['छप्पन', 'chhappan'], ['सत्तावन', 'sattaawan'], ['अट्ठावन', 'atthaawan'], ['उनसठ', 'unsath'],
    ['साठ', 'saath'], ['इकसठ', 'iksath'], ['बासठ', 'baasath'], ['तिरेसठ', 'tiresath'], ['चौंसठ', 'chaunsath'],
    ['पैंसठ', 'painsath'], ['छियासठ', 'chhiyaasath'], ['सड़सठ', 'sadsath'], ['अड़सठ', 'adsath'], ['उनहत्तर', 'unhattar'],
    ['सत्तर', 'sattar'], ['इकहत्तर', 'ikhattar'], ['बहत्तर', 'bahattar'], ['तिहत्तर', 'tihattar'], ['चौहत्तर', 'chauhattar'],
    ['पचहत्तर', 'pachhattar'], ['छिहत्तर', 'chhihattar'], ['सतहत्तर', 'satahattar'], ['अठहत्तर', 'athahattar'], ['उनासी', 'unaasi'],
    ['अस्सी', 'assi'], ['इक्यासी', 'ikyaasi'], ['बयासी', 'bayaasi'], ['तिरासी', 'tiraasi'], ['चौरासी', 'chauraasi'],
    ['पचासी', 'pachaasi'], ['छियासी', 'chhiyaasi'], ['सत्तासी', 'sattaasi'], ['अट्ठासी', 'atthaasi'], ['नवासी', 'nawaasi'],
    ['नब्बे', 'nabbe'], ['इक्यानवे', 'ikyaanwe'], ['बानवे', 'baanwe'], ['तिरानवे', 'tiraanwe'], ['चौरानवे', 'chauraanwe'],
    ['पचानवे', 'pachaanwe'], ['छियानवे', 'chhiyaanwe'], ['सत्तानवे', 'sattaanwe'], ['अट्ठानवे', 'atthaanwe'], ['निन्यानवे', 'ninyaanwe']
  ];

  function intToHindi(n) {
    if (n === 0n) return { text: HI_0_99[0][0], translit: HI_0_99[0][1] };

    function under1000(num) {
      const h = Math.floor(num / 100);
      const rem = num % 100;
      const tParts = [];
      const trParts = [];
      if (h > 0) {
        tParts.push(HI_0_99[h][0] + ' सौ');
        trParts.push(HI_0_99[h][1] + ' sau');
      }
      if (rem > 0) {
        tParts.push(HI_0_99[rem][0]);
        trParts.push(HI_0_99[rem][1]);
      }
      return { text: tParts.join(' '), translit: trParts.join(' ') };
    }

    // Indian numbering system: 1000 (हज़ार), 100000 (लाख), 10000000 (करोड़), 1000000000 (अरब), 10^11 (खरब)
    const indianScales = [
      ['हज़ार', 'hazaar'],
      ['लाख', 'laakh'],
      ['करोड़', 'karod'],
      ['अरब', 'arab'],
      ['खरब', 'kharab']
    ];

    const textParts = [];
    const translitParts = [];

    const last3 = Number(n % 1000n);
    n = n / 1000n;
    if (last3 > 0) {
      const u = under1000(last3);
      textParts.unshift(u.text);
      translitParts.unshift(u.translit);
    }

    let idx = 0;
    while (n > 0n) {
      const chunk = Number(n % 100n);
      if (chunk > 0) {
        const s = indianScales[idx] || ['×10^' + (3 + idx * 2), '×10^' + (3 + idx * 2)];
        textParts.unshift(HI_0_99[chunk][0] + ' ' + s[0]);
        translitParts.unshift(HI_0_99[chunk][1] + ' ' + s[1]);
      }
      n = n / 100n;
      idx++;
    }
    return { text: textParts.join(' '), translit: translitParts.join(' ') };
  }

  // ---------------- JAPANESE ----------------
  function intToJapanese(n) {
    if (n === 0n) return { text: '零', translit: 'zero' };
    const kDigits = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const rDigits = ['', 'ichi', 'ni', 'san', 'yon', 'go', 'roku', 'nana', 'hachi', 'kyuu'];
    const scales = [
      ['', ''],
      ['万', 'man'],
      ['億', 'oku'],
      ['兆', 'chou'],
      ['京', 'kei']
    ];

    function under10000(num) {
      const th = Math.floor(num / 1000);
      const h = Math.floor((num % 1000) / 100);
      const t = Math.floor((num % 100) / 10);
      const u = num % 10;
      let k = '';
      const r = [];

      if (th > 0) {
        k += (th === 1 ? '' : kDigits[th]) + '千';
        if (th === 1) r.push('sen');
        else if (th === 3) r.push('sanzen');
        else if (th === 8) r.push('hassen');
        else r.push(rDigits[th] + 'sen');
      }
      if (h > 0) {
        k += (h === 1 ? '' : kDigits[h]) + '百';
        if (h === 1) r.push('hyaku');
        else if (h === 3) r.push('sanbyaku');
        else if (h === 6) r.push('roppyaku');
        else if (h === 8) r.push('happyaku');
        else r.push(rDigits[h] + 'hyaku');
      }
      if (t > 0) {
        k += (t === 1 ? '' : kDigits[t]) + '十';
        r.push((t === 1 ? '' : rDigits[t]) + 'juu');
      }
      if (u > 0) {
        k += kDigits[u];
        r.push(rDigits[u]);
      }
      return { text: k, translit: r.join(' ') };
    }

    const kParts = [];
    const rParts = [];
    let idx = 0;
    while (n > 0n) {
      const chunk = Number(n % 10000n);
      if (chunk > 0) {
        const s = scales[idx] || ['×10^' + (idx * 4), '×10^' + (idx * 4)];
        const sub = under10000(chunk);
        kParts.unshift(sub.text + s[0]);
        rParts.unshift(s[1] ? sub.translit + ' ' + s[1] : sub.translit);
      }
      n = n / 10000n;
      idx++;
    }
    return { text: kParts.join(''), translit: rParts.join(' ') };
  }

  // ---------------- CHINESE (Simplified + Pinyin) ----------------
  function intToChinese(n) {
    if (n === 0n) return { text: '零', translit: 'líng' };
    const cDigits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const pDigits = ['líng', 'yī', 'èr', 'sān', 'sì', 'wǔ', 'liù', 'qī', 'bā', 'jiǔ'];
    const cUnits = ['', '十', '百', '千'];
    const pUnits = ['', 'shí', 'bǎi', 'qiān'];
    const scales = [
      ['', ''],
      ['万', 'wàn'],
      ['亿', 'yì'],
      ['万亿', 'wànyì']
    ];

    function under10000(num, isHighestGroup) {
      const d = [
        Math.floor(num / 1000),
        Math.floor((num % 1000) / 100),
        Math.floor((num % 100) / 10),
        num % 10
      ];
      let c = '';
      const p = [];
      let zeroPending = false;
      let started = false;

      for (let i = 0; i < 4; i++) {
        const val = d[i];
        const unitIdx = 3 - i;
        if (val === 0) {
          if (started) zeroPending = true;
        } else {
          if (zeroPending) {
            c += '零';
            p.push('líng');
            zeroPending = false;
          }
          // Special case: 10..19 as highest group omits leading 一
          if (isHighestGroup && unitIdx === 1 && val === 1 && !started) {
            c += '十';
            p.push('shí');
          } else {
            c += cDigits[val] + cUnits[unitIdx];
            p.push(pDigits[val] + (pUnits[unitIdx] ? ' ' + pUnits[unitIdx] : ''));
          }
          started = true;
        }
      }
      return { text: c, translit: p.join(' ') };
    }

    const groups = [];
    while (n > 0n) {
      groups.push(Number(n % 10000n));
      n = n / 10000n;
    }

    let cOut = '';
    const pOut = [];
    for (let i = groups.length - 1; i >= 0; i--) {
      const chunk = groups[i];
      const isHighest = i === groups.length - 1;
      if (chunk === 0) {
        // Check if lower non-zero exists
        if (i > 0 && groups.slice(0, i).some(x => x > 0) && !cOut.endsWith('零')) {
          cOut += '零';
          pOut.push('líng');
        }
      } else {
        if (!isHighest && chunk < 1000 && !cOut.endsWith('零')) {
          cOut += '零';
          pOut.push('líng');
        }
        const sub = under10000(chunk, isHighest);
        const s = scales[i] || ['×10^' + (i * 4), '×10^' + (i * 4)];
        cOut += sub.text + s[0];
        pOut.push(s[1] ? sub.translit + ' ' + s[1] : sub.translit);
      }
    }
    return { text: cOut, translit: pOut.join(' ') };
  }

  // ---------------- PORTUGUESE ----------------
  function intToPortuguese(n) {
    if (n === 0n) return 'zero';
    const ones = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove',
      'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
    const tens = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
    const hundreds = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

    function under1000(num) {
      if (num === 0) return '';
      if (num === 100) return 'cem';
      const parts = [];
      const h = Math.floor(num / 100);
      const rem = num % 100;
      if (h > 0) parts.push(hundreds[h]);
      if (rem > 0) {
        if (rem < 20) parts.push(ones[rem]);
        else {
          const t = Math.floor(rem / 10);
          const u = rem % 10;
          parts.push(u > 0 ? tens[t] + ' e ' + ones[u] : tens[t]);
        }
      }
      return parts.join(' e ');
    }

    const scales = [
      ['', ''],
      ['mil', 'mil'],
      ['milhão', 'milhões'],
      ['bilhão', 'bilhões'],
      ['trilhão', 'trilhões']
    ];

    const groups = [];
    let idx = 0;
    while (n > 0n) {
      const chunk = Number(n % 1000n);
      if (chunk > 0) {
        if (idx === 0) {
          groups.unshift(under1000(chunk));
        } else if (idx === 1) {
          groups.unshift(chunk === 1 ? 'mil' : under1000(chunk) + ' mil');
        } else {
          const s = scales[idx] || ['×10^' + (idx * 3), '×10^' + (idx * 3)];
          groups.unshift(under1000(chunk) + ' ' + (chunk === 1 ? s[0] : s[1]));
        }
      }
      n = n / 1000n;
      idx++;
    }
    return groups.join(' e ').replace(/ mil e /g, ' mil ');
  }

  // ---------------- ITALIAN ----------------
  function intToItalian(n) {
    if (n === 0n) return 'zero';
    const ones = ['', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove',
      'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove'];
    const tens = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];

    function under1000(num) {
      const h = Math.floor(num / 100);
      const rem = num % 100;
      let res = '';
      if (h === 1) res += 'cento';
      else if (h > 1) res += ones[h] + 'cento';

      if (rem > 0) {
        if (rem < 20) res += ones[rem];
        else {
          const t = Math.floor(rem / 10);
          const u = rem % 10;
          let tWord = tens[t];
          if (u === 1 || u === 8) tWord = tWord.slice(0, -1);
          res += tWord + (u > 0 ? ones[u] : '');
        }
      }
      return res;
    }

    const scales = [
      ['', ''],
      ['mille', 'mila'],
      ['un milione', 'milioni'],
      ['un miliardo', 'miliardi'],
      ['un bilione', 'bilioni']
    ];

    const parts = [];
    let idx = 0;
    while (n > 0n) {
      const chunk = Number(n % 1000n);
      if (chunk > 0) {
        if (idx === 0) {
          parts.unshift(under1000(chunk));
        } else if (idx === 1) {
          parts.unshift(chunk === 1 ? 'mille' : under1000(chunk) + 'mila');
        } else {
          const s = scales[idx] || ['×10^' + (idx * 3), '×10^' + (idx * 3)];
          parts.unshift(chunk === 1 ? s[0] : under1000(chunk) + ' ' + s[1]);
        }
      }
      n = n / 1000n;
      idx++;
    }
    return parts.join(' ');
  }

  // ---------------- ARABIC ----------------
  function intToArabic(n) {
    if (n === 0n) return { text: 'صفر', translit: 'sifr' };
    const onesA = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة',
      'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
    const onesT = ['', 'wahid', 'ithnan', 'thalatha', 'arba‘a', 'khamsa', 'sitta', 'sab‘a', 'thamaniya', 'tis‘a',
      'ashara', 'ahada ashar', 'ithna ashar', 'thalathata ashar', 'arba‘ata ashar', 'khamsata ashar', 'sittata ashar', 'sab‘ata ashar', 'thamaniyata ashar', 'tis‘ata ashar'];

    const tensA = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
    const tensT = ['', '', 'ishrun', 'thalathun', 'arba‘un', 'khamsun', 'sittun', 'sab‘un', 'thamanun', 'tis‘un'];

    const hundA = ['', 'مائة', 'مئتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
    const hundT = ['', 'mi’a', 'mi’atan', 'thalathumi’a', 'arba‘umi’a', 'khamsumi’a', 'sittumi’a', 'sab‘umi’a', 'thamanumi’a', 'tis‘umi’a'];

    function under1000(num) {
      const h = Math.floor(num / 100);
      const rem = num % 100;
      const aParts = [];
      const tParts = [];
      if (h > 0) {
        aParts.push(hundA[h]);
        tParts.push(hundT[h]);
      }
      if (rem > 0) {
        if (rem < 20) {
          aParts.push(onesA[rem]);
          tParts.push(onesT[rem]);
        } else {
          const t = Math.floor(rem / 10);
          const u = rem % 10;
          if (u > 0) {
            aParts.push(onesA[u] + ' و' + tensA[t]);
            tParts.push(onesT[u] + ' wa ' + tensT[t]);
          } else {
            aParts.push(tensA[t]);
            tParts.push(tensT[t]);
          }
        }
      }
      return { text: aParts.join(' و'), translit: tParts.join(' wa ') };
    }

    const scaleList = [
      null,
      { one: ['ألف', 'alf'], two: ['ألفان', 'alfan'], few: ['آلاف', 'alaf'], many: ['ألف', 'alf'] },
      { one: ['مليون', 'milyun'], two: ['مليونان', 'milyunan'], few: ['ملايين', 'malayin'], many: ['مليون', 'milyun'] },
      { one: ['مليار', 'milyar'], two: ['ملياران', 'milyaran'], few: ['مليارات', 'milyarat'], many: ['مليار', 'milyar'] }
    ];

    const aGroups = [];
    const tGroups = [];
    let idx = 0;
    while (n > 0n) {
      const chunk = Number(n % 1000n);
      if (chunk > 0) {
        if (idx === 0) {
          const u = under1000(chunk);
          aGroups.unshift(u.text);
          tGroups.unshift(u.translit);
        } else {
          const sc = scaleList[idx];
          if (!sc) {
            const u = under1000(chunk);
            aGroups.unshift(u.text + ' ×10^' + (idx * 3));
            tGroups.unshift(u.translit + ' ×10^' + (idx * 3));
          } else if (chunk === 1) {
            aGroups.unshift(sc.one[0]);
            tGroups.unshift(sc.one[1]);
          } else if (chunk === 2) {
            aGroups.unshift(sc.two[0]);
            tGroups.unshift(sc.two[1]);
          } else if (chunk >= 3 && chunk <= 10) {
            const u = under1000(chunk);
            aGroups.unshift(u.text + ' ' + sc.few[0]);
            tGroups.unshift(u.translit + ' ' + sc.few[1]);
          } else {
            const u = under1000(chunk);
            aGroups.unshift(u.text + ' ' + sc.many[0]);
            tGroups.unshift(u.translit + ' ' + sc.many[1]);
          }
        }
      }
      n = n / 1000n;
      idx++;
    }
    return { text: aGroups.join(' و'), translit: tGroups.join(' wa ') };
  }

  function numberToWords(input, langCode) {
    const lang = VC.LANGUAGES[langCode] || VC.LANGUAGES.en;
    const norm = normalizeNumberString(input);
    if (!norm) return { text: '', translit: '' };

    const n = BigInt(norm.intPart);
    let intText = '';
    let intTranslit = '';

    switch (lang.code) {
      case 'en': intText = intToEnglish(n); break;
      case 'es': intText = intToSpanish(n); break;
      case 'fr': intText = intToFrench(n); break;
      case 'de': intText = intToGerman(n); break;
      case 'hi': {
        const res = intToHindi(n);
        intText = res.text;
        intTranslit = res.translit;
        break;
      }
      case 'ja': {
        const res = intToJapanese(n);
        intText = res.text;
        intTranslit = res.translit;
        break;
      }
      case 'zh': {
        const res = intToChinese(n);
        intText = res.text;
        intTranslit = res.translit;
        break;
      }
      case 'pt': intText = intToPortuguese(n); break;
      case 'it': intText = intToItalian(n); break;
      case 'ar': {
        const res = intToArabic(n);
        intText = res.text;
        intTranslit = res.translit;
        break;
      }
      default: intText = intToEnglish(n);
    }

    const textParts = [];
    const translitParts = [];

    if (norm.negative) {
      textParts.push(lang.minusWord);
      if (lang.minusTranslit) translitParts.push(lang.minusTranslit);
    }
    textParts.push(intText);
    if (intTranslit) translitParts.push(intTranslit);

    if (norm.decPart) {
      textParts.push(lang.pointWord);
      if (lang.pointTranslit) translitParts.push(lang.pointTranslit);
      const decDigits = numberToDigitWords(norm.decPart, lang.code);
      textParts.push(decDigits.text);
      if (decDigits.translit) translitParts.push(decDigits.translit);
    }

    return {
      text: textParts.join(' '),
      translit: translitParts.join(' ')
    };
  }

  // ---------------- WORDS -> NUMBER PARSER (Cardinal & Digit-Words) ----------------
  function buildLexicon() {
    const lex = new Map();
    function addWords(mapObj, langHint) {
      for (const [word, info] of Object.entries(mapObj)) {
        lex.set(word.toLowerCase(), Object.assign({ langHint }, info));
      }
    }

    // Add single digits 0-9 from all languages (and transliterations)
    for (const code of VC.LANGUAGE_ORDER) {
      const lang = VC.LANGUAGES[code];
      lang.digits.forEach((w, idx) => {
        lex.set(w.toLowerCase(), { type: 'digit', value: idx, langHint: code });
      });
      if (lang.digitsTranslit) {
        lang.digitsTranslit.forEach((w, idx) => {
          lex.set(w.toLowerCase(), { type: 'digit', value: idx, langHint: code });
        });
      }
      lex.set(lang.pointWord.toLowerCase(), { type: 'point', langHint: code });
      if (lang.pointTranslit) lex.set(lang.pointTranslit.toLowerCase(), { type: 'point', langHint: code });
      lex.set(lang.minusWord.toLowerCase(), { type: 'minus', langHint: code });
      if (lang.minusTranslit) lex.set(lang.minusTranslit.toLowerCase(), { type: 'minus', langHint: code });
    }

    // English cardinals
    addWords({
      'a': { type: 'num', value: 1 },
      'ten': { type: 'num', value: 10 }, 'eleven': { type: 'num', value: 11 }, 'twelve': { type: 'num', value: 12 },
      'thirteen': { type: 'num', value: 13 }, 'fourteen': { type: 'num', value: 14 }, 'fifteen': { type: 'num', value: 15 },
      'sixteen': { type: 'num', value: 16 }, 'seventeen': { type: 'num', value: 17 }, 'eighteen': { type: 'num', value: 18 },
      'nineteen': { type: 'num', value: 19 }, 'twenty': { type: 'num', value: 20 }, 'thirty': { type: 'num', value: 30 },
      'forty': { type: 'num', value: 40 }, 'fifty': { type: 'num', value: 50 }, 'sixty': { type: 'num', value: 60 },
      'seventy': { type: 'num', value: 70 }, 'eighty': { type: 'num', value: 80 }, 'ninety': { type: 'num', value: 90 },
      'hundred': { type: 'mult', value: 100 },
      'thousand': { type: 'scale', value: 1000 },
      'million': { type: 'scale', value: 1000000 },
      'billion': { type: 'scale', value: 1000000000 },
      'trillion': { type: 'scale', value: 1000000000000 },
      'dot': { type: 'point' }, 'decimal': { type: 'point' }, 'minus': { type: 'minus' }, 'oh': { type: 'digit', value: 0 },
      'and': { type: 'sep' }
    }, 'en');

    // Spanish cardinals
    addWords({
      'un': { type: 'num', value: 1 }, 'una': { type: 'num', value: 1 },
      'diez': { type: 'num', value: 10 }, 'once': { type: 'num', value: 11 }, 'doce': { type: 'num', value: 12 },
      'trece': { type: 'num', value: 13 }, 'catorce': { type: 'num', value: 14 }, 'quince': { type: 'num', value: 15 },
      'dieciséis': { type: 'num', value: 16 }, 'dieciseis': { type: 'num', value: 16 }, 'diecisiete': { type: 'num', value: 17 },
      'dieciocho': { type: 'num', value: 18 }, 'diecinueve': { type: 'num', value: 19 },
      'veinte': { type: 'num', value: 20 }, 'veintiuno': { type: 'num', value: 21 }, 'veintiún': { type: 'num', value: 21 },
      'veintidós': { type: 'num', value: 22 }, 'veintidos': { type: 'num', value: 22 },
      'veintitrés': { type: 'num', value: 23 }, 'veintitres': { type: 'num', value: 23 },
      'veinticuatro': { type: 'num', value: 24 }, 'veinticinco': { type: 'num', value: 25 },
      'veintiséis': { type: 'num', value: 26 }, 'veintiseis': { type: 'num', value: 26 },
      'veintisiete': { type: 'num', value: 27 }, 'veintiocho': { type: 'num', value: 28 }, 'veintinueve': { type: 'num', value: 29 },
      'treinta': { type: 'num', value: 30 }, 'cuarenta': { type: 'num', value: 40 }, 'cincuenta': { type: 'num', value: 50 },
      'sesenta': { type: 'num', value: 60 }, 'setenta': { type: 'num', value: 70 }, 'ochenta': { type: 'num', value: 80 }, 'noventa': { type: 'num', value: 90 },
      'cien': { type: 'num', value: 100 }, 'ciento': { type: 'num', value: 100 },
      'doscientos': { type: 'num', value: 200 }, 'trescientos': { type: 'num', value: 300 }, 'cuatrocientos': { type: 'num', value: 400 },
      'quinientos': { type: 'num', value: 500 }, 'seiscientos': { type: 'num', value: 600 }, 'setecientos': { type: 'num', value: 700 },
      'ochocientos': { type: 'num', value: 800 }, 'novecientos': { type: 'num', value: 900 },
      'mil': { type: 'scale', value: 1000 }, 'millón': { type: 'scale', value: 1000000 }, 'millones': { type: 'scale', value: 1000000 },
      'y': { type: 'sep' }, 'coma': { type: 'point' }
    }, 'es');

    // French cardinals
    addWords({
      'zero': { type: 'digit', value: 0 },
      'dix': { type: 'num', value: 10 }, 'onze': { type: 'num', value: 11 }, 'douze': { type: 'num', value: 12 },
      'treize': { type: 'num', value: 13 }, 'quatorze': { type: 'num', value: 14 }, 'quinze': { type: 'num', value: 15 },
      'seize': { type: 'num', value: 16 },
      'vingt': { type: 'num', value: 20 }, 'vingts': { type: 'num', value: 20 },
      'trente': { type: 'num', value: 30 }, 'quarante': { type: 'num', value: 40 },
      'cinquante': { type: 'num', value: 50 }, 'soixante': { type: 'num', value: 60 },
      'cent': { type: 'mult', value: 100 }, 'cents': { type: 'mult', value: 100 },
      'mille': { type: 'scale', value: 1000 }, 'millions': { type: 'scale', value: 1000000 },
      'et': { type: 'sep' }
    }, 'fr');

    // German cardinals
    addWords({
      'ein': { type: 'num', value: 1 }, 'eine': { type: 'num', value: 1 },
      'zehn': { type: 'num', value: 10 }, 'elf': { type: 'num', value: 11 }, 'zwölf': { type: 'num', value: 12 },
      'dreizehn': { type: 'num', value: 13 }, 'vierzehn': { type: 'num', value: 14 }, 'fünfzehn': { type: 'num', value: 15 },
      'sechzehn': { type: 'num', value: 16 }, 'siebzehn': { type: 'num', value: 17 }, 'achtzehn': { type: 'num', value: 18 }, 'neunzehn': { type: 'num', value: 19 },
      'zwanzig': { type: 'num', value: 20 }, 'dreißig': { type: 'num', value: 30 }, 'vierzig': { type: 'num', value: 40 },
      'fünfzig': { type: 'num', value: 50 }, 'sechzig': { type: 'num', value: 60 }, 'siebzig': { type: 'num', value: 70 },
      'achtzig': { type: 'num', value: 80 }, 'neunzig': { type: 'num', value: 90 },
      'hundert': { type: 'mult', value: 100 }, 'tausend': { type: 'scale', value: 1000 },
      'millionen': { type: 'scale', value: 1000000 }, 'komma': { type: 'point' }
    }, 'de');

    // Portuguese & Italian common words
    addWords({
      'dez': { type: 'num', value: 10 }, 'onze': { type: 'num', value: 11 }, 'doze': { type: 'num', value: 12 },
      'vinte': { type: 'num', value: 20 }, 'trinta': { type: 'num', value: 30 }, 'quarenta': { type: 'num', value: 40 },
      'cinquenta': { type: 'num', value: 50 }, 'cem': { type: 'num', value: 100 },
      'dieci': { type: 'num', value: 10 }, 'venti': { type: 'num', value: 20 }, 'trenta': { type: 'num', value: 30 },
      'quaranta': { type: 'num', value: 40 }, 'cinquanta': { type: 'num', value: 50 }, 'cento': { type: 'mult', value: 100 },
      'mila': { type: 'scale', value: 1000 }, 'virgola': { type: 'point' }, 'vírgula': { type: 'point' }
    }, 'pt');

    // Hindi 0-99 + scales
    HI_0_99.forEach((pair, idx) => {
      const type = idx < 10 ? 'digit' : 'num';
      lex.set(pair[0], { type, value: idx, langHint: 'hi' });
      lex.set(pair[1], { type, value: idx, langHint: 'hi' });
    });
    addWords({
      'सौ': { type: 'mult', value: 100 }, 'sau': { type: 'mult', value: 100 },
      'हज़ार': { type: 'scale', value: 1000 }, 'हजार': { type: 'scale', value: 1000 }, 'hazaar': { type: 'scale', value: 1000 }, 'hazar': { type: 'scale', value: 1000 },
      'लाख': { type: 'scale', value: 100000 }, 'laakh': { type: 'scale', value: 100000 }, 'lakh': { type: 'scale', value: 100000 },
      'करोड़': { type: 'scale', value: 10000000 }, 'karod': { type: 'scale', value: 10000000 }, 'crore': { type: 'scale', value: 10000000 }
    }, 'hi');

    // Japanese / Chinese characters
    addWords({
      '零': { type: 'digit', value: 0 }, '〇': { type: 'digit', value: 0 },
      '一': { type: 'digit', value: 1 }, '二': { type: 'digit', value: 2 }, '两': { type: 'digit', value: 2 },
      '三': { type: 'digit', value: 3 }, '四': { type: 'digit', value: 4 }, '五': { type: 'digit', value: 5 },
      '六': { type: 'digit', value: 6 }, '七': { type: 'digit', value: 7 }, '八': { type: 'digit', value: 8 }, '九': { type: 'digit', value: 9 },
      '十': { type: 'mult', value: 10 }, '百': { type: 'mult', value: 100 }, '千': { type: 'mult', value: 1000 },
      '万': { type: 'scale', value: 10000 }, '億': { type: 'scale', value: 100000000 }, '亿': { type: 'scale', value: 100000000 },
      '点': { type: 'point' }, '负': { type: 'minus' }, 'マイナス': { type: 'minus' },
      'ichi': { type: 'digit', value: 1 }, 'ni': { type: 'digit', value: 2 }, 'san': { type: 'digit', value: 3 },
      'yon': { type: 'digit', value: 4 }, 'shi': { type: 'digit', value: 4 }, 'go': { type: 'digit', value: 5 },
      'roku': { type: 'digit', value: 6 }, 'nana': { type: 'digit', value: 7 }, 'shichi': { type: 'digit', value: 7 },
      'hachi': { type: 'digit', value: 8 }, 'kyuu': { type: 'digit', value: 9 }, 'juu': { type: 'mult', value: 10 },
      'hyaku': { type: 'mult', value: 100 }, 'sen': { type: 'mult', value: 1000 }, 'man': { type: 'scale', value: 10000 }
    }, 'ja');

    // Arabic common words
    addWords({
      'عشرة': { type: 'num', value: 10 }, 'عشرون': { type: 'num', value: 20 }, 'ثلاثون': { type: 'num', value: 30 },
      'أربعون': { type: 'num', value: 40 }, 'خمسون': { type: 'num', value: 50 }, 'ستون': { type: 'num', value: 60 },
      'سبعون': { type: 'num', value: 70 }, 'ثمانون': { type: 'num', value: 80 }, 'تسعون': { type: 'num', value: 90 },
      'مائة': { type: 'num', value: 100 }, 'ألف': { type: 'scale', value: 1000 }, 'مليون': { type: 'scale', value: 1000000 }
    }, 'ar');

    return lex;
  }

  let LEXICON = null;
  function getLexicon() {
    if (!LEXICON) LEXICON = buildLexicon();
    return LEXICON;
  }

  function tokenizeNumberWords(text) {
    // Expand CJK/Japanese characters so "二十五" becomes tokens ["二", "十", "五"]
    let cleaned = String(text || '').trim().toLowerCase();
    // Handle German compound numbers safely without breaking "hundred" / "hundert"
    cleaned = cleaned
      .replace(/hundert/g, ' hundert ')
      .replace(/tausend/g, ' tausend ')
      .replace(/(ein|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(zwanzig|dreißig|vierzig|fünfzig|sechzig|siebzig|achtzig|neunzig)/g, '$1 und $2');

    // Separate CJK number characters
    cleaned = cleaned.replace(/([零〇一二两三四五六七八九十百千万億亿点负])/g, ' $1 ');
    // Handle French/English hyphens (e.g., "twenty-five", "quatre-vingt-cinq")
    cleaned = cleaned.replace(/[-•·]/g, ' ');
    // Strip punctuation except decimal points inside digits
    cleaned = cleaned.replace(/[?!,;:"'()]/g, ' ');

    return cleaned.split(/\s+/).filter(Boolean);
  }

  function wordsToNumber(text) {
    const raw = String(text || '').trim();
    if (!raw) return null;

    // Direct numeric string check
    if (/^[+-]?\d+(?:[.,]\d+)?$/.test(raw.replace(/\s+/g, ''))) {
      const normalized = raw.replace(/\s+/g, '').replace(',', '.');
      return { value: normalized, mode: 'numeric', tokensMatched: 1 };
    }

    const lex = getLexicon();
    const rawTokens = tokenizeNumberWords(raw);
    if (!rawTokens.length) return null;

    // Map tokens
    const tokens = [];
    for (let i = 0; i < rawTokens.length; i++) {
      const tok = rawTokens[i];
      if (/^\d+(?:\.\d+)?$/.test(tok)) {
        tokens.push({ type: 'literal', raw: tok, value: Number(tok) });
        continue;
      }
      if (tok === 'quatre' && rawTokens[i + 1] === 'vingt' || tok === 'quatre' && rawTokens[i + 1] === 'vingts') {
        tokens.push({ type: 'num', value: 80 });
        i++;
        continue;
      }
      if (tok === 'und') {
        tokens.push({ type: 'german_and' });
        continue;
      }
      const entry = lex.get(tok);
      if (entry) {
        tokens.push(entry);
      } else {
        // Unknown token: cannot parse cleanly if it's purely non-numeric text
        return null;
      }
    }

    if (!tokens.length) return null;

    let negative = false;
    let idx = 0;
    if (tokens[0].type === 'minus') {
      negative = true;
      idx = 1;
    }

    const pointIdx = tokens.findIndex((t, pos) => pos >= idx && t.type === 'point');
    const intTokens = pointIdx === -1 ? tokens.slice(idx) : tokens.slice(idx, pointIdx);
    const decTokens = pointIdx === -1 ? [] : tokens.slice(pointIdx + 1);

    if (!intTokens.length && !decTokens.length) return null;

    // Detect if intTokens is purely digit-by-digit (all single digits 0-9, e.g., "four two five")
    const isPureDigitSequence = intTokens.length > 1 &&
      intTokens.every(t => t.type === 'digit');

    let intStr = '0';
    let mode = 'cardinal';

    if (isPureDigitSequence) {
      intStr = intTokens.map(t => String(t.value)).join('');
      mode = 'digits';
    } else if (intTokens.length === 1 && intTokens[0].type === 'literal') {
      intStr = String(intTokens[0].raw);
    } else if (intTokens.length > 0) {
      let total = 0;
      let subTotal = 0;
      let pending = 0;
      for (let i = 0; i < intTokens.length; i++) {
        const t = intTokens[i];
        if (t.type === 'sep' || t.type === 'german_and') continue;
        if (t.type === 'digit' || t.type === 'num' || t.type === 'literal') {
          pending += t.value;
        } else if (t.type === 'mult') {
          subTotal += (pending === 0 ? 1 : pending) * t.value;
          pending = 0;
        } else if (t.type === 'scale') {
          const groupVal = subTotal + pending;
          total += (groupVal === 0 ? 1 : groupVal) * t.value;
          subTotal = 0;
          pending = 0;
        }
      }
      total += subTotal + pending;
      intStr = String(total);
    }

    let decStr = '';
    if (decTokens.length > 0) {
      const decDigits = [];
      for (const t of decTokens) {
        if (t.type === 'digit' || t.type === 'num') {
          decDigits.push(String(t.value));
        } else if (t.type === 'literal') {
          decDigits.push(String(t.raw).replace(/\./g, ''));
        }
      }
      decStr = decDigits.join('');
    }

    const result = (negative ? '-' : '') + intStr + (decStr ? '.' + decStr : '');
    return { value: result, mode, tokensMatched: tokens.length };
  }

  VC.normalizeNumberString = normalizeNumberString;
  VC.numberToDigitWords = numberToDigitWords;
  VC.numberToWords = numberToWords;
  VC.wordsToNumber = wordsToNumber;
  VC.tokenizeNumberWords = tokenizeNumberWords;
  VC.getWordLexicon = getLexicon;
})(typeof window !== 'undefined' ? window : globalThis);
