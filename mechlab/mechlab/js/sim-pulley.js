/**
 * Simulator 5: Pulley and Connected Bodies
 * ---------------------------------------------------------------------------
 * Models two masses m₁ (left) and m₂ (right) hanging over a smooth, massless
 * pulley. Shows acceleration a (m/s²), rope tension T (N), force arrows, and
 * gentle live motion with Play/Pause controls.
 */
(function (global) {
  'use strict';

  var G = 9.81;

  var state = {
    m1: 8,
    m2: 5,
    playing: true,
    offset: 0, // -1 (m1 up, m2 down) to +1 (m1 down, m2 up)
    animId: null,
    lastTs: 0
  };

  /**
   * Pure physics solver for an ideal Atwood pulley system.
   */
  function calculatePulleyPhysics(m1Kg, m2Kg) {
    var m1 = Math.max(0, Number(m1Kg) || 0);
    var m2 = Math.max(0, Number(m2Kg) || 0);
    var w1 = m1 * G;
    var w2 = m2 * G;

    var accel = 0;
    var tension = 0;
    var direction = 'balanced'; // 'left-down' | 'right-down' | 'balanced' | 'none'

    if (m1 === 0 && m2 === 0) {
      accel = 0;
      tension = 0;
      direction = 'none';
    } else if (m1 === 0) {
      accel = G;
      tension = 0;
      direction = 'right-down';
    } else if (m2 === 0) {
      accel = G;
      tension = 0;
      direction = 'left-down';
    } else if (Math.abs(m1 - m2) < 1e-6) {
      accel = 0;
      tension = w1;
      direction = 'balanced';
    } else {
      accel = (Math.abs(m1 - m2) * G) / (m1 + m2);
      tension = (2 * m1 * m2 * G) / (m1 + m2);
      direction = m1 > m2 ? 'left-down' : 'right-down';
    }

    return {
      m1: m1,
      m2: m2,
      w1: w1,
      w2: w2,
      accel: accel,
      tension: tension,
      direction: direction
    };
  }

  function drawCanvas(physics) {
    var canvas = document.getElementById('canvas-pulley');
    if (!canvas) return;
    var setup = global.MechLab.setupCanvas(canvas);
    var ctx = setup.ctx;
    var w = setup.width;
    var h = setup.height;
    var colors = global.MechLab.getThemeColors();

    ctx.clearRect(0, 0, w, h);

    var cx = w / 2;
    var ceilingY = 24;
    var pulleyY = 74;
    var pulleyR = 32;
    var ropeLeftX = cx - pulleyR;
    var ropeRightX = cx + pulleyR;

    // Ceiling mount
    ctx.save();
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 70, ceilingY);
    ctx.lineTo(cx + 70, ceilingY);
    ctx.stroke();

    // Support bracket
    ctx.strokeStyle = colors.axis;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, ceilingY);
    ctx.lineTo(cx, pulleyY);
    ctx.stroke();

    // Pulley wheel
    ctx.beginPath();
    ctx.arc(cx, pulleyY, pulleyR, 0, Math.PI * 2);
    ctx.fillStyle = colors.surfaceSoft;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = colors.primary;
    ctx.stroke();

    // Center axle
    ctx.beginPath();
    ctx.arc(cx, pulleyY, 5, 0, Math.PI * 2);
    ctx.fillStyle = colors.text;
    ctx.fill();
    ctx.restore();

    // Compute vertical positions of blocks
    var midRopeY = pulleyY + 135;
    var travel = 55;
    var y1 = midRopeY + state.offset * travel;
    var y2 = midRopeY - state.offset * travel;

    // Rope over pulley
    ctx.save();
    ctx.strokeStyle = colors.text;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ropeLeftX, y1);
    ctx.lineTo(ropeLeftX, pulleyY);
    ctx.arc(cx, pulleyY, pulleyR, Math.PI, 0, false);
    ctx.lineTo(ropeRightX, y2);
    ctx.stroke();
    ctx.restore();

    function drawMassBlock(x, y, mass, weight, label, sideColor) {
      var size = 46 + Math.min(20, mass * 0.4);
      ctx.save();
      ctx.fillStyle = colors.primarySoft;
      ctx.strokeStyle = sideColor;
      ctx.lineWidth = 2.5;
      ctx.fillRect(x - size / 2, y, size, size);
      ctx.strokeRect(x - size / 2, y, size, size);

      ctx.fillStyle = colors.text;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label + ': ' + mass + ' kg', x, y + size / 2);
      ctx.restore();

      if (mass > 0) {
        // Weight arrow down
        global.MechLab.drawArrow(ctx, x, y + size, x, y + size + 46, {
          color: colors.warn,
          lineWidth: 2.6,
          label: 'W = ' + weight.toFixed(1) + ' N'
        });

        // Tension arrow up (if rope carries tension)
        if (physics.tension > 0.05) {
          global.MechLab.drawArrow(ctx, x - 14, y, x - 14, y - 42, {
            color: colors.success,
            lineWidth: 2.6,
            label: 'T = ' + physics.tension.toFixed(1) + ' N'
          });
        }
      }
    }

    drawMassBlock(ropeLeftX, y1, physics.m1, physics.w1, 'm₁', colors.primary);
    drawMassBlock(ropeRightX, y2, physics.m2, physics.w2, 'm₂', colors.info);

    // Direction of acceleration arrows beside blocks
    if (physics.direction === 'left-down') {
      global.MechLab.drawArrow(ctx, ropeLeftX - 52, y1 + 10, ropeLeftX - 52, y1 + 52, {
        color: colors.primary,
        lineWidth: 2.4,
        dash: [5, 4],
        label: 'a ↓'
      });
      global.MechLab.drawArrow(ctx, ropeRightX + 52, y2 + 52, ropeRightX + 52, y2 + 10, {
        color: colors.info,
        lineWidth: 2.4,
        dash: [5, 4],
        label: 'a ↑'
      });
    } else if (physics.direction === 'right-down') {
      global.MechLab.drawArrow(ctx, ropeLeftX - 52, y1 + 52, ropeLeftX - 52, y1 + 10, {
        color: colors.primary,
        lineWidth: 2.4,
        dash: [5, 4],
        label: 'a ↑'
      });
      global.MechLab.drawArrow(ctx, ropeRightX + 52, y2 + 10, ropeRightX + 52, y2 + 52, {
        color: colors.info,
        lineWidth: 2.4,
        dash: [5, 4],
        label: 'a ↓'
      });
    }
  }

  function updateUI(physics) {
    var m1Val = document.getElementById('pulley-m1-val');
    var m2Val = document.getElementById('pulley-m2-val');
    if (m1Val) m1Val.textContent = physics.m1 + ' kg';
    if (m2Val) m2Val.textContent = physics.m2 + ' kg';

    var statusEl = document.getElementById('pulley-status');
    if (statusEl) {
      if (physics.direction === 'none') {
        statusEl.className = 'status-banner status-info';
        statusEl.textContent = 'ℹ Both masses are 0 kg. Raise a slider to hang weight on the rope.';
      } else if (physics.direction === 'balanced') {
        statusEl.className = 'status-banner status-ok';
        statusEl.textContent =
          '✓ Balanced! Both weights equal ' +
          physics.w1.toFixed(2) +
          ' N, so acceleration is 0 m/s² and tension T = ' +
          physics.tension.toFixed(2) +
          ' N.';
      } else if (physics.m1 === 0 || physics.m2 === 0) {
        var activeSide = physics.m1 > 0 ? 'm₁' : 'm₂';
        statusEl.className = 'status-banner status-warn';
        statusEl.textContent =
          '⚠ One side has 0 kg! With nothing pulling back, rope tension is 0 N and ' +
          activeSide +
          ' falls freely at g = 9.81 m/s².';
      } else {
        var heavier = physics.direction === 'left-down' ? 'm₁ (left) moves DOWN, m₂ (right) moves UP' : 'm₂ (right) moves DOWN, m₁ (left) moves UP';
        statusEl.className = 'status-banner status-ok';
        statusEl.textContent =
          '↕ ' +
          heavier +
          ' at a = ' +
          physics.accel.toFixed(2) +
          ' m/s² with rope tension T = ' +
          physics.tension.toFixed(2) +
          ' N.';
      }
    }

    var readoutEl = document.getElementById('pulley-readout');
    if (readoutEl) {
      readoutEl.innerHTML =
        '<div class="readout-item"><span class="readout-label">Left Weight (W₁)</span><span class="readout-val">' +
        physics.w1.toFixed(2) +
        ' N</span></div>' +
        '<div class="readout-item"><span class="readout-label">Right Weight (W₂)</span><span class="readout-val">' +
        physics.w2.toFixed(2) +
        ' N</span></div>' +
        '<div class="readout-item"><span class="readout-label">Acceleration (a)</span><span class="readout-val">' +
        physics.accel.toFixed(2) +
        ' m/s²</span></div>' +
        '<div class="readout-item"><span class="readout-label">Rope Tension (T)</span><span class="readout-val">' +
        physics.tension.toFixed(2) +
        ' N</span></div>';
    }
  }

  function stepAnimation(ts) {
    var panel = document.getElementById('sim-panel-pulley');
    if (!state.playing || !panel || !panel.classList.contains('active')) {
      state.animId = null;
      return;
    }

    var physics = calculatePulleyPhysics(state.m1, state.m2);
    if (physics.accel <= 1e-4) {
      state.offset = 0;
      drawCanvas(physics);
      state.animId = null;
      return;
    }

    if (!state.lastTs) state.lastTs = ts;
    var dt = Math.min(0.05, (ts - state.lastTs) / 1000);
    state.lastTs = ts;

    var dirSign = physics.direction === 'left-down' ? 1 : -1;
    var speed = 0.2 + 0.08 * physics.accel;
    state.offset += dirSign * speed * dt;

    if (state.offset > 1) state.offset = -0.8;
    if (state.offset < -1) state.offset = 0.8;

    drawCanvas(physics);
    state.animId = requestAnimationFrame(stepAnimation);
  }

  function updatePlayBtn() {
    var btn = document.getElementById('pulley-play-btn');
    if (btn) btn.textContent = state.playing ? '⏸ Pause' : '▶ Play';
  }

  function update() {
    var physics = calculatePulleyPhysics(state.m1, state.m2);
    updateUI(physics);
    drawCanvas(physics);
    if (state.playing && physics.accel > 1e-4 && !state.animId) {
      state.lastTs = 0;
      state.animId = requestAnimationFrame(stepAnimation);
    }
  }

  function getGuidedSteps() {
    var p = calculatePulleyPhysics(state.m1, state.m2);
    var fmt = global.MechLab.fmt;

    return [
      {
        stepTitle: 'Step 1: Draw the Free Body Diagram for Each Mass',
        question: 'We have two masses connected by one rope: m₁ = ' + p.m1 + ' kg and m₂ = ' + p.m2 + ' kg. What do you think comes first?',
        options: [
          {
            label: 'Draw each block separately: Weight (W = m·g) pulling down and rope Tension (T) pulling up',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Draw Tension pushing downward on both blocks',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: A rope can only pull along itself, so it pulls upward on both hanging masses!'
          },
          {
            label: 'Give m₁ and m₂ two completely different tensions on a smooth pulley',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: On a smooth frictionless pulley with one light rope, tension T is the same on both sides.'
          }
        ],
        formulaPlain: 'Each mass feels its own downward weight and the same upward rope tension T.',
        formulaMath: 'W₁ = m₁ · g,   W₂ = m₂ · g',
        substituted:
          'W₁ = ' + p.m1 + ' × 9.81 = ' + fmt(p.w1, 2) + ' N\n' +
          'W₂ = ' + p.m2 + ' × 9.81 = ' + fmt(p.w2, 2) + ' N',
        result: 'W₁ = ' + fmt(p.w1, 2) + ' N,  W₂ = ' + fmt(p.w2, 2) + ' N'
      },
      {
        stepTitle: 'Step 2: Choose Direction of Motion',
        question: 'Next we decide which way the rope moves. What do you think comes next?',
        options: [
          {
            label: 'Compare W₁ and W₂: the heavier mass goes down, and the lighter mass goes up with the same acceleration a',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Assume both masses move downward at the same time',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Because the rope has fixed length, when one mass drops, the other must rise!'
          },
          {
            label: 'Give the lighter mass a bigger acceleration',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Tied together by one taut rope, both move at the exact same speed and acceleration.'
          }
        ],
        formulaPlain: 'Pick the direction of motion along the heavier weight.',
        formulaMath: 'Heavier side: +a downward;  Lighter side: +a upward',
        substituted:
          p.direction === 'balanced'
            ? 'm₁ = m₂ (' + p.m1 + ' kg), so neither side wins (a = 0 m/s²).'
            : p.direction === 'none'
            ? 'Both masses are 0 kg.'
            : p.direction === 'left-down'
            ? 'm₁ (' + p.m1 + ' kg) > m₂ (' + p.m2 + ' kg) → m₁ moves DOWN, m₂ moves UP.'
            : 'm₂ (' + p.m2 + ' kg) > m₁ (' + p.m1 + ' kg) → m₂ moves DOWN, m₁ moves UP.',
        result: 'Motion direction is clear.'
      },
      {
        stepTitle: 'Step 3: Write Newton’s Second Law (Fnet = m · a)',
        question: 'Now we write an equation for each block. What do you think comes next?',
        options: [
          {
            label: 'For heavier mass: W_heavy − T = m_heavy · a.  For lighter mass: T − W_light = m_light · a',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Set W₁ + W₂ = (m₁ − m₂) · a',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Both masses must accelerate, so total moving mass is (m₁ + m₂), while the weights oppose each other!'
          },
          {
            label: 'Set T = W₁ + W₂ directly',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Tension sits between the two weights, never equal to their sum!'
          }
        ],
        formulaPlain: 'Write (Forward pull − Backward pull) = mass × acceleration for each block, then add them to cancel T.',
        formulaMath: 'a = (|m₁ − m₂| · g) / (m₁ + m₂)',
        substituted:
          p.m1 + p.m2 > 0
            ? 'a = (|' + p.m1 + ' − ' + p.m2 + '| × 9.81) / (' + p.m1 + ' + ' + p.m2 + ') = ' + fmt(p.accel, 2) + ' m/s²'
            : 'Total mass is 0 kg, so a = 0 m/s²',
        result: 'Acceleration a = ' + fmt(p.accel, 2) + ' m/s²'
      },
      {
        stepTitle: 'Step 4: Solve for Rope Tension (T)',
        question: 'Finally, how do we find the tension T in the rope?',
        options: [
          {
            label: 'Plug acceleration a back into one block equation, or use T = (2 · m₁ · m₂ · g) / (m₁ + m₂)',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Multiply acceleration a by 2',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Acceleration has units m/s², while tension must be in newtons (N).'
          },
          {
            label: 'Subtract m₂ from m₁ to get tension in newtons',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Kilograms minus kilograms gives kilograms, not newtons!'
          }
        ],
        formulaPlain: 'Substitute acceleration back into either block to find the rope pull T.',
        formulaMath: 'T = (2 · m₁ · m₂ · g) / (m₁ + m₂)',
        substituted:
          p.m1 + p.m2 > 0
            ? 'T = (2 × ' + p.m1 + ' × ' + p.m2 + ' × 9.81) / (' + p.m1 + ' + ' + p.m2 + ') = ' + fmt(p.tension, 2) + ' N'
            : 'T = 0.00 N',
        result: 'Rope Tension T = ' + fmt(p.tension, 2) + ' N'
      }
    ];
  }

  function init() {
    var m1El = document.getElementById('pulley-m1');
    var m2El = document.getElementById('pulley-m2');
    var playBtn = document.getElementById('pulley-play-btn');
    var resetBtn = document.getElementById('pulley-reset-btn');

    if (m1El) {
      m1El.addEventListener('input', function () {
        state.m1 = Number(m1El.value);
        global.MechLab.markExplored('pulley');
        update();
      });
    }

    if (m2El) {
      m2El.addEventListener('input', function () {
        state.m2 = Number(m2El.value);
        global.MechLab.markExplored('pulley');
        update();
      });
    }

    if (playBtn) {
      playBtn.addEventListener('click', function () {
        state.playing = !state.playing;
        updatePlayBtn();
        if (state.playing) {
          state.lastTs = 0;
          state.animId = requestAnimationFrame(stepAnimation);
        }
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.m1 = 8;
        state.m2 = 5;
        state.offset = 0;
        state.playing = true;
        if (m1El) m1El.value = 8;
        if (m2El) m2El.value = 5;
        updatePlayBtn();
        update();
      });
    }

    updatePlayBtn();
    update();
  }

  global.MechLabSims = global.MechLabSims || {};
  global.MechLabSims.pulley = {
    init: init,
    redraw: update,
    getGuidedSteps: getGuidedSteps,
    calculatePulleyPhysics: calculatePulleyPhysics
  };
})(window);
