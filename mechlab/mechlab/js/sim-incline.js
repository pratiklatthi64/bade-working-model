/**
 * Simulator 3: Inclined Plane and Friction
 * ---------------------------------------------------------------------------
 * Visualizes a block resting or sliding on a slope with angle θ, mass m, and
 * friction coefficient μ. Draws the Free Body Diagram (Weight W, Normal N,
 * Friction f, and optional weight components mg sin θ and mg cos θ) and
 * explains clearly why the block stays or slides.
 */
(function (global) {
  'use strict';

  var G = 9.81;

  var state = {
    angle: 25,
    mass: 10,
    mu: 0.35,
    showComponents: true,
    slideOffset: 0, // 0 = near top of ramp, 1 = bottom of ramp
    animId: null,
    lastTs: 0
  };

  /**
   * Pure physics solver for a block on an inclined plane.
   */
  function calculateInclinePhysics(angleDeg, massKg, mu) {
    var theta = global.MechLab.clamp(Number(angleDeg) || 0, 0, 90);
    var m = Math.max(0, Number(massKg) || 0);
    var coeff = Math.max(0, Number(mu) || 0);
    var rad = (theta * Math.PI) / 180;

    var weight = m * G;
    var wParallel = weight * Math.sin(rad);
    var wPerp = weight * Math.cos(rad);
    var normal = theta === 90 ? 0 : wPerp;
    var maxFriction = coeff * normal;

    var slides = false;
    var actualFriction = 0;
    var netForce = 0;
    var accel = 0;
    var reason = '';

    if (m === 0) {
      slides = false;
      reason = 'Mass is 0 kg, so weight and friction are both 0 N. Nothing moves.';
    } else if (theta === 90) {
      slides = true;
      actualFriction = 0;
      netForce = weight;
      accel = G;
      reason = 'At 90°, the wall is vertical! Normal force N = 0 N, so friction is 0 N and the block falls freely at 9.81 m/s².';
    } else if (theta === 0) {
      slides = false;
      actualFriction = 0;
      reason = 'At 0°, the surface is flat. Downhill pull is 0 N, so the block stays at rest.';
    } else if (wParallel > maxFriction + 1e-6) {
      slides = true;
      actualFriction = maxFriction;
      netForce = wParallel - maxFriction;
      accel = netForce / m;
      reason =
        'Downhill pull (' +
        wParallel.toFixed(2) +
        ' N) is greater than maximum friction (' +
        maxFriction.toFixed(2) +
        ' N), so the block slides down.';
    } else {
      slides = false;
      actualFriction = wParallel;
      netForce = 0;
      accel = 0;
      reason =
        'Maximum friction (' +
        maxFriction.toFixed(2) +
        ' N) is big enough to hold the downhill pull (' +
        wParallel.toFixed(2) +
        ' N), so the block stays still.';
    }

    return {
      angle: theta,
      mass: m,
      mu: coeff,
      weight: weight,
      wParallel: wParallel,
      wPerp: wPerp,
      normal: normal,
      maxFriction: maxFriction,
      actualFriction: actualFriction,
      netForce: netForce,
      accel: accel,
      slides: slides,
      reason: reason
    };
  }

  function drawCanvas(physics) {
    var canvas = document.getElementById('canvas-incline');
    if (!canvas) return;
    var setup = global.MechLab.setupCanvas(canvas);
    var ctx = setup.ctx;
    var w = setup.width;
    var h = setup.height;
    var colors = global.MechLab.getThemeColors();

    ctx.clearRect(0, 0, w, h);

    var baseLeftX = 56;
    var baseY = h - 52;
    var rampLen = Math.min(w - 130, 320);
    var rad = (physics.angle * Math.PI) / 180;

    // For 0..90 deg, keep triangle nicely inside the canvas
    var dx = rampLen * Math.cos(rad);
    var dy = Math.min(h - 110, rampLen * Math.sin(rad));
    var actualLen = Math.hypot(dx, dy);
    // Recompute exact angle from clamped vertical if angle is near 90 on short canvas
    var topX = baseLeftX + (physics.angle === 90 ? 0 : dx);
    var topY = baseY - dy;
    var rightX = physics.angle === 90 ? baseLeftX + 180 : baseLeftX + dx;

    // Ground line
    ctx.save();
    ctx.strokeStyle = colors.axis;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, baseY);
    ctx.lineTo(w - 20, baseY);
    ctx.stroke();

    // Ramp triangle (right-to-left slope: high on left? Let's make high on left, low on right so downhill is to the right!)
    // Actually: high on left (baseLeftX, topY) sloping down to (rightX, baseY)
    ctx.fillStyle = colors.surfaceSoft;
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 2;
    if (physics.angle === 90) {
      // Draw vertical wall on left
      ctx.fillRect(baseLeftX - 18, baseY - dy, 18, dy);
      ctx.strokeRect(baseLeftX - 18, baseY - dy, 18, dy);
    } else if (physics.angle > 0) {
      ctx.beginPath();
      ctx.moveTo(baseLeftX, baseY);
      ctx.lineTo(baseLeftX, topY);
      ctx.lineTo(rightX, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Angle arc at bottom-right corner
      ctx.beginPath();
      ctx.arc(rightX, baseY, 38, Math.PI, Math.PI + Math.atan2(dy, dx), false);
      ctx.strokeStyle = colors.primary;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = colors.primary;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText('θ = ' + physics.angle + '°', rightX - 88, baseY - 10);
    } else {
      // Flat floor highlight
      ctx.fillStyle = colors.primary;
      ctx.fillRect(baseLeftX, baseY, rampLen, 4);
    }
    ctx.restore();

    // Unit vectors along ramp (downhill = uPar, outward normal = uNorm)
    var slopeAngle = physics.angle === 90 ? Math.PI / 2 : Math.atan2(dy, dx);
    var uParX = Math.cos(slopeAngle);
    var uParY = Math.sin(slopeAngle); // canvas y down -> positive means downhill
    var uNormX = Math.sin(slopeAngle); // outward from slope (up and right)
    var uNormY = -Math.cos(slopeAngle);

    // Block position along slope
    var startS = physics.angle === 90 ? 36 : 75;
    var endS = Math.max(startS, actualLen - 65);
    var posS = physics.slides ? startS + state.slideOffset * (endS - startS) : (startS + endS) * 0.45;
    if (physics.angle === 0) posS = rampLen * 0.45;

    var blockW = 54;
    var blockH = 38;
    var surfX = (physics.angle === 90 ? baseLeftX : baseLeftX) + posS * uParX;
    var surfY = (physics.angle === 90 ? topY : physics.angle === 0 ? baseY : topY) + posS * uParY;
    var blockCx = surfX + (blockH / 2) * uNormX;
    var blockCy = surfY + (blockH / 2) * uNormY;

    // Draw rotated block
    ctx.save();
    ctx.translate(blockCx, blockCy);
    ctx.rotate(slopeAngle);
    ctx.fillStyle = colors.primarySoft;
    ctx.strokeStyle = colors.primary;
    ctx.lineWidth = 2.5;
    ctx.fillRect(-blockW / 2, -blockH / 2, blockW, blockH);
    ctx.strokeRect(-blockW / 2, -blockH / 2, blockW, blockH);

    ctx.fillStyle = colors.text;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(physics.mass + ' kg', 0, 0);
    ctx.restore();

    // Draw Free Body Diagram Arrows if mass > 0
    if (physics.mass > 0) {
      var maxForce = Math.max(physics.weight, 1);
      var fScale = 95 / maxForce;

      // 1. Weight W (straight down)
      var wLen = Math.max(36, physics.weight * fScale);
      global.MechLab.drawArrow(ctx, blockCx, blockCy, blockCx, blockCy + wLen, {
        color: colors.warn,
        lineWidth: 3,
        label: 'W = ' + physics.weight.toFixed(1) + ' N'
      });

      // 2. Normal Force N (outward perpendicular)
      if (physics.normal > 0.05) {
        var nLen = Math.max(28, physics.normal * fScale);
        global.MechLab.drawArrow(
          ctx,
          blockCx,
          blockCy,
          blockCx + uNormX * nLen,
          blockCy + uNormY * nLen,
          {
            color: colors.success,
            lineWidth: 3,
            label: 'N = ' + physics.normal.toFixed(1) + ' N'
          }
        );
      }

      // 3. Friction f (up the slope, opposing downhill motion)
      if (physics.actualFriction > 0.05) {
        var fLen = Math.max(26, physics.actualFriction * fScale);
        global.MechLab.drawArrow(
          ctx,
          blockCx,
          blockCy,
          blockCx - uParX * fLen,
          blockCy - uParY * fLen,
          {
            color: colors.info,
            lineWidth: 3,
            label: 'f = ' + physics.actualFriction.toFixed(1) + ' N'
          }
        );
      }

      // 4. Optional dashed weight components (mg sin θ and mg cos θ)
      if (state.showComponents && physics.angle > 0 && physics.angle < 90) {
        var parLen = Math.max(24, physics.wParallel * fScale);
        var perpLen = Math.max(24, physics.wPerp * fScale);

        global.MechLab.drawArrow(
          ctx,
          blockCx,
          blockCy,
          blockCx + uParX * parLen,
          blockCy + uParY * parLen,
          {
            color: colors.primary,
            lineWidth: 2.2,
            dash: [6, 4],
            label: 'W∥ = ' + physics.wParallel.toFixed(1) + ' N'
          }
        );

        global.MechLab.drawArrow(
          ctx,
          blockCx,
          blockCy,
          blockCx - uNormX * perpLen,
          blockCy - uNormY * perpLen,
          {
            color: colors.muted,
            lineWidth: 2.2,
            dash: [6, 4],
            label: 'W⊥ = ' + physics.wPerp.toFixed(1) + ' N'
          }
        );
      }
    }
  }

  function updateUI(physics) {
    var angleVal = document.getElementById('incline-angle-val');
    var massVal = document.getElementById('incline-mass-val');
    var muVal = document.getElementById('incline-mu-val');
    if (angleVal) angleVal.textContent = physics.angle + '°';
    if (massVal) massVal.textContent = physics.mass + ' kg';
    if (muVal) muVal.textContent = physics.mu.toFixed(2);

    var statusEl = document.getElementById('incline-status');
    if (statusEl) {
      if (physics.mass === 0) {
        statusEl.className = 'status-banner status-info';
        statusEl.textContent = 'ℹ ' + physics.reason;
      } else if (physics.slides) {
        statusEl.className = 'status-banner status-warn';
        statusEl.textContent =
          '↘ Block Slides! ' +
          physics.reason +
          ' (Acceleration a = ' +
          physics.accel.toFixed(2) +
          ' m/s²)';
      } else {
        statusEl.className = 'status-banner status-ok';
        statusEl.textContent = '✓ Block Stays Still! ' + physics.reason;
      }
    }

    var readoutEl = document.getElementById('incline-readout');
    if (readoutEl) {
      readoutEl.innerHTML =
        '<div class="readout-item"><span class="readout-label">Weight (W = mg)</span><span class="readout-val">' +
        physics.weight.toFixed(2) +
        ' N</span></div>' +
        '<div class="readout-item"><span class="readout-label">Downhill Pull (mg sin θ)</span><span class="readout-val">' +
        physics.wParallel.toFixed(2) +
        ' N</span></div>' +
        '<div class="readout-item"><span class="readout-label">Normal Force (N)</span><span class="readout-val">' +
        physics.normal.toFixed(2) +
        ' N</span></div>' +
        '<div class="readout-item"><span class="readout-label">Max Friction (μN)</span><span class="readout-val">' +
        physics.maxFriction.toFixed(2) +
        ' N</span></div>' +
        '<div class="readout-item"><span class="readout-label">Actual Friction (f)</span><span class="readout-val">' +
        physics.actualFriction.toFixed(2) +
        ' N</span></div>' +
        '<div class="readout-item"><span class="readout-label">Acceleration (a)</span><span class="readout-val">' +
        physics.accel.toFixed(2) +
        ' m/s²</span></div>';
    }
  }

  function stepAnimation(ts) {
    var panel = document.getElementById('sim-panel-incline');
    if (!panel || !panel.classList.contains('active')) {
      state.animId = null;
      return;
    }
    var physics = calculateInclinePhysics(state.angle, state.mass, state.mu);
    if (!physics.slides) {
      state.slideOffset = 0;
      state.animId = null;
      drawCanvas(physics);
      return;
    }

    if (!state.lastTs) state.lastTs = ts;
    var dt = Math.min(0.05, (ts - state.lastTs) / 1000);
    state.lastTs = ts;

    // Gentle repeating loop proportional to acceleration
    var speed = 0.15 + 0.06 * physics.accel;
    state.slideOffset = (state.slideOffset + speed * dt) % 1;
    drawCanvas(physics);
    state.animId = requestAnimationFrame(stepAnimation);
  }

  function update() {
    var physics = calculateInclinePhysics(state.angle, state.mass, state.mu);
    updateUI(physics);
    drawCanvas(physics);
    if (physics.slides && !state.animId) {
      state.lastTs = 0;
      state.animId = requestAnimationFrame(stepAnimation);
    }
  }

  function getGuidedSteps() {
    var p = calculateInclinePhysics(state.angle, state.mass, state.mu);
    var fmt = global.MechLab.fmt;

    return [
      {
        stepTitle: 'Step 1: Draw the Free Body Diagram',
        question: 'First we isolate the ' + p.mass + ' kg block on the ' + p.angle + '° slope. What do you think comes next?',
        options: [
          {
            label: 'Draw Weight (W = m·g) straight down, Normal (N) perpendicular to slope, and Friction (f) up the slope',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Draw Normal force pointing straight up vertically against gravity',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Normal force is always 90° (perpendicular) to the ramp surface, not vertical.'
          },
          {
            label: 'Draw Friction pointing downhill to help the block slide',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Friction always opposes sliding, so it pushes uphill!'
          }
        ],
        formulaPlain: 'Weight pulls straight down; the ramp pushes back perpendicular (Normal); grip pulls uphill (Friction).',
        formulaMath: 'W = m · g,   g = 9.81 m/s²',
        substituted: 'W = ' + p.mass + ' kg × 9.81 m/s² = ' + fmt(p.weight, 2) + ' N',
        result: 'Weight W = ' + fmt(p.weight, 2) + ' N downward.'
      },
      {
        stepTitle: 'Step 2: Choose Tilted Axes Along & Across the Slope',
        question: 'Now we tilt our axes to match the ramp. What do you think comes next?',
        options: [
          {
            label: 'Split Weight into W∥ = m·g·sin(θ) along the slope and W⊥ = m·g·cos(θ) into the slope',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Split Normal force instead of Weight',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Normal and friction already line up with the slope! Only Weight is angled relative to the ramp.'
          },
          {
            label: 'Put cos(θ) along the slope and sin(θ) into the slope',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Check θ = 0° (flat floor): downhill pull must be 0, and sin(0°) = 0!'
          }
        ],
        formulaPlain: 'Split Weight into a downhill pull (sine) and a pressing-into-ramp part (cosine).',
        formulaMath: 'W∥ = W · sin(θ),   W⊥ = W · cos(θ)',
        substituted:
          'W∥ = ' + fmt(p.weight, 2) + ' × sin(' + p.angle + '°) = ' + fmt(p.wParallel, 2) + ' N\n' +
          'W⊥ = ' + fmt(p.weight, 2) + ' × cos(' + p.angle + '°) = ' + fmt(p.wPerp, 2) + ' N',
        result: 'Downhill pull = ' + fmt(p.wParallel, 2) + ' N, Into-ramp push = ' + fmt(p.wPerp, 2) + ' N'
      },
      {
        stepTitle: 'Step 3: Write Equilibrium Across the Ramp & Find Max Friction',
        question: 'The block does not sink into the ramp or jump off it. What do you think comes next?',
        options: [
          {
            label: 'Set N = W⊥ = m·g·cos(θ), then compute maximum friction fmax = μ · N',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Set fmax = μ · W regardless of the ramp angle',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Friction depends on how hard the block presses into the ramp (N), which shrinks as θ gets steeper!'
          },
          {
            label: 'Multiply N by g again to get friction',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: N is already in newtons (N); just multiply by μ (unitless).'
          }
        ],
        formulaPlain: 'Normal push balances W⊥, and maximum grip equals roughness μ times N.',
        formulaMath: 'N = W⊥,   fmax = μ · N',
        substituted:
          'N = ' + fmt(p.normal, 2) + ' N\n' +
          'fmax = ' + p.mu.toFixed(2) + ' × ' + fmt(p.normal, 2) + ' = ' + fmt(p.maxFriction, 2) + ' N',
        result: 'Maximum available friction fmax = ' + fmt(p.maxFriction, 2) + ' N'
      },
      {
        stepTitle: 'Step 4: Compare Downhill Pull vs Max Friction & Solve',
        question: 'We know both W∥ and fmax. What do you think comes next to decide if it slides?',
        options: [
          {
            label: 'Compare W∥ with fmax: if W∥ > fmax it slides with a = (W∥ − fmax)/m; otherwise it stays still',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'The block always slides whenever θ > 0°',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Friction can hold a block still on gentle slopes!'
          },
          {
            label: 'Add W∥ and fmax together to find acceleration',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Friction opposes downhill pull, so they subtract rather than add.'
          }
        ],
        formulaPlain: 'Compare downhill pull against maximum grip.',
        formulaMath: 'If W∥ > fmax: a = (W∥ − fmax) / m;  else a = 0 m/s²',
        substituted:
          'W∥ = ' + fmt(p.wParallel, 2) + ' N  vs  fmax = ' + fmt(p.maxFriction, 2) + ' N' +
          (p.slides && p.mass > 0
            ? '\na = (' + fmt(p.wParallel, 2) + ' − ' + fmt(p.maxFriction, 2) + ') / ' + p.mass + ' = ' + fmt(p.accel, 2) + ' m/s²'
            : ''),
        result: p.reason
      }
    ];
  }

  function init() {
    var angEl = document.getElementById('incline-angle');
    var massEl = document.getElementById('incline-mass');
    var muEl = document.getElementById('incline-mu');
    var compEl = document.getElementById('incline-show-components');
    var resetEl = document.getElementById('incline-reset-btn');

    if (angEl) {
      angEl.addEventListener('input', function () {
        state.angle = Number(angEl.value);
        global.MechLab.markExplored('incline');
        update();
      });
    }
    if (massEl) {
      massEl.addEventListener('input', function () {
        state.mass = Number(massEl.value);
        global.MechLab.markExplored('incline');
        update();
      });
    }
    if (muEl) {
      muEl.addEventListener('input', function () {
        state.mu = Number(muEl.value);
        global.MechLab.markExplored('incline');
        update();
      });
    }
    if (compEl) {
      compEl.addEventListener('change', function () {
        state.showComponents = compEl.checked;
        update();
      });
    }
    if (resetEl) {
      resetEl.addEventListener('click', function () {
        state.angle = 25;
        state.mass = 10;
        state.mu = 0.35;
        state.showComponents = true;
        state.slideOffset = 0;
        if (angEl) angEl.value = 25;
        if (massEl) massEl.value = 10;
        if (muEl) muEl.value = 0.35;
        if (compEl) compEl.checked = true;
        update();
      });
    }

    update();
  }

  global.MechLabSims = global.MechLabSims || {};
  global.MechLabSims.incline = {
    init: init,
    redraw: update,
    getGuidedSteps: getGuidedSteps,
    calculateInclinePhysics: calculateInclinePhysics
  };
})(window);
