/* ---------- Ordo accuracy: tests/test_sample_years.py ---------- */
function accYears(){ return (S.accuracy && S.accuracy.years) || []; }
const reCache = {};
const rx = s => reCache[s] || (reCache[s] = new RegExp(s, 'i'));
function ruleHit(r, d, o, x){
  o = o || ''; x = x || '';
  if (r.any && !(rx(r.any).test(o) || rx(r.any).test(x))) return false;
  if (r.x && !rx(r.x).test(x)) return false;
  if (r.o && !rx(r.o).test(o)) return false;
  if (r.d && !(d >= r.d[0] && d <= r.d[1])) return false;
  return true;
}
/* every disagreeing day belongs to the first to-do whose rules it matches, else to "Other" */
function accSort(){
  const out = {}; (S.acctasks||[]).forEach(t => out[t.id] = []); out.OTHER = [];
  accYears().forEach(r => (r.rows||[]).forEach(([d, o, x]) => {
    const t = (S.acctasks||[]).find(t => (t.rules||[]).some(ru => ruleHit(ru, d, o, x)));
    out[t ? t.id : 'OTHER'].push({ y: r.y, d, o, x });
  }));
  accYears().filter(r => r.crash).forEach(r => out.OTHER.push({ y: r.y, d: '', o: null, x: 'The build crashed: ' + r.crash, crash: true, n: r.days }));
  return out;
}
const rowsN = rs => rs.reduce((a, r) => a + (r.crash ? r.n : 1), 0);
function accTrend(A){
  const h = (A.history||[]).filter(x => x.sample != null);
  if (h.length < 2) return '';
  const W = 520, H = 150, L = 36, R = 30, T = 16, B = 30;
  const lo = Math.max(0, Math.floor(Math.min(...h.map(x => x.sample), ...h.filter(x => x.other != null).map(x => x.other)) / 10) * 10);
  const x = i => L + i * (W - L - R) / (h.length - 1), y = v => T + (100 - v) / (100 - lo) * (H - T - B);
  const an = i => i === 0 ? 'start' : i === h.length - 1 ? 'end' : 'middle';
  let s = '<svg class="acc-trend" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Accuracy of the sample years at each measured commit" style="width:100%;max-width:640px;height:auto;display:block">';
  [lo, (lo + 100) / 2, 100].forEach(v => { s += '<line x1="' + L + '" x2="' + (W-R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)"/><text x="' + (L-6) + '" y="' + (y(v)+4) + '" text-anchor="end">' + v + '%</text>'; });
  s += '<polyline points="' + h.map((p, i) => x(i) + ',' + y(p.sample)).join(' ') + '" fill="none" stroke="var(--rubric)" stroke-width="2"/>';
  h.forEach((p, i) => { s += '<circle cx="' + x(i) + '" cy="' + y(p.sample) + '" r="4" fill="var(--rubric)" stroke="var(--surface)" stroke-width="1.5"><title>' + esc(p.commit + ' · ' + p.at + ' · ' + p.sample + '% of sample days' + (p.crashed ? ' · ' + p.crashed + ' years crashed' : '')) + '</title></circle>'
    + '<text x="' + x(i) + '" y="' + (H - 14) + '" text-anchor="' + an(i) + '" style="font-family:var(--f-mono)">' + esc(p.commit) + '</text>'
    + '<text x="' + x(i) + '" y="' + (H - 2) + '" text-anchor="' + an(i) + '">' + esc(fmt(D(p.at))) + '</text>'
    + '<text x="' + x(i) + '" y="' + (y(p.sample) - 9) + '" text-anchor="' + (i === h.length - 1 ? 'end' : 'middle') + '" style="fill:var(--ink);font-weight:600">' + p.sample + '%</text>'; });
  return s + '</svg>';
}
function accHero(){
  const A = S.accuracy;
  if (!A) return '<section><p class="muted">No accuracy measurement yet. The next sync of the Master IDE from GitHub measures it.</p></section>';
  const s = A.sample, o = A.other, p = A.perms;
  const due = S.milestones.find(m => m.phase === 'code'), left = due ? Math.round((D(due.date) - TODAY)/DAY) : null;
  const wrong = s.days - s.matched, weeks = left > 0 ? left / 7 : 0;
  const card = (title, v, cap, keys) => '<article class="meter"><div class="meter-h"><h3>' + title + '</h3><span class="state ' + (v >= 100 ? 'st-good' : v >= 95 ? 'st-warn' : 'st-bad') + '">' + (v >= 100 ? 'Complete' : (100 - v).toFixed(2) + ' pts to go') + '</span></div>'
    + '<div class="big"><span class="pct">' + v.toFixed(2) + '<small>%</small></span><span class="cap">' + cap + '</span></div>'
    + '<div class="bar" role="img" aria-label="' + v + '% of the way to 100%"><div class="fill" style="width:' + Math.min(100, v) + '%;background:var(--rubric)"></div></div>'
    + '<div class="keys">' + keys.map(k => '<div><i style="background:' + k[2] + '"></i><span>' + k[0] + '</span><span class="v">' + k[1] + '</span></div>').join('') + '</div></article>';
  return '<section aria-labelledby="acc-h"><div class="sh"><h2 id="acc-h">Ordo accuracy</h2><p>How often the generator names the same feast as the reference calendars in <code>tests/sample_years/</code>. Each sample year stands for one combination of Easter date and leap year, so the sample years also predict every other year.</p></div>'
   + '<div class="meters">'
   + card('Sample years', s.pct, 'of ' + s.days.toLocaleString() + ' days in ' + s.years + ' unique years agree with the reference', [
       ['Days still wrong', wrong.toLocaleString(), 'var(--rubric)'],
       ['Years with every day right', s.clean + ' of ' + s.years, 'var(--green)'],
       ['Years that crash or hang', String(s.crashed), 'var(--bad)'],
       ['Easter and leap-year combinations covered', p.covered + ' of ' + p.total, 'var(--muted)']])
   + card('Every year ' + o.from + '–' + o.to, o.pct, 'expected accuracy, each year credited with its sample year', [
       ['Years that build without error', o.built.toLocaleString() + ' of ' + o.total.toLocaleString(), 'var(--green)'],
       ['Years with a sample for their combination', o.credited.toLocaleString(), 'var(--rubric)'],
       ['Years whose combination has no sample yet', String(o.uncovered), 'var(--muted)']])
   + '</div>'
   + (due && left > 0 && wrong > 0 ? '<p class="pace"><b>' + left + ' days</b> to the code-set deadline (' + esc(fmtL(D(due.date))) + '): about <b>' + Math.ceil(wrong / weeks) + ' wrong days fixed a week</b> reaches 100% on time.</p>' : '')
   + '<p class="muted" style="font-size:14px">Measured at commit <b class="mono">' + esc(A.commit) + '</b> (' + esc(A.committed) + ', “' + esc(A.subject) + '”) on ' + esc(A.measured.slice(0, 10)) + '. Measured again with each sync of the Master IDE from GitHub.'
   + (p.missing.length ? ' Combinations without a sample year (Easter date): ' + p.missing.map(esc).join(', ') + '.' : '') + '</p>'
   + accTrend(A) + '</section>';
}
function todo(){
  const A = S.accuracy; if (!A) return '';
  const G = accSort(), total = A.sample.days;
  const items = (S.acctasks||[]).map(t => ({ t, rs: G[t.id] })).concat(G.OTHER.length ? [{ t: { id: 'OTHER', name: 'Other disagreements', why: 'Days that none of the to-dos above describe yet. Give them their own to-do when a pattern shows.', baseline: 0 }, rs: G.OTHER }] : []);
  items.forEach(i => { i.n = rowsN(i.rs); i.ys = new Set(i.rs.map(r => r.y)).size; i.base = Math.max(i.t.baseline || 0, i.n); i.prog = i.base ? 1 - i.n / i.base : 1; });
  const open = items.filter(i => i.n > 0).sort((a, b) => b.n - a.n), done = items.filter(i => i.n === 0);
  const row = i => '<button type="button" class="todo' + (i.n === 0 ? ' done' : '') + '" data-acc="' + esc(i.t.id) + '">'
     + '<span class="tid">' + esc(i.t.id) + '</span>'
     + '<span class="tb"><b>' + esc(i.t.name) + '</b><span class="tw">' + (i.n === 0 ? 'All its days now agree' : i.n + ' wrong day' + (i.n === 1 ? '' : 's') + ' in ' + i.ys + ' year' + (i.ys === 1 ? '' : 's')) + (i.t.owner ? ' · ' + esc(i.t.owner) : '') + '</span>'
     + '<span class="mini wide"><b style="width:' + (i.prog*100).toFixed(0) + '%"></b></span></span>'
     + '<span class="gain">' + (i.n === 0 ? '✓' : '+' + (100 * i.n / total).toFixed(2) + '<small> pts</small>') + '</span></button>';
  return '<section aria-labelledby="t-h"><div class="sh"><h2 id="t-h">To do: the road to 100%</h2><p>Every day the generator still gets wrong, grouped by the rubric behind it, largest first. Each to-do shows how many points it is worth and closes by itself when its days agree with the reference. Tap one to see its days and the rule to fix.</p></div>'
   + '<div class="todos">' + open.map(row).join('') + '</div>'
   + (done.length ? '<details class="more"><summary>Done (' + done.length + ')</summary><div class="todos">' + done.map(row).join('') + '</div></details>' : '')
   + '</section>';
}
function yearsSec(){
  const ys = accYears().slice().sort((a, b) => a.y - b.y); if (!ys.length) return '';
  return '<section aria-labelledby="y-h"><div class="sh"><h2 id="y-h">Sample years</h2><p>Each tile is one reference year and the number of days that disagree. Tap a year to see them.</p></div>'
   + '<div class="acc-grid">' + ys.map(r => { const cls = r.crash ? 'crash' : r.bad === 0 ? 'ok' : r.bad <= 8 ? 'lo' : 'hi';
       return '<button type="button" class="yr ' + cls + '" data-year="' + r.y + '" title="' + esc(r.y + ' · Easter ' + r.easter + (r.leap ? ' · leap year' : '') + ' · ' + (r.crash ? 'crashed' : r.bad + ' of ' + r.days + ' days disagree')) + '">' + r.y + '<small>' + (r.crash ? 'crashed' : r.bad === 0 ? 'all right' : r.bad + ' wrong') + '</small></button>'; }).join('') + '</div></section>';
}
const mmList = rs => '<div class="mm">' + rs.map(r => '<div><span class="d">' + (r.crash ? r.y : esc((r.y ? r.y + '-' : '') + r.d)) + '</span><span>' + (r.crash ? '<span class="o">' + esc(r.x) + '</span>' : '<span class="o">' + esc(r.o == null ? 'missing from ordotools' : r.o) + '</span><br><span class="x">' + esc(r.x == null ? 'not in the reference' : r.x) + '</span>') + '</span></div>').join('') + '</div>';
function yearSheet(y){
  const r = accYears().find(x => x.y === y); if (!r) return '';
  return '<div class="sheet" role="dialog" aria-modal="false" aria-labelledby="sh-y"><div class="wrap">'
   + '<div class="sheet-h"><div><span class="eyebrow">Sample year · Easter ' + esc(r.easter) + (r.leap ? ' · leap year' : '') + '</span><h3 id="sh-y">' + r.y + ': ' + (r.crash ? 'the build failed' : r.bad === 0 ? 'every day agrees' : r.bad + ' of ' + r.days + ' days disagree') + '</h3></div><button type="button" class="btn quiet" data-act="close">Close</button></div>'
   + (r.crash ? '<p class="mono" style="color:var(--bad)">' + esc(r.crash) + '</p>' : '')
   + mmList((r.rows||[]).map(([d, o, x]) => ({ d, o, x })))
   + '<p class="muted" style="font-size:14px">Red: what ordotools gives. Green: the reference in <code>tests/sample_years/' + r.y + '.txt</code>.</p></div></div>';
}
function accSheet(id){
  const G = accSort(), t = (S.acctasks||[]).find(x => x.id === id) || { id: 'OTHER', name: 'Other disagreements', why: 'Days that none of the to-dos describe yet.' };
  const rs = (G[id]||[]).slice().sort((a, b) => (a.d||'').localeCompare(b.d||'') || a.y - b.y), n = rowsN(rs);
  const own = id !== 'OTHER';
  return '<div class="sheet" role="dialog" aria-modal="false" aria-labelledby="sh-a"><div class="wrap">'
   + '<div class="sheet-h"><div><span class="eyebrow">' + esc(t.id) + ' · ' + (n ? n + ' wrong day' + (n === 1 ? '' : 's') + ' · worth ' + (100 * n / S.accuracy.sample.days).toFixed(2) + ' pts' : 'done') + '</span><h3 id="sh-a">' + esc(t.name) + '</h3></div><button type="button" class="btn quiet" data-act="close">Close</button></div>'
   + '<p>' + esc(t.why || '') + '</p>'
   + (own ? '<div class="form"><div class="field"><label for="f-aown">Owner</label><input type="text" id="f-aown" value="' + esc(t.owner||'') + '" placeholder="Unassigned"></div><div class="field wide"><label for="f-anotes">Notes</label><textarea id="f-anotes">' + esc(t.notes||'') + '</textarea></div></div>'
     + '<div class="row"><button type="button" class="btn primary" data-act="acc-apply">Apply</button><span class="muted" style="font-size:14px">Progress is measured, not entered: it moves when a sync shows these days agreeing.</span></div>' : '')
   + '<span class="lbl">The days, by date (year-month-day): red is ordotools, green the reference</span>' + mmList(rs)
   + '</div></div>';
}
function pipeline(){
  const off = S.tasks.filter(t => t.phase === 'office'), ms = S.milestones.find(m => m.phase === 'office');
  const P = S.pipeline || [];
  return '<section aria-labelledby="pl-h"><div class="sh"><h2 id="pl-h">Future pipeline</h2><p>Long-term projects that build on the engine once the Ordo is accurate. They are not counted in the accuracy and carry no deadline pressure yet.</p></div><div class="grid2">'
   + P.map(p => '<article class="tile plt"><span class="eyebrow">' + esc(p.when || 'Later') + '</span><h3>' + esc(p.name) + '</h3><p>' + esc(p.desc) + '</p>'
       + (p.id === 'office' ? '<ul>' + off.map(t => '<li>' + esc(t.name) + '</li>').join('') + '</ul>' + (ms ? '<p class="muted" style="font-size:14px">Earlier target: ' + esc(fmtL(D(ms.date))) + '.</p>' : '')
          : '<ul>' + (p.items||[]).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>'
            + ((p.build||[]).length ? '<h4>' + esc(p.build_title || 'How it gets built') + '</h4><ol class="build">' + p.build.map(b => '<li><b>' + esc(b.t) + '</b><span>' + esc(b.d).replace(/((?:data|tests)\/[\w&;.\-\/]+|\w+\.ya?ml|\w+\.py|LiturgicalCalendar\([^)]*\))/g, '<code>$1</code>') + '</span></li>').join('') + '</ol>' : '')) + '</article>').join('')
   + '</div></section>';
}
function supporting(M){
  const m = S.milestones.find(x => x.phase === 'code');
  return '<section aria-labelledby="s-h"><div class="sh"><h2 id="s-h">Supporting code work</h2><p>Engineering tasks from the Architecture Map. Do them when they help the accuracy, or when the code set needs them by its deadline.</p></div>'
   + '<details class="more"><summary>Show the code-set plan: meter, timeline, architecture and integrity findings</summary><div class="stack">'
   + (m ? '<div class="meters">' + meter(m, M) + '</div>' : '') + gantt() + arch(M) + backlog() + '</div></details></section>';
}
