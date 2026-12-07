/**
 * Simulator 4: Projectile Motion
 * ---------------------------------------------------------------------------
 * Plots the curved trajectory of a projectile launched at speed v₀ and angle θ
 * using g = 9.81 m/s². Updates the path live when sliders move and animates the
 * ball with optional vx / vy velocity component arrows.
 */
(function (global) {
  'use strict';

  var G = 9.81;

  var state = {
    speed: 20,
    angle: 45,
    showVel: true,
    playing: false,
    simTime: 0,
    animId: null,
    lastTs: 0
  };

  /**
   * Pure physics calculations for projectile motion on flat ground.
   */
  function calculateProjectilePhysics(v0, angleDeg) {
    var speed = Math.max(0, Number(v0) || 0);
    var theta = global.MechLab.clamp(Number(angleDeg) || 0, 0, 90);
    var rad = (theta * Math.PI) / 180;

    var v0x = theta === 90 ? 0 : speed * Math.cos(rad);
    var v0y = theta === 0 ? 0 : speed * Math.sin(rad);

    var timeOfFlight = (2 * v0y) / G;
    var maxHeight = (v0y * v0y) / (2 * G);
    var range = v0x * timeOfFlight;

    return {
      speed: speed,
      angle: theta,
      v0x: v0x,
      v0y: v0y,
      timeOfFlight: timeOfFlight,
      maxHeight: maxHeight,
      range: range
    };
  }

  function positionAt(physics, t) {
    var clampedT = global.MechLab.clamp(t, 0, physics.timeOfFlight);
    var x = physics.v0x * clampedT;
    var y = Math.max(0, physics.v0y * clampedT - 0.5 * G * clampedT * clampedT);
    var vx = physics.v0x;
    var vy = physics.v0y - G * clampedT;
    return { t: clampedT, x: x, y: y, vx: vx, vy: vy };
  }

  function drawCanvas(physics) {
    var canvas = document.getElementById('canvas-projectile');
    if (!canvas) return;
    var setup = global.MechLab.setupCanvas(canvas);
    var ctx = setup.ctx;
    var w = setup.width;
    var h = setup.height;
    var colors = global.MechLab.getThemeColors();

    ctx.clearRect(0, 0, w, h);

    var padL = 56;
    var padR = 32;
    var padT = 32;
    var padB = 46;
    var plotW = Math.max(80, w - padL - padR);
    var plotH = Math.max(80, h - padT - padB);

    // Choose comfortable scale that keeps graph readable even at 0 or 90 degrees
    var maxX = Math.max(10, physics.range * 1.15);
    var maxY = Math.max(6, physics.maxHeight * 1.25);
    // Keep roughly equal visual proportion unless very tall/wide
    var scaleX = plotW / maxX;
    var scaleY = plotH / maxY;
    var scale = Math.min(scaleX, scaleY);

    // If pure vertical (range=0) or very flat, adjust so arc uses available box nicely
    if (physics.range < 1) {
      scale = plotH / Math.max(10, physics.maxHeight * 1.25);
    }

    function toPxX(xm) {
      var originOffset = physics.angle === 90 ? plotW * 0.45 : 0;
      return padL + originOffset + xm * scale;
    }
    function toPxY(ym) {
      return h - padB - ym * scale;
    }

    // Grid & axes
    ctx.save();
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    var xSpanShown = plotW / scale;
    var ySpanShown = plotH / scale;
    var stepX = niceStep(xSpanShown / 5);
    var stepY = niceStep(ySpanShown / 4);

    ctx.fillStyle = colors.muted;
    ctx.font = '600 11px system-ui, sans-serif';

    for (var gx = 0; gx <= xSpanShown; gx += stepX) {
      var px = padL + gx * scale;
      if (physics.angle === 90) break;
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, h - padB);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(gx.toFixed(0) + ' m', px, h - padB + 16);
    }

    for (var gy = 0; gy <= ySpanShown; gy += stepY) {
      var py = toPxY(gy);
      ctx.beginPath();
      ctx.moveTo(padL, py);
      ctx.lineTo(w - padR, py);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(gy.toFixed(0) + ' m', padL - 6, py + 4);
    }

    // Main XY axes
    ctx.strokeStyle = colors.axis;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();

    // Axis titles
    ctx.fillStyle = colors.text;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Distance x (m)', w - padR, h - 10);
    ctx.textAlign = 'left';
    ctx.fillText('Height y (m)', padL + 6, padT - 10);
    ctx.restore();

    // Full predicted trajectory arc
    if (physics.timeOfFlight > 0.01) {
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = colors.primary;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      var segments = 80;
      for (var i = 0; i <= segments; i++) {
        var t = (physics.timeOfFlight * i) / segments;
        var pt = positionAt(physics, t);
        var cx = toPxX(pt.x);
        var cy = toPxY(pt.y);
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.stroke();
      ctx.restore();

      // Peak marker
      var peakX = toPxX(physics.range / 2);
      var peakY = toPxY(physics.maxHeight);
      ctx.save();
      ctx.beginPath();
      ctx.arc(peakX, peakY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = colors.success;
      ctx.fill();
      ctx.fillStyle = colors.text;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Peak Hmax = ' + physics.maxHeight.toFixed(2) + ' m', peakX, peakY - 10);

      // Landing marker
      if (physics.range > 0.05) {
        var landX = toPxX(physics.range);
        var landY = toPxY(0);
        ctx.beginPath();
        ctx.arc(landX, landY, 5, 0, Math.PI * 2);
        ctx.fillStyle = colors.warn;
        ctx.fill();
        ctx.textAlign = 'right';
        ctx.fillText('Range R = ' + physics.range.toFixed(2) + ' m', landX, landY - 12);
      }
      ctx.restore();
    }

    // Current ball position
    var cur = positionAt(physics, state.simTime);
    var ballX = toPxX(cur.x);
    var ballY = toPxY(cur.y);

    // Optional velocity vectors on ball
    if (state.showVel && physics.speed > 0) {
      var vScale = 1.6;
      if (Math.abs(cur.vx) > 0.1) {
        global.MechLab.drawArrow(ctx, ballX, ballY, ballX + cur.vx * vScale, ballY, {
          color: colors.info,
          lineWidth: 2.2,
          headSize: 7,
          label: 'vx=' + cur.vx.toFixed(1) + ' m/s'
        });
      }
      if (Math.abs(cur.vy) > 0.1) {
        global.MechLab.drawArrow(ctx, ballX, ballY, ballX, ballY - cur.vy * vScale, {
          color: colors.warn,
          lineWidth: 2.2,
          headSize: 7,
          label: 'vy=' + cur.vy.toFixed(1) + ' m/s'
        });
      }
    }

    // Draw ball
    ctx.save();
    ctx.beginPath();
    ctx.arc(ballX, ballY, 9, 0, Math.PI * 2);
    ctx.fillStyle = colors.primary;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = colors.surface;
    ctx.stroke();
    ctx.restore();
  }

  function niceStep(raw) {
    if (raw <= 1) return 1;
    var pow = Math.pow(10, Math.floor(Math.log10(raw)));
    var norm = raw / pow;
    if (norm < 1.5) return 1 * pow;
    if (norm < 3.5) return 2 * pow;
    if (norm < 7.5) return 5 * pow;
    return 10 * pow;
  }

  function updateUI(physics) {
    var speedVal = document.getElementById('proj-speed-val');
    var angleVal = document.getElementById('proj-angle-val');
    if (speedVal) speedVal.textContent = physics.speed + ' m/s';
    if (angleVal) angleVal.textContent = physics.angle + '°';

    var statusEl = document.getElementById('projectile-status');
    if (statusEl) {
      if (physics.speed === 0) {
        statusEl.className = 'status-banner status-info';
        statusEl.textContent = 'ℹ Launch speed is 0 m/s. Increase speed to launch the projectile.';
      } else if (physics.angle === 0) {
        statusEl.className = 'status-banner status-info';
        statusEl.textContent =
          'ℹ At 0° from ground level (y = 0 m), there is no upward push (v₀y = 0 m/s), so the ball touches the ground right away.';
      } else if (physics.angle === 90) {
        statusEl.className = 'status-banner status-ok';
        statusEl.textContent =
          '↑ Straight vertical throw! Horizontal range is 0 m, and it rises to ' +
          physics.maxHeight.toFixed(2) +
          ' m before falling back.';
      } else {
        statusEl.className = 'status-banner status-ok';
        statusEl.textContent =
          '✓ Smooth parabolic arc! Travels ' +
          physics.range.toFixed(2) +
          ' m in ' +
          physics.timeOfFlight.toFixed(2) +
          ' s (peaking at ' +
          physics.maxHeight.toFixed(2) +
          ' m).';
      }
    }

    var cur = positionAt(physics, state.simTime);
    var readoutEl = document.getElementById('projectile-readout');
    if (readoutEl) {
      readoutEl.innerHTML =
        '<div class="readout-item"><span class="readout-label">Range (R)</span><span class="readout-val">' +
        physics.range.toFixed(2) +
        ' m</span></div>' +
        '<div class="readout-item"><span class="readout-label">Max Height (Hmax)</span><span class="readout-val">' +
        physics.maxHeight.toFixed(2) +
        ' m</span></div>' +
        '<div class="readout-item"><span class="readout-label">Flight Time (T)</span><span class="readout-val">' +
        physics.timeOfFlight.toFixed(2) +
        ' s</span></div>' +
        '<div class="readout-item"><span class="readout-label">Initial vx / vy</span><span class="readout-val">' +
        physics.v0x.toFixed(1) +
        ' / ' +
        physics.v0y.toFixed(1) +
        ' m/s</span></div>' +
        '<div class="readout-item"><span class="readout-label">Current Position</span><span class="readout-val">(' +
        cur.x.toFixed(1) +
        ', ' +
        cur.y.toFixed(1) +
        ') m</span></div>' +
        '<div class="readout-item"><span class="readout-label">Elapsed Time (t)</span><span class="readout-val">' +
        cur.t.toFixed(2) +
        ' s</span></div>';
    }
  }

  function stepAnimation(ts) {
    if (!state.playing) {
      state.animId = null;
      return;
    }
    var physics = calculateProjectilePhysics(state.speed, state.angle);
    if (physics.timeOfFlight <= 0.01) {
      state.playing = false;
      state.simTime = 0;
      updatePlayBtn();
      update();
      return;
    }

    if (!state.lastTs) state.lastTs = ts;
    var dt = Math.min(0.05, (ts - state.lastTs) / 1000);
    state.lastTs = ts;

    state.simTime += dt;
    if (state.simTime >= physics.timeOfFlight) {
      state.simTime = physics.timeOfFlight;
      state.playing = false;
      updatePlayBtn();
    }
    updateUI(physics);
    drawCanvas(physics);
    if (state.playing) {
      state.animId = requestAnimationFrame(stepAnimation);
    } else {
      state.animId = null;
    }
  }

  function updatePlayBtn() {
    var btn = document.getElementById('proj-play-btn');
    if (!btn) return;
    btn.textContent = state.playing ? '⏸ Pause' : '▶ Launch';
  }

  function update() {
    var physics = calculateProjectilePhysics(state.speed, state.angle);
    if (state.simTime > physics.timeOfFlight) {
      state.simTime = 0;
    }
    updateUI(physics);
    drawCanvas(physics);
  }

  function getGuidedSteps() {
    var p = calculateProjectilePhysics(state.speed, state.angle);
    var fmt = global.MechLab.fmt;

    return [
      {
        stepTitle: 'Step 1: Draw the Motion Sketch & Acceleration',
        question: 'The ball leaves the ground at v₀ = ' + p.speed + ' m/s and θ = ' + p.angle + '°. What do you think comes first?',
        options: [
          {
            label: 'Mark initial speed v₀ at angle θ, and show gravity g = 9.81 m/s² pulling straight down only',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Assume gravity pulls both sideways and downward',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Gravity only acts vertically toward Earth!'
          },
          {
            label: 'Wait for the ball to reach the top before splitting the motion',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Splitting launch speed into x and y right at the start makes every step easy.'
          }
        ],
        formulaPlain: 'Gravity pulls downward at g = 9.81 m/s². Sideways acceleration is zero.',
        formulaMath: 'ax = 0 m/s²,   ay = −g = −9.81 m/s²',
        substituted: 'v₀ = ' + p.speed + ' m/s at θ = ' + p.angle + '°',
        result: 'Sideways and vertical motions are cleanly separated.'
      },
      {
        stepTitle: 'Step 2: Choose XY Axes & Split Initial Speed',
        question: 'Next we split v₀ into horizontal (v₀x) and vertical (v₀y). What do you think comes next?',
        options: [
          {
            label: 'Use v₀x = v₀·cos(θ) for sideways speed and v₀y = v₀·sin(θ) for upward speed',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Use v₀x = v₀·sin(θ) and v₀y = v₀·cos(θ)',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Angle θ is measured from the ground (+x), so horizontal speed takes cos(θ).'
          },
          {
            label: 'Set v₀x = v₀y = v₀ / 2 for every angle',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: How much goes sideways vs upward depends on the launch angle θ.'
          }
        ],
        formulaPlain: 'Find how fast the ball starts moving sideways and upward.',
        formulaMath: 'v₀x = v₀ · cos(θ),   v₀y = v₀ · sin(θ)',
        substituted:
          'v₀x = ' + p.speed + ' × cos(' + p.angle + '°) = ' + fmt(p.v0x, 2) + ' m/s\n' +
          'v₀y = ' + p.speed + ' × sin(' + p.angle + '°) = ' + fmt(p.v0y, 2) + ' m/s',
        result: 'v₀x = ' + fmt(p.v0x, 2) + ' m/s,  v₀y = ' + fmt(p.v0y, 2) + ' m/s'
      },
      {
        stepTitle: 'Step 3: Find Time of Flight (T) & Max Height (Hmax)',
        question: 'Using the vertical motion alone, how do we find total air time T and peak height Hmax?',
        options: [
          {
            label: 'At the peak vy = 0, so t_up = v₀y / g, total time T = 2·t_up, and Hmax = v₀y² / (2g)',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Divide horizontal speed v₀x by gravity g to find flight time',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Air time depends only on how high it goes (v₀y), not sideways speed!'
          },
          {
            label: 'Multiply v₀y by g instead of dividing by g',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Gravity removes 9.81 m/s of upward speed every second, so divide v₀y by g.'
          }
        ],
        formulaPlain: 'Time up = upward speed ÷ g. Total flight time doubles that.',
        formulaMath: 'T = (2 · v₀y) / g,   Hmax = v₀y² / (2g)',
        substituted:
          'T = (2 × ' + fmt(p.v0y, 2) + ') / 9.81 = ' + fmt(p.timeOfFlight, 2) + ' s\n' +
          'Hmax = (' + fmt(p.v0y, 2) + ')² / (2 × 9.81) = ' + fmt(p.maxHeight, 2) + ' m',
        result: 'T = ' + fmt(p.timeOfFlight, 2) + ' s,  Hmax = ' + fmt(p.maxHeight, 2) + ' m'
      },
      {
        stepTitle: 'Step 4: Solve for Horizontal Range (R)',
        question: 'We know steady sideways speed v₀x and total air time T. What do you think comes next?',
        options: [
          {
            label: 'Multiply steady sideways speed by total air time: R = v₀x × T',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Add half of gravity to R = v₀x × T',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Sideways acceleration is zero, so distance is simply speed × time!'
          },
          {
            label: 'Divide Hmax by T to get the range',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Range is horizontal distance, so we need horizontal speed v₀x multiplied by time T.'
          }
        ],
        formulaPlain: 'Horizontal range = steady sideways speed × total time in the air.',
        formulaMath: 'R = v₀x × T',
        substituted: 'R = ' + fmt(p.v0x, 2) + ' m/s × ' + fmt(p.timeOfFlight, 2) + ' s = ' + fmt(p.range, 2) + ' m',
        result: 'Range R = ' + fmt(p.range, 2) + ' m'
      }
    ];
  }

  function init() {
    var speedEl = document.getElementById('proj-speed');
    var angleEl = document.getElementById('proj-angle');
    var velEl = document.getElementById('proj-show-vel');
    var playBtn = document.getElementById('proj-play-btn');
    var resetBtn = document.getElementById('proj-reset-btn');

    if (speedEl) {
      speedEl.addEventListener('input', function () {
        state.speed = Number(speedEl.value);
        state.playing = false;
        state.simTime = 0;
        updatePlayBtn();
        global.MechLab.markExplored('projectile');
        update();
      });
    }

    if (angleEl) {
      angleEl.addEventListener('input', function () {
        state.angle = Number(angleEl.value);
        state.playing = false;
        state.simTime = 0;
        updatePlayBtn();
        global.MechLab.markExplored('projectile');
        update();
      });
    }

    if (velEl) {
      velEl.addEventListener('change', function () {
        state.showVel = velEl.checked;
        update();
      });
    }

    if (playBtn) {
      playBtn.addEventListener('click', function () {
        var physics = calculateProjectilePhysics(state.speed, state.angle);
        if (physics.timeOfFlight <= 0.01) return;
        if (state.playing) {
          state.playing = false;
        } else {
          if (state.simTime >= physics.timeOfFlight - 0.01) {
            state.simTime = 0;
          }
          state.playing = true;
          state.lastTs = 0;
          state.animId = requestAnimationFrame(stepAnimation);
        }
        updatePlayBtn();
        global.MechLab.markExplored('projectile');
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.speed = 20;
        state.angle = 45;
        state.showVel = true;
        state.playing = false;
        state.simTime = 0;
        if (speedEl) speedEl.value = 20;
        if (angleEl) angleEl.value = 45;
        if (velEl) velEl.checked = true;
        updatePlayBtn();
        update();
      });
    }

    update();
  }

  global.MechLabSims = global.MechLabSims || {};
  global.MechLabSims.projectile = {
    init: init,
    redraw: update,
    getGuidedSteps: getGuidedSteps,
    calculateProjectilePhysics: calculateProjectilePhysics
  };
})(window);
