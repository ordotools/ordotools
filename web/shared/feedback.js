/* Feedback for controls, shared by the IDE and the builder. No dependencies. */
(() => {
  'use strict';
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.22,1,.36,1)';
  let pressed = null, viaPointer = false;
  document.addEventListener('pointerdown', () => { viaPointer = true }, true);
  document.addEventListener('keydown', () => { viaPointer = false }, true);
  document.addEventListener('click', e => { pressed = e.target.closest && e.target.closest('button, a.btn') }, true);

  /* A finished action (a copy, a save) ticks in the button that asked for it. The toast still says it in words. */
  function done(btn = pressed) {
    if (!btn || !btn.isConnected || btn.querySelector('.fb-tick')) return;
    const t = document.createElement('span'); t.className = 'fb-tick'; t.setAttribute('aria-hidden', 'true');
    t.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>';
    btn.classList.add('fb-done'); btn.append(t);
    if (!calm()) t.animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: EASE });
    setTimeout(() => { const end = () => { t.remove(); btn.classList.remove('fb-done') }; if (calm()) end(); else t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.then(end, end) }, 1100);
  }

  /* The chosen tab's underline slides over from the one before. Tabs keep their own border as the mark; this
     only animates the change, so without it, or from the keyboard, the mark simply appears. */
  function ink(list) {
    if (!list) return;
    const rect = () => { const s = list.querySelector('[role="tab"][aria-selected="true"]'); return s && s.offsetParent ? { s, r: s.getBoundingClientRect() } : null };
    let was = rect(), queued = false;
    new MutationObserver(() => {
      if (queued) return; queued = true;
      queueMicrotask(() => {
        queued = false; const now = rect(), old = was; was = now;
        if (!now || !old || calm() || !viaPointer || (old.s === now.s) || Math.abs(old.r.left - now.r.left) < 1 || Math.abs(old.r.top - now.r.top) > 4) return;
        const bar = document.createElement('i'); bar.className = 'fb-bar'; bar.setAttribute('aria-hidden', 'true');
        now.s.classList.add('fb-ink'); now.s.append(bar);
        const keep = now.s.style.borderBottomColor; now.s.style.borderBottomColor = 'transparent';
        const end = () => { bar.remove(); now.s.classList.remove('fb-ink'); now.s.style.borderBottomColor = keep };
        bar.animate([{ transform: `translateX(${old.r.left - now.r.left}px) scaleX(${old.r.width / now.r.width})` }, { transform: 'none' }], { duration: 200, easing: EASE }).finished.then(end, end);
      });
    }).observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected'] });
  }
  window.Feedback = { done, ink };
})();
