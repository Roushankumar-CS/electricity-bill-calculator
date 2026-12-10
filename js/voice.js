(function (global) {
  'use strict';

  const VC = (global.VoiceCalc = global.VoiceCalc || {});

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function findTargetLanguageCode(phrase) {
    const p = String(phrase || '').trim().toLowerCase();
    for (const code of VC.LANGUAGE_ORDER) {
      const lang = VC.LANGUAGES[code];
      if (
        p === code ||
        p === lang.name.toLowerCase() ||
        p === lang.nativeName.toLowerCase()
      ) {
        return code;
      }
    }
    // Common aliases
    const aliases = {
      mandarin: 'zh',
      chinese: 'zh',
      espanol: 'es',
      francais: 'fr',
      deutsch: 'de',
      portugues: 'pt',
      italiano: 'it',
      nihongo: 'ja',
      arabic: 'ar',
      hindi: 'hi'
    };
    return aliases[p] || null;
  }

  function buildOperatorPatterns(langCode) {
    const langsToCheck = [VC.LANGUAGES[langCode] || VC.LANGUAGES.en];
    if (langCode !== 'en') langsToCheck.push(VC.LANGUAGES.en);

    const patterns = [];
    const seen = new Set();

    function addList(phrases, token) {
      for (const p of phrases) {
        const key = p.toLowerCase() + '|' + token;
        if (seen.has(key)) continue;
        seen.add(key);
        patterns.push({ phrase: p.toLowerCase(), token });
      }
    }

    for (const lang of langsToCheck) {
      const ops = lang.operators;
      // Order matters: longer phrases first
      addList(ops.openParen, ' ( ');
      addList(ops.closeParen, ' ) ');
      addList(ops.add, ' + ');
      addList(ops.sub, ' - ');
      addList(ops.mul, ' * ');
      addList(ops.div, ' / ');
      addList(ops.mod, ' % ');
      addList(ops.equals, ' = ');
    }

    // Sort descending by phrase length so "percent of" matches before "percent" and "divided by" before "by"
    patterns.sort((a, b) => b.phrase.length - a.phrase.length);
    return patterns;
  }

  function parseVoiceCommand(transcript, langCode) {
    const raw = String(transcript || '').trim();
    if (!raw) return { type: 'unknown', raw: '' };

    const lower = raw.toLowerCase().trim();
    const activeLang = VC.LANGUAGES[langCode] || VC.LANGUAGES.en;
    const checkLangs = langCode === 'en' ? [activeLang] : [activeLang, VC.LANGUAGES.en];

    // 1. Control commands: clear / backspace
    for (const l of checkLangs) {
      if (l.operators.clear.some(w => lower === w.toLowerCase() || lower.startsWith(w.toLowerCase() + ' '))) {
        return { type: 'clear', raw };
      }
      if (l.operators.backspace.some(w => lower === w.toLowerCase())) {
        return { type: 'backspace', raw };
      }
    }

    // 2. Explicit translation intent: e.g. "translate 42 to spanish", "what is 120 in hindi", "42 in japanese"
    const translateMatch = lower.match(/^(?:translate|convert|say|what is|how do you say)?\s*(.+?)\s+(?:to|in|into)\s+([a-z\u00C0-\u024F]+)\s*\??$/i);
    if (translateMatch) {
      const targetCode = findTargetLanguageCode(translateMatch[2]);
      if (targetCode) {
        const subject = translateMatch[1].trim();
        const parsedNum = VC.wordsToNumber(subject);
        if (parsedNum) {
          return {
            type: 'translate',
            value: parsedNum.value,
            targetLang: targetCode,
            raw
          };
        }
      }
    }

    // 3. Spoken math expression parsing
    let working = lower
      .replace(/[？?]/g, ' ')
      .replace(/×/g, ' * ')
      .replace(/÷/g, ' / ')
      .replace(/−/g, ' - ')
      .replace(/([+\-*/%()])/g, ' $1 ');

    // Strip common leading question phrases
    working = working.replace(/^(what is|what's|calculate|compute|evaluate|cuánto es|combien font|was ist|कितना हुआ)\s+/i, '');

    // Handle "percent of" specifically -> "% *"
    working = working.replace(/(?:^|\s)percent of(?=$|\s)/g, ' % * ');

    const patterns = buildOperatorPatterns(langCode);
    for (const { phrase, token } of patterns) {
      const isAsciiWord = /^[a-z0-9\s]+$/i.test(phrase);
      if (isAsciiWord) {
        const re = new RegExp('(?:^|\\s)' + escapeRegex(phrase) + '(?=$|\\s)', 'g');
        working = working.replace(re, ' ' + token + ' ');
      } else {
        // Unicode / CJK / accented phrases: replace directly with spacing
        const re = new RegExp(escapeRegex(phrase), 'g');
        working = working.replace(re, ' ' + token + ' ');
      }
    }

    // Remove trailing '=' markers if user ended with "equals"
    let hadEquals = false;
    if (/\s*=\s*$/.test(working)) {
      hadEquals = true;
      working = working.replace(/\s*=\s*$/g, '');
    }
    working = working.replace(/\s*=\s*/g, ' ');

    // Split by math operator symbols while keeping delimiters
    const parts = working.split(/(\s*[+\-*/%()]\s*)/).map(p => p.trim()).filter(Boolean);
    if (!parts.length) return { type: 'unknown', raw };

    const built = [];
    let hasOperator = false;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (/^[+\-*/%()]$/.test(part)) {
        // Unary minus at start or after another operator / '('
        if (part !== '(' && part !== ')') hasOperator = true;
        built.push(part);
        continue;
      }

      // Check if chunk is directly numeric
      if (/^\d+(?:\.\d+)?$/.test(part)) {
        built.push(part);
        continue;
      }

      // Try parsing number words
      const parsed = VC.wordsToNumber(part);
      if (parsed && parsed.value !== '') {
        built.push(parsed.value);
      } else {
        // Could be noise words around an expression; try extracting numeric tokens word-by-word
        const subWords = part.split(/\s+/);
        const recovered = [];
        for (const sw of subWords) {
          if (/^\d+(?:\.\d+)?$/.test(sw)) {
            recovered.push(sw);
          } else {
            const pSw = VC.wordsToNumber(sw);
            if (pSw) recovered.push(pSw.value);
          }
        }
        if (recovered.length) {
          const joinedTry = VC.wordsToNumber(recovered.join(' '));
          built.push(joinedTry ? joinedTry.value : recovered.join(''));
        } else {
          return { type: 'unknown', raw };
        }
      }
    }

    const expr = built.join(' ').replace(/\s+/g, ' ').trim();
    if (!expr) return { type: 'unknown', raw };

    if (!hasOperator && /^-?\d+(?:\.\d+)?$/.test(expr)) {
      return {
        type: 'number',
        value: expr,
        raw
      };
    }

    return {
      type: 'expression',
      expression: expr,
      autoEvaluate: hadEquals || hasOperator,
      raw
    };
  }

  class VoiceAssistant {
    constructor() {
      const SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition || null;
      this.SpeechRecognition = SpeechRec;
      this.synthesis = global.speechSynthesis || null;
      this.recognition = null;
      this.isListening = false;
      this.voices = [];

      if (this.synthesis && typeof this.synthesis.getVoices === 'function') {
        this.loadVoices();
        if (typeof this.synthesis.onvoiceschanged !== 'undefined') {
          this.synthesis.onvoiceschanged = () => this.loadVoices();
        }
      }
    }

    loadVoices() {
      try {
        this.voices = this.synthesis ? this.synthesis.getVoices() : [];
      } catch (e) {
        this.voices = [];
      }
    }

    isRecognitionSupported() {
      return Boolean(this.SpeechRecognition);
    }

    isSynthesisSupported() {
      return Boolean(this.synthesis && typeof global.SpeechSynthesisUtterance !== 'undefined');
    }

    startListening(bcp47, { onStart, onResult, onError, onEnd }) {
      if (!this.SpeechRecognition) {
        if (onError) onError('Speech recognition is not supported in this browser. Use the voice command input box below.');
        return false;
      }

      if (this.isListening && this.recognition) {
        this.stopListening();
        return false;
      }

      const rec = new this.SpeechRecognition();
      rec.lang = bcp47 || 'en-US';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      rec.onstart = () => {
        this.isListening = true;
        if (onStart) onStart();
      };

      rec.onresult = (event) => {
        let transcript = '';
        let isFinal = false;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
          if (event.results[i].isFinal) isFinal = true;
        }
        if (onResult) onResult(transcript.trim(), isFinal);
      };

      rec.onerror = (event) => {
        this.isListening = false;
        const msgMap = {
          'not-allowed': 'Microphone permission denied. Please allow microphone access or type your command.',
          'no-speech': 'No speech detected. Please try again.',
          'network': 'Speech recognition network error. You can type commands in the box below.'
        };
        if (onError) onError(msgMap[event.error] || ('Voice error: ' + event.error));
      };

      rec.onend = () => {
        this.isListening = false;
        if (onEnd) onEnd();
      };

      this.recognition = rec;
      try {
        rec.start();
        return true;
      } catch (err) {
        this.isListening = false;
        if (onError) onError(err.message || 'Unable to start microphone.');
        return false;
      }
    }

    stopListening() {
      if (this.recognition && this.isListening) {
        try {
          this.recognition.stop();
        } catch (e) {
          // ignore
        }
      }
      this.isListening = false;
    }

    speak(text, bcp47, rate = 1.0) {
      if (!this.isSynthesisSupported() || !text) return false;
      try {
        this.synthesis.cancel();
        const utter = new global.SpeechSynthesisUtterance(String(text));
        utter.lang = bcp47 || 'en-US';
        utter.rate = rate;

        if (!this.voices.length) this.loadVoices();
        const prefix = (bcp47 || 'en').split('-')[0].toLowerCase();
        const exact = this.voices.find(v => v.lang.toLowerCase() === (bcp47 || '').toLowerCase());
        const partial = this.voices.find(v => v.lang.toLowerCase().startsWith(prefix));
        if (exact || partial) {
          utter.voice = exact || partial;
        }
        this.synthesis.speak(utter);
        return true;
      } catch (e) {
        return false;
      }
    }
  }

  VC.parseVoiceCommand = parseVoiceCommand;
  VC.findTargetLanguageCode = findTargetLanguageCode;
  VC.VoiceAssistant = VoiceAssistant;
})(typeof window !== 'undefined' ? window : globalThis);
