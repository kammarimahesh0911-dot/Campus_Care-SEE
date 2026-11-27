/* =====================================================================
 * i18n.js  -  WHOLE-WEBSITE LANGUAGE SWITCHER (the logic)
 * =====================================================================
 * "i18n" = internationalisation (translating a website).
 *
 * The WORDS live in js/translations.js. This file only contains the LOGIC.
 *
 * HOW IT WORKS (4 simple ideas):
 *   1. Every page is written in English. We never edit the HTML text.
 *   2. When a language is chosen, we walk through ALL text on the page and
 *      replace each English text with its translation from the table.
 *      We also translate placeholder="", title="" and aria-label="" attributes.
 *   3. We remember the original English of every text we change, so
 *      switching back to English (or to another language) always works.
 *   4. A "MutationObserver" (a browser tool that tells us when the page
 *      changes) translates text that JavaScript adds LATER: toasts, new table
 *      rows, timeline items, error messages, filter counters, etc.
 *
 * WHAT IS NOT TRANSLATED ON PURPOSE:
 *   person names, case IDs, numbers, e-mail addresses and anything the user
 *   typed (complaint titles, replies). Text with no row in the table stays English.
 *
 * LOAD ORDER (see the bottom of every HTML page):
 *   data.js -> translations.js -> i18n.js -> script.js -> animations.js
 * script.js calls CC_I18N.start() once its own setup is finished, and calls
 * CC_I18N.setLanguage(code) whenever the language drop-down changes.
 * ===================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------
   * 1. SETTINGS
   * --------------------------------------------------------------- */

  // Same localStorage key that script.js uses to remember the language.
  var STORAGE_LANG = 'campuscare_lang';

  // Which column of a translations.js row belongs to which language.
  var COLUMN = { hi: 1, kn: 2, ta: 3 };

  // Locale codes the browser understands (used ONLY for month / weekday names).
  var LOCALE = { hi: 'hi-IN', kn: 'kn-IN', ta: 'ta-IN' };

  // Attributes whose text is shown to the user, so they are translated too.
  var TEXT_ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'alt'];

  // Parts of the page we must NOT touch:
  //   script / style  -> code, not text
  //   textarea        -> text the user is typing
  //   .cc-chat-body   -> chatbot messages (already written in the chosen language)
  //   [data-no-translate] -> anything you mark by hand in the HTML
  var SKIP_SELECTOR = 'script, style, noscript, textarea, .cc-chat-body, [data-no-translate]';
  // For ATTRIBUTES (placeholder, title ...) a <textarea> is fine to translate
  // (its placeholder is our text; only what the user types is protected).
  var SKIP_ATTRIBUTE_SELECTOR = 'script, style, .cc-chat-body, [data-no-translate]';

  var currentLang = readSavedLanguage(); // 'en', 'hi', 'kn' or 'ta'
  var started = false;                   // becomes true when start() is called

  /* ---------------------------------------------------------------
   * 2. BUILD THE LOOKUP TABLES FROM translations.js
   * --------------------------------------------------------------- */

  // exact[lang]["English text"] = "translated text"
  var exact = { hi: {}, kn: {}, ta: {} };
  // patterns[lang] = list of templates that contain placeholders such as {0}
  var patterns = { hi: [], kn: [], ta: [] };

  // Placeholder kinds -> the piece of regular expression that matches them.
  //   {0}  any text      {#0}  a number / time like 58, 71%, 01h 12m      {c0}  a Case ID
  var PLACEHOLDER_REGEX = {
    '':  '(.+?)',
    '#': '(\\d[\\d.,:%a-z ]*?)',
    'c': '(CC-\\d{4}-\\d{4})'
  };
  var PLACEHOLDER_TOKEN = /\{([#c]?)(\d)\}/g;

  // Remove extra spaces / line breaks so "a   b\n c" and "a b c" count as the same text.
  function normalise(text) {
    return String(text).replace(/\s+/g, ' ').trim();
  }

  function has(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  // Turn an English template such as 'Select {c0}' into a regular expression.
  function buildPattern(englishTemplate, translatedTemplate) {
    var source = '';
    var lastEnd = 0;
    var literalLength = 0;
    var token;
    PLACEHOLDER_TOKEN.lastIndex = 0;
    while ((token = PLACEHOLDER_TOKEN.exec(englishTemplate)) !== null) {
      var fixedText = englishTemplate.slice(lastEnd, token.index);
      source += escapeRegex(fixedText) + PLACEHOLDER_REGEX[token[1]];
      literalLength += fixedText.length;
      lastEnd = token.index + token[0].length;
    }
    var tail = englishTemplate.slice(lastEnd);
    source += escapeRegex(tail);
    literalLength += tail.length;
    return {
      regex: new RegExp('^' + source + '$'),
      output: translatedTemplate,
      weight: literalLength // longer fixed text = more specific = tried first
    };
  }

  function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  (window.CC_TRANSLATIONS || []).forEach(function (row) {
    var english = normalise(row[0]);
    Object.keys(COLUMN).forEach(function (lang) {
      var translated = row[COLUMN[lang]];
      if (!translated) { return; } // a missing translation simply stays English
      if (english.indexOf('{') > -1) {
        patterns[lang].push(buildPattern(english, translated));
      } else {
        exact[lang][english] = translated;
      }
    });
  });
  Object.keys(patterns).forEach(function (lang) {
    patterns[lang].sort(function (a, b) { return b.weight - a.weight; });
  });

  /* ---------------------------------------------------------------
   * 3. TRANSLATE ONE PIECE OF TEXT
   * --------------------------------------------------------------- */

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var dateNames = {}; // cache: dateNames.hi = { months: {...}, weekdays: {...} }

  // Month and weekday names come from the browser's own calendar data (Intl),
  // so we do not have to type (and possibly mistype) them by hand.
  function getDateNames(lang) {
    if (dateNames[lang]) { return dateNames[lang]; }
    var names = { months: {}, weekdays: {} };
    try {
      var monthFormat = new Intl.DateTimeFormat(LOCALE[lang], { month: 'short' });
      var dayFormat = new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'short' });
      MONTHS.forEach(function (abbr, i) { names.months[abbr] = monthFormat.format(new Date(2024, i, 15)); });
      // 1 Jan 2024 was a Monday, so the 7 days after it are Mon..Sun.
      WEEKDAYS.forEach(function (abbr, i) { names.weekdays[abbr] = dayFormat.format(new Date(2024, 0, 1 + i)); });
    } catch (error) {
      names = { months: {}, weekdays: {} }; // old browser: leave dates in English
    }
    dateNames[lang] = names;
    return names;
  }

  // Dates like "May 18, 2024", "Apr 01 – May 19, 2024" or "Mar 05, 2024 at 09:30 AM".
  // Only runs when the WHOLE text is made of date / time pieces, so a sentence
  // that merely contains the word "May" is never changed.
  var MONTH_DAY = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}\b/g;
  var DATE_HINT = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d/; // does it contain a month + day?
  var CLOCK_TIME = /\b\d{1,2}:\d{2} (AM|PM)\b/g;

  function translateDate(core, lang) {
    var names = getDateNames(lang);
    if (has(names.weekdays, core)) { return names.weekdays[core]; }
    var leftover = core.replace(MONTH_DAY, '').replace(CLOCK_TIME, '')
      .replace(/\b\d{4}\b/g, '').replace(/\bat\b/g, '').replace(/[\s,\u2013\-]+/g, '');
    if (leftover !== '' || !DATE_HINT.test(core)) { return core; } // not purely a date -> leave it alone
    return core
      // "May 18, 2024" -> "18 मई 2024" (day, month name, year - the order used in Indian languages)
      .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2}), (\d{4})/g, function (all, abbr, day, year) {
        return day + ' ' + (names.months[abbr] || abbr) + ' ' + year;
      })
      // "May 18" (no year) -> "18 मई"
      .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2})\b/g, function (all, abbr, day) {
        return day + ' ' + (names.months[abbr] || abbr);
      })
      .replace(/(\d{4}) at (\d)/, '$1, $2'); // "2024 at 09:30" -> "2024, 09:30"
  }

  // Core translation of already-cleaned text. Order of attempts:
  //   a) exact match in the table
  //   b) template match ("Select {c0}")
  //   c) text joined with " · " -> translate each part separately
  //   d) a date / time
  // Returns the SAME text if nothing matches.
  function translateCore(core, lang) {
    if (has(exact[lang], core)) { return exact[lang][core]; }

    var list = patterns[lang];
    for (var i = 0; i < list.length; i++) {
      var match = list[i].regex.exec(core);
      if (match) {
        return list[i].output.replace(PLACEHOLDER_TOKEN, function (whole, kind, index) {
          return translateCore(match[Number(index) + 1], lang); // translate the inserted value too
        });
      }
    }

    if (core.indexOf(' \u00B7 ') > -1) {
      var changed = false;
      var parts = core.split(' \u00B7 ').map(function (part) {
        var result = translateCore(part, lang);
        if (result !== part) { changed = true; }
        return result;
      });
      if (changed) { return parts.join(' \u00B7 '); }
    }

    return translateDate(core, lang);
  }

  // Public-style helper: translate any string, keeping its leading/trailing spaces.
  function translateText(text, lang) {
    if (lang === 'en' || !exact[lang]) { return text; }
    var core = normalise(text);
    if (!core) { return text; }
    var result = translateCore(core, lang);
    if (result === core) { return text; } // not in the table -> unchanged
    return text.match(/^\s*/)[0] + result + text.match(/\s*$/)[0];
  }

  /* ---------------------------------------------------------------
   * 4. TRANSLATE THE PAGE (text nodes + attributes)
   * --------------------------------------------------------------- */

  // We remember, for every piece of text we change:  { orig: English, shown: what we wrote }
  // If the current text still equals "shown", nobody has changed it since, so
  // "orig" is still the right English source. If it differs, JavaScript wrote
  // new English text and we treat that new text as the source.
  var textMemory = new WeakMap();      // text node -> { orig, shown }
  var attributeMemory = new WeakMap(); // element   -> { attributeName: { orig, shown } }

  function isSkipped(node) {
    var element = node.nodeType === 1 ? node : node.parentElement;
    return !element || element.closest(SKIP_SELECTOR) !== null;
  }

  function translateTextNode(node) {
    if (isSkipped(node)) { return; }
    var memory = textMemory.get(node);
    var english = (memory && node.data === memory.shown) ? memory.orig : node.data;

    // IMPORTANT: <option> elements without a value="" use their TEXT as value.
    // Freeze the English text as the value first, so translating the label
    // never changes the value that the rest of the code compares against.
    var parent = node.parentNode;
    if (parent && parent.nodeName === 'OPTION' && !parent.hasAttribute('value')) {
      parent.setAttribute('value', normalise(english));
    }

    var shown = translateText(english, currentLang);
    if (shown !== node.data) { node.data = shown; }
    if (shown !== english || memory) { textMemory.set(node, { orig: english, shown: shown }); }
  }

  function translateAttribute(element, name) {
    if (!element.hasAttribute(name) || element.closest(SKIP_ATTRIBUTE_SELECTOR)) { return; }
    var all = attributeMemory.get(element) || {};
    var memory = all[name];
    var current = element.getAttribute(name);
    var english = (memory && current === memory.shown) ? memory.orig : current;
    var shown = translateText(english, currentLang);
    if (shown !== current) { element.setAttribute(name, shown); }
    if (shown !== english || memory) {
      all[name] = { orig: english, shown: shown };
      attributeMemory.set(element, all);
    }
  }

  function translateElementAttributes(element) {
    TEXT_ATTRIBUTES.forEach(function (name) { translateAttribute(element, name); });
  }

  // Translate a node and everything inside it.
  function translateTree(root) {
    if (root.nodeType === 3) { translateTextNode(root); return; } // a text node
    if (root.nodeType !== 1) { return; }                          // ignore comments etc.
    if (root.closest(SKIP_ATTRIBUTE_SELECTOR)) { return; }

    translateElementAttributes(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) { translateTextNode(node); }
    var selector = TEXT_ATTRIBUTES.map(function (n) { return '[' + n + ']'; }).join(',');
    Array.prototype.forEach.call(root.querySelectorAll(selector), translateElementAttributes);
  }

  /* ---------------------------------------------------------------
   * 5. WATCH THE PAGE FOR NEW TEXT (toasts, new rows, messages ...)
   * --------------------------------------------------------------- */
  var observer = new MutationObserver(function (changes) {
    changes.forEach(function (change) {
      if (change.type === 'characterData') {
        translateTextNode(change.target);
      } else if (change.type === 'attributes') {
        translateAttribute(change.target, change.attributeName);
      } else {
        Array.prototype.forEach.call(change.addedNodes, translateTree);
      }
    });
    // Our own edits trigger this callback again, but the second pass finds
    // nothing new to change, so it stops by itself (no endless loop).
  });

  /* ---------------------------------------------------------------
   * 6. PUBLIC API  (window.CC_I18N)
   * --------------------------------------------------------------- */

  function readSavedLanguage() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_LANG)); // script.js saves it as JSON
      return COLUMN[saved] ? saved : 'en';
    } catch (error) {
      return 'en';
    }
  }

  // Change the language of the whole page (called by the language drop-down).
  function setLanguage(lang) {
    currentLang = COLUMN[lang] ? lang : 'en';
    document.documentElement.setAttribute('lang', currentLang); // helps screen readers and fonts
    if (started) { translateTree(document.documentElement); }
  }

  // Begin translating. script.js calls this AFTER it has built the page,
  // so its own setup code always sees plain English text.
  function start() {
    if (started) { return; }
    started = true;
    document.documentElement.setAttribute('lang', currentLang);
    translateTree(document.documentElement);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: TEXT_ATTRIBUTES
    });
  }

  window.CC_I18N = {
    start: start,
    setLanguage: setLanguage,
    getLanguage: function () { return currentLang; },
    translate: function (text) { return translateText(text, currentLang); }
  };
})();
