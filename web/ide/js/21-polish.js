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
    const fix = root => root.querySelectorAll && root.querySelectorAll('.scroll:not([tabindex])').forEach(el => { el.tabIndex = 0; el.setAttribute('role', 'region'); if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', 'Scrollable table') });
    fix(document); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches('.scroll')) fix(n.parentElement); fix(n) } }))).observe(document.body, { childList: true, subtree: true });
  })();
