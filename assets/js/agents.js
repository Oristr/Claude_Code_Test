/* Swish AI Investor Factory — the agent registry.
 *
 * One agent per sub-task. Each agent is a pure function of the company record
 * plus the derived metrics, and returns a structured verdict:
 *
 *   { score, headline, findings[], metrics[] }
 *
 * findings[].level is one of: good | warning | serious | critical | neutral
 *
 * The agents run mocked (no network, no API key). Their reasoning is real
 * rule-based analysis over your data, not filler text — swap any run() body
 * for a model call later and the rest of the app is unchanged.
 */
(function (global) {
  'use strict';

  var fmt = global.SwishFormat;

  /* ---------- scoring helpers ---------- */

  // bands: descending [threshold, score] pairs. First threshold met wins.
  function band(value, bands, fallback) {
    if (value == null || !isFinite(value)) return fallback == null ? 50 : fallback;
    for (var i = 0; i < bands.length; i++) {
      if (value >= bands[i][0]) return bands[i][1];
    }
    return bands[bands.length - 1][1];
  }
  // Same, but lower is better.
  function bandLow(value, bands, fallback) {
    if (value == null || !isFinite(value)) return fallback == null ? 50 : fallback;
    for (var i = 0; i < bands.length; i++) {
      if (value <= bands[i][0]) return bands[i][1];
    }
    return bands[bands.length - 1][1];
  }
  function weighted(parts) {
    var tw = 0, ts = 0;
    parts.forEach(function (p) { tw += p.w; ts += p.w * p.s; });
    return tw ? Math.round(ts / tw) : 50;
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  function f(level, title, detail) { return { level: level, title: title, detail: detail }; }
  function m(label, value, note) { return { label: label, value: value, note: note || null }; }

  var EARLY = { 'Pre-seed': true, 'Seed': true };

  /* ---------- the agents ---------- */

  var AGENTS = [
    /* ===== Stage 1 — Ingest ===================================== */
    {
      id: 'ingest',
      name: 'Data Ingest',
      stage: 'Ingest',
      role: 'Normalises the record, computes derived metrics, flags what is missing or stale.',
      tasks: ['Reading company record', 'Validating required fields', 'Computing derived metrics', 'Checking data freshness'],
      run: function (co, d) {
        var findings = [];
        var missing = [];
        ['arrHistory', 'headcount', 'burnMonthly', 'cash', 'ownership', 'currentValuation'].forEach(function (k) {
          if (co[k] == null || (Array.isArray(co[k]) && !co[k].length)) missing.push(k);
        });

        if (missing.length) {
          findings.push(f('serious', missing.length + ' required field(s) missing',
            'Downstream agents will fall back to neutral scores for: ' + missing.join(', ') + '.'));
        } else {
          findings.push(f('good', 'Record complete',
            d.quartersOfData + ' quarters of ARR history, full cash and cap-table fields present.'));
        }

        if (d.daysSinceUpdate != null) {
          if (d.daysSinceUpdate > 100) {
            findings.push(f('serious', 'Founder update is ' + d.daysSinceUpdate + ' days old',
              'Anything past ~90 days means this analysis is running on stale ground truth. Ask for a refresh before acting on the follow-on call.'));
          } else if (d.daysSinceUpdate > 60) {
            findings.push(f('warning', 'Founder update is ' + d.daysSinceUpdate + ' days old',
              'Cadence is slipping. Worth a nudge — reporting quality tends to lead performance.'));
          } else {
            findings.push(f('good', 'Reporting current',
              'Last founder update ' + d.daysSinceUpdate + ' days ago.'));
          }
        }

        var score = weighted([
          { w: 2, s: missing.length ? 30 : 95 },
          { w: 1, s: bandLow(d.daysSinceUpdate, [[35, 95], [60, 80], [90, 55], [120, 35]], 50) }
        ]);

        return {
          score: score,
          headline: missing.length
            ? 'Record has gaps — treat downstream scores as provisional.'
            : 'Clean record, ' + d.quartersOfData + ' quarters of history, safe to analyse.',
          findings: findings,
          metrics: [
            m('ARR', fmt.money(d.arr)),
            m('Runway', fmt.months(d.runwayMonths)),
            m('Invested', fmt.money(d.invested)),
            m('Current mark', fmt.money(d.currentValue))
          ]
        };
      }
    },

    /* ===== Stage 2 — Diligence ================================== */
    {
      id: 'market',
      name: 'Market & Timing',
      stage: 'Diligence',
      role: 'Sizes the market, tests whether the timing thesis still holds.',
      tasks: ['Sizing TAM', 'Checking growth rate', 'Testing the "why now"', 'Comparing to entry thesis'],
      run: function (co, d) {
        var mk = co.market || {};
        var findings = [];

        var tamScore = band(mk.tam, [[8e9, 92], [5e9, 80], [3e9, 66], [1e9, 48]], 50);
        if (mk.tam >= 8e9) {
          findings.push(f('good', 'Market is large enough for a fund-returner',
            fmt.money(mk.tam) + ' TAM growing ' + fmt.pct(mk.cagr) + ' a year. Size is not the constraint here.'));
        } else if (mk.tam < 3e9) {
          findings.push(f('warning', 'Market may cap the outcome',
            fmt.money(mk.tam) + ' TAM. Even a dominant position caps out below what a fund-returner needs — the exit case has to lean on strategic value, not share.'));
        } else {
          findings.push(f('neutral', 'Adequate market size',
            fmt.money(mk.tam) + ' TAM at ' + fmt.pct(mk.cagr) + ' CAGR. Workable, not obviously huge.'));
        }

        var cagrScore = band(mk.cagr, [[0.25, 92], [0.2, 78], [0.15, 62], [0.1, 45]], 50);
        if (mk.cagr >= 0.25) {
          findings.push(f('good', 'Market growth is doing work for us',
            'A ' + fmt.pct(mk.cagr) + ' CAGR means the tide lifts revenue even in a mediocre execution quarter.'));
        }

        if (mk.timing) findings.push(f('neutral', 'Timing thesis', mk.timing));

        return {
          score: weighted([{ w: 2, s: tamScore }, { w: 2, s: cagrScore }]),
          headline: fmt.money(mk.tam) + ' TAM · ' + fmt.pct(mk.cagr) + ' CAGR',
          findings: findings,
          metrics: [m('TAM', fmt.money(mk.tam)), m('CAGR', fmt.pct(mk.cagr)), m('Sector', co.sector)]
        };
      }
    },

    {
      id: 'competition',
      name: 'Competitive Landscape',
      stage: 'Diligence',
      role: 'Maps who else is selling to this buyer and whether the wedge is defensible.',
      tasks: ['Enumerating competitors', 'Testing for platform commoditisation', 'Assessing win rate proxies'],
      run: function (co, d) {
        var mk = co.market || {}, p = co.product || {};
        var comps = mk.competitors || [];
        var findings = [];
        var commoditised = /commodit|bundl|for free|as a feature/i.test((p.moat || '') + ' ' + (mk.timing || '') + ' ' + comps.join(' '));

        findings.push(f('neutral', comps.length + ' competitor classes on the board', comps.join(' · ')));

        if (commoditised) {
          findings.push(f('critical', 'Core value is being commoditised',
            'Platform vendors are bundling this capability into what the customer already pays for. That is the hardest competitive position to hold — price goes to zero regardless of product quality.'));
        }

        var cycleScore = bandLow(co.salesCycleDays, [[60, 90], [90, 76], [120, 58], [180, 40]], 55);
        if (co.salesCycleDays > 120) {
          findings.push(f('warning', 'Sales cycle of ' + co.salesCycleDays + ' days',
            'Long cycles usually mean the buyer has an incumbent alternative or no budget line yet. It caps how fast capital can be converted into revenue.'));
        } else if (co.salesCycleDays <= 70) {
          findings.push(f('good', 'Fast ' + co.salesCycleDays + '-day sales cycle',
            'Short cycles signal a buyer with an urgent, funded problem — the strongest competitive signal available at this stage.'));
        }

        var winScore = band(co.pipelineCoverage, [[3.5, 90], [3, 78], [2, 58], [1.5, 40]], 50);
        if (co.pipelineCoverage < 2) {
          findings.push(f('serious', 'Pipeline coverage of ' + co.pipelineCoverage + 'x',
            'Below 2x coverage the next two quarters are already largely determined, and they will miss.'));
        }

        return {
          score: weighted([
            { w: 3, s: commoditised ? 22 : 74 },
            { w: 2, s: cycleScore },
            { w: 2, s: winScore }
          ]),
          headline: commoditised ? 'Wedge is under commoditisation pressure' : 'Defensible wedge, ' + comps.length + ' competitor classes',
          findings: findings,
          metrics: [
            m('Sales cycle', co.salesCycleDays + 'd'),
            m('Pipeline coverage', co.pipelineCoverage + 'x'),
            m('Competitor classes', String(comps.length))
          ]
        };
      }
    },

    {
      id: 'traction',
      name: 'Traction & Growth',
      stage: 'Diligence',
      role: 'Reads the ARR curve — rate, acceleration, and revenue per head.',
      tasks: ['Rebuilding the ARR curve', 'Computing YoY and QoQ', 'Testing for acceleration', 'Benchmarking vs stage cohort'],
      run: function (co, d) {
        var findings = [];
        var hist = co.arrHistory || [];
        var g = d.growthYoY;

        if (g == null) {
          findings.push(f('neutral', 'Not enough history for a YoY read', 'Fewer than five quarters of ARR data.'));
        } else if (g >= 2.0) {
          findings.push(f('good', fmt.pct(g) + ' YoY growth',
            'Triple-digit-plus growth off ' + fmt.money(d.arrYearAgo) + '. This is the top decile for ' + co.stage + '.'));
        } else if (g >= 1.0) {
          findings.push(f('good', fmt.pct(g) + ' YoY growth', 'More than doubling. Comfortably fundable at ' + co.stage + '.'));
        } else if (g >= 0.4) {
          findings.push(f('warning', fmt.pct(g) + ' YoY growth',
            'Respectable in absolute terms, but below what the next round will be priced against at this stage.'));
        } else {
          findings.push(f('critical', 'Growth has stalled at ' + fmt.pct(g) + ' YoY',
            'At this stage growth is the only proof of product-market fit. This number says it has not been found, or it has been lost.'));
        }

        // Acceleration: compare the last two QoQ deltas.
        if (hist.length >= 3) {
          var a = hist[hist.length - 1].arr, b = hist[hist.length - 2].arr, c = hist[hist.length - 3].arr;
          var lastAdd = a - b, prevAdd = b - c;
          if (lastAdd < 0) {
            findings.push(f('critical', 'ARR contracted last quarter',
              'Down ' + fmt.money(Math.abs(lastAdd)) + ' QoQ. Churn is now outrunning new sales.'));
          } else if (prevAdd > 0 && lastAdd > prevAdd * 1.15) {
            findings.push(f('good', 'Net new ARR is accelerating',
              'Added ' + fmt.money(lastAdd) + ' last quarter vs ' + fmt.money(prevAdd) + ' the quarter before. Acceleration at this stage is the single best predictor of the next round clearing.'));
          } else if (prevAdd > 0 && lastAdd < prevAdd * 0.85) {
            findings.push(f('warning', 'Net new ARR is decelerating',
              'Added ' + fmt.money(lastAdd) + ' vs ' + fmt.money(prevAdd) + ' the prior quarter. Watch for two quarters before calling it a trend.'));
          }
        }

        var ape = d.arrPerEmployee;
        if (ape != null) {
          if (ape >= 150000) findings.push(f('good', fmt.money(ape) + ' ARR per employee', 'Efficient org for the stage.'));
          else if (ape < 60000) findings.push(f('warning', 'Only ' + fmt.money(ape) + ' ARR per employee',
            'Headcount has outgrown revenue. Either the team was hired ahead of demand, or delivery is more manual than the pitch suggests.'));
        }

        var stageBar = EARLY[co.stage] ? [[2.5, 96], [1.5, 86], [1.0, 74], [0.5, 52], [0.2, 32]] : [[1.5, 94], [1.0, 84], [0.6, 70], [0.3, 48]];
        return {
          score: weighted([
            { w: 4, s: band(g, stageBar, 50) },
            { w: 2, s: band(ape, [[150000, 90], [100000, 78], [60000, 60], [30000, 42]], 55) }
          ]),
          headline: g == null ? 'Insufficient history' : fmt.pct(g) + ' YoY on ' + fmt.money(d.arr) + ' ARR',
          findings: findings,
          metrics: [
            m('ARR', fmt.money(d.arr)),
            m('YoY', fmt.pct(d.growthYoY)),
            m('QoQ', fmt.pct(d.growthQoQ)),
            m('ARR / head', fmt.money(d.arrPerEmployee))
          ]
        };
      }
    },

    {
      id: 'unit-economics',
      name: 'Unit Economics',
      stage: 'Diligence',
      role: 'Gross margin, CAC payback and burn multiple — does a dollar in produce a dollar out?',
      tasks: ['Computing burn multiple', 'Checking gross margin', 'Reading CAC payback', 'Testing Rule of 40'],
      run: function (co, d) {
        var findings = [];
        var bm = d.burnMultiple;

        if (bm == null) {
          findings.push(f('critical', 'Burn multiple undefined',
            'ARR did not grow over the last four quarters, so every dollar burned bought no net new revenue.'));
        } else if (bm <= 1) {
          findings.push(f('good', 'Burn multiple of ' + bm.toFixed(1) + 'x',
            'Under 1x is elite — ' + fmt.money(d.annualBurn) + ' of burn produced ' + fmt.money(d.netNewArr12m) + ' of net new ARR.'));
        } else if (bm <= 1.5) {
          findings.push(f('good', 'Burn multiple of ' + bm.toFixed(1) + 'x', 'Efficient for the stage. Nothing to fix.'));
        } else if (bm <= 2.5) {
          findings.push(f('warning', 'Burn multiple of ' + bm.toFixed(1) + 'x',
            'Acceptable but not efficient. Each dollar of new ARR costs ' + bm.toFixed(1) + ' dollars of burn — fine while growth is high, expensive if it slows.'));
        } else {
          findings.push(f('serious', 'Burn multiple of ' + bm.toFixed(1) + 'x',
            'Spending ' + bm.toFixed(1) + ' dollars for every dollar of new ARR. This is the number the next lead investor will open with.'));
        }

        if (co.grossMargin >= 0.75) {
          findings.push(f('good', fmt.pct(co.grossMargin) + ' gross margin', 'Software-grade margin — the model scales.'));
        } else if (co.grossMargin < 0.65) {
          findings.push(f('warning', fmt.pct(co.grossMargin) + ' gross margin',
            'Below software norms. Usually inference cost, hardware, or human-in-the-loop delivery. Worth knowing which, because only one of the three gets better with scale.'));
        }

        if (co.cacPaybackMonths <= 12) {
          findings.push(f('good', co.cacPaybackMonths + '-month CAC payback', 'Sales spend recycles inside a year.'));
        } else if (co.cacPaybackMonths > 24) {
          findings.push(f('serious', co.cacPaybackMonths + '-month CAC payback',
            'Two years to recover the cost of a customer. Every incremental sales hire makes the cash position worse before it makes it better.'));
        }

        return {
          score: weighted([
            { w: 3, s: bm == null ? 15 : bandLow(bm, [[1, 96], [1.5, 86], [2.5, 62], [4, 38]], 40) },
            { w: 2, s: band(co.grossMargin, [[0.8, 94], [0.72, 82], [0.65, 64], [0.55, 45]], 55) },
            { w: 2, s: bandLow(co.cacPaybackMonths, [[12, 92], [18, 76], [24, 55], [36, 32]], 50) }
          ]),
          headline: (bm == null ? 'Burn multiple n/a' : bm.toFixed(1) + 'x burn multiple') + ' · ' + fmt.pct(co.grossMargin) + ' GM',
          findings: findings,
          metrics: [
            m('Burn multiple', bm == null ? '—' : bm.toFixed(1) + 'x'),
            m('Gross margin', fmt.pct(co.grossMargin)),
            m('CAC payback', co.cacPaybackMonths + ' mo'),
            m('Rule of 40', d.ruleOf40 == null ? '—' : Math.round(d.ruleOf40) + '')
          ]
        };
      }
    },

    {
      id: 'customer',
      name: 'Customer & Retention',
      stage: 'Diligence',
      role: 'NRR, churn, concentration and deal size — is the revenue base load-bearing?',
      tasks: ['Reading NRR', 'Checking logo churn', 'Measuring revenue concentration', 'Computing ACV'],
      run: function (co, d) {
        var findings = [];

        if (co.nrr >= 1.25) {
          findings.push(f('good', fmt.pct(co.nrr - 1, true) + ' net expansion',
            'NRR of ' + Math.round(co.nrr * 100) + '% means the existing base alone grows revenue without a single new logo. This is the most valuable number on the page.'));
        } else if (co.nrr >= 1.1) {
          findings.push(f('good', 'NRR at ' + Math.round(co.nrr * 100) + '%', 'Healthy expansion. The base is not leaking.'));
        } else if (co.nrr >= 1.0) {
          findings.push(f('warning', 'NRR at ' + Math.round(co.nrr * 100) + '%',
            'Flat. Every dollar of growth has to be bought with new sales — expensive, and it shows up in the burn multiple.'));
        } else {
          findings.push(f('critical', 'NRR at ' + Math.round(co.nrr * 100) + '%',
            'The base is shrinking. Below 100% the company is refilling a leaking bucket, and no amount of top-of-funnel fixes it.'));
        }

        if (co.logoChurnAnnual >= 0.2) {
          findings.push(f('critical', fmt.pct(co.logoChurnAnnual) + ' annual logo churn',
            'One in five customers leaves each year. At this stage that usually means the product solves a real but non-urgent problem.'));
        } else if (co.logoChurnAnnual >= 0.12) {
          findings.push(f('warning', fmt.pct(co.logoChurnAnnual) + ' annual logo churn', 'Above the ~10% line where seed-stage churn starts to signal a fit problem rather than a fit-and-finish one.'));
        } else if (co.logoChurnAnnual <= 0.05) {
          findings.push(f('good', 'Logo churn under ' + fmt.pct(co.logoChurnAnnual), 'Customers stay. Strongest available proxy for real fit.'));
        }

        var conc = co.topCustomerRevenueShare;
        if (conc >= 0.3) {
          findings.push(f('serious', 'Top customer is ' + fmt.pct(conc) + ' of revenue',
            'A single renewal decision can take a third of ARR with it. Diligence in the next round will price this.'));
        } else if (conc >= 0.2) {
          findings.push(f('warning', 'Top customer is ' + fmt.pct(conc) + ' of revenue', 'Concentrated, though normal this early. Watch the renewal date.'));
        } else {
          findings.push(f('good', 'Revenue is diversified', 'Largest customer is ' + fmt.pct(conc) + ' of ARR across ' + co.customers + ' accounts.'));
        }

        findings.push(f('neutral', fmt.money(d.acv) + ' average contract value',
          co.customers + ' customers on ' + fmt.money(d.arr) + ' ARR.'));

        return {
          score: weighted([
            { w: 4, s: band(co.nrr, [[1.3, 97], [1.15, 87], [1.05, 72], [1.0, 55], [0.9, 30]], 50) },
            { w: 2, s: bandLow(co.logoChurnAnnual, [[0.05, 94], [0.1, 80], [0.15, 58], [0.25, 30]], 55) },
            { w: 2, s: bandLow(conc, [[0.15, 90], [0.22, 76], [0.3, 55], [0.4, 32]], 55) }
          ]),
          headline: Math.round(co.nrr * 100) + '% NRR · ' + co.customers + ' customers',
          findings: findings,
          metrics: [
            m('NRR', Math.round(co.nrr * 100) + '%'),
            m('Logo churn', fmt.pct(co.logoChurnAnnual)),
            m('Top customer', fmt.pct(conc)),
            m('ACV', fmt.money(d.acv))
          ]
        };
      }
    },

    {
      id: 'team',
      name: 'Team & Org',
      stage: 'Diligence',
      role: 'Founder fit, bench depth, attrition and the hires that are actually blocking.',
      tasks: ['Profiling founders', 'Checking founder-market fit', 'Reading attrition', 'Listing blocking hires'],
      run: function (co, d) {
        var t = co.team || {}, founders = t.founders || [];
        var findings = [];

        if (founders.length === 1) {
          findings.push(f('serious', 'Solo founder',
            'No co-founder to split the load or argue with. Solo founders can absolutely work, but the next lead will underwrite it as a risk and price it.'));
        } else {
          findings.push(f('good', founders.length + ' co-founders',
            founders.map(function (x) { return x.role + ': ' + x.background; }).join(' · ')));
        }

        var domainFit = founders.some(function (x) { return /ex-|prior|years|yrs|\d+ yrs/i.test(x.background || ''); });
        if (domainFit) {
          findings.push(f('good', 'Founder-market fit is real',
            'At least one founder built or bought this product before starting the company — they know the buyer without needing to discover them.'));
        }

        var att = t.attritionLast12m || 0;
        var attRate = co.headcount ? att / co.headcount : 0;
        if (attRate >= 0.2) {
          findings.push(f('critical', att + ' departures in 12 months on a team of ' + co.headcount,
            fmt.pct(attRate) + ' attrition. At this size that is not normal churn — something structural is wrong with the org or the story.'));
        } else if (attRate >= 0.1) {
          findings.push(f('warning', att + ' departures in 12 months', fmt.pct(attRate) + ' attrition. Worth a direct question at the next board conversation.'));
        } else if (att === 0) {
          findings.push(f('good', 'Zero regretted attrition', 'The team is intact through the hardest stretch.'));
        }

        if ((t.keyHiresNeeded || []).length) {
          findings.push(f('neutral', 'Blocking hires', t.keyHiresNeeded.join(' · ') + '. These are where we can be useful.'));
        }

        return {
          score: weighted([
            { w: 3, s: founders.length === 1 ? 45 : 82 },
            { w: 2, s: domainFit ? 90 : 60 },
            { w: 3, s: bandLow(attRate, [[0.02, 95], [0.08, 80], [0.15, 55], [0.25, 28]], 60) }
          ]),
          headline: founders.length === 1 ? 'Solo founder · ' + fmt.pct(attRate) + ' attrition'
            : founders.length + ' founders · ' + fmt.pct(attRate) + ' attrition',
          findings: findings,
          metrics: [
            m('Founders', String(founders.length)),
            m('Headcount', String(co.headcount)),
            m('Attrition 12m', String(att)),
            m('Open key roles', String((t.keyHiresNeeded || []).length))
          ]
        };
      }
    },

    {
      id: 'product',
      name: 'Product & Moat',
      stage: 'Diligence',
      role: 'What compounds here, and what a well-funded competitor could copy in a quarter.',
      tasks: ['Reading the moat claim', 'Testing for compounding assets', 'Listing product gaps'],
      run: function (co, d) {
        var p = co.product || {};
        var findings = [];
        var moat = p.moat || '';
        var compounding = /data|corpus|proprietary|baseline|certif|regulat|network|graph/i.test(moat);
        var thin = /thin|commodit|being copied|no real/i.test(moat);

        if (thin) {
          findings.push(f('critical', 'Moat is thin by the company\'s own description', moat));
        } else if (compounding) {
          findings.push(f('good', 'Moat compounds with usage', moat + ' — the kind of advantage that gets wider while competitors are still building v1.'));
        } else {
          findings.push(f('neutral', 'Moat is execution-based', moat + ' Defensible for now; not self-reinforcing.'));
        }

        (p.differentiators || []).forEach(function (x) {
          findings.push(f('good', 'Differentiator', x));
        });
        (p.gaps || []).forEach(function (x) {
          findings.push(f('warning', 'Gap', x));
        });

        return {
          score: weighted([
            { w: 4, s: thin ? 22 : compounding ? 90 : 62 },
            { w: 2, s: band((p.differentiators || []).length, [[2, 88], [1, 70]], 50) },
            { w: 2, s: bandLow((p.gaps || []).length, [[1, 85], [2, 65], [3, 45]], 55) }
          ]),
          headline: thin ? 'Thin moat — commoditisation risk' : compounding ? 'Compounding data moat' : 'Execution-based differentiation',
          findings: findings,
          metrics: [
            m('Differentiators', String((p.differentiators || []).length)),
            m('Known gaps', String((p.gaps || []).length)),
            m('Moat type', thin ? 'Thin' : compounding ? 'Compounding' : 'Execution')
          ]
        };
      }
    },

    {
      id: 'capital',
      name: 'Capital & Runway',
      stage: 'Diligence',
      role: 'How long the cash lasts and whether the next round is reachable from here.',
      tasks: ['Computing runway', 'Projecting ARR at raise', 'Testing next-round readiness'],
      run: function (co, d) {
        var findings = [];
        var rw = d.runwayMonths;
        var status = global.SwishDerive.runwayStatus(rw);

        if (status === 'critical') {
          findings.push(f('critical', fmt.months(rw) + ' of runway',
            'Under six months. This is a financing emergency, not a planning problem — the decision window is now, and every week of delay costs leverage in the terms.'));
        } else if (status === 'serious') {
          findings.push(f('serious', fmt.months(rw) + ' of runway',
            'Under a year. A raise has to start now to close before cash gets tight enough to show in the terms.'));
        } else if (status === 'warning') {
          findings.push(f('warning', fmt.months(rw) + ' of runway', 'Enough to run a proper process, but the clock is real.'));
        } else {
          findings.push(f('good', fmt.months(rw) + ' of runway', 'Comfortable. They can raise from strength or not raise at all.'));
        }

        // Where does ARR land by the time they raise, at the current QoQ rate?
        var nr = co.nextRound || {};
        if (d.growthQoQ != null && rw != null) {
          var quarters = clamp(Math.floor(rw / 3), 0, 6);
          var projected = d.arr * Math.pow(1 + Math.max(d.growthQoQ, -0.2), quarters);
          findings.push(f('neutral', 'ARR at end of runway ≈ ' + fmt.money(projected),
            'Holding the current ' + fmt.pct(d.growthQoQ) + ' QoQ rate for ' + quarters + ' more quarters. That is the number the ' + (nr.target || 'next round') + ' gets priced on.'));

          if (nr.targetRaise) {
            var impliedMultipleNeeded = (nr.targetRaise * 4) / Math.max(projected, 1); // ~25% dilution
            if (impliedMultipleNeeded > 45) {
              findings.push(f('serious', 'Next round looks a stretch',
                'Raising ' + fmt.money(nr.targetRaise) + ' at ~25% dilution needs roughly a ' + Math.round(impliedMultipleNeeded) + 'x forward revenue multiple. That clears only in a hot category with a hot narrative.'));
            } else {
              findings.push(f('good', 'Next round is reachable',
                fmt.money(nr.targetRaise) + ' at ~25% dilution implies a ~' + Math.round(impliedMultipleNeeded) + 'x multiple on projected ARR — inside the normal band.'));
            }
          }
        }

        findings.push(f('neutral', 'Burning ' + fmt.money(co.burnMonthly) + '/mo',
          fmt.money(co.cash) + ' in the bank, ' + fmt.money(d.annualBurn) + ' annualised.'));

        return {
          score: weighted([
            { w: 5, s: band(rw, [[18, 92], [12, 74], [9, 55], [6, 35], [3, 15]], 50) },
            { w: 2, s: band(d.growthQoQ, [[0.25, 90], [0.15, 75], [0.05, 55]], 45) }
          ]),
          headline: fmt.months(rw) + ' runway · ' + fmt.money(co.burnMonthly) + '/mo burn',
          findings: findings,
          metrics: [
            m('Runway', fmt.months(rw)),
            m('Cash', fmt.money(co.cash)),
            m('Monthly burn', fmt.money(co.burnMonthly)),
            m('Next round', (co.nextRound || {}).target || '—')
          ],
          status: status
        };
      }
    },

    /* ===== Stage 3 — Judgment =================================== */
    {
      id: 'risk',
      name: 'Risk & Red Flags',
      stage: 'Judgment',
      role: 'Collects every disqualifying signal in one place and ranks it.',
      dependsOn: ['capital', 'customer', 'team', 'traction', 'product'],
      tasks: ['Aggregating upstream flags', 'Ranking by severity', 'Checking for correlated failure'],
      run: function (co, d, prior) {
        var flags = [];
        var rw = d.runwayMonths;

        if (rw != null && rw < 9) flags.push({ level: rw < 6 ? 'critical' : 'serious', t: 'Runway under ' + Math.round(rw) + ' months', x: 'Financing risk dominates every other consideration until it is solved.' });
        if (co.nrr < 1.0) flags.push({ level: 'critical', t: 'NRR below 100%', x: 'The revenue base is contracting.' });
        if (co.topCustomerRevenueShare >= 0.3) flags.push({ level: 'serious', t: 'Customer concentration at ' + fmt.pct(co.topCustomerRevenueShare), x: 'One churn event resets the company.' });
        if (co.logoChurnAnnual >= 0.2) flags.push({ level: 'serious', t: 'Logo churn at ' + fmt.pct(co.logoChurnAnnual), x: 'Retention is the fit signal, and it is failing.' });
        if (((co.team || {}).founders || []).length === 1) flags.push({ level: 'warning', t: 'Solo founder', x: 'Key-person risk and no internal counterweight.' });
        if (co.team && co.headcount && ((co.team.attritionLast12m || 0) / co.headcount) >= 0.15) flags.push({ level: 'serious', t: 'Attrition at ' + fmt.pct((co.team.attritionLast12m || 0) / co.headcount), x: 'Departures at this rate precede execution problems.' });
        if (d.burnMultiple == null || d.burnMultiple > 3) flags.push({ level: 'serious', t: 'Capital efficiency is poor', x: d.burnMultiple == null ? 'No net new ARR against a full year of burn.' : d.burnMultiple.toFixed(1) + 'x burn multiple.' });
        if (d.daysSinceUpdate > 90) flags.push({ level: 'warning', t: 'No founder update in ' + d.daysSinceUpdate + ' days', x: 'Reporting silence is itself a signal.' });
        if (co.cacPaybackMonths > 24) flags.push({ level: 'warning', t: 'CAC payback over 24 months', x: 'Sales spend does not recycle inside a fundable window.' });
        if (co.pipelineCoverage < 2) flags.push({ level: 'warning', t: 'Pipeline coverage below 2x', x: 'The next two quarters are already short.' });

        var order = { critical: 0, serious: 1, warning: 2 };
        flags.sort(function (a, b) { return order[a.level] - order[b.level]; });

        var crit = flags.filter(function (x) { return x.level === 'critical'; }).length;
        var ser = flags.filter(function (x) { return x.level === 'serious'; }).length;
        var warn = flags.filter(function (x) { return x.level === 'warning'; }).length;

        var findings = flags.map(function (x) { return f(x.level, x.t, x.x); });
        if (!flags.length) findings.push(f('good', 'No material red flags', 'Nothing in the record trips a disqualifying threshold. Keep watching the same four numbers next quarter.'));

        // Correlated failure is worse than the sum of its parts.
        var correlated = crit >= 1 && ser >= 1;
        if (correlated) {
          findings.unshift(f('critical', 'Failure modes are correlated',
            'More than one independent system is failing at once. These compound — a company with both a growth problem and a cash problem has months, not quarters, to fix either.'));
        }

        var score = clamp(100 - (crit * 26 + ser * 15 + warn * 7) - (correlated ? 8 : 0), 3, 100);
        return {
          score: score,
          headline: flags.length ? crit + ' critical · ' + ser + ' serious · ' + warn + ' watch' : 'No material red flags',
          findings: findings,
          metrics: [m('Critical', String(crit)), m('Serious', String(ser)), m('Watch', String(warn)), m('Risk score', String(score))]
        };
      }
    },

    {
      id: 'valuation',
      name: 'Valuation & Mark',
      stage: 'Judgment',
      role: 'Tests the carrying mark against revenue multiples and the entry price.',
      dependsOn: ['traction'],
      tasks: ['Computing revenue multiple', 'Benchmarking vs stage', 'Testing mark defensibility', 'Computing MOIC and IRR'],
      run: function (co, d) {
        var findings = [];
        var rm = d.revMultiple;
        var benchmark = EARLY[co.stage] ? 28 : 18;

        if (d.arr === 0) {
          findings.push(f('neutral', 'Pre-revenue mark', 'No ARR to price against; the mark rests entirely on the last round.'));
        } else if (rm > benchmark * 1.8) {
          findings.push(f('warning', Math.round(rm) + 'x revenue mark',
            'Against a ~' + benchmark + 'x norm for ' + co.stage + '. The mark is ahead of the fundamentals — defensible while growth is high, the first thing to be written down when it is not.'));
        } else if (rm < benchmark * 0.6) {
          findings.push(f('good', Math.round(rm) + 'x revenue mark',
            'Conservative against a ~' + benchmark + 'x norm for ' + co.stage + '. The carrying value has room underneath it.'));
        } else {
          findings.push(f('good', Math.round(rm) + 'x revenue mark', 'In line with the ~' + benchmark + 'x norm for ' + co.stage + '.'));
        }

        if (d.markStep >= 3) {
          findings.push(f('good', fmt.x(d.markStep) + ' up from entry',
            'Entry at ' + fmt.money(co.entryValuation) + ', now marked at ' + fmt.money(co.currentValuation) + '.'));
        } else if (d.markStep <= 1.01) {
          findings.push(f('warning', 'Flat to entry',
            'Marked at the entry price ' + fmt.months(d.holdingMonths) + ' in. Time is working against the IRR.'));
        }

        findings.push(f('neutral', fmt.x(d.moic) + ' MOIC on ' + fmt.money(d.invested),
          'Position worth ' + fmt.money(d.currentValue) + ' at ' + fmt.pct(co.ownership) + ' ownership' +
          (d.irr != null ? ', ~' + fmt.pct(d.irr) + ' IRR over ' + fmt.months(d.holdingMonths) + '.' : '.')));

        if (!co.proRataRights) {
          findings.push(f('warning', 'No pro-rata rights', 'Ownership only goes down from here regardless of how well it performs.'));
        }

        return {
          score: weighted([
            { w: 3, s: bandLow(rm / benchmark, [[0.7, 90], [1.1, 80], [1.8, 58], [3, 35]], 55) },
            { w: 3, s: band(d.moic, [[3, 95], [2, 84], [1.3, 70], [1, 52], [0.7, 30]], 50) }
          ]),
          headline: fmt.x(d.moic) + ' MOIC · ' + (d.arr ? Math.round(rm) + 'x revenue' : 'pre-revenue'),
          findings: findings,
          metrics: [
            m('MOIC', fmt.x(d.moic)),
            m('IRR', fmt.pct(d.irr)),
            m('Rev multiple', d.arr ? Math.round(rm) + 'x' : '—'),
            m('Ownership', fmt.pct(co.ownership))
          ]
        };
      }
    },

    {
      id: 'followon',
      name: 'Follow-on & Reserves',
      stage: 'Judgment',
      role: 'The actual capital decision — double down, take pro-rata, hold, or triage.',
      dependsOn: ['traction', 'risk', 'valuation', 'capital'],
      tasks: ['Weighting upstream verdicts', 'Testing pro-rata economics', 'Sizing the reserve', 'Setting the trigger conditions'],
      run: function (co, d, prior) {
        var traction = prior.traction ? prior.traction.score : 50;
        var risk = prior.risk ? prior.risk.score : 50;
        var val = prior.valuation ? prior.valuation.score : 50;
        var cap = prior.capital ? prior.capital.score : 50;
        var econ = prior.customer ? prior.customer.score : 50;

        var conviction = Math.round(traction * 0.3 + risk * 0.25 + econ * 0.2 + val * 0.15 + cap * 0.1);
        var findings = [];
        var action, reserve, level;

        if (!co.proRataRights) {
          action = 'No mechanism';
          reserve = 0;
          level = 'warning';
          findings.push(f('warning', 'No pro-rata rights held',
            'There is no instrument to act through. If we want more of this company it has to be negotiated into the next round or bought secondary — both need a conversation started now, not at the term sheet.'));
        } else if (conviction >= 74 && risk >= 60) {
          action = 'Double down';
          reserve = Math.round(d.invested * 1.5 / 50000) * 50000;
          level = 'good';
          findings.push(f('good', 'Take pro-rata and push for more',
            'Conviction of ' + conviction + '/100 with no dominating risk. This is where reserves earn their return — the expensive mistake in venture is under-writing the winner, not over-writing the loser.'));
        } else if (conviction >= 58) {
          action = 'Take pro-rata';
          reserve = Math.round(d.invested * 0.8 / 50000) * 50000;
          level = 'good';
          findings.push(f('good', 'Maintain ownership',
            'Conviction of ' + conviction + '/100. Enough to defend the position, not enough to concentrate into it. Revisit if the next two quarters accelerate.'));
        } else if (conviction >= 42) {
          action = 'Hold & watch';
          reserve = 0;
          level = 'warning';
          findings.push(f('warning', 'No new capital this round',
            'Conviction of ' + conviction + '/100 sits in the band where more money does not change the outcome. Keep the position, keep the information rights, spend the time instead of the cash.'));
        } else {
          action = 'Triage';
          reserve = 0;
          level = 'serious';
          findings.push(f('serious', 'Stop allocating time and capital',
            'Conviction of ' + conviction + '/100. The honest move is to be clear with the founder about what we will and will not do, so they can plan around it rather than around a maybe.'));
        }

        if (reserve > 0) {
          findings.push(f('neutral', 'Suggested reserve: ' + fmt.money(reserve),
            'Sized off ' + fmt.money(d.invested) + ' already deployed. Target close: ' + ((co.nextRound || {}).expectedWindow || 'next round') + '.'));
        }

        // Explicit trigger conditions — the thing that makes this a decision, not an opinion.
        var triggers = [];
        if (d.growthQoQ != null) triggers.push('QoQ growth holds above ' + fmt.pct(Math.max(d.growthQoQ * 0.8, 0.1)));
        if (co.nrr) triggers.push('NRR stays above ' + Math.round(Math.max(co.nrr - 0.05, 1) * 100) + '%');
        if (d.runwayMonths != null && d.runwayMonths < 12) triggers.push('a term sheet is signed before runway drops under 6 months');
        if (co.topCustomerRevenueShare >= 0.25) triggers.push('the top account renews');
        findings.push(f('neutral', 'Revisit this call if', triggers.join(' · ') + '.'));

        return {
          score: conviction,
          headline: action + (reserve ? ' · ' + fmt.money(reserve) + ' reserve' : ''),
          action: action,
          actionLevel: level,
          reserve: reserve,
          findings: findings,
          metrics: [
            m('Conviction', conviction + '/100'),
            m('Action', action),
            m('Reserve', reserve ? fmt.money(reserve) : '—'),
            m('Pro-rata', co.proRataRights ? 'Yes' : 'No')
          ]
        };
      }
    },

    /* ===== Stage 4 — Action ===================================== */
    {
      id: 'gtm',
      name: 'GTM & Intros',
      stage: 'Action',
      role: 'Where we can actually move the needle — intros, design partners, hires.',
      dependsOn: ['competition', 'team', 'customer'],
      tasks: ['Matching buyer profile to network', 'Ranking intro targets', 'Drafting the ask'],
      run: function (co, d, prior) {
        var findings = [];
        var buyer = /Cyber|Compliance/i.test(co.sector) ? 'CISO / Head of Security Engineering'
          : /Data|Devtools|Robotics/i.test(co.sector) ? 'VP Engineering / Head of Platform'
          : /Climate|Infra/i.test(co.sector) ? 'Head of Operations / COO'
          : 'Head of Operations / Line-of-business owner';

        findings.push(f('neutral', 'Buyer profile: ' + buyer,
          'Every intro should be aimed at this title. An intro one level below wastes the founder\'s quarter.'));

        var need = (co.pipelineCoverage || 0) < 2.5 ? 'pipeline' : co.customers < 12 ? 'design partners' : 'expansion references';
        if (need === 'pipeline') {
          findings.push(f('serious', 'The ask is pipeline, not brand',
            'Coverage at ' + co.pipelineCoverage + 'x. Five warm intros to ' + buyer + 's this month is worth more than anything else we can do for them.'));
        } else if (need === 'design partners') {
          findings.push(f('good', 'The ask is design partners',
            'At ' + co.customers + ' customers the priority is depth over volume — two more reference-grade logos beats ten pilots.'));
        } else {
          findings.push(f('good', 'The ask is references and hiring',
            co.customers + ' customers with ' + Math.round(co.nrr * 100) + '% NRR. The bottleneck is proof and people, not demand.'));
        }

        ((co.team || {}).keyHiresNeeded || []).forEach(function (role) {
          findings.push(f('neutral', 'Hiring ask: ' + role, 'Run this through the network before they pay an agency 25%.'));
        });

        var blurb = 'Quick one — ' + co.name + ' (' + co.oneLiner.replace(/\.$/, '') + ') is one of ours. ' +
          (d.growthYoY != null && d.growthYoY > 1 ? 'They are growing ' + fmt.pct(d.growthYoY) + ' YoY on ' + fmt.money(d.arr) + ' ARR with ' + co.customers + ' customers' : 'They are ' + fmt.money(d.arr) + ' ARR across ' + co.customers + ' customers') +
          ', and the thing that makes them different is ' + (((co.product || {}).differentiators || [''])[0] || (co.product || {}).moat || 'the approach').replace(/\.$/, '').toLowerCase() + '. ' +
          'Given what you own, I think this is a 20-minute conversation worth having. Should I put you two in touch?';
        findings.push(f('neutral', 'Draft intro blurb', blurb));

        return {
          score: weighted([
            { w: 2, s: band(co.pipelineCoverage, [[3.5, 88], [2.5, 72], [1.5, 50]], 50) },
            { w: 1, s: band(co.customers, [[30, 88], [15, 74], [8, 58]], 50) }
          ]),
          headline: 'Primary ask: ' + need,
          findings: findings,
          metrics: [m('Buyer', buyer.split(' /')[0]), m('Primary ask', need), m('Open roles', String(((co.team || {}).keyHiresNeeded || []).length))]
        };
      }
    },

    {
      id: 'memo',
      name: 'IC Memo',
      stage: 'Action',
      role: 'Synthesises every agent above into the memo and the one-line call.',
      dependsOn: ['ingest', 'market', 'competition', 'traction', 'unit-economics', 'customer', 'team', 'product', 'capital', 'risk', 'valuation', 'followon', 'gtm'],
      tasks: ['Collecting agent verdicts', 'Resolving disagreements', 'Ranking what matters', 'Writing the memo'],
      run: function (co, d, prior) {
        var W = {
          traction: 0.18, customer: 0.15, risk: 0.15, 'unit-economics': 0.12,
          capital: 0.1, team: 0.1, product: 0.08, valuation: 0.06, market: 0.04, competition: 0.02
        };
        var total = 0, sum = 0;
        Object.keys(W).forEach(function (k) {
          if (prior[k]) { sum += prior[k].score * W[k]; total += W[k]; }
        });
        var conviction = total ? Math.round(sum / total) : 50;

        // Pull the sharpest findings from every upstream agent.
        var all = [];
        Object.keys(prior).forEach(function (k) {
          // Ingest reports on the record, not the company — its findings are
          // data hygiene, and "record complete" is not a strength worth citing.
          if (k === 'memo' || k === 'ingest') return;
          (prior[k].findings || []).forEach(function (x) {
            all.push({ agent: prior[k].name || k, level: x.level, title: x.title, detail: x.detail });
          });
        });
        var rank = { critical: 0, serious: 1, good: 2, warning: 1.5, neutral: 3 };
        var strengths = all.filter(function (x) { return x.level === 'good'; }).slice(0, 4);
        var concerns = all.filter(function (x) { return x.level === 'critical' || x.level === 'serious'; })
          .sort(function (a, b) { return rank[a.level] - rank[b.level]; }).slice(0, 4);

        var fo = prior.followon || {};
        var verdictWord = conviction >= 75 ? 'a core position' : conviction >= 60 ? 'a solid hold'
          : conviction >= 45 ? 'a watch item' : 'a triage candidate';

        var memo = [];
        memo.push({
          h: 'The call',
          p: co.name + ' scores ' + conviction + '/100 across fourteen agents and reads as ' + verdictWord + '. ' +
            'The recommended capital action is **' + (fo.action || 'hold') + '**' +
            (fo.reserve ? ' with a ' + fmt.money(fo.reserve) + ' reserve against the ' + ((co.nextRound || {}).target || 'next round') + '.' : '.') +
            ' The position is ' + fmt.money(d.invested) + ' in, marked at ' + fmt.money(d.currentValue) + ' — ' + fmt.x(d.moic) + ' MOIC' +
            (d.irr != null ? ', ~' + fmt.pct(d.irr) + ' IRR.' : '.')
        });
        memo.push({
          h: 'Where they are',
          p: fmt.money(d.arr) + ' ARR across ' + co.customers + ' customers, ' +
            (d.growthYoY != null ? 'growing ' + fmt.pct(d.growthYoY) + ' YoY' : 'with limited history') +
            ' at ' + Math.round(co.nrr * 100) + '% NRR and ' + fmt.pct(co.grossMargin) + ' gross margin. ' +
            'Burning ' + fmt.money(co.burnMonthly) + ' a month against ' + fmt.money(co.cash) + ' of cash — ' + fmt.months(d.runwayMonths) + ' of runway. ' +
            (d.burnMultiple != null ? 'Capital efficiency sits at a ' + d.burnMultiple.toFixed(1) + 'x burn multiple.' : 'No net new ARR against the last twelve months of burn.')
        });
        if (strengths.length) {
          memo.push({ h: 'What is working', list: strengths.map(function (x) { return '**' + x.title + '** — ' + x.detail; }) });
        }
        if (concerns.length) {
          memo.push({ h: 'What would kill it', list: concerns.map(function (x) { return '**' + x.title + '** — ' + x.detail; }) });
        } else {
          memo.push({ h: 'What would kill it', p: 'Nothing in the current record trips a disqualifying threshold. The risk is drift, not failure — re-run this next quarter against the same four numbers.' });
        }
        memo.push({
          h: 'What we do next',
          list: [
            (fo.action || 'Hold') + (fo.reserve ? ' — reserve ' + fmt.money(fo.reserve) + ' for ' + ((co.nextRound || {}).expectedWindow || 'the next round') : ' — no new capital this round'),
            (prior.gtm ? 'GTM: ' + prior.gtm.headline.replace('Primary ask: ', 'lead with ') : 'GTM: no action'),
            ((co.team || {}).keyHiresNeeded || []).length ? 'Hiring: source ' + co.team.keyHiresNeeded.join(' and ') + ' through the network' : 'Hiring: no blocking roles',
            d.daysSinceUpdate > 60 ? 'Reporting: get the founder update current before the next IC' : 'Reporting: cadence is current'
          ]
        });

        return {
          score: conviction,
          headline: conviction + '/100 · ' + (fo.action || 'Hold'),
          conviction: conviction,
          memo: memo,
          findings: [],
          metrics: [
            m('Conviction', conviction + '/100'),
            m('Action', fo.action || 'Hold'),
            m('MOIC', fmt.x(d.moic)),
            m('Runway', fmt.months(d.runwayMonths))
          ]
        };
      }
    }
  ];

  var STAGES = ['Ingest', 'Diligence', 'Judgment', 'Action'];

  /* Run the whole factory for one company, stage by stage.
     onEvent(type, payload) drives the UI; returns the full result map. */
  function runFactory(co, d, onEvent, speed) {
    var results = {};
    var byStage = STAGES.map(function (s) {
      return { stage: s, agents: AGENTS.filter(function (a) { return a.stage === s; }) };
    });

    return byStage.reduce(function (chain, group) {
      return chain.then(function () {
        onEvent('stage:start', { stage: group.stage });
        return Promise.all(group.agents.map(function (agent) {
          return runAgent(agent, co, d, results, onEvent, speed);
        }));
      }).then(function () {
        onEvent('stage:done', { stage: group.stage });
      });
    }, Promise.resolve()).then(function () {
      onEvent('factory:done', { results: results });
      return results;
    });

    function runAgent(agent, co, d, results, onEvent, speed) {
      // Agents inside a stage start together but finish at different times —
      // that stagger is what makes the pipeline legible while it runs.
      var startDelay = Math.random() * 120 * speed;
      return wait(startDelay).then(function () {
        onEvent('agent:start', { id: agent.id });
        return agent.tasks.reduce(function (c, task, i) {
          return c.then(function () {
            return wait((110 + Math.random() * 190) * speed).then(function () {
              onEvent('agent:task', { id: agent.id, task: task, index: i, total: agent.tasks.length });
            });
          });
        }, Promise.resolve());
      }).then(function () {
        var out;
        try {
          out = agent.run(co, d, results);
        } catch (err) {
          out = { score: 50, headline: 'Agent failed', findings: [f('serious', 'Agent error', String(err && err.message || err))], metrics: [] };
        }
        out.id = agent.id;
        out.name = agent.name;
        out.stage = agent.stage;
        out.role = agent.role;
        results[agent.id] = out;
        onEvent('agent:done', { id: agent.id, result: out });
      });
    }
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  global.SwishAgents = { AGENTS: AGENTS, STAGES: STAGES, runFactory: runFactory };
})(window);
