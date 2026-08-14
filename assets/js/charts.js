/* Swish AI Investor Factory — chart layer.
 *
 * Bars are plain HTML (responsive, hoverable, screen-reader friendly);
 * only the time series needs SVG. Every chart here has a table twin rendered
 * by the card wrapper in app.js, so no value is reachable only via a tooltip.
 *
 * Marks follow one spec throughout: bars <= 22px with a 4px rounded data-end
 * and a square baseline, 2px lines, >=8px markers with a 2px surface ring,
 * hairline solid gridlines, and no number on every point.
 */
(function (global) {
  'use strict';

  var fmt = global.SwishFormat;
  var tip;

  function tooltip() {
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'viz-tip';
      tip.setAttribute('role', 'status');
      document.body.appendChild(tip);
    }
    return tip;
  }
  function showTip(html, x, y) {
    var t = tooltip();
    t.innerHTML = html;
    t.classList.add('is-on');
    var r = t.getBoundingClientRect();
    var left = Math.min(Math.max(8, x - r.width / 2), window.innerWidth - r.width - 8);
    var top = y - r.height - 14;
    if (top < 8) top = y + 18;
    t.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)';
  }
  function hideTip() { if (tip) tip.classList.remove('is-on'); }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------- grouped / single horizontal bars ---------- */
  /* rows: [{ label, values: [n, n], sub }]   series: [{ name, varName }] */
  function hbars(el, cfg) {
    var rows = cfg.rows, series = cfg.series;
    var max = cfg.max || Math.max.apply(null, rows.map(function (r) {
      return Math.max.apply(null, r.values);
    })) || 1;
    var f = cfg.format || fmt.money;

    var html = '<div class="hbars">';
    rows.forEach(function (r, ri) {
      html += '<div class="hbar-row" tabindex="0" data-i="' + ri + '">';
      html += '<div class="hbar-label">' + esc(r.label) + '</div>';
      html += '<div class="hbar-tracks">';
      r.values.forEach(function (v, si) {
        var w = Math.max(0, (v / max) * 100);
        html += '<div class="hbar-track"><span class="hbar-fill" style="width:' + w.toFixed(2) + '%;background:var(' + series[si].varName + ')"></span></div>';
      });
      html += '</div>';
      html += '<div class="hbar-value">' + esc(f(r.values[0])) + '</div>';
      html += '</div>';
    });
    html += '</div>';
    el.innerHTML = html;

    Array.prototype.forEach.call(el.querySelectorAll('.hbar-row'), function (node) {
      var r = rows[+node.dataset.i];
      function show(ev) {
        var box = node.getBoundingClientRect();
        var body = series.map(function (s, si) {
          return '<div class="viz-tip-row"><span class="viz-key" style="background:var(' + s.varName + ')"></span>' +
            esc(s.name) + '<b>' + esc(f(r.values[si])) + '</b></div>';
        }).join('');
        showTip('<div class="viz-tip-title">' + esc(r.label) + '</div>' + body +
          (r.sub ? '<div class="viz-tip-sub">' + esc(r.sub) + '</div>' : ''),
          ev && ev.clientX ? ev.clientX : box.left + box.width / 2,
          box.top + box.height / 2);
      }
      node.addEventListener('mousemove', show);
      node.addEventListener('focus', show);
      node.addEventListener('mouseleave', hideTip);
      node.addEventListener('blur', hideTip);
    });
  }

  /* ---------- status bars (runway: a state, not an identity) ---------- */
  var STATUS_ICON = { good: '✓', warning: '!', serious: '▲', critical: '✕', neutral: '·' };
  var STATUS_WORD = { good: 'Healthy', warning: 'Watch', serious: 'Tight', critical: 'Urgent', neutral: 'Unknown' };

  function statusBars(el, cfg) {
    var rows = cfg.rows;
    var max = cfg.max || Math.max.apply(null, rows.map(function (r) { return r.value; })) || 1;
    var html = '<div class="hbars">';
    rows.forEach(function (r, ri) {
      var w = Math.max(1.5, (r.value / max) * 100);
      html += '<div class="hbar-row hbar-row--single" tabindex="0" data-i="' + ri + '">' +
        '<div class="hbar-label">' + esc(r.label) + '</div>' +
        '<div class="hbar-tracks"><div class="hbar-track">' +
        '<span class="hbar-fill" style="width:' + w.toFixed(2) + '%;background:var(--status-' + r.status + ')"></span>' +
        '</div></div>' +
        '<div class="hbar-value hbar-value--status">' +
        '<span class="status-chip status-chip--' + r.status + '"><i aria-hidden="true">' + STATUS_ICON[r.status] + '</i>' + STATUS_WORD[r.status] + '</span>' +
        '<span class="hbar-num">' + esc(r.valueLabel) + '</span>' +
        '</div></div>';
    });
    html += '</div>';
    el.innerHTML = html;

    Array.prototype.forEach.call(el.querySelectorAll('.hbar-row'), function (node) {
      var r = rows[+node.dataset.i];
      function show(ev) {
        var box = node.getBoundingClientRect();
        showTip('<div class="viz-tip-title">' + esc(r.label) + '</div>' +
          '<div class="viz-tip-row">Runway<b>' + esc(r.valueLabel) + '</b></div>' +
          (r.sub ? '<div class="viz-tip-sub">' + esc(r.sub) + '</div>' : ''),
          ev && ev.clientX ? ev.clientX : box.left + box.width / 2, box.top + box.height / 2);
      }
      node.addEventListener('mousemove', show);
      node.addEventListener('focus', show);
      node.addEventListener('mouseleave', hideTip);
      node.addEventListener('blur', hideTip);
    });
  }

  /* ---------- single-series line with crosshair ---------- */
  function niceStep(range, count) {
    var raw = range / count;
    var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var norm = raw / mag;
    var step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
    return step * mag;
  }

  function line(el, cfg) {
    var pts = cfg.points;      // [{ label, value }]
    var f = cfg.format || fmt.money;
    var H = cfg.height || 220;
    var P = { l: 56, r: 48, t: 14, b: 28 };

    function render() {
      var W = el.clientWidth || 640;
      if (W < 200) W = 200;
      var innerW = W - P.l - P.r, innerH = H - P.t - P.b;
      var maxV = Math.max.apply(null, pts.map(function (p) { return p.value; })) || 1;
      var step = niceStep(maxV, 4);
      var top = Math.ceil(maxV / step) * step;
      if (top <= maxV) top += step;

      var X = function (i) { return P.l + (pts.length === 1 ? innerW / 2 : (i / (pts.length - 1)) * innerW); };
      var Y = function (v) { return P.t + innerH - (v / top) * innerH; };

      var grid = '', ticks = [];
      for (var v = 0; v <= top + 1e-6; v += step) ticks.push(v);
      ticks.forEach(function (t) {
        grid += '<line class="viz-grid" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + Y(t).toFixed(1) + '" y2="' + Y(t).toFixed(1) + '"/>' +
          '<text class="viz-axis" x="' + (P.l - 10) + '" y="' + (Y(t) + 4).toFixed(1) + '" text-anchor="end">' + esc(f(t)) + '</text>';
      });

      var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.value).toFixed(1); }).join(' ');
      var area = d + ' L' + X(pts.length - 1).toFixed(1) + ' ' + Y(0).toFixed(1) + ' L' + X(0).toFixed(1) + ' ' + Y(0).toFixed(1) + ' Z';

      var xlab = '';
      pts.forEach(function (p, i) {
        if (i % 2 !== 0 && i !== pts.length - 1) return;
        xlab += '<text class="viz-axis" x="' + X(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(p.label) + '</text>';
      });

      var lastI = pts.length - 1;
      var endLabel = '<text class="viz-endlabel" x="' + (X(lastI) + 12) + '" y="' + (Y(pts[lastI].value) + 4).toFixed(1) + '">' + esc(f(pts[lastI].value)) + '</text>';

      el.innerHTML =
        '<svg class="viz-svg" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(cfg.aria || 'Time series') + '">' +
        grid +
        '<path class="viz-area" d="' + area + '"/>' +
        '<path class="viz-line" d="' + d + '"/>' +
        '<g class="viz-hover" style="opacity:0"><line class="viz-cross" y1="' + P.t + '" y2="' + (P.t + innerH) + '"/><circle class="viz-dot" r="4.5"/></g>' +
        '<circle class="viz-end" cx="' + X(lastI).toFixed(1) + '" cy="' + Y(pts[lastI].value).toFixed(1) + '" r="4.5"/>' +
        endLabel + xlab +
        '</svg>';

      var svg = el.querySelector('svg');
      var hover = svg.querySelector('.viz-hover');
      var cross = svg.querySelector('.viz-cross');
      var dot = svg.querySelector('.viz-dot');

      svg.addEventListener('mousemove', function (ev) {
        var box = svg.getBoundingClientRect();
        var mx = ev.clientX - box.left;
        var i = 0, best = Infinity;
        pts.forEach(function (p, k) {
          var dd = Math.abs(X(k) - mx);
          if (dd < best) { best = dd; i = k; }
        });
        hover.style.opacity = 1;
        cross.setAttribute('x1', X(i).toFixed(1));
        cross.setAttribute('x2', X(i).toFixed(1));
        dot.setAttribute('cx', X(i).toFixed(1));
        dot.setAttribute('cy', Y(pts[i].value).toFixed(1));
        var prev = i > 0 ? pts[i - 1].value : null;
        var delta = prev ? '<div class="viz-tip-sub">' + fmt.pct((pts[i].value - prev) / prev, true) + ' vs prior quarter</div>' : '';
        showTip('<div class="viz-tip-title">' + esc(pts[i].label) + '</div>' +
          '<div class="viz-tip-row"><span class="viz-key" style="background:var(--series-1)"></span>' + esc(cfg.seriesName || 'ARR') + '<b>' + esc(f(pts[i].value)) + '</b></div>' + delta,
          box.left + X(i), box.top + Y(pts[i].value));
      });
      svg.addEventListener('mouseleave', function () { hover.style.opacity = 0; hideTip(); });
    }

    render();
    if (global.ResizeObserver) {
      if (el._ro) el._ro.disconnect();
      el._ro = new ResizeObserver(function () { render(); });
      el._ro.observe(el);
    }
  }

  /* ---------- sparkline (returns markup; used inside stat tiles) ---------- */
  function sparkline(values, w, h) {
    w = w || 96; h = h || 26;
    var max = Math.max.apply(null, values) || 1;
    var min = Math.min.apply(null, values);
    var span = (max - min) || 1;
    var d = values.map(function (v, i) {
      var x = (i / (values.length - 1)) * (w - 4) + 2;
      var y = h - 3 - ((v - min) / span) * (h - 8);
      return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }).join(' ');
    var lx = w - 2, ly = h - 3 - ((values[values.length - 1] - min) / span) * (h - 8);
    return '<svg class="spark" width="' + w + '" height="' + h + '" aria-hidden="true">' +
      '<path class="spark-line" d="' + d + '"/>' +
      '<circle class="spark-dot" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="2.5"/></svg>';
  }

  /* ---------- table twin ---------- */
  function table(el, cfg) {
    var html = '<div class="viz-table-wrap"><table class="viz-table"><thead><tr>';
    cfg.columns.forEach(function (c, i) {
      html += '<th' + (i ? ' class="num"' : '') + '>' + esc(c) + '</th>';
    });
    html += '</tr></thead><tbody>';
    cfg.rows.forEach(function (r) {
      html += '<tr>';
      r.forEach(function (cell, i) { html += '<td' + (i ? ' class="num"' : '') + '>' + esc(cell) + '</td>'; });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    el.innerHTML = html;
  }

  global.SwishCharts = {
    hbars: hbars, statusBars: statusBars, line: line, sparkline: sparkline, table: table,
    hideTip: hideTip, STATUS_WORD: STATUS_WORD, STATUS_ICON: STATUS_ICON
  };
})(window);
