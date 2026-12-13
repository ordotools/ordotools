  /* ---------- what the last sync from GitHub changed ---------- */
  const lsWhen=()=>{ try{ return new Date(LS.at).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}) }catch(e){ return '' } };
  let updAt=0;
  function paintUpd(f){
    const lay=$('upds'), bn=$('upd-banner'); if(!lay||!bn) return;
    lay.innerHTML=''; const r=(!viewDraft&&LS&&f.upd)||null;
    bn.hidden=!r; if(!r) return;
    r.forEach(([s,e])=>{ const d=document.createElement('div'); d.className='upd'; d.style.top=(PAD+(s-1)*LH)+'px'; d.style.height=((e-s+1)*LH)+'px'; lay.appendChild(d) });
    const n=r.length, isNew=r.length===1&&r[0][0]===1&&r[0][1]>=f.lines;
    bn.innerHTML='<span>'+(isNew?'New file':'Changed')+' in the sync from GitHub to <code>'+esc(LS.to)+'</code>'+(LS.from?' (from <code>'+esc(LS.from)+'</code>)':'')+(lsWhen()?', '+lsWhen():'')+(isNew?'':': '+n+' place'+(n===1?'':'s')+', lines '+r.slice(0,6).map(([s,e])=>s===e?s:s+'\u2013'+e).join(', ')+(n>6?', \u2026':''))+'.</span>'+(isNew?'':'<button type="button" class="btn" id="upd-next">Next change</button>');
    const nb=$('upd-next'); if(nb) nb.addEventListener('click',()=>{ updAt=updAt%n; scrollToLine(r[updAt][0],true); updAt++ });
  }
  function renderChanged(){
    const box=$('gh-changed'); if(!box) return;
    if(!LS||!(LS.files||[]).length&&!(LS.removed||[]).length){ box.innerHTML=''; return }
    const fs=(LS.files||[]).filter(x=>BY.has(x.p)), main=fs.filter(x=>!/^tests\/sample_years\//.test(x.p)), bulk=fs.filter(x=>/^tests\/sample_years\//.test(x.p));
    const li=x=>{ const f=BY.get(x.p), at=(f&&f.upd&&f.upd[0])?f.upd[0][0]:1; return '<li><button type="button" class="linkbtn" data-go="'+esc(x.p)+'" data-line="'+at+'">'+esc(x.p)+'</button><span class="dd"><span class="pl">+'+x.add+'</span> <span class="mi">\u2212'+x.del+'</span></span>'+(x.new?'<span class="chip c-upd">new</span>':'')+'</li>' };
    box.innerHTML='<h3>Changed in the last sync from GitHub</h3><p class="small">Commit <code>'+esc(LS.from||'?')+'</code> to <code>'+esc(LS.to)+'</code>'+(lsWhen()?', synced '+lsWhen():'')+'. Open a file to see its changed lines marked in gold; <b>Next change</b> steps through them.</p>'
      +(main.length?'<ul>'+main.map(li).join('')+'</ul>':'')
      +(bulk.length?'<details><summary>'+bulk.length+' reference-year files</summary><ul>'+bulk.map(li).join('')+'</ul></details>':'')
      +((LS.removed||[]).length?'<p class="small">Removed: '+LS.removed.map(p=>'<code>'+esc(p)+'</code>').join(', ')+'</p>':'');
  }
  renderChanged();

  function srcLabel(d){ return d.source==='claude'?'Claude':'You' }
  function rangeLabel(d){ return isWhole(d)?(BY.has(d.path)?'whole file':'new file'):(d.end&&d.end>d.start?'lines '+d.start+'\u2013'+d.end:'line '+d.start) }
  function cardHtml(d){
    const orig=linesOf(d.path), oldL=isWhole(d)?orig:orig.slice(d.start-1,(d.end||d.start-1)), newL=splitLines(d.code||'');
    const ops=diff(oldL,newL); const shown=ops.length>400?ops.slice(0,400):ops;
    const rows=shown.map(o=>'<div class="dl '+(o[0]==='+'?'add':o[0]==='-'?'del':'ctx')+'"><span class="pm">'+(o[0]===' '?' ':o[0]==='+'?'+':'\u2212')+'</span>'+esc(o[0]==='+'?newL[o[2]]:oldL[o[1]])+'</div>').join('')+(ops.length>400?'<div class="dl ctx">\u2026 '+(ops.length-400)+' more lines</div>':'');
    const {clashes}=appliedFor(d.path); const clash=clashes.some(c=>c.id===d.id);
    return '<article class="sg '+(d.source==='claude'?'claude':'self')+' st-'+(d.status||'open')+'" data-id="'+esc(d.id)+'">'
      +'<div class="sgh"><span class="who">'+srcLabel(d)+'</span><button type="button" class="rng" data-jump="'+(isWhole(d)?1:d.start)+'">'+rangeLabel(d)+'</button>'
      +'<span class="stt">'+(d.status==='applied'?(clash?'overlaps another applied change':'applied'):d.status==='dismissed'?'dismissed':d.status==='pushed'?'on GitHub'+(d.pushed_short?' in '+esc(d.pushed_short):''):d.status==='in_review'?'in pull request'+(d.pr_number?' #'+esc(String(d.pr_number)):''):'not applied')+'</span></div>'
      +(d.title?'<h4>'+esc(d.title)+'</h4>':'')+(d.note?'<p class="sgn">'+esc(d.note)+'</p>':'')
      +'<div class="dpre" tabindex="0" aria-label="Change preview">'+rows+'</div>'
      +'<div class="sga">'+((d.status==='pushed'||d.status==='in_review')?((d.pr_url||d.pushed_url)?'<a class="btn" href="'+esc(d.pr_url||d.pushed_url)+'" target="_blank" rel="noopener">Open on GitHub</a>':'')+'<button type="button" data-act="copy">Copy code</button><button type="button" class="danger" data-act="delete">Delete</button></div></article>':(d.status==='applied'?'<button type="button" data-act="unapply">Unapply</button>':'<button type="button" class="pri" data-act="apply">Apply to draft</button>'))
      +((d.status==='pushed'||d.status==='in_review')?'':'<button type="button" data-act="edit">Edit</button><button type="button" data-act="copy">Copy code</button>'
      +(d.status==='dismissed'?'<button type="button" data-act="restore">Restore</button>':'<button type="button" data-act="dismiss">Dismiss</button>')
      +'<button type="button" class="danger" data-act="delete">Delete</button></div></article>');
  }
  function renderDrafts(){
    if(!current||!draftsOn) return;
    const p=current.p, list=Store.forFile(p);
    $('dc-file').textContent=baseName(p);
    const nA=list.filter(d=>d.status==='applied').length, nO=list.filter(d=>d.status==='open').length;
    $('dc-count').textContent=list.length?(nA+' applied \u00b7 '+nO+' waiting'+(list.length-nA-nO?' \u00b7 '+(list.length-nA-nO)+' dismissed':'')):'none yet';
    const sentSt=s=>s==='pushed'||s==='in_review';
    const vis=list.filter(d=>d.status!=='dismissed'&&!sentSt(d.status)), dis=list.filter(d=>d.status==='dismissed'), sent=list.filter(d=>sentSt(d.status));
    $('sg-list').innerHTML=vis.length?vis.map(cardHtml).join(''):'<p class="empty small">No suggestions for this file yet. Ask Claude with the prompt above, paste a reply, or write your own change.</p>';
    $('sg-dismissed').innerHTML=(sent.length?'<details><summary>'+sent.length+' sent to GitHub</summary>'+sent.map(cardHtml).join('')+'</details>':'')+(dis.length?'<details><summary>'+dis.length+' dismissed</summary>'+dis.map(cardHtml).join('')+'</details>':'');
    $('tg-drafts').querySelector('.n').textContent=list.filter(d=>d.status!=='dismissed'&&!sentSt(d.status)).length||'';
    composePrompt();
  }
  dcol.addEventListener('click',async e=>{
    const jb=e.target.closest('[data-jump]'); if(jb){ if(viewDraft) setView(false); scrollToLine(+jb.dataset.jump,true); return }
    const a=e.target.closest('[data-act]'); if(!a) return;
    const card=a.closest('.sg'); const id=card&&card.dataset.id; const d=id&&Store.docs.get(id); if(!d) return;
    const act=a.dataset.act;
    if(act==='apply'){ const {ok}=appliedFor(d.path); const c=ok.find(o=>overlaps(o,d)); if(c){ toast('Unapply \u201c'+(c.title||rangeLabel(c))+'\u201d first: the line ranges overlap'); return } await Store.update(id,{status:'applied'}) }
    else if(act==='unapply'||act==='restore') await Store.update(id,{status:'open'});
    else if(act==='dismiss') await Store.update(id,{status:'dismissed'});
    else if(act==='copy') copyText(d.code||'','Code');
    else if(act==='edit') editInForm(d);
    else if(act==='delete'){
      if(a.dataset.sure!=='1'){ a.dataset.sure='1'; a.textContent='Confirm delete'; setTimeout(()=>{a.dataset.sure='';a.textContent='Delete'},3000); return }
      await Store.remove(id);
    }
  });

  /* write-your-own form */
  const fS=$('own-start'), fE=$('own-end'), fT=$('own-title'), fC=$('own-code'), fW=$('own-whole');
  let editing=null;
  function fillRange(s,e){ fW.checked=false; fS.disabled=fE.disabled=false; fS.value=s; fE.value=e; }
  function loadOriginal(){ if(!current) return; const L=linesOf(current.p); fC.value=fW.checked?L.join('\n'):L.slice((+fS.value||1)-1,+fE.value||+fS.value).join('\n') }
  $('own-load').addEventListener('click',loadOriginal);
  fW.addEventListener('change',()=>{ fS.disabled=fE.disabled=fW.checked });
  $('own-note').addEventListener('click',()=>{ if(curNote){ fillRange(curNote.s,curNote.e); loadOriginal() } });
  function editInForm(d){
    editing=d.id; $('add-tabs').querySelector('[data-pane="own"]').click();
    if(isWhole(d)){ fW.checked=true; fS.disabled=fE.disabled=true } else fillRange(d.start,d.end||d.start);
    fT.value=d.title||''; fC.value=d.code||''; $('own-save').textContent='Save changes'; $('own-cancel').hidden=false;
    $('add-box').open=true; fC.focus();
  }
  $('own-cancel').addEventListener('click',()=>{ editing=null; $('own-save').textContent='Add my suggestion'; $('own-cancel').hidden=true; fT.value='';fC.value='' });
  $('own-form').addEventListener('submit',async e=>{
    e.preventDefault(); if(!current) return;
    const L=linesOf(current.p).length;
    let s=fW.checked?0:Math.max(1,Math.min(L,+fS.value||1)), en=fW.checked?0:Math.max(s,Math.min(L,+fE.value||s));
    const doc={path:current.p,start:s,end:en,code:fC.value.replace(/\s+$/,''),title:fT.value.trim()};
    if(editing){ await Store.update(editing,doc); toast('Suggestion updated') }
    else { await Store.add(Object.assign(doc,{source:'self',origin:'form'})); toast('Your suggestion was added') }
    $('own-cancel').click();
  });

  /* add-pane tabs */
  $('add-tabs').addEventListener('click',e=>{ const b=e.target.closest('button[data-pane]'); if(!b) return;
    $('add-tabs').querySelectorAll('button').forEach(x=>x.setAttribute('aria-selected',x===b));
    $('own-form').hidden=b.dataset.pane!=='own'; $('pane-paste').hidden=b.dataset.pane!=='paste' });
  $('ck-form').addEventListener('submit',e=>e.preventDefault());
  codeScroll.addEventListener('scroll',()=>{ $('marks').style.transform='translateX('+codeScroll.scrollLeft+'px)' },{passive:true});
