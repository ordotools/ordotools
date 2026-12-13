  /* =====================================================================
     Glossary: the statuses and designations used across the page, each in
     its liturgical colour, editable and shared by the Glossary tab and the
     appendix of the documentation.
     ===================================================================== */
  const GL_COL={white:{la:'Albus',en:'White',v:'--lc-white'},red:{la:'Ruber',en:'Red',v:'--lc-red'},green:{la:'Viridis',en:'Green',v:'--lc-green'},violet:{la:'Violaceus',en:'Violet',v:'--lc-violet'},rose:{la:'Rosaceus',en:'Rose',v:'--lc-rose'},black:{la:'Niger',en:'Black',v:'--lc-black'},gold:{la:'Aureus',en:'Gold',v:'--gilt'}};
  const GL_CATS=[
    {id:'status',title:'Module statuses',la:'De statu modulorum',intro:'Every file in the Modules index carries one status. It tells you whether the file takes part when a year is generated and, if it does not, what it is there for.',src:'modules'},
    {id:'integrity',title:'Integrity designations',la:'De notis integritatis',intro:'Every finding in the Integrity sub-tab is labelled by how it touches the Ordo: whether something fails outright, gives a wrong result, or only makes the code harder to trust and maintain.',src:'findings'},
    {id:'other',title:'Other terms',la:'Alia vocabula',intro:'Terms added by hand.'}];
  const GL_DEF=[
    {id:'status:run',cat:'status',key:'run',term:'Runtime',colour:'violet',def:'On the path that `LiturgicalCalendar(year, diocese, language).build()` executes when a year is generated: the engine in `main.py`, the rubric modules, the two repositories, the database helper and the data they read. A change here changes the Ordo itself.'},
    {id:'status:tool',cat:'status',key:'tool',term:'Tooling',colour:'green',def:'Helps develop, test or ship the project but is never imported by the engine: the run, test and benchmark scripts, profilers, the pytest suite and its fixtures, packaging files and the CI workflows. It can change without altering the calendar the engine produces.'},
    {id:'status:build',cat:'status',key:'build',term:'Build-time',colour:'rose',def:'Runs before the engine rather than with it: the YAML sources under `data/`, the schema in `models.py`, and the scripts that write them or load them into `ordotools.sqlite3` (`build_database.py` and the exporters). A change reaches the Ordo only after the database is rebuilt.'},
    {id:'status:broken',cat:'status',key:'broken',term:'Broken',colour:'red',def:'Cannot run as shipped: it imports a module that is not in the repository, queries tables the database no longer has, or fails on its own data. This covers the old repositories and the migration scripts. The Integrity sub-tab explains each case.'},
    {id:'status:legacy',cat:'status',key:'legacy',term:'Legacy',colour:'black',def:'Belongs to the earlier design in which the calendar was written as Python dictionaries (the `sanctoral/` modules, `temporal_data.py`, `translations.py`). The YAML files and the database have replaced it; the exporters read it, but nothing on the runtime path does.'},
    {id:'status:unused',cat:'status',key:'unused',term:'Unused',colour:'white',def:'Present in the repository but imported and called by nothing: an empty module, a stub, or a superseded helper such as the unfinished `OptimizedTemporal`. It does no harm, and can be removed once nothing is planned for it.'},
    {id:'integrity:break',cat:'integrity',key:'break',term:'Breaks',colour:'red',def:'Something fails when it runs: a crash, a missing table or module, an endpoint that cannot be reached, a file that will not load. The part affected cannot be used until it is fixed.'},
    {id:'integrity:logic',cat:'integrity',key:'logic',term:'Logic',colour:'gold',def:'Runs without an error but gives a wrong or doubtful result against the rubrics or the data: a shifted introit, an unhandled leap year, an occurrence that drops a feast. These change the Ordo silently, so they matter most to its accuracy.'},
    {id:'integrity:debt',cat:'integrity',key:'debt',term:'Debt',colour:'black',def:'Does not change today\u2019s output but makes the code harder to trust or maintain: stale tests, dead code beside live code, packaging and CI gaps, a slow query pattern.'}];
  const glAnchor=(id,pre)=>(pre||'gl-')+String(id).replace(/[^A-Za-z0-9]/g,'-');
  const GL={
    mode:'local', docs:new Map(), col:null, subs:new Set(),
    loadLocal(){ try{ const a=JSON.parse(localStorage.getItem('ordo.glossary')||'[]'); this.docs=new Map(a.map(d=>[d.id,d])) }catch(e){ this.docs=new Map() } },
    saveLocal(){ try{ localStorage.setItem('ordo.glossary',JSON.stringify([...this.docs.values()])) }catch(e){} },
    emit(){ this.subs.forEach(f=>{ try{f()}catch(e){console.error(e)} }) },
    async put(id,data){ const doc=Object.assign({},data,{id,updated:Date.now()}); const body=Object.assign({},doc); delete body.id;
      if(this.mode==='db'){ try{ await this.col.doc(id).set(body); return true }catch(e){ toast('Could not save: '+(e.message||e.code)); return false } }
      this.docs.set(id,doc); this.saveLocal(); this.emit(); return true },
    async drop(id){
      if(this.mode==='db'){ try{ await this.col.doc(id).delete(); return true }catch(e){ toast('Could not remove: '+(e.message||e.code)); return false } }
      this.docs.delete(id); this.saveLocal(); this.emit(); return true },
    async connect(){
      this.loadLocal(); this.emit();
      let db=null; try{ db=await ordo.use('db') }catch(e){}
      if(!db) return;
      try{ const col=db.collection('glossary'), local=[...this.docs.values()]; let first=true;
        col.onSnapshot(snap=>{ this.mode='db'; this.col=col; this.docs=new Map(snap.docs.map(x=>{ const d=x.data()||{}; d.id=x.id; return [x.id,d] }));
          if(first){ first=false; local.forEach(d=>{ if(!this.docs.has(d.id)){ const c=Object.assign({},d); delete c.id; col.doc(d.id).set(c).catch(()=>{}) } }); if(local.length) try{localStorage.removeItem('ordo.glossary')}catch(e){} }
          this.emit() },()=>{ this.mode='local'; this.loadLocal(); this.emit() });
      }catch(e){}
    },
    cats(){
      const out=GL_CATS.map(c=>{ const o=this.docs.get('cat:'+c.id); return Object.assign({},c,o?{title:o.title||c.title,la:o.la!=null?o.la:c.la,intro:o.intro!=null?o.intro:c.intro,edited:true}:{}) });
      [...this.docs.values()].filter(d=>d.kind==='cat'&&d.custom).sort((a,b)=>(a.created||0)-(b.created||0)).forEach(d=>{ if(!out.some(c=>c.id===d.cid)) out.push({id:d.cid,title:d.title||'Untitled',la:d.la||'',intro:d.intro||'',custom:true}) });
      return out },
    entries(){
      const out=GL_DEF.map(e=>{ const o=this.docs.get(e.id); return o?Object.assign({},e,{term:o.term||e.term,colour:o.colour||e.colour,def:o.def!=null?o.def:e.def,cat:o.cat||e.cat,edited:true}):Object.assign({},e) });
      [...this.docs.values()].filter(d=>d.kind==='term'&&d.custom).sort((a,b)=>(a.created||0)-(b.created||0)).forEach(d=>out.push(Object.assign({},d)));
      const cats=this.cats().map(c=>c.id); out.forEach(e=>{ if(!cats.includes(e.cat)) e.cat='other' });
      return out },
    entry(id){ return this.entries().find(e=>e.id===id)||null },
    cat(id){ return this.cats().find(c=>c.id===id)||null },
    /* where a term is used on the page */
    usage(e){
      if(e.cat==='status'||/^status:/.test(e.id)){ const k=e.key; if(!k) return null; const n=FILES.filter(f=>f.st===k).length; return {n,label:n+' module'+(n===1?'':'s'),show:'Show '+(n===1?'this module':'these '+n+' modules')} }
      if(/^integrity:/.test(e.id)){ const n=document.querySelectorAll('#findings-list .chip[data-gl="'+e.id+'"]').length; return {n,label:n+' finding'+(n===1?'':'s'),show:'Show '+(n===1?'this finding':'these '+n+' findings')} }
      return null }
  };
  /* save a term, keeping only what differs from the built-in text */
  async function glSave(id,f){
    const base=GL_DEF.find(e=>e.id===id), cur=GL.docs.get(id)||{};
    if(base){
      const same=(f.term||base.term)===base.term&&(f.colour||base.colour)===base.colour&&(f.def==null||f.def===base.def)&&(f.cat||base.cat)===base.cat;
      if(same) return GL.docs.has(id)?GL.drop(id):true;
      return GL.put(id,{kind:'term',custom:false,term:f.term||base.term,colour:f.colour||base.colour,def:f.def==null?base.def:f.def,cat:f.cat||base.cat,origDef:base.def});
    }
    return GL.put(id,Object.assign({},cur,{kind:'term',custom:true,created:cur.created||Date.now(),term:f.term||cur.term||'Untitled',colour:f.colour||cur.colour||'white',def:f.def==null?(cur.def||''):f.def,cat:f.cat||cur.cat||'other'}));
  }
  async function glSaveCat(cid,f){
    const base=GL_CATS.find(c=>c.id===cid);
    if(base){ const t=f.title!=null?f.title:base.title, la=f.la!=null?f.la:base.la, intro=f.intro!=null?f.intro:base.intro;
      if(t===base.title&&la===base.la&&intro===base.intro) return GL.docs.has('cat:'+cid)?GL.drop('cat:'+cid):true;
      return GL.put('cat:'+cid,{kind:'cat',custom:false,cid,title:t,la,intro}) }
    const cur=GL.docs.get('cat:'+cid)||{};
    return GL.put('cat:'+cid,Object.assign({},cur,{kind:'cat',custom:true,cid,created:cur.created||Date.now(),title:f.title!=null?f.title:cur.title,la:f.la!=null?f.la:(cur.la||''),intro:f.intro!=null?f.intro:(cur.intro||'')}));
  }
  const glSwatch=c=>'<span class="gl-col" style="--gc:var('+(GL_COL[c]||GL_COL.white).v+')" title="Liturgical colour: '+(GL_COL[c]||GL_COL.white).en+'"><i aria-hidden="true"></i>'+(GL_COL[c]||GL_COL.white).la+'</span>';
  /* the edit form, used in the tab and in the document */
  function glFormHtml(e,opts){
    opts=opts||{}; const cats=GL.cats(), col=(e&&e.colour)||'white', cat=(e&&e.cat)||opts.cat||'other';
    return '<form class="gl-form" data-id="'+esc(e?e.id:'')+'" novalidate>'
      +'<div class="gl-fh">'+(e?'Edit \u201c'+esc(e.term)+'\u201d':'Add a term')+'</div>'
      +'<label class="fld">Term<input type="text" name="term" value="'+esc(e?e.term:'')+'" required autocomplete="off"></label>'
      +'<fieldset class="fld gl-cols"><legend>Liturgical colour</legend>'+Object.keys(GL_COL).map(k=>'<label class="gl-cr" style="--gc:var('+GL_COL[k].v+')"><input type="radio" name="colour" value="'+k+'"'+(k===col?' checked':'')+'><i aria-hidden="true"></i>'+GL_COL[k].la+'</label>').join('')+'</fieldset>'
      +'<label class="fld">Category<select name="cat">'+cats.map(c=>'<option value="'+esc(c.id)+'"'+(c.id===cat?' selected':'')+'>'+esc(c.title)+'</option>').join('')+'<option value="__new">New category\u2026</option></select></label>'
      +'<label class="fld gl-newcat" hidden>Name of the new category<input type="text" name="newcat" autocomplete="off"></label>'
      +'<label class="fld">Definition<textarea name="def" rows="5">'+esc(e?e.def:'')+'</textarea><span class="small">Use <code>`code`</code> for names in the code, **bold** and *italic*.</span></label>'
      +'<div class="row gl-fa"><button type="submit" class="btn pri">Save</button><button type="button" class="btn" data-gl-cancel>Cancel</button>'
      +(e&&e.edited&&!e.custom?'<button type="button" class="btn" data-gl-revert>Restore the original</button>':'')
      +(e&&e.custom?'<button type="button" class="btn danger" data-gl-del>Delete term</button>':'')+'</div></form>';
  }
  function glCatFormHtml(c){
    return '<form class="gl-form gl-catform" data-cat="'+esc(c.id)+'" novalidate><div class="gl-fh">Edit the category</div>'
      +'<label class="fld">Title<input type="text" name="title" value="'+esc(c.title)+'" required></label>'
      +'<label class="fld">Latin heading<input type="text" name="la" value="'+esc(c.la||'')+'"></label>'
      +'<label class="fld">Introduction<textarea name="intro" rows="3">'+esc(c.intro||'')+'</textarea></label>'
      +'<div class="row gl-fa"><button type="submit" class="btn pri">Save</button><button type="button" class="btn" data-gl-cancel>Cancel</button>'
      +(c.edited&&!c.custom?'<button type="button" class="btn" data-gl-revert-cat>Restore the original</button>':'')
      +(c.custom&&!GL.entries().some(e=>e.cat===c.id)?'<button type="button" class="btn danger" data-gl-del-cat>Delete category</button>':'')+'</div></form>';
  }
  async function glSubmit(form){
    const g=n=>{ const el=form.elements[n]; return el?el.value:'' };
    if(form.classList.contains('gl-catform')){ const t=g('title').trim(); if(!t){ form.elements.title.focus(); return false } return glSaveCat(form.dataset.cat,{title:t,la:g('la').trim(),intro:g('intro').trim()}) }
    const term=g('term').trim(); if(!term){ form.elements.term.focus(); toast('Give the term a name'); return false }
    let cat=g('cat');
    if(cat==='__new'){ const nm=g('newcat').trim(); if(!nm){ form.elements.newcat.focus(); toast('Name the new category'); return false }
      const ex=GL.cats().find(c=>c.title.toLowerCase()===nm.toLowerCase()); if(ex) cat=ex.id; else { cat='c-'+Date.now().toString(36); await glSaveCat(cat,{title:nm,la:'',intro:''}) } }
    const colour=(form.querySelector('input[name=colour]:checked')||{}).value||'white';
    const id=form.dataset.id||('term:'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
    const ok=await glSave(id,{term,colour,cat,def:g('def').trim()});
    if(ok) toast(form.dataset.id?'Saved':'Added \u201c'+term+'\u201d'); return ok?id:false;
  }
  /* shared form behaviour wherever a form is opened */
  document.addEventListener('change',e=>{ const s=e.target.closest('.gl-form select[name=cat]'); if(s){ const nc=s.form.querySelector('.gl-newcat'); nc.hidden=s.value!=='__new'; if(!nc.hidden) nc.querySelector('input').focus() } });
  document.addEventListener('submit',async e=>{ const f=e.target.closest('.gl-form'); if(!f) return; e.preventDefault(); const r=await glSubmit(f); if(r){ glCloseForms(f.closest('#dk-pages')?'doc':'tab'); if(typeof r==='string') glAfterSave(r,f) } });
  document.addEventListener('click',async e=>{
    const f=e.target.closest('.gl-form'); if(!f) return;
    if(e.target.closest('[data-gl-cancel]')){ glCloseForms(); return }
    if(e.target.closest('[data-gl-revert]')){ await GL.drop(f.dataset.id); toast('Restored the original'); glCloseForms(); return }
    if(e.target.closest('[data-gl-del]')){ const en=GL.entry(f.dataset.id); if(en&&window.confirm('Delete \u201c'+en.term+'\u201d from the glossary?')){ await GL.drop(f.dataset.id); toast('Deleted'); glCloseForms() } return }
    if(e.target.closest('[data-gl-revert-cat]')){ await GL.drop('cat:'+f.dataset.cat); glCloseForms(); return }
    if(e.target.closest('[data-gl-del-cat]')){ await GL.drop('cat:'+f.dataset.cat); glCloseForms(); return }
  });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&e.target.closest&&e.target.closest('.gl-form')){ e.preventDefault(); glCloseForms() } });
  let glAfterSave=()=>{};
  function glCloseForms(){ document.querySelectorAll('.gl-form').forEach(f=>{ const host=f.closest('.gl-e,.dk-gl,.gl-cat,.dk-glc'); f.remove(); if(host) host.classList.remove('editing') }); document.querySelectorAll('.gl-addhost').forEach(h=>{ h.innerHTML='' }) }

  /* ---------- the Glossary tab ---------- */
  const panG=$('panel-gloss'), tabG=$('tab-gloss'), glBody=$('gl-body'), glQ=$('gl-q');
  function glEntryHtml(e,pre){
    const u=GL.usage(e), c=GL_COL[e.colour]||GL_COL.white;
    return '<article class="gl-e" id="'+glAnchor(e.id,pre)+'" data-id="'+esc(e.id)+'" style="--gc:var('+c.v+')">'
      +'<div class="gl-t"><h4 class="gl-term">'+esc(e.term)+'</h4>'+glSwatch(e.colour)+(e.edited?'<span class="gl-flag">edited</span>':'')+(e.custom?'<span class="gl-flag">added</span>':'')+'</div>'
      +'<div class="gl-d"><div class="gl-def">'+(e.def?renderText(e.def,false):'<p class="small">No definition yet.</p>')+'</div>'
      +'<p class="gl-use">'+(u?'<button type="button" class="linkbtn gl-go" data-gl-show="'+esc(e.id)+'">'+esc(u.show)+' \u2192</button>':'')+'<button type="button" class="linkbtn gl-go" data-gl-doc="'+esc(e.id)+'">In the documentation appendix \u2192</button></p></div>'
      +'<div class="gl-act"><button type="button" class="btn mini" data-gl-edit aria-label="Edit '+esc(e.term)+'">Edit</button></div></article>';
  }
  function renderGloss(){
    if(!panG) return;
    if(panG.contains(document.activeElement)&&document.activeElement.closest('.gl-form')){ glPending=true; return }
    glPending=false;
    const q=(glQ.value||'').trim().toLowerCase(), ents=GL.entries();
    let h='';
    GL.cats().forEach((c,ci)=>{
      const list=ents.filter(e=>e.cat===c.id), shown=list.filter(e=>!q||(e.term+' '+e.def+' '+(GL_COL[e.colour]||{}).la).toLowerCase().includes(q));
      if(!list.length&&c.id!=='other'&&!c.custom) return; if(q&&!shown.length) return;
      h+='<section class="gl-cat" id="'+glAnchor(c.id,'gl-cat-')+'" data-cat="'+esc(c.id)+'"><div class="gl-ch"><span class="gl-no">'+ROMAN_GL(ci+1)+'.</span><div class="gl-cht"><h3>'+esc(c.title)+'</h3>'+(c.la?'<p class="gl-la">'+esc(c.la)+'</p>':'')+'</div><button type="button" class="btn mini" data-gl-editcat aria-label="Edit the category '+esc(c.title)+'">Edit</button></div>'
        +(c.intro?'<p class="gl-intro">'+renderText(c.intro,true)+'</p>':'')
        +'<div class="gl-list">'+(shown.length?shown.map(e=>glEntryHtml(e)).join(''):'<p class="small gl-empty">No terms here yet.</p>')+'</div>'
        +'<div class="gl-addrow"><button type="button" class="btn mini" data-gl-add="'+esc(c.id)+'">+ Add a term to '+esc(c.title)+'</button><div class="gl-addhost"></div></div></section>';
    });
    glBody.innerHTML=h||'<p class="small">Nothing matches \u201c'+esc(q)+'\u201d.</p>';
    $('gl-count').textContent=ents.length;
  }
  const ROMAN_GL=n=>['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][n-1]||String(n);
  let glPending=false;
  GL.subs.add(()=>renderGloss());
  glQ.addEventListener('input',()=>renderGloss());
  panG.addEventListener('focusout',()=>{ setTimeout(()=>{ if(glPending&&!panG.contains(document.activeElement)) renderGloss() },0) });
  function showGloss(){
    if(activeIdx>=0) saveScroll(); else if(activeIdx===-1) overviewY=window.scrollY;
    activeIdx=-5; panO.hidden=true; panC.hidden=true; $('panel-check').hidden=true; $('panel-ref').hidden=true; panP.hidden=true; panG.hidden=false; renderTabs(); renderGloss(); window.scrollTo(0,0);
  }
  tabG.addEventListener('click',showGloss);
  function flashEl(el){ if(!el) return; el.classList.remove('gl-flash'); void el.offsetWidth; el.classList.add('gl-flash') }
  function openGloss(id){
    showGloss(); if(glQ.value){ glQ.value=''; renderGloss() }
    const el=$(glAnchor(id)); if(!el) return;
    const top=el.getBoundingClientRect().top+window.scrollY-120; window.scrollTo({top:Math.max(0,top),behavior:reduced?'auto':'smooth'}); flashEl(el);
  }
  glAfterSave=(id,form)=>{ if(!form.closest('#dk-pages')) setTimeout(()=>{ const el=$(glAnchor(id)); if(el){ el.scrollIntoView({block:'nearest'}); flashEl(el) } },60) };
  /* go from a term to where it is used */
  function glShowUse(id){
    const e=GL.entry(id); if(!e) return;
    $('tab-ref').click();
    if(/^status:/.test(id)){ $('st-modules').click(); const mv=document.querySelector('#mod-view [data-v="list"]'); if(mv) mv.click(); const fb=$('f-'+e.key); if(fb) fb.click(); window.scrollTo(0,0); const ff=$('filters'); if(ff) flashEl(ff) }
    else if(/^integrity:/.test(id)){ $('st-findings').click(); const els=[...document.querySelectorAll('#findings-list .chip[data-gl="'+id+'"]')].map(c=>c.closest('.finding'));
      if(els[0]){ window.scrollTo({top:els[0].getBoundingClientRect().top+window.scrollY-130,behavior:reduced?'auto':'smooth'}); els.forEach(flashEl) } }
  }
  panG.addEventListener('click',e=>{
    const sh=e.target.closest('[data-gl-show]'); if(sh){ glShowUse(sh.dataset.glShow); return }
    const dc=e.target.closest('[data-gl-doc]'); if(dc){ GL.toDoc(dc.dataset.glDoc); return }
    const ed=e.target.closest('[data-gl-edit]'); if(ed){ const art=ed.closest('.gl-e'); glCloseForms(); art.classList.add('editing'); art.insertAdjacentHTML('beforeend',glFormHtml(GL.entry(art.dataset.id))); art.querySelector('.gl-form input[name=term]').focus(); return }
    const ec=e.target.closest('[data-gl-editcat]'); if(ec){ const sec=ec.closest('.gl-cat'); glCloseForms(); sec.classList.add('editing'); sec.querySelector('.gl-ch').insertAdjacentHTML('afterend',glCatFormHtml(GL.cat(sec.dataset.cat))); sec.querySelector('.gl-catform input').focus(); return }
    const ad=e.target.closest('[data-gl-add]'); if(ad){ glCloseForms(); const host=ad.parentElement.querySelector('.gl-addhost'); host.innerHTML=glFormHtml(null,{cat:ad.dataset.glAdd}); host.querySelector('input[name=term]').focus(); return }
  });
  $('gl-add').addEventListener('click',()=>{ if(glQ.value){ glQ.value=''; renderGloss() } glCloseForms(); const host=$('gl-addtop'); host.innerHTML=glFormHtml(null,{cat:'other'}); host.querySelector('input[name=term]').focus() });
  GL.toDoc=id=>{ $('tab-pdf').click(); setTimeout(()=>{ if(GL.docJump) GL.docJump(id) },80) };
  GL.open=openGloss;
  /* every chip that carries a status or designation leads to its entry */
  function glFromChip(e){
    const c=e.target.closest&&e.target.closest('[data-gl]'); if(!c||c.closest('.gl-form')) return null; return c }
  window.addEventListener('click',e=>{ const c=glFromChip(e); if(!c) return; e.preventDefault(); e.stopPropagation();
    if(c.closest('#dk-pages')&&GL.docJump) GL.docJump(c.dataset.gl); else openGloss(c.dataset.gl) },true);
  window.addEventListener('keydown',e=>{ if(e.key!=='Enter'&&e.key!==' ') return; const c=glFromChip(e); if(!c) return; e.preventDefault(); e.stopPropagation(); if(c.closest('#dk-pages')&&GL.docJump) GL.docJump(c.dataset.gl); else openGloss(c.dataset.gl) },true);
  /* chips drawn before or outside the templates still get the link */
  function glDecorate(root){ (root||document).querySelectorAll('[data-gl]').forEach(c=>{ if(c.dataset.glDone) return; c.dataset.glDone='1'; c.tabIndex=0; c.setAttribute('role','link'); const en=GL.entry(c.dataset.gl); c.title=en?en.term+': '+stripHtml(renderText(en.def,true)).slice(0,160)+(en.def.length>160?'\u2026':'')+' (click for the glossary)':'Open in the glossary' }) }
  GL.decorate=glDecorate;
  let glRaf=0; new MutationObserver(()=>{ if(glRaf) return; glRaf=requestAnimationFrame(()=>{ glRaf=0; glDecorate() }) }).observe(document.body,{childList:true,subtree:true});
  GL.subs.add(()=>{ document.querySelectorAll('[data-gl]').forEach(c=>{ delete c.dataset.glDone }); glDecorate() });
  { const ff=$('filters'); if(ff&&!$('gl-fhint')) ff.insertAdjacentHTML('afterend','<p class="small gl-fhint" id="gl-fhint">What each status means: click any status label, or <button type="button" class="linkbtn" data-gl-open="status">read the module statuses in the Glossary</button>.</p>') }
  { const fl=$('findings-list'); if(fl&&!$('gl-ihint')) fl.insertAdjacentHTML('beforebegin','<p class="small gl-fhint" id="gl-ihint">Click a label for its meaning, or <button type="button" class="linkbtn" data-gl-open="integrity">read the integrity designations in the Glossary</button>.</p>') }
  document.addEventListener('click',e=>{ const b=e.target.closest('[data-gl-open]'); if(!b) return; showGloss(); const el=$(glAnchor(b.dataset.glOpen,'gl-cat-')); if(el){ window.scrollTo({top:el.getBoundingClientRect().top+window.scrollY-110}); flashEl(el) } });
  GL.connect();
  /* ===================== end of glossary ===================== */
