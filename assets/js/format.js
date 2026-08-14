/* Swish AI Investor Factory — number formatting.
   Loaded before agents.js: the agents write their prose through these. */
(function (global) {
  'use strict';

  var DASH = '—';

  function money(n) {
    if (n == null || !isFinite(n)) return DASH;
    var neg = n < 0;
    var v = Math.abs(n), s;
    if (v >= 1e9) s = '$' + trim(v / 1e9) + 'B';
    else if (v >= 1e6) s = '$' + trim(v / 1e6) + 'M';
    else if (v >= 1e3) s = '$' + trim(v / 1e3) + 'K';
    else s = '$' + Math.round(v);
    return (neg ? '-' : '') + s;
  }

  function trim(v) {
    var s = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(1);
    return s.replace(/\.0$/, '');
  }

  function pct(n, plus) {
    if (n == null || !isFinite(n)) return DASH;
    var v = n * 100;
    var s = Math.abs(v) < 20 ? trim1(v) : String(Math.round(v));
    return (plus && v > 0 ? '+' : '') + s + '%';
  }
  function trim1(v) { return v.toFixed(1).replace(/\.0$/, ''); }

  function x(n) {
    if (n == null || !isFinite(n)) return DASH;
    return (n >= 10 ? n.toFixed(0) : n.toFixed(1)) + 'x';
  }

  function months(n) {
    if (n == null || !isFinite(n)) return DASH;
    return Math.round(n) + ' mo';
  }

  function num(n) {
    if (n == null || !isFinite(n)) return DASH;
    return Math.round(n).toLocaleString('en-US');
  }

  global.SwishFormat = { money: money, pct: pct, x: x, months: months, num: num, DASH: DASH };
})(window);
