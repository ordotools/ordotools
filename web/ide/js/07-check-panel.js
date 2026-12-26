  /* ---------- check panel ---------- */
  const panK=$('panel-check'), tabK=$('tab-check');
  function showCheck(){
    if(activeIdx>=0) saveScroll(); else if(activeIdx===-1) overviewY=window.scrollY;
    activeIdx=-2; panO.hidden=true; panC.hidden=true; $('panel-ref').hidden=true; panP.hidden=true; panK.hidden=false; renderTabs(); window.scrollTo(0,0); renderCheckFiles();
  }
  tabK.addEventListener('click',showCheck);
  function updateCheckBadge(){ const n=changedFiles().length; tabK.querySelector('.n').textContent=n||'' }
  function changedFiles(){ const ps=[...new Set(Store.all().filter(d=>d.status==='applied').map(d=>d.path))]; return ps.filter(p=>{ const dr=buildDraft(p); return dr.lines.map(l=>l.t).join('\n')!==linesOf(p).join('\n') }).sort() }
  function draftText(p){ return buildDraft(p).lines.map(l=>l.t).join('\n')+'\n' }
  function renderCheckFiles(){
    const el=$('ck-files'); if(!el) return; const cf=changedFiles();
    $('ck-patch').disabled=!cf.length;
    el.innerHTML=cf.length?'<ul class="cfl">'+cf.map(p=>{ const dr=buildDraft(p); const ops=diff(linesOf(p),dr.lines.map(l=>l.t)); const add=ops.filter(o=>o[0]==='+').length, del=ops.filter(o=>o[0]==='-').length;
      const srcs=[...new Set(dr.applied.map(d=>d.source==='claude'?'claude':'self'))];
      return '<li><button type="button" class="linkbtn" data-open="'+esc(p)+'">'+esc(p)+'</button><span class="dd"><span class="pl">+'+add+'</span> <span class="mi">\u2212'+del+'</span></span>'+srcs.map(s=>'<span class="srcdot '+s+'">'+(s==='claude'?'Claude':'You')+'</span>').join('')+(dr.clashes.length?'<span class="warn">'+dr.clashes.length+' overlapping skipped</span>':'')+'<button type="button" class="mini" data-copyfile="'+esc(p)+'">Copy file</button></li>' }).join('')+'</ul>'
      :'<p class="empty small">No drafted files yet. Apply a suggestion in a file\u2019s Drafts column and it shows up here. A check with no drafts tests the original code.</p>';
  }
  $('ck-files').addEventListener('click',e=>{ const b=e.target.closest('[data-copyfile]'); if(b) copyText(draftText(b.dataset.copyfile),baseName(b.dataset.copyfile)) });
  $('ck-patch').addEventListener('click',()=>{
    const patch=changedFiles().map(p=>unifiedDiff(p,linesOf(p),buildDraft(p).lines.map(l=>l.t))).join('');
    copyText(patch,'Patch');
  });
  /* dioceses from the repository */
  const dios=FILES.map(f=>f.p).filter(p=>/sanctoral\/diocese\/[a-z]+\.py$/.test(p)&&!/(__init__|nameofdiocese)/.test(p)).map(p=>baseName(p).replace('.py','')).sort((a,b)=>(a!=='roman')-(b!=='roman')||a.localeCompare(b));
  $('ck-dio').innerHTML=dios.map(d=>'<label><input type="checkbox" value="'+d+'"'+(d==='roman'?' checked':'')+'> '+d+'</label>').join('');
  $('ck-year').value=new Date().getFullYear();

  /* ---------- one Python for the page: the check and the Ordo take turns in the same worker ----------
     A job's clock starts when Python takes it up; starting Python has its own, longer one. When a job runs
     over, Python is restarted and only the jobs that were waiting behind it are sent again. */
  const PY={w:null,seq:0,jobs:new Map(),info:null};
  let pyInfo=null;
  const PY_START=180000;
  function pyStop(){ const w=PY.w; PY.w=null; if(w){ w.onmessage=w.onerror=null; try{ w.terminate() }catch(e){} } PY.jobs.forEach(j=>clearTimeout(j.t)) }
  function pyWorker(){
    if(PY.w) return PY.w;
    const w=PY.w=new Worker('py/worker.js');
    w.onmessage=e=>{ const m=e.data;
      if(m.type==='progress'){ const j=PY.now?PY.jobs.get(PY.now):null; (j?[j]:[...PY.jobs.values()]).forEach(x=>x.step(m.msg)); return }
      const j=PY.jobs.get(m.id); if(!j) return;
      if(m.type==='start'){ PY.now=m.id; pyClock(m.id,j,j.ms); return }
      clearTimeout(j.t); PY.jobs.delete(m.id); PY.now=0;
      if(m.type==='error') j.rej(new Error(m.msg)); else { PY.info=pyInfo=m.info; j.res(m) } };
    w.onerror=e=>{ e.preventDefault&&e.preventDefault(); const msg=(e&&e.message)||'The Python worker failed to start'; pyStop(); PY.now=0; const js=[...PY.jobs.values()]; PY.jobs.clear(); js.forEach(j=>j.rej(new Error(msg))) };
    return w;
  }
  function pyClock(id,j,ms){
    clearTimeout(j.t);
    j.t=setTimeout(()=>{ PY.jobs.delete(id); pyStop(); PY.now=0;
      j.rej(new Error('Stopped after '+Math.round(ms/1000)+' s. The code may be stuck in a loop, or the runtime is still downloading on a slow connection; run it again.'));
      PY.jobs.forEach((x,k)=>{ pyClock(k,x,PY_START); pyWorker().postMessage(x.msg) }) },ms);
  }
  function pyCall(msg,ms,step){
    return new Promise((res,rej)=>{
      let w; try{ w=pyWorker() }catch(err){ rej(err); return }
      const id=++PY.seq, j={res,rej,ms,step:step||(()=>{}),msg:Object.assign({id},msg)};
      PY.jobs.set(id,j); pyClock(id,j,PY_START); w.postMessage(j.msg);
    });
  }
  const ckHash=s=>{ let h=0x811c9dc5; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619) } return (h>>>0).toString(36) };
  const ckDataKey=files=>ckHash(Object.keys(files).filter(k=>/^data\//.test(k)||k==='build_database.py'||k==='ordotools/tools/db.py').sort().map(k=>k+'\u0000'+files[k]).join('\u0001'));
  const baseTree=()=>{ const o={}; FILES.forEach(f=>{ if(/\.(py|txt|json|yaml|yml|csv|cfg|toml|sql)$/.test(f.p)) o[f.p]=f.code }); return o };
  let busy=false;
  function problems(r){
    const P=[];
    (r.syntax||[]).forEach(x=>P.push(Object.assign({cat:'Syntax',frames:[{p:x.p,line:x.line,fn:'<syntax>',src:x.src}]},x)));
    (r.lint||[]).filter(x=>x.sev==='error').forEach(x=>P.push(Object.assign({cat:'Lint',type:x.code,key:'lint|'+x.p+'|'+x.code+'|'+x.msg,frames:[{p:x.p,line:x.line,fn:'',src:linesOf(x.p)[x.line-1]||''}]},x)));
    (r.imports||[]).filter(x=>!x.ok).forEach(x=>P.push(Object.assign({cat:'Import'},x)));
    (r.runs||[]).filter(x=>!x.ok).forEach(x=>P.push(Object.assign({cat:'Calendar build'},x)));
    (r.tests||[]).filter(x=>!x.ok).forEach(x=>P.push(Object.assign({cat:'Test'},x)));
    P.forEach(x=>{ if(!x.key) x.key=x.cat+'|'+x.where+'|'+x.type+'|'+x.p });
    return P;
  }
  function probHtml(x,cls){
    const fr=(x.frames||[]).slice(-5);
    return '<li class="pb '+cls+'"><div class="pbh"><span class="cat">'+esc(x.cat)+'</span><b>'+esc(x.type||'')+'</b> <span class="msg">'+esc(x.msg||'')+'</span></div>'
      +(x.where?'<div class="pbw">'+esc(x.where)+'</div>':'')
      +(fr.length?'<ol class="frames">'+fr.map(f=>'<li><button type="button" class="sym ext" data-go="'+esc(f.p)+'" data-line="'+(f.line||1)+'">'+esc(fileLabel(f.p))+':'+f.line+'</button> <span class="fn">'+esc(f.fn||'')+'</span> <code>'+esc(f.src||'')+'</code></li>').join('')+'</ol>':'')
      +(cls!=='fixed'?'<button type="button" class="mini ask" data-ask="'+esc(x.key)+'">Ask Claude to fix</button>':'')+'</li>';
  }
  let probIndex=new Map();
  function renderResults(out,opts,cf,ms){
    const B=out.base, D=out.draft||null;
    const pb=problems(B), pd=D?problems(D):null;
    probIndex=new Map(); (pd||pb).forEach(x=>probIndex.set(x.key,x)); pb.forEach(x=>{ if(!probIndex.has(x.key)) probIndex.set(x.key,x) });
    const kb=new Set(pb.map(x=>x.key));
    let html='';
    const runLine=(r,label)=>'<div class="runs"><span class="rl">'+label+'</span>'+(r.runs||[]).map(x=>'<span class="rn '+(x.ok?'ok':'bad')+'">'+esc(x.where.replace('LiturgicalCalendar','Calendar').replace('.build()',''))+' \u00b7 '+(x.ok?x.days+' days':(x.type||'failed'))+'</span>').join('')
      +'<span class="rn '+((r.tests||[]).every(t=>t.ok)?'ok':'bad')+'">tests '+(r.tests||[]).filter(t=>t.ok).length+'/'+(r.tests||[]).length+' pass</span><span class="rn">'+(r.wall||r.ms)+' ms</span></div>';
    if(D){
      const kd=new Set(pd.map(x=>x.key));
      const fixed=pb.filter(x=>!kd.has(x.key)), still=pd.filter(x=>kb.has(x.key)), added=pd.filter(x=>!kb.has(x.key));
      const verdict=added.length?'The draft introduces '+added.length+' new problem'+(added.length===1?'':'s')+'.':pd.length?'The draft fixes '+fixed.length+' of '+pb.length+' problem'+(pb.length===1?'':'s')+'; '+pd.length+' remain.':'The draft passes every check that ran'+(fixed.length?', fixing '+fixed.length+' problem'+(fixed.length===1?'':'s')+' in the original':'')+'.';
      html+='<p class="verdict '+(added.length?'bad':pd.length?'mid':'ok')+'">'+verdict+'</p>'+runLine(B,'Original')+runLine(D,'Draft');
      if(added.length) html+='<h3>New in the draft</h3><ul class="pbl">'+added.map(x=>probHtml(x,'new')).join('')+'</ul>';
      if(fixed.length) html+='<h3>Fixed by the draft</h3><ul class="pbl">'+fixed.map(x=>probHtml(x,'fixed')).join('')+'</ul>';
      if(still.length) html+='<h3>Still failing</h3><ul class="pbl">'+still.map(x=>probHtml(x,'still')).join('')+'</ul>';
      lastCheck={label:'drafted files',python:pyInfo&&pyInfo.python,problems:pd.slice(0,12).map(slim)};
    } else {
      html+='<p class="verdict '+(pb.length?'mid':'ok')+'">'+(pb.length?pb.length+' problem'+(pb.length===1?'':'s')+' in the original code. No drafted files yet, so there is nothing to compare.':'The original code passes every check that ran.')+'</p>'+runLine(B,'Original');
      if(pb.length) html+='<h3>Problems</h3><ul class="pbl">'+pb.map(x=>probHtml(x,'still')).join('')+'</ul>';
      lastCheck={label:'original files',python:pyInfo&&pyInfo.python,problems:pb.slice(0,12).map(slim)};
    }
    const warnB=(B.lint||[]).filter(x=>x.sev==='warn'), warnD=D?(D.lint||[]).filter(x=>x.sev==='warn'):null;
    const W=warnD||warnB;
    if(W.length) html+='<details class="warns"><summary>'+W.length+' lint warning'+(W.length===1?'':'s')+' in '+(D?'drafted':'checked')+' files'+(warnD?' ('+(warnD.length-warnB.length>=0?'+':'')+(warnD.length-warnB.length)+' vs original)':'')+'</summary><ul>'+W.slice(0,80).map(x=>'<li><button type="button" class="sym ext" data-go="'+esc(x.p)+'" data-line="'+x.line+'">'+esc(fileLabel(x.p))+':'+x.line+'</button> '+esc(x.msg)+'</li>').join('')+'</ul></details>';
    const samp=((D||B).runs||[]).find(r=>r.ok&&r.sample&&r.sample.length);
    if(samp) html+='<details class="warns"><summary>First days of the built calendar</summary><pre class="samp">'+esc(samp.sample.join('\n'))+'</pre></details>';
    const log=(D||B).log; if(log&&log.trim()) html+='<details class="warns"><summary>Program output</summary><pre class="samp">'+esc(log.slice(-4000))+'</pre></details>';
    $('ck-out').innerHTML=html;
    $('ck-status').textContent='Ran with Python '+(pyInfo&&pyInfo.python||'3.12')+' (Pyodide '+(pyInfo&&pyInfo.pyodide||'')+') in '+(ms/1000).toFixed(1)+' s \u00b7 '+opts.files.length+' file'+(opts.files.length===1?'':'s')+' linted \u00b7 calendar year '+opts.year;
    try{ localStorage.setItem('ordo.lastCheck',JSON.stringify(lastCheck)) }catch(e){}
  }
  function slim(x){ return {type:x.type,msg:x.msg,where:x.where,p:x.p,line:x.line,frames:(x.frames||[]).slice(-6)} }
  $('ck-out').addEventListener('click',e=>{ const b=e.target.closest('[data-ask]'); if(!b) return; const x=probIndex.get(b.dataset.ask); if(x) Drafts.askAbout(slim(x)) });

  Store.connect();
  updateCheckBadge();
