/**
 * MechLab Main Application Controller
 * ---------------------------------------------------------------------------
 * Handles:
 * - Light/Dark theme switching & canvas drawing helpers
 * - Navigation between Home, Simulators, Concept Cards, Practice Quiz, Progress
 * - Guided Mode step-by-step interactive solver inside every simulator
 * - Adaptive 5-question Practice Quiz with 3 hint levels
 * - Progress & daily streak persistence in localStorage
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'mechlab_progress_v1';
  var THEME_KEY = 'mechlab_theme_v1';

  var activeView = 'home';
  var activeSim = 'forces';

  // Guided Mode state
  var guidedState = {
    open: false,
    topicId: 'forces',
    steps: [],
    currentIndex: 0,
    solvedCurrent: false,
    lastHint: '',
    triedIndices: {}
  };

  // Quiz state
  var quizState = {
    topicId: 'forces',
    askedIds: [],
    currentQuestion: null,
    targetDifficulty: 1,
    hintLevel: 0,
    answered: false,
    selectedOption: -1,
    score: 0,
    totalCount: 5,
    finished: false,
    adaptNote: ''
  };

  // =========================================================================
  // 1. Storage & Progress Helpers
  // =========================================================================

  function createDefaultProgress() {
    var topics = {};
    global.MECHLAB_DATA.TOPICS.forEach(function (t) {
      topics[t.id] = {
        conceptRead: false,
        simExplored: false,
        guidedDone: false,
        quizAttempts: 0,
        quizCorrect: 0,
        lastQuizScore: null,
        weak: false
      };
    });
    return {
      topics: topics,
      streak: { count: 1, lastDate: todayKey() }
    };
  }

  function todayKey() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function dayDifference(dateStrA, dateStrB) {
    var a = new Date(dateStrA + 'T00:00:00');
    var b = new Date(dateStrB + 'T00:00:00');
    return Math.round((b - a) / (1000 * 60 * 60 * 24));
  }

  function loadProgress() {
    var base = createDefaultProgress();
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.topics) {
        Object.keys(base.topics).forEach(function (id) {
          if (parsed.topics[id]) {
            base.topics[id] = Object.assign({}, base.topics[id], parsed.topics[id]);
          }
        });
      }
      if (parsed && parsed.streak) {
        base.streak = parsed.streak;
      }
    } catch (e) {
      // If storage is unavailable, continue smoothly in memory
    }
    return updateDailyStreak(base);
  }

  function updateDailyStreak(data) {
    var today = todayKey();
    if (!data.streak || !data.streak.lastDate) {
      data.streak = { count: 1, lastDate: today };
      saveProgress(data);
      return data;
    }
    if (data.streak.lastDate !== today) {
      var diff = dayDifference(data.streak.lastDate, today);
      if (diff === 1) {
        data.streak.count = (data.streak.count || 0) + 1;
      } else if (diff > 1) {
        data.streak.count = 1;
      }
      data.streak.lastDate = today;
      saveProgress(data);
    }
    return data;
  }

  function saveProgress(data) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      // Ignore storage quota errors gracefully
    }
  }

  var progressData = loadProgress();

  function getTopicPercent(topicId) {
    var t = progressData.topics[topicId];
    if (!t) return 0;
    var pct = 0;
    if (t.conceptRead) pct += 25;
    if (t.simExplored) pct += 25;
    if (t.guidedDone) pct += 25;
    if (t.lastQuizScore !== null && t.lastQuizScore >= 3) pct += 25;
    return pct;
  }

  function markExplored(topicId) {
    var t = progressData.topics[topicId];
    if (t && !t.simExplored) {
      t.simExplored = true;
      saveProgress(progressData);
    }
  }

  // =========================================================================
  // 2. Shared Math & Canvas Utilities (exposed as window.MechLab)
  // =========================================================================

  function fmt(num, decimals) {
    var d = typeof decimals === 'number' ? decimals : 2;
    var clean = Math.abs(num) < 1e-9 ? 0 : num;
    return clean.toFixed(d);
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function getThemeColors() {
    var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      return {
        surface: '#1e293b',
        surfaceSoft: '#283548',
        text: '#f1f5f9',
        muted: '#cbd5e1',
        border: '#475569',
        axis: '#94a3b8',
        grid: 'rgba(148, 163, 184, 0.2)',
        primary: '#60a5fa',
        primarySoft: 'rgba(59, 130, 246, 0.25)',
        success: '#4ade80',
        warn: '#fbbf24',
        warnSoft: 'rgba(245, 158, 11, 0.22)',
        info: '#38bdf8',
        infoSoft: 'rgba(56, 189, 248, 0.22)'
      };
    }
    return {
      surface: '#ffffff',
      surfaceSoft: '#eef2f7',
      text: '#182230',
      muted: '#475569',
      border: '#cbd5e1',
      axis: '#475569',
      grid: 'rgba(100, 116, 139, 0.18)',
      primary: '#1d4ed8',
      primarySoft: 'rgba(29, 78, 216, 0.14)',
      success: '#15803d',
      warn: '#b45309',
      warnSoft: 'rgba(180, 83, 9, 0.15)',
      info: '#0369a1',
      infoSoft: 'rgba(3, 105, 161, 0.14)'
    };
  }

  function setupCanvas(canvas) {
    var dpr = global.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    var width = Math.max(280, Math.round(rect.width || 600));
    var height = Math.max(240, Math.round(rect.height || 380));

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, width: width, height: height };
  }

  function drawArrow(ctx, x1, y1, x2, y2, opts) {
    var o = opts || {};
    var color = o.color || '#1d4ed8';
    var lineWidth = o.lineWidth || 2.5;
    var headSize = o.headSize || 10;
    var dash = o.dash || [];
    var label = o.label || '';

    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.hypot(dx, dy);
    if (len < 1) return;

    var angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.setLineDash(dash);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Solid arrowhead
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headSize * Math.cos(angle - Math.PI / 6),
      y2 - headSize * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      x2 - headSize * Math.cos(angle + Math.PI / 6),
      y2 - headSize * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();

    if (label) {
      var colors = getThemeColors();
      ctx.font = '700 12px system-ui, sans-serif';
      var pad = 4;
      var textW = ctx.measureText(label).width;
      var lx = x2 + Math.cos(angle) * 10;
      var ly = y2 + Math.sin(angle) * 10;
      // Nudge label cleanly so it stays inside canvas edges
      ctx.textAlign = Math.cos(angle) >= 0 ? 'left' : 'right';
      ctx.textBaseline = Math.sin(angle) >= 0 ? 'top' : 'bottom';
      var boxX = ctx.textAlign === 'left' ? lx - pad : lx - textW - pad;
      var boxY = ctx.textBaseline === 'top' ? ly - 2 : ly - 16;

      ctx.fillStyle = colors.surface;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(boxX, boxY, textW + pad * 2, 18);
      ctx.globalAlpha = 1;
      ctx.fillStyle = colors.text;
      ctx.fillText(label, lx, ly);
    }

    ctx.restore();
  }

  global.MechLab = {
    G: 9.81,
    fmt: fmt,
    clamp: clamp,
    getThemeColors: getThemeColors,
    setupCanvas: setupCanvas,
    drawArrow: drawArrow,
    markExplored: markExplored
  };

  // =========================================================================
  // 3. Theme & View Navigation
  // =========================================================================

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      global.localStorage.setItem(THEME_KEY, theme);
    } catch (e) {}

    var btn = document.getElementById('theme-toggle');
    var icon = document.getElementById('theme-icon');
    var label = document.getElementById('theme-label');
    if (btn && icon && label) {
      var isDark = theme === 'dark';
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      icon.textContent = isDark ? '☀️' : '🌙';
      label.textContent = isDark
        ? global.MechLabI18N.t('lightModeLabel')
        : global.MechLabI18N.t('darkModeLabel');
    }

    // Redraw active simulator so canvas adopts new theme colors immediately
    if (activeView === 'simulators' && global.MechLabSims && global.MechLabSims[activeSim]) {
      global.MechLabSims[activeSim].redraw();
    }
  }

  function initTheme() {
    var saved = null;
    try {
      saved = global.localStorage.getItem(THEME_KEY);
    } catch (e) {}
    if (!saved && global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches) {
      saved = 'dark';
    }
    applyTheme(saved === 'dark' ? 'dark' : 'light');

    var toggle = document.getElementById('theme-toggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var cur = document.documentElement.getAttribute('data-theme');
        applyTheme(cur === 'dark' ? 'light' : 'dark');
      });
    }
  }

  function switchView(viewName) {
    activeView = viewName;
    document.querySelectorAll('.view-section').forEach(function (sec) {
      sec.classList.toggle('active', sec.id === 'view-' + viewName);
    });
    document.querySelectorAll('.nav-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-view') === viewName);
    });

    if (viewName === 'home') {
      renderHomeTopics();
    } else if (viewName === 'simulators') {
      switchSimulator(activeSim);
    } else if (viewName === 'concepts') {
      renderConceptCards();
    } else if (viewName === 'quiz') {
      renderQuizTopicBar();
      renderQuizStage();
    } else if (viewName === 'progress') {
      renderProgressDashboard();
    }
  }

  function switchSimulator(simId) {
    activeSim = simId;
    document.querySelectorAll('.sim-tab').forEach(function (tab) {
      var isSel = tab.getAttribute('data-sim') === simId;
      tab.classList.toggle('active', isSel);
      tab.setAttribute('aria-selected', String(isSel));
    });
    document.querySelectorAll('.sim-panel').forEach(function (panel) {
      panel.classList.toggle('active', panel.id === 'sim-panel-' + simId);
    });

    if (global.MechLabSims && global.MechLabSims[simId]) {
      global.MechLabSims[simId].redraw();
    }

    // Close Guided Mode when switching topics so steps always match the visible simulator
    closeGuidedMode();
  }

  // =========================================================================
  // 4. Home View
  // =========================================================================

  function renderHomeTopics() {
    var grid = document.getElementById('home-topic-grid');
    if (!grid) return;
    grid.innerHTML = '';

    global.MECHLAB_DATA.TOPICS.forEach(function (topic) {
      var pct = getTopicPercent(topic.id);
      var card = document.createElement('article');
      card.className = 'topic-card';
      card.innerHTML =
        '<div class="topic-card-top">' +
          '<div>' +
            '<h3>' + topic.title + '</h3>' +
            '<p>' + topic.shortDesc + '</p>' +
          '</div>' +
          '<span class="topic-icon" aria-hidden="true">' + topic.icon + '</span>' +
        '</div>' +
        '<div class="progress-row">' +
          '<div class="progress-label"><span>Progress</span><span>' + pct + '%</span></div>' +
          '<div class="progress-track" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + topic.title + ' progress">' +
            '<div class="progress-fill" style="width:' + pct + '%"></div>' +
          '</div>' +
        '</div>' +
        '<div class="topic-card-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" data-open-sim="' + topic.id + '">Open Simulator</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-open-concept="' + topic.id + '">Concept Card</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-open-quiz="' + topic.id + '">Quiz</button>' +
        '</div>';

      grid.appendChild(card);
    });

    grid.querySelectorAll('[data-open-sim]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeSim = btn.getAttribute('data-open-sim');
        switchView('simulators');
      });
    });

    grid.querySelectorAll('[data-open-concept]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-open-concept');
        switchView('concepts');
        var target = document.getElementById('concept-card-' + id);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    grid.querySelectorAll('[data-open-quiz]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        startQuizForTopic(btn.getAttribute('data-open-quiz'));
        switchView('quiz');
      });
    });
  }

  // =========================================================================
  // 5. Guided Mode (Step-by-Step Solver inside every simulator)
  // =========================================================================

  function openGuidedMode(topicId) {
    var sim = global.MechLabSims && global.MechLabSims[topicId];
    if (!sim || !sim.getGuidedSteps) return;

    guidedState.open = true;
    guidedState.topicId = topicId;
    guidedState.steps = sim.getGuidedSteps();
    guidedState.currentIndex = 0;
    guidedState.solvedCurrent = false;
    guidedState.lastHint = '';
    guidedState.triedIndices = {};

    var panel = document.getElementById('guided-mode-panel');
    if (panel) {
      panel.classList.remove('hidden');
      renderGuidedStep();
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function closeGuidedMode() {
    guidedState.open = false;
    var panel = document.getElementById('guided-mode-panel');
    if (panel) panel.classList.add('hidden');
  }

  function renderGuidedStep() {
    var topic = global.MECHLAB_DATA.TOPICS.find(function (t) { return t.id === guidedState.topicId; });
    var titleEl = document.getElementById('guided-title');
    if (titleEl && topic) {
      titleEl.textContent = 'Step-by-Step: ' + topic.title;
    }

    var pillsEl = document.getElementById('guided-progress-pills');
    if (pillsEl) {
      pillsEl.innerHTML = guidedState.steps
        .map(function (s, idx) {
          var cls = 'step-pill';
          if (idx < guidedState.currentIndex || (idx === guidedState.currentIndex && guidedState.solvedCurrent)) {
            cls += ' done';
          } else if (idx === guidedState.currentIndex) {
            cls += ' current';
          }
          return '<span class="' + cls + '">Step ' + (idx + 1) + '</span>';
        })
        .join('');
    }

    var body = document.getElementById('guided-body');
    if (!body) return;

    var step = guidedState.steps[guidedState.currentIndex];
    if (!step) return;

    var optionsHtml = step.options
      .map(function (opt, idx) {
        var cls = 'choice-btn';
        if (guidedState.solvedCurrent && opt.isCorrect) {
          cls += ' selected-correct';
        } else if (guidedState.triedIndices[idx] && !opt.isCorrect) {
          cls += ' selected-try';
        }
        return (
          '<button type="button" class="' +
          cls +
          '" data-guided-opt="' +
          idx +
          '"' +
          (guidedState.solvedCurrent ? ' disabled' : '') +
          '>' +
          String.fromCharCode(65 + idx) +
          '. ' +
          opt.label +
          '</button>'
        );
      })
      .join('');

    var feedbackHtml = '';
    if (guidedState.lastHint && !guidedState.solvedCurrent) {
      feedbackHtml =
        '<div class="guided-feedback" role="status">' +
          '<strong>Let us think together:</strong> ' +
          guidedState.lastHint +
        '</div>';
    }

    var revealHtml = '';
    if (guidedState.solvedCurrent) {
      var isLast = guidedState.currentIndex === guidedState.steps.length - 1;
      revealHtml =
        '<div class="formula-box">' +
          '<strong>✓ ' + global.MechLabI18N.t('encourageRight') + '</strong>' +
          '<p>' + step.formulaPlain + '</p>' +
          '<div class="formula-line">' + escapeHtml(step.formulaMath) + '</div>' +
          '<div class="formula-line">' + escapeHtml(step.substituted).replace(/\n/g, '<br>') + '</div>' +
          '<p><strong>Result:</strong> ' + escapeHtml(step.result) + '</p>' +
          '<div class="mini-actions">' +
            (isLast
              ? '<button type="button" class="btn btn-primary" id="guided-finish-btn">✓ Complete Guided Walkthrough</button>'
              : '<button type="button" class="btn btn-primary" id="guided-next-btn">Next Step →</button>') +
          '</div>' +
        '</div>';
    }

    body.innerHTML =
      '<div class="guided-question-box">' +
        '<h3>' + step.stepTitle + '</h3>' +
        '<p><strong>What do you think comes next?</strong> ' + step.question + '</p>' +
        '<div class="guided-options">' + optionsHtml + '</div>' +
        feedbackHtml +
      '</div>' +
      revealHtml;

    body.querySelectorAll('[data-guided-opt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-guided-opt'));
        var chosen = step.options[idx];
        if (chosen.isCorrect) {
          guidedState.solvedCurrent = true;
          guidedState.lastHint = '';
        } else {
          guidedState.triedIndices[idx] = true;
          guidedState.lastHint = chosen.hint || global.MechLabI18N.t('encourageTryAgain');
        }
        renderGuidedStep();
      });
    });

    var nextBtn = document.getElementById('guided-next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        guidedState.currentIndex += 1;
        guidedState.solvedCurrent = false;
        guidedState.lastHint = '';
        guidedState.triedIndices = {};
        renderGuidedStep();
      });
    }

    var finishBtn = document.getElementById('guided-finish-btn');
    if (finishBtn) {
      finishBtn.addEventListener('click', function () {
        progressData.topics[guidedState.topicId].guidedDone = true;
        saveProgress(progressData);
        body.innerHTML =
          '<div class="status-banner status-ok">' +
            '✓ Wonderful job finishing all 4 steps for this problem! Your progress has been saved.' +
          '</div>' +
          '<div class="sim-footer-actions">' +
            '<button type="button" class="btn btn-secondary" id="guided-again-btn">Walk through again</button>' +
            '<button type="button" class="btn btn-primary" id="guided-quiz-btn">Try 5 Practice Questions →</button>' +
          '</div>';

        document.getElementById('guided-again-btn').addEventListener('click', function () {
          openGuidedMode(guidedState.topicId);
        });
        document.getElementById('guided-quiz-btn').addEventListener('click', function () {
          startQuizForTopic(guidedState.topicId);
          switchView('quiz');
        });
      });
    }
  }

  // =========================================================================
  // 6. Concept Cards
  // =========================================================================

  function renderConceptCards() {
    var container = document.getElementById('concept-cards-container');
    if (!container) return;
    container.innerHTML = '';

    global.MECHLAB_DATA.TOPICS.forEach(function (topic) {
      var read = progressData.topics[topic.id].conceptRead;
      var card = document.createElement('article');
      card.className = 'concept-card';
      card.id = 'concept-card-' + topic.id;
      card.innerHTML =
        '<div class="topic-card-top">' +
          '<h2>' + topic.icon + ' ' + topic.title + '</h2>' +
          '<span class="value-chip">' + (read ? '✓ Read' : 'New') + '</span>' +
        '</div>' +
        '<p>' + topic.concept.explanation + '</p>' +
        '<div class="concept-example">' +
          '<strong>' + topic.concept.exampleTitle + '</strong>' +
          '<p style="margin:0.35rem 0 0;">' + topic.concept.exampleText + '</p>' +
        '</div>' +
        '<div class="plain-formula-box">' +
          '<strong>Formula in plain words</strong>' +
          '<p style="margin:0 0 0.45rem;">' + topic.concept.formulaPlain + '</p>' +
          '<div class="formula-line">' + topic.concept.formulaSymbol + '</div>' +
        '</div>' +
        '<div class="topic-card-actions">' +
          '<button type="button" class="btn ' + (read ? 'btn-secondary' : 'btn-primary') + ' btn-sm" data-mark-concept="' + topic.id + '">' +
            (read ? '✓ Understood' : 'Mark as understood') +
          '</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-concept-sim="' + topic.id + '">' +
            'Open Simulator →' +
          '</button>' +
        '</div>';

      container.appendChild(card);
    });

    container.querySelectorAll('[data-mark-concept]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-mark-concept');
        progressData.topics[id].conceptRead = !progressData.topics[id].conceptRead;
        saveProgress(progressData);
        renderConceptCards();
      });
    });

    container.querySelectorAll('[data-concept-sim]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeSim = btn.getAttribute('data-concept-sim');
        switchView('simulators');
      });
    });
  }

  // =========================================================================
  // 7. Practice Quiz (Adaptive 5 questions, 3 levels of hints, weak topics)
  // =========================================================================

  function pickAdaptiveQuestion(topicId, targetDiff, askedIds) {
    var pool = global.MECHLAB_DATA.QUIZZES[topicId] || [];
    var remaining = pool.filter(function (q) {
      return askedIds.indexOf(q.id) === -1;
    });
    if (remaining.length === 0) return null;

    // Sort remaining by closeness to targetDifficulty
    remaining.sort(function (a, b) {
      return Math.abs(a.difficulty - targetDiff) - Math.abs(b.difficulty - targetDiff);
    });
    return remaining[0];
  }

  function startQuizForTopic(topicId) {
    quizState = {
      topicId: topicId,
      askedIds: [],
      currentQuestion: null,
      targetDifficulty: 1,
      hintLevel: 0,
      answered: false,
      selectedOption: -1,
      score: 0,
      totalCount: (global.MECHLAB_DATA.QUIZZES[topicId] || []).length,
      finished: false,
      adaptNote: 'Starting with a gentle warm-up question.'
    };
    advanceQuizQuestion();
  }

  function advanceQuizQuestion() {
    var nextQ = pickAdaptiveQuestion(quizState.topicId, quizState.targetDifficulty, quizState.askedIds);
    if (!nextQ) {
      quizState.finished = true;
      var tProg = progressData.topics[quizState.topicId];
      tProg.lastQuizScore = quizState.score;
      tProg.weak = quizState.score < 3;
      saveProgress(progressData);
      renderQuizStage();
      return;
    }

    quizState.askedIds.push(nextQ.id);
    quizState.currentQuestion = nextQ;
    quizState.hintLevel = 0;
    quizState.answered = false;
    quizState.selectedOption = -1;
    renderQuizStage();
  }

  function renderQuizTopicBar() {
    var bar = document.getElementById('quiz-topic-selector');
    if (!bar) return;
    bar.innerHTML = '';

    global.MECHLAB_DATA.TOPICS.forEach(function (topic) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sim-tab' + (quizState.topicId === topic.id ? ' active' : '');
      btn.textContent = topic.icon + ' ' + topic.title;
      btn.addEventListener('click', function () {
        startQuizForTopic(topic.id);
        renderQuizTopicBar();
      });
      bar.appendChild(btn);
    });
  }

  function renderQuizStage() {
    var stage = document.getElementById('quiz-stage');
    if (!stage) return;

    var topic = global.MECHLAB_DATA.TOPICS.find(function (t) { return t.id === quizState.topicId; });

    if (!quizState.currentQuestion && !quizState.finished) {
      startQuizForTopic(quizState.topicId);
      return;
    }

    if (quizState.finished) {
      var pct = Math.round((quizState.score / quizState.totalCount) * 100);
      var needsReview = quizState.score < 3;
      stage.innerHTML =
        '<h2>' + topic.title + ' — Quiz Summary</h2>' +
        '<div class="status-banner ' + (needsReview ? 'status-warn' : 'status-ok') + '">' +
          (needsReview
            ? 'Good effort! You got ' + quizState.score + ' out of ' + quizState.totalCount + ' (' + pct + '%). We saved this topic so you can review it calmly anytime.'
            : '✓ Well done! You got ' + quizState.score + ' out of ' + quizState.totalCount + ' (' + pct + '%).') +
        '</div>' +
        '<div class="sim-footer-actions">' +
          '<button type="button" class="btn btn-primary" id="quiz-retry-btn">Try Quiz Again</button>' +
          '<button type="button" class="btn btn-secondary" id="quiz-open-concept-btn">Review Concept Card</button>' +
          '<button type="button" class="btn btn-secondary" id="quiz-open-sim-btn">Explore Simulator</button>' +
        '</div>';

      document.getElementById('quiz-retry-btn').addEventListener('click', function () {
        startQuizForTopic(quizState.topicId);
      });
      document.getElementById('quiz-open-concept-btn').addEventListener('click', function () {
        switchView('concepts');
      });
      document.getElementById('quiz-open-sim-btn').addEventListener('click', function () {
        activeSim = quizState.topicId;
        switchView('simulators');
      });
      return;
    }

    var q = quizState.currentQuestion;
    var qNum = quizState.askedIds.length;
    var diffLabel = q.difficulty === 1 ? 'Gentle' : q.difficulty === 2 ? 'Standard' : 'Challenge';

    var optionsHtml = q.options
      .map(function (opt, idx) {
        var cls = 'choice-btn';
        if (quizState.answered) {
          if (idx === q.correctIndex) cls += ' selected-correct';
          else if (idx === quizState.selectedOption) cls += ' selected-try';
        }
        return (
          '<button type="button" class="' + cls + '" data-quiz-opt="' + idx + '"' +
          (quizState.answered ? ' disabled' : '') + '>' +
          String.fromCharCode(65 + idx) + '. ' + escapeHtml(opt) +
          '</button>'
        );
      })
      .join('');

    var hintsHtml = '';
    var hintTitles = ['Hint 1 (Small nudge)', 'Hint 2 (Bigger hint)', 'Hint 3 (Full solution)'];
    for (var h = 0; h < quizState.hintLevel; h++) {
      hintsHtml +=
        '<div class="hint-box">' +
          '<strong>' + hintTitles[h] + ':</strong> ' + escapeHtml(q.hints[h]) +
        '</div>';
    }

    var answerBanner = '';
    if (quizState.answered) {
      var isRight = quizState.selectedOption === q.correctIndex;
      answerBanner =
        '<div class="status-banner ' + (isRight ? 'status-ok' : 'status-warn') + '">' +
          (isRight
            ? '✓ ' + global.MechLabI18N.t('encourageQuizRight') + ' ' + escapeHtml(q.encouragement)
            : 'ℹ ' + global.MechLabI18N.t('encourageQuizWrong') + ' Answer: <strong>' + escapeHtml(q.options[q.correctIndex]) + '</strong>. ' + escapeHtml(q.encouragement)) +
        '</div>';
    }

    stage.innerHTML =
      '<div class="quiz-meta">' +
        '<span class="value-chip">Question ' + qNum + ' of ' + quizState.totalCount + '</span>' +
        '<span class="calm-badge" style="margin:0;">Level: ' + diffLabel + ' • ' + escapeHtml(quizState.adaptNote) + '</span>' +
      '</div>' +
      '<h2>' + escapeHtml(q.prompt) + '</h2>' +
      '<div class="guided-options">' + optionsHtml + '</div>' +
      '<div class="sim-footer-actions">' +
        (quizState.hintLevel < 3
          ? '<button type="button" class="btn btn-secondary btn-sm" id="quiz-hint-btn">💡 Show ' + hintTitles[quizState.hintLevel] + '</button>'
          : '<span class="hint-pill">All 3 hints shown</span>') +
        (quizState.answered
          ? '<button type="button" class="btn btn-primary" id="quiz-next-btn">' + (qNum === quizState.totalCount ? 'See My Results →' : 'Next Question →') + '</button>'
          : '') +
      '</div>' +
      '<div class="hint-panel">' + hintsHtml + '</div>' +
      answerBanner;

    stage.querySelectorAll('[data-quiz-opt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-quiz-opt'));
        quizState.answered = true;
        quizState.selectedOption = idx;

        var isRight = idx === q.correctIndex;
        var tProg = progressData.topics[quizState.topicId];
        tProg.quizAttempts += 1;
        if (isRight) {
          tProg.quizCorrect += 1;
          quizState.score += 1;
          quizState.targetDifficulty = Math.min(3, q.difficulty + 1);
          quizState.adaptNote = quizState.targetDifficulty > q.difficulty ? 'Stepping up gently!' : 'Steady pace!';
        } else {
          tProg.weak = true;
          quizState.targetDifficulty = Math.max(1, q.difficulty - 1);
          quizState.adaptNote = 'Moving to a gentler question next.';
        }
        saveProgress(progressData);
        renderQuizStage();
      });
    });

    var hintBtn = document.getElementById('quiz-hint-btn');
    if (hintBtn) {
      hintBtn.addEventListener('click', function () {
        quizState.hintLevel = Math.min(3, quizState.hintLevel + 1);
        renderQuizStage();
      });
    }

    var nextBtn = document.getElementById('quiz-next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        advanceQuizQuestion();
      });
    }
  }

  // =========================================================================
  // 8. My Progress Dashboard
  // =========================================================================

  function renderProgressDashboard() {
    var container = document.getElementById('progress-dashboard');
    if (!container) return;

    var completedCount = 0;
    var totalAttempts = 0;
    var totalCorrect = 0;
    var weakTopics = [];

    global.MECHLAB_DATA.TOPICS.forEach(function (topic) {
      var t = progressData.topics[topic.id];
      var pct = getTopicPercent(topic.id);
      if (pct >= 75) completedCount += 1;
      totalAttempts += t.quizAttempts;
      totalCorrect += t.quizCorrect;
      if (t.weak) weakTopics.push(topic);
    });

    var accuracyText = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) + '%' : '—';

    var weakHtml = '';
    if (weakTopics.length === 0) {
      weakHtml = '<p class="section-sub">✓ No weak topics flagged right now. Keep exploring at your own pace!</p>';
    } else {
      weakHtml = weakTopics
        .map(function (topic) {
          return (
            '<div class="weak-item">' +
              '<div><strong>' + topic.weakLabel + '</strong><div class="section-sub">' + topic.title + '</div></div>' +
              '<div class="mini-actions">' +
                '<button type="button" class="btn btn-secondary btn-sm" data-revise-concept="' + topic.id + '">Read Concept</button>' +
                '<button type="button" class="btn btn-primary btn-sm" data-revise-quiz="' + topic.id + '">Retry Quiz</button>' +
              '</div>' +
            '</div>'
          );
        })
        .join('');
    }

    var rowsHtml = global.MECHLAB_DATA.TOPICS.map(function (topic) {
      var t = progressData.topics[topic.id];
      var pct = getTopicPercent(topic.id);
      var acc = t.quizAttempts > 0 ? Math.round((t.quizCorrect / t.quizAttempts) * 100) + '% (' + t.quizCorrect + '/' + t.quizAttempts + ')' : 'Not tried yet';
      return (
        '<tr>' +
          '<td><strong>' + topic.title + '</strong></td>' +
          '<td>' + (t.conceptRead ? '✓ Read' : 'Not yet') + '</td>' +
          '<td>' + (t.simExplored ? '✓ Explored' : 'Not yet') + '</td>' +
          '<td>' + (t.guidedDone ? '✓ Done' : 'Not yet') + '</td>' +
          '<td>' + acc + '</td>' +
          '<td><strong>' + pct + '%</strong></td>' +
        '</tr>'
      );
    }).join('');

    container.innerHTML =
      '<div class="stats-grid">' +
        '<div class="stat-card"><div class="stat-value">' + completedCount + ' / 5</div><div class="stat-label">Topics Completed (75%+)</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + accuracyText + '</div><div class="stat-label">Overall Quiz Accuracy</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + progressData.streak.count + ' day' + (progressData.streak.count === 1 ? '' : 's') + '</div><div class="stat-label">Daily Study Streak</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + weakTopics.length + '</div><div class="stat-label">Topics to Revise</div></div>' +
      '</div>' +
      '<div class="weak-topics-box">' +
        '<h2 style="margin-top:0;">Topics to Revise Gently</h2>' +
        weakHtml +
      '</div>' +
      '<div class="progress-table-card">' +
        '<div class="controls-head">' +
          '<h2 style="margin:0;">Topic-by-Topic Summary</h2>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="reset-progress-btn">Reset Saved Progress</button>' +
        '</div>' +
        '<table class="progress-table">' +
          '<thead><tr><th>Topic</th><th>Concept Card</th><th>Simulator</th><th>Guided Mode</th><th>Quiz Accuracy</th><th>Progress</th></tr></thead>' +
          '<tbody>' + rowsHtml + '</tbody>' +
        '</table>' +
      '</div>';

    container.querySelectorAll('[data-revise-concept]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchView('concepts');
        var el = document.getElementById('concept-card-' + btn.getAttribute('data-revise-concept'));
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    container.querySelectorAll('[data-revise-quiz]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        startQuizForTopic(btn.getAttribute('data-revise-quiz'));
        switchView('quiz');
      });
    });

    var resetBtn = document.getElementById('reset-progress-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (global.confirm('Reset all your MechLab progress, quiz scores, and streak?')) {
          progressData = createDefaultProgress();
          saveProgress(progressData);
          renderProgressDashboard();
          renderHomeTopics();
        }
      });
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // =========================================================================
  // 9. Bootstrapping
  // =========================================================================

  function initApp() {
    global.MechLabI18N.applyI18n();
    initTheme();

    // Navigation buttons
    document.querySelectorAll('.nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchView(btn.getAttribute('data-view'));
      });
    });

    document.querySelectorAll('[data-goto-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchView(btn.getAttribute('data-goto-view'));
      });
    });

    var brandHomeBtn = document.getElementById('brand-home-btn');
    if (brandHomeBtn) {
      brandHomeBtn.addEventListener('click', function () {
        switchView('home');
      });
    }

    var startBtn = document.getElementById('start-learning-btn');
    if (startBtn) {
      startBtn.addEventListener('click', function () {
        // Pick first topic not yet 100% done, or default to forces
        var nextTopic = global.MECHLAB_DATA.TOPICS.find(function (t) {
          return getTopicPercent(t.id) < 100;
        });
        activeSim = nextTopic ? nextTopic.id : 'forces';
        switchView('simulators');
      });
    }

    // Simulator tabs
    document.querySelectorAll('.sim-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        switchSimulator(tab.getAttribute('data-sim'));
      });
    });

    // Initialize all 5 simulators
    if (global.MechLabSims) {
      Object.keys(global.MechLabSims).forEach(function (key) {
        if (global.MechLabSims[key] && global.MechLabSims[key].init) {
          global.MechLabSims[key].init();
        }
      });
    }

    // Guided mode & simulator footer actions
    var openGuidedBtn = document.getElementById('open-guided-btn');
    if (openGuidedBtn) {
      openGuidedBtn.addEventListener('click', function () {
        openGuidedMode(activeSim);
      });
    }

    var closeGuidedBtn = document.getElementById('close-guided-btn');
    if (closeGuidedBtn) {
      closeGuidedBtn.addEventListener('click', closeGuidedMode);
    }

    var simToConceptBtn = document.getElementById('sim-to-concept-btn');
    if (simToConceptBtn) {
      simToConceptBtn.addEventListener('click', function () {
        var targetId = activeSim;
        switchView('concepts');
        var card = document.getElementById('concept-card-' + targetId);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    var simToQuizBtn = document.getElementById('sim-to-quiz-btn');
    if (simToQuizBtn) {
      simToQuizBtn.addEventListener('click', function () {
        startQuizForTopic(activeSim);
        switchView('quiz');
      });
    }

    // Redraw active canvas cleanly on window resize
    global.addEventListener('resize', function () {
      if (activeView === 'simulators' && global.MechLabSims && global.MechLabSims[activeSim]) {
        global.MechLabSims[activeSim].redraw();
      }
    });

    renderHomeTopics();
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initApp);
  }
})(window);
