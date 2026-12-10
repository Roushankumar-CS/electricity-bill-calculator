(function () {
  'use strict';

  const VC = window.VoiceCalc;
  const assistant = new VC.VoiceAssistant();

  const state = {
    expression: '',
    displayValue: '0',
    justEvaluated: false,
    error: false,
    history: [],
    voiceLang: 'en',
    targetLang: 'es',
    reverseTargetLang: 'en',
    syncCalc: true,
    autoSpeak: true,
    speechRate: 1.0,
    activeTab: 'num-to-words',
    decodedValue: null
  };

  // DOM references
  const els = {
    autoSpeakToggle: document.getElementById('autoSpeakToggle'),
    speechRateInput: document.getElementById('speechRateInput'),
    speechRateValue: document.getElementById('speechRateValue'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),

    voiceLangSelect: document.getElementById('voiceLangSelect'),
    voiceSupportBadge: document.getElementById('voiceSupportBadge'),
    micBtn: document.getElementById('micBtn'),
    micBtnLabel: document.getElementById('micBtnLabel'),
    voiceCommandForm: document.getElementById('voiceCommandForm'),
    voiceCommandInput: document.getElementById('voiceCommandInput'),
    voiceFeedback: document.getElementById('voiceFeedback'),

    calcExpression: document.getElementById('calcExpression'),
    calcResult: document.getElementById('calcResult'),
    calcResultWordsPreview: document.getElementById('calcResultWordsPreview'),
    speakResultBtn: document.getElementById('speakResultBtn'),
    copyResultBtn: document.getElementById('copyResultBtn'),
    sendToTranslatorBtn: document.getElementById('sendToTranslatorBtn'),
    keypad: document.querySelector('.keypad'),

    historyList: document.getElementById('historyList'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn'),

    tabBtns: document.querySelectorAll('.tab-btn'),
    tabNumToWords: document.getElementById('tab-num-to-words'),
    tabWordsToNum: document.getElementById('tab-words-to-num'),

    translatorNumberInput: document.getElementById('translatorNumberInput'),
    syncCalcToggle: document.getElementById('syncCalcToggle'),
    targetLangSelect: document.getElementById('targetLangSelect'),
    featuredLangLabel: document.getElementById('featuredLangLabel'),
    featuredFullWords: document.getElementById('featuredFullWords'),
    featuredFullTranslit: document.getElementById('featuredFullTranslit'),
    featuredDigitChips: document.getElementById('featuredDigitChips'),
    featuredDigitTranslit: document.getElementById('featuredDigitTranslit'),
    speakFullWordsBtn: document.getElementById('speakFullWordsBtn'),
    speakDigitWordsBtn: document.getElementById('speakDigitWordsBtn'),
    copyWordsBtn: document.getElementById('copyWordsBtn'),
    allLanguagesGrid: document.getElementById('allLanguagesGrid'),

    wordsInput: document.getElementById('wordsInput'),
    micWordsBtn: document.getElementById('micWordsBtn'),
    reverseTargetLangSelect: document.getElementById('reverseTargetLangSelect'),
    decodedDigitsValue: document.getElementById('decodedDigitsValue'),
    decodedModeBadge: document.getElementById('decodedModeBadge'),
    useDecodedInCalcBtn: document.getElementById('useDecodedInCalcBtn'),
    speakReverseBtn: document.getElementById('speakReverseBtn'),
    copyReverseBtn: document.getElementById('copyReverseBtn'),
    reverseFullWords: document.getElementById('reverseFullWords'),
    reverseFullTranslit: document.getElementById('reverseFullTranslit'),
    reverseDigitWords: document.getElementById('reverseDigitWords'),

    toast: document.getElementById('toast')
  };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2200);
  }

  function copyText(text, label) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast('Copied ' + label))
        .catch(() => fallbackCopy(text, label));
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Copied ' + label);
    } catch (e) {
      showToast('Copy failed');
    }
    document.body.removeChild(ta);
  }

  function populateLanguageSelects() {
    const optionsHtml = VC.LANGUAGE_ORDER.map(code => {
      const l = VC.LANGUAGES[code];
      return `<option value="${l.code}">${l.flag} ${l.name} (${l.nativeName})</option>`;
    }).join('');

    els.voiceLangSelect.innerHTML = optionsHtml;
    els.targetLangSelect.innerHTML = optionsHtml;
    els.reverseTargetLangSelect.innerHTML = optionsHtml;

    els.voiceLangSelect.value = state.voiceLang;
    els.targetLangSelect.value = state.targetLang;
    els.reverseTargetLangSelect.value = state.reverseTargetLang;
  }

  // ---------------- CALCULATOR LOGIC ----------------
  function updateCalcPreview() {
    if (!state.expression) {
      if (!state.error) state.displayValue = '0';
      return;
    }
    // Live preview if expression doesn't end on an operator
    if (!/[+\-*/.(]$/.test(state.expression.trim())) {
      try {
        const val = VC.Calculator.evaluate(state.expression);
        if (val !== null) {
          state.displayValue = VC.Calculator.formatDisplayNumber(val);
          state.error = false;
        }
      } catch (e) {
        // Keep last valid display during incomplete parentheses
      }
    }
  }

  function appendKey(key) {
    if (state.error) {
      state.expression = '';
      state.error = false;
    }

    const isOp = /^[+\-*/]$/.test(key);

    if (state.justEvaluated) {
      state.justEvaluated = false;
      if (isOp || key === '%') {
        state.expression = state.displayValue + key;
      } else {
        state.expression = key === '.' ? '0.' : key;
      }
      updateCalcPreview();
      renderCalculator();
      return;
    }

    if (key === '.') {
      const parts = state.expression.split(/[+\-*/()%]/);
      const currentSegment = parts[parts.length - 1];
      if (currentSegment.includes('.')) return;
      if (currentSegment === '') {
        state.expression += '0.';
      } else {
        state.expression += '.';
      }
    } else if (isOp) {
      if (!state.expression) {
        if (key === '-') state.expression = '-';
        else state.expression = '0' + key;
      } else if (/[+\-*/]$/.test(state.expression)) {
        state.expression = state.expression.slice(0, -1) + key;
      } else {
        state.expression += key;
      }
    } else {
      if (state.expression === '0' && key !== '.' && key !== '00') {
        state.expression = key;
      } else if (state.expression === '0' && key === '00') {
        state.expression = '0';
      } else {
        state.expression += key;
      }
    }

    updateCalcPreview();
    renderCalculator();
  }

  function clearCalculator() {
    state.expression = '';
    state.displayValue = '0';
    state.justEvaluated = false;
    state.error = false;
    renderCalculator();
  }

  function backspaceCalculator() {
    if (state.error) {
      clearCalculator();
      return;
    }
    if (state.justEvaluated) {
      state.justEvaluated = false;
    }
    state.expression = state.expression.slice(0, -1);
    if (!state.expression) {
      state.displayValue = '0';
    } else {
      updateCalcPreview();
    }
    renderCalculator();
  }

  function negateCalculator() {
    if (state.error) return;
    if (state.justEvaluated || !state.expression) {
      const num = parseFloat(state.displayValue);
      if (!Number.isFinite(num) || num === 0) return;
      const negated = VC.Calculator.formatDisplayNumber(-num);
      state.displayValue = negated;
      state.expression = negated;
      renderCalculator();
      return;
    }
    // Wrap or negate current expression
    if (state.expression.startsWith('-(') && state.expression.endsWith(')')) {
      state.expression = state.expression.slice(2, -1);
    } else if (/^-?\d+(?:\.\d+)?$/.test(state.expression)) {
      state.expression = state.expression.startsWith('-')
        ? state.expression.slice(1)
        : '-' + state.expression;
    } else {
      state.expression = '-(' + state.expression + ')';
    }
    updateCalcPreview();
    renderCalculator();
  }

  function evaluateCalculator(speakIfAuto = false) {
    if (!state.expression) return;
    try {
      const val = VC.Calculator.evaluate(state.expression);
      if (val === null) return;
      const formatted = VC.Calculator.formatDisplayNumber(val);
      const prettyExpr = VC.Calculator.formatExpressionForDisplay(state.expression);

      state.history.unshift({
        rawExpr: state.expression,
        expr: prettyExpr,
        result: formatted
      });
      if (state.history.length > 25) state.history.pop();

      state.displayValue = formatted;
      state.expression = formatted;
      state.justEvaluated = true;
      state.error = false;
      renderCalculator();
      renderHistory();

      if (speakIfAuto && state.autoSpeak) {
        speakNumberInLang(formatted, state.voiceLang);
      }
    } catch (err) {
      state.displayValue = err.message || 'Error';
      state.error = true;
      state.justEvaluated = false;
      renderCalculator();
    }
  }

  function renderCalculator() {
    els.calcExpression.textContent = VC.Calculator.formatExpressionForDisplay(state.expression);
    els.calcResult.textContent = state.displayValue;

    if (!state.error && VC.normalizeNumberString(state.displayValue)) {
      const preview = VC.numberToWords(state.displayValue, state.voiceLang);
      els.calcResultWordsPreview.textContent = preview.text + (preview.translit ? ' (' + preview.translit + ')' : '');
      if (state.syncCalc) {
        els.translatorNumberInput.value = state.displayValue;
        renderTranslator();
      }
    } else {
      els.calcResultWordsPreview.textContent = state.error ? 'Check expression' : '';
    }
  }

  function renderHistory() {
    if (!state.history.length) {
      els.historyList.innerHTML = '<li class="history-empty">No calculations yet.</li>';
      return;
    }
    els.historyList.innerHTML = state.history.map((item, idx) => `
      <li class="history-item" data-idx="${idx}" title="Click to load result">
        <span class="history-expr">${escapeHtml(item.expr)}</span>
        <span class="history-val">= ${escapeHtml(item.result)}</span>
      </li>
    `).join('');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ---------------- VOICE ASSISTANT ----------------
  function speakNumberInLang(numStr, langCode) {
    const lang = VC.LANGUAGES[langCode] || VC.LANGUAGES.en;
    const words = VC.numberToWords(numStr, langCode);
    if (!words.text) return;
    assistant.speak(words.text, lang.bcp47, state.speechRate);
  }

  function speakDigitsInLang(numStr, langCode) {
    const lang = VC.LANGUAGES[langCode] || VC.LANGUAGES.en;
    const words = VC.numberToDigitWords(numStr, langCode);
    if (!words.text) return;
    assistant.speak(words.text, lang.bcp47, state.speechRate);
  }

  function handleVoiceTranscript(transcript) {
    const parsed = VC.parseVoiceCommand(transcript, state.voiceLang);

    if (parsed.type === 'clear') {
      clearCalculator();
      els.voiceFeedback.innerHTML = `Heard: <strong>"${escapeHtml(transcript)}"</strong> → Cleared calculator.`;
      return;
    }

    if (parsed.type === 'backspace') {
      backspaceCalculator();
      els.voiceFeedback.innerHTML = `Heard: <strong>"${escapeHtml(transcript)}"</strong> → Removed last character.`;
      return;
    }

    if (parsed.type === 'translate') {
      state.targetLang = parsed.targetLang;
      els.targetLangSelect.value = parsed.targetLang;
      state.displayValue = parsed.value;
      state.expression = parsed.value;
      state.justEvaluated = true;
      state.error = false;
      els.translatorNumberInput.value = parsed.value;
      switchTab('num-to-words');
      renderCalculator();
      renderTranslator();

      const targetLang = VC.LANGUAGES[parsed.targetLang];
      const translated = VC.numberToWords(parsed.value, parsed.targetLang);
      els.voiceFeedback.innerHTML = `Heard: <strong>"${escapeHtml(transcript)}"</strong> → ${escapeHtml(parsed.value)} in ${targetLang.name}: <strong>${escapeHtml(translated.text)}</strong>`;
      if (state.autoSpeak) {
        speakNumberInLang(parsed.value, parsed.targetLang);
      }
      return;
    }

    if (parsed.type === 'number') {
      state.expression = parsed.value;
      state.displayValue = parsed.value;
      state.justEvaluated = true;
      state.error = false;
      renderCalculator();
      els.voiceFeedback.innerHTML = `Heard: <strong>"${escapeHtml(transcript)}"</strong> → Entered <strong>${escapeHtml(parsed.value)}</strong>.`;
      if (state.autoSpeak) {
        speakNumberInLang(parsed.value, state.voiceLang);
      }
      return;
    }

    if (parsed.type === 'expression') {
      state.expression = parsed.expression;
      state.justEvaluated = false;
      state.error = false;
      evaluateCalculator(true);
      const pretty = VC.Calculator.formatExpressionForDisplay(parsed.expression);
      els.voiceFeedback.innerHTML = `Heard: <strong>"${escapeHtml(transcript)}"</strong> → <strong>${escapeHtml(pretty)} = ${escapeHtml(state.displayValue)}</strong>`;
      return;
    }

    els.voiceFeedback.innerHTML = `Heard: <strong>"${escapeHtml(transcript)}"</strong> — could not parse as math or number words. Try <em>"25 times 4"</em> or <em>"translate 42 to spanish"</em>.`;
  }

  // ---------------- TRANSLATOR LOGIC ----------------
  function renderTranslator() {
    const rawNum = els.translatorNumberInput.value.trim();
    const norm = VC.normalizeNumberString(rawNum);
    const targetLang = VC.LANGUAGES[state.targetLang] || VC.LANGUAGES.en;

    els.featuredLangLabel.textContent = `${targetLang.flag} ${targetLang.name} (${targetLang.nativeName})`;
    els.featuredFullWords.classList.toggle('rtl-text', Boolean(targetLang.rtl));

    if (!norm) {
      els.featuredFullWords.textContent = 'Enter a valid number above';
      els.featuredFullTranslit.hidden = true;
      els.featuredDigitChips.innerHTML = '';
      els.featuredDigitTranslit.hidden = true;
      els.allLanguagesGrid.innerHTML = '';
      return;
    }

    const full = VC.numberToWords(rawNum, state.targetLang);
    const digits = VC.numberToDigitWords(rawNum, state.targetLang);

    els.featuredFullWords.textContent = full.text;
    if (full.translit) {
      els.featuredFullTranslit.textContent = 'Pronunciation: ' + full.translit;
      els.featuredFullTranslit.hidden = false;
    } else {
      els.featuredFullTranslit.hidden = true;
    }

    // Build per-character chips
    const charString = (norm.negative ? '-' : '') + norm.intPart + (norm.decPart ? '.' + norm.decPart : '');
    const chipHtml = [];
    for (const ch of charString) {
      let word = '';
      let translit = '';
      if (ch >= '0' && ch <= '9') {
        const idx = Number(ch);
        word = targetLang.digits[idx];
        translit = targetLang.digitsTranslit ? targetLang.digitsTranslit[idx] : '';
      } else if (ch === '.') {
        word = targetLang.pointWord;
        translit = targetLang.pointTranslit || '';
      } else if (ch === '-') {
        word = targetLang.minusWord;
        translit = targetLang.minusTranslit || '';
      }
      chipHtml.push(`
        <span class="digit-chip">
          <span class="digit-chip-num">${escapeHtml(ch)}</span>
          <span>${escapeHtml(word)}${translit ? ` <small class="muted-label">(${escapeHtml(translit)})</small>` : ''}</span>
        </span>
      `);
    }
    els.featuredDigitChips.innerHTML = chipHtml.join('');

    if (digits.translit) {
      els.featuredDigitTranslit.textContent = 'Digits pronunciation: ' + digits.translit;
      els.featuredDigitTranslit.hidden = false;
    } else {
      els.featuredDigitTranslit.hidden = true;
    }

    // All languages comparison grid
    els.allLanguagesGrid.innerHTML = VC.LANGUAGE_ORDER.map(code => {
      const lang = VC.LANGUAGES[code];
      const f = VC.numberToWords(rawNum, code);
      const d = VC.numberToDigitWords(rawNum, code);
      const isActive = code === state.targetLang ? ' active' : '';
      const rtlClass = lang.rtl ? ' rtl-text' : '';

      return `
        <div class="lang-card${isActive}" data-lang="${code}">
          <div class="lang-card-head">
            <span class="lang-card-title">${lang.flag} ${escapeHtml(lang.name)} <small class="muted-label">${escapeHtml(lang.nativeName)}</small></span>
            <div class="lang-card-actions">
              <button type="button" class="mini-icon-btn" data-speak-lang="${code}" title="Speak in ${escapeHtml(lang.name)}">🔊</button>
              <button type="button" class="mini-icon-btn" data-copy-lang="${code}" title="Copy ${escapeHtml(lang.name)} words">📋</button>
            </div>
          </div>
          <div class="lang-card-full${rtlClass}">${escapeHtml(f.text)}</div>
          ${f.translit ? `<div class="lang-card-translit">${escapeHtml(f.translit)}</div>` : ''}
          <div class="lang-card-digits${rtlClass}">Digits: ${escapeHtml(d.text)}</div>
        </div>
      `;
    }).join('');
  }

  function renderReverseTranslator() {
    const raw = els.wordsInput.value.trim();
    const targetCode = state.reverseTargetLang;
    const targetLang = VC.LANGUAGES[targetCode] || VC.LANGUAGES.en;

    if (!raw) {
      state.decodedValue = null;
      els.decodedDigitsValue.textContent = '—';
      els.decodedModeBadge.textContent = '';
      els.reverseFullWords.textContent = 'Type or speak digit words above...';
      els.reverseFullWords.classList.add('muted-placeholder');
      els.reverseFullTranslit.hidden = true;
      els.reverseDigitWords.textContent = '—';
      els.reverseDigitWords.classList.add('muted-placeholder');
      els.useDecodedInCalcBtn.disabled = true;
      els.speakReverseBtn.disabled = true;
      els.copyReverseBtn.disabled = true;
      return;
    }

    const parsed = VC.wordsToNumber(raw);
    if (!parsed) {
      state.decodedValue = null;
      els.decodedDigitsValue.textContent = 'Not recognized';
      els.decodedModeBadge.textContent = 'Try e.g. "two hundred forty five" or "uno dos tres"';
      els.reverseFullWords.textContent = 'Unable to decode those words yet.';
      els.reverseFullWords.classList.add('muted-placeholder');
      els.reverseFullTranslit.hidden = true;
      els.reverseDigitWords.textContent = '—';
      els.reverseDigitWords.classList.add('muted-placeholder');
      els.useDecodedInCalcBtn.disabled = true;
      els.speakReverseBtn.disabled = true;
      els.copyReverseBtn.disabled = true;
      return;
    }

    state.decodedValue = parsed.value;
    els.decodedDigitsValue.textContent = parsed.value;
    const modeLabel = parsed.mode === 'digits' ? 'Decoded as digit-by-digit sequence' :
      parsed.mode === 'numeric' ? 'Direct numeric input' : 'Decoded as cardinal number';
    els.decodedModeBadge.textContent = modeLabel;

    const full = VC.numberToWords(parsed.value, targetCode);
    const digits = VC.numberToDigitWords(parsed.value, targetCode);

    els.reverseFullWords.textContent = full.text;
    els.reverseFullWords.classList.remove('muted-placeholder');
    els.reverseFullWords.classList.toggle('rtl-text', Boolean(targetLang.rtl));

    if (full.translit) {
      els.reverseFullTranslit.textContent = 'Pronunciation: ' + full.translit;
      els.reverseFullTranslit.hidden = false;
    } else {
      els.reverseFullTranslit.hidden = true;
    }

    els.reverseDigitWords.textContent = digits.text + (digits.translit ? ` (${digits.translit})` : '');
    els.reverseDigitWords.classList.remove('muted-placeholder');
    els.reverseDigitWords.classList.toggle('rtl-text', Boolean(targetLang.rtl));

    els.useDecodedInCalcBtn.disabled = false;
    els.speakReverseBtn.disabled = false;
    els.copyReverseBtn.disabled = false;
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    els.tabBtns.forEach(btn => {
      const isMatch = btn.dataset.tab === tabName;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });
    els.tabNumToWords.hidden = tabName !== 'num-to-words';
    els.tabWordsToNum.hidden = tabName !== 'words-to-num';
  }

  // ---------------- EVENT LISTENERS ----------------
  function bindEvents() {
    // Theme toggle
    try {
      const savedTheme = localStorage.getItem('linguacalc-theme');
      if (savedTheme === 'light' || savedTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', savedTheme);
        els.themeToggleBtn.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
      }
    } catch (e) { /* ignore */ }

    els.themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      els.themeToggleBtn.textContent = next === 'dark' ? '☀️' : '🌙';
      try { localStorage.setItem('linguacalc-theme', next); } catch (e) { /* ignore */ }
    });

    els.autoSpeakToggle.addEventListener('change', () => {
      state.autoSpeak = els.autoSpeakToggle.checked;
    });

    els.speechRateInput.addEventListener('input', () => {
      state.speechRate = parseFloat(els.speechRateInput.value) || 1.0;
      els.speechRateValue.textContent = state.speechRate.toFixed(1) + '×';
    });

    els.voiceLangSelect.addEventListener('change', () => {
      state.voiceLang = els.voiceLangSelect.value;
      renderCalculator();
    });

    // Keypad clicks
    els.keypad.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.key) {
        appendKey(btn.dataset.key);
      } else if (btn.dataset.action) {
        switch (btn.dataset.action) {
          case 'clear': clearCalculator(); break;
          case 'backspace': backspaceCalculator(); break;
          case 'negate': negateCalculator(); break;
          case 'equals': evaluateCalculator(true); break;
        }
      }
    });

    // Keyboard shortcuts (only when not typing in an input/select)
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.key >= '0' && e.key <= '9') || ['.', '+', '-', '*', '/', '%', '(', ')'].includes(e.key)) {
        e.preventDefault();
        appendKey(e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        evaluateCalculator(true);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspaceCalculator();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        clearCalculator();
      }
    });

    els.speakResultBtn.addEventListener('click', () => {
      if (!state.error && VC.normalizeNumberString(state.displayValue)) {
        speakNumberInLang(state.displayValue, state.voiceLang);
      }
    });

    els.copyResultBtn.addEventListener('click', () => {
      copyText(state.displayValue, 'result');
    });

    els.sendToTranslatorBtn.addEventListener('click', () => {
      if (!state.error && VC.normalizeNumberString(state.displayValue)) {
        els.translatorNumberInput.value = state.displayValue;
        switchTab('num-to-words');
        renderTranslator();
      }
    });

    els.historyList.addEventListener('click', (e) => {
      const li = e.target.closest('.history-item');
      if (!li) return;
      const item = state.history[Number(li.dataset.idx)];
      if (!item) return;
      state.expression = item.result;
      state.displayValue = item.result;
      state.justEvaluated = true;
      state.error = false;
      renderCalculator();
    });

    els.clearHistoryBtn.addEventListener('click', () => {
      state.history = [];
      renderHistory();
    });

    // Voice assistant mic & form
    if (!assistant.isRecognitionSupported()) {
      els.voiceSupportBadge.textContent = 'Text Mode (Mic unsupported)';
    }

    els.micBtn.addEventListener('click', () => {
      const lang = VC.LANGUAGES[state.voiceLang] || VC.LANGUAGES.en;
      assistant.startListening(lang.bcp47, {
        onStart: () => {
          els.micBtn.classList.add('listening');
          els.micBtn.setAttribute('aria-pressed', 'true');
          els.micBtnLabel.textContent = 'Listening... Tap to Stop';
          els.voiceSupportBadge.textContent = 'Listening';
          els.voiceSupportBadge.classList.add('listening');
        },
        onResult: (transcript, isFinal) => {
          els.voiceCommandInput.value = transcript;
          els.voiceFeedback.innerHTML = `Listening: <em>"${escapeHtml(transcript)}"</em>`;
          if (isFinal) {
            handleVoiceTranscript(transcript);
          }
        },
        onError: (msg) => {
          els.voiceFeedback.textContent = msg;
        },
        onEnd: () => {
          els.micBtn.classList.remove('listening');
          els.micBtn.setAttribute('aria-pressed', 'false');
          els.micBtnLabel.textContent = 'Tap to Speak';
          els.voiceSupportBadge.textContent = assistant.isRecognitionSupported() ? 'Ready' : 'Text Mode';
          els.voiceSupportBadge.classList.remove('listening');
        }
      });
    });

    els.voiceCommandForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const cmd = els.voiceCommandInput.value.trim();
      if (cmd) handleVoiceTranscript(cmd);
    });

    document.querySelectorAll('[data-voice-sample], [data-voice-cmd]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.voiceSample === 'sample'
          ? (VC.LANGUAGES[state.voiceLang] || VC.LANGUAGES.en).sampleVoice
          : btn.dataset.voiceCmd;
        els.voiceCommandInput.value = cmd;
        handleVoiceTranscript(cmd);
      });
    });

    // Tabs
    els.tabBtns.forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Translator inputs
    els.translatorNumberInput.addEventListener('input', () => {
      if (state.syncCalc) {
        state.syncCalc = false;
        els.syncCalcToggle.checked = false;
      }
      renderTranslator();
    });

    els.syncCalcToggle.addEventListener('change', () => {
      state.syncCalc = els.syncCalcToggle.checked;
      if (state.syncCalc && !state.error) {
        els.translatorNumberInput.value = state.displayValue;
        renderTranslator();
      }
    });

    els.targetLangSelect.addEventListener('change', () => {
      state.targetLang = els.targetLangSelect.value;
      renderTranslator();
    });

    els.speakFullWordsBtn.addEventListener('click', () => {
      speakNumberInLang(els.translatorNumberInput.value, state.targetLang);
    });

    els.speakDigitWordsBtn.addEventListener('click', () => {
      speakDigitsInLang(els.translatorNumberInput.value, state.targetLang);
    });

    els.copyWordsBtn.addEventListener('click', () => {
      copyText(els.featuredFullWords.textContent, 'translated words');
    });

    els.allLanguagesGrid.addEventListener('click', (e) => {
      const speakBtn = e.target.closest('[data-speak-lang]');
      if (speakBtn) {
        e.stopPropagation();
        speakNumberInLang(els.translatorNumberInput.value, speakBtn.dataset.speakLang);
        return;
      }
      const copyBtn = e.target.closest('[data-copy-lang]');
      if (copyBtn) {
        e.stopPropagation();
        const code = copyBtn.dataset.copyLang;
        const f = VC.numberToWords(els.translatorNumberInput.value, code);
        copyText(f.text, VC.LANGUAGES[code].name + ' words');
        return;
      }
      const card = e.target.closest('.lang-card');
      if (card) {
        state.targetLang = card.dataset.lang;
        els.targetLangSelect.value = state.targetLang;
        renderTranslator();
      }
    });

    // Reverse Translator (Words -> Digits)
    els.wordsInput.addEventListener('input', renderReverseTranslator);
    els.reverseTargetLangSelect.addEventListener('change', () => {
      state.reverseTargetLang = els.reverseTargetLangSelect.value;
      renderReverseTranslator();
    });

    document.querySelectorAll('[data-words-sample]').forEach(btn => {
      btn.addEventListener('click', () => {
        els.wordsInput.value = btn.dataset.wordsSample;
        renderReverseTranslator();
      });
    });

    els.micWordsBtn.addEventListener('click', () => {
      const lang = VC.LANGUAGES[state.voiceLang] || VC.LANGUAGES.en;
      assistant.startListening(lang.bcp47, {
        onStart: () => {
          els.micWordsBtn.textContent = '⏹ Listening...';
        },
        onResult: (transcript) => {
          els.wordsInput.value = transcript;
          renderReverseTranslator();
        },
        onError: (msg) => {
          showToast(msg);
        },
        onEnd: () => {
          els.micWordsBtn.textContent = '🎤 Speak';
        }
      });
    });

    els.useDecodedInCalcBtn.addEventListener('click', () => {
      if (!state.decodedValue) return;
      state.expression = state.decodedValue;
      state.displayValue = state.decodedValue;
      state.justEvaluated = true;
      state.error = false;
      renderCalculator();
      showToast('Loaded ' + state.decodedValue + ' into calculator');
    });

    els.speakReverseBtn.addEventListener('click', () => {
      if (state.decodedValue) {
        speakNumberInLang(state.decodedValue, state.reverseTargetLang);
      }
    });

    els.copyReverseBtn.addEventListener('click', () => {
      if (state.decodedValue) {
        copyText(state.decodedValue, 'decoded digits');
      }
    });
  }

  // Initialize
  populateLanguageSelects();
  bindEvents();
  renderCalculator();
  renderHistory();
  renderTranslator();
  renderReverseTranslator();
})();
