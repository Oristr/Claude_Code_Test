/* Swish AI Investor Factory — derived metrics.
   Pure functions. Everything the agents reason about is computed here once,
   so an agent never re-derives a number a different way. */
(function (global) {
  'use strict';

  var TODAY = new Date('2026-08-14T00:00:00Z');

  function last(a) { return a[a.length - 1]; }
  function safeDiv(n, d) { return d === 0 || d == null ? null : n / d; }

  function derive(co) {
    var hist = co.arrHistory || [];
    var arr = hist.length ? last(hist).arr : 0;
    var arrPrevQ = hist.length > 1 ? hist[hist.length - 2].arr : 0;
    var arrYearAgo = hist.length > 4 ? hist[hist.length - 5].arr : 0;

    var invested = (co.checks || []).reduce(function (s, c) { return s + c.amount; }, 0);
    var currentValue = co.ownership * co.currentValuation;
    var netNewArr12m = arr - arrYearAgo;
    var annualBurn = co.burnMonthly * 12;
    var runwayMonths = safeDiv(co.cash, co.burnMonthly);

    // Burn multiple: net burn per dollar of net new ARR. Undefined when ARR shrank.
    var burnMultiple = netNewArr12m > 0 ? annualBurn / netNewArr12m : null;

    var growthYoY = arrYearAgo > 0 ? (arr - arrYearAgo) / arrYearAgo : null;
    var growthQoQ = arrPrevQ > 0 ? (arr - arrPrevQ) / arrPrevQ : null;

    // Rule of 40 on an early-stage cash basis: growth% + FCF margin%.
    var fcfMargin = arr > 0 ? -(annualBurn / arr) : null;
    var ruleOf40 = growthYoY != null && fcfMargin != null ? (growthYoY + fcfMargin) * 100 : null;

    var firstCheck = (co.checks || [])[0];
    var holdingMonths = firstCheck
      ? Math.round((TODAY - new Date(firstCheck.date)) / (1000 * 60 * 60 * 24 * 30.44))
      : 0;
    var moic = safeDiv(currentValue, invested);
    var years = holdingMonths / 12;
    var irr = moic != null && years > 0.25 ? Math.pow(moic, 1 / years) - 1 : null;

    var daysSinceUpdate = co.lastFounderUpdate
      ? Math.round((TODAY - new Date(co.lastFounderUpdate)) / (1000 * 60 * 60 * 24))
      : null;

    return {
      arr: arr,
      arrPrevQ: arrPrevQ,
      arrYearAgo: arrYearAgo,
      netNewArr12m: netNewArr12m,
      growthYoY: growthYoY,
      growthQoQ: growthQoQ,
      invested: invested,
      currentValue: currentValue,
      unrealisedGain: currentValue - invested,
      moic: moic,
      irr: irr,
      holdingMonths: holdingMonths,
      annualBurn: annualBurn,
      burnMultiple: burnMultiple,
      runwayMonths: runwayMonths,
      fcfMargin: fcfMargin,
      ruleOf40: ruleOf40,
      arrPerEmployee: safeDiv(arr, co.headcount),
      revMultiple: safeDiv(co.currentValuation, arr),
      entryRevMultiple: null,
      markStep: safeDiv(co.currentValuation, co.entryValuation),
      acv: safeDiv(arr, co.customers),
      daysSinceUpdate: daysSinceUpdate,
      quartersOfData: hist.length
    };
  }

  /* Runway is a state, not an identity — good / warning / serious / critical. */
  function runwayStatus(months) {
    if (months == null) return 'neutral';
    if (months >= 18) return 'good';
    if (months >= 12) return 'warning';
    if (months >= 6) return 'serious';
    return 'critical';
  }

  function portfolioRollup(companies) {
    var invested = 0, value = 0, arr = 0, burn = 0, cash = 0, headcount = 0;
    companies.forEach(function (co) {
      var d = co.d;
      invested += d.invested;
      value += d.currentValue;
      arr += d.arr;
      burn += co.burnMonthly;
      cash += co.cash;
      headcount += co.headcount;
    });

    // Portfolio ARR per quarter, summed across every company that reported it.
    var labels = [];
    companies.forEach(function (co) {
      (co.arrHistory || []).forEach(function (p) {
        if (labels.indexOf(p.q) === -1) labels.push(p.q);
      });
    });
    labels.sort();
    var series = labels.map(function (q) {
      var total = 0;
      companies.forEach(function (co) {
        var pt = (co.arrHistory || []).filter(function (p) { return p.q === q; })[0];
        if (pt) total += pt.arr;
      });
      return { q: q, arr: total };
    });

    var sectors = {};
    companies.forEach(function (co) {
      sectors[co.sector] = (sectors[co.sector] || 0) + co.d.invested;
    });

    return {
      companies: companies.length,
      invested: invested,
      value: value,
      tvpi: safeDiv(value, invested),
      unrealised: value - invested,
      arr: arr,
      monthlyBurn: burn,
      cash: cash,
      headcount: headcount,
      arrSeries: series,
      sectors: Object.keys(sectors).map(function (k) { return { sector: k, invested: sectors[k] }; })
        .sort(function (a, b) { return b.invested - a.invested; })
    };
  }

  global.SwishDerive = { derive: derive, runwayStatus: runwayStatus, portfolioRollup: portfolioRollup, TODAY: TODAY };
})(window);
