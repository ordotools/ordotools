  /* ===================== command palette (Ctrl/Cmd+K), keys sheet, name control =====================
     Review I1, I7, I8; motion option M6 from .agents/ui-motion.yml.
     One search over everything the page already indexes: files (FILES), functions and classes
     (SYMS), the notes on code (FILES[].n), glossary terms (GL.entries()) and the page's own
     commands. Enter opens the result; Esc closes and returns focus to where it was. */
  const CP = { el: null, q: null, list: null, items: [], hits: [], cur: 0, ret: null };
  function cpCommands() {
    const c = (label, hint, run) => ({ kind: 'Command', label, hint, run });
    return [
      c('Structure', 'The architecture map', () => showOverview()),
      c('Reference', 'Build steps, occurrence table, data model', () => showRef()),
      c('Check', 'Pre-push check and the in-browser Ordo', () => showCheck()),
      c('PDF', 'The documentation as a document and a PDF', () => showPdf()),
      c('Glossary', 'Statuses and designations', () => showGloss()),
      c('History', 'Every change, newest first', () => showHist()),
      c('Sync with GitHub', 'Fetch master and refresh the page', () => { showHist(); ghSync() }),
      c('Push to GitHub', 'Send the applied drafts', () => $('pu-top').click()),
      c('Keyboard shortcuts', 'All keys of this page', () => cpKeys()),
      c('Change my name', 'The name your edits are saved under', () => cpName()),
      c('Open the calendar builder', 'Seminary Calendar Builder', () => { location.href = '../builder/' }),
      c('Open the dashboard', 'Project Dashboard', () => { location.href = '../dashboard/' }),
    ];
  }
  function cpIndex() {
    const out = cpCommands();
    for (const f of FILES) {
      out.push({ kind: 'File', label: f.p, hint: (f.role || '').replace(/<[^>]+>/g, ''), run: () => openFile(f.p) });
      for (const n of f.n || []) out.push({ kind: 'Note', label: (n.t || '').replace(/<[^>]+>/g, ''), hint: `${f.p}:${n.s}`, run: () => openFile(f.p, { line: n.s }) });
    }
    for (const s of SYMS) if (s.k !== 'module') out.push({ kind: s.k === 'class' ? 'Class' : 'Function', label: s.q, hint: `${s.p}:${s.s}`, run: () => openFile(s.p, { line: s.s }) });
    try { for (const g of GL.entries()) out.push({ kind: 'Glossary', label: g.term || g.name || g.id, hint: (g.def || g.text || '').replace(/<[^>]+>/g, '').slice(0, 90), run: () => openGloss(g.id) }) } catch (e) {}
    return out;
  }
  // subsequence match: consecutive letters and word starts score higher; shorter labels win ties
  function cpScore(q, s) {
    if (!q) return 1;
    s = s.toLowerCase(); let i = 0, score = 0, run = 0, prev = -2;
    for (const ch of q) {
      const j = s.indexOf(ch, i); if (j < 0) return 0;
      run = j === prev + 1 ? run + 1 : 0; score += 1 + run * 2 + (j === 0 || /[\s/._:(-]/.test(s[j - 1]) ? 3 : 0);
      prev = j; i = j + 1;
    }
    return score - s.length / 100;
  }
  const CP_KIND_ORDER = { Command: 0, File: 1, Function: 2, Class: 2, Glossary: 3, Note: 4 };
  function cpFilter() {
    const q = CP.q.value.trim().toLowerCase();
    // every word must match: the label as a subsequence, the kind ("note", "glossary") or the hint as plain text
    const words = q.split(/\s+/).filter(Boolean);
    const score = it => { let t = 0; for (const w of words) { const s = Math.max(cpScore(w, it.label), it.kind.toLowerCase().startsWith(w) ? 2 : 0, (it.hint || '').toLowerCase().includes(w) ? 1 : 0); if (!s) return 0; t += s } return t };
    CP.hits = (q ? CP.items.map(it => ({ it, s: score(it) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s)
      : CP.items.filter(it => it.kind === 'Command').map(it => ({ it, s: 1 })).sort((a, b) => CP_KIND_ORDER[a.it.kind] - CP_KIND_ORDER[b.it.kind])).slice(0, 60).map(x => x.it);
    CP.cur = 0; cpPaint();
  }
  function cpPaint() {
    CP.list.innerHTML = CP.hits.length ? CP.hits.map((it, i) => `<li role="option" id="cp-o${i}" aria-selected="${i === CP.cur}" data-i="${i}"><span class="cp-k">${esc(it.kind)}</span><span class="cp-l">${esc(it.label)}</span><span class="cp-h">${esc(it.hint || '')}</span></li>`).join('')
      : '<li class="cp-none" role="option" aria-disabled="true">Nothing matches. Try part of a file, function or note.</li>';
    CP.q.setAttribute('aria-activedescendant', CP.hits.length ? 'cp-o' + CP.cur : '');
    const o = $('cp-o' + CP.cur); if (o) o.scrollIntoView({ block: 'nearest' });
  }
  function cpOpen() {
    if (!CP.el) {
      CP.el = document.createElement('div'); CP.el.className = 'cp-wrap'; CP.el.hidden = true;
      CP.el.innerHTML = `<div class="cp" role="dialog" aria-modal="true" aria-label="Go to anything"><input type="text" class="cp-q" role="combobox" aria-expanded="true" aria-controls="cp-list" aria-autocomplete="list" placeholder="Go to a file, function, note, glossary term or command…" spellcheck="false" autocomplete="off"><ul class="cp-list" id="cp-list" role="listbox" aria-label="Results"></ul><p class="cp-foot"><kbd>↑</kbd><kbd>↓</kbd> move · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close</p></div>`;
      document.body.appendChild(CP.el);
      CP.q = CP.el.querySelector('.cp-q'); CP.list = CP.el.querySelector('.cp-list');
      CP.q.addEventListener('input', cpFilter);
      CP.q.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (CP.hits.length) { CP.cur = (CP.cur + (e.key === 'ArrowDown' ? 1 : -1) + CP.hits.length) % CP.hits.length; cpPaint() } }
        else if (e.key === 'Enter') { e.preventDefault(); cpRun(CP.cur) }
        else if (e.key === 'Escape') { e.preventDefault(); cpClose() }
        else if (e.key === 'Tab') e.preventDefault();   // focus stays in the palette
      });
      CP.list.addEventListener('mousedown', e => e.preventDefault());
      CP.list.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) cpRun(+li.dataset.i) });
      CP.el.addEventListener('mousedown', e => { if (e.target === CP.el) cpClose() });
    }
    CP.ret = document.activeElement; CP.items = cpIndex();
    CP.el.hidden = false; CP.q.value = ''; cpFilter();
    requestAnimationFrame(() => CP.el.classList.add('on')); CP.q.focus();
  }
  function cpClose() { if (!CP.el || CP.el.hidden) return; CP.el.classList.remove('on'); CP.el.hidden = true; if (CP.ret && CP.ret.focus) CP.ret.focus({ preventScroll: true }) }
  function cpRun(i) { const it = CP.hits[i]; if (!it) return; CP.ret = null; cpClose(); it.run() }

  /* the keys sheet */
  function cpKeys() {
    const K = [['Ctrl/Cmd+K', 'Go to a file, function, note, glossary term or command'], ['?', 'This list'], ['Alt+←', 'Back to the previous file or place'],
      ['← →', 'Move between open file tabs (on a tab)'], ['Enter', 'Open the code reference or note in focus'], ['Ctrl/Cmd+Enter', 'Save the note or text being edited'],
      ['Ctrl/Cmd+B, I, E', 'Bold, italic, code in the documentation editor'], ['Esc', 'Close a pop-up, menu or editor']];
    let d = $('keys-dlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'keys-dlg'; d.className = 'keys-dlg'; d.setAttribute('aria-labelledby', 'keys-h'); document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d) d.close() }) }
    d.innerHTML = `<div class="keys-in"><h2 id="keys-h">Keyboard shortcuts</h2><dl>${K.map(([k, v]) => `<dt>${k.split(', ').map(x => `<kbd>${esc(x)}</kbd>`).join(' ')}</dt><dd>${esc(v)}</dd>`).join('')}</dl><form method="dialog"><button class="btn">Close</button></form></div>`;
    d.showModal();
  }

  /* the name control: who the edits are saved as, and whether they are shared */
  function cpName() {
    let cur = ''; try { cur = localStorage.getItem('ordo.name') || '' } catch (e) {}
    let d = $('name-dlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'name-dlg'; d.className = 'keys-dlg'; d.setAttribute('aria-labelledby', 'name-h'); document.body.appendChild(d) }
    d.innerHTML = `<form method="dialog" class="keys-in"><h2 id="name-h">Your name</h2><label class="fld">As it appears in the history of changes<input type="text" id="name-in" maxlength="80" autocomplete="name" value="${esc(cur)}"></label><div class="row"><button class="btn pri" value="ok">Save</button><button class="btn" value="cancel" formnovalidate>Cancel</button></div></form>`;
    d.onclose = () => { if (d.returnValue !== 'ok') return; try { localStorage.setItem('ordo.name', $('name-in').value.trim().slice(0, 80)) } catch (e) {} location.reload() };
    d.showModal(); $('name-in').select();
  }
  (async () => {
    const bar = document.querySelector('.topbar-in'); if (!bar) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'who'; b.id = 'who';
    let name = ''; try { name = localStorage.getItem('ordo.name') || '' } catch (e) {}
    const server = (await ordo.mode()) === 'server';
    b.innerHTML = `<span class="who-n">${esc(name || (server ? 'Editor' : 'Me'))}</span><span class="who-m">${server ? 'shared' : 'this browser'}</span>`;
    b.title = (server ? 'Edits are saved on the server for everyone. ' : 'Edits are kept in this browser only. ') + 'Click to change your name.';
    b.setAttribute('aria-label', `${name || 'No name set'}, ${server ? 'edits shared on the server' : 'edits kept in this browser'}: change name`);
    b.addEventListener('click', cpName);
    const k = document.createElement('button'); k.type = 'button'; k.className = 'cp-open'; k.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/></svg><span>Go to…</span><kbd>⌘K</kbd>'; k.setAttribute('aria-label', 'Go to a file, function, note or command (Ctrl+K or Cmd+K)');
    if (!/Mac|iPhone|iPad/.test(navigator.platform)) k.querySelector('kbd').textContent = 'Ctrl+K';
    k.addEventListener('click', cpOpen);
    bar.insertBefore(k, $('sync-pill')); bar.appendChild(b);
  })();
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); CP.el && !CP.el.hidden ? cpClose() : cpOpen(); return }
    if (e.key === '?' && !e.ctrlKey && !e.metaKey && !(e.target.closest && e.target.closest('input,textarea,select,[contenteditable="true"]'))) { e.preventDefault(); cpKeys() }
  });

