  /* ---------- tabs ---------- */
  const tabO=document.getElementById('tab-overview'), ftabsEl=document.getElementById('ftabs'), hint=document.getElementById('tabhint');
  const panO=document.getElementById('panel-overview'), panC=document.getElementById('panel-code'), panP=document.getElementById('panel-pdf');
  let tabs=[], activeIdx=-1, overviewY=0, rendered=null, history=[];
  let paintFiles=()=>{};   // set by 22-files
  try{ const saved=JSON.parse(store.get('ordo.tabs')||'[]'); tabs=saved.filter(p=>BY.has(p)).map(p=>({p,codeTop:0,docTop:0})) }catch(e){}
  const persist=()=>{store.set('ordo.tabs',JSON.stringify(tabs.map(t=>t.p)));store.set('ordo.active',activeIdx>=0?tabs[activeIdx].p:'')};

  function tabLabel(p){
    const b=baseName(p); const dup=tabs.filter(t=>baseName(t.p)===b).length>1;
    if(!dup) return esc(b);
    const parts=p.split('/'); return '<small>'+esc(parts[parts.length-2]||'')+'/</small>'+esc(b);
  }
  function renderTabs(){
    ftabsEl.innerHTML=tabs.map((t,i)=>'<div class="ftab" role="tab" tabindex="0" id="ftab-'+i+'" data-i="'+i+'" aria-selected="'+(i===activeIdx)+'" title="'+esc(t.p)+'"><span class="nm">'+tabLabel(t.p)+'</span><button type="button" class="x" tabindex="-1" aria-label="Close '+esc(baseName(t.p))+'">\u00d7</button></div>').join('');
    hint.hidden=tabs.length>0;
    tabO.setAttribute('aria-selected',activeIdx===-1); document.getElementById('tab-check').setAttribute('aria-selected',activeIdx===-2); document.getElementById('tab-ref').setAttribute('aria-selected',activeIdx===-3); document.getElementById('tab-pdf').setAttribute('aria-selected',activeIdx===-4); { const tg=document.getElementById('tab-gloss'), pg=document.getElementById('panel-gloss'); if(tg){ tg.setAttribute('aria-selected',activeIdx===-5); pg.hidden=activeIdx!==-5 } } { const tg=document.getElementById('tab-gloss'), pg=document.getElementById('panel-gloss'); if(tg){ tg.setAttribute('aria-selected',activeIdx===-5); pg.hidden=activeIdx!==-5 } const th=document.getElementById('tab-hist'), ph=document.getElementById('panel-hist'); if(th){ th.setAttribute('aria-selected',activeIdx===-6); ph.hidden=activeIdx!==-6 } }
    const a=ftabsEl.children[activeIdx]; if(a) a.scrollIntoView({block:'nearest',inline:'nearest'});
    persist(); paintFiles();
  }
  function saveScroll(){ if(activeIdx>=0&&tabs[activeIdx]){tabs[activeIdx].codeTop=codeScroll.scrollTop;tabs[activeIdx].docTop=docScroll.scrollTop} }
  function showOverview(){
    if(activeIdx>=0) saveScroll();
    activeIdx=-1; panO.hidden=false; panC.hidden=true; document.getElementById('panel-check').hidden=true; document.getElementById('panel-ref').hidden=true; panP.hidden=true; renderTabs(); window.scrollTo(0,overviewY);
  }
  function activate(i, opts={}){
    if(i<0||i>=tabs.length){showOverview();return}
    if(activeIdx===-1) overviewY=window.scrollY; else if(activeIdx>=0) saveScroll();
    activeIdx=i; panO.hidden=true; panC.hidden=false; document.getElementById('panel-check').hidden=true; document.getElementById('panel-ref').hidden=true; panP.hidden=true; renderTabs(); window.scrollTo(0,0);
    const t=tabs[i];
    if(rendered!==t.p) renderFile(t.p);
    sizeSplit();
    if(opts.line){ scrollToLine(opts.line,true) }
    else { codeScroll.scrollTop=t.codeTop; docScroll.scrollTop=t.docTop; active=-1; onScroll(true) }
  }
  function openFile(p, opts={}){
    if(!BY.has(p)) return;
    if(opts.push!==false && activeIdx>=0) pushHistory();
    let i=tabs.findIndex(t=>t.p===p);
    if(i<0){ const at=activeIdx>=0?activeIdx+1:tabs.length; tabs.splice(at,0,{p,codeTop:0,docTop:0}); i=at }
    activate(i, opts);
  }
  function closeTab(i){
    const wasActive=i===activeIdx; if(wasActive) saveScroll();
    tabs.splice(i,1);
    history=history.filter(h=>tabs.some(t=>t.p===h.p)); updateBack();
    if(wasActive){ activeIdx=-1; if(tabs.length) activate(Math.min(i,tabs.length-1)); else showOverview() }
    else { if(i<activeIdx) activeIdx--; renderTabs() }
  }
  function moveTab(from,to){
    if(to<0||to>=tabs.length||from===to) return;
    const [t]=tabs.splice(from,1); tabs.splice(to,0,t);
    if(activeIdx===from) activeIdx=to; else if(from<activeIdx&&to>=activeIdx) activeIdx--; else if(from>activeIdx&&to<=activeIdx) activeIdx++;
    renderTabs(); ftabsEl.children[to]?.focus();
  }
  tabO.addEventListener('click',showOverview);
  ftabsEl.addEventListener('click',e=>{
    const tab=e.target.closest('.ftab'); if(!tab||dragJustEnded) return;
    const i=+tab.dataset.i;
    if(e.target.closest('.x')){closeTab(i);return}
    if(i!==activeIdx) activate(i);
  });
  ftabsEl.addEventListener('auxclick',e=>{ if(e.button===1){const tab=e.target.closest('.ftab'); if(tab){e.preventDefault();closeTab(+tab.dataset.i)}} });
  ftabsEl.addEventListener('keydown',e=>{
    const tab=e.target.closest('.ftab'); if(!tab) return; const i=+tab.dataset.i;
    if(e.altKey&&e.shiftKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();moveTab(i,i+(e.key==='ArrowLeft'?-1:1));return}
    if(e.key==='ArrowRight'){e.preventDefault();(ftabsEl.children[i+1]||ftabsEl.children[0]).focus()}
    else if(e.key==='ArrowLeft'){e.preventDefault(); i?ftabsEl.children[i-1].focus():tabO.focus()}
    else if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(i)}
    else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();closeTab(i);(ftabsEl.children[Math.min(i,tabs.length-1)]||tabO).focus()}
  });
  tabO.addEventListener('keydown',e=>{ if(e.key==='ArrowRight'&&ftabsEl.children[0]){e.preventDefault();ftabsEl.children[0].focus()} });

  /* drag to reorder (mouse, pen and touch) */
  let drag=null, dragJustEnded=false;
  ftabsEl.addEventListener('pointerdown',e=>{
    const tab=e.target.closest('.ftab'); if(!tab||e.target.closest('.x')||e.button>0) return;
    drag={el:tab,i:+tab.dataset.i,x0:e.clientX,y0:e.clientY,id:e.pointerId,on:false,to:+tab.dataset.i};
  });
  ftabsEl.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id) return;
    const dx=e.clientX-drag.x0;
    if(!drag.on){ if(Math.abs(dx)<6||Math.abs(e.clientY-drag.y0)>Math.abs(dx)) return; drag.on=true; drag.el.classList.add('dragging'); try{drag.el.setPointerCapture(e.pointerId)}catch(_){} }
    drag.el.style.transform='translateX('+dx+'px)';
    const kids=[...ftabsEl.children]; let to=drag.i;
    kids.forEach((k,j)=>{ if(j===drag.i) return; const r=k.getBoundingClientRect(), mid=r.left+r.width/2; if(j<drag.i&&e.clientX<mid) to=Math.min(to,j); if(j>drag.i&&e.clientX>mid) to=Math.max(to,j) });
    drag.to=to;
    kids.forEach(k=>k.classList.remove('drop-before','drop-after'));
    if(to!==drag.i) kids[to].classList.add(to<drag.i?'drop-before':'drop-after');
    const sr=ftabsEl.getBoundingClientRect();
    if(e.clientX<sr.left+24) ftabsEl.scrollLeft-=12; else if(e.clientX>sr.right-24) ftabsEl.scrollLeft+=12;
  });
  function endDrag(e){
    if(!drag||(e&&e.pointerId!==drag.id)) return;
    const d=drag; drag=null;
    if(!d.on) return;
    d.el.style.transform=''; d.el.classList.remove('dragging');
    dragJustEnded=true; setTimeout(()=>dragJustEnded=false,0);
    moveTab(d.i,d.to);
  }
  ftabsEl.addEventListener('pointerup',endDrag); ftabsEl.addEventListener('pointercancel',e=>{ if(drag){drag.el.style.transform='';drag.el.classList.remove('dragging');[...ftabsEl.children].forEach(k=>k.classList.remove('drop-before','drop-after'));drag=null} });

  /* back history */
  const backBtn=document.getElementById('cv-back');
  function pushHistory(){ if(activeIdx<0) return; history.push({p:tabs[activeIdx].p, top:codeScroll.scrollTop}); if(history.length>50) history.shift(); updateBack() }
  function updateBack(){ backBtn.disabled=!history.length; backBtn.title=history.length?'Back to '+history[history.length-1].p+' (Alt+Left)':'Back (Alt+Left)' }
  function goBack(){
    const h=history.pop(); updateBack(); if(!h) return;
    const i=tabs.findIndex(t=>t.p===h.p); if(i<0) return;
    tabs[i].codeTop=h.top; activate(i);
  }
  backBtn.addEventListener('click',goBack);
  document.addEventListener('keydown',e=>{ if(e.altKey&&!e.shiftKey&&e.key==='ArrowLeft'&&!panC.hidden){e.preventDefault();goBack()} });
