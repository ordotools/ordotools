  /* ---------- Sync with GitHub, on demand ----------
     Anyone with editor access can ask for a sync. The page asks the server
     (web/server/server.py) to run the sync job: fetch GitHub, merge master
     into this branch and refresh the page's data (web/update_from_master.sh).
     The job records its progress in the shared document sync/request and its
     outcome in sync/state, so every open copy of the page follows along.
     Without the server (a static host, or the page opened from disk) there is
     nothing to run the job, so the buttons explain that instead. */
  const GH={ state:null, req:null, busy:false, msg:null, bad:false, db:null, user:null, jobs:null, server:false, editor:null, uid:null, names:{} };
  const ghShort=s=>s?String(s).slice(0,7):'';
  const ghT=v=>typeof v==='number'?v:(Date.parse(v)||0);
  const ghLast=()=>{ const s=GH.state||{}; return Math.max(ghT(s.checked_at),ghT(s.synced_at)) };
  const ghOpen=()=>GH.req&&GH.req.at>ghLast()&&Date.now()-GH.req.at<3600000&&GH.req.status!=='failed';
  const ghWho=id=>!id?'Someone':id===GH.uid?'you':(GH.names[id]||'an editor');
  const NO_SERVER='Syncing and pushing are done by the page’s server (python3 web/server/server.py). This copy of the page is not served by it.';
  async function ghName(id){ if(!id||id===GH.uid||id in GH.names||!GH.user) return; GH.names[id]=''; try{ const ps=await GH.user.profiles([id]); GH.names[id]=(ps[id]&&ps[id].name)||'' }catch(e){} ghPaint() }
  // L2: the job's real steps, as the server reports them, done ones ticked
  const stepList=(r)=>{ const done=(r&&r.steps)||[], now=r&&r.step; if(!done.length&&!now) return ''; return '<ol class="steps-live" aria-live="polite">'+done.map(t=>'<li class="done"><i aria-hidden="true"></i>'+esc(t)+'</li>').join('')+(now?'<li class="now"><i aria-hidden="true"></i>'+esc(now)+'</li>':'')+'</ol>' };
  function ghPaint(){
    const box=$('gh-sync'), btn=$('gh-btn'), top=$('gh-top'); if(!box) return;
    const st=GH.state||{}, open=ghOpen(), r=GH.req||{}, cur=st.short||ghShort(st.commit)||COMMIT;
    const running=GH.busy||open;
    let line='Synced to commit <code>'+esc(cur)+'</code>'+(st.subject?' (“'+esc(st.subject)+'”)':'')+(st.synced_at?' · '+hsAgo(ghT(st.synced_at)):'');
    if(ghT(st.checked_at)>ghT(st.synced_at)) line+=' · last checked '+hsAgo(ghT(st.checked_at))+(st.last_result?': '+esc(st.last_result):'');
    if(cur!==COMMIT) line+=' · <b>a newer version of the page is available: reload to see it</b>';
    let note='';
    if(GH.msg) note='<span class="gh-msg'+(GH.bad?' bad':'')+'">'+GH.msg+'</span>';
    else if(running) note='<span class="gh-msg">Sync running'+(r.by&&r.by!==GH.uid?' (asked for by '+esc(r.by_name||ghWho(r.by))+')':'')+': checking GitHub for new commits. This usually takes a minute or two; the page updates when it is done.</span>';
    if(running) note+=stepList(r);
    else if(r.status==='failed'&&r.at>ghLast()) note='<span class="gh-msg bad">The last sync failed: '+esc(r.error||'unknown error')+'</span>';
    box.innerHTML='<span class="gh-line"><i aria-hidden="true" class="'+(running?'busy':'')+'"></i>'+line+'</span>'+note;
    const cannot=!GH.server||GH.editor===false;
    [btn,top].forEach(b=>{ if(!b) return; b.disabled=running||cannot; b.classList.toggle('busy',running); const sp=b.querySelector('span'); if(sp) sp.textContent=running?'Syncing…':'Sync with GitHub';
      b.title=!GH.server?NO_SERVER:GH.editor===false?'Only people with editor access can sync the page with GitHub.':'Check GitHub for new commits now and update the page'; });
  }
  function ghErr(err,what){
    const c=err&&err.code; GH.bad=true;
    if(c==='unavailable') return NO_SERVER;
    if(c==='not_writer'||c==='not_signed_in') return 'Only people with editor access can '+what+'. Open the page with ?as=Your%20Name, or ask the server’s owner to add you to ORDO_EDITORS.';
    if(c==='busy'){ GH.bad=false; return 'A '+what.replace(/^the /,'')+' is already running; its result appears here when it is done.' }
    return 'Could not start the '+what.replace(/^(sync|push).*/,'$1')+': '+esc((err&&(err.message||err.code))||'unknown error')+'.';
  }
  async function ghSync(){
    if(GH.busy) return; GH.msg=null; GH.bad=false;
    if(!GH.server){ GH.msg=NO_SERVER; GH.bad=true; ghPaint(); return }
    if(GH.editor===false){ GH.msg='Only people with editor access can sync the page with GitHub.'; GH.bad=true; ghPaint(); return }
    GH.busy=true; ghPaint();
    try{ const j=await GH.jobs.run('sync'); GH.mine=(j&&j.at)||Date.now() }
    catch(e){ GH.msg=ghErr(e,'sync the page with GitHub') }
    GH.busy=false; ghPaint();
  }
  (async()=>{
    const use=n=>ordo.use(n).catch(()=>null);
    GH.server=(await ordo.mode())==='server';
    [GH.db,GH.user,GH.jobs]=await Promise.all([use('db'),use('user'),use('jobs')]);
    if(GH.user){ try{ GH.editor=!!await GH.user.canEdit(); GH.uid=await GH.user.id() }catch(e){} }
    if(GH.db&&GH.server){
      try{ GH.db.doc('sync/state').onSnapshot(sn=>{ GH.state=sn.exists?sn.data():null;
        if(GH.mine&&ghLast()>=GH.mine){ const s=GH.state, mineAt=GH.mine; GH.mine=0; if(ghT(s.synced_at)>=mineAt) toast('Synced to '+(s.short||ghShort(s.commit))+': reload the page to see it'); else toast('GitHub checked: '+(s.last_result||'no new commits')) }
        ghPaint() },()=>{}) }catch(e){}
      try{ GH.db.doc('sync/request').onSnapshot(sn=>{ GH.req=sn.exists?sn.data():null; if(GH.req&&GH.req.by) ghName(GH.req.by); ghPaint() },()=>{}) }catch(e){}
    }
    ghPaint();
  })();
  $('gh-btn').addEventListener('click',ghSync);
  if($('gh-top')) $('gh-top').addEventListener('click',()=>{ showHist(); ghSync() });
  setInterval(ghPaint,60000); ghPaint();
  /* ---------- Push to GitHub ----------
     GitHub is the source of this page's code; the page is where changes are drafted.
     Pressing Push saves the applied drafts, as one patch against the commit the page
     shows, in the shared document push/request, and asks the server to run the push
     job. The job (web/ide/tools/push.py, in a separate clone) applies the patch to
     GitHub's latest master, rebuilds the calendar with and without it, and pushes only
     if nothing gets worse (or the requester allowed a lower accuracy). It records the
     outcome in push/state, marks the drafts it sent, and syncs the page to the new commit. */
  const PU={ req:null, state:null, busy:false, msg:null, bad:false, confirm:false };
  const PU_MAX=240000;
  const puFull=()=>(DATA.meta&&DATA.meta.commit)||'';
  const puPending=()=>!!PU.req&&(!PU.state||PU.state.at!==PU.req.at)&&Date.now()-PU.req.at<3600000&&PU.req.status!=='failed';
  const puRunning=()=>!!PU.req&&!!PU.state&&PU.state.at===PU.req.at&&PU.state.status==='running';
  function puPatch(){ return changedFiles().map(p=>unifiedDiff(p,linesOf(p),buildDraft(p).lines.map(l=>l.t))).join('') }
  function puAcc(s){ return !s||s.error?'—':(s.sample_pct!=null?s.sample_pct+'%':'—') }
  function puYears(s){ return !s||s.error?'—':s.years_full+' of '+s.years_total }
  function puResult(){
    const s=PU.state; if(!s||!s.status||s.status==='running') return '';
    const ok=s.status==='pushed'||s.status==='pr_opened'||s.status==='branch_pushed', bad=s.status==='blocked'||s.status==='failed';
    const head={pushed:'Pushed to master',pr_opened:'Pull request opened',branch_pushed:'Branch pushed',ready:'Checked, not pushed',blocked:'Not pushed',failed:'Push failed'}[s.status]||s.status;
    const link=s.pr_url?'<a href="'+esc(s.pr_url)+'" target="_blank" rel="noopener">Pull request #'+esc(String(s.pr_number||''))+' ↗</a>':s.url?'<a href="'+esc(s.url)+'" target="_blank" rel="noopener">Commit '+esc(s.short||'')+' ↗</a>':s.compare_url?'<a href="'+esc(s.compare_url)+'" target="_blank" rel="noopener">Open the pull request on GitHub ↗</a>':'';
    const tbl=(s.before||s.after)?'<table><tr><th></th><th>GitHub master</th><th>With the change</th></tr><tr><td>Reference days matched</td><td>'+puAcc(s.before)+'</td><td>'+puAcc(s.after)+'</td></tr><tr><td>Years 1900–2100 complete</td><td>'+puYears(s.before)+'</td><td>'+puYears(s.after)+'</td></tr></table>':'';
    return '<div class="pu-res '+(ok?'ok':bad?'bad':'')+'"><span><b>'+esc(head)+'</b>'+(s.finished_at?' · '+hsAgo(ghT(s.finished_at)):'')+(s.by_name?' · asked for by '+esc(s.by_name):'')+'</span><span>'+esc(s.reason||'')+'</span>'+tbl+(link?'<span>'+link+'</span>':'')+'</div>';
  }
  function puPaint(){
    const btn=$('pu-btn'), st=$('pu-status'), top=$('pu-top'); if(!btn) return;
    const cf=changedFiles(), n=cf.length, pend=puPending(), run=puRunning();
    $('pu-files').textContent=n?n+' drafted file'+(n===1?'':'s'):'';
    if($('pu-top-n')) $('pu-top-n').textContent=n||'';
    const cannot=!GH.server||GH.editor===false||!GH.db;
    btn.disabled=PU.busy||pend||!n||cannot;
    btn.textContent=run?'Pushing…':pend?'Push starting…':'Push to GitHub';
    btn.title=!GH.server?NO_SERVER:GH.editor===false?'Only people with editor access can push to GitHub.':!n?'Apply a draft first: there is nothing to push.':'';
    if(top){ top.title=n?'Push '+n+' drafted file'+(n===1?'':'s')+' to GitHub':'Nothing to push yet: apply a draft first'; top.classList.toggle('busy',pend) }
    const c=$('pu-confirm');
    if(PU.confirm&&!pend){ const mode=document.querySelector('input[name="pu-mode"]:checked').value;
      c.innerHTML='<span class="ask">Push '+n+' file'+(n===1?'':'s')+(mode==='master'?' straight to <code>master</code>':' as a pull request')+'?</span> <button type="button" class="btn pri" id="pu-yes">Push</button> <button type="button" class="btn" id="pu-no">Cancel</button>';
      $('pu-yes').addEventListener('click',puSend); $('pu-no').addEventListener('click',()=>{ PU.confirm=false; puPaint() }); }
    else c.innerHTML='';
    let line='';
    if(PU.msg) line='<p class="gh-msg'+(PU.bad?' bad':'')+'">'+PU.msg+'</p>';
    else if(!GH.server) line='<p class="gh-msg">'+NO_SERVER+' Use “Copy patch for git apply” above to push by hand.</p>';
    else if(run) line=stepList(PU.req)+'<p class="gh-msg">Pushing'+(PU.req.by_name?' (asked for by '+esc(PU.req.by_name)+')':'')+': applying the drafts to GitHub’s latest code and rebuilding the calendar with and without them. This takes a few minutes.</p>';
    else if(pend) line='<p class="gh-msg">Push requested '+hsAgo(PU.req.at)+'; the server is starting it.</p>';
    else if(PU.req&&PU.req.status==='failed'&&(!PU.state||PU.state.at!==PU.req.at)) line='<p class="gh-msg bad">The push could not start: '+esc(PU.req.error||'unknown error')+'</p>';
    st.innerHTML=line+puResult();
  }
  async function puSend(){
    PU.confirm=false; PU.msg=null; PU.bad=false;
    const files=changedFiles(); if(!files.length){ puPaint(); return }
    const patch=puPatch();
    if(patch.length>PU_MAX){ PU.msg='These drafts are too large to send from the page ('+Math.round(patch.length/1024)+' KB; the limit is '+Math.round(PU_MAX/1024)+' KB). Push fewer files at a time, or use Copy patch.'; PU.bad=true; puPaint(); return }
    let name=''; try{ const me=GH.user&&await GH.user.me(); name=(me&&me.name)||'' }catch(e){}
    const sids=Store.all().filter(d=>d.status==='applied'&&files.includes(d.path)).map(d=>d.id);
    const req={at:Date.now(),by:GH.uid||'',by_name:name,status:'pending',base:puFull(),base_short:COMMIT,patch,files,sids,
      message:($('pu-msg').value||'').trim().slice(0,120),mode:document.querySelector('input[name="pu-mode"]:checked').value,allow_drop:$('pu-allow').checked};
    PU.busy=true; puPaint();
    try{ await GH.db.doc('push/request').set(req); PU.req=req; await GH.jobs.run('push',{at:req.at}) }
    catch(e){ PU.msg=ghErr(e,'push to GitHub') }
    PU.busy=false; puPaint();
  }
  $('pu-btn').addEventListener('click',()=>{ PU.msg=null; PU.confirm=true; puPaint(); const y=$('pu-yes'); if(y) y.focus() });
  $('pu-top').addEventListener('click',()=>{ showCheck(); setTimeout(()=>{ const b=$('pu-box'); if(b){ b.scrollIntoView({block:'start',behavior:'smooth'}); const m=$('pu-msg'); if(m) m.focus({preventScroll:true}) } },60) });
  document.querySelectorAll('input[name="pu-mode"]').forEach(r=>r.addEventListener('change',puPaint));
  Store.subs.add(puPaint);
  (async()=>{
    for(let i=0;i<40&&GH.db===null&&GH.editor===null;i++) await new Promise(r=>setTimeout(r,250));
    if(GH.db&&GH.server){
      try{ GH.db.doc('push/request').onSnapshot(sn=>{ PU.req=sn.exists?sn.data():null; puPaint() },()=>{}) }catch(e){}
      try{ GH.db.doc('push/state').onSnapshot(sn=>{ const prev=PU.state; PU.state=sn.exists?sn.data():null;
        if(prev&&PU.state&&prev.status==='running'&&PU.state.status!=='running'&&PU.state.at===(PU.req&&PU.req.at)) toast(PU.state.status==='blocked'?'Not pushed: see the Check tab':PU.state.status==='failed'?'Push failed: see the Check tab':'Pushed to GitHub');
        puPaint() },()=>{}) }catch(e){}
    }
    puPaint();
  })();
  setInterval(puPaint,60000); puPaint();
  /* ===================== end of history ===================== */
