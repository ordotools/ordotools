  /* =====================================================================
     Reference tab: sub-tabs for every section except the structure map,
     and a dependency tree for the module index with hover cards.
     ===================================================================== */
  const panR=$('panel-ref'), tabR=$('tab-ref'), subBar=$('ref-subtabs');
  const SUBS=[...subBar.querySelectorAll('[role="tab"]')];
  function showRef(){
    if(activeIdx>=0) saveScroll(); else if(activeIdx===-1) overviewY=window.scrollY;
    activeIdx=-3; panO.hidden=true; panC.hidden=true; $('panel-check').hidden=true; panP.hidden=true; panR.hidden=false; renderTabs(); window.scrollTo(0,0);
  }
  tabR.addEventListener('click',showRef);
  function pickSub(id, focus){
    const b=SUBS.find(x=>x.dataset.sec===id)||SUBS[0];
    SUBS.forEach(x=>{ const on=x===b; x.setAttribute('aria-selected',on); x.tabIndex=on?0:-1; $(x.dataset.sec).hidden=!on });
    store.set('ordo.refsub',b.dataset.sec); if(focus) b.focus();
  }
  subBar.addEventListener('click',e=>{ const b=e.target.closest('[role="tab"]'); if(b){ pickSub(b.dataset.sec); window.scrollTo(0,0) } });
  subBar.addEventListener('keydown',e=>{
    const i=SUBS.indexOf(document.activeElement); if(i<0) return;
    const n=e.key==='ArrowRight'?i+1:e.key==='ArrowLeft'?i-1:e.key==='Home'?0:e.key==='End'?SUBS.length-1:null;
    if(n==null) return; e.preventDefault(); pickSub(SUBS[(n+SUBS.length)%SUBS.length].dataset.sec,true);
  });
  pickSub(store.get('ordo.refsub')||SUBS[0].dataset.sec);
  /* counts on the sub-tabs */
  const setCount=(id,n)=>{ const b=SUBS.find(x=>x.dataset.sec===id); if(b) b.querySelector('.n').textContent=n };
  setCount('findings',document.querySelectorAll('#findings-list .finding').length);
  setCount('modules',FILES.length);
  setCount('routes',document.querySelectorAll('#route-roots .rgroup > .tree > li').length||'');

  /* ---------- module dependency tree ---------- */
  const modSec=$('modules'), modSeg=$('mod-view'), listBox=$('mod-list'), treeBox=$('mod-tree');
  const tdir=$('mt-dir'), tq=$('mt-q'), tbody=$('mt-body');
  let mview=store.get('ordo.modview')||'list';
  function setModView(v){ mview=v; modSeg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v)); listBox.hidden=v!=='list'; treeBox.hidden=v!=='tree'; store.set('ordo.modview',v); if(v==='tree'&&!tbody.childElementCount) drawTree() }
  modSeg.addEventListener('click',e=>{ const b=e.target.closest('button[data-v]'); if(b) setModView(b.dataset.v) });

  const ORDER=['run','tool','build','broken','legacy','unused'];
  const kidsOf=(p,dir)=>{ const f=BY.get(p); return (dir==='down'?f.imp:f.by).filter(x=>BY.has(x)).slice().sort() };
  function nodeHtml(p,dir,anc){
    const f=BY.get(p), st=S[f.st], kids=kidsOf(p,dir), cyc=anc.includes(p);
    const n=kids.length;
    return '<li data-p="'+esc(p)+'" data-anc="'+esc(anc.concat(p).join('|'))+'"><div class="trow">'
      +'<button type="button" class="tog'+(n&&!cyc?'':' leaf')+'" aria-expanded="false" aria-label="Show what '+esc(baseName(p))+(dir==='down'?' imports':' is imported by')+'">\u25b8</button>'
      +'<button type="button" class="mlabel" data-open="'+esc(p)+'" aria-describedby="modpop"><span class="sdot '+st[1]+'" aria-hidden="true"></span>'+esc(p)+'</button>'
      +(n&&!cyc?'<span class="ln2">'+n+(dir==='down'?' import'+(n===1?'':'s'):' importer'+(n===1?'':'s'))+'</span>':'')
      +(cyc?'<span class="cyc">import cycle</span>':'')+'</div></li>';
  }
  function expand(li,open){
    const tog=li.querySelector(':scope > .trow > .tog'); if(!tog||tog.classList.contains('leaf')) return;
    let ul=li.querySelector(':scope > ul');
    if(open===undefined) open=tog.getAttribute('aria-expanded')!=='true';
    if(open&&!ul){ const anc=li.dataset.anc.split('|'); ul=document.createElement('ul'); ul.className='tree';
      ul.innerHTML=kidsOf(li.dataset.p,tdir.value).map(k=>nodeHtml(k,tdir.value,anc)).join(''); li.appendChild(ul); applyHighlight() }
    if(ul) ul.hidden=!open; tog.setAttribute('aria-expanded',open); tog.textContent=open?'\u25be':'\u25b8';
  }
  function drawTree(){
    const dir=tdir.value, all=FILES.map(f=>f.p);
    const linked=all.filter(p=>BY.get(p).imp.length||BY.get(p).by.length);
    let roots=linked.filter(p=>dir==='down'?!BY.get(p).by.length:!BY.get(p).imp.length);
    /* anything only reachable through a cycle becomes a root too */
    const seen=new Set(), stack=roots.slice();
    while(stack.length){ const p=stack.pop(); if(seen.has(p)) continue; seen.add(p); kidsOf(p,dir).forEach(k=>stack.push(k)) }
    const extra=linked.filter(p=>!seen.has(p));
    const groups=ORDER.map(k=>({k,title:S[k][0],items:roots.filter(p=>BY.get(p).st===k)})).filter(g=>g.items.length);
    if(extra.length) groups.push({k:'cyc',title:'Only reachable through an import cycle',items:extra});
    const alone=all.filter(p=>!BY.get(p).imp.length&&!BY.get(p).by.length);
    const head=dir==='down'?'Entry points: files nothing imports. Expand one to follow what it imports.':'Foundations: files that import no other project file. Expand one to see who depends on it.';
    tbody.innerHTML='<p class="small mt-lede">'+head+'</p>'
      +groups.map(g=>'<div class="rgroup"><h3>'+esc(g.title)+' <span class="small">\u00b7 '+g.items.length+'</span></h3><ul class="tree" role="tree">'+g.items.map(p=>nodeHtml(p,dir,[])).join('')+'</ul></div>').join('')
      +'<details class="rgroup mt-alone"><summary><h3>Standalone files <span class="small">\u00b7 '+alone.length+'</span></h3><span class="small">data, templates, docs and scripts with no project imports either way</span></summary><ul class="tree">'+alone.map(p=>nodeHtml(p,dir,[])).join('')+'</ul></details>';
    /* open the runtime entry points one level so the first view says something */
    { const g=tbody.querySelector('.rgroup'); if(g){ g.querySelectorAll(':scope > .tree > li').forEach(li=>expand(li,true));
      /* follow one real chain a few levels down so the first view shows the layering */
      const first=g.querySelector(':scope > .tree > li[data-p="run.py"]')||g.querySelector(':scope > .tree > li');
      let level=[first]; for(let d=0; d<4; d++){ const nxt=[]; level.forEach(li=>{ expand(li,true); li.querySelectorAll(':scope > ul > li').forEach(c=>nxt.push(c)) }); level=nxt.slice(0,6) } } }
    applyHighlight();
  }
  tdir.addEventListener('change',drawTree);
  tbody.addEventListener('click',e=>{ const t=e.target.closest('.tog'); if(t&&!t.classList.contains('leaf')){ expand(t.closest('li')) } });
  $('mt-expand').addEventListener('click',()=>{ let n=0; const go=()=>{ const c=[...tbody.querySelectorAll('.tog[aria-expanded="false"]:not(.leaf)')].filter(t=>!t.closest('details:not([open])')); c.forEach(t=>expand(t.closest('li'),true)); n++; if(c.length&&n<6) go() }; go() });
  $('mt-collapse').addEventListener('click',()=>{ tbody.querySelectorAll('.tog[aria-expanded="true"]').forEach(t=>expand(t.closest('li'),false)) });
  /* status filter and search both highlight; nothing is removed from the tree */
  function applyHighlight(){
    const q=tq.value.trim().toLowerCase(), k=cur;
    tbody.querySelectorAll('.mlabel').forEach(b=>{ const p=b.dataset.open, f=BY.get(p);
      const okS=k==='all'||f.st===k, okQ=!q||p.toLowerCase().includes(q);
      b.classList.toggle('dim',!(okS&&okQ)); b.classList.toggle('hit',!!q&&okQ) });
    $('mt-note').textContent=(k!=='all'?'Highlighting '+S[k][0].toLowerCase()+' files. ':'')+(q?'Matches for \u201c'+tq.value.trim()+'\u201d are underlined; expand branches to reach deeper ones.':'');
  }
  tq.addEventListener('input',applyHighlight);
  fl.addEventListener('click',()=>setTimeout(applyHighlight,0));

  /* hover card: status and role */
  const pop=$('modpop'); let popFor=null, popT=0, hideT=0, lastPtr='mouse';
  function showPop(el){
    clearTimeout(hideT);
    const p=el.dataset.open, f=BY.get(p), st=S[f.st];
    popFor=el;
    pop.innerHTML='<div class="mp-h"><span class="mp-p">'+esc(p)+'</span><span class="chip '+st[1]+'" data-gl="status:'+f.st+'">'+esc(st[0])+'</span></div>'
      +'<div class="mp-sec"><span class="exl">Role</span><div class="mp-role">'+(f.role||'\u2014')+'</div></div>'
      +(f.sum?'<div class="mp-sec"><span class="exl">Summary</span><div class="mp-sum">'+f.sum+'</div></div>':'')
      +'<div class="mp-meta">imports '+f.imp.length+' \u00b7 imported by '+f.by.length+' \u00b7 '+f.lines.toLocaleString()+' lines</div>'
      +'<div class="mp-act"><button type="button" class="btn" data-open="'+esc(p)+'">Open file</button></div>';
    pop.hidden=false;
    const r=el.getBoundingClientRect(), pw=Math.min(380,window.innerWidth-24);
    pop.style.width=pw+'px';
    let left=Math.min(Math.max(12,r.left), window.innerWidth-pw-12);
    pop.style.left=left+'px'; pop.style.top='0px';
    const ph=pop.offsetHeight, below=r.bottom+8, above=r.top-8-ph;
    pop.style.top=((below+ph<=window.innerHeight-8||above<8)?below:above)+'px';
  }
  function hidePop(now){ clearTimeout(popT); clearTimeout(hideT); const f=()=>{ pop.hidden=true; popFor=null }; if(now) f(); else hideT=setTimeout(f,160) }
  tbody.addEventListener('pointerover',e=>{ const el=e.target.closest('.mlabel'); if(!el||e.pointerType==='touch') return; clearTimeout(popT); popT=setTimeout(()=>showPop(el),180) });
  tbody.addEventListener('pointerout',e=>{ const el=e.target.closest('.mlabel'); if(el&&!el.contains(e.relatedTarget)){ clearTimeout(popT); hidePop() } });
  tbody.addEventListener('focusin',e=>{ const el=e.target.closest('.mlabel'); if(el&&el.matches(':focus-visible')) showPop(el) });
  tbody.addEventListener('focusout',e=>{ if(e.target.closest('.mlabel')) hidePop() });
  pop.addEventListener('pointerenter',()=>clearTimeout(hideT));
  pop.addEventListener('pointerleave',()=>hidePop());
  tbody.addEventListener('pointerdown',e=>{ lastPtr=e.pointerType },true);
  /* touch: first tap shows the card, the card's button opens the file */
  tbody.addEventListener('click',e=>{ const el=e.target.closest('.mlabel'); if(!el) return;
    if(lastPtr==='touch'&&popFor!==el){ e.preventDefault(); e.stopPropagation(); showPop(el) } else hidePop(true) },true);
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!pop.hidden) hidePop(true) });
  document.addEventListener('pointerdown',e=>{ if(!pop.hidden&&!pop.contains(e.target)&&!e.target.closest('.mlabel')) hidePop(true) });
  window.addEventListener('scroll',()=>{ if(!pop.hidden) hidePop(true) },{passive:true});
  pop.addEventListener('click',e=>{ if(e.target.closest('[data-open]')) hidePop(true) });
  setModView(mview);
