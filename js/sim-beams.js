/**
 * Simulator 2: Beams (Supports, Loads, SFD & BMD)
 * ---------------------------------------------------------------------------
 * Supports Simply Supported and Cantilever beams.
 * Students can drag point loads and UDLs directly on the beam canvas, or
 * add/edit/remove loads from the controls panel.
 * Computes support reactions, Shear Force Diagram (SFD), and Bending Moment
 * Diagram (BMD) live with peak values and sign conventions clearly labeled.
 */
(function (global) {
  'use strict';

  var state = {
    supportType: 'simply-supported', // 'simply-supported' | 'cantilever'
    length: 8.0,
    pointLoads: [{ id: 1, x: 3.0, mag: 20 }],
    udls: [{ id: 1, a: 4.5, b: 7.5, w: 6 }],
    nextId: 2,
    drag: null // { kind: 'point'|'udl-move'|'udl-left'|'udl-right', index, offsetX }
  };

  function getDefaultState() {
    return {
      supportType: 'simply-supported',
      length: 8.0,
      pointLoads: [{ id: 1, x: 3.0, mag: 20 }],
      udls: [{ id: 1, a: 4.5, b: 7.5, w: 6 }],
      nextId: 2,
      drag: null
    };
  }

  /**
   * Pure physics solver for beam reactions, SFD V(x), and BMD M(x).
   * Units: length in m, point loads in kN, UDLs in kN/m, moments in kN·m.
   */
  function calculateBeamPhysics(supportType, L, pointLoads, udls) {
    var totalLoad = 0;
    var momentAboutA = 0; // Clockwise moment of downward loads about x = 0

    var cleanPoints = pointLoads.map(function (p) {
      var x = global.MechLab.clamp(Number(p.x) || 0, 0, L);
      var mag = Math.max(0, Number(p.mag) || 0);
      totalLoad += mag;
      momentAboutA += mag * x;
      return { id: p.id, x: x, mag: mag };
    });

    var cleanUdls = udls.map(function (u) {
      var a = global.MechLab.clamp(Number(u.a) || 0, 0, L);
      var b = global.MechLab.clamp(Number(u.b) || 0, a, L);
      var w = Math.max(0, Number(u.w) || 0);
      var span = b - a;
      var W = w * span;
      var xc = 0.5 * (a + b);
      totalLoad += W;
      momentAboutA += W * xc;
      return { id: u.id, a: a, b: b, w: w, total: W, xc: xc };
    });

    var RA = 0;
    var RB = 0;
    var MA = 0; // Counterclockwise fixing moment at wall for cantilever (hogging magnitude)

    if (supportType === 'cantilever') {
      RA = totalLoad;
      RB = 0;
      MA = momentAboutA;
    } else {
      RB = L > 0 ? momentAboutA / L : 0;
      RA = totalLoad - RB;
      MA = 0;
    }

    // Build sorted sample x-coordinates including tiny offsets around point loads for sharp SFD steps
    var eps = 1e-4;
    var xs = [0, L];
    var steps = 200;
    for (var i = 1; i < steps; i++) {
      xs.push((L * i) / steps);
    }
    cleanPoints.forEach(function (p) {
      if (p.x - eps > 0) xs.push(p.x - eps);
      xs.push(p.x);
      if (p.x + eps < L) xs.push(p.x + eps);
    });
    cleanUdls.forEach(function (u) {
      xs.push(u.a);
      xs.push(u.b);
      if (u.b > u.a) xs.push(0.5 * (u.a + u.b));
    });
    // Also add zero-shear candidate points inside UDLs where V(x) crosses 0 for exact Mmax
    xs.sort(function (m, n) {
      return m - n;
    });

    // Deduplicate nearly identical x values
    var uniqueX = [];
    xs.forEach(function (val) {
      if (uniqueX.length === 0 || Math.abs(val - uniqueX[uniqueX.length - 1]) > 1e-6) {
        uniqueX.push(val);
      }
    });

    function evalAt(x) {
      var V = RA;
      var M = (supportType === 'cantilever' ? -MA : 0) + RA * x;

      cleanPoints.forEach(function (p) {
        if (p.x < x) {
          V -= p.mag;
          M -= p.mag * (x - p.x);
        }
      });

      cleanUdls.forEach(function (u) {
        if (x > u.a && u.b > u.a) {
          if (x <= u.b) {
            var d = x - u.a;
            V -= u.w * d;
            M -= 0.5 * u.w * d * d;
          } else {
            V -= u.total;
            M -= u.total * (x - u.xc);
          }
        }
      });

      return { x: x, V: V, M: M };
    }

    var samples = uniqueX.map(evalAt);

    // Refine exact zero-crossing of Shear Force for accurate Mmax inside distributed loads
    for (var k = 0; k < samples.length - 1; k++) {
      var s1 = samples[k];
      var s2 = samples[k + 1];
      if ((s1.V > 0 && s2.V < 0) || (s1.V < 0 && s2.V > 0)) {
        if (s2.x - s1.x > eps * 2) {
          var ratio = Math.abs(s1.V) / (Math.abs(s1.V) + Math.abs(s2.V));
          var xZero = s1.x + ratio * (s2.x - s1.x);
          samples.push(evalAt(xZero));
        }
      }
    }
    samples.sort(function (a, b) {
      return a.x - b.x;
    });

    var maxAbsV = { x: 0, val: 0 };
    var maxAbsM = { x: 0, val: 0 };
    samples.forEach(function (s) {
      if (Math.abs(s.V) > Math.abs(maxAbsV.val)) {
        maxAbsV = { x: s.x, val: s.V };
      }
      if (Math.abs(s.M) > Math.abs(maxAbsM.val)) {
        maxAbsM = { x: s.x, val: s.M };
      }
    });

    return {
      supportType: supportType,
      L: L,
      totalLoad: totalLoad,
      RA: RA,
      RB: RB,
      MA: MA,
      samples: samples,
      maxAbsV: maxAbsV,
      maxAbsM: maxAbsM,
      pointLoads: cleanPoints,
      udls: cleanUdls
    };
  }

  function renderLoadsList() {
    var list = document.getElementById('beams-loads-list');
    if (!list) return;
    list.innerHTML = '';

    if (state.pointLoads.length === 0 && state.udls.length === 0) {
      list.innerHTML = '<div class="sub-card">No loads on the beam. Click "+ Point Load" or "+ UDL Load" above.</div>';
      return;
    }

    state.pointLoads.forEach(function (p, idx) {
      var card = document.createElement('div');
      card.className = 'sub-card';
      card.innerHTML =
        '<div class="sub-card-head">' +
          '<span>Point Load P' + (idx + 1) + '</span>' +
          '<button type="button" class="btn btn-sm btn-ghost" data-remove-point="' + idx + '" aria-label="Remove Point Load ' + (idx + 1) + '">Remove</button>' +
        '</div>' +
        '<div class="slider-label-row">' +
          '<label for="beam-p-mag-' + idx + '">Load Size</label>' +
          '<span class="value-chip" id="beam-p-mag-val-' + idx + '">' + p.mag.toFixed(0) + ' kN</span>' +
        '</div>' +
        '<input type="range" id="beam-p-mag-' + idx + '" min="0" max="50" step="1" value="' + p.mag + '" />' +
        '<div class="slider-label-row">' +
          '<label for="beam-p-x-' + idx + '">Position (x)</label>' +
          '<span class="value-chip" id="beam-p-x-val-' + idx + '">' + p.x.toFixed(1) + ' m</span>' +
        '</div>' +
        '<input type="range" id="beam-p-x-' + idx + '" min="0" max="' + state.length + '" step="0.1" value="' + p.x + '" />';

      list.appendChild(card);

      document.getElementById('beam-p-mag-' + idx).addEventListener('input', function (e) {
        state.pointLoads[idx].mag = Number(e.target.value);
        global.MechLab.markExplored('beams');
        update();
      });

      document.getElementById('beam-p-x-' + idx).addEventListener('input', function (e) {
        state.pointLoads[idx].x = Number(e.target.value);
        global.MechLab.markExplored('beams');
        update();
      });

      card.querySelector('[data-remove-point]').addEventListener('click', function () {
        state.pointLoads.splice(idx, 1);
        renderLoadsList();
        update();
      });
    });

    state.udls.forEach(function (u, idx) {
      var card = document.createElement('div');
      card.className = 'sub-card';
      card.innerHTML =
        '<div class="sub-card-head">' +
          '<span>UDL w' + (idx + 1) + '</span>' +
          '<button type="button" class="btn btn-sm btn-ghost" data-remove-udl="' + idx + '" aria-label="Remove UDL ' + (idx + 1) + '">Remove</button>' +
        '</div>' +
        '<div class="slider-label-row">' +
          '<label for="beam-u-w-' + idx + '">Intensity (w)</label>' +
          '<span class="value-chip" id="beam-u-w-val-' + idx + '">' + u.w.toFixed(0) + ' kN/m</span>' +
        '</div>' +
        '<input type="range" id="beam-u-w-' + idx + '" min="0" max="20" step="1" value="' + u.w + '" />' +
        '<div class="slider-label-row">' +
          '<label for="beam-u-a-' + idx + '">Start (a)</label>' +
          '<span class="value-chip" id="beam-u-a-val-' + idx + '">' + u.a.toFixed(1) + ' m</span>' +
        '</div>' +
        '<input type="range" id="beam-u-a-' + idx + '" min="0" max="' + state.length + '" step="0.1" value="' + u.a + '" />' +
        '<div class="slider-label-row">' +
          '<label for="beam-u-b-' + idx + '">End (b)</label>' +
          '<span class="value-chip" id="beam-u-b-val-' + idx + '">' + u.b.toFixed(1) + ' m</span>' +
        '</div>' +
        '<input type="range" id="beam-u-b-' + idx + '" min="0" max="' + state.length + '" step="0.1" value="' + u.b + '" />';

      list.appendChild(card);

      document.getElementById('beam-u-w-' + idx).addEventListener('input', function (e) {
        state.udls[idx].w = Number(e.target.value);
        global.MechLab.markExplored('beams');
        update();
      });

      document.getElementById('beam-u-a-' + idx).addEventListener('input', function (e) {
        var newA = Number(e.target.value);
        state.udls[idx].a = Math.min(newA, state.udls[idx].b);
        global.MechLab.markExplored('beams');
        update();
      });

      document.getElementById('beam-u-b-' + idx).addEventListener('input', function (e) {
        var newB = Number(e.target.value);
        state.udls[idx].b = Math.max(newB, state.udls[idx].a);
        global.MechLab.markExplored('beams');
        update();
      });

      card.querySelector('[data-remove-udl]').addEventListener('click', function () {
        state.udls.splice(idx, 1);
        renderLoadsList();
        update();
      });
    });
  }

  function syncSliders() {
    var lenChip = document.getElementById('beam-length-val');
    if (lenChip) lenChip.textContent = state.length.toFixed(1) + ' m';

    state.pointLoads.forEach(function (p, idx) {
      var mx = document.getElementById('beam-p-x-' + idx);
      var vx = document.getElementById('beam-p-x-val-' + idx);
      var vm = document.getElementById('beam-p-mag-val-' + idx);
      if (mx) {
        mx.max = state.length;
        mx.value = p.x.toFixed(1);
      }
      if (vx) vx.textContent = p.x.toFixed(1) + ' m';
      if (vm) vm.textContent = p.mag.toFixed(0) + ' kN';
    });

    state.udls.forEach(function (u, idx) {
      var ma = document.getElementById('beam-u-a-' + idx);
      var mb = document.getElementById('beam-u-b-' + idx);
      var va = document.getElementById('beam-u-a-val-' + idx);
      var vb = document.getElementById('beam-u-b-val-' + idx);
      var vw = document.getElementById('beam-u-w-val-' + idx);
      if (ma) {
        ma.max = state.length;
        ma.value = u.a.toFixed(1);
      }
      if (mb) {
        mb.max = state.length;
        mb.value = u.b.toFixed(1);
      }
      if (va) va.textContent = u.a.toFixed(1) + ' m';
      if (vb) vb.textContent = u.b.toFixed(1) + ' m';
      if (vw) vw.textContent = u.w.toFixed(0) + ' kN/m';
    });
  }

  function getLayoutMetrics(w, h) {
    var padLeft = 64;
    var padRight = 32;
    return {
      leftX: padLeft,
      rightX: w - padRight,
      spanPx: Math.max(80, w - padLeft - padRight),
      beamY: Math.round(h * 0.21),
      sfdZeroY: Math.round(h * 0.53),
      sfdHalfH: Math.round(h * 0.11),
      bmdZeroY: Math.round(h * 0.82),
      bmdHalfH: Math.round(h * 0.11)
    };
  }

  function drawCanvas(physics) {
    var canvas = document.getElementById('canvas-beams');
    if (!canvas) return;
    var setup = global.MechLab.setupCanvas(canvas);
    var ctx = setup.ctx;
    var w = setup.width;
    var h = setup.height;
    var colors = global.MechLab.getThemeColors();
    var m = getLayoutMetrics(w, h);
    var L = physics.L;

    function xToPx(xMeters) {
      return m.leftX + (xMeters / L) * m.spanPx;
    }

    ctx.clearRect(0, 0, w, h);

    // 1. Vertical guide lines at 0 and L
    ctx.save();
    ctx.strokeStyle = colors.grid;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(m.leftX, 20);
    ctx.lineTo(m.leftX, h - 14);
    ctx.moveTo(m.rightX, 20);
    ctx.lineTo(m.rightX, h - 14);
    ctx.stroke();
    ctx.restore();

    // 2. Draw UDLs above beam
    physics.udls.forEach(function (u, idx) {
      if (u.b <= u.a) return;
      var x1 = xToPx(u.a);
      var x2 = xToPx(u.b);
      var boxH = 34;
      var topY = m.beamY - boxH - 6;

      ctx.save();
      ctx.fillStyle = colors.infoSoft;
      ctx.strokeStyle = colors.info;
      ctx.lineWidth = 2;
      ctx.fillRect(x1, topY, x2 - x1, boxH);
      ctx.strokeRect(x1, topY, x2 - x1, boxH);

      // Small downward arrows inside UDL block
      var count = Math.max(2, Math.floor((x2 - x1) / 26));
      for (var i = 0; i <= count; i++) {
        var ax = x1 + ((x2 - x1) * i) / count;
        global.MechLab.drawArrow(ctx, ax, topY + 3, ax, m.beamY - 6, {
          color: colors.info,
          lineWidth: 1.6,
          headSize: 6
        });
      }

      // Edge resize handles
      ctx.fillStyle = colors.surface;
      ctx.beginPath();
      ctx.arc(x1, topY + boxH / 2, 5, 0, Math.PI * 2);
      ctx.arc(x2, topY + boxH / 2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = colors.text;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('w' + (idx + 1) + ' = ' + u.w.toFixed(0) + ' kN/m', (x1 + x2) / 2, topY - 6);
      ctx.restore();
    });

    // 3. Draw Point Loads above beam
    physics.pointLoads.forEach(function (p, idx) {
      var px = xToPx(p.x);
      var topY = m.beamY - 64;
      global.MechLab.drawArrow(ctx, px, topY, px, m.beamY - 6, {
        color: colors.warn,
        lineWidth: 3.2
      });

      // Draggable circle handle
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, topY, 6, 0, Math.PI * 2);
      ctx.fillStyle = colors.surface;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = colors.warn;
      ctx.stroke();

      ctx.fillStyle = colors.text;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('P' + (idx + 1) + ' = ' + p.mag.toFixed(0) + ' kN @ ' + p.x.toFixed(1) + ' m', px, topY - 10);
      ctx.restore();
    });

    // 4. Draw Beam Bar
    ctx.save();
    ctx.fillStyle = colors.primary;
    ctx.fillRect(m.leftX, m.beamY - 5, m.spanPx, 10);
    ctx.restore();

    // 5. Draw Supports & Reaction Labels
    ctx.save();
    ctx.strokeStyle = colors.text;
    ctx.fillStyle = colors.surfaceSoft;
    ctx.lineWidth = 2;

    if (physics.supportType === 'cantilever') {
      // Fixed wall on left
      ctx.fillStyle = colors.border;
      ctx.fillRect(m.leftX - 14, m.beamY - 30, 14, 60);
      ctx.beginPath();
      for (var hy = m.beamY - 26; hy <= m.beamY + 26; hy += 10) {
        ctx.moveTo(m.leftX - 14, hy);
        ctx.lineTo(m.leftX - 24, hy + 8);
      }
      ctx.stroke();

      // Upward reaction arrow & fixing moment text
      global.MechLab.drawArrow(ctx, m.leftX, m.beamY + 48, m.leftX, m.beamY + 8, {
        color: colors.success,
        lineWidth: 2.6,
        label: 'RA = ' + physics.RA.toFixed(1) + ' kN'
      });
      ctx.fillStyle = colors.success;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillText('MA = ' + physics.MA.toFixed(1) + ' kN·m (↺)', m.leftX + 12, m.beamY + 46);
    } else {
      // Pin triangle at A
      ctx.beginPath();
      ctx.moveTo(m.leftX, m.beamY + 5);
      ctx.lineTo(m.leftX - 10, m.beamY + 22);
      ctx.lineTo(m.leftX + 10, m.beamY + 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Roller circle at B
      ctx.beginPath();
      ctx.arc(m.rightX, m.beamY + 13, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      global.MechLab.drawArrow(ctx, m.leftX, m.beamY + 54, m.leftX, m.beamY + 24, {
        color: colors.success,
        lineWidth: 2.5
      });
      global.MechLab.drawArrow(ctx, m.rightX, m.beamY + 54, m.rightX, m.beamY + 24, {
        color: colors.success,
        lineWidth: 2.5
      });

      ctx.fillStyle = colors.success;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('RA = ' + physics.RA.toFixed(1) + ' kN', m.leftX - 18, m.beamY + 68);
      ctx.textAlign = 'right';
      ctx.fillText('RB = ' + physics.RB.toFixed(1) + ' kN', m.rightX + 12, m.beamY + 68);
    }
    ctx.restore();

    // 6. Helper to plot SFD and BMD
    function drawDiagram(title, unit, signNote, zeroY, halfH, getter, peak, color, fillColor, showXTicks) {
      ctx.save();
      // Baseline (zero line)
      ctx.strokeStyle = colors.axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(m.leftX, zeroY);
      ctx.lineTo(m.rightX, zeroY);
      ctx.stroke();

      // Y-axis line
      ctx.beginPath();
      ctx.moveTo(m.leftX, zeroY - halfH);
      ctx.lineTo(m.leftX, zeroY + halfH);
      ctx.stroke();

      // Section label + sign convention above diagram band
      ctx.fillStyle = colors.text;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(title + ' (' + unit + ')', m.leftX + 6, zeroY - halfH - 8);

      ctx.fillStyle = colors.muted;
      ctx.font = '600 11.5px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(signNote, m.rightX, zeroY - halfH - 8);

      ctx.fillText('0', m.leftX - 8, zeroY + 4);

      var peakAbs = Math.max(1e-6, Math.abs(peak.val));
      var scaleY = Math.abs(peak.val) > 1e-6 ? (halfH * 0.8) / peakAbs : 1;

      // Polygon fill + stroke
      ctx.beginPath();
      ctx.moveTo(xToPx(physics.samples[0].x), zeroY);
      physics.samples.forEach(function (s) {
        ctx.lineTo(xToPx(s.x), zeroY - getter(s) * scaleY);
      });
      ctx.lineTo(xToPx(physics.samples[physics.samples.length - 1].x), zeroY);
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill();

      ctx.beginPath();
      physics.samples.forEach(function (s, idx) {
        var px = xToPx(s.x);
        var py = zeroY - getter(s) * scaleY;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Highlight max value point inside its own band
      if (Math.abs(peak.val) > 1e-4) {
        var mx = xToPx(peak.x);
        var my = zeroY - peak.val * scaleY;
        ctx.beginPath();
        ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = colors.surface;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = color;
        ctx.stroke();

        var maxLabel = 'Max: ' + global.MechLab.fmt(peak.val, 2) + ' ' + unit + ' @ ' + peak.x.toFixed(2) + ' m';
        ctx.font = '700 12px system-ui, sans-serif';
        var alignRight = peak.x > L * 0.6;
        ctx.textAlign = alignRight ? 'right' : 'left';
        var textOffsetX = alignRight ? -10 : 10;
        var textY = peak.val >= 0 ? Math.max(zeroY - halfH + 14, my - 8) : Math.min(zeroY + halfH - 4, my - 10);
        var labelW = ctx.measureText(maxLabel).width;
        var pillX = alignRight ? mx + textOffsetX - labelW - 4 : mx + textOffsetX - 4;

        ctx.fillStyle = colors.surface;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(pillX, textY - 12, labelW + 8, 16);
        ctx.globalAlpha = 1;
        ctx.fillStyle = colors.text;
        ctx.fillText(maxLabel, mx + textOffsetX, textY);
      }

      // X-axis tick labels (shared along bottom diagram)
      if (showXTicks) {
        ctx.fillStyle = colors.muted;
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        [0, L / 2, L].forEach(function (tick) {
          ctx.fillText(tick.toFixed(1) + ' m', xToPx(tick), zeroY + halfH + 16);
        });
      }

      ctx.restore();
    }

    drawDiagram(
      'Shear Force V(x)',
      'kN',
      'Sign: Upward left (+) / Downward (−)',
      m.sfdZeroY,
      m.sfdHalfH,
      function (s) { return s.V; },
      physics.maxAbsV,
      colors.primary,
      colors.primarySoft,
      false
    );

    drawDiagram(
      'Bending Moment M(x)',
      'kN·m',
      'Sign: Sagging (+) above / Hogging (−) below',
      m.bmdZeroY,
      m.bmdHalfH,
      function (s) { return s.M; },
      physics.maxAbsM,
      colors.warn,
      colors.warnSoft,
      true
    );
  }

  function updateReadouts(physics) {
    var statusEl = document.getElementById('beams-status');
    var readoutEl = document.getElementById('beams-readout');

    if (statusEl) {
      if (physics.totalLoad < 1e-4) {
        statusEl.className = 'status-banner status-info';
        statusEl.textContent = 'ℹ No downward loads active right now. Add or raise a load to see Shear and Bending Moment.';
      } else {
        statusEl.className = 'status-banner status-ok';
        statusEl.textContent =
          '✓ Total downward load = ' +
          physics.totalLoad.toFixed(1) +
          ' kN. Peak Shear |V|max = ' +
          Math.abs(physics.maxAbsV.val).toFixed(2) +
          ' kN, Peak Moment |M|max = ' +
          Math.abs(physics.maxAbsM.val).toFixed(2) +
          ' kN·m.';
      }
    }

    if (readoutEl) {
      var reactionHtml =
        '<div class="readout-item"><span class="readout-label">Left Reaction (RA)</span><span class="readout-val">' +
        global.MechLab.fmt(physics.RA, 2) +
        ' kN ↑</span></div>';

      if (physics.supportType === 'cantilever') {
        reactionHtml +=
          '<div class="readout-item"><span class="readout-label">Wall Moment (MA)</span><span class="readout-val">' +
          global.MechLab.fmt(physics.MA, 2) +
          ' kN·m ↺</span></div>';
      } else {
        reactionHtml +=
          '<div class="readout-item"><span class="readout-label">Right Reaction (RB)</span><span class="readout-val">' +
          global.MechLab.fmt(physics.RB, 2) +
          ' kN ↑</span></div>';
      }

      reactionHtml +=
        '<div class="readout-item"><span class="readout-label">Peak Shear (|V|max)</span><span class="readout-val">' +
        global.MechLab.fmt(Math.abs(physics.maxAbsV.val), 2) +
        ' kN @ ' +
        physics.maxAbsV.x.toFixed(1) +
        ' m</span></div>' +
        '<div class="readout-item"><span class="readout-label">Peak Moment (|M|max)</span><span class="readout-val">' +
        global.MechLab.fmt(Math.abs(physics.maxAbsM.val), 2) +
        ' kN·m @ ' +
        physics.maxAbsM.x.toFixed(1) +
        ' m</span></div>';

      readoutEl.innerHTML = reactionHtml;
    }
  }

  function update() {
    var physics = calculateBeamPhysics(state.supportType, state.length, state.pointLoads, state.udls);
    syncSliders();
    drawCanvas(physics);
    updateReadouts(physics);
  }

  function bindCanvasDragging() {
    var canvas = document.getElementById('canvas-beams');
    if (!canvas) return;

    function posToBeamX(evt) {
      var rect = canvas.getBoundingClientRect();
      var m = getLayoutMetrics(rect.width, rect.height);
      var px = evt.clientX - rect.left;
      var py = evt.clientY - rect.top;
      var meters = ((px - m.leftX) / m.spanPx) * state.length;
      return {
        px: px,
        py: py,
        meters: global.MechLab.clamp(meters, 0, state.length),
        metrics: m
      };
    }

    canvas.addEventListener('pointerdown', function (evt) {
      var info = posToBeamX(evt);
      var m = info.metrics;
      var L = state.length;
      function xToPx(xm) { return m.leftX + (xm / L) * m.spanPx; }

      // Check point load handles first
      for (var i = 0; i < state.pointLoads.length; i++) {
        var px = xToPx(state.pointLoads[i].x);
        if (Math.abs(info.px - px) < 20 && info.py >= m.beamY - 82 && info.py <= m.beamY + 12) {
          state.drag = { kind: 'point', index: i };
          canvas.setPointerCapture(evt.pointerId);
          return;
        }
      }

      // Check UDL edge handles and body
      for (var j = 0; j < state.udls.length; j++) {
        var u = state.udls[j];
        var x1 = xToPx(u.a);
        var x2 = xToPx(u.b);
        if (info.py >= m.beamY - 52 && info.py <= m.beamY) {
          if (Math.abs(info.px - x1) < 14) {
            state.drag = { kind: 'udl-left', index: j };
            canvas.setPointerCapture(evt.pointerId);
            return;
          }
          if (Math.abs(info.px - x2) < 14) {
            state.drag = { kind: 'udl-right', index: j };
            canvas.setPointerCapture(evt.pointerId);
            return;
          }
          if (info.px > x1 && info.px < x2) {
            state.drag = { kind: 'udl-move', index: j, offsetM: info.meters - u.a, spanM: u.b - u.a };
            canvas.setPointerCapture(evt.pointerId);
            return;
          }
        }
      }
    });

    canvas.addEventListener('pointermove', function (evt) {
      if (!state.drag) return;
      var info = posToBeamX(evt);
      var d = state.drag;
      var snapped = Math.round(info.meters * 10) / 10;

      if (d.kind === 'point') {
        state.pointLoads[d.index].x = snapped;
      } else if (d.kind === 'udl-left') {
        var uLeft = state.udls[d.index];
        uLeft.a = Math.min(snapped, Math.max(0, uLeft.b - 0.5));
      } else if (d.kind === 'udl-right') {
        var uRight = state.udls[d.index];
        uRight.b = Math.max(snapped, Math.min(state.length, uRight.a + 0.5));
      } else if (d.kind === 'udl-move') {
        var uMove = state.udls[d.index];
        var newA = global.MechLab.clamp(info.meters - d.offsetM, 0, state.length - d.spanM);
        newA = Math.round(newA * 10) / 10;
        uMove.a = newA;
        uMove.b = Math.min(state.length, Math.round((newA + d.spanM) * 10) / 10);
      }
      global.MechLab.markExplored('beams');
      update();
    });

    function endDrag() {
      state.drag = null;
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
  }

  function getGuidedSteps() {
    var p = calculateBeamPhysics(state.supportType, state.length, state.pointLoads, state.udls);
    var fmt = global.MechLab.fmt;
    var isCant = p.supportType === 'cantilever';

    var loadSummary = [];
    p.pointLoads.forEach(function (pt, i) {
      loadSummary.push('P' + (i + 1) + ' = ' + fmt(pt.mag, 1) + ' kN @ ' + fmt(pt.x, 1) + ' m');
    });
    p.udls.forEach(function (u, i) {
      loadSummary.push('w' + (i + 1) + ' = ' + fmt(u.w, 1) + ' kN/m (' + fmt(u.a, 1) + '–' + fmt(u.b, 1) + ' m, total ' + fmt(u.total, 1) + ' kN)');
    });
    if (loadSummary.length === 0) loadSummary.push('No loads active (0 kN)');

    return [
      {
        stepTitle: 'Step 1: Draw the Beam Free Body Diagram',
        question: 'Look at the beam and its supports. What do you think comes first?',
        options: [
          {
            label: 'Replace supports with unknown reactions (RA, and RB or wall moment MA) and turn each UDL into an equivalent total load at its center',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Delete the supports so the beam floats freely',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Supports provide the upward forces that stop the beam from falling!'
          },
          {
            label: 'Add kN and kN/m directly without multiplying the UDL by its length',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: A UDL is spread per meter (kN/m), so Total Load = w × length.'
          }
        ],
        formulaPlain: 'List all downward loads and mark support reaction arrows at the ends.',
        formulaMath: isCant ? 'Supports at x = 0 m: RA (↑) and MA (↺)' : 'Supports: RA (↑) at x = 0 m, RB (↑) at x = L',
        substituted: 'Span L = ' + fmt(p.L, 1) + ' m\nLoads: ' + loadSummary.join('; '),
        result: 'Total downward load = ' + fmt(p.totalLoad, 2) + ' kN'
      },
      {
        stepTitle: 'Step 2: Choose Axes & Sign Convention',
        question: 'Before writing equations, we set our directions. What do you think comes next?',
        options: [
          {
            label: 'Pick +y upward, clockwise moments (+), and note: Upward left forces make Shear (+) while Sagging makes Moment (+)',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Ignore directions so every number is always positive',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Upward reactions and downward loads act opposite ways, so signs tell them apart.'
          },
          {
            label: 'Measure every distance from outside the beam',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Measuring x = 0 m at the left end A makes every lever arm simple.'
          }
        ],
        formulaPlain: 'Set clear rules: upward = (+), downward = (−). Sagging smile = (+), Hogging frown = (−).',
        formulaMath: 'x = 0 m at left support A;  ΣFy = 0;  ΣMA = 0',
        substituted: 'All load positions measured in meters (m) from x = 0 m.',
        result: 'Axes and beam sign convention are set.'
      },
      {
        stepTitle: 'Step 3: Solve Support Reactions (ΣM = 0 and ΣFy = 0)',
        question: 'Now we find the support reactions. What do you think comes next?',
        options: [
          {
            label: isCant
              ? 'Sum vertical forces for RA, and sum load × distance about the wall for MA'
              : 'Take moments about support A to find RB, then use ΣFy = 0 to find RA',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Always split total load 50/50 even when loads are off-center',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: A support closer to a heavy load carries more weight!'
          },
          {
            label: 'Divide total load by beam length L to get kN',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Taking moments multiplies load × distance, then divides by span L.'
          }
        ],
        formulaPlain: isCant
          ? 'The wall holds all vertical load and resists all turning moments.'
          : 'Balance turning moments around A to get RB, then subtract from total load to get RA.',
        formulaMath: isCant
          ? 'RA = Total Load,   MA = Σ(Load × distance from wall)'
          : 'RB = Σ(Load × distance from A) / L,   RA = Total Load − RB',
        substituted: isCant
          ? 'RA = ' + fmt(p.RA, 2) + ' kN,   MA = ' + fmt(p.MA, 2) + ' kN·m'
          : 'RB = ' + fmt(p.RB, 2) + ' kN,   RA = ' + fmt(p.totalLoad, 2) + ' − ' + fmt(p.RB, 2) + ' = ' + fmt(p.RA, 2) + ' kN',
        result: isCant
          ? 'RA = ' + fmt(p.RA, 2) + ' kN, MA = ' + fmt(p.MA, 2) + ' kN·m'
          : 'RA = ' + fmt(p.RA, 2) + ' kN, RB = ' + fmt(p.RB, 2) + ' kN'
      },
      {
        stepTitle: 'Step 4: Find Peak Shear Force & Bending Moment',
        question: 'With reactions known, how do we find the peak Shear and Bending Moment?',
        options: [
          {
            label: 'Track V(x) by adding/subtracting forces left-to-right, and M(x) by summing moments (area under SFD)',
            isCorrect: true,
            hint: ''
          },
          {
            label: 'Assume Bending Moment is always largest at the roller support',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Free ends and simple pin/roller ends have zero bending moment (M = 0 kN·m)!'
          },
          {
            label: 'Keep Shear Force constant everywhere along the beam',
            isCorrect: false,
            hint: 'Good try, let us look at this step together. Hint: Point loads make SFD jump down, and UDLs make SFD slope downward.'
          }
        ],
        formulaPlain: 'Shear jumps at point loads and slopes under UDLs. Peak bending occurs where shear crosses zero (or at a fixed wall).',
        formulaMath: 'V(x) = RA − loads left of x,   M(x) = ∫ V(x) dx',
        substituted:
          '|V|max = ' + fmt(Math.abs(p.maxAbsV.val), 2) + ' kN at x = ' + fmt(p.maxAbsV.x, 2) + ' m\n' +
          '|M|max = ' + fmt(Math.abs(p.maxAbsM.val), 2) + ' kN·m at x = ' + fmt(p.maxAbsM.x, 2) + ' m',
        result: 'Max Shear = ' + fmt(Math.abs(p.maxAbsV.val), 2) + ' kN, Max Moment = ' + fmt(Math.abs(p.maxAbsM.val), 2) + ' kN·m'
      }
    ];
  }

  function init() {
    var typeSel = document.getElementById('beam-type-select');
    var lenSlider = document.getElementById('beam-length-slider');
    var addPtBtn = document.getElementById('beam-add-point-btn');
    var addUdlBtn = document.getElementById('beam-add-udl-btn');
    var resetBtn = document.getElementById('beams-reset-btn');

    if (typeSel) {
      typeSel.addEventListener('change', function () {
        state.supportType = typeSel.value;
        global.MechLab.markExplored('beams');
        update();
      });
    }

    if (lenSlider) {
      lenSlider.addEventListener('input', function () {
        state.length = Number(lenSlider.value);
        // Clamp existing loads within new beam length
        state.pointLoads.forEach(function (p) {
          p.x = Math.min(p.x, state.length);
        });
        state.udls.forEach(function (u) {
          u.b = Math.min(u.b, state.length);
          u.a = Math.min(u.a, u.b);
        });
        global.MechLab.markExplored('beams');
        update();
      });
    }

    if (addPtBtn) {
      addPtBtn.addEventListener('click', function () {
        if (state.pointLoads.length >= 3) return;
        state.pointLoads.push({
          id: state.nextId++,
          x: Math.round((state.length * 0.5) * 10) / 10,
          mag: 15
        });
        global.MechLab.markExplored('beams');
        renderLoadsList();
        update();
      });
    }

    if (addUdlBtn) {
      addUdlBtn.addEventListener('click', function () {
        if (state.udls.length >= 2) return;
        state.udls.push({
          id: state.nextId++,
          a: Math.round((state.length * 0.2) * 10) / 10,
          b: Math.round((state.length * 0.6) * 10) / 10,
          w: 5
        });
        global.MechLab.markExplored('beams');
        renderLoadsList();
        update();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state = getDefaultState();
        if (typeSel) typeSel.value = state.supportType;
        if (lenSlider) lenSlider.value = state.length;
        renderLoadsList();
        update();
      });
    }

    renderLoadsList();
    bindCanvasDragging();
    update();
  }

  global.MechLabSims = global.MechLabSims || {};
  global.MechLabSims.beams = {
    init: init,
    redraw: update,
    getGuidedSteps: getGuidedSteps,
    calculateBeamPhysics: calculateBeamPhysics
  };
})(window);
