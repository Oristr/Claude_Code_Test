/* Swish AI Investor Factory — UI controller. */
(function (global) {
  'use strict';

  var fmt = global.SwishFormat;
  var D = global.SwishDerive;
  var C = global.SwishCharts;
  var A = global.SwishAgents;

  var state = {
    companies: [],
    filters: { sector: 'all', stage: 'all', q: '', sort: 'value' },
    view: { type: 'portfolio', id: null },
    results: {},          // coId -> { agentId -> result }
    running: null,        // coId currently running, or 'ALL'
    progress: {},         // coId -> { done, total }
    log: {}               // coId -> [html lines]
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  // Minimal markdown: **bold** only. Everything else is escaped first.
  function md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); }
  function el(sel, root) { return (root || document).querySelector(sel); }

  function scoreStatus(s) {
    if (s == null) return 'neutral';
    if (s >= 72) return 'good';
    if (s >= 55) return 'warning';
    if (s >= 40) return 'serious';
    return 'critical';
  }
  var LEVEL_ICON = { good: '✓', warning: '!', serious: '▲', critical: '✕', neutral: '·' };

  /* ================= boot ================= */
  function boot() {
    var raw = global.SWISH_PORTFOLIO || [];
    state.companies = raw.map(function (co) {
      var c = JSON.parse(JSON.stringify(co));
      c.d = D.derive(c);
      return c;
    });

    initTheme();
    buildFilters();
    bindTopbar();
    renderRail();
    renderPortfolio();
  }

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem('swish-theme'); } catch (e) {}
    var theme = saved || (global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', theme);
    el('#theme-toggle').textContent = theme === 'light' ? '☾' : '☀';
  }

  function bindTopbar() {
    el('#theme-toggle').addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      this.textContent = next === 'light' ? '☾' : '☀';
      try { localStorage.setItem('swish-theme', next); } catch (e) {}
      rerenderCurrent();
    });

    el('#run-all').addEventListener('click', runAll);
    el('#nav-portfolio').addEventListener('click', function () {
      state.view = { type: 'portfolio', id: null };
      renderRail(); renderPortfolio();
    });
  }

  function buildFilters() {
    var sectors = ['all'].concat(unique(state.companies.map(function (c) { return c.sector; })).sort());
    var stages = ['all'].concat(unique(state.companies.map(function (c) { return c.stage; })));
    fill('#f-sector', sectors, 'All sectors');
    fill('#f-stage', stages, 'All stages');

    ['#f-sector', '#f-stage', '#f-sort'].forEach(function (id) {
      el(id).addEventListener('change', function () {
        state.filters[id.replace('#f-', '')] = this.value;
        renderRail(); rerenderCurrent();
      });
    });
    el('#f-q').addEventListener('input', function () {
      state.filters.q = this.value.toLowerCase();
      renderRail(); rerenderCurrent();
    });

    function fill(sel, values, allLabel) {
      el(sel).innerHTML = values.map(function (v) {
        return '<option value="' + esc(v) + '">' + esc(v === 'all' ? allLabel : v) + '</option>';
      }).join('');
    }
  }
  function unique(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); }

  function filtered() {
    var f = state.filters;
    var list = state.companies.filter(function (c) {
      if (f.sector !== 'all' && c.sector !== f.sector) return false;
      if (f.stage !== 'all' && c.stage !== f.stage) return false;
      if (f.q && (c.name + ' ' + c.oneLiner + ' ' + c.sector).toLowerCase().indexOf(f.q) === -1) return false;
      return true;
    });
    var sorters = {
      value: function (a, b) { return b.d.currentValue - a.d.currentValue; },
      moic: function (a, b) { return b.d.moic - a.d.moic; },
      arr: function (a, b) { return b.d.arr - a.d.arr; },
      runway: function (a, b) { return (a.d.runwayMonths || 0) - (b.d.runwayMonths || 0); },
      conviction: function (a, b) { return (convictionOf(b) || -1) - (convictionOf(a) || -1); },
      name: function (a, b) { return a.name.localeCompare(b.name); }
    };
    return list.sort(sorters[f.sort] || sorters.value);
  }

  function convictionOf(co) {
    var r = state.results[co.id];
    return r && r.memo ? r.memo.conviction : null;
  }

  function rerenderCurrent() {
    if (state.view.type === 'company') renderCompany(byId(state.view.id));
    else renderPortfolio();
  }
  function byId(id) {
    return state.companies.filter(function (c) { return c.id === id; })[0];
  }

  /* ================= rail ================= */
  function renderRail() {
    var list = filtered();
    el('#rail-count').textContent = list.length + (list.length === 1 ? ' co' : ' cos');
    var html = list.map(function (co) {
      var conv = convictionOf(co);
      var st = D.runwayStatus(co.d.runwayMonths);
      return '<button class="co-item' + (state.view.id === co.id ? ' is-active' : '') + '" data-id="' + esc(co.id) + '">' +
        '<div class="co-item-top"><span class="co-item-name">' + esc(co.name) + '</span>' +
        '<span class="co-item-moic">' + esc(fmt.x(co.d.moic)) + '</span></div>' +
        '<div class="co-item-sub"><span>' + esc(co.stage) + '</span><span>·</span><span>' + esc(fmt.money(co.d.arr)) + ' ARR</span>' +
        (conv != null
          ? '<span class="co-item-conv" style="color:var(--status-' + scoreStatus(conv) + ')">' + conv + '</span>'
          : '<span class="co-item-conv" style="color:var(--status-' + st + ')">' + esc(fmt.months(co.d.runwayMonths)) + '</span>') +
        '</div></button>';
    }).join('');
    el('#rail-list').innerHTML = html || '<div style="padding:18px;color:var(--text-3);font-size:13px">No companies match.</div>';

    Array.prototype.forEach.call(document.querySelectorAll('.co-item'), function (b) {
      b.addEventListener('click', function () {
        var co = byId(this.dataset.id);
        state.view = { type: 'company', id: co.id };
        renderRail();
        renderCompany(co);
        el('#main').scrollTop = 0;
      });
    });
  }

  /* ================= chart card helper ================= */
  /* Every chart ships with a table twin; the toggle swaps them in place. */
  function chartCard(cfg) {
    var wrap = document.createElement('div');
    wrap.className = 'card';
    wrap.innerHTML =
      '<div class="card-head"><div><h3>' + esc(cfg.title) + '</h3>' +
      (cfg.subtitle ? '<p>' + esc(cfg.subtitle) + '</p>' : '') + '</div>' +
      '<div class="card-head-actions"><div class="toggle">' +
      '<button data-m="chart" class="is-on">Chart</button><button data-m="table">Table</button>' +
      '</div></div></div>' +
      (cfg.legend && cfg.legend.length > 1
        ? '<div class="legend">' + cfg.legend.map(function (s) {
            return '<span><span class="key" style="background:var(' + s.varName + ')"></span>' + esc(s.name) + '</span>';
          }).join('') + '</div>'
        : '') +
      '<div class="chart-body"></div>';

    var body = el('.chart-body', wrap);
    var mode = 'chart';
    function draw() {
      // The line chart observes this element for resizes; leave it attached and it
      // repaints the SVG straight over the table view the moment the table changes
      // the body's height. Detach before every draw — chart mode re-attaches.
      if (body._ro) { body._ro.disconnect(); body._ro = null; }
      if (mode === 'chart') cfg.render(body);
      else C.table(body, cfg.table);
    }
    Array.prototype.forEach.call(wrap.querySelectorAll('.toggle button'), function (b) {
      b.addEventListener('click', function () {
        mode = this.dataset.m;
        Array.prototype.forEach.call(wrap.querySelectorAll('.toggle button'), function (x) {
          x.classList.toggle('is-on', x.dataset.m === mode);
        });
        C.hideTip();
        draw();
      });
    });
    // Draw after the card is in the DOM so widths are measurable.
    setTimeout(draw, 0);
    return wrap;
  }

  /* ================= portfolio view ================= */
  function renderPortfolio() {
    state.view = { type: 'portfolio', id: null };
    var list = filtered();
    var roll = D.portfolioRollup(list);
    var main = el('#main');

    if (!list.length) {
      main.innerHTML = '<div class="view"><div class="empty">No companies match the current filters.</div></div>';
      return;
    }

    var analysed = list.filter(function (c) { return convictionOf(c) != null; });
    var arrValues = roll.arrSeries.map(function (p) { return p.arr; });
    var prevArr = arrValues[arrValues.length - 2] || 0;
    var arrDelta = prevArr ? (roll.arr - prevArr) / prevArr : null;
    var avgRunway = list.reduce(function (s, c) { return s + (c.d.runwayMonths || 0); }, 0) / list.length;
    var atRisk = list.filter(function (c) { return (c.d.runwayMonths || 99) < 12; });

    main.innerHTML =
      '<div class="view">' +
      '<div class="view-head"><div><h1>Portfolio</h1>' +
      '<p>Every position, every agent. Run the factory across the book, or open a company to watch the fourteen agents work it end to end.</p></div></div>' +

      '<div class="hero">' +
        '<div><div class="hero-label">Current mark</div>' +
        '<div class="hero-value">' + esc(fmt.money(roll.value)) + '</div>' +
        '<div class="hero-delta">' + esc(fmt.money(roll.invested)) + ' invested across ' + roll.companies +
        ' companies · <strong style="color:var(--text-1)">' + esc(fmt.x(roll.tvpi)) + ' TVPI</strong> · ' +
        esc(fmt.money(roll.unrealised)) + ' unrealised</div></div>' +
        '<div class="hero-side">' +
          '<div><span>Combined ARR</span><b>' + esc(fmt.money(roll.arr)) + '</b></div>' +
          '<div><span>Monthly burn</span><b>' + esc(fmt.money(roll.monthlyBurn)) + '</b></div>' +
          '<div><span>Avg runway</span><b>' + esc(fmt.months(avgRunway)) + '</b></div>' +
        '</div>' +
      '</div>' +

      '<div class="tiles" id="p-tiles"></div>' +

      '<div class="section-head"><h2>Portfolio charts</h2><span class="rule"></span></div>' +
      '<div class="grid-2" id="p-charts"></div>' +

      '<div class="section-head"><h2>Factory output</h2><span class="rule"></span></div>' +
      '<div id="p-factory"></div>' +
      '</div>';

    /* stat tiles */
    var tiles = [
      { label: 'Companies', value: String(roll.companies), foot: unique(list.map(function (c) { return c.sector; })).length + ' sectors' },
      { label: 'Combined ARR', value: fmt.money(roll.arr), delta: arrDelta, spark: arrValues },
      { label: 'Total invested', value: fmt.money(roll.invested), foot: list.reduce(function (s, c) { return s + c.checks.length; }, 0) + ' cheques' },
      { label: 'Unrealised gain', value: fmt.money(roll.unrealised), foot: fmt.x(roll.tvpi) + ' TVPI' },
      { label: 'Under 12mo runway', value: String(atRisk.length), foot: atRisk.length ? atRisk.map(function (c) { return c.name; }).join(', ') : 'None' }
    ];
    el('#p-tiles').innerHTML = tiles.map(function (t) {
      var deltaHtml = t.delta != null
        ? '<span class="tile-delta ' + (t.delta >= 0 ? 'up' : 'down') + '">' + esc(fmt.pct(t.delta, true)) + ' QoQ</span>'
        : '<span class="tile-delta">' + esc(t.foot || '') + '</span>';
      return '<div class="tile"><div class="tile-label">' + esc(t.label) + '</div>' +
        '<div class="tile-value">' + esc(t.value) + '</div>' +
        '<div class="tile-foot">' + deltaHtml + (t.spark ? C.sparkline(t.spark) : '') + '</div></div>';
    }).join('');

    /* charts */
    var charts = el('#p-charts');
    // Legend order mirrors the order the bars are drawn in.
    var series2 = [{ name: 'Current mark', varName: '--series-1' }, { name: 'Invested', varName: '--series-2' }];

    charts.appendChild(chartCard({
      title: 'Invested vs current mark',
      subtitle: 'Cost basis against today’s carrying value, by company.',
      legend: series2,
      render: function (body) {
        C.hbars(body, {
          series: [{ name: 'Current mark', varName: '--series-1' }, { name: 'Invested', varName: '--series-2' }],
          rows: list.map(function (c) {
            return { label: c.name, values: [c.d.currentValue, c.d.invested], sub: fmt.x(c.d.moic) + ' MOIC · ' + fmt.pct(c.ownership) + ' owned' };
          })
        });
      },
      table: {
        columns: ['Company', 'Invested', 'Current mark', 'MOIC', 'Ownership'],
        rows: list.map(function (c) {
          return [c.name, fmt.money(c.d.invested), fmt.money(c.d.currentValue), fmt.x(c.d.moic), fmt.pct(c.ownership)];
        })
      }
    }));

    charts.appendChild(chartCard({
      title: 'Portfolio ARR by quarter',
      subtitle: 'Summed across every company in the current filter.',
      render: function (body) {
        C.line(body, { points: roll.arrSeries.map(function (p) { return { label: p.q.replace('20', '’'), value: p.arr }; }), seriesName: 'Combined ARR', aria: 'Portfolio ARR by quarter' });
      },
      table: {
        columns: ['Quarter', 'Combined ARR'],
        rows: roll.arrSeries.map(function (p) { return [p.q, fmt.money(p.arr)]; })
      }
    }));

    charts.appendChild(chartCard({
      title: 'Runway by company',
      subtitle: 'Cash divided by monthly burn. Under 12 months needs a plan; under 6 needs a call today.',
      render: function (body) {
        C.statusBars(body, {
          rows: list.slice().sort(function (a, b) { return (a.d.runwayMonths || 0) - (b.d.runwayMonths || 0); }).map(function (c) {
            return {
              label: c.name, value: c.d.runwayMonths || 0, status: D.runwayStatus(c.d.runwayMonths),
              valueLabel: fmt.months(c.d.runwayMonths),
              sub: fmt.money(c.cash) + ' cash · ' + fmt.money(c.burnMonthly) + '/mo burn'
            };
          })
        });
      },
      table: {
        columns: ['Company', 'Runway', 'Cash', 'Monthly burn', 'State'],
        rows: list.map(function (c) {
          return [c.name, fmt.months(c.d.runwayMonths), fmt.money(c.cash), fmt.money(c.burnMonthly), C.STATUS_WORD[D.runwayStatus(c.d.runwayMonths)]];
        })
      }
    }));

    charts.appendChild(chartCard({
      title: 'Capital deployed by sector',
      subtitle: 'Where the money actually went.',
      render: function (body) {
        C.hbars(body, {
          series: [{ name: 'Invested', varName: '--series-1' }],
          rows: roll.sectors.map(function (s) { return { label: s.sector, values: [s.invested] }; })
        });
      },
      table: {
        columns: ['Sector', 'Invested', 'Share'],
        rows: roll.sectors.map(function (s) { return [s.sector, fmt.money(s.invested), fmt.pct(s.invested / roll.invested)]; })
      }
    }));

    renderFactorySummary(list, analysed);
  }

  function renderFactorySummary(list, analysed) {
    var host = el('#p-factory');
    if (!analysed.length) {
      host.innerHTML = '<div class="empty">No companies analysed yet. Hit <strong>Run factory across portfolio</strong> to send all fourteen agents over every position, or open a single company to watch it run.</div>';
      return;
    }

    var ranked = analysed.slice().sort(function (a, b) { return convictionOf(b) - convictionOf(a); });
    host.innerHTML = '<div class="grid-2" id="p-factory-charts"></div><div class="card" style="margin-top:14px" id="p-factory-table"></div>';

    el('#p-factory-charts').appendChild(chartCard({
      title: 'Conviction by company',
      subtitle: 'Weighted across all fourteen agents. Analysed ' + analysed.length + ' of ' + list.length + '.',
      render: function (body) {
        C.hbars(body, {
          max: 100,
          format: function (v) { return Math.round(v) + '/100'; },
          series: [{ name: 'Conviction', varName: '--series-1' }],
          rows: ranked.map(function (c) {
            var r = state.results[c.id];
            return { label: c.name, values: [convictionOf(c)], sub: (r.followon ? r.followon.action : '') };
          })
        });
      },
      table: {
        columns: ['Company', 'Conviction', 'Action'],
        rows: ranked.map(function (c) {
          return [c.name, convictionOf(c) + '/100', state.results[c.id].followon ? state.results[c.id].followon.action : '—'];
        })
      }
    }));

    // Magnitude chart — sort by the magnitude, not by conviction rank.
    var reserves = ranked.filter(function (c) { return state.results[c.id].followon && state.results[c.id].followon.reserve > 0; })
      .sort(function (a, b) { return state.results[b.id].followon.reserve - state.results[a.id].followon.reserve; });
    el('#p-factory-charts').appendChild(chartCard({
      title: 'Suggested reserves',
      subtitle: reserves.length ? 'Capital the follow-on agent wants held for these positions.' : 'No reserves recommended in the current slice.',
      render: function (body) {
        if (!reserves.length) { body.innerHTML = '<div class="empty">No follow-on capital recommended.</div>'; return; }
        C.hbars(body, {
          series: [{ name: 'Reserve', varName: '--series-1' }],
          rows: reserves.map(function (c) {
            return { label: c.name, values: [state.results[c.id].followon.reserve], sub: state.results[c.id].followon.action };
          })
        });
      },
      table: {
        columns: ['Company', 'Reserve', 'Action'],
        rows: reserves.length ? reserves.map(function (c) {
          return [c.name, fmt.money(state.results[c.id].followon.reserve), state.results[c.id].followon.action];
        }) : [['—', '—', '—']]
      }
    }));

    var rows = ranked.map(function (c) {
      var r = state.results[c.id];
      var risk = r.risk || {};
      var topFlag = (risk.findings || []).filter(function (x) { return x.level === 'critical' || x.level === 'serious'; })[0];
      return '<tr>' +
        '<td><button class="linklike" data-id="' + esc(c.id) + '" style="background:none;border:0;padding:0;cursor:pointer;color:var(--accent);font-weight:600">' + esc(c.name) + '</button></td>' +
        '<td class="num"><span style="color:var(--status-' + scoreStatus(convictionOf(c)) + ');font-weight:650">' + convictionOf(c) + '</span></td>' +
        '<td>' + esc(r.followon ? r.followon.action : '—') + '</td>' +
        '<td class="num">' + esc(r.followon && r.followon.reserve ? fmt.money(r.followon.reserve) : '—') + '</td>' +
        '<td class="num">' + esc(fmt.x(c.d.moic)) + '</td>' +
        '<td class="num">' + esc(fmt.months(c.d.runwayMonths)) + '</td>' +
        '<td>' + (topFlag
          ? '<span class="status-chip status-chip--' + topFlag.level + '"><i aria-hidden="true">' + LEVEL_ICON[topFlag.level] + '</i>' + esc(topFlag.title) + '</span>'
          : '<span class="status-chip status-chip--good"><i aria-hidden="true">✓</i>Clear</span>') + '</td>' +
        '</tr>';
    }).join('');

    el('#p-factory-table').innerHTML =
      '<div class="card-head"><div><h3>Decision sheet</h3><p>One row per analysed company — the call, the reserve, and the loudest flag.</p></div></div>' +
      '<div class="viz-table-wrap" style="margin-top:10px"><table class="viz-table"><thead><tr>' +
      '<th>Company</th><th class="num">Conviction</th><th>Action</th><th class="num">Reserve</th><th class="num">MOIC</th><th class="num">Runway</th><th>Loudest flag</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>';

    Array.prototype.forEach.call(el('#p-factory-table').querySelectorAll('.linklike'), function (b) {
      b.addEventListener('click', function () {
        var co = byId(this.dataset.id);
        state.view = { type: 'company', id: co.id };
        renderRail(); renderCompany(co); el('#main').scrollTop = 0;
      });
    });
  }

  /* ================= company view ================= */
  function renderCompany(co) {
    var d = co.d;
    var main = el('#main');
    var res = state.results[co.id];
    var st = D.runwayStatus(d.runwayMonths);

    main.innerHTML =
      '<div class="view">' +
      '<div class="co-head">' +
        '<div class="co-title"><h1>' + esc(co.name) + '</h1><p>' + esc(co.oneLiner) + '</p>' +
        '<div class="chips">' +
          '<span class="chip chip--accent">' + esc(co.stage) + '</span>' +
          '<span class="chip">' + esc(co.sector) + '</span>' +
          '<span class="chip">' + esc(co.geo) + '</span>' +
          (co.boardSeat ? '<span class="chip">Board seat</span>' : '') +
          '<span class="chip">' + (co.proRataRights ? 'Pro-rata' : 'No pro-rata') + '</span>' +
          '<span class="chip">' + esc(fmt.pct(co.ownership)) + ' owned</span>' +
          '<span class="chip">Updated ' + esc(co.lastFounderUpdate) + '</span>' +
        '</div></div>' +
        '<div class="co-actions">' +
          '<button class="btn btn--primary" id="run-one">Run factory</button>' +
        '</div>' +
      '</div>' +

      '<div class="tiles" id="c-tiles"></div>' +

      '<div class="section-head"><h2>Trajectory</h2><span class="rule"></span></div>' +
      '<div class="grid-2" id="c-charts"></div>' +

      '<div class="section-head"><h2>Agent factory</h2><span class="rule"></span>' +
      '<span id="c-progress" style="font-size:12px;color:var(--text-3);font-variant-numeric:tabular-nums"></span></div>' +
      '<div class="factory" id="c-factory"></div>' +

      '<div class="section-head"><h2>Console</h2><span class="rule"></span></div>' +
      '<div class="console" id="c-console"></div>' +

      '<div id="c-memo"></div>' +
      '</div>';

    /* tiles */
    var arrVals = co.arrHistory.map(function (p) { return p.arr; });
    var tiles = [
      { label: 'ARR', value: fmt.money(d.arr), delta: d.growthQoQ, deltaLabel: 'QoQ', spark: arrVals },
      { label: 'YoY growth', value: fmt.pct(d.growthYoY), foot: fmt.money(d.netNewArr12m) + ' net new' },
      { label: 'Runway', value: fmt.months(d.runwayMonths), chip: st },
      { label: 'NRR', value: Math.round(co.nrr * 100) + '%', foot: fmt.pct(co.logoChurnAnnual) + ' logo churn' },
      { label: 'Burn multiple', value: d.burnMultiple == null ? '—' : d.burnMultiple.toFixed(1) + 'x', foot: fmt.money(co.burnMonthly) + '/mo' },
      { label: 'MOIC', value: fmt.x(d.moic), foot: fmt.money(d.invested) + ' → ' + fmt.money(d.currentValue) }
    ];
    el('#c-tiles').innerHTML = tiles.map(function (t) {
      var foot = t.chip
        ? '<span class="status-chip status-chip--' + t.chip + '"><i aria-hidden="true">' + C.STATUS_ICON[t.chip] + '</i>' + C.STATUS_WORD[t.chip] + '</span>'
        : t.delta != null
          ? '<span class="tile-delta ' + (t.delta >= 0 ? 'up' : 'down') + '">' + esc(fmt.pct(t.delta, true)) + ' ' + esc(t.deltaLabel || '') + '</span>'
          : '<span class="tile-delta">' + esc(t.foot || '') + '</span>';
      return '<div class="tile"><div class="tile-label">' + esc(t.label) + '</div>' +
        '<div class="tile-value">' + esc(t.value) + '</div>' +
        '<div class="tile-foot">' + foot + (t.spark ? C.sparkline(t.spark) : '') + '</div></div>';
    }).join('');

    /* charts */
    var cc = el('#c-charts');
    cc.appendChild(chartCard({
      title: 'ARR by quarter',
      subtitle: co.arrHistory.length + ' quarters of history.',
      render: function (body) {
        C.line(body, { points: co.arrHistory.map(function (p) { return { label: p.q.replace('20', '’'), value: p.arr }; }), seriesName: 'ARR', aria: co.name + ' ARR by quarter' });
      },
      table: { columns: ['Quarter', 'ARR'], rows: co.arrHistory.map(function (p) { return [p.q, fmt.money(p.arr)]; }) }
    }));

    // One series, one color: every row is dollars — cheques in, then the mark today.
    var positionRows = co.checks.map(function (c) {
      return { label: c.round, values: [c.amount], sub: 'Cheque written ' + c.date };
    });
    positionRows.push({ label: 'Total invested', values: [d.invested], sub: co.checks.length + ' cheque(s)' });
    positionRows.push({ label: 'Current mark', values: [d.currentValue], sub: fmt.pct(co.ownership) + ' of ' + fmt.money(co.currentValuation) + ' post' });

    cc.appendChild(chartCard({
      title: 'Position',
      subtitle: 'Capital in, against what the stake is marked at today.',
      render: function (body) {
        C.hbars(body, { series: [{ name: 'Amount', varName: '--series-1' }], rows: positionRows });
      },
      table: {
        columns: ['Line', 'Amount', 'Note'],
        rows: positionRows.map(function (r) { return [r.label, fmt.money(r.values[0]), r.sub]; })
      }
    }));

    renderFactory(co, res);
    renderConsole(co);
    if (res && res.memo) renderMemo(co, res);

    el('#run-one').addEventListener('click', function () { runOne(co); });
    if (state.running) el('#run-one').setAttribute('disabled', 'disabled');
  }

  /* ---- the factory board ---- */
  function renderFactory(co, res) {
    var host = el('#c-factory');
    if (!host) return;
    host.innerHTML = A.STAGES.map(function (stage, si) {
      var agents = A.AGENTS.filter(function (a) { return a.stage === stage; });
      return '<div class="stage" data-stage="' + esc(stage) + '">' +
        '<div class="stage-head"><span class="stage-num">' + (si + 1) + '</span><h3>' + esc(stage) + '</h3>' +
        '<span class="stage-meta">' + agents.length + ' agent' + (agents.length > 1 ? 's' : '') + '</span></div>' +
        '<div class="agents">' + agents.map(function (a) { return agentCard(a, res && res[a.id]); }).join('') + '</div>' +
        '</div>';
    }).join('');
    bindAgentCards();
    updateProgress(co);
  }

  function agentCard(agent, result) {
    var cls = result ? 'is-done' : 'is-queued';
    var scoreHtml = result
      ? '<span class="agent-score" style="color:var(--status-' + scoreStatus(result.score) + ')">' + result.score + '</span>'
      : '';
    var meter = result
      ? '<div class="meter meter--' + scoreStatus(result.score) + '"><span style="width:' + result.score + '%"></span></div>'
      : '<div class="meter"><span style="width:0"></span></div>';
    return '<div class="agent ' + cls + '" data-agent="' + esc(agent.id) + '">' +
      '<div class="agent-top"><span class="agent-name">' + esc(agent.name) + '</span>' + scoreHtml + '</div>' +
      '<div class="agent-role">' + esc(agent.role) + '</div>' +
      '<div class="agent-task"></div>' +
      '<div class="agent-headline">' + (result ? esc(result.headline) : '') + '</div>' +
      meter +
      '<div class="agent-findings">' + (result ? findingsHtml(result) : '') + '</div>' +
      '</div>';
  }

  function findingsHtml(result) {
    var metrics = (result.metrics || []).map(function (m) {
      return '<div><span>' + esc(m.label) + '</span><b>' + esc(m.value) + '</b></div>';
    }).join('');
    var findings = (result.findings || []).map(function (f) {
      return '<div class="finding finding--' + f.level + '">' +
        '<span class="finding-icon" aria-hidden="true">' + LEVEL_ICON[f.level] + '</span>' +
        '<span class="finding-body"><b>' + esc(f.title) + '</b><span>' + esc(f.detail) + '</span></span></div>';
    }).join('');
    return (metrics ? '<div class="agent-metrics">' + metrics + '</div>' : '') + findings;
  }

  function bindAgentCards() {
    Array.prototype.forEach.call(document.querySelectorAll('.agent'), function (node) {
      node.addEventListener('click', function () {
        if (!this.classList.contains('is-done')) return;
        this.classList.toggle('is-open');
      });
    });
  }

  function updateProgress(co) {
    var p = el('#c-progress');
    if (!p) return;
    var res = state.results[co.id] || {};
    var done = Object.keys(res).length;
    p.textContent = done ? done + ' / ' + A.AGENTS.length + ' agents complete' : A.AGENTS.length + ' agents idle';
  }

  /* ---- console ---- */
  function renderConsole(co) {
    var c = el('#c-console');
    if (!c) return;
    var lines = (state.log[co.id] || []);
    c.innerHTML = lines.length
      ? lines.join('')
      : '<div>Factory idle. Press <b>Run factory</b> to dispatch ' + A.AGENTS.length + ' agents across 4 stages.</div>';
    c.scrollTop = c.scrollHeight;
  }
  function logLine(coId, html) {
    if (!state.log[coId]) state.log[coId] = [];
    state.log[coId].push('<div>' + html + '</div>');
    if (state.view.id === coId) {
      var c = el('#c-console');
      if (c) { c.innerHTML = state.log[coId].join(''); c.scrollTop = c.scrollHeight; }
    }
  }

  /* ---- memo ---- */
  function renderMemo(co, res) {
    var host = el('#c-memo');
    if (!host) return;
    var memo = res.memo;
    var fo = res.followon || {};
    var status = scoreStatus(memo.conviction);

    host.innerHTML =
      '<div class="section-head"><h2>Investment memo</h2><span class="rule"></span></div>' +
      '<div class="memo">' +
      '<div class="memo-head">' +
        '<div class="memo-conviction" style="color:var(--status-' + status + ')">' + memo.conviction + '<small>/100</small></div>' +
        '<div class="memo-action" style="color:var(--status-' + (fo.actionLevel || 'neutral') + ');border-color:color-mix(in srgb,var(--status-' + (fo.actionLevel || 'neutral') + ') 45%,transparent)">' + esc(fo.action || 'Hold') + '</div>' +
        (fo.reserve ? '<div class="chip">Reserve ' + esc(fmt.money(fo.reserve)) + '</div>' : '') +
        '<div class="chip">' + esc(fmt.x(co.d.moic)) + ' MOIC</div>' +
        '<div class="chip">' + esc(fmt.months(co.d.runwayMonths)) + ' runway</div>' +
      '</div>' +
      memo.memo.map(function (sec) {
        return '<h4>' + esc(sec.h) + '</h4>' +
          (sec.p ? '<p>' + md(sec.p) + '</p>' : '') +
          (sec.list ? '<ul>' + sec.list.map(function (li) { return '<li>' + md(li) + '</li>'; }).join('') + '</ul>' : '');
      }).join('') +
      '<div style="margin-top:20px;display:flex;gap:8px">' +
        '<button class="btn" id="copy-memo">Copy memo</button>' +
        '<button class="btn" id="rerun">Re-run factory</button>' +
      '</div></div>';

    el('#copy-memo').addEventListener('click', function () {
      var text = memoText(co, res);
      var btn = this;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(function () {
          btn.textContent = 'Copied';
          setTimeout(function () { btn.textContent = 'Copy memo'; }, 1600);
        });
      }
    });
    el('#rerun').addEventListener('click', function () { runOne(co); });
  }

  function memoText(co, res) {
    var memo = res.memo;
    var out = [co.name + ' — IC memo', co.oneLiner, ''];
    out.push('Conviction: ' + memo.conviction + '/100 · Action: ' + (res.followon ? res.followon.action : 'Hold'));
    out.push('');
    memo.memo.forEach(function (sec) {
      out.push(sec.h.toUpperCase());
      if (sec.p) out.push(sec.p.replace(/\*\*/g, ''));
      if (sec.list) sec.list.forEach(function (li) { out.push(' · ' + li.replace(/\*\*/g, '')); });
      out.push('');
    });
    out.push('Agent scores:');
    A.AGENTS.forEach(function (a) {
      if (res[a.id]) out.push('  ' + a.name + ': ' + res[a.id].score + '/100 — ' + res[a.id].headline);
    });
    return out.join('\n');
  }

  /* ================= running the factory ================= */
  function setRunning(on) {
    state.running = on;
    var b = el('#run-all');
    if (b) { b.disabled = !!on; b.innerHTML = on ? '<span class="spin"></span> Running…' : 'Run factory across portfolio'; }
    var one = el('#run-one');
    if (one) one.disabled = !!on;
  }

  function runOne(co, speed) {
    if (state.running) return Promise.resolve();
    setRunning(co.id);
    state.results[co.id] = {};
    state.log[co.id] = [];
    logLine(co.id, '<b>factory start</b> · ' + esc(co.name) + ' · ' + A.AGENTS.length + ' agents · 4 stages');
    renderFactory(co, null);
    var memoHost = el('#c-memo'); if (memoHost) memoHost.innerHTML = '';

    return A.runFactory(co, co.d, function (type, p) {
      handleEvent(co, type, p);
    }, speed == null ? 1 : speed).then(function (results) {
      state.results[co.id] = results;
      setRunning(null);
      renderRail();
      if (state.view.id === co.id) {
        renderFactory(co, results);
        renderMemo(co, results);
        updateProgress(co);
      }
    });
  }

  function handleEvent(co, type, p) {
    var live = state.view.id === co.id;
    if (type === 'stage:start') {
      logLine(co.id, '<b>stage</b> ' + esc(p.stage) + ' — dispatching agents');
      if (live) { var s = document.querySelector('.stage[data-stage="' + p.stage + '"]'); if (s) s.classList.add('is-running'); }
    } else if (type === 'stage:done') {
      if (live) {
        var s2 = document.querySelector('.stage[data-stage="' + p.stage + '"]');
        if (s2) { s2.classList.remove('is-running'); s2.classList.add('is-done'); }
      }
    } else if (type === 'agent:start') {
      if (live) {
        var n = document.querySelector('.agent[data-agent="' + p.id + '"]');
        if (n) { n.classList.remove('is-queued'); n.classList.add('is-running'); }
      }
    } else if (type === 'agent:task') {
      if (live) {
        var n2 = document.querySelector('.agent[data-agent="' + p.id + '"] .agent-task');
        if (n2) n2.textContent = '› ' + p.task + '…';
      }
    } else if (type === 'agent:done') {
      var r = p.result;
      var cls = scoreStatus(r.score) === 'critical' ? 'crit' : scoreStatus(r.score) === 'good' ? 'ok' : 'warn';
      logLine(co.id, '  <b>' + esc(r.name) + '</b> → <span class="' + cls + '">' + r.score + '/100</span> · ' + esc(r.headline));
      if (live) {
        var node = document.querySelector('.agent[data-agent="' + p.id + '"]');
        if (node) {
          node.classList.remove('is-running', 'is-queued');
          node.classList.add('is-done');
          el('.agent-task', node).textContent = '';
          el('.agent-headline', node).textContent = r.headline;
          var top = el('.agent-top', node);
          if (!el('.agent-score', top)) {
            var sp = document.createElement('span');
            sp.className = 'agent-score';
            top.appendChild(sp);
          }
          var chip = el('.agent-score', node);
          chip.textContent = r.score;
          chip.style.color = 'var(--status-' + scoreStatus(r.score) + ')';
          var meter = el('.meter', node);
          meter.className = 'meter meter--' + scoreStatus(r.score);
          el('span', meter).style.width = r.score + '%';
          el('.agent-findings', node).innerHTML = findingsHtml(r);
          // Click-to-expand is already bound by bindAgentCards(); binding again
          // here would toggle twice and cancel itself out.
        }
        updateProgress(co);
      }
    } else if (type === 'factory:done') {
      logLine(co.id, '<b>factory done</b> · conviction ' + (p.results.memo ? p.results.memo.conviction : '—') + '/100 · action: ' + (p.results.followon ? esc(p.results.followon.action) : '—'));
    }
  }

  function runAll() {
    if (state.running) return;
    var list = filtered();
    setRunning('ALL');
    var i = 0;
    var host = el('#p-factory');
    if (host) host.innerHTML = '<div class="empty" id="run-status">Dispatching agents…</div>';

    function next() {
      if (i >= list.length) {
        setRunning(null);
        renderRail();
        renderPortfolio();
        return;
      }
      var co = list[i++];
      var status = el('#run-status');
      if (status) status.innerHTML = '<span class="spin"></span> &nbsp;Running ' + A.AGENTS.length + ' agents on <strong style="color:var(--text-1)">' + esc(co.name) + '</strong> — ' + i + ' of ' + list.length;
      state.results[co.id] = {};
      state.log[co.id] = [];
      return A.runFactory(co, co.d, function () {}, 0.10).then(function (results) {
        state.results[co.id] = results;
        renderRail();
        return next();
      });
    }
    // setRunning already disabled the buttons; kick off the chain.
    state.running = 'ALL';
    next();
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
