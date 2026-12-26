/* backlog */
function findDone(f){ const by = taskById(); return f.tasks.every(id => by[id] && (by[id].progress||0) >= 100); }
function backlog(){
  const by = taskById();
  const lab = { break: ['Breaks','c-break'], logic: ['Logic','c-logic'], debt: ['Debt','c-debt'] };
  return '<section aria-labelledby="b-h"><div class="sh"><h3 id="b-h" style="font-size:20px">Integrity findings</h3><p>The disagreements the Master IDE found between the code and the data, each assigned to the tasks that close it. A finding clears when all its tasks reach 100%.</p></div>'
   + '<div class="flist">' + S.findings.map(f => '<div class="frow"><span class="chip ' + lab[f.k][1] + '">' + lab[f.k][0] + '</span><span' + (findDone(f) ? ' style="text-decoration:line-through;color:var(--muted)"' : '') + '>' + esc(f.t) + '</span><span class="tchips">'
     + f.tasks.map(id => { const t = by[id]; const p = t ? (t.progress||0) : 0; return '<button type="button" class="tchip ' + (p >= 100 ? 'done' : p > 0 ? 'prog' : '') + '" data-task="' + esc(id) + '" title="' + esc(t ? t.name : '') + '">' + esc(id) + ' · ' + p + '%</button>'; }).join('') + '</span></div>').join('')
   + '</div></section>';
}

function flow(){
  return '<section aria-labelledby="p-h"><div class="sh"><h2 id="p-h">How a fix gets here</h2><p>From a wrong day to a higher accuracy. The first two steps open where the work is done.</p></div>'
   + '<ol class="steps flow">'
   + '<li><button type="button" class="step" data-tab="todo"><b class="k">1</b><strong>Pick the top to-do</strong><span>It names the rubric, the days it gets wrong and how many points it is worth.</span><b class="go">Open the to-do list \u2192</b></button></li>'
   + '<li><a class="step" href="' + esc(S.links.ide) + '" target="_blank" rel="noopener"><b class="k">2</b><strong>Find the code in the Master IDE</strong><span>Open the module, read its notes and draft the change; the IDE\u2019s Ordo and pre-push check show the effect before you push.</span><b class="go">Open the Master IDE \u2197</b></a></li>'
   + '<li><div class="step"><b class="k">3</b><strong>Push to GitHub</strong><span>In the IDE\u2019s Check tab, Push sends the fix as a pull request or straight to master, after rebuilding the calendar with and without it.</span></div></li>'
   + '<li><div class="step"><b class="k">4</b><strong>Sync and measure</strong><span>New commits on GitHub reach the IDE with Sync with GitHub (or the scheduled update workflow). The accuracy is measured again: the to-do shrinks or closes and the chart gains a point.</span></div></li></ol>'
   + '<div class="home-ide"><a class="tile" href="' + esc(S.links.ide) + '" target="_blank" rel="noopener"><span class="sym" aria-hidden="true">\u2720</span><h3>Master IDE</h3><p>The architecture map of ordotools: how <code>LiturgicalCalendar.build()</code> turns the temporal and sanctoral cycles into a dated Ordo, with the code, drafts, the Ordo, the pre-push check and Push to GitHub.</p><span class="go">Open Master IDE \u2197</span></a>'
   + (S.links.hub ? '<a class="tile" href="' + esc(S.links.hub) + '" target="_blank" rel="noopener"><span class="sym" aria-hidden="true">\u2190</span><h3>Start page</h3><p>The start page of these tools: the Master IDE, this dashboard and what else the branch holds.</p><span class="go">Open the start page \u2197</span></a>' : '')
   + '</div><p class="note">Served by <code>web/server/server.py</code>, edits are saved to <code>web/dashboard/data/state.json</code> for everyone; the server\'s <code>ORDO_EDITORS</code> setting says who may save. Opened any other way, Save downloads that file for you to commit.</p></section>';
}

function method(){
  return '<section aria-labelledby="h-h"><div class="sh"><h2 id="h-h">How it is measured</h2></div><div class="method">'
   + '<p><b>Accuracy.</b> <code>tests/test_sample_years.py</code> in the repository builds each sample year with <code>LiturgicalCalendar(year, "roman", "la")</code> and compares the feast of each day with the reference calendar in <code>tests/sample_years/</code>, allowing for spelling and abbreviation. The sample-year figure is days that agree over days checked; a year that crashes or hangs counts all its days as wrong.</p>'
   + '<p><b>Every year.</b> Each year from 1900 to 3500 is built once. A year that fails counts as 0%; the others are credited with the accuracy of the sample year that shares their Easter date and leap year, which fixes how the year falls.</p>'
   + '<p><b>To-dos.</b> Each wrong day goes to the first to-do whose rule matches the names on that day (for example every day that mentions St Matthias or St Gabriel goes to the leap-year to-do). A to-do\'s points are its wrong days as a share of all sample days; its bar is how far it has come from the count it started with. Days no rule describes collect under Other.</p>'
   + '<p><b>Supporting code work.</b> The code-set meter weights the components of the Architecture Map by how much rests on them and discounts work on unfinished foundations, as before; it is kept for the code-set deadline but no longer leads.</p>'
   + '<ul class="hist">' + S.history.slice(-6).reverse().map(h => '<li><b>' + esc(h.at) + '</b>' + esc(h.text) + '</li>').join('') + '</ul></div></section>';
}

function saveBar(){
  if (!dirty.length || sheetOpen) return '';
  const server = saver && saver.server, can = !!saver && saver.canEdit !== false;
  return '<div class="savebar atl-glass" role="region" aria-label="Unsaved changes"><div class="wrap"><span>' + dirty.length + ' unsaved change' + (dirty.length > 1 ? 's' : '') + (ui.saveMsg ? ' · ' + esc(ui.saveMsg) : (!saver ? '' : !can ? ' · you can view this plan but not save it' : server ? '' : ' · no server: Save downloads state.json to commit')) + '</span>'
   + '<span class="row"><button type="button" class="btn quiet" data-act="discard">Discard</button>' + (can ? '<button type="button" class="btn primary" data-act="save"' + (ui.saving ? ' disabled' : '') + '>' + (ui.saving ? 'Saving…' : server ? 'Save for everyone' : 'Download state.json') + '</button>' : '') + '</span></div></div>';
}
