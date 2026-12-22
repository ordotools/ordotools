  /* One <main> landmark holds the tab panels (axe landmark-one-main, region); display:contents keeps the layout. */
  (() => {
    const panels = [...document.querySelectorAll('body > [role="tabpanel"]')]; if (!panels.length || document.querySelector('main')) return;
    const m = document.createElement('main'); m.id = 'main'; m.className = 'panels'; panels[0].before(m); panels.forEach(p => m.appendChild(p));
  })();

  /* The title page folds to a strip after the first visit (review I4); the toggle opens it again. */
  (() => {
    const tp = document.querySelector('#panel-overview header.tp'); if (!tp) return;
    let seen = false; try { seen = localStorage.getItem('ordo.titleSeen') === '1'; localStorage.setItem('ordo.titleSeen', '1') } catch (e) {}
    let folded = seen; try { const f = localStorage.getItem('ordo.titleFolded'); if (f !== null) folded = f === '1' } catch (e) {}
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tp-fold';
    const paint = () => { tp.classList.toggle('folded', folded); b.textContent = folded ? 'About this map' : 'Fold the introduction'; b.setAttribute('aria-expanded', String(!folded)) };
    b.addEventListener('click', () => { folded = !folded; try { localStorage.setItem('ordo.titleFolded', folded ? '1' : '0') } catch (e) {} paint() });
    tp.appendChild(b); paint();
  })();

  /* A region that scrolls sideways must be reachable from the keyboard: give every .scroll a
     tab stop and a name, including the copies the documentation builds later. */
  (() => {
    // each scroll region is named after the heading of its section, and kept unique (axe landmark-unique)
    const regionName = el => { const sec = el.closest('section, details, .card'); const h = sec && sec.querySelector('h2, h3, summary'); let n = (h ? h.textContent.trim().replace(/\s+/g, ' ').slice(0, 60) : '') || 'Scrollable table', k = n, i = 2;
      while (document.querySelector('[role="region"][aria-label="' + CSS.escape(k) + '"]')) k = n + ' (' + (i++) + ')'; return k };
    const fix = root => root.querySelectorAll && root.querySelectorAll('.scroll:not([tabindex])').forEach(el => { el.tabIndex = 0; el.setAttribute('role', 'region'); if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', regionName(el)) });
    fix(document); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches('.scroll')) fix(n.parentElement); fix(n) } }))).observe(document.body, { childList: true, subtree: true });
  })();

  /* Deep links from the other pages: #open=<path>[:line], #sym=<path>:<qualified name>, #ordo=<YYYY-MM-DD> */
  (() => {
    const go = () => {
      const h = decodeURIComponent(location.hash.slice(1)), m = h.match(/^(open|sym|ordo)=(.+)$/); if (!m) return;
      if (m[1] === 'open') { const [p, l] = m[2].split(/:(?=\d+$)/); openFile(p, l ? { line: +l } : {}) }
      else if (m[1] === 'sym') { const i = m[2].lastIndexOf('.py:'), p = m[2].slice(0, i + 3), q = m[2].slice(i + 4), s = SYMS.find(x => x.p === p && x.q === q); if (s) openFile(p, { line: s.s }); else openFile(p) }
      else { const [y, mo, d] = m[2].split('-').map(Number); if (!y) return; showCheck(); ckPick('ordo'); odShow(new Date(y, mo - 1, d)); const until = Date.now() + 60000; const open = () => { if (OD.shown && OD.shown.map && OD.shown.map[m[2]]) odOpenDay(m[2]); else if (Date.now() < until) setTimeout(open, 400) }; setTimeout(open, 300) }
    };
    window.addEventListener('hashchange', go); setTimeout(go, 0);
  })();

  /* Atelier (DESIGN.md, Motion): a view tab chosen with the pointer changes through a sand dissolve;
     from the keyboard it changes at once. The click is held, then replayed inside the transition. */
  (() => {
    if (!window.Atelier) return;
    let viaPointer = false;
    document.addEventListener('pointerdown', () => { viaPointer = true }, true);
    document.addEventListener('keydown', () => { viaPointer = false }, true);
    const shown = () => document.querySelector('main.panels > [role="tabpanel"]:not([hidden])');
    const strip = document.querySelector('.topbar');
    strip && strip.addEventListener('click', ev => {
      if (!ev.isTrusted || !viaPointer || Atelier.reduced()) return;
      const t = ev.target.closest('[role="tab"]'); if (!t || ev.target.closest('.x') || t.getAttribute('aria-selected') === 'true') return;
      const from = shown(); if (!from) return;
      ev.stopImmediatePropagation(); ev.preventDefault();
      Atelier.sand(from, () => { t.click() }, { after: shown });
    }, true);
  })();
