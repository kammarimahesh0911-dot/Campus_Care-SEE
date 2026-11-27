/*
 * CampusCare motion layer (low-code).
 * You never write animation code. You do one of two things:
 *   1. Edit the MOTION table below: "which elements" -> "which effect".
 *   2. Or tag any element in HTML:  <div data-anim="fade-up" data-delay="200">
 * Effects: fade-up, fade-down, slide-left, slide-right, zoom-in, fade
 * Special rules: count (numbers count up), bars (progress bars fill), charts (SVG draws).
 * Load this file AFTER script.js so it sees the rows script.js builds.
 */
(function () {
  'use strict';

  var MOTION = [
    // selector                         effect        stagger(ms)
    ['.main > .topline',                'fade-down',   0],
    ['.stat',                           'fade-up',     70],
    ['.main .row-item, .main tbody tr', 'fade-up',     35],   // list rows, first screenful
    ['.team-card, .rule-row',           'fade-up',     60],
    ['.timeline li',                    'fade-up',     60],
    ['.form-card',                      'zoom-in',      0],
    ['.split-art > *',                  'fade-up',     90]
  ];
  var COUNT_UP = '.stat .num';       // numbers that count up
  var FILL_BARS = '.bar > span';     // bars that grow from 0
  var DRAW_CHARTS = 'svg[role="img"]'; // lines draw, columns grow, dots fade in
  var MAX_DELAY = 420;               // stagger never makes anyone wait longer than this

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) { return; } // leave the page completely static
  document.documentElement.classList.add('js-motion');

  var all = function (s, p) { return Array.prototype.slice.call((p || document).querySelectorAll(s)); };
  var watched = [];
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) { return; }
      io.unobserve(e.target);
      e.target._reveal();
    });
  }, { threshold: 0.12 }) : null;

  // Register an element: `reveal` runs once when it scrolls into view.
  function onView(el, reveal) {
    el._reveal = reveal;
    if (io) { io.observe(el); } else { reveal(); }
  }

  function addReveal(el, effect, delay) {
    if (el.classList.contains('anim')) { return; }
    el.classList.add('anim', 'anim-' + effect);
    el.style.setProperty('--d', Math.min(delay, MAX_DELAY) + 'ms');
    onView(el, function () { el.classList.add('in'); });
  }

  // 1. Reveal effects from the table. Stagger counts siblings that share a parent.
  MOTION.forEach(function (rule) {
    var seen = new Map();
    all(rule[0]).forEach(function (el) {
      var n = seen.get(el.parentNode) || 0;
      seen.set(el.parentNode, n + 1);
      addReveal(el, rule[1], n * rule[2]);
    });
  });

  // 2. Reveal effects typed straight into the HTML.
  all('[data-anim]').forEach(function (el) {
    el.classList.remove('anim');
    addReveal(el, el.getAttribute('data-anim'), parseInt(el.getAttribute('data-delay') || '0', 10));
  });

  // 3. Numbers count up ("86%", "2.8 days", "128").
  all(COUNT_UP).forEach(function (el) {
    var m = /^(\d+(?:\.\d+)?)(.*)$/.exec(el.textContent.trim());
    if (!m) { return; }
    var target = parseFloat(m[1]), suffix = m[2], decimals = (m[1].split('.')[1] || '').length;
    el.textContent = (0).toFixed(decimals) + suffix;
    onView(el, function () {
      var start = performance.now(), dur = 900;
      (function tick(now) {
        var t = Math.min((now - start) / dur, 1), eased = 1 - Math.pow(1 - t, 3);
        el.textContent = (target * eased).toFixed(decimals) + suffix;
        if (t < 1) { requestAnimationFrame(tick); }
      })(start);
    });
  });

  // 4. Bars fill from zero to the width already in the HTML.
  all(FILL_BARS).forEach(function (bar, i) {
    var w = bar.style.width;
    if (!w) { return; }
    bar.style.width = '0';
    bar.style.setProperty('--d', Math.min(i * 70, MAX_DELAY) + 'ms');
    onView(bar, function () { bar.style.width = w; });
  });

  // 5. SVG charts: lines draw themselves, columns grow, points and labels fade in.
  all(DRAW_CHARTS).forEach(function (svg) {
    all('polyline', svg).forEach(function (line) {
      var len = line.getTotalLength ? line.getTotalLength() : 0;
      if (!len) { return; }
      line.classList.add('draw');
      line.style.strokeDasharray = len;
      line.style.strokeDashoffset = len;
      onView(line, function () { line.style.strokeDashoffset = 0; });
    });
    all('g rect', svg).forEach(function (r, i) {
      r.classList.add('grow');
      r.style.setProperty('--d', i * 60 + 'ms');
      onView(r, function () { r.classList.add('in'); });
    });
    all('circle[r="3"], circle[r="3.5"], text', svg).forEach(function (p, i) {
      p.classList.add('pop');
      p.style.setProperty('--d', 500 + (i % 14) * 50 + 'ms');
      onView(p, function () { p.classList.add('in'); });
    });
  });
})();
