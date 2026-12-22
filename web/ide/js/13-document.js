  /* =====================================================================
     Document tab: the whole documentation as an editable document with a
     collapsible outline, kept in sync with each code segment's note, and
     exported as a PDF with bookmarks and internal links.
     ===================================================================== */
  const panD=$('panel-pdf'), tabD=$('tab-pdf'), dkPages=$('dk-pages'), dkScroll=$('dk-scroll'), dkToc=$('dk-toc'), dkSide=$('dk-side'), dkStatus=$('dk-status');
  let dkBuilt=false;
  const COMMIT=(DATA.meta&&DATA.meta.short)||'0639367';
  /* the tab itself is switched by showPdf(); this lays out its two views */
  let dkView='edit';
  function showDoc(){ if(!dkBuilt){ dkBuilt=true; buildDoc() } setDkView(dkView); sizeDoc() }
  tabD.addEventListener('click',showDoc);
  function setDkView(v){
    dkView=v; panD.classList.toggle('view-pub',v==='pub'); panD.classList.toggle('view-edit',v!=='pub');
    $('dk-view').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===v));
    dkPages.hidden=v==='pub'; $('dk-pub').hidden=v!=='pub';
    try{ localStorage.setItem('ordo.pdfview',v) }catch(_){}
    if(v==='pub'){ if(pubDirty||!pdf.doc) renderGenerated(); else if(Math.abs((pe.pages.clientWidth||0)-pdf.w)>40) pdfLayout() }
    dlBtn.title='Save the PDF of this document, including every edit';
  }
  $('dk-view').addEventListener('click',e=>{ const b=e.target.closest('button[data-view]'); if(b&&b.dataset.view!==dkView) setDkView(b.dataset.view) });
  function sizeDoc(){ const top=panD.getBoundingClientRect().top+window.scrollY; let h=Math.max(420,window.innerHeight-Math.max(0,top)); panD.style.setProperty('--dkh',h+'px'); const over=document.documentElement.scrollHeight-window.innerHeight; if(over>0&&h-over>=420) panD.style.setProperty('--dkh',(h-over)+'px') }
  window.addEventListener('resize',()=>{ if(!panD.hidden) sizeDoc() });

  /* ---------- outline model ---------- */
  const folderOf=p=>p.includes('/')?p.slice(0,p.lastIndexOf('/')):'';
  const folderName=f=>f===''?'Repository root':f+'/';
  const FOLDERS=(()=>{ const m=new Map(); FILES.forEach(f=>{ const d=folderOf(f.p); if(!m.has(d)) m.set(d,[]); m.get(d).push(f) });
    const rank=d=>d===''?0:d.startsWith('ordotools')?1:d.startsWith('web_interface')?2:d.startsWith('tests')||d.startsWith('test_files')?3:d.startsWith('data')?4:5;
    return [...m.entries()].sort((a,b)=>rank(a[0])-rank(b[0])||a[0].localeCompare(b[0])).map(([d,fs])=>({d,files:fs.sort((x,y)=>x.p.localeCompare(y.p))})) })();
  const OVERVIEW=[['layers','Layered architecture'],['pipeline','What build() does, in order'],['precedence','The occurrence table'],['model','Data model'],['findings','Where the code and the data disagree']];
  const ROMAN=n=>{ let s=''; for(const [v,r] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]) while(n>=v){ s+=r; n-=v } return s };
  const fileNo=new Map(); FOLDERS.forEach((g,gi)=>g.files.forEach((f,fi)=>fileNo.set(f.p,ROMAN(gi+2)+'.'+(fi+1))));
  /* traditional names for the parts of the calendar the data chapters hold */
  const PROPER={'data/temporal':'Proprium de Tempore','data/dioceses':'Proprium Sanctorum et Propria Dioecesium','data/countries':'Propria Nationum'};
  /* liturgical colours, as the 1920 Missale Romanum assigns them */
  const LIT={white:{la:'Albus',en:'White'},red:{la:'Ruber',en:'Red'},green:{la:'Viridis',en:'Green'},purple:{la:'Violaceus',en:'Violet'},violet:{la:'Violaceus',en:'Violet'},pink:{la:'Rosaceus',en:'Rose'},rose:{la:'Rosaceus',en:'Rose'},black:{la:'Niger',en:'Black'},gold:{la:'Aureus',en:'Gold'}};
  const litKey=c=>c==='purple'?'violet':c==='pink'?'rose':c;
  const LIT_USE=[
    ['white','Feasts of the Most Holy Trinity, of Our Lord other than those of the Passion, of the Blessed Virgin Mary, the Holy Angels, Confessors, and Virgins and holy women who were not martyrs; Christmastide and Paschaltide.'],
    ['red','Pentecost and its octave, the feasts of the Passion, the Holy Cross and the Most Precious Blood, and the feasts of Apostles and Martyrs.'],
    ['green','Sundays and ferias from the octave of the Epiphany to Septuagesima, and from the octave of Pentecost to Advent.'],
    ['violet','Advent, Septuagesima to Holy Saturday, Ember days, most vigils, and the Rogation processions.'],
    ['rose','Gaudete Sunday, the third of Advent, and Laetare Sunday, the fourth of Lent, where its use is the custom.'],
    ['black','Good Friday and Masses for the Dead.']];
  const litCache=new Map();
  function litOf(p,k){
    if(!/\.ya?ml$/.test(p)||k==='file') return null; const key=p+'#'+k; if(litCache.has(key)) return litCache.get(key);
    const n=BY.get(p).n[+k]; let c=null;
    if(n){ const m=/^\s*colou?r:\s*([A-Za-z]+)/m.exec(linesOf(p).slice(n.s-1,n.e).join('\n')); if(m&&LIT[m[1].toLowerCase()]) c=m[1].toLowerCase() }
    litCache.set(key,c); return c;
  }
  function litCounts(){ const c={}; FILES.forEach(f=>{ if(!/\.ya?ml$/.test(f.p)) return; f.n.forEach((n,k)=>{ const l=litOf(f.p,String(k)); if(l){ const kk=litKey(l); c[kk]=(c[kk]||0)+1 } }) }); return c }
  /* ---------- editable text that is not tied to a code segment (title page, chapter heads, Chapter I prose) ---------- */
  const TextStore={
    mode:'local', docs:new Map(), col:null, subs:new Set(),
    key:k=>'t:'+k.replace(/[^A-Za-z0-9_.~:@+-]/g,'~'),
    loadLocal(){ try{ const a=JSON.parse(localStorage.getItem('ordo.docText')||'[]'); this.docs=new Map(a.map(d=>[d.id,d])) }catch(e){ this.docs=new Map() } },
    saveLocal(){ try{ localStorage.setItem('ordo.docText',JSON.stringify([...this.docs.values()])) }catch(e){} },
    emit(){ this.subs.forEach(f=>{ try{f()}catch(e){console.error(e)} }) },
    get(k){ return this.docs.get(this.key(k))||null },
    async put(k,data){ const id=this.key(k), doc=Object.assign({k},data,{updated:Date.now()});
      if(this.mode==='db'){ try{ await this.col.doc(id).set(doc); return true }catch(e){ toast('Could not save: '+(e.message||e.code)); return false } }
      doc.id=id; this.docs.set(id,doc); this.saveLocal(); this.emit(); return true },
    async drop(k){ const id=this.key(k);
      if(this.mode==='db'){ try{ await this.col.doc(id).delete(); return true }catch(e){ toast('Could not revert: '+(e.message||e.code)); return false } }
      this.docs.delete(id); this.saveLocal(); this.emit(); return true },
    async connect(){
      this.loadLocal(); this.emit();
      let db=null; try{ db=await ordo.use('db') }catch(e){}
      if(!db) return;
      try{ const col=db.collection('doctext'), local=[...this.docs.values()]; let first=true;
        col.onSnapshot(snap=>{ this.mode='db'; this.col=col; this.docs=new Map(snap.docs.map(x=>{ const d=x.data()||{}; d.id=x.id; return [x.id,d] }));
          if(first){ first=false; local.forEach(d=>{ if(!this.docs.has(d.id)){ const c=Object.assign({},d); delete c.id; col.doc(d.id).set(c).catch(()=>{}) } }); if(local.length) try{localStorage.removeItem('ordo.docText')}catch(e){} }
          this.emit() },()=>{ this.mode='local'; this.loadLocal(); this.emit() });
      }catch(e){}
    }
  };
  /* stored text for a key, if it was written for the same original */
  function ST(k,def){ const d=TextStore.get(k); return d&&d.text!=null&&(d.orig==null||d.orig===def)?d.text:def }
  const plainST=(k,def)=>stripHtml(renderText(ST(k,def),true));
  function sfHtml(k,def,tag,cls,inline){ inline=inline!==false;
    return '<'+tag+' class="dk-sf'+(cls?' '+cls:'')+'" contenteditable="true" spellcheck="true"'+(/^h[1-6]$/.test(tag)?'':' role="textbox" aria-label="Edit text"')+' data-sk="'+esc(k)+'" data-inline="'+(inline?1:0)+'" data-orig="'+esc(def)+'">'+renderText(ST(k,def),inline)+'</'+tag+'>' }
  const LIT_INTRO='In the Roman rite as it stood before the reforms of 1955, the colour of the vestments follows the office of the day. Every feast and day in the YAML data carries one, and each such entry below is marked with its colour and Latin name.';
  const COVER={eyebrow:'Ordotools',title:'Ordotools',sub:'Code Documentation',lede:'How the traditional Ordo generator is built, and what every file and every segment of code does, set out chapter by chapter. The text of each segment is shared with its note beside the code: change it here or there and both update.'};
  const COLOPHON='A. M. D. G. et B. V. M. H.';
  const chTitle=n=>n===1?'Architecture overview':folderName(FOLDERS[n-2].d);
  const chProper=n=>n===1?'':(PROPER[FOLDERS[n-2].d]||'');
  /* make the leaf text of a copied Chapter I section editable */
  const OV_LEAVES=':scope > p, .two h3, .two p, .steps .what, .steps .how, .finding .t, .finding .d, .kv td:not(.n), .ids span, .outcomes span:not(.k)';
  function markOverview(sec,id){
    sec.querySelectorAll(OV_LEAVES).forEach((el,i)=>{
      const k='ov:'+id+':'+i, orig=htmlToText(el.innerHTML);
      el.classList.add('dk-sf'); el.setAttribute('contenteditable','true'); el.setAttribute('spellcheck','true'); if (!/^H[1-6]$/.test(el.tagName)) { el.setAttribute('role','textbox'); el.setAttribute('aria-label','Edit text') }
      el.dataset.sk=k; el.dataset.inline='1'; el.dataset.orig=orig;
      const v=ST(k,orig); if(v!==orig) el.innerHTML=renderText(v,true);
    });
  }
  const litChip=(c)=>c?'<span class="lit lit-'+litKey(c)+'" title="Liturgical colour: '+LIT[c].en+'"><i aria-hidden="true"></i>'+LIT[c].la+'</span>':'';
  function colourKeyHtml(){ const c=litCounts();
    return sfHtml('lit:intro',LIT_INTRO,'p')
      +'<dl class="dk-litkey">'+LIT_USE.map(([k,use])=>'<div><dt><span class="lit lit-'+k+'"><i aria-hidden="true"></i></span><b>'+LIT[k].la+'</b><span>'+LIT[k].en+(c[k]?' \u00b7 '+c[k]+' entr'+(c[k]===1?'y':'ies'):'')+'</span></dt>'+'<dd>'+sfHtml('lit:use:'+k,use,'div')+'</dd>'+'</div>').join('')+'</dl>' }
  const anchorId=(p,k)=>'dk-'+p.replace(/[^A-Za-z0-9]/g,'_')+(k==null?'':'--'+k);

  /* ---------- reading and writing one block (file summary or note) ---------- */
  function origFor(p,k){ const f=BY.get(p); if(k==='file') return {t:f.role||'',x:f.sum||'',s:0,e:0}; const n=f.n[+k]; return n?{t:n.t,x:n.x||'',s:n.s,e:n.e}:null }
  function curFor(p,k){ const o=origFor(p,k), d=NoteStore.get(p,k);
    return { title:d&&d.title!=null?d.title:htmlToText(o.t), text:d&&d.text!=null?d.text:htmlToText(o.x), extra:d&&d.extra||'', edited:!!d, v:d&&d.updated||0 } }
  function fieldHtml(p,k,f,val,ph,inline){
    const html=val?renderText(val,inline):'';
    return '<div class="dk-f dk-'+f+'" contenteditable="true" spellcheck="true" data-f="'+f+'" data-ph="'+esc(ph)+'" role="textbox" aria-multiline="'+(f!=='title')+'" aria-label="'+esc(ph)+'">'+html+'</div>';
  }
  function lockLinks(root){ root.querySelectorAll('[data-go],[data-open],a[href]').forEach(a=>{ if(a.nodeName!=='CODE') a.setAttribute('contenteditable','false') }) }
  function blockHtml(p,k){
    const c=curFor(p,k), o=origFor(p,k), isFile=k==='file';
    const ref=isFile?'':'<button type="button" class="dk-ref" data-go="'+esc(p)+'" data-line="'+o.s+'" contenteditable="false" title="Open the code at this line">'+(o.e>o.s?'Lines '+o.s+'\u2013'+o.e:'Line '+o.s)+'</button>';
    const eb='<button type="button" class="dk-editbtn" contenteditable="false" aria-label="Edit '+(isFile?'the file summary':'this segment')+'">Edit</button>';
    return '<div class="dk-blk'+(isFile?' dk-fileblk':'')+(c.edited?' edited':'')+'" data-p="'+esc(p)+'" data-k="'+k+'" data-v="'+c.v+'"'+(isFile?'':' id="'+anchorId(p,k)+'"')+'>'
      +(isFile?'<div class="dk-meta dk-filemeta">'+eb+'<span class="dk-ed" aria-hidden="true">edited</span></div>':'<div class="dk-meta">'+litChip(litOf(p,k))+ref+'<span class="dk-ed" aria-hidden="true">edited</span>'+eb+'</div>')
      +fieldHtml(p,k,'title',c.title,isFile?'File title':'Section title',true)
      +fieldHtml(p,k,'text',c.text,isFile?'What this file does':'Describe this code segment',true)
      +'<div class="dk-xwrap'+(c.extra?' has':'')+'"><span class="exl" title="Additional information">\u00b6 Nota</span>'+fieldHtml(p,k,'extra',c.extra,'Add additional information',false)+'</div>'
      +'</div>';
  }
  function refreshBlock(el,force){
    const p=el.dataset.p, k=el.dataset.k, c=curFor(p,k);
    if(!force&&String(c.v)===el.dataset.v) return;
    if(el.classList.contains('txedit')) return;
    if(el.contains(document.activeElement)||pendingSave.has(el)) return;
    el.dataset.v=c.v; el.classList.toggle('edited',c.edited);
    ['title','text','extra'].forEach(f=>{ const fe=el.querySelector('[data-f="'+f+'"]'); fe.innerHTML=c[f]?renderText(c[f],f!=='extra'):''; });
    el.querySelector('.dk-xwrap').classList.toggle('has',!!c.extra);
    lockLinks(el); linkCodes(el,p);
    if(k!=='file'){ const t=dkToc.querySelector('[data-target="'+anchorId(p,k)+'"] .tl'); if(t) t.textContent=stripHtml(renderText(c.title,true)) }
  }
  const pendingSave=new Map();
  function scheduleSave(el){ clearTimeout(pendingSave.get(el)); setStatus('saving'); pendingSave.set(el,setTimeout(()=>saveBlock(el),700)) }
  async function saveBlock(el){
    pendingSave.delete(el);
    const p=el.dataset.p, k=el.dataset.k, o=origFor(p,k);
    const g=f=>htmlToText(el.querySelector('[data-f="'+f+'"]').innerHTML).trim();
    const t=g('title').replace(/\n+/g,' '), x=g('text'), ex=g('extra');
    const data={title:t===htmlToText(o.t)?null:t, text:x===htmlToText(o.x)?null:x, extra:ex, origTitle:stripHtml(o.t), s:o.s, e:o.e};
    let ok=true;
    if(data.title==null&&data.text==null&&!data.extra){ if(NoteStore.get(p,k)) ok=await NoteStore.drop(p,k) }
    else ok=await NoteStore.put(p,k,data);
    const d=NoteStore.get(p,k); el.dataset.v=d&&d.updated||0; el.classList.toggle('edited',!!d);
    if(k!=='file'){ const tl=dkToc.querySelector('[data-target="'+anchorId(p,k)+'"] .tl'); if(tl) tl.textContent=t }
    setStatus(ok?(pendingSave.size?'saving':'saved'):'error');
  }
  /* ---- free text (not tied to code): save, refresh, and a text-box fallback ---- */
  const sfPending=new Map();
  function sfSchedule(el){ clearTimeout(sfPending.get(el)); setStatus('saving'); pubDirty=true; sfPending.set(el,setTimeout(()=>sfSave(el),700)) }
  async function sfSave(el,text){
    sfPending.delete(el);
    const k=el.dataset.sk, orig=el.dataset.orig||'';
    let t=text!=null?text:htmlToText(el.innerHTML).trim(); if(el.dataset.inline==='1'&&/^(H1|H2|H3|SPAN)$/.test(el.nodeName)) t=t.replace(/\n+/g,' ');
    let ok=true;
    if(!t||t===orig){ if(TextStore.get(k)) ok=await TextStore.drop(k) } else ok=await TextStore.put(k,{text:t,orig});
    setStatus(ok?(sfPending.size||pendingSave.size?'saving':'saved'):'error');
    refreshToc();
  }
  function sfRefresh(){
    dkPages.querySelectorAll('.dk-sf').forEach(el=>{ if(el.contains(document.activeElement)||sfPending.has(el)||el.classList.contains('sf-tx')) return;
      const v=ST(el.dataset.sk,el.dataset.orig||''); const html=v?renderText(v,el.dataset.inline==='1'):'';
      if(el.innerHTML!==html) el.innerHTML=html; el.classList.toggle('sf-empty',!v); });
    lockLinks(dkPages); refreshToc();
  }
  function refreshToc(){
    const set=(t,txt)=>{ const a=dkToc.querySelector('[data-target="'+t+'"] .tl'); if(a&&a.textContent!==txt) a.textContent=txt };
    set('dk-ch1',plainST('ch:1:title',chTitle(1)));
    OVERVIEW.forEach(([id,t])=>set('dk-ov-'+id,plainST('ov:'+id+':h',t))); set('dk-ov-colours',plainST('ov:colours:h','The liturgical colours'));
    FOLDERS.forEach((g,gi)=>set('dk-ch'+(gi+2),plainST('ch:'+(gi+2)+':title',chTitle(gi+2))));
  }
  /* a small Edit button follows the pointer over any free text */
  const sfBtn=document.createElement('button'); sfBtn.type='button'; sfBtn.className='dk-sfbtn'; sfBtn.textContent='Edit'; sfBtn.hidden=true; sfBtn.setAttribute('contenteditable','false');
  let sfFor=null;
  dkPages.addEventListener('mouseover',e=>{ const el=e.target.closest('.dk-sf'); if(!el||el.classList.contains('sf-tx')||el===sfFor) return; sfFor=el;
    const pr=dkPages.getBoundingClientRect(), r=el.getBoundingClientRect(); sfBtn.style.top=(r.top-pr.top-2)+'px'; sfBtn.style.left=Math.min(pr.width-56,r.right-pr.left+4)+'px'; sfBtn.hidden=false });
  dkPages.addEventListener('mouseleave',()=>{ sfBtn.hidden=true; sfFor=null });
  function sfOpen(el){
    sfClose(); sfBtn.hidden=true; el.classList.add('sf-tx');
    const v=ST(el.dataset.sk,el.dataset.orig||''), multi=el.dataset.inline!=='1'||v.length>90;
    const box=document.createElement('div'); box.className='dk-sftx';
    box.innerHTML=(multi?'<textarea rows="'+Math.min(10,Math.max(3,Math.ceil(v.length/80)))+'">':'<input type="text">')+(multi?esc(v)+'</textarea>':'')
      +'<div class="row"><button type="button" class="pri" data-sfa="save">Save</button><button type="button" data-sfa="cancel">Cancel</button>'+(TextStore.get(el.dataset.sk)?'<button type="button" data-sfa="revert">Revert to the original</button>':'')+'</div>';
    if(!multi) box.querySelector('input').value=v;
    el.after(box); box.querySelector('textarea,input').focus();
  }
  function sfClose(){ dkPages.querySelectorAll('.dk-sftx').forEach(b=>{ const el=b.previousElementSibling; b.remove(); if(el) el.classList.remove('sf-tx') }); sfRefresh() }
  dkPages.addEventListener('click',async e=>{
    if(e.target===sfBtn&&sfFor){ e.preventDefault(); sfOpen(sfFor); return }
    const a=e.target.closest('[data-sfa]'); if(!a) return; const box=a.closest('.dk-sftx'), el=box.previousElementSibling;
    if(a.dataset.sfa==='cancel'){ sfClose(); return }
    const v=a.dataset.sfa==='revert'?'':box.querySelector('textarea,input').value.trim();
    await sfSave(el,v); sfClose();
  });
  dkPages.addEventListener('keydown',e=>{ const box=e.target.closest&&e.target.closest('.dk-sftx'); if(!box) return; e.stopPropagation();
    if(e.key==='Escape'){ e.preventDefault(); sfClose() } else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey||e.target.nodeName==='INPUT')){ e.preventDefault(); box.querySelector('[data-sfa="save"]').click() } },true);

  /* plain-text editing: always works, whatever the browser does with in-place editing */
  function openTx(el){
    closeTx(); const p=el.dataset.p, k=el.dataset.k, c=curFor(p,k);
    el.classList.add('txedit');
    const ta=(f,label,val,rows)=>'<label class="fld">'+label+'<textarea data-tx="'+f+'" rows="'+rows+'">'+esc(val)+'</textarea></label>';
    el.insertAdjacentHTML('beforeend','<div class="dk-tx">'+ta('title','Title',c.title,1)+ta('text','Description',c.text,Math.min(10,Math.max(3,Math.ceil(c.text.length/80))))+ta('extra','Nota (additional information)',c.extra,3)
      +'<p class="small">Write <code>`code`</code>, <code>**bold**</code>, <code>*italic*</code>; links to code look like <code>[label](ordo:path#L12)</code>. Ctrl+Enter saves, Esc cancels.</p>'
      +'<div class="row"><button type="button" class="pri" data-txa="save">Save</button><button type="button" data-txa="cancel">Cancel</button></div></div>');
    el.querySelector('[data-tx="title"]').focus();
  }
  function closeTx(){ dkPages.querySelectorAll('.dk-blk.txedit').forEach(el=>{ el.classList.remove('txedit'); const t=el.querySelector('.dk-tx'); if(t) t.remove(); refreshBlock(el,true) }) }
  async function saveTx(el){
    const p=el.dataset.p, k=el.dataset.k, o=origFor(p,k), g=f=>el.querySelector('[data-tx="'+f+'"]').value.trim();
    const t=g('title').replace(/\n+/g,' '), x=g('text'), ex=g('extra');
    const data={title:t===htmlToText(o.t)?null:t, text:x===htmlToText(o.x)?null:x, extra:ex, origTitle:stripHtml(o.t), s:o.s, e:o.e};
    setStatus('saving'); let ok=true;
    try{ if(data.title==null&&data.text==null&&!data.extra){ if(NoteStore.get(p,k)) ok=await NoteStore.drop(p,k) } else ok=await NoteStore.put(p,k,data) }catch(e){ ok=false }
    pubDirty=true; closeTx(); setStatus(ok?'saved':'error');
    if(k!=='file'){ const tl=dkToc.querySelector('[data-target="'+anchorId(p,k)+'"] .tl'); if(tl) tl.textContent=t }
  }
  dkPages.addEventListener('click',e=>{
    const b=e.target.closest('.dk-editbtn'); if(b){ e.preventDefault(); openTx(b.closest('.dk-blk')); return }
    const a=e.target.closest('[data-txa]'); if(a){ const el=a.closest('.dk-blk'); if(a.dataset.txa==='save') saveTx(el); else closeTx() }
  });
  dkPages.addEventListener('keydown',e=>{ const tx=e.target.closest&&e.target.closest('.dk-tx'); if(!tx) return; e.stopPropagation();
    if(e.key==='Escape'){ e.preventDefault(); closeTx() } else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){ e.preventDefault(); saveTx(tx.closest('.dk-blk')) } },true);
  function setStatus(s){
    dkStatus.dataset.s=s;
    dkStatus.textContent=s==='saving'?'Saving\u2026':s==='error'?'Not saved. Check your connection and edit again.':(NoteStore.mode==='db'?'Click any text, or Edit, to change it \u00b7 saved and synced with the code notes':'Click any text, or Edit, to change it \u00b7 saved in this browser and synced with the code notes');
  }

  /* ---------- building the document ---------- */
  function cloneOverview(id){
    const src=$(id); if(!src) return '';
    const c=src.cloneNode(true);
    c.querySelectorAll('.hits,.boxmenu,.filters,.eyebrow,script').forEach(x=>x.remove());
    c.querySelectorAll('[id]').forEach(x=>{ if(!(x.closest('svg')&&x.closest('defs'))) x.removeAttribute('id') });
    c.removeAttribute('id'); c.removeAttribute('hidden'); c.removeAttribute('role'); c.removeAttribute('aria-labelledby');
    const h=c.querySelector('h2'); if(h) h.remove();
    return c.innerHTML;
  }

  /* ---------- emblems of the Holy See and of Our Lady, shared by the document and the PDF ---------- */
  const EMB={"papal": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 132\" role=\"img\" aria-label=\"Arms of the Holy See: the triple crown over the keys of Saint Peter, gold over silver\"><defs><clipPath id=\"{ID}\"><path d=\"M45 64C45 40 50 22 60 16C70 22 75 40 75 64Z\"/></clipPath></defs><g transform=\"rotate(33 60 78)\" fill=\"{S}\" stroke=\"{SD}\" stroke-width=\".6\"><rect x=\"58.4\" y=\"26\" width=\"3.2\" height=\"80\"/><circle cx=\"60\" cy=\"24\" r=\"2.6\"/><path d=\"M61.6 30h13v5h-5v3h5v5h-5v3h5v2h-13z\"/><rect x=\"55.5\" y=\"101\" width=\"9\" height=\"3.2\"/><circle cx=\"60\" cy=\"113\" r=\"8\" fill=\"none\" stroke=\"{S}\" stroke-width=\"3.4\"/><circle cx=\"60\" cy=\"113\" r=\"9.7\" fill=\"none\" stroke=\"{SD}\" stroke-width=\".5\"/><circle cx=\"60\" cy=\"113\" r=\"6.3\" fill=\"none\" stroke=\"{SD}\" stroke-width=\".5\"/></g><g transform=\"rotate(-33 60 78)\" fill=\"{G}\" stroke=\"{GD}\" stroke-width=\".6\"><rect x=\"58.4\" y=\"26\" width=\"3.2\" height=\"80\"/><circle cx=\"60\" cy=\"24\" r=\"2.6\"/><g transform=\"translate(120 0) scale(-1 1)\"><path d=\"M61.6 30h13v5h-5v3h5v5h-5v3h5v2h-13z\"/></g><rect x=\"55.5\" y=\"101\" width=\"9\" height=\"3.2\"/><circle cx=\"60\" cy=\"113\" r=\"8\" fill=\"none\" stroke=\"{G}\" stroke-width=\"3.4\"/><circle cx=\"60\" cy=\"113\" r=\"9.7\" fill=\"none\" stroke=\"{GD}\" stroke-width=\".5\"/><circle cx=\"60\" cy=\"113\" r=\"6.3\" fill=\"none\" stroke=\"{GD}\" stroke-width=\".5\"/></g><g fill=\"none\" stroke=\"{G}\" stroke-width=\"1.7\" stroke-linecap=\"round\"><path d=\"M40.9 113.5C46 127 74 127 79.1 113.5\"/><path d=\"M60 123.7v4.5\"/></g><path d=\"M57.6 128.2h4.8l1 3.6h-6.8z\" fill=\"{G}\" stroke=\"{GD}\" stroke-width=\".4\"/><g fill=\"{R}\" stroke=\"{GD}\" stroke-width=\".5\"><path d=\"M49.5 60L44.5 86L50.5 87.2L54 61Z\"/><path d=\"M70.5 60L75.5 86L69.5 87.2L66 61Z\"/></g><g stroke=\"{G}\" stroke-width=\"1.6\"><path d=\"M44.5 86L50.5 87.2\"/><path d=\"M75.5 86L69.5 87.2\"/></g><path d=\"M45 64C45 40 50 22 60 16C70 22 75 40 75 64Z\" fill=\"{W}\" stroke=\"{GD}\" stroke-width=\".8\"/><g clip-path=\"url(#{ID})\" fill=\"{G}\"><rect x=\"40\" y=\"58.5\" width=\"40\" height=\"5.5\"/><rect x=\"40\" y=\"44.5\" width=\"40\" height=\"4.4\"/><rect x=\"40\" y=\"31\" width=\"40\" height=\"3.8\"/></g><g fill=\"{G}\" stroke=\"{GD}\" stroke-width=\".35\"><path d=\"M46.9 58.6L48.5 54.6L50.1 58.6Z\"/><path d=\"M52.6 58.6L54.2 54.6L55.8 58.6Z\"/><path d=\"M58.4 58.6L60.0 54.6L61.6 58.6Z\"/><path d=\"M64.2 58.6L65.8 54.6L67.4 58.6Z\"/><path d=\"M69.9 58.6L71.5 54.6L73.1 58.6Z\"/><path d=\"M49.9 44.6L51.2 41.3L52.5 44.6Z\"/><path d=\"M54.3 44.6L55.6 41.3L56.9 44.6Z\"/><path d=\"M58.7 44.6L60.0 41.3L61.3 44.6Z\"/><path d=\"M63.1 44.6L64.4 41.3L65.7 44.6Z\"/><path d=\"M67.5 44.6L68.8 41.3L70.1 44.6Z\"/><path d=\"M53.9 31.1L55.0 28.2L56.1 31.1Z\"/><path d=\"M58.9 31.1L60.0 28.2L61.1 31.1Z\"/><path d=\"M63.9 31.1L65.0 28.2L66.1 31.1Z\"/></g><path d=\"M45 64H75\" stroke=\"{GD}\" stroke-width=\".6\"/><circle cx=\"60\" cy=\"12.8\" r=\"3.4\" fill=\"{G}\" stroke=\"{GD}\" stroke-width=\".5\"/><path d=\"M56.6 12.8h6.8\" stroke=\"{GD}\" stroke-width=\".5\"/><path d=\"M60 1.6v8M56.9 4.7h6.2\" stroke=\"{G}\" stroke-width=\"1.9\"/></svg>", "marian": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\" role=\"img\" aria-label=\"Reverse of the Miraculous Medal: the letter M with bar and cross, the Sacred and Immaculate Hearts, and twelve stars\"><g fill=\"{G}\" stroke=\"{GD}\" stroke-width=\".4\"><polygon points=\"60.00,3.70 61.25,7.28 65.04,7.36 62.02,9.66 63.12,13.29 60.00,11.12 56.88,13.29 57.98,9.66 54.96,7.36 58.75,7.28\"/><polygon points=\"85.50,10.53 86.75,14.12 90.54,14.19 87.52,16.49 88.62,20.12 85.50,17.95 82.38,20.12 83.48,16.49 80.46,14.19 84.25,14.12\"/><polygon points=\"104.17,29.20 105.41,32.78 109.21,32.86 106.18,35.16 107.28,38.79 104.17,36.62 101.05,38.79 102.15,35.16 99.13,32.86 102.92,32.78\"/><polygon points=\"111.00,54.70 112.25,58.28 116.04,58.36 113.02,60.66 114.12,64.29 111.00,62.12 107.88,64.29 108.98,60.66 105.96,58.36 109.75,58.28\"/><polygon points=\"104.17,80.20 105.41,83.78 109.21,83.86 106.18,86.16 107.28,89.79 104.17,87.62 101.05,89.79 102.15,86.16 99.13,83.86 102.92,83.78\"/><polygon points=\"85.50,98.87 86.75,102.45 90.54,102.53 87.52,104.82 88.62,108.46 85.50,106.29 82.38,108.46 83.48,104.82 80.46,102.53 84.25,102.45\"/><polygon points=\"60.00,105.70 61.25,109.28 65.04,109.36 62.02,111.66 63.12,115.29 60.00,113.12 56.88,115.29 57.98,111.66 54.96,109.36 58.75,109.28\"/><polygon points=\"34.50,98.87 35.75,102.45 39.54,102.53 36.52,104.82 37.62,108.46 34.50,106.29 31.38,108.46 32.48,104.82 29.46,102.53 33.25,102.45\"/><polygon points=\"15.83,80.20 17.08,83.78 20.87,83.86 17.85,86.16 18.95,89.79 15.83,87.62 12.72,89.79 13.82,86.16 10.79,83.86 14.59,83.78\"/><polygon points=\"9.00,54.70 10.25,58.28 14.04,58.36 11.02,60.66 12.12,64.29 9.00,62.12 5.88,64.29 6.98,60.66 3.96,58.36 7.75,58.28\"/><polygon points=\"15.83,29.20 17.08,32.78 20.87,32.86 17.85,35.16 18.95,38.79 15.83,36.62 12.72,38.79 13.82,35.16 10.79,32.86 14.59,32.78\"/><polygon points=\"34.50,10.53 35.75,14.12 39.54,14.19 36.52,16.49 37.62,20.12 34.50,17.95 31.38,20.12 32.48,16.49 29.46,14.19 33.25,14.12\"/></g><circle cx=\"60\" cy=\"60\" r=\"43\" fill=\"{P}\" stroke=\"{B}\" stroke-width=\"1.3\"/><circle cx=\"60\" cy=\"60\" r=\"40.6\" fill=\"none\" stroke=\"{B}\" stroke-width=\".4\"/><path d=\"M60 20V51M53.6 28H66.4\" stroke=\"{B}\" stroke-width=\"3\" stroke-linecap=\"square\" fill=\"none\"/><path d=\"M46 72V44L60 61L74 44V72\" stroke=\"{B}\" stroke-width=\"3.4\" stroke-linejoin=\"miter\" fill=\"none\"/><path d=\"M37.5 51H82.5\" stroke=\"{P}\" stroke-width=\"4.6\"/><path d=\"M37.5 51H82.5\" stroke=\"{B}\" stroke-width=\"2.6\"/><path d=\"M74 48.2V54\" stroke=\"{P}\" stroke-width=\"5\"/><path d=\"M74 47V55\" stroke=\"{B}\" stroke-width=\"3.4\"/><g fill=\"{G}\"><path d=\"M43.4 82.4c-1.8-2.6-.6-5 .6-5.2 .2 2.6 1.6 4 -.6 5.2z\"/><path d=\"M47 82.4c-1.8-2.6-.6-5 .6-7 .2 2.6 1.6 4 -.6 7z\"/><path d=\"M50.6 82.4c-1.8-2.6-.6-5 .6-5.2 .2 2.6 1.6 4 -.6 5.2z\"/></g><path d=\"M47 69.6v6.4M44.8 71.7h4.4\" stroke=\"{INK}\" stroke-width=\"1.2\"/><path d=\"M47 95C38 89 38.8 80.6 43.3 81.8C45.4 82.4 46.6 83.6 47 84.8C47.4 83.6 48.6 82.4 50.7 81.8C55.2 80.6 56 89 47 95Z\" fill=\"{R}\" stroke=\"{RD}\" stroke-width=\".5\"/><ellipse cx=\"47\" cy=\"86.8\" rx=\"8.4\" ry=\"2.3\" fill=\"none\" stroke=\"{INK}\" stroke-width=\"1\"/><g stroke=\"{INK}\" stroke-width=\".7\" stroke-linecap=\"round\"><path d=\"M39.6 87.7l-1.4 1.2\"/><path d=\"M42.6 89.0l-0.5 1.7\"/><path d=\"M46.2 89.2l0.2 1.8\"/><path d=\"M50.0 89.0l0.6 1.6\"/><path d=\"M53.6 88.0l1.4 1.2\"/><path d=\"M41.0 85.2l-1.0 -1.3\"/><path d=\"M45.5 84.5l-0.2 -1.6\"/><path d=\"M50.4 84.7l0.6 -1.5\"/></g><path d=\"M44 91.4l3.4-1.6\" stroke=\"{RD}\" stroke-width=\"1.1\" stroke-linecap=\"round\"/><g fill=\"{G}\"><path d=\"M69.4 82.4c-1.8-2.6-.6-5 .6-5.2 .2 2.6 1.6 4 -.6 5.2z\"/><path d=\"M73 82.4c-1.8-2.6-.6-5 .6-7 .2 2.6 1.6 4 -.6 7z\"/><path d=\"M76.6 82.4c-1.8-2.6-.6-5 .6-5.2 .2 2.6 1.6 4 -.6 5.2z\"/></g><path d=\"M73 95C64 89 64.8 80.6 69.3 81.8C71.4 82.4 72.6 83.6 73 84.8C73.4 83.6 74.6 82.4 76.7 81.8C81.2 80.6 82 89 73 95Z\" fill=\"{R}\" stroke=\"{RD}\" stroke-width=\".5\"/><path d=\"M66.8 82.6L81 96.6\" stroke=\"{INK}\" stroke-width=\"1.1\"/><path d=\"M64.4 83.6L68.4 79.6\" stroke=\"{INK}\" stroke-width=\"1.3\"/><path d=\"M66.2 81.4L63.4 78.6\" stroke=\"{INK}\" stroke-width=\"1.6\" stroke-linecap=\"round\"/></svg>"}, EMB_VB={"papal": [120, 132], "marian": [120, 120]};
  const EMB_CSS={"G": "var(--gilt)", "GD": "var(--gilt-d)", "S": "var(--silver)", "SD": "var(--silver-d)", "R": "var(--rubric)", "RD": "var(--rubric-d)", "B": "var(--marian)", "P": "var(--paper)", "W": "var(--paper-hi)", "INK": "var(--ink)"}, EMB_PDF={"G": "#b48a2c", "GD": "#7a5c18", "S": "#a3a9b1", "SD": "#5f646c", "R": "#b3192b", "RD": "#5e0b16", "B": "#2a5596", "P": "#fbf8f0", "W": "#f6f4ee", "INK": "#1c1814"}, DED={"ded_eyebrow": "Dedicatio", "ded_1": "Ad majorem Dei gloriam", "ded_2": "et Beatæ Mariæ Virginis honorem", "p_head": "Arma Sanctæ Sedis", "p_v1": "Tu es Petrus, et super hanc petram ædificabo Ecclesiam meam.", "p_r1": "Matth. xvi, 18", "p_v2": "Ubi Petrus, ibi Ecclesia.", "p_r2": "S. Ambrosius, in Ps. xl", "p_bz": "The arms of the Holy See: the gold key in bend, its wards upward to the dexter, laid over the silver key in bend sinister, their bows joined by a cord of gold; above them the triple crown, silver with three crowns of gold, ensigned with an orb and cross.", "m_head": "Beata Maria Virgo", "m_v1": "Ave gratia plena: Dominus tecum: benedicta tu in mulieribus.", "m_r1": "Luc. i, 28", "m_v2": "Ô Marie, conçue sans péché, priez pour nous qui avons recours à vous.", "m_r2": "Médaille miraculeuse, 1832", "m_bz": "The reverse of the Miraculous Medal, struck in 1832 after the apparition to St Catherine Labouré on 27 November 1830: the letter M interlaced with a bar and surmounted by a cross; beneath, the Sacred Heart crowned with thorns and surmounted by a cross, and the Immaculate Heart pierced by a sword, both aflame; around them, twelve stars.", "colophon": "A. M. D. G. et B. V. M. H."};
  let embN=0;
  const embSvg=(k,p)=>{ const id='ordo-emb-'+(++embN); return EMB[k].replace(/\{(\w+)\}/g,(_,t)=>t==='ID'?id:(p[t]||'#000')) };
  const embPng=k=>new Promise(res=>{ try{ const img=new Image(), vb=EMB_VB[k], sc=6;
      img.onload=()=>{ try{ const cv=document.createElement('canvas'); cv.width=vb[0]*sc; cv.height=vb[1]*sc; cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height); res({data:cv.toDataURL('image/png'),w:vb[0],h:vb[1]}) }catch(_){ res(null) } };
      img.onerror=()=>res(null); img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(embSvg(k,EMB_PDF)) }catch(_){ res(null) } });
  const SHOW_DED=false; /* the dedication page is set aside for now */
  function dedicationHtml(){ const d=DED, e=s=>esc(s);
    return '<article class="dk-sheet dk-ded" id="dk-ded"><p class="dk-eyebrow">'+e(d.ded_eyebrow)+'</p><h2 class="dk-ded-t">'+e(d.ded_1)+'<br>'+e(d.ded_2)+'</h2><div class="dk-orn" aria-hidden="true"></div>'
      +'<div class="dk-ded-grid">'
      +'<figure class="dk-ded-f p">'+embSvg('papal',EMB_CSS)+'<figcaption><b>'+e(d.p_head)+'</b><span class="v">'+e(d.p_v1)+'</span><span class="ref">'+e(d.p_r1)+'</span><span class="v">'+e(d.p_v2)+'</span><span class="ref">'+e(d.p_r2)+'</span><span class="bz">'+e(d.p_bz)+'</span></figcaption></figure>'
      +'<figure class="dk-ded-f m">'+embSvg('marian',EMB_CSS)+'<figcaption><b>'+e(d.m_head)+'</b><span class="v">'+e(d.m_v1)+'</span><span class="ref">'+e(d.m_r1)+'</span><span class="v" lang="fr">'+e(d.m_v2)+'</span><span class="ref">'+e(d.m_r2)+'</span><span class="bz">'+e(d.m_bz)+'</span></figcaption></figure>'
      +'</div><p class="dk-colophon">\u2720 '+e(d.colophon)+' \u2720</p></article>' }
  function buildDoc(){
    let h='';
    h+='<article class="dk-sheet dk-cover" id="dk-cover">'+sfHtml('cover:eyebrow',COVER.eyebrow,'p','dk-eyebrow')+sfHtml('cover:title',COVER.title,'h1','dk-fraktur')+sfHtml('cover:sub',COVER.sub,'p','dk-sub')+'<div class="dk-orn" aria-hidden="true"></div>'
      +sfHtml('cover:lede',COVER.lede,'p','dk-lede')
      +'<div class="dk-embrow"><figure class="dk-emb">'+embSvg('papal',EMB_CSS)+'</figure><div class="dk-crossbig" aria-hidden="true"></div><figure class="dk-emb">'+embSvg('marian',EMB_CSS)+'</figure></div>'
      +'<dl class="dk-facts"><div><dt>Files</dt><dd>'+FILES.length+'</dd></div><div><dt>Documented segments</dt><dd>'+FILES.reduce((a,f)=>a+f.n.length,0).toLocaleString()+'</dd></div><div><dt>Chapters of code</dt><dd>'+FOLDERS.length+'</dd></div></dl>'
      +'<p class="dk-colophon">Commit '+esc(COMMIT)+'</p></article>';
    if(SHOW_DED) h+=dedicationHtml();
    h+='<article class="dk-sheet" id="dk-ch1"><h2 class="dk-h1"><span class="no">Chapter I</span>'+sfHtml('ch:1:title',chTitle(1),'span','tt')+'</h2><div class="dk-orn" aria-hidden="true"></div>'+sfHtml('ch:1:note','Drawn from the code. Every heading and paragraph here can be edited; the text of each code segment follows in the later chapters.','p','dk-ro')
      +OVERVIEW.map(([id,t],i)=>'<section class="dk-ov" id="dk-ov-'+id+'"><h3 class="dk-h2"><span class="no">I.'+(i+1)+'</span>'+sfHtml('ov:'+id+':h',t,'span','dk-sctitle')+'</h3>'+cloneOverview(id)+'</section>').join('')
      +'<section class="dk-ov" id="dk-ov-colours"><h3 class="dk-h2"><span class="no">I.'+(OVERVIEW.length+1)+'</span>'+sfHtml('ov:colours:h','The liturgical colours','span','dk-sctitle')+'</h3>'+colourKeyHtml()+'</section></article>';
    FOLDERS.forEach((g,gi)=>{
      h+='<article class="dk-sheet" id="dk-ch'+(gi+2)+'"><h2 class="dk-h1"><span class="no">Chapter '+ROMAN(gi+2)+'</span>'+sfHtml('ch:'+(gi+2)+':title',chTitle(gi+2),'span','tt')+sfHtml('ch:'+(gi+2)+':proper',chProper(gi+2),'span','dk-proper')+'</h2><div class="dk-orn" aria-hidden="true"></div>';
      g.files.forEach(f=>{
        const st=S[f.st];
        h+='<section class="dk-file" id="'+anchorId(f.p)+'" data-p="'+esc(f.p)+'"><h3 class="dk-h2"><span class="no">'+fileNo.get(f.p)+'</span><span class="dk-path">'+esc(f.p)+'</span><span class="chip '+st[1]+'" data-gl="status:'+f.st+'" contenteditable="false">'+esc(st[0])+'</span>'
          +'<button type="button" class="dk-open" data-open="'+esc(f.p)+'">Open code</button></h3>'
          +blockHtml(f.p,'file')
          +(f.n.length?f.n.map((n,k)=>blockHtml(f.p,String(k))).join(''):'<p class="dk-empty">No line notes for this file.</p>')
          +'</section>';
      });
      h+='</article>';
    });
    h+=appendixHtml();
    h+=histAppendixHtml();
    dkPages.innerHTML=h;
    OVERVIEW.forEach(([id])=>{ const sec=$('dk-ov-'+id); if(sec) markOverview(sec,id) });
    dkPages.appendChild(sfBtn);
    lockLinks(dkPages); linkCodes(dkPages,null);
    dkPages.querySelectorAll('.dk-file').forEach(s=>linkCodes(s,s.dataset.p));
    buildToc(); spy(); setStatus('saved');
  }

  /* ---------- appendix: the glossary, shared with the Glossary tab ---------- */
  function appendixInner(){
    const ents=GL.entries(); let h='';
    GL.cats().forEach((c,ci)=>{ const list=ents.filter(e=>e.cat===c.id); if(!list.length&&!c.custom) return;
      h+='<section class="dk-glc" id="'+glAnchor(c.id,'dk-glc-')+'" data-cat="'+esc(c.id)+'"><h3 class="dk-h2"><span class="no">A.'+(ci+1)+'</span><span class="dk-sctitle dk-glf" contenteditable="true" spellcheck="true" role="textbox" aria-label="Category title" data-glc="title">'+esc(c.title)+'</span></h3>'
        +'<p class="dk-glc-la dk-glf" contenteditable="true" spellcheck="true" role="textbox" aria-label="Latin heading" data-glc="la" data-ph="Latin heading">'+esc(c.la||'')+'</p>'
        +'<p class="dk-glf" contenteditable="true" spellcheck="true" role="textbox" aria-label="Category introduction" data-glc="intro" data-ph="Introduction (optional)">'+renderText(c.intro||'',true)+'</p>'
        +list.map(e=>{ const u=GL.usage(e), col=GL_COL[e.colour]||GL_COL.white;
          return '<div class="dk-gl" id="'+glAnchor(e.id,'dk-gl-')+'" data-id="'+esc(e.id)+'" style="--gc:var('+col.v+')"><div class="dk-gl-h"><b class="dk-gl-term dk-glf" contenteditable="true" spellcheck="true" role="textbox" aria-label="Term" data-glf="term">'+esc(e.term)+'</b>'+glSwatch(e.colour)
            +'<button type="button" class="dk-editbtn" contenteditable="false" data-gl-dedit aria-label="Edit '+esc(e.term)+'">Edit</button></div>'
            +'<div class="dk-gl-def dk-glf" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Definition" data-glf="def">'+renderText(e.def||'',false)+'</div>'
            +'<p class="dk-gl-use" contenteditable="false">'+(u?'<span>Applies to '+esc(u.label)+'</span>':'')+'<button type="button" class="linkbtn" data-gl-tab="'+esc(e.id)+'">Open in the Glossary tab \u2192</button></p></div>' }).join('')
        +'<div class="gl-addrow" contenteditable="false"><button type="button" class="btn mini" data-gl-dadd="'+esc(c.id)+'">+ Add a term to '+esc(c.title)+'</button><div class="gl-addhost"></div></div></section>' });
    return h;
  }
  function appendixHtml(){
    return '<article class="dk-sheet dk-appx" id="dk-appx"><h2 class="dk-h1"><span class="no">Appendix A</span><span class="tt">Glossary</span><span class="dk-proper">Glossarium</span></h2><div class="dk-orn" aria-hidden="true"></div>'
      +'<p class="dk-ro">The labels used in this documentation and on the page, each in the liturgical colour it is given. Edit any term or definition here or in the Glossary tab; both change together.</p>'
      +'<div id="dk-appx-body">'+appendixInner()+'</div></article>';
  }
  /* ---------- appendix B: the history of changes, kept by the page and read-only here ---------- */
  function histGroups(limit){
    if(typeof HS==='undefined') return {groups:[],total:0,shown:0};
    const all=HS.all(), list=all.slice(0,limit||400), byV=new Map();
    list.forEach(e=>{ const v=e.ver||'unknown'; if(!byV.has(v)) byV.set(v,[]); byV.get(v).push(e) });
    const first=v=>(HS.versions.get(v)||{}).first||(byV.get(v)[byV.get(v).length-1]||{}).t||0;
    const order=[...byV.keys()].sort((a,b)=>(b===HS_VER)-(a===HS_VER)||first(b)-first(a));
    const when=t=>new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
    return {total:all.length,shown:list.length,groups:order.map(v=>({v,title:v===HS_VER?'Changes since this version':'Version first opened '+when(first(v)),list:byV.get(v)}))};
  }
  function histInner(){
    const G=histGroups(400); if(!G.total) return '<p class="dk-ro">No changes have been recorded yet.</p>';
    return G.groups.map((g,i)=>'<section class="dk-histg" id="dk-histg-'+i+'"><h3 class="dk-h2"><span class="no">B.'+(i+1)+'</span><span class="dk-sctitle">'+esc(g.title)+'</span></h3>'
      +'<table class="dk-hist"><thead><tr><th>When</th><th>Who</th><th>Area</th><th>What</th></tr></thead><tbody>'+g.list.map(e=>{ const k=HS_KIND[e.kind]||HS_KIND.note;
        return '<tr style="--gc:var('+(GL_COL[k.lit]||GL_COL.white).v+')"><td class="w">'+esc(new Date(e.t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}))+'</td><td>'+esc(hsWhoE(e))+'</td><td class="a"><i aria-hidden="true"></i>'+esc(k.label)+(e.fmt==='run'&&hsRunTag[e.act]?' <span class="hs-tag '+hsRunTag[e.act][0]+'">'+hsRunTag[e.act][1]+'</span>':'')+'</td><td>'+esc(hsVerb(e).replace(/^./,c=>c.toUpperCase()))+' <span class="l">'+esc(e.label||'')+'</span>'+(e.ref&&e.ref.rec&&e.after?'<pre class="dk-chg">'+esc(e.after)+'</pre>':'')+'</td></tr>' }).join('')+'</tbody></table></section>').join('')
      +(G.total>G.shown?'<p class="dk-ro">The '+G.shown+' most recent of '+G.total+' changes are listed. The History tab has them all.</p>':'');
  }
  function histAppendixHtml(){
    return '<article class="dk-sheet dk-appx" id="dk-appx-hist"><h2 class="dk-h1"><span class="no">Appendix B</span><span class="tt">Code history</span><span class="dk-proper">Historia mutationum</span></h2><div class="dk-orn" aria-hidden="true"></div>'
      +'<p class="dk-ro">Every change made on this page \u2014 to the code, its notes, this documentation, the glossary and the watermark \u2014 and every Ordo and pre-push check produced for a version of the code, with whether it succeeded. Kept by the page and shared with everyone who has access; read-only here.</p>'
      +'<div id="dk-hist-body">'+histInner()+'</div>'
      +'<div class="dk-amdg"><div class="dk-orn" aria-hidden="true"></div><p><span aria-hidden="true">\u2720</span>'+sfHtml('colophon',COLOPHON,'span','dk-amdg-t')+'<span aria-hidden="true">\u2720</span></p></div></article>';
  }
  function refreshHistAppendix(){ const b=$('dk-hist-body'); if(!b) return; b.innerHTML=histInner(); buildToc(); spy() }
  let appxPending=false;
  function refreshAppendix(){
    const box=$('dk-appx-body'); if(!box) return;
    if(box.contains(document.activeElement)){ appxPending=true; return }
    appxPending=false; box.innerHTML=appendixInner(); lockLinks(box); buildToc(); spy();
  }
  GL.subs.add(()=>{ pubDirty=true; if(dkBuilt) refreshAppendix() });
  dkPages.addEventListener('focusout',e=>{
    const f=e.target.closest&&e.target.closest('.dk-glf'); if(f){
      const v=htmlToText(f.innerHTML).trim(), ent=f.closest('.dk-gl'), sec=f.closest('.dk-glc');
      if(ent&&f.dataset.glf){ const en=GL.entry(ent.dataset.id); if(en){ const cur=f.dataset.glf==='term'?en.term:en.def; if(v!==cur.trim()){ if(f.dataset.glf==='term'&&!v){ f.textContent=en.term } else glSave(en.id,{[f.dataset.glf]:v}) } } }
      else if(sec&&f.dataset.glc){ const c=GL.cat(sec.dataset.cat); if(c){ const cur=(c[f.dataset.glc]||'').trim(); if(v!==cur){ if(f.dataset.glc==='title'&&!v) f.textContent=c.title; else glSaveCat(c.id,{[f.dataset.glc]:v}) } } }
    }
    setTimeout(()=>{ const box=$('dk-appx-body'); if(appxPending&&box&&!box.contains(document.activeElement)) refreshAppendix() },0);
  });
  dkPages.addEventListener('keydown',e=>{ const f=e.target.closest&&e.target.closest('.dk-glf'); if(!f) return;
    if(e.key==='Enter'&&(f.dataset.glf==='term'||f.dataset.glc==='title'||f.dataset.glc==='la')){ e.preventDefault(); f.blur() }
    if(e.key==='Escape'){ e.preventDefault(); appxPending=false; refreshAppendix() } });
  dkPages.addEventListener('paste',e=>{ const f=e.target.closest&&e.target.closest('.dk-glf'); if(!f) return; e.preventDefault(); const t=(e.clipboardData||window.clipboardData).getData('text/plain'); document.execCommand('insertText',false,f.dataset.glf==='def'||f.dataset.glc==='intro'?t:t.replace(/\s+/g,' ')) });
  dkPages.addEventListener('click',e=>{
    const ed=e.target.closest('[data-gl-dedit]'); if(ed){ const ent=ed.closest('.dk-gl'); glCloseForms(); ent.classList.add('editing'); ent.insertAdjacentHTML('beforeend',glFormHtml(GL.entry(ent.dataset.id))); ent.querySelector('.gl-form input[name=term]').focus(); return }
    const ad=e.target.closest('[data-gl-dadd]'); if(ad){ glCloseForms(); const host=ad.parentElement.querySelector('.gl-addhost'); host.innerHTML=glFormHtml(null,{cat:ad.dataset.glDadd}); host.querySelector('input[name=term]').focus(); return }
    const tb=e.target.closest('[data-gl-tab]'); if(tb){ GL.open(tb.dataset.glTab); return }
  });
  GL.docJump=id=>{ if(!dkBuilt){ dkBuilt=true; buildDoc() } if(dkView!=='edit') setDkView('edit');
    const el=$(glAnchor(id,'dk-gl-')); if(!el) return;
    const d=el.getBoundingClientRect().top-dkScroll.getBoundingClientRect().top-14;
    dkScroll.scrollTo({top:dkScroll.scrollTop+d,behavior:reduced||Math.abs(d)>3000?'auto':'smooth'});
    el.classList.remove('dk-flash'); void el.offsetWidth; el.classList.add('dk-flash') };

  /* ---------- outline sidebar ---------- */
  function tocItem(target,no,label,kids,cls){
    return '<li class="'+(cls||'')+'"><div class="ti">'+(kids?'<button type="button" class="tt" aria-expanded="false" aria-label="Show subsections">\u25b8</button>':'<span class="tt sp"></span>')
      +'<a href="#'+target+'" data-target="'+target+'"><span class="tn">'+no+'</span><span class="tl">'+esc(label)+'</span></a></div>'+(kids?'<ul hidden></ul>':'')+'</li>';
  }
  function buildToc(){
    let h='<ul class="toc">'+tocItem('dk-cover','','Title page',false)+(SHOW_DED?tocItem('dk-ded','','Dedication',false):'')
      +tocItem('dk-ch1','I',plainST('ch:1:title',chTitle(1)),true,'ch').replace('<ul hidden></ul>','<ul hidden>'+OVERVIEW.map(([id,t],i)=>tocItem('dk-ov-'+id,'I.'+(i+1),plainST('ov:'+id+':h',t),false)).join('')+tocItem('dk-ov-colours','I.'+(OVERVIEW.length+1),plainST('ov:colours:h','The liturgical colours'),false)+'</ul>');
    FOLDERS.forEach((g,gi)=>{
      h+=tocItem('dk-ch'+(gi+2),ROMAN(gi+2),plainST('ch:'+(gi+2)+':title',chTitle(gi+2)),true,'ch').replace('<ul hidden></ul>','<ul hidden>'+g.files.map(f=>tocItem(anchorId(f.p),fileNo.get(f.p),baseName(f.p),f.n.length>0,'fi').replace('<li class="fi">','<li class="fi" data-p="'+esc(f.p)+'">')).join('')+'</ul>');
    });
    { const all=GL.cats(), ents=GL.entries(), cats=all.map((c,i)=>({c,n:i+1})).filter(x=>x.c.custom||ents.some(e=>e.cat===x.c.id));
      h+=tocItem('dk-appx','A','Glossary',true,'ch').replace('<ul hidden></ul>','<ul hidden>'+cats.map(x=>tocItem(glAnchor(x.c.id,'dk-glc-'),'A.'+x.n,x.c.title,false)).join('')+'</ul>') }
    { const G=histGroups(400); h+=tocItem('dk-appx-hist','B','Code history',G.groups.length>0,'ch').replace('<ul hidden></ul>','<ul hidden>'+G.groups.map((g,i)=>tocItem('dk-histg-'+i,'B.'+(i+1),g.title,false)).join('')+'</ul>') }
    dkToc.innerHTML=h+'</ul>';
  }
  function tocOpen(li,open){
    const b=li.querySelector(':scope > .ti > .tt'); const ul=li.querySelector(':scope > ul'); if(!ul||!b) return;
    if(open===undefined) open=ul.hidden;
    if(open&&li.dataset.p&&!ul.childElementCount){ const p=li.dataset.p; ul.innerHTML=BY.get(p).n.map((n,k)=>{ const c=curFor(p,String(k)); return tocItem(anchorId(p,k),'',stripHtml(renderText(c.title,true)),false,'nt') }).join('') }
    ul.hidden=!open; b.setAttribute('aria-expanded',open); b.textContent=open?'\u25be':'\u25b8';
  }
  dkToc.addEventListener('click',e=>{
    const t=e.target.closest('.tt:not(.sp)'); if(t){ tocOpen(t.closest('li')); return }
    const a=e.target.closest('a[data-target]'); if(!a) return; e.preventDefault();
    const el=$(a.dataset.target); if(!el) return;
    dkScroll.scrollTo({top:el.getBoundingClientRect().top-dkScroll.getBoundingClientRect().top+dkScroll.scrollTop-14,behavior:reduced?'auto':'smooth'});
    el.classList.remove('dk-flash'); void el.offsetWidth; el.classList.add('dk-flash');
    if(window.matchMedia('(max-width:900px)').matches) setSide(false);
  });
  $('dk-find').addEventListener('input',e=>{
    const q=e.target.value.trim().toLowerCase();
    dkToc.querySelectorAll('li.ch').forEach(ch=>{
      let any=false;
      ch.querySelectorAll(':scope > ul > li').forEach(li=>{ const m=!q||li.textContent.toLowerCase().includes(q)||(li.dataset.p||'').toLowerCase().includes(q); li.hidden=!m; any=any||m });
      ch.hidden=!(any||!q||ch.querySelector(':scope > .ti').textContent.toLowerCase().includes(q));
      if(q) tocOpen(ch,any);
    });
  });
  /* highlight where you are */
  let spyObs=null;
  function spy(){
    if(spyObs) spyObs.disconnect();
    spyObs=new IntersectionObserver(es=>{
      const vis=es.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top)[0]; if(!vis) return;
      const id=vis.target.id; dkToc.querySelectorAll('a.cur').forEach(a=>a.classList.remove('cur'));
      const a=dkToc.querySelector('a[data-target="'+id+'"]'); if(!a) return;
      const ch=a.closest('li.ch'); if(ch) tocOpen(ch,true);
      a.classList.add('cur'); const box=dkToc.getBoundingClientRect(), r=a.getBoundingClientRect(); if(r.top<box.top||r.bottom>box.bottom) a.scrollIntoView({block:'nearest'});
    },{root:dkScroll,rootMargin:'0px 0px -70% 0px'});
    dkPages.querySelectorAll('.dk-cover,.dk-ded,.dk-sheet > .dk-h1,.dk-ov,.dk-file').forEach(x=>spyObs.observe(x.classList.contains('dk-h1')?x.parentElement:x));
  }
  function setSide(open){ panD.classList.toggle('side-closed',!open); $('dk-side-btn').setAttribute('aria-expanded',open); try{localStorage.setItem('ordo.dkside',open?'1':'0')}catch(_){} }
  $('dk-side-btn').addEventListener('click',()=>setSide(panD.classList.contains('side-closed')));
  $('dk-side-close').addEventListener('click',()=>setSide(false));
  { let o=null; try{o=localStorage.getItem('ordo.dkside')}catch(_){} setSide(o?o==='1':!window.matchMedia('(max-width:900px)').matches) }

  /* ---------- editing ---------- */
  dkPages.addEventListener('input',e=>{ pubDirty=true; const sf=e.target.closest('.dk-sf'); if(sf&&!e.target.closest('.dk-sftx')){ sfSchedule(sf); return } const f=e.target.closest('.dk-f'); if(!f) return; const b=f.closest('.dk-blk'); if(f.dataset.f==='extra') b.querySelector('.dk-xwrap').classList.add('has'); scheduleSave(b) });
  dkPages.addEventListener('keydown',e=>{
    const sf=e.target.closest&&e.target.closest('.dk-sf');
    if(sf){ if(e.key==='Enter'&&(sf.dataset.inline==='1'&&/^(H1|H2|H3|SPAN)$/.test(sf.nodeName))){ e.preventDefault(); sf.blur() } else if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); document.execCommand('insertLineBreak') } else if((e.ctrlKey||e.metaKey)&&!e.altKey&&['b','i','e'].includes(e.key.toLowerCase())){ e.preventDefault(); fmt(e.key.toLowerCase()==='b'?'bold':e.key.toLowerCase()==='i'?'italic':'code') } return }
    const f=e.target.closest&&e.target.closest('.dk-f'); if(!f) return;
    if(e.key==='Enter'&&f.dataset.f==='title'){ e.preventDefault(); const n=f.nextElementSibling; if(n) n.focus() }
    else if(e.key==='Enter'&&f.dataset.f==='text'&&!e.shiftKey){ e.preventDefault(); document.execCommand('insertLineBreak') }
    else if((e.ctrlKey||e.metaKey)&&!e.altKey&&['b','i','e'].includes(e.key.toLowerCase())){ e.preventDefault(); fmt(e.key.toLowerCase()==='b'?'bold':e.key.toLowerCase()==='i'?'italic':'code') }
  });
  dkPages.addEventListener('paste',e=>{ const f=e.target.closest&&e.target.closest('.dk-f,.dk-sf'); if(!f||e.target.closest('.dk-sftx,.dk-tx')) return; e.preventDefault(); const t=(e.clipboardData||window.clipboardData).getData('text/plain'); document.execCommand('insertText',false,f.dataset.f==='title'?t.replace(/\s+/g,' '):t) });
  dkPages.addEventListener('focusin',e=>{ const f=e.target.closest&&e.target.closest('.dk-f,.dk-sf'); dkPages.querySelectorAll('.dk-blk.focus').forEach(x=>x.classList.remove('focus')); if(f){ const b=f.closest('.dk-blk'); if(b) b.classList.add('focus'); lastField=f } });
  let lastField=null, savedRange=null;
  document.addEventListener('selectionchange',()=>{ const s=window.getSelection(); if(!s.rangeCount) return; const n=s.anchorNode; const f=n&&(n.nodeType===1?n:n.parentElement); if(f&&f.closest&&f.closest('#dk-pages .dk-f, #dk-pages .dk-sf')){ savedRange=s.getRangeAt(0).cloneRange(); lastField=f.closest('.dk-f,.dk-sf') } });
  function restoreSel(){ if(!savedRange||!lastField||!document.contains(lastField)) return false; lastField.focus({preventScroll:true}); const s=window.getSelection(); s.removeAllRanges(); s.addRange(savedRange); return true }
  function fmt(kind){
    if(!restoreSel()){ toast('Click into a title or description first'); return }
    if(kind==='bold'||kind==='italic'){ document.execCommand('styleWithCSS',false,false); document.execCommand(kind) }
    else if(kind==='code'){ const s=window.getSelection(), r=s.getRangeAt(0), txt=r.toString()||'name'; const c=document.createElement('code'); c.textContent=txt; r.deleteContents(); r.insertNode(c); r.setStartAfter(c); r.collapse(true); s.removeAllRanges(); s.addRange(r) }
    lastField.dispatchEvent(new Event('input',{bubbles:true}));
  }
  $('dk-tools').addEventListener('mousedown',e=>{ if(e.target.closest('button[data-cmd]')) e.preventDefault() });
  $('dk-tools').addEventListener('click',e=>{ const b=e.target.closest('button[data-cmd]'); if(!b) return; const c=b.dataset.cmd; if(c==='link') openLinkPicker(b); else fmt(c) });

  /* link to code: what this segment touches first, then search everything */
  const lp=$('dk-linkpick');
  function segDeps(p,k){
    const out=[], seen=new Set(), add=(grp,label,path,line,hint)=>{ const key=path+'#'+line; if(seen.has(key)) return; seen.add(key); out.push({grp,label,path,line,hint}) };
    const f=BY.get(p); let s=1,e=f.lines; if(k!=='file'){ const n=f.n[+k]; s=n.s; e=n.e }
    (edgesByFile.get(p)||[]).filter(x=>x[2]>=s&&x[2]<=e).forEach(x=>{ const t=SYMS[x[1]]; add('Calls',shortQ(t),t.p,t.s,fileLabel(t.p)) });
    (symsByFile.get(p)||[]).filter(x=>x.s>=s&&x.s<=e&&!x.q.startsWith('<')).forEach(d=>inE[d.i].forEach(x=>{ const fs=SYMS[x[0]]; add('Called by',shortQ(fs),fs.p,x[2],fileLabel(fs.p)+':'+x[2]) }));
    f.imp.forEach(x=>add('Imports',baseName(x),x,0,x)); f.by.forEach(x=>add('Imported by',baseName(x),x,0,x));
    return out;
  }
  function openLinkPicker(btn){
    if(!restoreSel()){ toast('Click into a title or description first'); return }
    const blk=lastField.closest('.dk-blk');
    lp.dataset.p=blk?blk.dataset.p:''; lp.dataset.k=blk?blk.dataset.k:'';
    lp.innerHTML='<input type="search" class="pks" placeholder="Search every function, class and file" aria-label="Search code to link"><div class="pkr">'+(blk?pickerList(segDeps(blk.dataset.p,blk.dataset.k)):'<p class="small">Type to find a function, class or file.</p>')+'</div>';
    lp.hidden=false;
    const r=btn.getBoundingClientRect(), pr=panD.getBoundingClientRect();
    lp.style.left=Math.max(8,Math.min(r.left-pr.left, pr.width-lp.offsetWidth-8))+'px'; lp.style.top=(r.bottom-pr.top+6)+'px';
    lp.querySelector('.pks').focus();
  }
  lp.addEventListener('input',e=>{ if(!e.target.classList.contains('pks')) return; e.stopPropagation(); const q=e.target.value.trim(); lp.querySelector('.pkr').innerHTML=q?pickerList(searchDeps(q)):lp.dataset.p?pickerList(segDeps(lp.dataset.p,lp.dataset.k)):'<p class="small">Type to find a function, class or file.</p>' },true);
  lp.addEventListener('click',e=>{ const it=e.target.closest('[data-ins-path]'); if(!it) return; e.stopPropagation(); lp.hidden=true;
    if(!restoreSel()) return;
    const s=window.getSelection(), r=s.getRangeAt(0), ln=+it.dataset.insLine;
    const b=document.createElement('button'); b.type='button'; b.className=ln?'sym ext':'linkbtn'; b.setAttribute('contenteditable','false');
    if(ln){ b.dataset.go=it.dataset.insPath; b.dataset.line=ln } else b.dataset.open=it.dataset.insPath;
    b.textContent=r.toString().trim()||it.dataset.insLabel;
    r.deleteContents(); r.insertNode(b); const sp=document.createTextNode('\u00a0'); b.after(sp); r.setStartAfter(sp); r.collapse(true); s.removeAllRanges(); s.addRange(r);
    lastField.dispatchEvent(new Event('input',{bubbles:true})) },true);
  lp.addEventListener('keydown',e=>{ if(e.key==='Escape'){ e.stopPropagation(); lp.hidden=true; restoreSel() } },true);
  document.addEventListener('pointerdown',e=>{ if(!lp.hidden&&!lp.contains(e.target)&&!e.target.closest('[data-cmd="link"]')) lp.hidden=true });

  /* edits made in the code tab show up here, and the other way round */
  NoteStore.subs.add(()=>{ pubDirty=true; if(!dkBuilt) return; dkPages.querySelectorAll('.dk-blk').forEach(refreshBlock); if(!pendingSave.size) setStatus('saved') });
