/* ---------- render ---------- */
/* ---------- tabs ---------- */
const TABS = [['home', 'Home'], ['todo', 'To-do list & sample years'], ['measure', 'Measurement & future pipeline']];
let tab = 'home';
try { const h0 = (location.hash || '').slice(1), s0 = localStorage.getItem('oc-tab'); tab = TABS.some(t => t[0] === h0) ? h0 : TABS.some(t => t[0] === s0) ? s0 : 'home'; } catch (e) {}
function openTodos(){ const A = S.accuracy; if (!A) return 0; const G = accSort(); return (S.acctasks||[]).filter(t => rowsN(G[t.id]||[]) > 0).length + (G.OTHER && G.OTHER.length ? 1 : 0); }
function tabBar(){
  const n = openTodos();
  return '<nav class="tabbar atl-glass atl-thin" aria-label="Dashboard sections"><div class="wrap" role="tablist">' + TABS.map(([id, label]) =>
    '<button type="button" role="tab" id="tab-' + id + '" data-tab="' + id + '" aria-selected="' + (id === tab) + '" aria-controls="tabpanel" tabindex="' + (id === tab ? 0 : -1) + '">' + label + (id === 'todo' && n ? '<span class="n">' + n + '</span>' : '') + '</button>').join('') + '</div></nav>';
}
function setTab(id, focus){
  if (!TABS.some(t => t[0] === id) || id === tab) return;
  tab = id; try { localStorage.setItem('oc-tab', id); } catch (e) {}
  try { history.replaceState(null, '', '#' + id); } catch (e) {}
  render();
  const bar = root.querySelector('.tabbar'); if (bar && window.scrollY > bar.offsetTop) window.scrollTo({ top: bar.offsetTop, behavior: 'auto' });
  if (focus) { const b = document.getElementById('tab-' + id); if (b) b.focus(); }
}
function render(){
  analyse();
  const M = measure();
  const keepScroll = {};
  root.querySelectorAll('[data-keep]').forEach(el => keepScroll[el.dataset.keep] = el.scrollLeft);
  const body = tab === 'todo' ? todo() + yearsSec() : tab === 'measure' ? method() + pipeline() : accHero() + flow() + supporting(M);
  root.innerHTML = header(M) + tabBar() + '<main><div class="wrap" id="tabpanel" role="tabpanel" aria-labelledby="tab-' + tab + '">' + body + '</div></main>' + saveBar() + sheet(M);
  root.querySelectorAll('[data-keep]').forEach(el => { if (keepScroll[el.dataset.keep] != null) el.scrollLeft = keepScroll[el.dataset.keep]; else if (el.dataset.keep === 'gantt') scrollToToday(el); });
}
function scrollToToday(el){
  const x = +el.dataset.today;
  if (x > el.clientWidth * .6) el.scrollLeft = x - el.clientWidth * .35;
}

function header(M){
  const last = S.history.length ? S.history[S.history.length-1].at : '';
  return '<header class="top atl-glass"><div class="wrap mast"><figure class="emblem-fig"><svg class="emblem" viewBox="0 0 100 128" role="img" aria-label="Arms of the Holy See during the Sede Vacante: an umbraculum of gold and red over two keys in saltire, the gold in bend over the silver in bend sinister, wards upward, bows joined by a gold cord with tassels"><title>Arms of the Holy See during the Sede Vacante: an umbraculum of gold and red over two keys in saltire, the gold in bend over the silver in bend sinister, wards upward, bows joined by a gold cord with tassels</title><defs><clipPath id="sv-dome"><path d="M28 60 C28 36 39 22 50 22 C61 22 72 36 72 60 Z"/></clipPath></defs><rect x="49.2" y="20" width="1.6" height="74" fill="var(--gilt)" stroke="var(--gilt-deep)" stroke-width=".5"/><g transform="translate(50,80) rotate(45)" fill="var(--hair)" stroke="var(--ink-2)" stroke-width=".8"><rect x="-2.2" y="-44" width="4.4" height="73"/><rect x="-4.6" y="-27" width="9.2" height="3.2"/><rect x="-4" y="23" width="8" height="3"/><path d="M2 -44 h10 v4 h-4 v3 h4 v5 h-10 z"/><path fill-rule="evenodd" d="M-8 36 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 z M-4 36 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 z"/></g><g transform="translate(50,80) rotate(-45) scale(-1,1)" fill="var(--gilt)" stroke="var(--gilt-deep)" stroke-width=".8"><rect x="-2.2" y="-44" width="4.4" height="73"/><rect x="-4.6" y="-27" width="9.2" height="3.2"/><rect x="-4" y="23" width="8" height="3"/><path d="M2 -44 h10 v4 h-4 v3 h4 v5 h-10 z"/><path fill-rule="evenodd" d="M-8 36 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 z M-4 36 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 z"/></g><path d="M24.5 105.5 C34 117 66 117 75.5 105.5" fill="none" stroke="var(--gilt-deep)" stroke-width="2.6" stroke-linecap="round"/><path d="M24.5 105.5 C34 117 66 117 75.5 105.5" fill="none" stroke="var(--gilt)" stroke-width="1.4" stroke-linecap="round"/><g fill="var(--gilt)" stroke="var(--gilt-deep)" stroke-width=".5"><path d="M48.6 115 L44.2 120.5"/><path d="M51.4 115 L55.8 120.5"/><circle cx="43.8" cy="121.2" r="1.5"/><path d="M42.4 122 L40.6 127.4 H47 L45.2 122 Z"/><circle cx="56.2" cy="121.2" r="1.5"/><path d="M54.8 122 L53 127.4 H59.4 L57.6 122 Z"/><circle cx="50" cy="114.2" r="2.4"/></g><g clip-path="url(#sv-dome)"><polygon points="50,18 -1.3,60 6.0,60" fill="var(--rubric)"/><polygon points="50,18 6.0,60 13.3,60" fill="var(--gilt)"/><polygon points="50,18 13.3,60 20.7,60" fill="var(--rubric)"/><polygon points="50,18 20.7,60 28.0,60" fill="var(--gilt)"/><polygon points="50,18 28.0,60 35.3,60" fill="var(--rubric)"/><polygon points="50,18 35.3,60 42.7,60" fill="var(--gilt)"/><polygon points="50,18 42.7,60 50.0,60" fill="var(--rubric)"/><polygon points="50,18 50.0,60 57.3,60" fill="var(--gilt)"/><polygon points="50,18 57.3,60 64.7,60" fill="var(--rubric)"/><polygon points="50,18 64.7,60 72.0,60" fill="var(--gilt)"/><polygon points="50,18 72.0,60 79.3,60" fill="var(--rubric)"/><polygon points="50,18 79.3,60 86.7,60" fill="var(--gilt)"/><polygon points="50,18 86.7,60 94.0,60" fill="var(--rubric)"/><polygon points="50,18 94.0,60 101.3,60" fill="var(--gilt)"/></g><path d="M28 60 C28 36 39 22 50 22 C61 22 72 36 72 60 Z" fill="none" stroke="var(--gilt-deep)" stroke-width=".9"/><g stroke="var(--gilt-deep)" stroke-width=".6"><path d="M28.0 60 h7.333333333333333 v3 q-3.6666666666666665 5 -7.333333333333333 0 z" fill="var(--gilt)"/><path d="M35.3 60 h7.333333333333333 v3 q-3.6666666666666665 5 -7.333333333333333 0 z" fill="var(--rubric)"/><path d="M42.7 60 h7.333333333333333 v3 q-3.6666666666666665 5 -7.333333333333333 0 z" fill="var(--gilt)"/><path d="M50.0 60 h7.333333333333333 v3 q-3.6666666666666665 5 -7.333333333333333 0 z" fill="var(--rubric)"/><path d="M57.3 60 h7.333333333333333 v3 q-3.6666666666666665 5 -7.333333333333333 0 z" fill="var(--gilt)"/><path d="M64.7 60 h7.333333333333333 v3 q-3.6666666666666665 5 -7.333333333333333 0 z" fill="var(--rubric)"/></g><rect x="49.3" y="6" width="1.4" height="12" fill="var(--gilt)" stroke="var(--gilt-deep)" stroke-width=".4"/><rect x="46.6" y="9" width="6.8" height="1.5" fill="var(--gilt)" stroke="var(--gilt-deep)" stroke-width=".4"/><circle cx="50" cy="19.5" r="2.8" fill="var(--gilt)" stroke="var(--gilt-deep)" stroke-width=".6"/></svg><figcaption>Sede vacante</figcaption></figure><div class="mast-t">'
   + '<nav class="crumbs" aria-label="Breadcrumb"><a href="' + esc(S.links.hub) + '" target="_blank" rel="noopener">Ordotools Collab</a><span aria-hidden="true">›</span><span>Project Dashboard</span></nav>'
   + '<h1>Project Dashboard</h1>'
   + '<p class="lede">The main job is an accurate Ordo: the generator naming the right feast on every day of every year. Everything below is measured against the reference calendars in the repository and ordered by how much accuracy it buys. The Divine Office and a seminary calendar follow in the future pipeline.</p>'
   + '<div class="metaline"><span>Architecture measured at <b class="mono">' + esc(S.snapshot.commit) + '</b> (' + esc(S.snapshot.committed) + ', v' + esc(S.snapshot.version) + ')</span>'
   + (S.accuracy ? '<span>Ordo accuracy <b>' + S.accuracy.sample.pct.toFixed(2) + '%</b> of sample days at <b class="mono">' + esc(S.accuracy.commit) + '</b></span>' : '')
   + (last ? '<span>Plan last saved <b>' + esc(last) + '</b></span>' : '') + '</div>'
   + '<nav class="quick" aria-label="Working pages"><a href="' + esc(S.links.hub) + '" target="_blank" rel="noopener"><span class="sym">←</span>Ordotools Collab</a><a href="' + esc(S.links.ide) + '" target="_blank" rel="noopener"><span class="sym">✠</span>Master IDE ↗</a><a href="../builder/" target="_blank" rel="noopener"><span class="sym">✠</span>Calendar builder ↗</a></nav>'
   + '</div></div></header>';
}

function meters(M){
  return '<section aria-labelledby="m-h"><div class="sh"><h2 id="m-h">How far from done</h2><p>Each meter weights the components of the Architecture Map by how much of the system rests on them, and discounts work built on unfinished foundations.</p></div>'
   + '<div class="meters">' + S.milestones.map(m => meter(m, M)).join('') + '</div>'
   + '<div class="system"><span>Whole system <b>' + pct(M.all.eff) + '%</b></span><span>Criteria met <b>' + M.all.met + ' of ' + M.all.total + '</b></span><span>Open integrity findings <b>' + S.findings.filter(f => !findDone(f)).length + ' of ' + S.findings.length + '</b></span></div></section>';
}
function meter(m, M){
  const A = m.phase === 'code' ? M.code : M.office;
  const end = D(m.date), start = D(m.start);
  const left = Math.round((end - TODAY)/DAY);
  const sc = sched(m.phase, TODAY);
  const gap = sc.actual - sc.planned;
  let st;
  if (TODAY < start) st = ['st-none', 'Starts ' + fmt(start)];
  else if (A.eff >= 0.999) st = ['st-good', 'Complete'];
  else if (gap >= -0.02) st = ['st-good', 'On schedule'];
  else if (gap >= -0.10) st = ['st-warn', Math.round(-gap*100) + ' pts behind plan'];
  else st = ['st-bad', Math.round(-gap*100) + ' pts behind plan'];
  const dueTxt = left > 0 ? '<b>' + left + ' days</b> to ' + fmtL(end) : left === 0 ? '<b>Due today</b>' : '<b>' + (-left) + ' days past</b> ' + fmtL(end);
  return '<article class="meter"><div class="meter-h"><h3>' + esc(m.name) + '</h3><span class="state ' + st[0] + '">' + st[1] + '</span></div>'
   + '<div class="due">' + dueTxt + '</div>'
   + '<div class="big"><span class="pct">' + pct(A.eff) + '<small>%</small></span><span class="cap">complete after weighting for dependencies</span></div>'
   + '<div class="bar" role="img" aria-label="' + pct(A.eff) + '% complete; ' + pct(A.share) + '% of criteria met; ' + pct(sc.planned) + '% of tasks planned by today">'
   + '<div class="fill" style="width:' + (A.eff*100).toFixed(1) + '%"></div>'
   + '<div class="tick" style="left:calc(' + (A.share*100).toFixed(1) + '% - 1px)"></div>'
   + (TODAY >= start ? '<div class="tick plan" style="left:calc(' + (sc.planned*100).toFixed(1) + '% - 1px)"></div>' : '') + '</div>'
   + '<div class="keys">'
   + '<div><i style="background:var(--ink)"></i><span>Dependency-weighted completion</span><span class="v">' + pct(A.eff) + '%</span></div>'
   + '<div><i style="background:var(--muted)"></i><span>Criteria met, unweighted (' + A.met + ' of ' + A.total + ')</span><span class="v">' + pct(A.share) + '%</span></div>'
   + '<div><i style="background:var(--rubric)"></i><span>Task work planned by today</span><span class="v">' + pct(sc.planned) + '%</span></div>'
   + '<div><i style="background:transparent;border:1px solid var(--line)"></i><span>Task work reported done</span><span class="v">' + pct(sc.actual) + '%</span></div>'
   + '</div>' + burn(m) + '</article>';
}
function burn(m){
  const start = D(m.start), end = D(m.date);
  const W = 320, H = 96, L = 30, R = 8, T = 8, B = 20;
  const x = t => L + (t - start)/(end - start) * (W - L - R);
  const y = v => T + (1 - v) * (H - T - B);
  const pts = []; const steps = 40;
  for (let i = 0; i <= steps; i++) { const t = start + (end - start) * i/steps; pts.push(x(t).toFixed(1) + ',' + y(sched(m.phase, t).planned).toFixed(1)); }
  const sc = sched(m.phase, clamp(TODAY, start, end));
  const tx = x(clamp(TODAY, start, end));
  let s = '<svg class="burn" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Planned task work over the phase, with today\'s reported work">';
  [0, .5, 1].forEach(v => { s += '<line x1="' + L + '" x2="' + (W-R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)" stroke-width="1"/><text x="' + (L-6) + '" y="' + (y(v)+4) + '" text-anchor="end">' + (v*100) + '%</text>'; });
  s += '<polygon points="' + x(start) + ',' + y(0) + ' ' + pts.join(' ') + ' ' + x(end) + ',' + y(0) + '" fill="var(--rubric-soft)" stroke="none"/>';
  s += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="var(--rubric)" stroke-width="1.5"/>';
  if (TODAY >= start && TODAY <= end) {
    s += '<line x1="' + tx + '" x2="' + tx + '" y1="' + T + '" y2="' + (H-B) + '" stroke="var(--muted)" stroke-dasharray="2 3"/>';
    s += '<circle cx="' + tx + '" cy="' + y(sc.actual) + '" r="4" fill="var(--ink)" stroke="var(--surface)" stroke-width="1.5"/>';
  }
  s += '<text x="' + L + '" y="' + (H-4) + '">' + fmt(start) + '</text><text x="' + (W-R) + '" y="' + (H-4) + '" text-anchor="end">' + fmt(end) + '</text>';
  return s + '</svg>';
}
