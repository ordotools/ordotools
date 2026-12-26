  const DATA = JSON.parse(document.getElementById('files-data').textContent);
  const FILES = DATA.files, SYMS = DATA.syms, EDGES = DATA.edges;
  const BY = new Map(FILES.map(f => [f.p, f]));
  const LS=(DATA.meta&&DATA.meta.last_sync)||null;   /* what the last sync from GitHub changed */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const store = {get(k){try{return localStorage.getItem(k)}catch(e){return null}}, set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const baseName = p => p.split('/').pop();
  const _bc = {}; FILES.map(f=>f.p).forEach(p=>{const b=baseName(p);_bc[b]=(_bc[b]||0)+1});
  const fileLabel = p => { const a=p.split('/'); return _bc[a[a.length-1]]>1 && a.length>1 ? a[a.length-2]+'/'+a[a.length-1] : a[a.length-1] };

  /* ---------- graph indexes ---------- */
  const outE = SYMS.map(()=>[]), inE = SYMS.map(()=>[]), edgesByFile = new Map(), symsByFile = new Map();
  EDGES.forEach(e=>{ outE[e[0]].push(e); inE[e[1]].push(e); const p=SYMS[e[0]].p; if(!edgesByFile.has(p)) edgesByFile.set(p,[]); edgesByFile.get(p).push(e) });
  SYMS.forEach((s,i)=>{ s.i=i; if(!symsByFile.has(s.p)) symsByFile.set(s.p,[]); symsByFile.get(s.p).push(s) });
  symsByFile.forEach(a=>a.sort((x,y)=>x.s-y.s));
  const dispQ = s => s.q==='<module>' ? 'module code' : s.q==='<page>' ? 'page' : s.q + ((s.k==='func'||s.k==='method')?'()':'');
  const shortQ = s => { if(s.q.startsWith('<')) return dispQ(s); const parts=s.q.split('.'); const n=parts.length>2?parts.slice(-2).join('.'):s.q; return n+((s.k==='func'||s.k==='method')?'()':'') };
  const symBtn = (s, line, extra='') => {
    const ext = extra.includes('ext');
    return '<button type="button" class="sym '+extra+'" data-go="'+esc(s.p)+'" data-line="'+(line||s.s)+'" title="'+esc(s.p+':'+(line||s.s)+' \u00b7 '+dispQ(s))+'">'+esc(shortQ(s))+(ext?' <span class="f">'+esc(baseName(s.p))+'</span>':'')+'</button>';
  };

  /* routes: shortest caller chains back to entry points */
  function routesTo(id, maxRoutes=3){
    const prev=new Map([[id,null]]), q=[id], roots=[];
    while(q.length && roots.length<maxRoutes){
      const v=q.shift();
      const callers=[...new Set(inE[v].map(e=>e[0]))];
      if(!callers.length && v!==id){roots.push(v);continue}
      for(const c of callers){ if(!prev.has(c)){prev.set(c,v);q.push(c)} }
      if(prev.size>4000) break;
    }
    return roots.map(r=>{const path=[];let v=r;while(v!==null){path.push(v);v=prev.get(v)}return path});
  }

  /* ---------- occurrence matrix ---------- */
  const rows=["Duplex I cl (2,5,6,7)","Duplex II cl (10)","Dies Oct. communis (13)","Duplex majus (11,14)","Duplex minus (15)","Semiduplex (16)","Infra Oct. communem (18)","Vigilia (19)","Dies Oct. simplex (20)","Simplex (22)"];
  const two=["Dominica I cl (1)","Dominica II cl (8)","Dom. minor / Vig. Epiph (12)","Feria privil. / Vig I cl (3)","Duplex I cl (2,5,6,7)","Duplex II cl (10)","Dies Oct. II ord (4)","Dies Oct. III ord (13)","Duplex majus (11,14)","Duplex minus (15)","Semiduplex (16)","Infra Oct. II ord (9)","Infra Oct. III ord (17)","Infra Oct. communem (18)","Feria major (19)","Dies Oct. simplex (20)","S. Maria in Sabbato (21)"];
  const T=[[0,1,3,1,3,3,3,3,3,3,6,5,8,6,3,3,6],[0,3,3,1,3,6,3,3,3,3,6,8,6,6,3,6,6],[0,3,3,3,3,4,3,3,3,7,4,4,4,0,4,4,4],[0,3,3,3,3,4,3,3,7,4,4,4,4,4,4,4,4],[0,3,3,3,3,4,3,7,4,4,4,4,4,4,4,4,4],[0,3,3,3,3,4,7,4,4,4,4,4,4,4,4,4,4],[0,3,3,7,4,4,4,4,4,4,4,2,2,0,4,4,4],[0,3,2,4,4,4,4,4,4,4,4,4,2,2,0,0,0],[0,7,4,4,4,4,4,4,4,4,0,4,2,0,4,4,4],[4,4,4,4,4,4,4,4,4,4,4,4,2,4,4,4,4]];
  const out={0:"No rule: the incoming (row) feast is returned and the column feast is dropped",1:"Row feast wins outright",2:"Column feast wins outright",3:"Row wins, column commemorated",4:"Column wins, row commemorated",5:"Row wins, column transferred",6:"Column wins, row transferred",7:"Nobility decides, loser commemorated",8:"Nobility decides, loser transferred"};
  let h='<thead><tr><td></td>';
  for(let c=0;c<17;c++) h+='<th scope="col"><span>'+two[16-c]+'</span></th>';
  h+='</tr></thead><tbody>';
  T.forEach((r,i)=>{h+='<tr><th scope="row">'+rows[i]+'</th>';r.forEach((v,c)=>{h+='<td class="o'+v+'" title="'+rows[i]+' meets '+two[16-c]+': '+out[v]+'">'+v+'</td>'});h+='</tr>'});
  document.getElementById('matrix').innerHTML=h+'</tbody>';
  document.getElementById('outcomes').innerHTML=Object.keys(out).map(k=>'<div><span class="k o'+k+'">'+k+'</span><span>'+out[k]+'</span></div>').join('');

  /* ---------- findings ---------- */
  const F=[
   ["break","Legacy repositories target tables that no longer exist","temporal_repo.py and sanctoral_repo.py query temporal_feasts (absent) and the old wide sanctoral_feasts_new layout. The shipped DB has the narrow unified feasts table, so both fail if anything calls them; nothing on the runtime path does since the web admin that used them was removed in 34c6497. migration_scripts/ write the same old layout."],
   
   ["break","Diocese codes are empty","Every dioceses.code is NULL in the database, so dioceses_repo lookups by code and every web filter keyed on code return nothing. The engine is unaffected because FeastsRepository resolves dioceses by name_english."],
   ["break","Two calendar modules cannot load","rennes.py imports a 'france' country module that does not exist and builds fifty dates with month=0, which raises ValueError (Rennes now exists as data/dioceses/rhendonensis.yaml, so the YAML path works). hispaniae.py is named 'Australiae' and defines 31 July twice; in YAML, hispaniae.yaml holds a single nameless entry with no id, which build_database skips with a warning."],
   ["break","A Sunday on 30 December drops the day","temporal.py now lists the days after Christmas as St Thomas (29th), the sixth day within the Octave (30th) and St Sylvester (31st), but the Sunday rule still turns position 5 into a D_ id. When 30 December is a Sunday the temporal map asks for D_8_Chritmas_f6, which the YAML does not define, so build() leaves the day out and the year has 364 days (365 in a leap year). This happens in every year whose 30 December is a Sunday: 29 of the years 1900 to 2100, among them 2029, 2035 and 2040. The reference years expect Dominica infra Octavam Nativitatis on that day."],
   ["logic","build() returns a tuple","seasonal_commemorations() returns a tuple, so LiturgicalCalendar.build() does too, while the test asserts a list."],
   ["logic","Outcome 0 silently drops the existing feast","rank() now ends with ranked = one for any unmapped outcome, so the incoming feast replaces whatever held the date, with no commemoration and no transfer. The comment says this may sometimes be invalid. The anticipation branch in main.py (the -1 key) and sorted_feasts() can no longer be reached."],
   ["logic","Transfer queue and Fidelium month list are module globals","rank.transferred_feasts and commemorations.MONTH live at module level. Building more than one calendar in a process carries pending transfers and 'Fidelium already said' months from one year into the next."],
   ["logic","Introits after Pentecost are shifted by one Sunday","temporal_data.py indexes PENTECOST_MASSES with date-5, but index 0 is the 4th Sunday. Sunday 4 gets 'Dicit Dominus' and every later Sunday gets the previous Sunday's introit. temporal_cycle.yaml inherited the shift."],
   ["logic","Leap years are not handled","roman.py has a leap-year table (St Matthias on 25 February and the days after), but nothing calls leapyear(), and build_database stores fixed month/day assignments."],
   ["logic","Country calendars are not applied to dioceses","get_feasts_for_date selects only the named diocese plus 'Roman'. build_database loads country files as rows in dioceses, so Australiae feasts never reach Melbourne or Maitland. The country argument of LiturgicalCalendar is ignored."],
   ["logic","Edge cases in rank()","An incoming Our Lady's Saturday meeting a simplex or feria leaves nothing assigned and rank() returns None. position_two() returns 0 both for Our Lady's Saturday and for any unknown rank. Fidelium's Monday rule compares a string with an integer and never runs."],
   ["debt","Tests check attributes the Feast class no longer has","test_calendar_types asserts rank_n and rank_v; the dataclass uses rank_numeric and rank_verbose. test_basic only constructs calendars and never calls build()."],
   ["debt","Dead or broken modules beside live ones","algorithm.py references properties it never defines. tools/sanctoral_repo.py targets a sanctoral_feasts table. run.py keeps a num_coms helper that reads removed com_1 slots, although the rest of run.py now reads commemorations[i].name."],
   ["debt","Packaging and CI","models.py needs pydantic, which requirements.txt does not list; setup.cfg installs only python-dateutil and does not ship the SQLite file. The pylint workflow tests Python 3.8 and 3.9, but dataclass(slots=True) needs 3.10. The Pages workflow deploys ./output/html/, which nothing creates."],
   ["logic","Commemoration ids are mixed types and one write path is broken","Hydration stores ids as strings, commemorations.py stores ints (for example 99912), and the Fidelium duplicate check compares with str(99912). FeastsRepository.save_feast lists no commemorations column in its INSERT but sets it in DO UPDATE, so a conflicting upsert would null it. Neither is used by the engine."],
   ["debt","Stale TODO and unused code after the commemoration change","main.py still says \u201cTODO: add the translations for the commemorations\u201d directly above code that does it. commemorate() in rank.py still builds a com_data dict it no longer uses."],
   ["debt","Query pattern per build","A year costs roughly 365 get_feast calls, 365 date lookups and one translation query per day. Each repository opens its own connection and re-runs init_db; the translations connection is never closed."]
  ];
  const lab={break:["Breaks","c-break"],logic:["Logic","c-logic"],debt:["Debt","c-debt"]};
  document.getElementById('findings-list').innerHTML=F.map(f=>'<div class="finding"><span class="chip '+lab[f[0]][1]+'" data-gl="integrity:'+f[0]+'">'+lab[f[0]][0]+'</span><div><span class="t">'+f[1]+'</span><span class="d">'+f[2]+'</span></div></div>').join('');

  /* ---------- module index ---------- */
  const S={run:["Runtime","c-run"],build:["Build-time","c-build"],legacy:["Legacy","c-debt"],broken:["Broken","c-break"],unused:["Unused","c-debt"],tool:["Tooling","c-tool"]};
  const tb=document.querySelector('#mods tbody'), fl=document.getElementById('filters');
  let cur='all';
  function drawMods(){
    tb.innerHTML=FILES.filter(r=>cur==='all'||r.st===cur).map(r=>'<tr data-open="'+esc(r.p)+'"><td><button type="button" class="linkbtn" data-open="'+esc(r.p)+'">'+esc(r.p)+'</button></td><td><span class="chip '+S[r.st][1]+'" data-gl="status:'+r.st+'">'+S[r.st][0]+'</span>'+(r.upd&&LS?'<span class="chip c-upd" title="Changed in the sync to '+esc(LS.to)+'">changed</span>':'')+'</td><td>'+r.role+'</td></tr>').join('');
  }
  const keys=['all','run','build','legacy','broken','unused','tool'];
  fl.innerHTML=keys.map(k=>{const n=k==='all'?FILES.length:FILES.filter(r=>r.st===k).length;return '<button type="button" id="f-'+k+'" data-k="'+k+'" aria-pressed="'+(k==='all')+'">'+(k==='all'?'All':S[k][0])+' \u00b7 '+n+'</button>'}).join('');
  fl.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;cur=b.dataset.k;fl.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));drawMods()});
  drawMods();

  /* ---------- symbol name resolution for prose ---------- */
  const byName=new Map();
  SYMS.forEach(s=>{ if(s.q.startsWith('<')) return; const last=s.q.split('.').pop(); [s.q,last].forEach(n=>{ if(!byName.has(n)) byName.set(n,[]); byName.get(n).push(s) }) });
  function resolveName(t, p){
    const n=t.replace(/\(\)$/,'').trim(); if(!/^[A-Za-z_][\w.]*$/.test(n)) return null;
    const c=byName.get(n); if(!c) return null;
    const own=c.filter(s=>s.p===p); if(own.length===1) return own[0];
    const fns=c.filter(s=>s.k!=='var'); if(fns.length===1) return fns[0];
    if(c.length===1) return c[0];
    return null;
  }
  const baseMap=new Map(); FILES.forEach(f=>{const b=baseName(f.p); baseMap.set(b, baseMap.has(b)?null:f.p); baseMap.set(f.p,f.p)});
  function linkCodes(root, p){
    root.querySelectorAll('code').forEach(c=>{
      if(c.dataset.open||c.dataset.go) return;
      const t=c.textContent.trim();
      const fp=baseMap.get(t)||baseMap.get(t.replace(/^ordotools\//,''));
      if(fp){c.classList.add('linked');c.dataset.open=fp;c.tabIndex=0;c.setAttribute('role','link');c.title='Open '+fp;return}
      if(/\(\)$/.test(t)||/^[A-Z]\w+$/.test(t)){
        const s=resolveName(t,p);
        if(s){c.classList.add('linked');c.dataset.go=s.p;c.dataset.line=s.s;c.tabIndex=0;c.setAttribute('role','link');c.title='Go to '+s.p+':'+s.s}
      }
    });
  }
  linkCodes(document.getElementById('panel-overview'), null);

  /* ---------- call routes (overview) ---------- */
  const roots=SYMS.filter(s=>!inE[s.i].length && outE[s.i].length);
  const nCross=EDGES.filter(e=>SYMS[e[0]].p!==SYMS[e[1]].p).length;
  document.getElementById('graph-facts').innerHTML='<span><b>'+SYMS.length+'</b> symbols</span><span><b>'+EDGES.length+'</b> calls and references</span><span><b>'+nCross+'</b> cross-file</span><span><b>'+roots.length+'</b> entry points</span>';
  const groupOf=s=>{const f=BY.get(s.p); if(s.k==='page') return 'Web pages'; if(s.p.startsWith('web_interface/')) return 'Web app'; if(f&&f.st==='run') return 'Engine'; if(s.p.startsWith('tests/')||/^(test|run|benchmark|extendedRun|liturgical_profile_test|profiledRun)\.py$/.test(s.p)) return 'Scripts and tests'; if(f&&(f.st==='build')) return 'Build pipeline'; return 'Legacy, migrations and other'};
  const order=['Scripts and tests','Engine','Web pages','Web app','Build pipeline','Legacy, migrations and other'];
  const grouped={}; roots.forEach(s=>{(grouped[groupOf(s)]=grouped[groupOf(s)]||[]).push(s)});
  function treeItem(e, ancestors){
    const t=SYMS[e[1]]; const kids=outE[t.i];
    const cyc=ancestors.includes(t.i);
    return '<li data-sid="'+t.i+'" data-anc="'+ancestors.concat(t.i).join(',')+'"><div class="trow"><button type="button" class="tog'+(kids.length&&!cyc?'':' leaf')+'" aria-expanded="false" aria-label="Expand">\u25b8</button>'+symBtn(t,t.s,'ext')+'<span class="ln2">called at '+esc(baseName(SYMS[e[0]].p))+':'+e[2]+'</span>'+(cyc?'<span class="cyc">recursive</span>':'')+'</div></li>';
  }
  function childrenHtml(id, anc){
    const seen=new Set(); const items=[];
    outE[id].slice().sort((a,b)=>a[2]-b[2]).forEach(e=>{ if(seen.has(e[1])) return; seen.add(e[1]); items.push(treeItem(e,anc)) });
    return '<ul class="tree">'+items.join('')+'</ul>';
  }
  document.getElementById('route-roots').innerHTML=order.filter(g=>grouped[g]).map(g=>'<div class="rgroup"><h3>'+g+'</h3><ul class="tree">'+grouped[g].sort((a,b)=>a.p.localeCompare(b.p)||a.s-b.s).map(s=>'<li data-sid="'+s.i+'" data-anc="'+s.i+'"><div class="trow"><button type="button" class="tog" aria-expanded="false" aria-label="Expand">\u25b8</button>'+symBtn(s,s.s,'ext')+'<span class="ln2">'+outE[s.i].length+' calls</span></div></li>').join('')+'</ul></div>').join('');
  document.getElementById('route-roots').addEventListener('click',e=>{
    const b=e.target.closest('.tog'); if(!b||b.classList.contains('leaf')) return;
    const li=b.closest('li'); const open=b.getAttribute('aria-expanded')==='true';
    if(open){ li.querySelector(':scope > ul')?.remove(); b.setAttribute('aria-expanded','false'); b.textContent='\u25b8'; return }
    li.insertAdjacentHTML('beforeend', childrenHtml(+li.dataset.sid, li.dataset.anc.split(',').map(Number)));
    b.setAttribute('aria-expanded','true'); b.textContent='\u25be';
  });
