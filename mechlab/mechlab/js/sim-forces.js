/**
 * Simulator 1: Forces and Equilibrium
 * ---------------------------------------------------------------------------
 * Allows students to drag force arrow tips directly on the HTML5 canvas or
 * adjust magnitude (N) and angle (deg) sliders. Computes x/y components,
 * the resultant vector R, and checks whether the body is in equilibrium.
 */
(function (global) {
  'use strict';

  var MAX_FORCES = 8;
  var DASH_PATTERNS = [[], [8, 4], [3, 4], [12, 4, 3, 4], [6, 3], [2, 3]];

  var DEFAULT_FORCES = [
    { id: 'F1', name: 'Force 1 (F₁)', mag: 40, angle: 30, dash: [] },
    { id: 'F2', name: 'Force 2 (F₂)', mag: 35, angle: 150, dash: [8, 4] },
    { id: 'F3', name: 'Force 3 (F₃)', mag: 38, angle: 265, dash: [3, 4] }
  ];

  var state = {
    forces: cloneForces(DEFAULT_FORCES),
    draggingIndex: -1,
    activeIndex: 0
  };

  function cloneForces(list) {
    return list.map(function (f) {
      return { id: f.id, name: f.name, mag: f.mag, angle: f.angle, dash: f.dash.slice() };
    });
  }

  function renumberForces() {
    state.forces.forEach(function (f, idx) {
      var n = idx + 1;
      f.id = 'F' + n;
      f.name = 'Force ' + n + ' (F' + n + ')';
      f.dash = DASH_PATTERNS[idx % DASH_PATTERNS.length].slice();
    });
  }

  /**
   * Pure physics calculation for a list of 2D forces.
   * Uses standard engineering convention: 0° = +x (right), 90° = +y (up).
   */
  function calculateForcesPhysics(forces) {
    var sumFx = 0;
    var sumFy = 0;
    var components = forces.map(function (f) {
      var mag = Math.max(0, Number(f.mag) || 0);
      var rad = ((Number(f.angle) || 0) * Math.PI) / 180;
      var fx = mag * Math.cos(rad);
      var fy = mag * Math.sin(rad);
      sumFx += fx;
      sumFy += fy;
      return {
        id: f.id,
        mag: mag,
        angle: ((Number(f.angle) || 0) % 360 + 360) % 360,
        fx: fx,
        fy: fy
      };
    });

    var resultantMag = Math.sqrt(sumFx * sumFx + sumFy * sumFy);
    var resultantAngle = 0;
    if (resultantMag > 1e-6) {
      resultantAngle = (Math.atan2(sumFy, sumFx) * 180) / Math.PI;
      if (resultantAngle < 0) resultantAngle += 360;
    }

    var allZero = components.every(function (c) {
      return c.mag < 1e-6;
    });
    // Allow 1.0 N tolerance when dragging arrows by hand
    var isEquilibrium = resultantMag <= 1.0;
    var equilibrantAngle = (resultantAngle + 180) % 360;

    return {
      components: components,
      sumFx: sumFx,
      sumFy: sumFy,
      resultantMag: resultantMag,
      resultantAngle: resultantAngle,
      equilibrantAngle: equilibrantAngle,
      isEquilibrium: isEquilibrium,
      allZero: allZero
    };
  }

  function renderControls() {
    var container = document.getElementById('forces-controls-list');
    if (!container) return;
    container.innerHTML = '';

    var addBtn = document.getElementById('forces-add-btn');
    if (addBtn) {
      addBtn.disabled = state.forces.length >= MAX_FORCES;
      addBtn.textContent = state.forces.length >= MAX_FORCES ? 'Max ' + MAX_FORCES + ' Forces' : '+ Add Force';
    }

    if (state.forces.length === 0) {
      container.innerHTML = '<div class="sub-card">No forces active. Click "+ Add Force" above to add a pull.</div>';
      return;
    }

    state.forces.forEach(function (f, idx) {
      var card = document.createElement('div');
      card.className = 'sub-card';
      card.innerHTML =
        '<div class="sub-card-head">' +
          '<span>' + f.name + '</span>' +
          '<div class="mini-actions">' +
            '<span class="value-chip" id="force-comp-' + idx + '"></span>' +
            '<button type="button" class="btn btn-sm btn-ghost" data-remove-force="' + idx + '" aria-label="Remove ' + f.name + '">Remove</button>' +
          '</div>' +
        '</div>' +
        '<div class="slider-label-row">' +
          '<label for="force-mag-' + idx + '">Magnitude</label>' +
          '<span class="value-chip" id="force-mag-val-' + idx + '">' + f.mag.toFixed(0) + ' N</span>' +
        '</div>' +
        '<input type="range" id="force-mag-' + idx + '" min="0" max="100" step="1" value="' + f.mag + '" aria-label="' + f.name + ' magnitude in newtons" />' +
        '<div class="slider-label-row">' +
          '<label for="force-ang-' + idx + '">Angle (from +x)</label>' +
          '<span class="value-chip" id="force-ang-val-' + idx + '">' + Math.round(f.angle) + '°</span>' +
        '</div>' +
        '<input type="range" id="force-ang-' + idx + '" min="0" max="360" step="1" value="' + Math.round(f.angle) + '" aria-label="' + f.name + ' angle in degrees" />';

      container.appendChild(card);

      var magInput = document.getElementById('force-mag-' + idx);
      var angInput = document.getElementById('force-ang-' + idx);

      magInput.addEventListener('input', function () {
        state.forces[idx].mag = Number(magInput.value);
        state.activeIndex = idx;
        global.MechLab.markExplored('forces');
        update();
      });

      angInput.addEventListener('input', function () {
        state.forces[idx].angle = Number(angInput.value) % 360;
        state.activeIndex = idx;
        global.MechLab.markExplored('forces');
        update();
      });

      card.querySelector('[data-remove-force]').addEventListener('click', function () {
        state.forces.splice(idx, 1);
        renumberForces();
        global.MechLab.markExplored('forces');
        renderControls();
        update();
      });
    });
  }

  function syncSliderDOM(physics) {
    state.forces.forEach(function (f, idx) {
      var magEl = document.getElementById('force-mag-' + idx);
      var angEl = document.getElementById('force-ang-' + idx);
      var magVal = document.getElementById('force-mag-val-' + idx);
      var angVal = document.getElementById('force-ang-val-' + idx);
      var compEl = document.getElementById('force-comp-' + idx);

      if (magEl) magEl.value = Math.round(f.mag);
      if (angEl) angEl.value = Math.round(f.angle);
      if (magVal) magVal.textContent = global.MechLab.fmt(f.mag, 1) + ' N';
      if (angVal) angVal.textContent = Math.round(f.angle) + '°';
      if (compEl) {
        var c = physics.components[idx];
        compEl.textContent = 'Fx: ' + global.MechLab.fmt(c.fx, 1) + ' N, Fy: ' + global.MechLab.fmt(c.fy, 1) + ' N';
      }
    });
  }

  function drawCanvas(physics) {
    var canvas = document.getElementById('canvas-forces');
    if (!canvas) return;
    var setup = global.MechLab.setupCanvas(canvas);
    var ctx = setup.ctx;
    var w = setup.width;
    var h = setup.height;
    var colors = global.MechLab.getThemeColors();

    ctx.clearRect(0, 0, w, h);

    var cx = w / 2;
    var cy = h / 2;
    // Scale so 100 N fits comfortably inside the half-height/width
    var maxRadius = Math.min(w, h) * 0.39;
    var pxPerNewton = maxRadius / 100;

    // Subtle polar grid circles (25 N, 50 N, 75 N, 100 N)
    ctx.save();
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    [25, 50, 75, 100].forEach(function (ring) {
      ctx.beginPath();
      ctx.arc(cx, cy, ring * pxPerNewton, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Main XY axes
    ctx.strokeStyle = colors.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, cy);
    ctx.lineTo(w - 16, cy);
    ctx.moveTo(cx, 16);
    ctx.lineTo(cx, h - 16);
    ctx.stroke();

    ctx.fillStyle = colors.muted;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('+x (0°)', w - 58, cy - 8);
    ctx.fillText('-x (180°)', 18, cy - 8);
    ctx.fillText('+y (90°)', cx + 8, 26);
    ctx.fillText('-y (270°)', cx + 8, h - 14);
    ctx.restore();

    var palette = [colors.primary, colors.info, colors.warn];

    // Draw each force arrow
    state.forces.forEach(function (f, idx) {
      var c = physics.components[idx];
      if (c.mag <= 0.1) return;
      var rad = (c.angle * Math.PI) / 180;
      var tx = cx + c.mag * pxPerNewton * Math.cos(rad);
      var ty = cy - c.mag * pxPerNewton * Math.sin(rad);

      global.MechLab.drawArrow(ctx, cx, cy, tx, ty, {
        color: palette[idx % palette.length],
        lineWidth: 3.2,
        dash: f.dash,
        label: f.id + ' (' + global.MechLab.fmt(c.mag, 0) + ' N, ' + Math.round(c.angle) + '°)'
      });

      // Draggable handle circle at the tip
      ctx.save();
      ctx.beginPath();
      ctx.arc(tx, ty, state.draggingIndex === idx ? 9 : 7, 0, Math.PI * 2);
      ctx.fillStyle = colors.surface;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = palette[idx % palette.length];
      ctx.stroke();
      ctx.restore();
    });

    // Draw resultant vector R if non-zero
    if (physics.resultantMag > 1.0) {
      var rRad = (physics.resultantAngle * Math.PI) / 180;
      var rClamped = Math.min(physics.resultantMag, 125);
      var rx = cx + rClamped * pxPerNewton * Math.cos(rRad);
      var ry = cy - rClamped * pxPerNewton * Math.sin(rRad);

      // Dashed x and y component helpers for R
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = colors.success;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(rx, cy);
      ctx.lineTo(rx, ry);
      ctx.moveTo(cx, ry);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.restore();

      global.MechLab.drawArrow(ctx, cx, cy, rx, ry, {
        color: colors.success,
        lineWidth: 3.6,
        dash: [10, 5],
        label: 'Resultant R (' + global.MechLab.fmt(physics.resultantMag, 1) + ' N)'
      });
    }

    // Center pivot dot
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = colors.text;
    ctx.fill();
    ctx.restore();
  }

  function updateReadouts(physics) {
    var statusEl = document.getElementById('forces-status');
    var readoutEl = document.getElementById('forces-readout');
    if (statusEl) {
      if (physics.allZero) {
        statusEl.className = 'status-banner status-info';
        statusEl.textContent = 'ℹ All forces are 0 N. Drag an arrow or move a slider to add a pull.';
      } else if (physics.isEquilibrium) {
        statusEl.className = 'status-banner status-ok';
        statusEl.textContent =
          '✓ In Equilibrium! The x and y pulls balance out (Resultant R = ' +
          global.MechLab.fmt(physics.resultantMag, 2) +
          ' N ≈ 0 N).';
      } else {
        statusEl.className = 'status-banner status-warn';
        statusEl.textContent =
          '⚠ Not in Equilibrium — Net resultant is ' +
          global.MechLab.fmt(physics.resultantMag, 2) +
          ' N at ' +
          global.MechLab.fmt(physics.resultantAngle, 1) +
          '°. Needs ' +
          global.MechLab.fmt(physics.resultantMag, 2) +
          ' N at ' +
          global.MechLab.fmt(physics.equilibrantAngle, 1) +
          '° to balance.';
      }
    }

    if (readoutEl) {
      readoutEl.innerHTML =
        '<div class="readout-item"><span class="readout-label">Total Horizontal (ΣFx)</span><span class="readout-val">' +
        global.MechLab.fmt(physics.sumFx, 2) +
        ' N</span></div>' +
        '<div class="readout-item"><span class="readout-label">Total Vertical (ΣFy)</span><span class="readout-val">' +
        global.MechLab.fmt(physics.sumFy, 2) +
        ' N</span></div>' +
        '<div class="readout-item"><span class="readout-label">Resultant (R)</span><span class="readout-val">' +
        global.MechLab.fmt(physics.resultantMag, 2) +
        ' N</span></div>' +
        '<div class="readout-item"><span class="readout-label">Resultant Angle</span><span class="readout-val">' +
        global.MechLab.fmt(physics.resultantAngle, 1) +
        '°</span></div>';
    }
  }

  function update() {
    var physics = calculateForcesPhysics(state.forces);
    syncSliderDOM(physics);
    drawCanvas(physics);
    updateReadouts(physics);
  }

  function bindCanvasDragging() {
    var canvas = document.getElementById('canvas-forces');
    if (!canvas) return;

    function getCanvasPos(evt) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: evt.clientX - rect.left,
        y: evt.clientY - rect.top,
        w: rect.width,
        h: rect.height
      };
    }

    canvas.addEventListener('pointerdown', function (evt) {
      var pos = getCanvasPos(evt);
      var cx = pos.w / 2;
      var cy = pos.h / 2;
      var pxPerNewton = (Math.min(pos.w, pos.h) * 0.39) / 100;

      var bestIdx = -1;
      var bestDist = 26; // generous touch/mouse hit radius
      state.forces.forEach(function (f, idx) {
        var rad = (f.angle * Math.PI) / 180;
        var tx = cx + f.mag * pxPerNewton * Math.cos(rad);
        var ty = cy - f.mag * pxPerNewton * Math.sin(rad);
        var d = Math.hypot(pos.x - tx, pos.y - ty);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });

      if (bestIdx !== -1) {
        state.draggingIndex = bestIdx;
        state.activeIndex = bestIdx;
        canvas.setPointerCapture(evt.pointerId);
      }
    });

    canvas.addEventListener('pointermove', function (evt) {
      if (state.draggingIndex === -1) return;
      var pos = getCanvasPos(evt);
      var cx = pos.w / 2;
      var cy = pos.h / 2;
      var pxPerNewton = (Math.min(pos.w, pos.h) * 0.39) / 100;

      var dx = pos.x - cx;
      var dy = cy - pos.y; // canvas y points down, physics +y points up
      var mag = Math.min(100, Math.max(0, Math.round(Math.hypot(dx, dy) / pxPerNewton)));
      var angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (angle < 0) angle += 360;

      state.forces[state.draggingIndex].mag = mag;
      state.forces[state.draggingIndex].angle = Math.round(angle) % 360;
      global.MechLab.markExplored('forces');
      update();
    });

    function stopDrag() {
      state.draggingIndex = -1;
    }
    canvas.addEventListener('pointerup', stopDrag);
    canvas.addEventListener('pointercancel', stopDrag);
  }

  /**
   * Builds the 4-step Guided Mode walkthrough using the student's live numbers.
   */
  function getGuidedSteps() {
    var p = calculateForcesPhysics(state.forces);
    var fmt = global.MechLab.fmt;
    var count = p.components.length;

    var forceNames = count > 0
      ? p.components.map(function (c) { return c.id; }).join(', ')
      : 'No active forces';
    var fbdDetails = count > 0
      ? p.components.map(function (c) {
          return c.id + ' = ' + fmt(c.mag, 1) + ' N at ' + Math.round(c.angle) + '°';
        }).join(',  ')
      : '0 N (add a force to inspect)';

    var fxList = count > 0
      ? p.components.map(function (c) { return c.id + 'x = ' + fmt(c.fx, 1) + ' N'; }).join(', ')
      : 'None (0 N)';
    var fyList = count > 0
      ? p.components.map(function (c) { return c.id + 'y = ' + fmt(c.fy, 1) + ' N'; }).join(', ')
      : 'None (0 N)';

    var rxFormula = count > 0
      ? p.components.map(function (c) { return c.id + 'x'; }).join(' + ')
      : '0';
    var ryFormula = count > 0
      ? p.components.map(function (c) { return c.id + 'y'; }).join(' + ')
      : '0';
    var rxNumbers = count > 0
      ? p.components.map(function (c) { return '(' + fmt(c.fx, 1) + ')'; }).join(' + ') + ' = ' + fmt(p.sumFx, 2) + ' N'
      : '0.00 N';
    var ryNumbers = count > 0
      ? p.components.map(function (c) { return '(' + fmt(c.fy, 1) + ')'; }).join(' + ') + ' = ' + fmt(p.sumFy, 2) + ' N'
      : '0.00 N';

    return [
      {
        stepTitle: 'Step 1: Draw the Free Body Diagram',
        question: 'We have ' + count + ' force' + (count === 1 ? '' : 's') + ' acting on one point. What do you think comes next to study them clearly?',
        options: [
          {
            label: 'Sketch every force arrow from the center point with its size (N) and angle (°)',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Add all the Newton values directly without checking their angles',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Direction matters! Pulling left and pulling right cancel out instead of simply adding.'
          },
          {
            label: 'Ignore the smallest force so the math looks shorter',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Even a small force changes whether the point stays balanced.'
          }
        ],
        formulaPlain: 'Draw all active pulls from the center with magnitude and direction.',
        formulaMath: forceNames + ' drawn from origin (0, 0)',
        substituted: fbdDetails,
        result: 'Free Body Diagram is ready.'
      },
      {
        stepTitle: 'Step 2: Choose Axes & Split into Components',
        question: 'Next, we pick +x (right) and +y (up) axes. What do you think comes next?',
        options: [
          {
            label: 'Split each angled force into Fx = F·cos(θ) and Fy = F·sin(θ)',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Multiply every force by g = 9.81 m/s²',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Your forces are already in newtons (N), not kilograms!'
          },
          {
            label: 'Use sine for x and cosine for y when angles start from the +x axis',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Since θ is measured from the horizontal +x axis, adjacent side (x) uses cos(θ).'
          }
        ],
        formulaPlain: 'Break every diagonal pull into a sideways part (x) and an up/down part (y).',
        formulaMath: 'Fx = F · cos(θ),   Fy = F · sin(θ)',
        substituted: 'x-parts: ' + fxList + '\ny-parts: ' + fyList,
        result: 'All forces are now aligned with x and y.'
      },
      {
        stepTitle: 'Step 3: Write the Equilibrium Sums (ΣFx and ΣFy)',
        question: 'Now that every force has x and y parts, what do you think comes next?',
        options: [
          {
            label: 'Add all x parts together (ΣFx) and add all y parts together (ΣFy)',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Multiply ΣFx by ΣFy to get the resultant',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Forces in the same direction add up; we do not multiply forces together.'
          },
          {
            label: 'Keep only ΣFx and drop ΣFy',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: An object can still move up or down if ΣFy is not zero!'
          }
        ],
        formulaPlain: 'Total sideways pull = sum of x parts. Total vertical pull = sum of y parts.',
        formulaMath: 'Rx = ΣFx = ' + rxFormula + ',   Ry = ΣFy = ' + ryFormula,
        substituted: 'Rx = ' + rxNumbers + '\nRy = ' + ryNumbers,
        result: 'ΣFx = ' + fmt(p.sumFx, 2) + ' N,  ΣFy = ' + fmt(p.sumFy, 2) + ' N'
      },
      {
        stepTitle: 'Step 4: Solve for Resultant R & Check Equilibrium',
        question: 'We have Rx and Ry. What do you think comes next to finish?',
        options: [
          {
            label: 'Combine Rx and Ry with Pythagoras R = √(Rx² + Ry²) and check if R ≈ 0 N',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Add |Rx| + |Ry| without squaring',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Rx and Ry sit at 90° to each other, so they form the legs of a right triangle.'
          },
          {
            label: 'Divide Rx by Ry to get the magnitude in newtons',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Dividing components finds the angle (via tan⁻¹), not the size in newtons.'
          }
        ],
        formulaPlain: 'Use the right-triangle rule to combine Rx and Ry into one net force R.',
        formulaMath: 'R = √(Rx² + Ry²),   θ = atan2(Ry, Rx)',
        substituted:
          'R = √((' + fmt(p.sumFx, 2) + ')² + (' + fmt(p.sumFy, 2) + ')²) = ' + fmt(p.resultantMag, 2) + ' N at ' + fmt(p.resultantAngle, 1) + '°',
        result: p.isEquilibrium
          ? '✓ Resultant R ≈ 0 N → The system is in equilibrium!'
          : '⚠ Resultant R = ' + fmt(p.resultantMag, 2) + ' N → Not balanced yet.'
      }
    ];
  }

  function init() {
    renderControls();
    bindCanvasDragging();

    var addBtn = document.getElementById('forces-add-btn');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        if (state.forces.length >= MAX_FORCES) return;
        var nextAngle = (45 * state.forces.length) % 360;
        state.forces.push({
          id: 'F' + (state.forces.length + 1),
          name: 'Force ' + (state.forces.length + 1),
          mag: 30,
          angle: nextAngle,
          dash: []
        });
        renumberForces();
        global.MechLab.markExplored('forces');
        renderControls();
        update();
      });
    }

    var balanceBtn = document.getElementById('forces-balance-btn');
    if (balanceBtn) {
      balanceBtn.addEventListener('click', function () {
        if (state.forces.length === 0) return;

        if (state.forces.length === 1) {
          var single = calculateForcesPhysics([state.forces[0]]);
          state.forces.push({
            id: 'F2',
            name: 'Force 2 (F2)',
            mag: Number(Math.min(100, single.resultantMag).toFixed(1)),
            angle: Math.round(single.equilibrantAngle) % 360,
            dash: []
          });
          renumberForces();
          renderControls();
        } else {
          // Adjust the last force so all forces sum to ~0 N
          var others = state.forces.slice(0, state.forces.length - 1);
          var partial = calculateForcesPhysics(others);
          var lastIdx = state.forces.length - 1;
          state.forces[lastIdx].mag = Number(Math.min(100, partial.resultantMag).toFixed(1));
          state.forces[lastIdx].angle = Math.round(partial.equilibrantAngle) % 360;
        }
        global.MechLab.markExplored('forces');
        update();
      });
    }

    var resetBtn = document.getElementById('forces-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.forces = cloneForces(DEFAULT_FORCES);
        renderControls();
        update();
      });
    }

    update();
  }

  global.MechLabSims = global.MechLabSims || {};
  global.MechLabSims.forces = {
    init: init,
    redraw: update,
    getGuidedSteps: getGuidedSteps,
    calculateForcesPhysics: calculateForcesPhysics
  };
})(window);
