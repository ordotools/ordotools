  /* ===================== command palette (Ctrl/Cmd+K), keys sheet, name control =====================
     Review I1, I7, I8; motion option M6 from .agents/ui-motion.yml.
     One search over everything the page already indexes: files (FILES), functions and classes
     (SYMS), the notes on code (FILES[].n), glossary terms (GL.entries()) and the page's own
     commands. Enter opens the result; Esc closes and returns focus to where it was. */
  // the palette itself is web/shared/palette.js (shared with the calendar builder); this part gives it the IDE's items
  function cpCommands() {
    const c = (label, hint, run) => ({ kind: 'Command', label, hint, run, top: true });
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
  const cpOpen = (instant) => OrdoPalette.open({ instant: instant === true, items: cpIndex, placeholder: 'Go to a file, function, note, glossary term or command…', empty: 'Nothing matches. Try part of a file, function or note.' });

  /* the keys sheet */
  function cpKeys() {
    const K = [['Ctrl/Cmd+K', 'Go to a file, function, note, glossary term or command'], ['?', 'This list'], ['Alt+←', 'Back to the previous file or place'],
      ['← →', 'Move between open file tabs (on a tab)'], ['Enter', 'Open the code reference or note in focus'], ['Ctrl/Cmd+Enter', 'Save the note or text being edited'],
      ['Ctrl/Cmd+B, I, E', 'Bold, italic, code in the documentation editor'], ['Esc', 'Close a pop-up, menu or editor']];
    let d = $('keys-dlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'keys-dlg'; d.className = 'keys-dlg atl-glass atl-thick'; d.setAttribute('aria-labelledby', 'keys-h'); document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d) d.close() }) }
    d.innerHTML = `<div class="keys-in"><h2 id="keys-h">Keyboard shortcuts</h2><dl>${K.map(([k, v]) => `<dt>${k.split(', ').map(x => `<kbd>${esc(x)}</kbd>`).join(' ')}</dt><dd>${esc(v)}</dd>`).join('')}</dl><form method="dialog"><button class="btn">Close</button></form></div>`;
    d.showModal();
  }

  /* the name control: who the edits are saved as, and whether they are shared */
  function cpName() {
    let cur = ''; try { cur = localStorage.getItem('ordo.name') || '' } catch (e) {}
    let d = $('name-dlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'name-dlg'; d.className = 'keys-dlg atl-glass atl-thick'; d.setAttribute('aria-labelledby', 'name-h'); document.body.appendChild(d) }
    d.innerHTML = `<form method="dialog" class="keys-in"><h2 id="name-h">Your name</h2><label class="fld">As it appears in the history of changes<input type="text" id="name-in" maxlength="80" autocomplete="name" value="${esc(cur)}"></label><div class="row"><button class="btn pri" value="ok">Save</button><button class="btn" value="cancel" formnovalidate>Cancel</button></div></form>`;
    d.onclose = () => { if (d.returnValue !== 'ok') return; try { localStorage.setItem('ordo.name', $('name-in').value.trim().slice(0, 80)) } catch (e) {} location.reload() };
    d.showModal(); $('name-in').select();
  }
  (async () => {
    const b = $('who'), k = $('cp-open'); if (!b || !k) return;
    if (/Mac|iPhone|iPad/.test(navigator.platform)) k.querySelector('kbd').textContent = '⌘K';
    k.addEventListener('click', () => cpOpen(false)); b.addEventListener('click', cpName);
    let name = ''; try { name = localStorage.getItem('ordo.name') || '' } catch (e) {}
    const server = (await ordo.mode()) === 'server';
    b.querySelector('.who-n').textContent = name || (server ? 'Editor' : 'Me');
    b.querySelector('.who-m').textContent = server ? 'shared' : 'this browser';
    b.title = (server ? 'Edits are saved on the server for everyone. ' : 'Edits are kept in this browser only. ') + 'Click to change your name.';
    b.setAttribute('aria-label', `${name || 'No name set'}, ${server ? 'edits shared on the server' : 'edits kept in this browser'}: change name`);
  })();
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); OrdoPalette.isOpen() ? OrdoPalette.close() : cpOpen(true); return }
    if (e.key === '?' && !e.ctrlKey && !e.metaKey && !(e.target.closest && e.target.closest('input,textarea,select,[contenteditable="true"]'))) { e.preventDefault(); cpKeys() }
  });

