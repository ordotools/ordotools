  /* ---------- applying suggestions ---------- */
  const isWhole = d => !(d.start>0);
  function overlaps(a,b){ if(isWhole(a)||isWhole(b)) return true; return !(a.end<b.start||b.end<a.start) }
  function appliedFor(p){
    const ok=[], clashes=[];
    Store.forFile(p).filter(d=>d.status==='applied').sort((a,b)=>(a.updated||0)-(b.updated||0)).forEach(d=>{
      if(ok.some(o=>overlaps(o,d))) clashes.push(d); else ok.push(d);
    });
    return {ok, clashes};
  }
  /* draft lines tagged with the suggestion that produced them */
  function buildDraft(p){
    const orig=linesOf(p), {ok,clashes}=appliedFor(p);
    const whole=ok.find(isWhole);
    let out;
    if(whole){ out=splitLines(whole.code).map(t=>({t,sid:whole.id,src:whole.source})) }
    else{
      out=[]; const rs=ok.slice().sort((a,b)=>a.start-b.start); let i=1;
      for(const r of rs){
        while(i<r.start&&i<=orig.length){ out.push({t:orig[i-1],o:i}); i++ }
        splitLines(r.code).forEach(t=>out.push({t,sid:r.id,src:r.source}));
        i=Math.max(i,(r.end||r.start-1)+1);
      }
      while(i<=orig.length){ out.push({t:orig[i-1],o:i}); i++ }
    }
    return {lines:out, applied:ok, clashes, changed: ok.length>0 || !BY.has(p)};
  }
  /* Myers diff on line arrays -> list of [op, aIndex, bIndex] with op ' ', '-', '+' */
  function diff(a,b){
    const N=a.length,M=b.length,MAX=N+M,V=new Int32Array(2*MAX+2),trace=[];
    let x,y,done=false;
    for(let d=0; d<=MAX && !done; d++){
      trace.push(V.slice());
      for(let k=-d;k<=d;k+=2){
        if(k===-d||(k!==d&&V[MAX+k-1]<V[MAX+k+1])) x=V[MAX+k+1]; else x=V[MAX+k-1]+1;
        y=x-k; while(x<N&&y<M&&a[x]===b[y]){x++;y++}
        V[MAX+k]=x; if(x>=N&&y>=M){done=true;break}
      }
    }
    const ops=[]; x=N; y=M;
    for(let d=trace.length-1; d>=0; d--){
      const Vd=trace[d], k=x-y;
      let pk; if(k===-d||(k!==d&&Vd[MAX+k-1]<Vd[MAX+k+1])) pk=k+1; else pk=k-1;
      const px=Vd[MAX+pk], py=px-pk;
      while(x>px&&y>py){ ops.push([' ',x-1,y-1]); x--; y-- }
      if(d>0){ if(x===px) ops.push(['+',-1,y-1]); else ops.push(['-',x-1,-1]) }
      x=px; y=py;
    }
    return ops.reverse();
  }
  function unifiedDiff(p, a, b, ctx=3){
    const ops=diff(a,b); if(!ops.some(o=>o[0]!==' ')) return '';
    const isNew=!BY.has(p);
    let out='diff --git a/'+p+' b/'+p+'\n'+(isNew?'new file mode 100644\n--- /dev/null\n':'--- a/'+p+'\n')+'+++ b/'+p+'\n';
    let i=0;
    while(i<ops.length){
      if(ops[i][0]===' '){i++;continue}
      let s=Math.max(0,i-ctx), e=i;
      while(true){ let j=e; while(j<ops.length&&ops[j][0]!==' ') j++; let k=j; while(k<ops.length&&ops[k][0]===' '&&k-j<2*ctx) k++;
        if(k<ops.length&&ops[k][0]!==' '&&k-j<2*ctx){e=k;continue} e=Math.min(ops.length,j+ctx); break }
      const h=ops.slice(s,e);
      const aStart=(h.find(o=>o[1]>=0)||[0,-1])[1]+1, bStart=(h.find(o=>o[2]>=0)||[0,0,-1])[2]+1;
      const aLen=h.filter(o=>o[0]!=='+').length, bLen=h.filter(o=>o[0]!=='-').length;
      out+='@@ -'+(aLen?aStart:aStart-1)+','+aLen+' +'+(bLen?bStart:bStart-1)+','+bLen+' @@\n';
      h.forEach(o=>{ out+=o[0]+(o[0]==='+'?b[o[2]]:a[o[1]])+'\n' });
      i=e;
    }
    return out;
  }
  /* view map between original and draft line numbers */
  function makeViewMap(p){
    const dr=buildDraft(p); const a=linesOf(p), b=dr.lines.map(l=>l.t);
    const ops=diff(a,b); const o2d=new Int32Array(a.length+2), d2o=new Int32Array(b.length+2), chg=[];
    let lastO=1,lastD=1;
    ops.forEach(o=>{ if(o[0]===' '){o2d[o[1]+1]=o[2]+1; d2o[o[2]+1]=o[1]+1; lastO=o[1]+1; lastD=o[2]+1}
      else if(o[0]==='+'){ d2o[o[2]+1]=lastO; chg.push({d:o[2]+1, src:dr.lines[o[2]].src||'self'}) }
      else { o2d[o[1]+1]=lastD } });
    return {o2d,d2o,draft:dr,text:b.join('\n'),changes:chg,lines:b.length};
  }

  /* ---------- check results kept for prompts ---------- */
  let lastCheck=null; try{ lastCheck=JSON.parse(localStorage.getItem('ordo.lastCheck')||'null') }catch(e){}

  /* ---------- drafts column UI ---------- */
  const split=$('split'), dcol=$('drafts-col');
  let draftsOn=store.get('ordo.drafts')==='1', docsOn=store.get('ordo.docs')!=='0', viewDraft=false, curNote=null, pending=[];
  function applyLayout(){
    split.classList.toggle('with-drafts',draftsOn); split.classList.toggle('no-docs',!docsOn);
    dcol.hidden=!draftsOn;
    $('tg-drafts').setAttribute('aria-pressed',draftsOn); $('tg-docs').setAttribute('aria-pressed',docsOn);
    store.set('ordo.drafts',draftsOn?'1':'0'); store.set('ordo.docs',docsOn?'1':'0');
  }
  const narrow=()=>window.innerWidth<=1100;
  $('tg-drafts').addEventListener('click',()=>{ draftsOn=!draftsOn; if(draftsOn&&narrow()) docsOn=false; if(!draftsOn&&!docsOn) docsOn=true; applyLayout(); if(draftsOn) renderDrafts() });
  $('tg-docs').addEventListener('click',()=>{ docsOn=!docsOn; if(docsOn&&narrow()) draftsOn=false; if(!docsOn&&!draftsOn){draftsOn=true; renderDrafts()} applyLayout() });
  if(narrow()&&draftsOn&&docsOn) docsOn=false;

  /* original/draft view toggle */
  const viewSeg=$('view-seg');
  viewSeg.addEventListener('click',e=>{ const b=e.target.closest('button[data-view]'); if(!b) return; setView(b.dataset.view==='draft') });
  function setView(d){
    if(!current) return;
    const top=codeScroll.scrollTop, line=O(Math.floor((top+codeScroll.clientHeight*0.3-PAD)/LH)+1);
    viewDraft=d && hasDraft(current.p);
    paintCode();
    if(line>1){ codeScroll.scrollTop=Math.max(0,PAD+(V(line)-1)*LH-codeScroll.clientHeight*0.3+LH) }
    active=-2; onScroll(true);
  }
  function hasDraft(p){ return Store.forFile(p).some(d=>d.status==='applied') }
  function paintCode(){
    const p=current.p, f=current;
    const mk=$('marks'); mk.innerHTML='';
    viewSeg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed', (b.dataset.view==='draft')===viewDraft));
    viewSeg.hidden=!hasDraft(p); if(!hasDraft(p)) viewDraft=false;
    $('draft-banner').hidden=!viewDraft;
    if(viewDraft){
      viewMap=makeViewMap(p);
      gut.textContent=Array.from({length:Math.max(viewMap.lines,1)},(_,k)=>k+1).join('\n');
      let html; try{ html=window.hljs?hljs.highlight(viewMap.text,{language:'python',ignoreIllegals:true}).value:esc(viewMap.text) }catch(e){ html=esc(viewMap.text) }
      srcShown=''; srcCode.style.minWidth=''; srcCode.innerHTML=html;
      viewMap.changes.forEach(c=>{ const d=document.createElement('div'); d.className='mk solid '+c.src; d.style.top=(PAD+(c.d-1)*LH)+'px'; d.style.height=LH+'px'; mk.appendChild(d) });
      $('draft-banner').textContent='Draft view \u00b7 '+viewMap.draft.applied.length+' applied change'+(viewMap.draft.applied.length===1?'':'s')+(viewMap.draft.clashes.length?' \u00b7 '+viewMap.draft.clashes.length+' skipped (overlap)':'')+' \u00b7 line numbers are the draft\u2019s; notes follow the original.';
    } else {
      viewMap=null;
      gut.textContent=Array.from({length:Math.max(f.lines,1)},(_,k)=>k+1).join('\n');
      paintSrc(f);
      Store.forFile(p).filter(d=>d.status!=='dismissed').forEach(d=>{
        const s=isWhole(d)?1:d.start, e=isWhole(d)?Math.max(1,f.lines):Math.max(d.start,d.end||d.start);
        const m=document.createElement('div'); m.className='mk '+(d.source==='claude'?'claude':'self')+(d.status==='applied'?' solid':'');
        m.style.top=(PAD+(s-1)*LH)+'px'; m.style.height=((e-s+1)*LH)+'px'; m.title=(d.source==='claude'?'Claude':'Your')+' suggestion: '+(d.title||'untitled'); mk.appendChild(m);
      });
    }
    paintUpd(f);
    if(active>=0&&notes[active]) placeBand(band,notes[active]);
  }
