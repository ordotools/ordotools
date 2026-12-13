/* sheet */
function sheet(M){
  if (!sheetOpen) return '';
  if (sheetOpen.kind === 'task') return taskSheet(sheetOpen.id === null ? null : taskById()[sheetOpen.id]);
  if (sheetOpen.kind === 'comp') return compSheet(S.components.find(c => c.id === sheetOpen.id), M);
  if (sheetOpen.kind === 'year') return yearSheet(sheetOpen.id);
  if (sheetOpen.kind === 'acc') return accSheet(sheetOpen.id);
  return '';
}
function taskSheet(t){
  const isNew = !t;
  const d = t || { id: '', track: 'rub', name: '', start: iso(TODAY), end: iso(TODAY + 6*DAY), deps: [], crit: [], progress: 0, owner: '', notes: '' };
  const by = taskById();
  const comp = t ? S.components.find(c => c.id === t.comp) : null;
  const critNames = (d.crit||[]).map(k => { for (const c of S.components) { const x = c.crit.find(z => z.id === k); if (x) return esc(x.t) + ' <span class="muted">(' + esc(c.name) + ')</span>'; } return esc(k); });
  return '<div class="sheet" role="dialog" aria-modal="false" aria-labelledby="sh-t"><div class="wrap">'
   + '<div class="sheet-h"><div><span class="eyebrow">' + (isNew ? 'New task' : esc(d.id) + ' · ' + esc((S.tracks.find(x => x.id === d.track)||{}).name || '')) + '</span><h3 id="sh-t">' + (isNew ? 'Add a task' : esc(d.name)) + '</h3></div><button type="button" class="btn quiet" data-act="close" aria-label="Close">Close</button></div>'
   + '<div class="form">'
   + (isNew ? '<div class="field wide"><label for="f-name">Task</label><input type="text" id="f-name" value=""></div><div class="field"><label for="f-track">Track</label><select id="f-track">' + S.tracks.map(x => '<option value="' + x.id + '">' + esc(x.name) + '</option>').join('') + '</select></div>' : '')
   + '<div class="field"><label for="f-start">Start</label><input type="date" id="f-start" value="' + esc(d.start) + '"></div>'
   + '<div class="field"><label for="f-end">Finish</label><input type="date" id="f-end" value="' + esc(d.end) + '"></div>'
   + '<div class="field"><label for="f-owner">Owner</label><input type="text" id="f-owner" value="' + esc(d.owner) + '" placeholder="Unassigned"></div>'
   + '<div class="field wide"><label for="f-prog">Progress · <output id="f-prog-out">' + (d.progress||0) + '%</output></label><input type="range" id="f-prog" min="0" max="100" step="5" value="' + (d.progress||0) + '"></div>'
   + '<div class="field wide"><label for="f-notes">Notes</label><textarea id="f-notes">' + esc(d.notes) + '</textarea></div>'
   + '</div>'
   + (!isNew ? '<div class="field"><span class="lbl">Closes these criteria</span><div>' + (critNames.length ? critNames.join('<br>') : '<span class="muted">None. This task carries schedule only.</span>') + '</div></div>'
     + '<div class="field"><span class="lbl">Depends on</span><div>' + ((d.deps||[]).length ? d.deps.map(id => '<button type="button" class="tchip" data-task="' + esc(id) + '">' + esc(id) + '</button> ' + esc(by[id] ? by[id].name : '')).join('<br>') : '<span class="muted">Nothing</span>') + '</div></div>'
     + '<p class="muted" style="font-size:14px">Slack before the milestone: <b class="num">' + t._slack + ' days</b>' + (t._clash.length ? ' · <span style="color:var(--bad)">starts before ' + t._clash.join(', ') + ' finishes</span>' : '') + (t._overdue ? ' · <span style="color:var(--bad)">past its finish date</span>' : '') + '</p>' : '')
   + '<div class="row"><button type="button" class="btn primary" data-act="' + (isNew ? 'create' : 'apply') + '">' + (isNew ? 'Add task' : 'Apply') + '</button><button type="button" class="btn quiet" data-act="close">Cancel</button>'
   + (!isNew ? (ui.confirmDel ? '<span class="row"><span>Remove ' + esc(d.id) + ' from the plan?</span><button type="button" class="btn danger" data-act="del-yes">Remove</button><button type="button" class="btn quiet" data-act="del-no">Keep</button></span>' : '<button type="button" class="btn quiet danger" data-act="del">Remove task</button>') : '')
   + '</div><p class="muted" style="font-size:14px">Apply updates this view; Save for everyone, in the bar that appears, shares it.</p></div></div>';
}
function compSheet(c, M){
  const by = taskById();
  return '<div class="sheet" role="dialog" aria-modal="false" aria-labelledby="sh-c"><div class="wrap">'
   + '<div class="sheet-h"><div><span class="eyebrow">' + esc(LAYER[c.layer][0]) + ' · weight ' + M.w[c.id] + '</span><h3 id="sh-c">' + esc(c.name) + '</h3></div><button type="button" class="btn quiet" data-act="close">Close</button></div>'
   + '<p class="muted">Own ' + pct(M.own[c.id]) + '% · after dependencies ' + pct(M.eff[c.id]) + '%' + (c.deps.length ? ' · imports ' + c.deps.map(d => esc((S.components.find(x => x.id === d)||{}).name || d)).join(', ') : '') + '</p>'
   + (c.files.length ? '<p class="mono muted">' + c.files.map(esc).join(' · ') + '</p>' : '')
   + '<div class="crits"><span class="lbl">Criteria · tick one when it is met in the code</span>'
   + c.crit.map(k => { const ts = S.tasks.filter(t => (t.crit||[]).includes(k.id)); const v = critVal(k);
       return '<label for="cr-' + k.id + '"><input type="checkbox" id="cr-' + k.id + '" data-crit="' + k.id + '"' + (k.ok ? ' checked' : '') + '><span>' + esc(k.t) + '</span><span class="via">' + (k.ok ? 'met' : ts.length ? ts.map(t => t.id + ' ' + (t.progress||0) + '%').join(', ') : 'no task') + '</span></label>'; }).join('')
   + '</div></div></div>';
}
