  /* =====================================================================
     History: every change anyone makes (code notes, document text, the
     glossary, drafts, the watermark) is logged for everyone, grouped by
     the version of the page it was made on.
     ===================================================================== */
  /* the log was cleared on 30 October 2026; recording starts at 12:00 noon (New York time) that day */
  const HS_START=1793376000000;
  const HS={ mode:'local', docs:new Map(), col:null, uid:null, userCap:null, subs:new Set(), versions:new Map(), vcol:null, ready:false, chain:Promise.resolve(), last:null };
  /* a fingerprint of this published version: the page's own scripts and styles */
  const HS_VER=(()=>{ let h=0x811c9dc5; document.querySelectorAll('script:not([src]),style').forEach(n=>{ const s=n.textContent; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619) } }); return 'v'+(h>>>0).toString(36) })();
  const HS_KIND={note:{la:'Viridis',lit:'green',label:'Code note'},text:{la:'Violaceus',lit:'violet',label:'Document text'},glossary:{la:'Aureus',lit:'gold',label:'Glossary'},draft:{la:'Rosaceus',lit:'rose',label:'Code change'},watermark:{la:'Niger',lit:'black',label:'Watermark'},ordo:{la:'Albus',lit:'white',label:'Ordo build'},commit:{la:'Rosaceus',lit:'rose',label:'Code version'},check:{la:'Ruber',lit:'red',label:'Pre-push check'}};
  const hsDay=t=>{ const d=new Date(t); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0') };
  const hsClip=(s,n)=>{ s=String(s==null?'':s); n=n||700; return s.length>n?s.slice(0,n)+'\n\u2026':s };
  HS.all=function(){ const out=[]; this.docs.forEach(d=>{ (d.entries||[]).forEach((e,i)=>{ if(e.t>=HS_START) out.push(Object.assign({uid:d.uid||null,doc:d.id,i},e)) }) }); return out.sort((a,b)=>b.t-a.t) };
  HS.emit=function(){ this.subs.forEach(f=>{ try{f()}catch(e){console.error(e)} }) };
  HS.loadLocal=function(){ try{ const a=JSON.parse(localStorage.getItem('ordo.changelog')||'[]'); this.docs=new Map(a.map(d=>[d.id,d])) }catch(e){ this.docs=new Map() }
    try{ const v=JSON.parse(localStorage.getItem('ordo.versions')||'[]'); this.versions=new Map(v.map(d=>[d.id,d])) }catch(e){} };
  HS.saveLocal=function(){ try{ localStorage.setItem('ordo.changelog',JSON.stringify([...this.docs.values()])); localStorage.setItem('ordo.versions',JSON.stringify([...this.versions.values()])) }catch(e){} };
  /* record one change; a run of edits to the same thing by the same person within a few minutes becomes one entry */
  HS.add=function(e){
    if(Date.now()<HS_START) return Promise.resolve();
    e=Object.assign({t:Date.now(),ver:HS_VER},e); const lim=e.fmt==='code'?3000:e.act==='published'?8000:700; e.before=hsClip(e.before,lim); e.after=hsClip(e.after,lim);
    this.chain=this.chain.then(()=>this._write(e)).catch(err=>console.warn('history',err));
    return this.chain;
  };
  HS._write=async function(e){
    const who=(this.uid||'anon').replace(/[^A-Za-z0-9_\-.~:@+]/g,'_');
    const refKey=JSON.stringify([e.kind,e.ref]);
    let id=hsDay(e.t)+'_'+who, doc=this.docs.get(id);
    let entries=doc?(doc.entries||[]).slice():[];
    const l=this.last;
    if(l&&l.id===id&&l.refKey===refKey&&e.t-l.t<180000&&entries[l.i]&&entries[l.i].t===l.t&&e.act!=='added'&&e.act!=='deleted'){
      const prev=entries[l.i]; const merged=Object.assign({},prev,{t:e.t,after:e.after,act:e.act==='restored'?'restored':prev.act,label:e.label});
      if(merged.before===merged.after&&merged.act!=='restored'){ entries.splice(l.i,1); this.last=null } else { entries[l.i]=merged; this.last={id,refKey,t:e.t,i:l.i} }
    } else {
      const full=d=>d&&((d.entries||[]).length>=300||JSON.stringify(d.entries||[]).length>190000);
      if(full({entries})){ let n=2; while(full(this.docs.get(id+'_'+n))) n++; id=id+'_'+n; doc=this.docs.get(id); entries=doc?(doc.entries||[]).slice():[] }
      entries.push(e); this.last={id,refKey,t:e.t,i:entries.length-1};
    }
    const body={day:hsDay(e.t),uid:this.uid||null,entries};
    if(this.mode==='db'){ this.docs.set(id,Object.assign({id},body)); try{ await this.col.doc(id).set(body) }catch(err){ console.warn('history write',err) } return }
    this.docs.set(id,Object.assign({id},body)); this.saveLocal(); this.emit();
  };
  HS.connect=async function(){
    this.loadLocal();
    let db=null; try{ db=await ordo.use('db') }catch(e){}
    try{ this.userCap=await ordo.use('user'); this.uid=this.userCap?await this.userCap.id():null }catch(e){ this.userCap=null }
    if(!this.versions.has(HS_VER)){ this.versions.set(HS_VER,{id:HS_VER,first:Date.now()}); if(!db) this.saveLocal() }
    if(!db){ this.ready=true; this.emit(); setTimeout(hsLogVersions,1500); return }
    try{
      const col=db.collection('changelog'), vcol=db.collection('versions'), local=[...this.docs.values()].map(d=>Object.assign({},d,{entries:(d.entries||[]).filter(e=>e.t>=HS_START)})).filter(d=>d.entries.length);
      let first=true;
      col.orderBy('day','desc').limit(240).onSnapshot(snap=>{ this.mode='db'; this.col=col; this.docs=new Map(snap.docs.map(x=>{ const d=Object.assign({},x.data()||{}); d.id=x.id; return [x.id,d] }));
        if(first){ first=false; local.forEach(d=>{ if(!this.docs.has(d.id)){ const c=Object.assign({},d); delete c.id; col.doc(d.id).set(c).catch(()=>{}) } }); try{ localStorage.removeItem('ordo.changelog') }catch(e){} }
        this.ready=true; this.emit(); if(!this._logged){ this._logged=true; setTimeout(hsLogVersions,1500) } },()=>{ this.mode='local'; this.loadLocal(); this.ready=true; this.emit() });
      let vfirst=true;
      vcol.onSnapshot(snap=>{ this.vcol=vcol; this.versions=new Map(snap.docs.map(x=>{ const d=Object.assign({},x.data()||{}); d.id=x.id; return [x.id,d] }));
        if(vfirst){ vfirst=false; if(!this.versions.has(HS_VER)){ vcol.doc(HS_VER).set({first:Date.now(),by:this.uid||null}).catch(()=>{}) } setTimeout(hsLogPublish,2500) }
        this.emit() },()=>{});
    }catch(e){ this.ready=true; this.emit() }
  };
  /* ---------- what each store's writes mean, in words ---------- */
  const hsNoteLabel=(p,k)=>{ const o=origFor(p,k); if(!o) return p; if(k==='file') return p+' \u00b7 file summary'; return p+' \u00b7 '+stripHtml(o.t)+' (line'+(o.e>o.s?'s '+o.s+'\u2013'+o.e:' '+o.s)+')' };
  const hsNoteText=c=>[c.title,c.text,c.extra?'Nota: '+c.extra:''].filter(Boolean).join('\n\n');
  function hsTextLabel(k){
    let m;
    const cov={eyebrow:'eyebrow',title:'title',sub:'subtitle',lede:'introduction'};
    if((m=/^cover:(\w+)$/.exec(k))) return 'Title page \u00b7 '+(cov[m[1]]||m[1]);
    if((m=/^ch:(\d+):(title|proper|note)$/.exec(k))) return 'Chapter '+ROMAN(+m[1])+' \u00b7 '+(m[2]==='title'?'title':m[2]==='proper'?'Latin subtitle':'note');
    if((m=/^ov:colours:h$/.exec(k))) return 'Chapter I \u00b7 heading of \u201cThe liturgical colours\u201d';
    if((m=/^ov:(\w+):(h|\d+)$/.exec(k))){ const sec=(OVERVIEW.find(x=>x[0]===m[1])||[0,m[1]])[1]; return 'Chapter I \u00b7 '+sec+(m[2]==='h'?' \u00b7 heading':' \u00b7 paragraph '+(+m[2]+1)) }
    if(k==='lit:intro') return 'The liturgical colours \u00b7 introduction';
    if((m=/^lit:use:(\w+)$/.exec(k))) return 'The liturgical colours \u00b7 '+((LIT[m[1]]||{}).la||m[1]);
    if(k==='colophon') return 'Colophon';
    return k }
  /* wrap every store's writes so each change is logged once, by the person who made it */
  { const put=NoteStore.put.bind(NoteStore), drop=NoteStore.drop.bind(NoteStore);
    NoteStore.put=async(p,k,data)=>{ const before=hsNoteText(curFor(p,k)), o=origFor(p,k)||{t:'',x:''};
      const ok=await put(p,k,data); if(ok){ const after=hsNoteText({title:data.title!=null?data.title:htmlToText(o.t),text:data.text!=null?data.text:htmlToText(o.x),extra:data.extra||''}); if(after!==before) HS.add({kind:'note',act:'edited',ref:{p,k:String(k)},label:hsNoteLabel(p,String(k)),before,after}) } return ok };
    NoteStore.drop=async(p,k)=>{ const before=hsNoteText(curFor(p,k)); const ok=await drop(p,k); if(ok) HS.add({kind:'note',act:'restored',ref:{p,k:String(k)},label:hsNoteLabel(p,String(k)),before,after:hsNoteText(curFor(p,k))}); return ok } }
  { const put=TextStore.put.bind(TextStore), drop=TextStore.drop.bind(TextStore);
    const cur=k=>{ const d=TextStore.get(k); return d&&d.text!=null?d.text:null };
    TextStore.put=async(k,data)=>{ const before=cur(k)!=null?cur(k):(data.orig||''); const ok=await put(k,data); if(ok&&data.text!==before) HS.add({kind:'text',act:'edited',ref:{key:k},label:hsTextLabel(k),before,after:data.text}); return ok };
    TextStore.drop=async(k)=>{ const d=TextStore.get(k), before=d?d.text:''; const ok=await drop(k); if(ok&&d) HS.add({kind:'text',act:'restored',ref:{key:k},label:hsTextLabel(k),before,after:d.orig||''}); return ok } }
  { const put=GL.put.bind(GL), drop=GL.drop.bind(GL);
    const desc=id=>{ if(/^cat:/.test(id)){ const c=GL.cat(id.slice(4)); return c?{label:'Category \u00b7 '+c.title,text:[c.title,c.la,c.intro].filter(Boolean).join('\n\n'),exists:true}:{label:'Category',text:'',exists:false} }
      const e=GL.entry(id); return e?{label:e.term,text:e.term+' ('+(GL_COL[e.colour]||GL_COL.white).la+')\n\n'+(e.def||''),exists:true,custom:!!e.custom}:{label:'Term',text:'',exists:false} };
    GL.put=async(id,data)=>{ const b=desc(id); const ok=await put(id,data);
      if(ok){ const isCat=/^cat:/.test(id); const label=isCat?'Category \u00b7 '+(data.title||''):(data.term||b.label); const after=isCat?[data.title,data.la,data.intro].filter(Boolean).join('\n\n'):(data.term||'')+' ('+(GL_COL[data.colour]||GL_COL.white).la+')\n\n'+(data.def||'');
        if(after!==b.text) HS.add({kind:'glossary',act:b.exists?'edited':'added',ref:{id},label,before:b.exists?b.text:'',after}) } return ok };
    GL.drop=async(id)=>{ const b=desc(id), doc=GL.docs.get(id); const ok=await drop(id);
      if(ok&&b.exists){ const a=desc(id); HS.add({kind:'glossary',act:doc&&doc.custom?'deleted':'restored',ref:{id},label:b.label,before:b.text,after:a.exists?a.text:''}) } return ok } }
  /* where a change sits in the code: the function or class around it and the documented segment it falls in */
  function hsCodeRef(p,s,e){
    const f=BY.get(p); if(!f) return {p,s,e,where:''};
    const whole=!(s>0); s=whole?1:s; e=whole?(f.lines||linesOf(p).length):(e||s);
    const sy=(symsByFile.get(p)||[]).filter(x=>x.k!=='module'&&x.s<=s&&(x.e||x.s)>=s).sort((a,b)=>(a.e-a.s)-(b.e-b.s))[0];
    const segs=(f.n||[]).map((n,k)=>({n,k})).filter(({n})=>n.s<=e&&n.e>=s);
    return {p,s,e,whole,sym:sy?sy.q+(sy.k==='func'||sy.k==='method'?'()':''):'',segs:segs.slice(0,3).map(({n,k})=>({k,t:stripHtml(n.t),s:n.s,e:n.e})),more:Math.max(0,segs.length-3)};
  }
  const hsCodeLabel=r=>r.p+' \u00b7 '+(r.whole?'whole file':'line'+(r.e>r.s?'s '+r.s+'\u2013'+r.e:' '+r.s))+(r.sym?' \u00b7 in '+r.sym:'')+(r.segs&&r.segs.length?' \u00b7 segment \u201c'+r.segs.map(x=>x.t).join('\u201d, \u201c')+'\u201d'+(r.more?' and '+r.more+' more':''):'');
  const hsOrigCode=r=>{ const L=linesOf(r.p); return r.whole?L.join('\n'):L.slice(r.s-1,r.e).join('\n') };
  { const add=Store.add.bind(Store), update=Store.update.bind(Store), remove=Store.remove.bind(Store);
    const entry=(d,act,extra)=>{ const r=hsCodeRef(d.path||'',d.start||0,d.end||d.start||0);
      return Object.assign({kind:'draft',fmt:'code',act,ref:{p:r.p,s:r.s,e:r.e,whole:!!r.whole,sym:r.sym,segs:r.segs,id:d.id||null},label:(d.title?d.title+' \u2014 ':'')+hsCodeLabel(r),before:hsOrigCode(r),after:d.code||''},extra||{}) };
    Store.add=async(d)=>{ await add(d); HS.add(entry(d,'added')) };
    Store.update=async(id,patch)=>{ const before=Object.assign({},Store.docs.get(id)||{}); await update(id,patch); const after=Object.assign({id},before,patch);
      const act=patch.status&&patch.status!==before.status?(patch.status==='applied'?'applied':patch.status==='dismissed'?'dismissed':'reopened'):'edited';
      if(act!=='edited'){ HS.add(entry(after,act)); return }
      const moved=(after.path!==before.path||after.start!==before.start||after.end!==before.end);
      if(moved||(after.code||'')!==(before.code||'')||(after.title||'')!==(before.title||'')) HS.add(entry(after,'edited',moved?{}:{before:before.code||''})) };
    Store.remove=async(id)=>{ const d=Object.assign({id},Store.docs.get(id)||{}); await remove(id); HS.add(entry(d,'deleted',{before:d.code||'',after:hsOrigCode(hsCodeRef(d.path||'',d.start||0,d.end||d.start||0))})) } }
  { const save=wmSave;
    wmSave=async(data)=>{ const before=WM?(WM.name||'Emblem')+(WM.size?' \u00b7 '+WM.size:''):'No watermark'; const ok=await save(data);
      if(ok){ const after=data===null?'No watermark':data==='default'?'The RCI emblem':(data.name||'Emblem')+(data.size?' \u00b7 '+data.size:''); if(after!==before) HS.add({kind:'watermark',act:data===null?'deleted':data==='default'?'restored':'edited',ref:{w:1},label:'Watermark',before,after}) } return ok } }

  /* ---------- the History tab ---------- */
  const panH=$('panel-hist'), tabH=$('tab-hist'), hsList=$('hs-list'), hsKind=$('hs-kind'), hsWho=$('hs-who'), hsQ=$('hs-q');
  let hsNames={}, hsOpen=new Set();
  const hsWhen=t=>new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  const hsAgo=t=>{ const s=(Date.now()-t)/1000; if(s<60) return 'just now'; if(s<3600) return Math.round(s/60)+' min ago'; if(s<86400) return Math.round(s/3600)+' h ago'; return new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}) };
  const hsWord={edited:'Edited',restored:'Restored the original of',added:'Added',deleted:'Deleted',applied:'Marked applied:',dismissed:'Dismissed',reopened:'Reopened'};
  const hsCodeWord={added:'proposed a code change to',edited:'revised a code change to',applied:'applied a code change to',dismissed:'dismissed a code change to',reopened:'reopened a code change to',deleted:'withdrew a code change to'};
  const hsRunWord={ordo:{succeeded:'generated the Ordo',failed:'could not generate the Ordo',held:'held the Ordo back (a change does not compile)'},check:{succeeded:'ran the pre-push check',failed:'could not complete the pre-push check',held:'held the pre-push check back (a change does not compile)'}};
  const hsVerb=e=>e.kind==='commit'?(e.act==='published'?(e.ref&&e.ref.rec?'was updated:':'was updated to'):'pushed to GitHub:'):e.fmt==='code'?(hsCodeWord[e.act]||'changed code in'):e.fmt==='run'?((hsRunWord[e.kind]||{})[e.act]||e.act)+' for':(hsWord[e.act]||e.act).toLowerCase();
  const hsRunTag={succeeded:['ok','Succeeded'],failed:['bad','Failed'],held:['held','Not compiled'],committed:['ok','GitHub'],published:['held','Page update']};
  /* who made a change: the page's viewer, or for a GitHub commit its author */
  function hsWhoE(e){ return e.kind==='commit'?(e.act==='published'?'This page':(e.author||'Someone')+' (GitHub)'):hsWhoName(e.uid) }
  /* every code version: each commit the page has been synced to, and each new version of the page, is recorded once */
  function hsLogVersions(){
    if(Date.now()<HS_START) return;
    const all=HS.all(), have=new Set(all.filter(e=>e.kind==='commit'&&e.ref).map(e=>e.act+'|'+(e.act==='published'?e.ref.ver:e.ref.sha)));
    const m=DATA.meta||{}, when=t=>{ try{ return new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}) }catch(_){ return t } };
    (m.commits||[]).forEach(c=>{ if(have.has('committed|'+c.sha)) return; have.add('committed|'+c.sha);
      const present=(c.files||[]).filter(f=>BY.has(f.p)).map(f=>f.p);
      HS.add({kind:'commit',fmt:'run',act:'committed',author:c.author,ref:{sha:c.sha,short:c.short,at:c.at,files:present},label:c.short+' \u00b7 '+c.subject,before:'',
        after:'Commit '+c.sha+' by '+c.author+', '+when(c.at)+'.\n'+(c.nfiles||0)+' file'+(c.nfiles===1?'':'s')+' changed:\n'+(c.files||[]).map(f=>'  '+f.p+'  +'+f.add+' \u2212'+f.del+(BY.has(f.p)?'':'  (removed from the page)')).join('\n')+'\nhttps://github.com/ordotools/ordotools/commit/'+c.sha}) });
  }
  /* what changed in each new version of the page: the records written into the page when it was synced or edited */
  const HS_CHANGES=(()=>{ try{ const n=document.getElementById('page-changes'); return n?JSON.parse(n.textContent):[] }catch(e){ return [] } })();
  function hsChangeText(r){
    const L=[], sec=(h,a,f)=>{ if(a&&a.length){ L.push('',h+':'); a.forEach(x=>L.push('  '+f(x))) } };
    L.push((r.kind==='sync'?'Synced from GitHub':'Page edited')+' by '+(r.by||'Claude')+', '+new Date(r.at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})+'.');
    if(r.from||r.to) L.push(r.from&&r.to&&r.from!==r.to?'Code: commit '+r.from+' \u2192 '+r.to+'.':'Code: commit '+(r.to||r.from)+' (unchanged).');
    sec('What was done',r.items,x=>x);
    sec('New commits',r.commits,x=>x);
    sec('Code files changed',r.changed,x=>x.p+'  +'+x.add+' \u2212'+x.del);
    sec('Files added',r.added,x=>x);
    sec('Files removed',r.removed,x=>x);
    sec('File descriptions changed',r.desc,x=>x.p+' ('+x.what+')\n      before: '+(x.before||'\u2014')+'\n      after:  '+(x.after||'\u2014'));
    sec('Code notes',r.notes,x=>x.p+(x.line?':'+x.line:'')+' \u2014 '+x.act+(x.before?'\n      before: '+x.before:'')+(x.after?'\n      after:  '+x.after:''));
    sec('Page text changed',r.text,x=>'before: '+(x.before||'\u2014')+'\n    after:  '+(x.after||'\u2014'));
    if(r.page_code&&(r.page_code.add||r.page_code.del)) L.push('','The page\u2019s own styles and scripts: +'+r.page_code.add+' \u2212'+r.page_code.del+' lines.');
    if(L.length<4) L.push('','No differences from the previous version were found.');
    return L.join('\n');
  }
  function hsLogPublish(){
    if(Date.now()<HS_START) return;
    const have=new Set(HS.all().filter(e=>e.kind==='commit'&&e.act==='published'&&e.ref).map(e=>e.ref.rec||e.ref.ver));
    const recs=HS_CHANGES.filter(r=>r&&r.id&&r.at>=HS_START&&!have.has(r.id));
    recs.forEach(r=>HS.add({kind:'commit',fmt:'run',act:'published',t:Math.min(r.at,Date.now()),ref:{ver:HS_VER,rec:r.id,sha:'',short:r.to||''},label:r.title+(r.to?' (commit '+r.to+')':''),before:'',after:hsChangeText(r)}));
    if(!HS_CHANGES.length&&!have.has(HS_VER)){ const m=DATA.meta||{};
      HS.add({kind:'commit',fmt:'run',act:'published',ref:{ver:HS_VER,sha:m.commit||'',short:m.short||''},label:'the code at commit '+(m.short||'?')+(m.subject?' (\u201c'+m.subject+'\u201d)':''),before:'',
        after:'Page version '+HS_VER+' first opened '+new Date().toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})+'.\nCode: commit '+(m.commit||'?')+(m.committed?', committed '+m.committed:'')+(m.synced?'\nSynced from GitHub '+m.synced:'')+'.'}) }
  }
  /* each version of the code that the Ordo or the check was produced for is logged once: what ran, and how it went */
  HS.logRun=function(kind,act,key,label,detail,ref){
    if(this.all().some(e=>e.kind===kind&&e.ref&&e.ref.key===key&&e.act===act)) return;
    this.add({kind,fmt:'run',act,ref:Object.assign({key},ref||{}),label,before:'',after:detail});
  };
  /* how a version of the code is named in the log: the commit, plus the drafted files applied on top of it */
  function hsCodeDesc(cf){ const c=(DATA.meta&&DATA.meta.short)||''; return 'commit '+c+(cf&&cf.length?' + '+cf.length+' drafted file'+(cf.length===1?'':'s')+' ('+cf.map(p=>baseName(p)).join(', ')+')':' (original code)') }
  function hsErrText(x){ const f=(x.frames||[]).slice(-4).map(f=>'  '+f.p+':'+f.line+(f.fn&&f.fn!=='<syntax>'?' in '+f.fn:'')+(f.src?'  \u2014  '+f.src:'')).join('\n'); return (x.type?x.type+': ':'')+(x.msg||'')+(x.where?'\n'+x.where:'')+(f?'\n'+f:'') }
  /* a line-by-line diff for code, with the file's line numbers */
  function hsCodeDiff(a,b,start){
    const A=String(a||'').split('\n'), B=String(b||'').split('\n');
    if(A.length*B.length>400000) return '<pre class="hs-code">'+esc(b)+'</pre>';
    const n=A.length, m=B.length, L=Array.from({length:n+1},()=>new Uint16Array(m+1));
    for(let i=n-1;i>=0;i--) for(let j=m-1;j>=0;j--) L[i][j]=A[i]===B[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
    let i=0,j=0,rows=[]; const ln=start||1;
    const row=(cls,no,t)=>rows.push('<span class="hs-cl '+cls+'"><span class="hs-ln">'+(no==null?'':no)+'</span><span class="hs-pm">'+(cls==='del'?'\u2212':cls==='add'?'+':' ')+'</span>'+esc(t)+'</span>');
    while(i<n&&j<m){ if(A[i]===B[j]){ row('eq',ln+i,A[i]); i++; j++ } else if(L[i+1][j]>=L[i][j+1]){ row('del',ln+i,A[i]); i++ } else { row('add',null,B[j]); j++ } }
    while(i<n){ row('del',ln+i,A[i]); i++ } while(j<m){ row('add',null,B[j]); j++ }
    /* keep three lines of context around each change */
    const keep=new Set(); rows.forEach((r,k)=>{ if(!/class="hs-cl eq"/.test(r)) for(let d=-3;d<=3;d++) keep.add(k+d) });
    let out='', gap=false; rows.forEach((r,k)=>{ if(keep.has(k)||rows.length<=14){ if(gap){ out+='<span class="hs-cl gap">\u22ef</span>'; gap=false } out+=r } else gap=true });
    return '<pre class="hs-code">'+(out||'<span class="hs-cl eq">No difference in the code.</span>')+'</pre>';
  }
  function hsDiff(a,b){
    const A=String(a||'').split(/(\s+)/), B=String(b||'').split(/(\s+)/);
    if(A.length*B.length>250000) return '<del>'+esc(a)+'</del> <ins>'+esc(b)+'</ins>';
    const n=A.length, m=B.length, L=Array.from({length:n+1},()=>new Uint16Array(m+1));
    for(let i=n-1;i>=0;i--) for(let j=m-1;j>=0;j--) L[i][j]=A[i]===B[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
    let i=0,j=0,out='';
    while(i<n&&j<m){ if(A[i]===B[j]){ out+=esc(A[i]); i++; j++ } else if(L[i+1][j]>=L[i][j+1]){ out+='<del>'+esc(A[i])+'</del>'; i++ } else { out+='<ins>'+esc(B[j])+'</ins>'; j++ } }
    while(i<n) out+='<del>'+esc(A[i++])+'</del>'; while(j<m) out+='<ins>'+esc(B[j++])+'</ins>';
    return out.replace(/<\/del><del>/g,'').replace(/<\/ins><ins>/g,'');
  }
  async function hsResolveNames(ids){ if(!HS.userCap||!ids.length) return; try{ const ps=await HS.userCap.profiles(ids); let changed=false; ids.forEach(id=>{ const n=ps[id]?(ps[id].isMe?'You':ps[id].name):''; if(hsNames[id]!==n){ hsNames[id]=n; changed=true } }); if(changed) renderHist(true) }catch(e){} }
  const hsWhoName=uid=>!uid?'Someone (not signed in)':uid===HS.uid?'You':(hsNames[uid]||'Someone');
  function hsCodeRefHtml(e){ const r=e.ref||{};
    return '<p class="hs-ref"><span>File <button type="button" class="linkbtn" data-hs-line="'+esc(r.p||'')+'" data-l="'+(r.s||1)+'">'+esc(r.p||'')+'</button></span><span>'+(r.whole?'Whole file':'Lines '+r.s+(r.e>r.s?'\u2013'+r.e:''))+'</span>'+(r.sym?'<span>In <code>'+esc(r.sym)+'</code></span>':'')
      +((r.segs||[]).length?'<span>Documented segment'+(r.segs.length>1?'s':'')+': '+r.segs.map(x=>'<button type="button" class="linkbtn" data-hs-line="'+esc(r.p)+'" data-l="'+x.s+'">'+esc(x.t)+' ('+x.s+(x.e>x.s?'\u2013'+x.e:'')+')</button>').join(', ')+'</span>':'')
      +'<span class="small">'+(e.act==='deleted'?'Red: the withdrawn proposal \u00b7 green: the code as it stands':'Red: the code as it stands \u00b7 green: '+(e.act==='edited'?'the revised proposal':'the proposed code'))+'</span></p>' }
  function hsEntryHtml(e){
    const k=HS_KIND[e.kind]||HS_KIND.note, key=e.doc+'#'+e.i, open=hsOpen.has(key);
    return '<li class="hs-e" data-key="'+esc(key)+'" style="--gc:var('+(GL_COL[k.lit]||GL_COL.white).v+')">'
      +'<div class="hs-r"><span class="hs-time" title="'+esc(hsWhen(e.t))+'">'+esc(new Date(e.t).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}))+'</span>'
      +'<span class="hs-kind" title="'+esc(k.label)+' \u00b7 '+k.la+'"><i aria-hidden="true"></i>'+esc(k.label)+'</span>'
      +'<span class="hs-what"><b class="hs-who">'+esc(hsWhoE(e))+'</b> '+esc(hsVerb(e))+' <span class="hs-label">'+esc(e.label||'')+'</span></span>'
      +(e.fmt==='run'&&hsRunTag[e.act]?'<span class="hs-tag '+hsRunTag[e.act][0]+'">'+hsRunTag[e.act][1]+'</span>':'')
      +'<span class="hs-acts"><button type="button" class="linkbtn" data-hs-go="'+esc(key)+'">Go to it</button><button type="button" class="linkbtn" data-hs-diff="'+esc(key)+'" aria-expanded="'+open+'">'+(open?'Hide':'Show')+(e.fmt==='run'?' details':' change')+'</button></span></div>'
      +(open&&e.fmt==='run'?'<pre class="hs-run">'+esc(e.after||'')+'</pre>':'')+(open&&e.fmt!=='run'?(e.fmt==='code'?hsCodeRefHtml(e)+hsCodeDiff(e.before,e.after,(e.ref&&!e.ref.whole&&e.ref.s)||1):'<div class="hs-diff">'+((e.before||e.after)?hsDiff(e.before,e.after):'<span class="small">No text recorded.</span>')+'</div>'):'')+'</li>';
  }
  function hsFiltered(){
    const kd=hsKind.value, w=hsWho.value, q=(hsQ.value||'').trim().toLowerCase();
    return HS.all().filter(e=>(!kd||e.kind===kd)&&(!w||(w==='me'?e.uid===HS.uid:(e.uid||'anon')===w))&&(!q||((e.label||'')+' '+(e.before||'')+' '+(e.after||'')).toLowerCase().includes(q)));
  }
  function hsGroupHtml(list){
    let h='', day='';
    list.forEach(e=>{ const d=hsDay(e.t); if(d!==day){ if(day) h+='</ol>'; day=d; h+='<h4 class="hs-day">'+esc(new Date(e.t).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</h4><ol class="hs-ol">' } h+=hsEntryHtml(e) });
    return h+(day?'</ol>':'');
  }
  function renderHist(fromNames){
    if(!panH) return;
    const all=HS.all(), list=hsFiltered();
    /* the people filter */
    const ids=[...new Set(all.map(e=>e.uid).filter(Boolean))];
    if(!fromNames) hsResolveNames(ids);
    const wv=hsWho.value;
    hsWho.innerHTML='<option value="">Everyone</option>'+(HS.uid?'<option value="me">You</option>':'')+ids.filter(id=>id!==HS.uid).map(id=>'<option value="'+esc(id)+'">'+esc(hsNames[id]||'Someone')+'</option>').join('')+(all.some(e=>!e.uid)?'<option value="anon">Not signed in</option>':'');
    hsWho.value=[...hsWho.options].some(o=>o.value===wv)?wv:'';
    const curV=HS.versions.get(HS_VER), cur=list.filter(e=>e.ver===HS_VER), older=list.filter(e=>e.ver!==HS_VER);
    const vs=[...HS.versions.values()].sort((a,b)=>(b.first||0)-(a.first||0));
    let h='<section class="hs-ver hs-cur"><div class="hs-vh"><h3>Since this version</h3><span class="small">'+(curV?'first opened '+esc(hsWhen(curV.first)):'')+' \u00b7 '+cur.length+' change'+(cur.length===1?'':'s')+'</span></div>'
      +(cur.length?hsGroupHtml(cur):'<p class="small hs-none">'+(Date.now()<HS_START?'The history was cleared. Recording begins at '+new Date(HS_START).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})+'.':HS.ready?'No changes since this version was published.':'Loading\u2026')+'</p>')+'</section>';
    if(older.length){
      const byV=new Map(); older.forEach(e=>{ const v=e.ver||'unknown'; if(!byV.has(v)) byV.set(v,[]); byV.get(v).push(e) });
      const order=[...byV.keys()].sort((a,b)=>((HS.versions.get(b)||{}).first||byV.get(b)[0].t)-((HS.versions.get(a)||{}).first||byV.get(a)[0].t));
      h+='<h3 class="hs-oldh">Earlier versions</h3>'+order.map(v=>{ const vd=HS.versions.get(v), l=byV.get(v);
        return '<details class="hs-ver hs-old"><summary><span>Version first opened '+(vd?esc(hsWhen(vd.first)):'earlier')+'</span><span class="small">'+l.length+' change'+(l.length===1?'':'s')+'</span></summary>'+hsGroupHtml(l)+'</details>' }).join('');
    }
    hsList.innerHTML=h;
    $('hs-total').textContent=all.length+' change'+(all.length===1?'':'s')+' recorded \u00b7 '+vs.length+' version'+(vs.length===1?'':'s')+' seen';
    hsBadge();
  }
  /* unseen changes by other people show as a count on the tab */
  const hsSeen=()=>{ try{ return +localStorage.getItem('ordo.histSeen')||0 }catch(e){ return 0 } };
  function hsBadge(){ const n=HS.all().filter(e=>e.uid!==HS.uid&&e.t>hsSeen()).length; const b=tabH.querySelector('.n'); if(b) b.textContent=activeIdx===-6||!n?'':String(n) }
  let hsToastAt=0, hsKnown=null;
  HS.subs.add(()=>{
    const all=HS.all();
    if(hsKnown){ const fresh=all.filter(e=>!hsKnown.has(e.doc+'#'+e.i+'@'+e.t)&&e.uid!==HS.uid&&Date.now()-e.t<120000); if(fresh.length&&Date.now()-hsToastAt>5000&&activeIdx!==-6){ hsToastAt=Date.now(); hsResolveNames([fresh[0].uid].filter(Boolean)).then(()=>{}); toast(hsWhoName(fresh[0].uid)+' '+hsVerb(fresh[0])+' '+(fresh[0].label||'')+(fresh.length>1?' and '+(fresh.length-1)+' more':'')) } }
    hsKnown=new Set(all.map(e=>e.doc+'#'+e.i+'@'+e.t));
    if(!panH.hidden) renderHist(); else hsBadge(); hsSync() });
  [hsKind,hsWho].forEach(s=>s.addEventListener('change',()=>renderHist()));
  hsQ.addEventListener('input',()=>renderHist());
  function showHist(){
    if(activeIdx>=0) saveScroll(); else if(activeIdx===-1) overviewY=window.scrollY;
    activeIdx=-6; panO.hidden=true; panC.hidden=true; $('panel-check').hidden=true; $('panel-ref').hidden=true; panP.hidden=true; $('panel-gloss').hidden=true; panH.hidden=false; renderTabs(); renderHist(); window.scrollTo(0,0);
    try{ localStorage.setItem('ordo.histSeen',String(Date.now())) }catch(e){} hsBadge();
  }
  tabH.addEventListener('click',showHist);
  function hsFind(key){ const [doc,i]=key.split('#'); const d=HS.docs.get(doc); return d&&d.entries?Object.assign({uid:d.uid},d.entries[+i]):null }
  function docGoTo(el){ if(!el) return; dkScroll.scrollTo({top:dkScroll.scrollTop+el.getBoundingClientRect().top-dkScroll.getBoundingClientRect().top-24}); el.classList.remove('dk-flash'); void el.offsetWidth; el.classList.add('dk-flash') }
  function hsGo(e){
    const r=e.ref||{};
    if(e.kind==='commit'){ const f=(r.files||[]).find(p=>BY.has(p)); if(f) openFile(f); else toast(r.files&&r.files.length?'The files in this version are no longer in the code set':'Open Show details for the code at this version'); return }
    if(e.kind==='ordo'||e.kind==='check'){ $('tab-check').click(); const b=$(e.kind==='ordo'?'cks-ordo':'cks-check'); if(b) b.click();
      if(e.kind==='ordo'&&r.year&&typeof odShow==='function'){ const d=$('od-dio'); if(r.dio&&[...d.options].some(o=>o.value===r.dio)) d.value=r.dio; if(r.lang) $('od-lang').value=r.lang; odShow(new Date(r.year,r.year===new Date().getFullYear()?new Date().getMonth():0,1)) } return }
    if(e.kind==='note'){ if(!BY.has(r.p)){ toast('That file is no longer in the code set'); return } const o=origFor(r.p,r.k); openFile(r.p,o&&o.s?{line:o.s}:{}) }
    else if(e.kind==='draft'){ if(!BY.has(r.p)){ toast('That file is no longer in the code set'); return } openFile(r.p,r.s?{line:r.s}:{}); if(r.id&&typeof draftsOn!=='undefined'&&!draftsOn){ const t=$('tg-drafts')||document.querySelector('[data-toggle="drafts"]'); if(t) t.click() } }
    else if(e.kind==='glossary'){ if(/^cat:/.test(r.id)){ showGloss(); const el=$(glAnchor(r.id.slice(4),'gl-cat-')); if(el) el.scrollIntoView({block:'start'}) } else if(GL.entry(r.id)) GL.open(r.id); else { showGloss(); toast('That term has been deleted') } }
    else if(e.kind==='text'){ $('tab-pdf').click(); setTimeout(()=>{ if(dkView!=='edit') setDkView('edit'); docGoTo(dkPages.querySelector('[data-sk="'+CSS.escape(r.key)+'"]')) },80) }
    else if(e.kind==='watermark'){ $('tab-pdf').click() }
  }
  panH.addEventListener('click',e=>{
    const g=e.target.closest('[data-hs-go]'); if(g){ const en=hsFind(g.dataset.hsGo); if(en) hsGo(en); return }
    const ln=e.target.closest('[data-hs-line]'); if(ln){ if(BY.has(ln.dataset.hsLine)) openFile(ln.dataset.hsLine,{line:+ln.dataset.l||1}); else toast('That file is no longer in the code set'); return }
    const d=e.target.closest('[data-hs-diff]'); if(d){ const k=d.dataset.hsDiff; hsOpen.has(k)?hsOpen.delete(k):hsOpen.add(k); renderHist(true); return }
  });
  /* the whole log as a spreadsheet */
  $('hs-csv').addEventListener('click',async()=>{
    const rows=[['When','Who','Area','Action','What','File','Lines','Before','After','Version']].concat(hsFiltered().map(e=>{ const r=e.ref||{}; return [new Date(e.t).toISOString(),hsWhoE(e),(HS_KIND[e.kind]||{}).label||e.kind,hsVerb(e),e.label||'',r.p||'',r.p?(r.whole?'whole file':r.s+(r.e>r.s?'-'+r.e:'')):(r.k&&r.k!=='file'&&BY.has(r.p)?'':''),e.before||'',e.after||'',e.ver===HS_VER?'this version':(e.ver||'')] }));
    const csv=rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\r\n');
    try{ const cap=await ordo.use('downloads'); if(!cap) throw {code:'unavailable'}; await cap.save({filename:'ordotools-change-history.csv',data:new Blob(['\ufeff'+csv],{type:'text/csv'})}); toast('History saved') }
    catch(err){ toast(err&&err.code==='declined'?'Download cancelled':'Downloads aren\u2019t available in this view') }
  });
  /* ---------- whether changes reach everyone ---------- */
  function hsSync(){
    const pill=$('sync-pill'); if(!pill) return;
    const live=NoteStore.mode==='db'&&TextStore.mode==='db'&&GL.mode==='db';
    pill.classList.toggle('live',live); pill.querySelector('span').textContent=live?'Live':'This browser only';
    pill.title=live?'Changes anyone makes here are saved with the page and appear for everyone who has access, as they happen.':'Shared storage isn\u2019t available in this view (for example when signed out), so changes are kept in this browser only.';
    const s=$('hs-sync'); if(s){ s.className='hs-sync'+(live?' live':''); s.innerHTML='<i aria-hidden="true"></i>'+(live?'Live: every change below, and every edit anyone makes, is shared with everyone who has access to this page.':'Shared storage isn\u2019t available in this view, so changes are kept in this browser only and are not shared.') }
  }
  [NoteStore,TextStore,GL].forEach(s=>s.subs.add(hsSync));
  $('sync-pill').addEventListener('click',showHist);
  /* the history appendix of the documentation follows the log */
  HS.subs.add(()=>{ try{ pubDirty=true; if(dkBuilt) refreshHistAppendix() }catch(e){} });
  HS.connect();
  setInterval(()=>{ if(!panH.hidden) renderHist(true) },60000);
