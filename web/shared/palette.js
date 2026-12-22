/* A command palette shared by the Master IDE and the calendar builder (motion option M6 in
 * .agents/ui-motion.yml). The page gives the items; this file draws, filters and runs them.
 *
 *   OrdoPalette.open({ items, placeholder, empty, foot, instant })   instant: no opening animation
 *     items: [{ kind, label, hint, run }] or a function returning them (called on each open,
 *            and may return a promise: the palette shows "Loading…" until it settles)
 *
 * Every word typed must match: the label as a subsequence (word starts and runs score higher),
 * the kind ("note", "feast") as a prefix, or the hint as plain text. Arrows, Enter, Esc; focus
 * returns where it was. A combobox and listbox for screen readers; no motion when reduced.
 */
(function () {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) };
  function score1(q, s) {
    s = String(s || '').toLowerCase(); var i = 0, sc = 0, run = 0, prev = -2;
    for (var k = 0; k < q.length; k++) {
      var j = s.indexOf(q[k], i); if (j < 0) return 0;
      run = j === prev + 1 ? run + 1 : 0; sc += 1 + run * 2 + (j === 0 || /[\s/._:(,-]/.test(s[j - 1]) ? 3 : 0);
      prev = j; i = j + 1;
    }
    return sc - s.length / 100;
  }
  var P = { el: null, q: null, list: null, items: [], hits: [], cur: 0, ret: null, opts: {} };
  function filter() {
    var q = P.q.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
    var sc = function (it) { var t = 0; for (var w = 0; w < words.length; w++) { var x = words[w]; var s = Math.max(score1(x, it.label), String(it.kind).toLowerCase().indexOf(x) === 0 ? 2 : 0, String(it.hint || '').toLowerCase().indexOf(x) >= 0 ? 1 : 0); if (!s) return 0; t += s } return t + (it.boost || 0) };
    P.hits = (words.length ? P.items.map(function (it) { return { it: it, s: sc(it) } }).filter(function (x) { return x.s > 0 }).sort(function (a, b) { return b.s - a.s })
      : P.items.filter(function (it) { return it.top }).map(function (it) { return { it: it } })).slice(0, 60).map(function (x) { return x.it });
    P.cur = 0; paint();
  }
  function paint() {
    P.list.innerHTML = P.hits.length ? P.hits.map(function (it, i) { return '<li role="option" id="op-o' + i + '" aria-selected="' + (i === P.cur) + '" data-i="' + i + '"><span class="op-k">' + esc(it.kind) + '</span><span class="op-l">' + esc(it.label) + '</span><span class="op-h">' + esc(it.hint || '') + '</span></li>' }).join('')
      : '<li class="op-none" role="option" aria-disabled="true">' + esc(P.loading ? 'Loading…' : P.failed ? 'Could not load the list. Close and try again.' : (P.opts.empty || 'Nothing matches.')) + '</li>';
    P.q.setAttribute('aria-activedescendant', P.hits.length ? 'op-o' + P.cur : '');
    var o = document.getElementById('op-o' + P.cur); if (o) o.scrollIntoView({ block: 'nearest' });
  }
  function build() {
    P.el = document.createElement('div'); P.el.className = 'op-wrap'; P.el.hidden = true;
    P.el.innerHTML = '<div class="op atl-glass atl-thick" role="dialog" aria-modal="true" aria-label="Go to"><input type="text" class="op-q" role="combobox" aria-expanded="true" aria-controls="op-list" aria-autocomplete="list" spellcheck="false" autocomplete="off"><ul class="op-list" id="op-list" role="listbox" aria-label="Results"></ul><p class="op-foot"><kbd>↑</kbd><kbd>↓</kbd> move · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close</p></div>';
    document.body.appendChild(P.el);
    P.q = P.el.querySelector('.op-q'); P.list = P.el.querySelector('.op-list');
    P.q.addEventListener('input', filter);
    P.q.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (P.hits.length) { P.cur = (P.cur + (e.key === 'ArrowDown' ? 1 : -1) + P.hits.length) % P.hits.length; paint() } }
      else if (e.key === 'Enter') { e.preventDefault(); run(P.cur) }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
      else if (e.key === 'Tab') e.preventDefault();
    });
    P.list.addEventListener('mousedown', function (e) { e.preventDefault() });
    P.list.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) run(+li.dataset.i) });
    P.el.addEventListener('mousedown', function (e) { if (e.target === P.el) close() });
  }
  function open(opts) {
    if (!P.el) build();
    P.opts = opts || {}; P.ret = document.activeElement;
    P.q.placeholder = P.opts.placeholder || 'Go to…';
    var f = P.el.querySelector('.op-foot'); f.innerHTML = '<kbd>↑</kbd><kbd>↓</kbd> move · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close' + (P.opts.foot ? ' · ' + esc(P.opts.foot) : '');
    P.el.hidden = false; P.q.value = ''; P.items = []; P.loading = true; P.failed = false; paint();
    // opened from the keyboard: no animation (a keyboard action is frequent and wants no wait)
    P.el.classList.toggle('instant', !!P.opts.instant);
    if (P.opts.instant) P.el.classList.add('on'); else requestAnimationFrame(function () { P.el.classList.add('on') });
    P.q.focus();
    var gen = P.gen = (P.gen || 0) + 1;   // a slow load that settles after a reopen must not overwrite the newer list
    Promise.resolve().then(function () { return typeof P.opts.items === 'function' ? P.opts.items() : P.opts.items })
      .then(function (items) { if (gen !== P.gen) return; P.items = items || []; P.loading = false; filter() },
            function () { if (gen !== P.gen) return; P.items = []; P.loading = false; P.failed = true; filter() });
  }
  function close() { if (!P.el || P.el.hidden) return; P.el.classList.remove('on'); P.el.hidden = true; if (P.ret && P.ret.focus) P.ret.focus({ preventScroll: true }) }
  function run(i) { var it = P.hits[i]; if (!it) return; P.ret = null; close(); it.run() }
  window.OrdoPalette = { open: open, close: close, isOpen: function () { return !!P.el && !P.el.hidden } };
})();
