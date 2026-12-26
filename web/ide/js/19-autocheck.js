  /* =====================================================================
     Check > Pre-push check, run the way the Ordo is: prepared in the
     background, kept for the next visit, re-run whenever the applied code
     changes, and held at the last good result when a change does not
     compile. It uses the database built from data/*.yaml.
     ===================================================================== */
  const CK={ cache:new Map(), busy:false, queued:null, shown:null, problem:null, sig:null };
  function ckTreeKey(files){ return ckHash(Object.keys(files).sort().map(k=>k+'\u0000'+files[k]).join('\u0001')) }
  function ckOptions(cf){
    const chosen=[...$('ck-dio').querySelectorAll('input:checked')].map(i=>i.value);
    return {year:+$('ck-year').value||new Date().getFullYear(),dioceses:chosen.length?chosen:['roman'],lang:$('ck-lang').value,tests:$('ck-tests').checked,files:cf.filter(p=>p.endsWith('.py')),rebuild_db:true};
  }
  const ckOptKey=o=>[o.year,o.dioceses.join(','),o.lang,o.tests?1:0].join('|');
  function ckPlan(){
    const cf=changedFiles(), opts=ckOptions(cf), base=baseTree();
    const trees=[{name:'base',label:'original',files:base,key:ckTreeKey(base),dataKey:ckDataKey(base)}];
    if(cf.length){ const dt=Object.assign({},base); cf.forEach(p=>dt[p]=draftText(p)); trees.push({name:'draft',label:'drafted',files:dt,key:ckTreeKey(dt),dataKey:ckDataKey(dt)}) }
    const key='c3|'+trees.map(t=>t.key).join('+')+'|'+ckOptKey(opts)+'|'+opts.files.join(',');
    return {cf,opts,trees,key};
  }
  const ckId=k=>'k'+ckHash(k)+'_'+k.length;
  function ckLocalGet(k){ try{ const x=localStorage.getItem('ordo.ck.'+ckId(k)); return x?JSON.parse(x):null }catch(e){ return null } }
  function ckLocalPut(k,r){ try{ const id=ckId(k), idx=JSON.parse(localStorage.getItem('ordo.ck.idx')||'[]').filter(x=>x!==id); idx.unshift(id); idx.slice(10).forEach(x=>localStorage.removeItem('ordo.ck.'+x)); localStorage.setItem('ordo.ck.'+id,JSON.stringify(r)); localStorage.setItem('ordo.ck.idx',JSON.stringify(idx.slice(0,10))) }catch(e){} }
  let ckDb=null; const ckDbReady=(async()=>{ try{ ckDb=await ordo.use('db') }catch(e){ ckDb=null } })();
  async function ckSharedGet(k){ await ckDbReady; if(!ckDb) return null; try{ const sn=await ckDb.doc('checks/'+ckId(k)).get(); if(!sn.exists) return null; const d=sn.data(); return d&&d.key===k&&d.json?JSON.parse(d.json):null }catch(e){ return null } }
  async function ckSharedPut(k,r){ await ckDbReady; if(!ckDb) return; const json=JSON.stringify(r); if(json.length>230000) return; try{ await ckDb.doc('checks/'+ckId(k)).set({key:k,json,at:r.at}) }catch(e){} }
  function ckGoodGet(ok){ try{ const k=JSON.parse(localStorage.getItem('ordo.ck.good')||'{}')[ok]; return k?(CK.cache.get(k)||ckLocalGet(k)):null }catch(e){ return null } }
  function ckGoodPut(ok,k){ try{ const m=JSON.parse(localStorage.getItem('ordo.ck.good')||'{}'); m[ok]=k; localStorage.setItem('ordo.ck.good',JSON.stringify(m)) }catch(e){} }
  /* the result on screen, with a line saying how current it is */
  function ckPaint(){
    const r=CK.shown, p=CK.problem, hold=$('ck-hold');
    if(r){ renderResults(r.out,r.opts,r.cf,r.ms); if(r.info) $('ck-status').textContent=$('ck-status').textContent.replace(/Python \S+ \(Pyodide [^)]*\)/,'Python '+r.info.python+' (Pyodide '+r.info.pyodide+')') } else if(!CK.busy&&!p){ $('ck-out').innerHTML='' }
    const when=r?(()=>{ const s=(Date.now()-r.at)/1000; return s<90?'just now':s<3600?Math.round(s/60)+' min ago':s<86400?Math.round(s/3600)+' h ago':new Date(r.at).toLocaleDateString() })():'';
    const live=CK.busy?'<span class="od-live busy"><i></i>Checking the latest change</span>':p&&p.kind==='syntax'?'<span class="od-live bad"><i></i>Not updated: the latest change does not compile</span>':p?'<span class="od-live bad"><i></i>The check could not run</span>':r?'<span class="od-live"><i></i>Up to date</span>':'<span class="od-live busy"><i></i>Preparing</span>';
    $('ck-live').innerHTML=live+(r?'<span>Checked '+when+' \u00b7 '+(r.cf.length?r.cf.length+' drafted file'+(r.cf.length===1?'':'s')+' applied':'no applied drafts')+' \u00b7 database built from <code>data/*.yaml</code></span>':'<span>The check is being prepared in the background.</span>');
    if(!p){ hold.innerHTML=''; return }
    if(p.kind==='syntax') hold.innerHTML='<p class="od-note">Your latest change does not compile, so the results below have not been updated'+(r?'; they are from the last version that compiled ('+when+')':'')+'. Fix the syntax and the check runs again by itself.</p><ul class="pbl">'+p.list.map(x=>probHtml(x,'new')).join('')+'</ul>';
    else hold.innerHTML='<div class="ck-fail"><h3>The check could not run</h3><p>'+esc(p.msg)+'</p><p class="small">'+(r?'The results below are from the last check that ran. ':'')+'Press Run check to try again; the first run downloads the Python runtime.</p></div>';
    p.list&&p.list.forEach(x=>probIndex.set(x.key,x));
  }
  function ckAccept(k,r,optKey){ CK.cache.set(k,r); CK.shown=r; CK.problem=null; ckGoodPut(optKey,k) }
  /* the real steps, as Python reports them (motion catalogue L2) */
  function ckSteps(){ const s=CK.steps, el=$('ck-steps'); $('ck-run').setAttribute('aria-busy',String(!!s)); el.innerHTML=s&&s.length?'<ol class="steps-live">'+s.map((x,i)=>i<s.length-1?'<li class="done"><i aria-hidden="true"></i>'+esc(x)+'</li>':'<li class="now"><i aria-hidden="true"></i>'+esc(x)+'</li>').join('')+'</ol>':'' }
  function ckStep(x){ if(CK.steps&&CK.steps[CK.steps.length-1]!==x){ CK.steps.push(x); ckSteps() } }
  async function ckRun(force,quiet){
    const plan=ckPlan(), ok=ckOptKey(plan.opts);
    if(!force){
      let r=CK.cache.get(plan.key)||ckLocalGet(plan.key);
      if(!r){ r=await ckSharedGet(plan.key); if(r) ckLocalPut(plan.key,r) }
      if(r){ ckAccept(plan.key,r,ok); if(!$('panel-check').hidden||!quiet) ckPaint(); return }
    }
    if(CK.busy){ CK.queued={force,quiet}; return }
    CK.busy=true; if(!CK.shown) CK.shown=ckGoodGet(ok); $('ck-run').disabled=true; $('ck-out').setAttribute('aria-busy','true'); ckPaint();
    if(!quiet) $('ck-status').textContent=pyInfo?'Running\u2026':'Starting Python (about 16 MB on the first run)\u2026';
    CK.steps=[]; ckSteps(); if(force) plan.trees.forEach(x=>{ x.fresh=true });   // Run check really runs it
    const t=performance.now();
    try{
      const m=await pyCall({cmd:'check',trees:plan.trees,opts:plan.opts},90000,ckStep);
      const r={out:m.out,opts:plan.opts,cf:plan.cf,ms:Math.round(performance.now()-t),at:Date.now(),info:m.info};
      const D=m.out.draft, o=plan.opts, lbl=o.year+' \u00b7 '+o.dioceses.join(', ')+' \u00b7 '+hsCodeDesc(plan.cf), ref={year:o.year,cf:plan.cf};
      if(D&&(D.syntax||[]).length){ CK.problem={kind:'syntax',list:D.syntax.map(x=>Object.assign({cat:'Syntax',frames:[{p:x.p,line:x.line,fn:'<syntax>',src:x.src}]},x,{key:x.key||('syntax|'+x.p+'|'+x.msg)}))};
        HS.logRun('check','held',plan.key,lbl,'Not run: the changed code does not compile.\n\n'+D.syntax.map(x=>hsErrText(Object.assign({frames:[{p:x.p,line:x.line,fn:'',src:x.src}]},x))).join('\n\n')+'\n\nThe last results that compiled stay on screen.',ref) }
      else { ckAccept(plan.key,r,ok); ckLocalPut(plan.key,r); ckSharedPut(plan.key,r);
        const sum=(t,R)=>{ const P=problems(R); return t+': '+(R.runs||[]).map(x=>x.where.replace('LiturgicalCalendar','Calendar').replace('.build()','')+' '+(x.ok?x.days+' days':(x.type||'failed'))).join(', ')+' \u00b7 tests '+(R.tests||[]).filter(x=>x.ok).length+'/'+(R.tests||[]).length+' pass \u00b7 '+P.length+' problem'+(P.length===1?'':'s')+(P.length?'\n'+P.slice(0,6).map(x=>'  - '+x.cat+': '+(x.type||'')+' '+(x.msg||'')+(x.p?' ('+x.p+(x.line?':'+x.line:'')+')':'')).join('\n'):'') };
        HS.logRun('check','succeeded',plan.key,lbl,sum('Original',m.out.base)+(D?'\n\n'+sum('With the drafts',D):''),ref) }
    }catch(err){ CK.problem={kind:'fail',msg:err.message||String(err)}; HS.logRun('check','failed',ckPlan().key,ckOptions(changedFiles()).year+' \u00b7 '+hsCodeDesc(changedFiles()),err.message||String(err),{cf:changedFiles()}) }
    CK.busy=false; CK.steps=null; ckSteps(); $('ck-run').disabled=false; $('ck-out').removeAttribute('aria-busy'); ckPaint();
    if(CK.queued){ const q=CK.queued; CK.queued=null; ckRun(q.force,q.quiet) }
  }
  /* the button runs it again on demand; changing an option runs it for the new settings */
  $('ck-run').addEventListener('click',()=>ckRun(true,false));
  ['ck-year','ck-lang','ck-tests'].forEach(id=>$(id).addEventListener('change',()=>ckRun(false,false)));
  $('ck-dio').addEventListener('change',()=>ckRun(false,false));
  $('ck-form').addEventListener('submit',e=>{ e.preventDefault(); ckRun(true,false) });
  /* every change to the applied code is checked in the background, even with the tab closed */
  let ckT=0; const ckSig=()=>changedFiles().map(p=>p+'\u0000'+draftText(p)).join('\u0001');
  Store.subs.add(()=>{ clearTimeout(ckT); ckT=setTimeout(()=>{ const s=ckSig(); if(s===CK.sig) return; CK.sig=s; ckRun(false,true) },1400) });
  /* prepared once the page settles (after the Ordo), so it is ready when the tab opens */
  const ckWarm=()=>{ if(typeof OD!=='undefined'&&OD.busy){ setTimeout(ckWarm,2000); return } CK.sig=ckSig(); ckRun(false,true) };
  if('requestIdleCallback' in window) requestIdleCallback(()=>setTimeout(ckWarm,2500),{timeout:8000}); else setTimeout(ckWarm,4500);
  $('tab-check').addEventListener('click',()=>{ ckPaint(); if(!CK.shown&&!CK.busy) ckRun(false,true) });
  { const sh=CK.shown||ckGoodGet(ckOptKey(ckOptions(changedFiles()))); if(sh){ CK.shown=sh; ckPaint() } }
  /* ===================== end of autocheck ===================== */


  /* restore last session */
  const lastActive=store.get('ordo.active');
  renderTabs();
  const ai=tabs.findIndex(t=>t.p===lastActive);
  if(ai>=0) activate(ai);
