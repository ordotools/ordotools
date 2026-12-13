/* ---------- measurement ---------- */
const taskById = () => Object.fromEntries(S.tasks.map(t => [t.id, t]));
function critVal(c){
  if (c.ok) return 1;
  let v = 0;
  for (const t of S.tasks) if ((t.crit||[]).includes(c.id)) v = Math.max(v, (t.progress||0)/100);
  return v;
}
function measure(){
  const by = Object.fromEntries(S.components.map(c => [c.id, c]));
  const own = {}, eff = {}, w = {}, met = {};
  S.components.forEach(c => {
    const vals = c.crit.map(critVal);
    own[c.id] = vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length : 0;
    met[c.id] = [vals.filter(v => v >= 1).length, vals.length];
  });
  const ef = (id, stack) => {
    if (id in eff) return eff[id];
    if (stack.has(id)) return own[id];
    stack.add(id);
    const ds = by[id].deps.filter(d => by[d]);
    const m = ds.length ? ds.reduce((a,d)=>a+ef(d, stack),0)/ds.length : 1;
    stack.delete(id);
    return eff[id] = own[id] * (ds.length ? 0.5 + 0.5*m : 1);
  };
  const rev = {};
  S.components.forEach(c => c.deps.forEach(d => (rev[d] = rev[d] || []).push(c.id)));
  const dependents = id => { const s = new Set(), st = [id]; while (st.length) for (const x of rev[st.pop()]||[]) if (!s.has(x)) { s.add(x); st.push(x); } return s.size; };
  S.components.forEach(c => { ef(c.id, new Set()); w[c.id] = 1 + dependents(c.id); });
  const agg = ph => {
    const cs = S.components.filter(c => !ph || c.phase === ph);
    const W = cs.reduce((a,c)=>a+w[c.id],0);
    let cm = 0, ct = 0; cs.forEach(c => { cm += met[c.id][0]; ct += met[c.id][1]; });
    return { eff: cs.reduce((a,c)=>a+w[c.id]*eff[c.id],0)/W,
             own: cs.reduce((a,c)=>a+w[c.id]*own[c.id],0)/W,
             share: ct ? cs.reduce((a,c)=>a + c.crit.reduce((x,k)=>x+critVal(k),0),0)/ct : 0,
             met: cm, total: ct };
  };
  return { own, eff, w, met, code: agg('code'), office: agg('office'), all: agg() };
}
function sched(ph, at){
  const ts = S.tasks.filter(t => t.phase === ph);
  let tot = 0, pl = 0, ac = 0;
  ts.forEach(t => { const dur = Math.max(1, (D(t.end)-D(t.start))/DAY + 1); tot += dur;
    pl += dur * clamp(((at - D(t.start))/DAY + 1)/dur, 0, 1); ac += dur * (t.progress||0)/100; });
  return { planned: tot ? pl/tot : 0, actual: tot ? ac/tot : 0 };
}
function analyse(){
  const by = taskById(), succ = {};
  S.tasks.forEach(t => (t.deps||[]).forEach(d => (succ[d] = succ[d] || []).push(t)));
  const ms = Object.fromEntries(S.milestones.map(m => [m.phase, D(m.date)]));
  const LF = {};
  const lf = (t, st) => {
    if (t.id in LF) return LF[t.id];
    if (st.has(t.id)) return ms[t.phase];
    st.add(t.id);
    let v = ms[t.phase];
    for (const s of succ[t.id]||[]) v = Math.min(v, lf(s, st) - (D(s.end) - D(s.start)) - DAY);
    st.delete(t.id);
    return LF[t.id] = v;
  };
  S.tasks.forEach(t => {
    t._slack = Math.round((lf(t, new Set()) - D(t.end))/DAY);
    t._crit = t._slack <= 1 && (t.progress||0) < 100;
    t._clash = (t.deps||[]).filter(d => by[d] && D(by[d].end) >= D(t.start)).map(d => d);
    t._overdue = (t.progress||0) < 100 && D(t.end) < TODAY;
  });
}
