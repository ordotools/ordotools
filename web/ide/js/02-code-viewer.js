  /* ---------- code viewer ---------- */
  const codeScroll=document.getElementById('code-scroll'), docScroll=document.getElementById('doc-scroll');
  const gut=document.getElementById('gut'), srcCode=document.getElementById('src-code');
  const band=document.getElementById('band'), bandH=document.getElementById('band-hov'), flash=document.getElementById('flash');
  const notesEl=document.getElementById('notes'), pick=document.getElementById('cv-pick');
  const LH=20, PAD=12, cache=new Map();
  let current=null, notes=[], active=-1, lockUntil=0, docTouched=0, viewMap=null;
  const V=l=>viewMap?(viewMap.o2d[l]||l):l, O=l=>viewMap?(viewMap.d2o[l]||l):l;

  const groups={}; FILES.forEach(f=>{const d=f.p.includes('/')?f.p.slice(0,f.p.lastIndexOf('/')):'(root)';(groups[d]=groups[d]||[]).push(f)});
  pick.innerHTML='<option value="">Choose a file\u2026</option>'+Object.keys(groups).sort().map(g=>'<optgroup label="'+esc(g)+'">'+groups[g].map(f=>'<option value="'+esc(f.p)+'">'+esc(baseName(f.p))+'</option>').join('')+'</optgroup>').join('');
  pick.addEventListener('change',()=>{ const v=pick.value; pick.value=''; if(v) openFile(v) });

  function highlighted(f){
    if(cache.has(f.p)) return cache.get(f.p);
    let o=null;
    try{ if(window.hljs && f.code.length) o=hljs.highlight(f.code,{language:hljs.getLanguage(f.lang)?f.lang:'plaintext',ignoreIllegals:true}).value }catch(e){o=null}
    if(o===null) o=esc(f.code);
    cache.set(f.p,o); return o;
  }
  /* Large files: plain text at once, colours worked out in a worker, and only the blocks near the view
     drawn in colour. One block is CB lines; each keeps its exact height, so nothing moves. */
  const BIG=1200, CB=200, hlJobs=new Map(); let hlW=null, hlSeq=0, hlSee=null, srcShown='';
  function hlWorker(){
    if(hlW!==null) return hlW;
    const lib=document.querySelector('script[src*="highlight"]');
    try{ hlW=new Worker('hl-worker.js'); hlW.onmessage=e=>{ const j=hlJobs.get(e.data.id); hlJobs.delete(e.data.id); if(j&&e.data.blocks) j(e.data.blocks) }; hlW.onerror=()=>{ hlW=false }; hlW.postMessage({lib:lib?lib.src:''}) }catch(e){ hlW=false }
    return hlW;
  }
  function paintSrc(f){
    if(srcShown===f.p) return;   // the draft layer asks again right after a file opens
    srcShown=f.p; if(hlSee){ hlSee.disconnect(); hlSee=null }
    srcCode.style.minWidth='';
    if(f.lines<BIG){ srcCode.innerHTML=f.lines?highlighted(f):''; return }
    const L=f.code.split('\n'), frag=document.createDocumentFragment(), els=[]; let wide=0;
    for(let i=0;i<L.length;i+=CB){
      const part=L.slice(i,i+CB), s=document.createElement('span'); part.forEach(x=>{ if(x.length>wide) wide=x.length });
      s.className='cb'; s.dataset.i=els.length; s.style.containIntrinsicSize='auto '+part.length*LH+'px'; s.textContent=part.join('\n')+(i+CB<L.length?'\n':''); frag.append(s); els.push(s);
    }
    srcCode.replaceChildren(frag); srcCode.style.minWidth=wide+'ch';
    const colour=blocks=>{
      cache.set(f.p+'\u0000blocks',blocks); if(srcShown!==f.p) return;
      hlSee=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ hlSee.unobserve(e.target); const b=blocks[+e.target.dataset.i]; if(b!=null) e.target.innerHTML=b } }),{root:codeScroll,rootMargin:'900px 0px'});
      els.forEach(el=>hlSee.observe(el));
    };
    const have=cache.get(f.p+'\u0000blocks'); if(have){ colour(have); return }
    const w=hlWorker(); if(!w) return;   // no worker: the file stays readable in one colour
    const id=++hlSeq; hlJobs.set(id,colour); w.postMessage({id,code:f.code,lang:f.lang,size:CB});
  }
  /* the note band and the hover band move by transform only, so the glide costs no layout */
  function placeBand(el,n){ if(!n){el.hidden=true;return} el.hidden=false; const a=V(n.s), b=Math.max(a,V(n.e)); el.style.transform='translateY('+(PAD+(a-1)*LH)+'px) scaleY('+(b-a+1)+')' }
  function sizeSplit(){ const sp=document.getElementById('split'); sp.parentElement.style.setProperty('--cvh', Math.max(420, window.innerHeight-sp.getBoundingClientRect().top-16)+'px') }
  window.addEventListener('resize',()=>{if(!panC.hidden)sizeSplit()});

  /* relations for one note */
  function chips(list, cls, limit=8){
    if(!list.length) return '';
    const shown=list.slice(0,limit).join(''), rest=list.slice(limit).join('');
    return shown+(rest?'<span class="moreset" hidden>'+rest+'</span><button type="button" class="more">+'+(list.length-limit)+' more</button>':'');
  }
  function noteRelations(p, n){
    const E=(edgesByFile.get(p)||[]).filter(e=>e[2]>=n.s&&e[2]<=n.e);
    const outs=new Map(); E.forEach(e=>{ const k=e[1]; if(!outs.has(k)) outs.set(k,{e,c:0}); outs.get(k).c++ });
    const outList=[...outs.values()].sort((a,b)=>(SYMS[a.e[1]].p===p)-(SYMS[b.e[1]].p===p)||a.e[2]-b.e[2]).map(({e,c})=>{
      const t=SYMS[e[1]]; const ext=t.p!==p;
      return symBtn(t,t.s,(ext?'ext ':'')+(e[3]?'guess':'')).replace('</button>',(c>1?' <span class="f">\u00d7'+c+'</span>':'')+'</button>');
    });
    const defined=(symsByFile.get(p)||[]).filter(s=>s.s>=n.s&&s.s<=n.e&&!s.q.startsWith('<'));
    const ins=new Map();
    defined.forEach(s=>inE[s.i].forEach(e=>{ const k=e[0]+'>'+s.i; if(!ins.has(k)) ins.set(k,{e,c:0,to:s}); ins.get(k).c++ }));
    const inList=[...ins.values()].sort((a,b)=>(SYMS[a.e[0]].p===p)-(SYMS[b.e[0]].p===p)).map(({e,c,to})=>{
      const f=SYMS[e[0]]; const ext=f.p!==p;
      return symBtn(f,e[2],ext?'ext':'').replace('</button>',(defined.length>1?' <span class="f">\u2192 '+esc(shortQ(to))+'</span>':'')+(c>1?' <span class="f">\u00d7'+c+'</span>':'')+'</button>');
    });
    let h='';
    if(outList.length) h+='<div class="relrow"><span class="lbl">Calls</span>'+chips(outList)+'</div>';
    if(inList.length) h+='<div class="relrow"><span class="lbl">Called by</span>'+chips(inList)+'</div>';
    return h?'<div class="rels">'+h+'</div>':'';
  }
  function primarySym(p,n){
    const d=(symsByFile.get(p)||[]).filter(s=>s.s>=n.s&&s.s<=n.e&&!s.q.startsWith('<')&&s.k!=='var');
    if(d.length) return d.sort((a,b)=>inE[b.i].length-inE[a.i].length)[0];
    const enc=(symsByFile.get(p)||[]).filter(s=>s.s<=n.s&&s.e>=n.s&&s.k!=='var').sort((a,b)=>(a.e-a.s)-(b.e-b.s));
    return enc[0]||null;
  }
  function routeHtml(p,n){
    const s=primarySym(p,n); if(!s||!inE[s.i].length) return '';
    const rs=routesTo(s.i,3); if(!rs.length) return '';
    return rs.map(path=>'<div class="route"><span class="lbl" style="color:var(--muted);font-size:.68rem;font-weight:600;letter-spacing:.04em;text-transform:uppercase;min-width:58px">Reached from</span>'+path.map((id,k)=>{const x=SYMS[id];return k===path.length-1?'<span class="self">'+esc(shortQ(x))+'</span>':symBtn(x,(outE[id].find(e=>e[1]===path[k+1])||[0,0,x.s])[2],x.p!==p?'ext':'')}).join('<span class="arr">\u2192</span>')+'</div>').join('');
  }

  function renderFile(p){
    const f=BY.get(p); current=f; notes=f.n; active=-1; rendered=p;
    const i=p.lastIndexOf('/');
    document.getElementById('cv-path').innerHTML=(i>=0?'<span class="dir">'+esc(p.slice(0,i+1))+'</span>':'')+esc(p.slice(i+1));
    const chip=document.getElementById('cv-chip'); chip.className='chip '+S[f.st][1]; chip.textContent=S[f.st][0]; chip.dataset.gl='status:'+f.st; delete chip.dataset.glDone;
    const fs=symsByFile.get(p)||[];
    const nOut=(edgesByFile.get(p)||[]).filter(e=>SYMS[e[1]].p!==p).length, nIn=fs.reduce((a,s)=>a+inE[s.i].filter(e=>SYMS[e[0]].p!==p).length,0);
    document.getElementById('cv-sub').textContent=f.lines.toLocaleString()+' lines \u00b7 '+notes.length+' notes'+(nOut||nIn?' \u00b7 '+nOut+' calls out, '+nIn+' in':'');
    document.getElementById('doc-role').innerHTML=f.role||esc(p);
    const sum=document.getElementById('doc-sum'); sum.innerHTML=f.sum; sum.hidden=!f.sum;
    const link=a=>a.map(x=>'<button type="button" class="linkbtn" data-open="'+esc(x)+'">'+esc(x)+'</button>').join('');
    let rel='';
    if(f.imp.length||f.miss.length) rel+='<dt>Imports</dt><dd>'+link(f.imp)+f.miss.map(m=>'<span class="miss" title="Not in the repository">'+esc(m)+' (missing)</span>').join('')+'</dd>';
    if(f.by.length) rel+='<dt>Imported by</dt><dd>'+link(f.by)+'</dd>';
    const defs=fs.filter(s=>!s.q.startsWith('<'));
    if(defs.length) rel+='<dt>Symbols</dt><dd><details class="symlist"'+(defs.length<=10?' open':'')+'><summary>'+defs.length+' defined here \u00b7 callers and callees</summary><ul>'+defs.map(s=>'<li>'+symBtn(s,s.s)+'<span class="cnt">'+inE[s.i].length+' in \u00b7 '+outE[s.i].length+' out</span></li>').join('')+'</ul></details></dd>';
    const rl=document.getElementById('doc-rel'); rl.innerHTML=rel; rl.hidden=!rel;
    gut.textContent=Array.from({length:Math.max(f.lines,1)},(_,k)=>k+1).join('\n');
    srcShown=''; paintSrc(f);
    notesEl.innerHTML=notes.length?notes.map((n,k)=>'<div class="note" role="button" tabindex="0" data-k="'+k+'"><span class="nl">'+(n.e>n.s?n.s+'\u2013'+n.e:'L'+n.s)+'</span><div class="nb"><span class="nt">'+n.t+'</span>'+(n.x?'<span class="nx">'+n.x+'</span>':'')+noteRelations(p,n)+'<div class="routebox"></div></div></div>').join('')
      :'<p class="empty">'+(f.lines?'No line notes for this file; the summary above covers it.':'This file is empty.')+'</p>';
    linkCodes(document.getElementById('doc-scroll'), p);
    placeBand(band,null); placeBand(bandH,null); flash.hidden=true;
    document.getElementById('follow-l').innerHTML=notes.length?'Scroll the code; the matching note follows.':'';
    document.getElementById('follow-r').textContent='';
    Drafts.onFile(p); DocEdits.onFile(p);
  }

  function setActive(k, fromCode){
    if(k===active) return;
    const prev=notesEl.querySelector('.note.on'); if(prev){prev.classList.remove('on'); const rb=prev.querySelector('.routebox'); if(rb) rb.innerHTML=''}
    active=k;
    const n=notes[k];
    placeBand(band,n); Drafts.onNote(n);
    const fl=document.getElementById('follow-l'), fr=document.getElementById('follow-r');
    if(!n){fl.innerHTML=notes.length?'Scroll the code; the matching note follows.':'';fr.textContent='';return}
    fl.innerHTML='Lines <b>'+n.s+(n.e>n.s?'\u2013'+n.e:'')+'</b>';
    fr.textContent='Note '+(k+1)+' of '+notes.length;
    const el=notesEl.children[k]; el.classList.add('on');
    const rb=el.querySelector('.routebox'); if(rb) rb.innerHTML=routeHtml(current.p,n);
    if(fromCode && Date.now()-docTouched>1200 && !DocEdits.isEditing()){
      const target=Math.max(0,el.offsetTop-document.getElementById('follow').offsetHeight-6);
      const far=Math.abs(docScroll.scrollTop-target)>1600;
      docScroll.scrollTo({top:target,behavior:(reduced||far)?'auto':'smooth'});
    }
  }
  function noteAt(line){ let lo=0,hi=notes.length-1,ans=-1; while(lo<=hi){const m=(lo+hi)>>1; if(notes[m].s<=line){ans=m;lo=m+1}else hi=m-1} return ans }
  let raf=0;
  function onScroll(force){
    if(raf && !force) return;
    raf=requestAnimationFrame(()=>{
      raf=0;
      if(!notes.length || (Date.now()<lockUntil && force!==true)) return;
      const atEnd=codeScroll.scrollTop+codeScroll.clientHeight>=codeScroll.scrollHeight-2;
      const line=atEnd?current.lines:O(Math.floor((codeScroll.scrollTop+codeScroll.clientHeight*0.3-PAD)/LH)+1);
      setActive(noteAt(Math.max(1,line)), true);
    });
  }
  codeScroll.addEventListener('scroll',()=>onScroll(false),{passive:true});
  ['wheel','touchstart','pointerdown','keydown'].forEach(ev=>docScroll.addEventListener(ev,()=>{docTouched=Date.now()},{passive:true}));

  function scrollToLine(line, doFlash){
    const vl=V(line), top=Math.max(0,PAD+(vl-1)*LH-codeScroll.clientHeight*0.3+LH);
    lockUntil=Date.now()+700; docTouched=0;
    codeScroll.scrollTop=top;
    const k=noteAt(line); active=-2; setActive(k,true);
    if(doFlash){ flash.hidden=true; void flash.offsetWidth; flash.style.top=(PAD+(vl-1)*LH)+'px'; flash.hidden=false }
  }
  function goNote(k){
    const n=notes[k]; if(!n) return;
    lockUntil=Date.now()+700;
    setActive(k,false);
    codeScroll.scrollTo({top:Math.max(0,PAD+(V(n.s)-1)*LH-codeScroll.clientHeight*0.3+LH),behavior:reduced?'auto':'smooth'});
  }
  notesEl.addEventListener('click',e=>{
    const more=e.target.closest('.more'); if(more){ const set=more.previousElementSibling; set.hidden=false; more.remove(); return }
    const el=e.target.closest('.note'); if(el && !e.target.closest('[data-open],[data-go],.sym')) goNote(+el.dataset.k);
  });
  notesEl.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList.contains('note')){e.preventDefault();goNote(+e.target.dataset.k)}});
  notesEl.addEventListener('mouseover',e=>{const el=e.target.closest('.note'); placeBand(bandH, el?notes[+el.dataset.k]:null)});
  notesEl.addEventListener('mouseleave',()=>placeBand(bandH,null));
  codeScroll.addEventListener('click',e=>{
    if(window.getSelection && String(window.getSelection()).length) return;
    const r=document.getElementById('code-inner').getBoundingClientRect();
    const line=O(Math.floor((e.clientY-r.top-PAD)/LH)+1); const k=noteAt(line);
    if(k>=0){lockUntil=Date.now()+500; docTouched=0; active=-2; setActive(k,true)}
  });

  /* global link handling: data-open = file, data-go + data-line = symbol or call site */
  function go(p,line){
    if(activeIdx>=0 && tabs[activeIdx].p===p){ pushHistory(); scrollToLine(line,true); return }
    openFile(p,{line});
  }
  document.addEventListener('click',e=>{
    const g=e.target.closest('[data-go]'); if(g){e.preventDefault(); go(g.dataset.go,+g.dataset.line); return}
    const t=e.target.closest('[data-open]'); if(t && !t.closest('.ftab')){e.preventDefault(); openFile(t.dataset.open)}
  });
  document.addEventListener('keydown',e=>{ if(e.key==='Enter'){const t=e.target.closest&&e.target.closest('code[data-open],code[data-go]'); if(t){ t.dataset.go?go(t.dataset.go,+t.dataset.line):openFile(t.dataset.open) }} });
