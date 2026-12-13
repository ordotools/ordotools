/* gantt */
const VIEWS = {
  code: { a: '2026-10-19', b: '2026-12-06', ticks: 'week', label: 'Code set' }
};
function gantt(){
  const V = VIEWS[view] || VIEWS.code;
  const a = D(V.a), b = D(V.b);
  const W = 920, HD = 44, RH = 32;
  const px = W / ((b - a)/DAY);
  const X = t => (t - a)/DAY * px;
  const rows = [];
  S.tracks.filter(tr => tr.phase === 'code').forEach(tr => {
    const ts = S.tasks.filter(t => t.track === tr.id && D(t.end) >= a && D(t.start) <= b).sort((p,q) => D(p.start) - D(q.start) || p.id.localeCompare(q.id));
    if (!ts.length) return;
    rows.push({ tr }); ts.forEach(t => rows.push({ t, tr }));
  });
  const H = HD + rows.length * RH + 8;
  let names = '<div class="g-names"><div class="hd">Task</div>';
  let g = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(V.label) + ' timeline">';
  // grid + ticks
  if (V.ticks === 'week') {
    for (let t = a; t <= b; t += DAY) { const d = new Date(t); if (d.getUTCDay() === 1) { g += '<line x1="' + X(t) + '" x2="' + X(t) + '" y1="' + (HD-14) + '" y2="' + H + '" stroke="var(--line)"/><text class="gx" x="' + (X(t)+4) + '" y="' + (HD-18) + '">' + fmt(t) + '</text>'; }
      if (d.getUTCDay() === 6) g += '<rect x="' + X(t) + '" y="' + HD + '" width="' + (2*px) + '" height="' + (H-HD) + '" fill="var(--sunk)" opacity=".6"/>'; }
  } else {
    const s0 = new Date(a); for (let y = s0.getUTCFullYear(), m = s0.getUTCMonth()+1; ; m++) { if (m > 11) { m = 0; y++; } const t = Date.UTC(y, m, 1); if (t > b) break;
      g += '<line x1="' + X(t) + '" x2="' + X(t) + '" y1="' + (HD-14) + '" y2="' + H + '" stroke="var(--line)"/><text class="' + (m === 0 ? 'gx-y' : 'gx') + '" x="' + (X(t)+4) + '" y="' + (HD-18) + '">' + MON[m] + (m === 0 ? ' ' + y : '') + '</text>'; }
  }
  g += '<line x1="0" x2="' + W + '" y1="' + HD + '" y2="' + HD + '" stroke="var(--line)"/>';
  // rows
  const pos = {};
  rows.forEach((r, i) => {
    const y = HD + i * RH;
    if (!r.t) {
      g += '<rect x="0" y="' + y + '" width="' + W + '" height="' + RH + '" fill="var(--sunk)"/>';
      names += '<div class="g-row trk"><i style="background:' + COL[r.tr.c] + '"></i><span class="tn">' + esc(r.tr.name) + '</span></div>';
      return;
    }
    const t = r.t, p = (t.progress||0)/100;
    const x1 = X(D(t.start)), x2 = X(D(t.end) + DAY), bw = Math.max(4, x2 - x1);
    pos[t.id] = { x1, x2: x1 + bw, y: y + RH/2 };
    const warn = t._overdue || t._clash.length;
    names += '<div class="g-row"><span class="tid">' + esc(t.id) + '</span><button type="button" data-task="' + esc(t.id) + '" title="' + esc(t.name) + '">' + esc(t.name) + '</button><span class="pc">' + (warn ? '<span style="color:var(--bad)" title="Needs attention">●</span> ' : '') + Math.round(p*100) + '%</span></div>';
    g += '<g class="gbar" data-task="' + esc(t.id) + '" tabindex="0" role="button" aria-label="' + esc(t.id + ' ' + t.name + ', ' + fmt(D(t.start)) + ' to ' + fmt(D(t.end)) + ', ' + Math.round(p*100) + '% done') + '">'
      + '<title>' + esc(t.id + ' · ' + t.name + '\n' + fmt(D(t.start)) + ' to ' + fmt(D(t.end)) + ' · ' + Math.round(p*100) + '% · slack ' + t._slack + ' d') + '</title>'
      + '<rect class="bg" x="' + x1 + '" y="' + (y+7) + '" width="' + bw + '" height="' + (RH-14) + '" rx="3" fill="' + SOFT[r.tr.c] + '" stroke="' + (t._crit ? 'var(--rubric)' : COL[r.tr.c]) + '" stroke-width="' + (t._crit ? 2 : 1) + '"/>'
      + (p > 0 ? '<rect x="' + x1 + '" y="' + (y+7) + '" width="' + (bw*p) + '" height="' + (RH-14) + '" rx="3" fill="' + COL[r.tr.c] + '"/>' : '')
      + (warn ? '<circle cx="' + (x1 + bw + 7) + '" cy="' + (y+RH/2) + '" r="3.5" fill="var(--bad)"/>' : '')
      + '</g>';
  });
  // deps
  if (showDeps) {
    let dp = '';
    S.tasks.forEach(t => (t.deps||[]).forEach(d => {
      const A = pos[d], B = pos[t.id]; if (!A || !B) return;
      const mx = Math.max(A.x2 + 6, Math.min(B.x1 - 6, A.x2 + 14));
      dp += '<path d="M' + A.x2 + ' ' + A.y + ' H' + mx + ' V' + B.y + ' H' + (B.x1 - 2) + '" fill="none" stroke="var(--muted)" stroke-width="1" opacity=".55"/>'
          + '<path d="M' + (B.x1-2) + ' ' + B.y + ' l-4 -3 v6 z" fill="var(--muted)" opacity=".7"/>';
    }));
    g = g.replace('<line x1="0" x2="' + W + '" y1="' + HD + '"', dp + '<line x1="0" x2="' + W + '" y1="' + HD + '"');
  }
  // milestones and today
  S.milestones.forEach(m => { const t = D(m.date) + DAY; if (t < a || t > b + DAY) return; const xm = X(t);
    g += '<line x1="' + xm + '" x2="' + xm + '" y1="' + (HD-6) + '" y2="' + H + '" stroke="var(--rubric)" stroke-width="1.5"/><path d="M' + xm + ' ' + (HD-12) + ' l6 6 l-6 6 l-6 -6 z" fill="var(--rubric)"/>'
       + '<text class="gx" x="' + (xm - 10) + '" y="' + (HD-28) + '" text-anchor="end" style="fill:var(--rubric);font-weight:600">' + esc(m.phase === 'code' ? 'Code set · ' + fmt(D(m.date)) : 'Office · ' + fmt(D(m.date))) + '</text>'; });
  let todayX = -1;
  if (TODAY >= a && TODAY <= b) { todayX = X(TODAY + DAY/2);
    g += '<line x1="' + todayX + '" x2="' + todayX + '" y1="' + HD + '" y2="' + H + '" stroke="var(--rubric)" stroke-dasharray="3 3"/><rect x="' + (todayX-22) + '" y="' + (HD-1) + '" width="44" height="14" rx="3" fill="var(--rubric)"/><text x="' + todayX + '" y="' + (HD+10) + '" text-anchor="middle" style="font-size:10px;font-weight:600;fill:var(--on-accent)">Today</text>'; }
  g += '</svg>';
  names += '</div>';
  const crit = S.tasks.filter(t => t._crit && (view === 'all' || t.phase === view)).length;
  const att = S.tasks.filter(t => (t._overdue || t._clash.length) && (view === 'all' || t.phase === view));
  return '<section aria-labelledby="g-h"><div class="sh"><h3 id="g-h" style="font-size:20px">Timeline</h3><p>Tap a task to update its progress, dates or owner.</p></div>'
   + '<div class="toolbar"><div class="seg" role="group" aria-label="Timeline range">' + Object.keys(VIEWS).map(k => '<button type="button" data-view="' + k + '" aria-pressed="' + (k === view) + '">' + VIEWS[k].label + '</button>').join('') + '</div>'
   + '<div class="row"><label class="check" for="deps-toggle"><input type="checkbox" id="deps-toggle"' + (showDeps ? ' checked' : '') + '> Dependencies</label><button type="button" class="btn" data-act="add">Add task</button></div></div>'
   + '<div class="gantt">' + names + '<div class="g-time" data-keep="gantt" data-today="' + todayX + '">' + g + '</div></div>'
   + '<div class="legend"><span><i style="background:var(--sunk);border:2px solid var(--rubric)"></i>Critical path (' + crit + ' tasks, 1 day of slack or less)</span><span><i style="background:var(--ink)"></i>Filled part shows progress</span><span><i style="background:var(--bad);width:8px;height:8px;border-radius:50%"></i>Overdue, or starts before a task it depends on ends</span></div>'
   + (att.length ? '<p class="warnline">Needs attention: ' + att.map(t => '<button type="button" class="tchip" data-task="' + esc(t.id) + '">' + esc(t.id) + '</button>').join(' ') + '</p>' : '')
   + '</section>';
}
