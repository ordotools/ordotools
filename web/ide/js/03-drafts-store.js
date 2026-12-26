  /* =====================================================================
     Drafts: suggestions (yours + Claude's), prompt composer, draft view,
     and the pre-push check (Pyodide in a worker).
     ===================================================================== */
  const REPO = 'github.com/ordotools/ordotools';
  const $ = id => document.getElementById(id);
  const stripHtml = h => { const d=document.createElement('div'); d.innerHTML=h||''; return d.textContent.replace(/\s+/g,' ').trim() };
  const splitLines = s => { const a=String(s).replace(/\r\n?/g,'\n').split('\n'); if(a.length>1&&a[a.length-1]==='') a.pop(); return a };
  const origLines = new Map();
  const linesOf = p => { if(!origLines.has(p)) origLines.set(p, BY.has(p)?splitLines(BY.get(p).code):[]); return origLines.get(p) };
  const toast = (msg) => { const t=$('toast'); t.textContent=msg; t.hidden=false; clearTimeout(toast.t); toast.t=setTimeout(()=>t.hidden=true,2600) };
  async function copyText(text, label){
    try{ await navigator.clipboard.writeText(text); if(window.Feedback) Feedback.done(); toast((label||'Copied')+' to the clipboard'); return true }
    catch(e){ const ta=$('copy-fallback'); ta.value=text; ta.hidden=false; ta.focus(); ta.select(); toast('Press Ctrl+C or \u2318C to copy the selected text'); return false }
  }

  /* ---------- storage: the shared database (web/server/server.py), else this browser ---------- */
  const Store = {
    mode:'local', docs:new Map(), subs:new Set(), col:null,
    loadLocal(){ try{ const a=JSON.parse(localStorage.getItem('ordo.suggestions')||'[]'); this.docs=new Map(a.map(d=>[d.id,d])) }catch(e){ this.docs=new Map() } },
    saveLocal(){ try{ localStorage.setItem('ordo.suggestions', JSON.stringify([...this.docs.values()])) }catch(e){} },
    emit(){ this.subs.forEach(f=>{ try{f()}catch(e){console.error(e)} }) },
    all(){ return [...this.docs.values()] },
    forFile(p){ return this.all().filter(d=>d.path===p).sort((a,b)=>(a.start||0)-(b.start||0)||(a.created||0)-(b.created||0)) },
    async add(d){
      d=Object.assign({status:'open',created:Date.now(),updated:Date.now()},d);
      if(this.mode==='db'){ try{ await this.col.add(d); return }catch(e){ toast('Could not save to the shared drafts: '+(e.message||e.code)); return } }
      d.id='l'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); this.docs.set(d.id,d); this.saveLocal(); this.emit();
    },
    async update(id,patch){
      patch=Object.assign({updated:Date.now()},patch);
      if(this.mode==='db'){ try{ await this.col.doc(id).update(patch); return }catch(e){ toast('Could not update: '+(e.message||e.code)); return } }
      const d=this.docs.get(id); if(!d) return; Object.assign(d,patch); this.saveLocal(); this.emit();
    },
    async remove(id){
      if(this.mode==='db'){ try{ await this.col.doc(id).delete(); return }catch(e){ toast('Could not delete: '+(e.message||e.code)); return } }
      this.docs.delete(id); this.saveLocal(); this.emit();
    },
    async connect(){
      this.loadLocal(); this.emit();
      let db=null;
      try{ db = await ordo.use('db') }catch(e){ db=null }
      if(!db){ setStoreNote(); return }
      try{
        const col=db.collection('suggestions');
        const local=this.all();
        let first=true;
        col.onSnapshot(snap=>{
          this.mode='db'; this.col=col;
          this.docs=new Map(snap.docs.map(s=>{ const d=s.data()||{}; d.id=s.id; return [s.id,d] }));
          if(first){ first=false;
            if(local.length){ local.forEach(d=>{ const c=Object.assign({},d); delete c.id; col.add(c).catch(()=>{}) }); try{localStorage.removeItem('ordo.suggestions')}catch(e){} }
          }
          setStoreNote(); this.emit();
        }, err=>{ this.mode='local'; this.loadLocal(); setStoreNote(err); this.emit() });
      }catch(e){ setStoreNote(e) }
    }
  };
  function setStoreNote(err){
    const el=$('store-note'); if(!el) return;
    if(Store.mode==='db'&&Store.where===undefined){ Store.where=null; ordo.mode().then(m=>{ Store.where=m; setStoreNote(err) }); }
    el.textContent = Store.mode==='db'
      ? (Store.where==='local'?'Saved in this browser (all its tabs). Start web/server/server.py to share suggestions with other editors.':'Saved on the server, shared with everyone who opens this page.')
      : 'Saved in this browser only'+(err?' (shared storage unavailable: '+(err.message||err.code||err)+')':'')+'. Copy suggestions out before clearing site data.';
  }
