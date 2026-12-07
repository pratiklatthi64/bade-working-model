/**
 * MechLab Language Dictionary (i18n)
 * ---------------------------------------------------------------------------
 * All interface text lives in one place so a regional language (for example,
 * Hindi, Marathi, Tamil, or Spanish) can be added later by copying the `en`
 * object and translating the strings.
 */
(function (global) {
  'use strict';

  var MECHLAB_I18N = {
    en: {
      appName: 'MechLab',
      appTagline: 'Visual Applied Mechanics',
      navHome: 'Home',
      navSimulators: 'Simulators',
      navConcepts: 'Concept Cards',
      navQuiz: 'Practice Quiz',
      navProgress: 'My Progress',
      heroTitle: 'Understand mechanics by seeing how forces move.',
      heroSubtitle:
        'Applied Mechanics does not have to feel abstract. Move sliders, drag arrows, and watch every equation come alive in small, friendly steps.',
      startLearning: 'Start learning →',
      topicsHeading: 'Choose a Topic',

      // Encouraging feedback phrases (never harsh, never say just "wrong")
      encourageTryAgain: 'Good try! Let us look at this step together.',
      encourageQuizWrong: 'Good try, let us look at this step together. Use a hint below whenever you like.',
      encourageRight: 'Nice thinking! You got that right.',
      encourageQuizRight: 'Well done! Take a moment to see why that works.',

      // Theme labels
      darkModeLabel: 'Dark mode',
      lightModeLabel: 'Light mode'
    }
  };

  var currentLang = 'en';

  /**
   * Look up a translated string by key.
   * Falls back to English if a key is missing in another language.
   */
  function t(key) {
    var dict = MECHLAB_I18N[currentLang] || MECHLAB_I18N.en;
    if (Object.prototype.hasOwnProperty.call(dict, key)) {
      return dict[key];
    }
    return MECHLAB_I18N.en[key] || key;
  }

  /**
   * Apply translations to all elements marked with [data-i18n].
   */
  function applyI18n() {
    if (typeof document === 'undefined') return;
    var nodes = document.querySelectorAll('[data-i18n]');
    nodes.forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (key) {
        el.textContent = t(key);
      }
    });
  }

  global.MECHLAB_I18N = MECHLAB_I18N;
  global.MechLabI18N = {
    t: t,
    applyI18n: applyI18n,
    setLanguage: function (lang) {
      if (MECHLAB_I18N[lang]) {
        currentLang = lang;
        applyI18n();
      }
    },
    getLanguage: function () {
      return currentLang;
    }
  };
})(window);
