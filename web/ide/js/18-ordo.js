  /* =====================================================================
     Check > Ordo: the calendar as the code stands, made by running run.py
     in the browser (database rebuilt from the YAML), laid out after
     ordotools.org. It is prepared in the background and kept current as the
     applied code changes; a change that does not compile leaves the last
     good Ordo in place.
     ===================================================================== */
  const OD={ worker:null, seq:0, wait:new Map(), info:null, cache:new Map(), busy:false, queued:false, last:null, dioceses:null };
  const odEl=id=>document.getElementById(id);
  const OD_COLORS={white:'white',red:'red',green:'green',purple:'purple',violet:'purple',black:'black',rose:'rose',pink:'rose',gold:'white',yellow:'white'};
  const odMonthFmt=new Intl.DateTimeFormat('en-US',{month:'long'}), odDowFmt=new Intl.DateTimeFormat('en-US',{weekday:'long'}), odFullFmt=new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'});
  const odKeyOf=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  let odCur=new Date(new Date().getFullYear(),new Date().getMonth(),1);
  try{ const s=localStorage.getItem('ordo.odPrefs'); if(s){ const p=JSON.parse(s); if(p.dio) odEl('od-dio').innerHTML='<option>'+esc(p.dio)+'</option>'; if(p.lang) odEl('od-lang').value=p.lang; if(p.tree) odEl('od-tree').value=p.tree } }catch(e){}
  const odPrefs=()=>{ try{ localStorage.setItem('ordo.odPrefs',JSON.stringify({dio:odEl('od-dio').value,lang:odEl('od-lang').value,tree:odEl('od-tree').value})) }catch(e){} };
  /* the code tree: the repository as published, with the applied drafts swapped in when chosen */
  function odTree(){
    const base=baseTree(), cf=odEl('od-tree').value==='draft'?changedFiles():[];
    const files=Object.assign({},base); cf.forEach(p=>files[p]=draftText(p));
    let h=0x811c9dc5; Object.keys(files).sort().forEach(k=>{ const s=k+'\u0000'+files[k]; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619) } });
    return {files,cf,key:'t'+(h>>>0).toString(36)};
  }
  function odWorker(){
    if(OD.worker) return OD.worker;
    const w=OD.worker=new Worker('py/worker.js');
    w.onmessage=e=>{ const m=e.data; if(m.type==='progress'){ odStatus(m.msg+'\u2026'); return } const r=OD.wait.get(m.id); if(!r) return; OD.wait.delete(m.id); m.type==='error'?r.rej(new Error(m.msg)):r.res(m) };
    w.onerror=e=>{ const msg=(e&&e.message)||'The Python worker failed to start'; OD.wait.forEach(r=>r.rej(new Error(msg))); OD.wait.clear(); try{w.terminate()}catch(_){} OD.worker=null; e.preventDefault&&e.preventDefault() };
    return w;
  }
  function odCall(msg,ms){ return new Promise((res,rej)=>{ let w; try{ w=odWorker() }catch(err){ rej(err); return } const id=++OD.seq; OD.wait.set(id,{res,rej}); w.postMessage(Object.assign({id},msg));
    setTimeout(()=>{ if(OD.wait.has(id)){ OD.wait.delete(id); try{w.terminate()}catch(_){} OD.worker=null; rej(new Error('Stopped after '+Math.round(ms/1000)+' s: the runtime was still loading or the build did not return.')) } },ms) }) }
  function odStatus(t,html){ const s=odEl('od-status'); if(html) s.innerHTML=t; else s.textContent=t||'' }
  /* ---- results are kept so the Ordo is ready the moment the tab opens ----
     memory, then this browser, then the page's shared store (any viewer's last build of the same code) */
  const odView=()=>({year:odCur.getFullYear(),dio:odEl('od-dio').value||'Roman',lang:odEl('od-lang').value});
  const odSlot=v=>[v.year,v.dio,v.lang].join('|');
  const odDocId=k=>{ let h=0x811c9dc5; for(let i=0;i<k.length;i++){ h^=k.charCodeAt(i); h=Math.imul(h,16777619) } return 'r'+(h>>>0).toString(36)+'_'+k.length };
  function odIndex(r){ r.map={}; (r.days||[]).forEach(d=>{ if(d.date) r.map[d.date]=d }); return r }
  function odLocalGet(k){ try{ const x=localStorage.getItem('ordo.od.'+odDocId(k)); return x?odIndex(JSON.parse(x)):null }catch(e){ return null } }
  function odLocalPut(k,r){ try{ const id=odDocId(k), keep=JSON.parse(localStorage.getItem('ordo.od.idx')||'[]').filter(x=>x!==id); keep.unshift(id);
      keep.slice(8).forEach(x=>localStorage.removeItem('ordo.od.'+x)); const body=Object.assign({},r); delete body.map; localStorage.setItem('ordo.od.'+id,JSON.stringify(body)); localStorage.setItem('ordo.od.idx',JSON.stringify(keep.slice(0,8))) }catch(e){} }
  let odDb=null; const odDbReady=(async()=>{ try{ odDb=await ordo.use('db') }catch(e){ odDb=null } })();
  async function odSharedGet(k){ await odDbReady; if(!odDb) return null; try{ const sn=await odDb.doc('ordo/'+odDocId(k)).get(); if(!sn.exists) return null; const d=sn.data(); return d&&d.key===k?odIndex(JSON.parse(JSON.stringify(d))):null }catch(e){ return null } }
  async function odSharedPut(k,r){ await odDbReady; if(!odDb) return; const body={key:k,year:r.year,dio:r.dio,lang:r.lang,cf:r.cf||[],days:r.days,output:(r.output||'').slice(-60000),dioceses:r.dioceses||[],at:r.at,commit:(DATA.meta&&DATA.meta.short)||'',db_ms:r.db_ms||0,wall:r.wall||0};
    if(JSON.stringify(body).length>240000) body.output=''; try{ await odDb.doc('ordo/'+odDocId(k)).set(body) }catch(e){} }
  /* the last calendar that ran cleanly, per year, diocese and language: shown while a change does not compile or does not run */
  function odGoodGet(slot){ try{ const id=JSON.parse(localStorage.getItem('ordo.od.good')||'{}')[slot]; return id?(OD.cache.get(id)||odLocalGet(id)):null }catch(e){ return null } }
  function odGoodPut(slot,k){ try{ const m=JSON.parse(localStorage.getItem('ordo.od.good')||'{}'); m[slot]=k; localStorage.setItem('ordo.od.good',JSON.stringify(m)) }catch(e){} }
  OD.shown=null; OD.problem=null;
  function odAccept(r){ OD.cache.set(r.k,r); OD.shown=r; OD.problem=null; odGoodPut(odSlot(r),r.k);
    if(r.dioceses&&r.dioceses.length&&!OD.dioceses){ OD.dioceses=r.dioceses; const sel=odEl('od-dio'), v=sel.value; sel.innerHTML=r.dioceses.map(d=>'<option>'+esc(d)+'</option>').join(''); sel.value=r.dioceses.includes(v)?v:'Roman' } }
  /* bring the Ordo up to date for the view on screen; quiet runs happen in the background */
  async function odRun(force,quiet){
    const v=odView(), tr=odTree(), k=[tr.key,v.year,v.dio,v.lang].join('|');
    if(!force){
      let r=OD.cache.get(k)||odLocalGet(k);
      if(!r){ r=await odSharedGet(k); if(r) odLocalPut(k,r) }
      if(r){ r.k=k; r.cf=tr.cf; odAccept(r); if(!quiet||!$('panel-check').hidden) odPaint(); return }
    }
    if(OD.busy){ OD.queued={force,quiet}; return }
    OD.busy=true; OD.pending=k; if(!OD.shown||odSlot(OD.shown)!==odSlot(v)) OD.shown=odGoodGet(odSlot(v));
    odEl('od-month').classList.add('loading'); odPaint();
    if(!quiet) odStatus(OD.info?'Running run.py\u2026':'Starting Python in your browser (about 16 MB the first time)\u2026');
    const t=performance.now();
    try{
      const m=await odCall({cmd:'ordo',key:tr.key,files:tr.files,opts:{year:v.year,diocese:v.dio,lang:v.lang,limit:20,files:tr.cf.filter(p=>p.endsWith('.py'))}},OD.info?60000:180000);
      OD.info=m.info; const r=odIndex(m.out); Object.assign(r,{k,year:v.year,dio:v.dio,lang:v.lang,cf:tr.cf,wall:Math.round(performance.now()-t),at:Date.now()});
      const lbl=v.year+' \u00b7 '+v.dio+' \u00b7 '+({la:'Latin',en:'English',fr:'French'}[v.lang]||v.lang)+' \u00b7 '+hsCodeDesc(tr.cf), ref={year:v.year,dio:v.dio,lang:v.lang,cf:tr.cf};
      if(r.syntax&&r.syntax.length){ OD.problem={kind:'syntax',r}; HS.logRun('ordo','held',k,lbl,'Not run: the changed code does not compile.\n\n'+r.syntax.map(hsErrText).join('\n\n')+'\n\nThe last Ordo that ran cleanly stays on screen.',ref) }
      else if((r.days||[]).length&&!(r.errors||[]).length){ odAccept(r); odLocalPut(k,r); odSharedPut(k,r); HS.logRun('ordo','succeeded',k,lbl,r.days.length+' days built by run.py in '+(r.wall/1000).toFixed(1)+' s'+(r.db_ms?' (database rebuilt from data/*.yaml in '+(r.db_ms/1000).toFixed(1)+' s)':'')+'.\nFirst day: '+r.days[0].date+'  '+r.days[0].name+'\nLast day: '+r.days[r.days.length-1].date+'  '+r.days[r.days.length-1].name,ref) }
      else { OD.problem={kind:'run',r}; HS.logRun('ordo','failed',k,lbl,(r.errors||[]).map(hsErrText).join('\n\n')||'run.py returned no days.',ref); if(r.dioceses&&r.dioceses.length&&!OD.dioceses) odAccept(Object.assign({},OD.shown||{days:[],map:{}},{dioceses:r.dioceses})) }
    }catch(err){ OD.problem={kind:'fail',msg:err.message||String(err)}; HS.logRun('ordo','failed',k,v.year+' \u00b7 '+v.dio+' \u00b7 '+hsCodeDesc(tr.cf),err.message||String(err),{year:v.year,dio:v.dio,lang:v.lang,cf:tr.cf}) }
    odStatus(''); OD.busy=false; OD.pending=null; odEl('od-month').classList.remove('loading'); odPaint();
    if(OD.queued){ const q=OD.queued; OD.queued=false; odRun(q.force,q.quiet) }
  }
  function odWhen(t){ const s=(Date.now()-t)/1000; return s<90?'just now':s<3600?Math.round(s/60)+' min ago':s<86400?Math.round(s/3600)+' h ago':new Date(t).toLocaleDateString() }
  function odSrc(){
    const r=OD.shown, p=OD.problem, tree=odEl('od-tree').value, commit=(DATA.meta&&DATA.meta.short)||'';
    const cf=r?r.cf||[]:[], n=cf.length;
    const what=tree==='draft'?(n?'commit <code>'+esc(commit)+'</code> with '+n+' drafted file'+(n===1?'':'s')+' applied':'commit <code>'+esc(commit)+'</code> (no applied drafts)'):'the original code at commit <code>'+esc(commit)+'</code>';
    const live=OD.busy?'<span class="od-live busy"><i></i>Updating for the latest change</span>':p&&p.kind==='syntax'?'<span class="od-live bad"><i></i>Not updated: the latest change does not compile</span>':p?'<span class="od-live bad"><i></i>The latest build failed</span>':r?'<span class="od-live"><i></i>Up to date</span>':'<span class="od-live busy"><i></i>Preparing</span>';
    const tm=r&&r.at?' \u00b7 built '+odWhen(r.at)+(r.wall?' in '+(r.wall/1000).toFixed(1)+' s':''):'';
    odEl('od-src').innerHTML=live+'<span>'+(r?'The Ordo from <code>run.py</code>, run on '+what+', with the database rebuilt from <code>data/*.yaml</code>'+tm+'.':'The Ordo from <code>run.py</code> is being prepared in the background.')+'</span><button type="button" class="btn" id="od-rerun">Run again</button>';
  }
  function odRankClass(d,date){ if(/\bI cl/.test(d.rank)) return 'r1'; if(/\bII cl/.test(d.rank)||date.getDay()===0) return 'r2'; if(/^(feria|v)\b/.test(d.rank)) return 'r4'; return 'r3' }
  function odMass(d){
    return (d.mass||[]).map(m=>[(m.label?'<span class="small">'+esc(m.label)+':</span>':''),m.int&&'<em>'+esc(m.int)+'</em>,',m.glo&&'Gl,',m.seq&&'Seq <em>'+esc(m.seq)+'</em>,',m.cre&&'Cr,',(d.coms||[]).length&&d.coms.map((c,i)=>(i+1)+' com '+esc(c)).join(', ')+',',m.pre&&'Preface <em>'+esc(m.pre)+'</em>'].filter(Boolean).join(' ')).join('<br>');
  }
  function odProbHtml(x,i,cat){
    return '<div class="pb new"><div class="pbh"><span class="cat">'+esc(cat)+'</span><b>'+esc(x.type||'')+'</b> <span class="msg">'+esc(x.msg||'')+'</span></div>'+(x.where?'<div class="pbw">'+esc(x.where)+'</div>':'')
      +((x.frames||[]).length?'<ol>'+x.frames.slice(-6).map(f=>'<li><button type="button" class="linkbtn" data-open-line="'+esc(f.p)+'" data-l="'+f.line+'">'+esc(baseName(f.p))+':'+f.line+'</button> <span class="small">'+esc(f.fn==='<syntax>'?'':f.fn)+'</span> <code>'+esc(f.src||'')+'</code></li>').join('')+'</ol>':'')
      +'<div class="row" style="margin-top:8px"><button type="button" class="btn ask" data-od-ask="'+i+'">Ask Claude to fix</button></div></div>' }
  function odPaint(){
    const r=OD.shown, year=odCur.getFullYear(), month=odCur.getMonth(), v=odView();
    odEl('od-mname').textContent=odMonthFmt.format(odCur); odEl('od-yname').textContent=year;
    const map=r&&r.year===year&&r.dio===v.dio&&r.lang===v.lang?r.map||{}:{}, today=odKeyOf(new Date()), count=new Date(year,month+1,0).getDate();
    let h='';
    for(let n=1;n<=count;n++){ const date=new Date(year,month,n), key=odKeyOf(date), d=map[key];
      const start=n===1?' style="grid-column-start:'+(date.getDay()+1)+'"':'';
      h+='<li'+start+' class="od-day '+(d?odRankClass(d,date)+' c-'+(OD_COLORS[(d.color||'').toLowerCase()]||''):'blank')+(key===today?' today':'')+'" data-date="'+key+'"'+(d?' tabindex="0"':'')+'>'
        +'<div class="od-top"><span class="od-num">'+n+'</span><span class="od-dow">'+odDowFmt.format(date)+'</span><span class="od-marks">'+(d&&d.fast?'fast':d&&d.abst?'abst':'')+'</span></div>'
        +(d?'<div class="od-feast">'+esc(d.name)+'</div>'+(d.rank?'<div class="od-rank">'+esc(d.rank)+'</div>':'')+(d.coms&&d.coms[0]?'<div class="od-com">'+esc(d.coms[0])+'</div>':''):'')+'</li>' }
    odEl('od-month').innerHTML=h;
    odSrc();
    odEl('od-out').textContent=r&&r.output?r.output:'';
    odEl('od-outbox').hidden=!(r&&r.output);
    const p=OD.problem, err=odEl('od-err'), kept=Object.keys(map).length?' The calendar below is from the last version that ran cleanly'+(r&&r.at?' ('+odWhen(r.at)+')':'')+'.':'';
    if(!p) err.innerHTML='';
    else if(p.kind==='syntax') err.innerHTML='<p class="od-note">Your latest change does not compile, so the Ordo has not been updated.'+kept+' Fix the syntax and it updates by itself.</p>'+p.r.syntax.map((x,i)=>odProbHtml(x,i,'Syntax')).join('');
    else if(p.kind==='run') err.innerHTML='<p class="od-note">The code compiles, but <code>run.py</code> did not finish for '+esc(String(p.r.year))+' ('+esc(p.r.dio)+').'+kept+'</p>'+(p.r.errors||[]).map((x,i)=>odProbHtml(x,i,x.kind==='database'?'Database build':'run.py')).join('');
    else err.innerHTML='<div class="pb new"><div class="pbh"><b>The Ordo could not be produced</b> <span class="msg">'+esc(p.msg)+'</span></div><p class="small">'+(kept||'The rest of the page still works.')+' Try Run again; the first run downloads the Python runtime.</p></div>';
  }
  function odShow(date){ const y0=odCur.getFullYear(); odCur=new Date(date.getFullYear(),date.getMonth(),1); if(odCur.getFullYear()!==y0){ OD.problem=null; OD.shown=OD.cache.get([odTree().key,odCur.getFullYear(),odView().dio,odView().lang].join('|'))||odGoodGet(odSlot(odView())) } odPaint(); if(odCur.getFullYear()!==y0||!OD.shown) odRun() }
  const odShift=d=>odShow(new Date(odCur.getFullYear(),odCur.getMonth()+d,1));
  odEl('od-prev').addEventListener('click',()=>odShift(-1));
  odEl('od-next').addEventListener('click',()=>odShift(1));
  odEl('od-today').addEventListener('click',()=>odShow(new Date()));
  const odPick=odEl('od-picker'); if(odPick.type!=='month') odPick.type='date';
  odPick.addEventListener('change',()=>{ const [y,m]=odPick.value.split('-').map(Number); if(y&&m) odShow(new Date(y,m-1,1)) });
  odEl('od-title').addEventListener('click',()=>{ odPick.value=odKeyOf(odCur).slice(0,odPick.type==='month'?7:10); try{ odPick.showPicker() }catch(_){ odPick.focus() } });
  ['od-dio','od-lang','od-tree'].forEach(id=>odEl(id).addEventListener('change',()=>{ odPrefs(); OD.problem=null; OD.shown=odGoodGet(odSlot(odView())); odPaint(); odRun() }));
  function odOpenDay(key){
    const d=OD.shown&&OD.shown.map&&OD.shown.map[key]; if(!d) return; const [y,m,dd]=key.split('-').map(Number);
    odEl('od-ddate').textContent=odFullFmt.format(new Date(y,m-1,dd));
    const t=odEl('od-dtitle'); t.textContent=d.name; t.className='c-'+(OD_COLORS[(d.color||'').toLowerCase()]||'');
    const row=(l,v)=>v?'<dt>'+l+'</dt><dd>'+v+'</dd>':'';
    odEl('od-dbody').innerHTML=row('Rank',esc(d.rank)+(d.rankn!=null?' <code>('+esc(d.rankn)+')</code>':''))+row('Colour',esc(d.color))+row('Commemorations',(d.coms||[]).map(esc).join(', '))+row('Mass',odMass(d))
      +row('Within the octave',esc(d.octave))+row('Fasting',[d.fast&&'Fast',d.abst&&'Abstinence'].filter(Boolean).join(' \u00b7 '))+row('Feast id','<code>'+esc(d.id)+'</code>')+row('Calendar builder','<a href="../builder/#date='+key+'" target="ordotools-builder">Open this day in the seminary calendar \u2197</a>');
    const dlg=odEl('od-dialog'); try{ dlg.showModal() }catch(_){ dlg.setAttribute('open','') }
  }
  odEl('od-month').addEventListener('click',e=>{ const el=e.target.closest('[data-date]'); if(el) odOpenDay(el.dataset.date) });
  odEl('od-month').addEventListener('keydown',e=>{ const el=e.target.closest('[data-date]'); if(el&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); odOpenDay(el.dataset.date) } });
  odEl('od-dialog').addEventListener('click',e=>{ if(e.target===e.currentTarget) e.currentTarget.close() });
  odEl('ck-pane-ordo').addEventListener('click',e=>{
    if(e.target.closest('#od-rerun')){ odRun(true); return }
    const ol=e.target.closest('[data-open-line]'); if(ol){ if(BY.has(ol.dataset.openLine)) openFile(ol.dataset.openLine,{line:+ol.dataset.l||1}); return }
    const ak=e.target.closest('[data-od-ask]'); if(ak&&OD.problem&&OD.problem.r){ const list=OD.problem.kind==='syntax'?OD.problem.r.syntax:OD.problem.r.errors; const x=list[+ak.dataset.odAsk]; if(x) Drafts.askAbout(Object.assign({},x,{cat:'Ordo'})) }
  });
  document.addEventListener('keydown',e=>{ if(odEl('ck-pane-ordo').hidden||$('panel-check').hidden||odEl('od-dialog').open) return; const tg=e.target; if(tg&&(/^(INPUT|SELECT|TEXTAREA)$/.test(tg.tagName)||tg.isContentEditable)) return; if(e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key==='ArrowLeft') odShift(-1); else if(e.key==='ArrowRight') odShift(1); else return; e.preventDefault() });
  /* the two views of the Check tab */
  const CKS=[odEl('cks-check'),odEl('cks-ordo')];
  function ckPick(which,focus){
    CKS.forEach(b=>{ const on=b.id==='cks-'+which; b.setAttribute('aria-selected',on); b.tabIndex=on?0:-1; if(on&&focus) b.focus() });
    odEl('ck-pane-check').hidden=which!=='check'; odEl('ck-pane-ordo').hidden=which!=='ordo'; $('panel-check').classList.toggle('ordo-wide',which==='ordo');
    try{ localStorage.setItem('ordo.cksub',which) }catch(e){}
    if(which==='ordo'){ odPaint(); if(!$('panel-check').hidden&&!OD.shown&&!OD.busy) odRun() }
  }
  odEl('ck-subtabs').addEventListener('click',e=>{ const b=e.target.closest('[role=tab]'); if(b) ckPick(b.id.slice(4)) });
  odEl('ck-subtabs').addEventListener('keydown',e=>{ if(e.key==='ArrowRight'||e.key==='ArrowLeft'){ e.preventDefault(); ckPick(odEl('cks-check').getAttribute('aria-selected')==='true'?'ordo':'check',true) } });
  try{ if(localStorage.getItem('ordo.cksub')==='ordo') ckPick('ordo') }catch(e){}
  $('tab-check').addEventListener('click',()=>{ if(!odEl('ck-pane-ordo').hidden){ odPaint(); if(!OD.shown&&!OD.busy) odRun() } });
  /* keep it current: every change to the applied code is run in the background, even with the tab closed */
  let odT=0, odSig=null;
  const odCodeSig=()=>changedFiles().map(p=>p+'\u0000'+draftText(p)).join('\u0001');
  Store.subs.add(()=>{ clearTimeout(odT); odT=setTimeout(()=>{ if(odEl('od-tree').value!=='draft') return; const sig=odCodeSig(); if(sig===odSig) return; odSig=sig; odRun(false,true) },1200) });
  /* and prepare it as soon as the page has settled, so it is ready when the tab opens */
  const odWarm=()=>{ odSig=odCodeSig(); odRun(false,true) };
  if('requestIdleCallback' in window) requestIdleCallback(()=>setTimeout(odWarm,1500),{timeout:6000}); else setTimeout(odWarm,3000);
  odPaint();
  /* ===================== end of ordo ===================== */
