/* The Atelier layer (DESIGN.md: Elevation & Depth, Motion). Shared by every page.
   - mounts the IHS sunburst guilloché behind the page (static; it never moves)
   - a pointer highlight on glass surfaces (.atl-glass)
   - Atelier.unveil(el) / Atelier.veil(el): the toolkit reveal and its reverse
   - Atelier.sand(el, update): a view change through a fine sand dissolve
   Everything respects prefers-reduced-motion; nothing here prints. */
(function () {
  'use strict';
  var EASE = 'cubic-bezier(.22,1,.36,1)';
  var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches };
  var reduced = function () { return mq('(prefers-reduced-motion: reduce)') };

  /* ---------- 1. The engraving ---------- */
  var C = 500, TAU = Math.PI * 2;
  function polar(rf, n, close) {   // a closed polar curve r(θ), n points, as path data
    var d = '';
    for (var i = 0; i <= n; i++) {
      var t = i / n * TAU, r = rf(t);
      d += (i ? 'L' : 'M') + (C + r * Math.cos(t)).toFixed(1) + ' ' + (C + r * Math.sin(t)).toFixed(1);
    }
    return d + (close === false ? '' : 'Z');
  }
  function band(R, A, k, copies, n, A2, k2) {   // phase-shifted waves woven into a guilloché band
    var out = [];
    for (var j = 0; j < copies; j++) {
      var ph = j / copies * TAU / k;
      out.push(polar(function (t) { return R + A * Math.sin(k * (t + ph)) + (A2 || 0) * Math.sin((k2 || 0) * (t - ph)) }, n));
    }
    return out.join('');
  }
  function rays(count, r0, r1, wiggle, waves) {   // the sunburst: alternate straight and flame-like wavy rays
    var d = '';
    for (var i = 0; i < count; i++) {
      var a = i / count * TAU, long = i % 2 === 0, end = long ? r1 : r0 + (r1 - r0) * .72;
      if (long) {
        for (var s = 0; s <= 24; s++) {
          var r = r0 + (end - r0) * s / 24, off = wiggle * Math.sin(s / 24 * waves * Math.PI) * (1 - s / 24 * .5) / r;
          d += (s ? 'L' : 'M') + (C + r * Math.cos(a + off)).toFixed(1) + ' ' + (C + r * Math.sin(a + off)).toFixed(1);
        }
      } else {
        d += 'M' + (C + r0 * Math.cos(a)).toFixed(1) + ' ' + (C + r0 * Math.sin(a)).toFixed(1) + 'L' + (C + end * Math.cos(a)).toFixed(1) + ' ' + (C + end * Math.sin(a)).toFixed(1);
      }
    }
    return d;
  }
  function engravingSVG() {
    var ring = function (r, w) { return '<circle cx="500" cy="500" r="' + r + '" stroke-width="' + (w || .7) + '"/>' };
    return '<svg viewBox="0 0 1000 1000" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">'
      + '<g fill="none" stroke="currentColor" stroke-linejoin="round">'
      // outer edge: scalloped border and a double rule
      + '<path stroke-width=".7" d="' + polar(function (t) { return 488 + 5 * Math.sin(120 * t) }, 960) + '"/>'
      + ring(478, .9) + ring(473, .5)
      // outer guilloché band
      + '<path stroke-width=".55" d="' + band(438, 26, 30, 12, 420, 5, 90) + '"/>'
      + ring(405, .9) + ring(400, .5)
      // the sunburst between the bands
      + '<path stroke-width=".7" d="' + rays(72, 312, 396, 9, 3) + '"/>'
      + ring(306, .9)
      // middle band
      + '<path stroke-width=".55" d="' + band(272, 22, 18, 10, 320, 4, 54) + '"/>'
      + ring(240, .9) + ring(236, .5)
      // inner rays and rosette
      + '<path stroke-width=".6" d="' + rays(48, 158, 232, 5, 2) + '"/>'
      + ring(154, .9) + ring(150, .5)
      + '<path stroke-width=".5" d="' + band(122, 16, 12, 8, 220, 3, 36) + '"/>'
      + ring(98, .9)
      + '</g>'
      // the IHS, its cross and the three nails, as on the IDE's title page
      // engraved in outline, like the rest of the plate: the core must not outweigh the line work
      + '<g class="rub" fill="none" stroke="currentColor" opacity=".75"><path d="M500 384v30M487 397h26" stroke-width="2.2" stroke-linecap="square"/>'
      + '<text x="500" y="522" text-anchor="middle" font-family="EB Garamond, Garamond, Georgia, serif" font-weight="600" font-size="60" letter-spacing="3" stroke-width=".9">IHS</text></g>'
      + '<g fill="none" stroke="currentColor" stroke-width=".8"><path d="M478 540l7 25 3.5-1-4-24z"/><path d="M498 540v27h4v-27z"/><path d="M522 540l-7 25-3.5-1 4-24z"/></g>'
      + '</svg>';
  }
  function mountEngraving() {
    if (document.querySelector('.atl-engraving')) return;
    var d = document.createElement('div'); d.className = 'atl-engraving'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = engravingSVG();
    document.body.insertBefore(d, document.body.firstChild);
  }

  /* ---------- 2. Pointer highlight on glass ---------- */
  var lit = null, raf = 0, last = null;
  function onMove(ev) {
    if (ev.pointerType && ev.pointerType !== 'mouse') return;
    last = ev; if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0; var e = last, g = e.target && e.target.closest ? e.target.closest('.atl-glass') : null;
      if (lit && lit !== g) lit.classList.remove('atl-lit');
      lit = g; if (!g) return;
      var r = g.getBoundingClientRect();
      g.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
      g.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
      g.classList.add('atl-lit');
    });
  }

  /* ---------- 3. Unveil and veil (the toolkit) ---------- */
  function radius(el) { var r = getComputedStyle(el).borderTopLeftRadius; return r && r !== '0px' ? ' round ' + r : '' }
  function stop(el) { (el.__atl || []).forEach(function (a) { a.cancel() }); el.__atl = [] }
  function unveil(el, opts) {
    opts = opts || {};
    if (!el || !el.animate) return Promise.resolve();
    stop(el);
    if (opts.instant || reduced()) return Promise.resolve();
    var rr = radius(el), blur = getComputedStyle(el).backdropFilter;
    var veil = el.animate([
      { clipPath: 'inset(0 0 100% 0' + rr + ')', backdropFilter: 'blur(0px) saturate(1)' },
      { clipPath: 'inset(0 0 0 0' + rr + ')', backdropFilter: blur && blur !== 'none' ? blur : 'blur(0px) saturate(1)' }
    ], { duration: opts.duration || 420, easing: EASE });
    var anims = [veil];
    var items = opts.items ? [].slice.call(el.querySelectorAll(opts.items), 0, 14) : [];
    items.forEach(function (it, i) {
      anims.push(it.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }],
        { duration: 300, delay: 60 + i * 30, easing: EASE, fill: 'backwards' }));
    });
    el.__atl = anims;
    return veil.finished.then(function () { el.__atl = [] }, function () {});
  }
  function veil(el, opts) {
    opts = opts || {};
    if (!el || !el.animate) return Promise.resolve();
    stop(el);
    if (opts.instant || reduced()) return Promise.resolve();
    var a = el.animate([{ clipPath: 'inset(0 0 0 0' + radius(el) + ')', opacity: 1 }, { clipPath: 'inset(0 0 100% 0' + radius(el) + ')', opacity: .6 }],
      { duration: 200, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    el.__atl = [a];
    return a.finished.then(function () { a.cancel(); el.__atl = [] }, function () {});
  }

  /* ---------- 4. Sand dissolve ---------- */
  var SAND_READY = false, STEPS = 9, CELL = 2, SIZE = 160;
  function buildSand() {
    if (SAND_READY) return true;
    try {
      var cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
      var cx = cv.getContext('2d'), n = SIZE / CELL, noise = new Float32Array(n * n);
      // sand: random grains, lightly clumped by averaging with a coarser field
      var coarse = []; for (var c = 0; c < 400; c++) coarse.push(Math.random());
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) noise[y * n + x] = .72 * Math.random() + .28 * coarse[((y >> 3) % 20) * 20 + ((x >> 3) % 20)];
      var frame = function (t, inv) {
        cx.clearRect(0, 0, SIZE, SIZE); cx.fillStyle = '#000';
        for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) { var on = noise[y * n + x] < t; if (inv ? !on : on) cx.fillRect(x * CELL, y * CELL, CELL, CELL) }
        return 'url(' + cv.toDataURL('image/png') + ')';
      };
      var kin = '', kout = '';
      for (var k = 0; k <= STEPS; k++) {
        var p = (k / STEPS * 100).toFixed(2) + '%', t = k / STEPS;
        var mi = k === STEPS ? 'linear-gradient(#000,#000)' : frame(t, false), mo = k === STEPS ? 'linear-gradient(transparent,transparent)' : frame(t, true);
        kin += p + '{-webkit-mask-image:' + mi + ';mask-image:' + mi + '}';
        kout += p + '{-webkit-mask-image:' + mo + ';mask-image:' + mo + '}';   // exact complement of the incoming grains: the paper never shows a gap
      }
      var css = '@keyframes atl-sand-in{' + kin + '}@keyframes atl-sand-out{' + kout + '}'
        + '::view-transition-new(atl-sand){animation:atl-sand-in 460ms linear both;-webkit-mask-size:' + SIZE + 'px;mask-size:' + SIZE + 'px}'
        + '::view-transition-old(atl-sand){animation:atl-sand-out 460ms linear both;-webkit-mask-size:' + SIZE + 'px;mask-size:' + SIZE + 'px}'
        + '.atl-sand-in{animation:atl-sand-in 460ms linear both;-webkit-mask-size:' + SIZE + 'px;mask-size:' + SIZE + 'px}'
        + '@media (prefers-reduced-motion: reduce){::view-transition-new(atl-sand),::view-transition-old(atl-sand),.atl-sand-in{animation:none!important}}';
      var st = document.getElementById('atl-sand-css') || document.createElement('style');
      st.id = 'atl-sand-css'; st.textContent = css; document.head.appendChild(st);
      SAND_READY = true;
    } catch (e) { SAND_READY = false }
    return SAND_READY;
  }
  var busy = null;
  function sand(el, update, opts) {
    opts = opts || {};
    var named = el;   // opts.after(): the element that holds the new view, when it is not el (IDE tabs)
    var run = function () { return Promise.resolve(update()).then(function () {
      if (opts.after && named === el && el.style.viewTransitionName) { var n = opts.after(); if (n && n !== el) { el.style.viewTransitionName = ''; n.style.viewTransitionName = 'atl-sand'; named = n } }
    }) };
    if (!el || opts.instant) return run();
    if (reduced()) return run().then(function () { el.animate && el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' }) });
    if (!buildSand()) return run();
    if (document.startViewTransition) {
      if (busy) { try { busy.skipTransition() } catch (e) {} }
      el.style.viewTransitionName = 'atl-sand';
      var vt = document.startViewTransition(run); busy = vt;
      var done = function () { el.style.viewTransitionName = ''; named.style.viewTransitionName = ''; if (busy === vt) busy = null };
      return vt.updateCallbackDone.then(function () { vt.finished.then(done, done) }, function () { done() });
    }
    return run().then(function () {
      if (opts.after) el = opts.after() || el;
      el.classList.remove('atl-sand-in'); void el.offsetWidth; el.classList.add('atl-sand-in');
      setTimeout(function () { el.classList.remove('atl-sand-in') }, 520);
    });
  }

  function init() {
    mountEngraving();
    if (mq('(hover: hover)')) document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', function () { if (lit) { lit.classList.remove('atl-lit'); lit = null } });
    // tools marked data-atl-unveil are revealed on first paint
    [].forEach.call(document.querySelectorAll('[data-atl-unveil]'), function (el) { unveil(el, { items: el.getAttribute('data-atl-unveil') || null }) });
    (window.requestIdleCallback || setTimeout)(buildSand);
  }
  window.Atelier = { unveil: unveil, veil: veil, sand: sand, reduced: reduced, engravingSVG: engravingSVG };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
