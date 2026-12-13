/* ---------- events ---------- */
function mark(text){ dirty.push(text); ui.saveMsg = ''; }
root.addEventListener('click', e => {
  const el = e.target.closest('[data-tab],[data-view],[data-task],[data-comp],[data-year],[data-acc],[data-act]');
  if (!el) return;
  if (el.dataset.tab) { e.preventDefault(); setTab(el.dataset.tab, el.getAttribute('role') === 'tab'); return; }
  if (el.dataset.view) { view = el.dataset.view; try { localStorage.setItem('oc-view', view); } catch (x) {} const g = root.querySelector('[data-keep="gantt"]'); if (g) g.removeAttribute('data-keep'); render(); const ng = root.querySelector('.g-time'); if (ng) scrollToToday(ng); return; }
  if (el.dataset.task) { sheetOpen = { kind: 'task', id: el.dataset.task }; ui.confirmDel = false; render(); focusSheet(); return; }
  if (el.dataset.acc) { sheetOpen = { kind: 'acc', id: el.dataset.acc }; render(); focusSheet(); return; }
  if (el.dataset.year) { sheetOpen = { kind: 'year', id: +el.dataset.year }; render(); focusSheet(); return; }
  if (el.dataset.comp) { sheetOpen = { kind: 'comp', id: el.dataset.comp }; render(); focusSheet(); return; }
  const act = el.dataset.act;
  if (act === 'close') { sheetOpen = null; render(); return; }
  if (act === 'add') { sheetOpen = { kind: 'task', id: null }; render(); focusSheet(); return; }
  if (act === 'apply' || act === 'create') return applyTask(act === 'create');
  if (act === 'acc-apply') { const t = (S.acctasks||[]).find(x => x.id === sheetOpen.id); if (t) { const ow = (document.getElementById('f-aown')||{}).value || '', nt = (document.getElementById('f-anotes')||{}).value || ''; if (ow.trim() !== (t.owner||'') || nt !== (t.notes||'')) { t.owner = ow.trim(); t.notes = nt; mark(t.id + ' updated'); } } sheetOpen = null; render(); return; }
  if (act === 'del') { ui.confirmDel = true; render(); return; }
  if (act === 'del-no') { ui.confirmDel = false; render(); return; }
  if (act === 'del-yes') { const id = sheetOpen.id; S.tasks = S.tasks.filter(t => t.id !== id); S.tasks.forEach(t => t.deps = (t.deps||[]).filter(d => d !== id)); S.findings.forEach(f => f.tasks = f.tasks.filter(d => d !== id)); mark('Removed ' + id); sheetOpen = null; ui.confirmDel = false; render(); return; }
  if (act === 'discard') { S = JSON.parse(ORIG); dirty = []; ui.saveMsg = ''; render(); return; }
  if (act === 'save') return save();
});
root.addEventListener('keydown', e => {
  if (e.target.getAttribute && e.target.getAttribute('role') === 'tab' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End')) {
    e.preventDefault(); const i = TABS.findIndex(t => t[0] === tab), n = TABS.length;
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n; setTab(TABS[j][0], true); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-task],g[data-comp]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  if (e.key === 'Escape' && sheetOpen) { sheetOpen = null; render(); }
});
root.addEventListener('input', e => { if (e.target.id === 'f-prog') { const o = document.getElementById('f-prog-out'); if (o) o.textContent = e.target.value + '%'; } });
root.addEventListener('change', e => {
  if (e.target.id === 'deps-toggle') { showDeps = e.target.checked; try { localStorage.setItem('oc-deps', showDeps ? '1' : '0'); } catch (x) {} render(); return; }
  if (e.target.dataset.crit) { const id = e.target.dataset.crit; for (const c of S.components) { const k = c.crit.find(z => z.id === id); if (k) { k.ok = e.target.checked; mark((k.ok ? 'Met: ' : 'Reopened: ') + k.t); } } render(); }
});
function focusSheet(){ const s = root.querySelector('.sheet input, .sheet button'); if (s) s.focus({ preventScroll: true }); }
function applyTask(isNew){
  const v = id => (document.getElementById(id)||{}).value || '';
  const start = v('f-start'), end = v('f-end');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || D(end) < D(start)) { ui.err = 'Finish must be on or after start.'; alert2('Finish must be on or after start.'); return; }
  if (isNew) {
    const name = v('f-name').trim(); if (!name) { alert2('Give the task a name.'); return; }
    const track = v('f-track'); const tr = S.tracks.find(x => x.id === track);
    let n = 1; while (S.tasks.some(t => t.id === 'T' + n)) n++;
    S.tasks.push({ id: 'T' + n, track, phase: tr.phase, name, start, end, deps: [], crit: [], comp: '', progress: +v('f-prog') || 0, owner: v('f-owner').trim(), notes: v('f-notes') });
    mark('Added T' + n + ' ' + name);
  } else {
    const t = taskById()[sheetOpen.id]; const before = t.progress || 0;
    t.start = start; t.end = end; t.owner = v('f-owner').trim(); t.notes = v('f-notes'); t.progress = +v('f-prog') || 0;
    mark(t.id + (t.progress !== before ? ' ' + before + '% → ' + t.progress + '%' : ' updated'));
  }
  sheetOpen = null; render();
}
function alert2(msg){ const w = root.querySelector('.sheet .row'); if (!w) return; let p = root.querySelector('.sheet .warnline'); if (!p) { p = document.createElement('p'); p.className = 'warnline'; w.after(p); } p.textContent = msg; }
