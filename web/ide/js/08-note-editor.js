  /* =====================================================================
     Documentation edits: edit any note's title and text, add extra
     information, and insert links to dependencies. Saved with the page.
     Text format: `code`, **bold**, *italic*, [label](ordo:path#L12),
     [label](https://\u2026), blank line = new paragraph.
     ===================================================================== */
  const DE_COL='notes', DE_LOCAL='ordo.noteEdits';
  const noteKey=(p,k)=>'n:'+p.replace(/[^A-Za-z0-9_.~:@+-]/g,'~')+':'+k;
  const NoteStore={
    mode:'local', docs:new Map(), col:null, subs:new Set(),
    loadLocal(){ try{ const a=JSON.parse(localStorage.getItem(DE_LOCAL)||'[]'); this.docs=new Map(a.map(d=>[d.id,d])) }catch(e){ this.docs=new Map() } },
    saveLocal(){ try{ localStorage.setItem(DE_LOCAL, JSON.stringify([...this.docs.values()])) }catch(e){} },
    emit(){ this.subs.forEach(f=>{ try{f()}catch(e){console.error(e)} }) },
    get(p,k){ return this.docs.get(noteKey(p,k))||null },
    forFile(p){ return [...this.docs.values()].filter(d=>d.path===p) },
    async put(p,k,data){
      const id=noteKey(p,k), prev=this.docs.get(id);
      const doc=Object.assign({path:p,k:String(k),created:prev&&prev.created||Date.now()},data,{updated:Date.now()});
      if(this.mode==='db'){ try{ await this.col.doc(id).set(doc); return true }catch(e){ toast('Could not save the note: '+(e.message||e.code)); return false } }
      doc.id=id; this.docs.set(id,doc); this.saveLocal(); this.emit(); return true;
    },
    async drop(p,k){
      const id=noteKey(p,k);
      if(this.mode==='db'){ try{ await this.col.doc(id).delete(); return true }catch(e){ toast('Could not revert: '+(e.message||e.code)); return false } }
      this.docs.delete(id); this.saveLocal(); this.emit(); return true;
    },
    async connect(){
      this.loadLocal(); this.emit();
      let db=null; try{ db=await ordo.use('db') }catch(e){}
      if(!db) return;
      try{
        const col=db.collection(DE_COL), local=[...this.docs.values()]; let first=true;
        col.onSnapshot(snap=>{
          this.mode='db'; this.col=col;
          this.docs=new Map(snap.docs.map(s=>{ const d=s.data()||{}; d.id=s.id; return [s.id,d] }));
          if(first){ first=false;
            local.forEach(d=>{ if(!this.docs.has(d.id)){ const c=Object.assign({},d); delete c.id; col.doc(d.id).set(c).catch(()=>{}) } });
            if(local.length) try{localStorage.removeItem(DE_LOCAL)}catch(e){} }
          this.emit();
        }, ()=>{ this.mode='local'; this.loadLocal(); this.emit() });
      }catch(e){}
    }
  };

  /* ---- original HTML <-> editable text ---- */
  function htmlToText(h){
    const d=document.createElement('div'); d.innerHTML=h||'';
    const walk=n=>{ if(n.nodeType===3) return n.nodeValue.replace(/\u00a0/g,' ');
      if(n.nodeType!==1) return '';
      const t=n.nodeName.toLowerCase();
      if(n.classList&&n.classList.contains('exl')) return '';
      if(n.dataset&&n.dataset.go&&t!=='code') return '['+n.textContent.trim()+'](ordo:'+n.dataset.go+(n.dataset.line?'#L'+n.dataset.line:'')+')';
      if(n.dataset&&n.dataset.open&&t!=='code') return '['+n.textContent.trim()+'](ordo:'+n.dataset.open+')';
      if(t==='a'&&/^https?:/.test(n.getAttribute('href')||'')) return '['+n.textContent.trim()+']('+n.getAttribute('href')+')';
      const inner=[...n.childNodes].map(walk).join('');
      if(t==='code') return '`'+n.textContent+'`'; if(t==='b'||t==='strong') return inner.trim()?'**'+inner+'**':inner; if(t==='i'||t==='em') return inner.trim()?'*'+inner+'*':inner;
      if(t==='br') return '\n'; if(t==='p') return inner+'\n\n'; if(t==='div') return '\n'+inner+'\n'; return inner };
    return [...d.childNodes].map(walk).join('').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
  }
  function renderText(src, inline){
    const parts=String(src||'').replace(/\r\n?/g,'\n').split(/\n{2,}/);
    const one=s=>{
      let h=esc(s);
      const codes=[]; h=h.replace(/`([^`\n]+)`/g,(_,c)=>{ codes.push('<code>'+c+'</code>'); return '\u0000'+(codes.length-1)+'\u0000' });
      h=h.replace(/\[([^\]\n]+)\]\(ordo:([^)\s#]+)(?:#L(\d+))?\)/g,(_,l,p,ln)=>{
        return ln?'<button type="button" class="sym ext" data-go="'+p+'" data-line="'+ln+'" title="'+p+':'+ln+'">'+l+'</button>':'<button type="button" class="linkbtn" data-open="'+p+'">'+l+'</button>' });
      h=h.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g,(_,l,u)=>'<a href="'+u+'" target="_blank" rel="noopener">'+l+'</a>');
      h=h.replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g,'$1<i>$2</i>');
      h=h.replace(/\n/g,'<br>');
      return h.replace(/\u0000(\d+)\u0000/g,(_,i)=>codes[+i]);
    };
    return inline?one(parts.join(' ')):parts.map(x=>'<p>'+one(x)+'</p>').join('');
  }

  /* ---- applying edits to the rendered notes ---- */
  const origNote=(k)=>{ const f=current; if(k==='file') return {t:f.role||'', x:f.sum||''}; return notes[+k]||null };
  function matchFor(p,k){
    const d=NoteStore.get(p,k); if(!d) return null;
    if(k!=='file'&&d.origTitle){ const o=origNote(k); if(o&&stripHtml(o.t)!==d.origTitle){ d._drift=true } }
    return d;
  }
  function decorate(){
    if(!current) return; const p=current.p;
    notesEl.querySelectorAll('.note').forEach(el=>{
      if(el.classList.contains('editing')) return;
      const k=el.dataset.k, n=notes[+k], d=matchFor(p,k), nb=el.querySelector('.nb');
      const nt=nb.querySelector('.nt'); let nx=nb.querySelector('.nx'), ex=nb.querySelector('.nextra');
      nt.innerHTML=d&&d.title!=null?renderText(d.title,true):n.t;
      if(d&&d.text!=null){ if(!nx){ nx=document.createElement('span'); nx.className='nx'; nt.after(nx) } nx.innerHTML=renderText(d.text,true) }
      else if(nx) nx.innerHTML=n.x||'';
      if(nx&&!nx.innerHTML) nx.remove();
      if(d&&d.extra){ if(!ex){ ex=document.createElement('div'); ex.className='nextra'; (nb.querySelector('.nx')||nt).after(ex) } ex.innerHTML='<span class="exl">Additional information</span>'+renderText(d.extra,false) }
      else if(ex) ex.remove();
      el.classList.toggle('edited',!!d);
      let b=el.querySelector('.ned-btn'); if(!b){ b=document.createElement('button'); b.type='button'; b.className='ned-btn'; el.appendChild(b) }
      b.textContent=d?'Edit \u00b7 edited':'Edit'; b.setAttribute('aria-label','Edit the note for lines '+n.s+'\u2013'+n.e);
      if(d&&d._drift) b.title='The code note this edit was written for has changed; check it still fits.';
    });
    /* file summary */
    const d=matchFor(p,'file'), role=$('doc-role'), sum=$('doc-sum');
    role.innerHTML=d&&d.title!=null?renderText(d.title,true):(current.role||esc(p));
    sum.innerHTML=d&&d.text!=null?renderText(d.text,true):(current.sum||''); sum.hidden=!sum.innerHTML;
    let fx=$('doc-extra'); if(d&&d.extra){ fx.innerHTML='<span class="exl">Additional information</span>'+renderText(d.extra,false); fx.hidden=false } else { fx.innerHTML=''; fx.hidden=true }
    $('doc-edit').textContent=d?'Edit summary \u00b7 edited':'Edit summary';
    linkCodes($('doc-scroll'),p);
  }

  /* ---- the editor ---- */
  let edLast=null;
  function editorHtml(k,d,o){
    const title=d&&d.title!=null?d.title:htmlToText(o.t), text=d&&d.text!=null?d.text:htmlToText(o.x), extra=d&&d.extra||'';
    const tb=(f)=>'<div class="ntb" role="toolbar" aria-label="Formatting"><button type="button" data-fmt="code" data-for="'+f+'" title="Code"><code>`x`</code></button><button type="button" data-fmt="b" data-for="'+f+'" title="Bold"><b>B</b></button><button type="button" data-fmt="i" data-for="'+f+'" title="Italic"><i>I</i></button><button type="button" data-pick="'+f+'" aria-expanded="false">Link a dependency</button><button type="button" data-fmt="url" data-for="'+f+'">Web link</button></div>';
    const where=k==='file'?'File summary \u00b7 '+baseName(current.p):'Lines '+o.s+(o.e>o.s?'\u2013'+o.e:'')+' \u00b7 '+baseName(current.p);
    return '<div class="ned" data-k="'+esc(k)+'">'
      +'<div class="ned-head"><span class="ned-where" id="ned-ttl-'+esc(k)+'">'+esc(where)+'</span><button type="button" class="ned-pop" data-ed="pop" aria-label="Open the editor in a larger window">Pop out</button></div>'
      +'<div class="ned-main">'
      +'<label class="fld">Title<input type="text" data-f="title" value="'+esc(title)+'"></label>'
      +'<label class="fld">Description'+tb('text')+'<textarea data-f="text" rows="'+Math.min(10,Math.max(3,Math.ceil(text.length/60)))+'">'+esc(text)+'</textarea></label>'
      +'<label class="fld">Additional information'+tb('extra')+'<textarea data-f="extra" rows="4" placeholder="Anything worth knowing: history, gotchas, rubric references, links to related code">'+esc(extra)+'</textarea></label>'
      +'<div class="picker" hidden></div>'
      +'<p class="small">Write <code>`code`</code>, <code>**bold**</code>, <code>*italic*</code>. Links to code look like <code>[label](ordo:path#L12)</code>. Ctrl+Enter saves, Esc cancels.</p>'
      +'</div><div class="ned-side" hidden><div class="ned-sec"><span class="exl">Preview</span><div class="ned-prev"></div></div><div class="ned-sec"><span class="exl">The code it describes</span><div class="ned-code"></div></div></div>'
      +'<div class="row ned-acts"><button type="button" class="pri" data-ed="save">Save</button><button type="button" data-ed="cancel">Cancel</button>'+(d?'<button type="button" class="danger" data-ed="revert">Revert to the original</button>':'')+'</div></div>';
  }
  function openEditor(k){
    const p=current.p, o=origNote(k); if(!o) return;
    closeEditors();
    const d=NoteStore.get(p,k);
    const box=k==='file'?$('doc-top'):notesEl.querySelector('.note[data-k="'+k+'"]');
    const host=k==='file'?box:box.querySelector('.nb');
    box.classList.add('editing');
    host.insertAdjacentHTML('beforeend', editorHtml(k,d,o));
    const ed=host.querySelector('.ned'); edLast=ed.querySelector('[data-f="text"]');
    if(host.getBoundingClientRect().width<380) popOut(ed); else ed.querySelector('[data-f="title"]').focus();
  }
  function closeEditors(){ let k=null; document.querySelectorAll('.ned').forEach(ed=>{ k=ed.dataset.k; ed.remove() });
    document.querySelectorAll('.ned-ph').forEach(x=>x.remove()); document.querySelectorAll('.editing').forEach(x=>x.classList.remove('editing'));
    hideOverlay(); decorate();
    if(k!=null&&k!=='file'){ const el=notesEl.querySelector('.note[data-k="'+k+'"]'); if(el) el.scrollIntoView({block:'nearest'}) } }
  async function saveEditor(ed){
    const p=current.p, k=ed.dataset.k, o=origNote(k), g=f=>ed.querySelector('[data-f="'+f+'"]').value;
    const t=g('title').trim(), x=g('text').trim(), ex=g('extra').trim();
    const ot=htmlToText(o.t), ox=htmlToText(o.x);
    const data={title:t===ot?null:t, text:x===ox?null:x, extra:ex||'', origTitle:stripHtml(o.t), s:k==='file'?0:o.s, e:k==='file'?0:o.e};
    if(data.title==null&&data.text==null&&!data.extra){ if(NoteStore.get(p,k)) await NoteStore.drop(p,k); closeEditors(); toast('No changes from the original'); return }
    if(await NoteStore.put(p,k,data)){ closeEditors(); toast('Note saved') }
  }
  function insertAt(ta, text, selectFrom, selectTo){
    const s=ta.selectionStart, e=ta.selectionEnd;
    ta.setRangeText(text, s, e, 'end');
    if(selectFrom!=null){ ta.setSelectionRange(s+selectFrom, s+selectTo) }
    ta.focus(); ta.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function wrapSel(ta, a, b, ph){
    const s=ta.selectionStart, e=ta.selectionEnd, sel=ta.value.slice(s,e)||ph;
    ta.setRangeText(a+sel+b, s, e, 'select'); ta.setSelectionRange(s+a.length, s+a.length+sel.length); ta.focus(); ta.dispatchEvent(new Event('input',{bubbles:true}));
  }

  /* dependency picker */
  function depsFor(k){
    const p=current.p, f=current, out=[], seen=new Set();
    const add=(grp,label,path,line,hint)=>{ const key=path+'#'+line; if(seen.has(key)) return; seen.add(key); out.push({grp,label,path,line,hint}) };
    let s=1,e=f.lines; if(k!=='file'){ const n=notes[+k]; s=n.s; e=n.e }
    (edgesByFile.get(p)||[]).filter(x=>x[2]>=s&&x[2]<=e).forEach(x=>{ const t=SYMS[x[1]]; add('Calls',shortQ(t),t.p,t.s,fileLabel(t.p)) });
    (symsByFile.get(p)||[]).filter(x=>x.s>=s&&x.s<=e&&!x.q.startsWith('<')).forEach(d=>inE[d.i].forEach(x=>{ const fsym=SYMS[x[0]]; add('Called by',shortQ(fsym),fsym.p,x[2],fileLabel(fsym.p)+':'+x[2]) }));
    (symsByFile.get(p)||[]).filter(x=>x.s>=s&&x.s<=e&&!x.q.startsWith('<')).forEach(d=>add('Defined here',shortQ(d),d.p,d.s,'line '+d.s));
    f.imp.forEach(x=>add('Imports',baseName(x),x,0,x)); f.by.forEach(x=>add('Imported by',baseName(x),x,0,x));
    return out;
  }
  function searchDeps(q){
    q=q.toLowerCase(); if(!q) return [];
    const r=[];
    SYMS.forEach(s=>{ if(!s.q.startsWith('<')&&s.k!=='var'&&(s.q.toLowerCase().includes(q))) r.push({grp:'Functions and classes',label:shortQ(s),path:s.p,line:s.s,hint:fileLabel(s.p)}) });
    FILES.forEach(f=>{ if(f.p.toLowerCase().includes(q)) r.push({grp:'Files',label:baseName(f.p),path:f.p,line:0,hint:f.p}) });
    return r.slice(0,40);
  }
  function pickerList(items){
    if(!items.length) return '<p class="small">Nothing matches.</p>';
    const g={}; items.forEach(x=>(g[x.grp]=g[x.grp]||[]).push(x));
    return Object.keys(g).map(k=>'<div class="pkg"><span class="pkl">'+esc(k)+'</span>'+g[k].map(x=>'<button type="button" class="pki" data-ins-path="'+esc(x.path)+'" data-ins-line="'+x.line+'" data-ins-label="'+esc(x.label)+'"><span>'+esc(x.label)+'</span><span class="f">'+esc(x.hint)+'</span></button>').join('')+'</div>').join('');
  }
  function openPicker(ed, field, btn){
    const pk=ed.querySelector('.picker');
    if(!pk.hidden&&pk.dataset.for===field){ pk.hidden=true; btn.setAttribute('aria-expanded','false'); return }
    ed.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-expanded','false')); btn.setAttribute('aria-expanded','true');
    pk.dataset.for=field; pk.hidden=false;
    edLast=ed.querySelector('[data-f="'+field+'"]');
    btn.closest('.fld').after(pk);
    pk.innerHTML='<input type="search" class="pks" placeholder="Search every function, class and file" aria-label="Search dependencies"><div class="pkr">'+pickerList(depsFor(ed.dataset.k))+'</div>';
    pk.querySelector('.pks').focus();
  }
  document.addEventListener('input',e=>{ if(e.target.classList&&e.target.classList.contains('pks')){ const pk=e.target.closest('.picker'), q=e.target.value.trim(); pk.querySelector('.pkr').innerHTML=pickerList(q?searchDeps(q):depsFor(pk.closest('.ned').dataset.k)) } });

  /* events (notes column and file summary) */
  function edClick(e){
    const eb=e.target.closest('.ned-btn'); if(eb){ e.stopPropagation(); openEditor(eb.closest('.note').dataset.k); return true }
    const ed=e.target.closest('.ned'); if(!ed) return false;
    e.stopPropagation();
    const fmt=e.target.closest('[data-fmt]'), pick=e.target.closest('[data-pick]'), ins=e.target.closest('[data-ins-path]'), act=e.target.closest('[data-ed]');
    if(fmt){ const ta=ed.querySelector('[data-f="'+fmt.dataset.for+'"]'); const m=fmt.dataset.fmt;
      if(m==='code') wrapSel(ta,'`','`','name'); else if(m==='b') wrapSel(ta,'**','**','text'); else if(m==='i') wrapSel(ta,'*','*','text');
      else if(m==='url'){ const s=ta.selectionStart,sel=ta.value.slice(s,ta.selectionEnd)||'label'; insertAt(ta,'['+sel+'](https://)',sel.length+3,sel.length+11) } }
    else if(pick) openPicker(ed,pick.dataset.pick,pick);
    else if(ins){ const ta=edLast&&ed.contains(edLast)?edLast:ed.querySelector('[data-f="text"]'); const ln=+ins.dataset.insLine;
      insertAt(ta,'['+ins.dataset.insLabel+'](ordo:'+ins.dataset.insPath+(ln?'#L'+ln:'')+')'); const pk=ed.querySelector('.picker'); pk.hidden=true; ed.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-expanded','false')) }
    else if(act){ const a=act.dataset.ed;
      if(a==='pop'){ ed.classList.contains('popped')?dock(ed):popOut(ed); return true }
      if(a==='save') saveEditor(ed); else if(a==='cancel') closeEditors();
      else if(a==='revert'){ if(act.dataset.sure!=='1'){ act.dataset.sure='1'; act.textContent='Confirm: discard my edits'; setTimeout(()=>{act.dataset.sure='';act.textContent='Revert to the original'},3000); return true }
        NoteStore.drop(current.p,ed.dataset.k).then(ok=>{ if(ok){ closeEditors(); toast('Reverted to the original note') } }) } }
    return true;
  }
  notesEl.addEventListener('click',e=>{ edClick(e) },true);
  $('doc-top').addEventListener('click',e=>{ if(e.target.closest('#doc-edit')){ openEditor('file'); return } edClick(e) },true);
  document.addEventListener('focusin',e=>{ if(e.target.matches&&e.target.matches('.ned textarea')) edLast=e.target });
  document.addEventListener('keydown',e=>{
    const ed=e.target.closest&&e.target.closest('.ned'); if(!ed) return;
    e.stopPropagation();
    if(e.key==='Escape'){ e.preventDefault(); const pk=ed.querySelector('.picker'); if(!pk.hidden){ pk.hidden=true; return } if(ed.classList.contains('popped')){ dock(ed); return } closeEditors() }
    else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){ e.preventDefault(); saveEditor(ed) }
  },true);

  const DocEdits={ onFile(){ decorate() }, isEditing(){ return !!document.querySelector('.ned') },
    textFor(k){ const p=current.p, d=NoteStore.get(p,k), o=origNote(k); if(!o) return '';
      const t=d&&d.title!=null?d.title:stripHtml(o.t), x=d&&d.text!=null?d.text:stripHtml(o.x);
      return stripHtml(renderText(t,true))+(x?' \u2014 '+stripHtml(renderText(x,true)):'')+(d&&d.extra?' Additional information: '+stripHtml(renderText(d.extra,true)):'') } };
  NoteStore.subs.add(()=>{ if(current&&!DocEdits.isEditing()) decorate(); const n=NoteStore.docs.size; $('notes-edited').textContent=n?n+' note'+(n===1?'':'s')+' edited':'' });
  /* ---- pop-out window ---- */
  const ovl=$('ned-overlay'), slot=$('ned-slot');
  let lastFocus=null;
  function codeExcerpt(k){
    const L=linesOf(current.p); let s=1,e=L.length; if(k!=='file'){ const n=notes[+k]; s=n.s; e=n.e }
    const sl=L.slice(s-1,e), text=sl.join('\n');
    let html; try{ html=window.hljs?hljs.highlight(text,{language:hljs.getLanguage(current.lang)?current.lang:'plaintext',ignoreIllegals:true}).value:esc(text) }catch(_){ html=esc(text) }
    if(k==='file'&&sl.length>60) return '<p class="small">'+L.length+' lines; open the file to read it all.</p>';
    return '<div class="ned-src"><pre class="gut" aria-hidden="true">'+sl.map((_,i)=>s+i).join('\n')+'</pre><pre class="src"><code>'+html+'</code></pre></div>';
  }
  function updatePreview(ed){
    if(!ed.classList.contains('popped')) return;
    const g=f=>ed.querySelector('[data-f="'+f+'"]').value, x=g('text'), ex=g('extra');
    ed.querySelector('.ned-prev').innerHTML='<div class="nt">'+renderText(g('title'),true)+'</div>'+(x?'<div class="nx">'+renderText(x,true)+'</div>':'')
      +(ex?'<div class="nextra"><span class="exl">Additional information</span>'+renderText(ex,false)+'</div>':'');
    linkCodes(ed.querySelector('.ned-prev'),current.p);
  }
  function popOut(ed){
    lastFocus=document.activeElement;
    const ph=document.createElement('div'); ph.className='ned-ph';
    ph.innerHTML='<span>Editing in the larger window.</span><button type="button" class="mini" data-dock="1">Bring it back here</button>';
    ed.before(ph); slot.appendChild(ed);
    ed.classList.add('popped'); ed.querySelector('.ned-pop').textContent='Dock'; ed.querySelector('.ned-pop').setAttribute('aria-label','Return the editor to the note');
    ed.querySelector('.ned-side').hidden=false; ed.querySelector('.ned-code').innerHTML=codeExcerpt(ed.dataset.k); updatePreview(ed);
    ed.querySelectorAll('textarea').forEach(t=>{ t.rows=Math.max(t.rows,t.dataset.f==='extra'?8:7) });
    $('ned-panel').setAttribute('aria-labelledby',ed.querySelector('.ned-where').id);
    ovl.hidden=false; document.documentElement.classList.add('ned-lock');
    requestAnimationFrame(()=>ovl.classList.add('in'));
    ed.querySelector('[data-f="title"]').focus();
  }
  function dock(ed){
    const ph=document.querySelector('.ned-ph');
    ed.classList.remove('popped'); ed.querySelector('.ned-side').hidden=true;
    ed.querySelector('.ned-pop').textContent='Pop out'; ed.querySelector('.ned-pop').setAttribute('aria-label','Open the editor in a larger window');
    if(ph){ ph.replaceWith(ed) }
    hideOverlay();
    ed.scrollIntoView({block:'nearest'}); ed.querySelector('[data-f="title"]').focus();
  }
  function hideOverlay(){ if(ovl.hidden) return; ovl.classList.remove('in'); ovl.hidden=true; document.documentElement.classList.remove('ned-lock');
    if(lastFocus&&document.contains(lastFocus)) try{ lastFocus.focus({preventScroll:true}) }catch(_){} }
  ovl.addEventListener('click',e=>{ if(e.target===ovl){ const ed=slot.querySelector('.ned'); if(ed) dock(ed); return } edClick(e) },true);
  document.addEventListener('click',e=>{ const b=e.target.closest('[data-dock]'); if(b){ const ed=slot.querySelector('.ned'); if(ed) dock(ed) } });
  document.addEventListener('input',e=>{ const ed=e.target.closest&&e.target.closest('.ned.popped'); if(ed&&e.target.matches('[data-f]')) updatePreview(ed) });
  /* keep keyboard focus inside the window while it is open */
  ovl.addEventListener('keydown',e=>{ if(e.key!=='Tab') return;
    const f=[...ovl.querySelectorAll('button,input,textarea,select,a[href]')].filter(x=>!x.disabled&&x.offsetParent!==null); if(!f.length) return;
    if(e.shiftKey&&document.activeElement===f[0]){ e.preventDefault(); f[f.length-1].focus() } else if(!e.shiftKey&&document.activeElement===f[f.length-1]){ e.preventDefault(); f[0].focus() } });

  NoteStore.connect();
