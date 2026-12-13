  /* ---------- watermark emblem: uploaded once, kept with the page, printed faintly on every page ---------- */
  const WM_DEFAULT={url:'brand/rci-emblem.png',name:'Emblem of the Roman Catholic Institute',size:'small',builtin:true};
  let WM=WM_DEFAULT, wmDoc=null, wmVer=null, assetsCap=null, wmImgCache=null;
  const wmFrom=d=>!d?WM_DEFAULT:d.none?null:(d.url?d:WM_DEFAULT);
  const wmPop=$('dk-wmpop'), wmBtn=$('dk-wm-btn');
  function wmApply(){
    wmImgCache=null; pubDirty=true;
    if(WM&&WM.url) panD.style.setProperty('--wm-url','url("'+new URL(WM.url,document.baseURI).href.replace(/"/g,'')+'")');   /* absolute: a var() url resolves against the stylesheet that uses it (css/) */ else panD.style.removeProperty('--wm-url');
    panD.classList.toggle('has-wm',!!(WM&&WM.url)); wmBtn.classList.toggle('on',!!(WM&&WM.url));
    if(!wmPop.hidden) wmRender();
  }
  function wmRender(){
    wmPop.innerHTML='<div class="wmh"><b>Watermark emblem</b><button type="button" class="dk-iconbtn" data-wm="close" aria-label="Close">\u00d7</button></div>'
      +(WM&&WM.url?'<div class="wmprev"><img src="'+esc(WM.url)+'" alt="Current watermark emblem"><span>'+esc(WM.name||'Emblem')+'</span></div><p class="small">Printed faintly at the centre of every page after the title page, and shown on the document here.</p>':'<p class="small">No watermark. '+(assetsCap||!wmDoc?'Add an image, or restore the emblem of the Roman Catholic Institute.':'Restore the emblem of the Roman Catholic Institute.')+'</p>')
      +'<label class="fld">Size<select id="dk-wm-size"><option value="small"'+(WM&&WM.size==='medium'?'':' selected')+'>Small</option><option value="medium"'+(WM&&WM.size==='medium'?' selected':'')+'>Medium</option></select></label>'
      +'<div class="row"><label class="btn wmup">'+(WM&&WM.url?'Replace emblem':'Add emblem')+'<input type="file" id="dk-wm-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label>'+(WM&&WM.url?'<button type="button" class="btn danger" data-wm="remove">Remove</button>':'<button type="button" class="btn" data-wm="restore">Restore the RCI emblem</button>')+(WM&&!WM.builtin?'<button type="button" class="btn" data-wm="restore">Use the RCI emblem</button>':'')+'</div>'
      +'<p class="small" id="dk-wm-msg"></p>';
  }
  wmBtn.addEventListener('click',()=>{ wmPop.hidden=!wmPop.hidden; if(!wmPop.hidden) wmRender() });
  async function wmSave(data){
    const stored=data===null?{none:true,updated:Date.now()}:data;
    if(wmDoc){ try{ if(stored==='default') await wmDoc.delete(); else await wmDoc.set(stored); return true }catch(e){ const m=$('dk-wm-msg'); if(m) m.textContent='Could not save: '+(e.message||e.code); return false } }
    try{ if(stored==='default') localStorage.removeItem('ordo.wm'); else if(!stored.url||stored.url.length<1500000) localStorage.setItem('ordo.wm',JSON.stringify(stored)) }catch(_){}
    WM=stored==='default'?WM_DEFAULT:wmFrom(stored); wmApply(); return true;
  }
  wmPop.addEventListener('change',async e=>{
    if(e.target.id==='dk-wm-size'){ if(WM){ const d=Object.assign({},WM,{size:e.target.value,updated:Date.now()}); delete d.builtin; await wmSave(d) } return }
    if(e.target.id!=='dk-wm-file'||!e.target.files[0]) return;
    const f=e.target.files[0], msg=$('dk-wm-msg'); msg.textContent='Adding the emblem\u2026';
    try{
      let data;
      if(assetsCap){ const r=await assetsCap.upload(f); data={asset_id:r.id,url:'/_blob/'+r.id,name:f.name,size:($('dk-wm-size')||{}).value||'small',updated:Date.now()} }
      else { const url=await new Promise((res,rej)=>{ const fr=new FileReader(); fr.onload=()=>res(fr.result); fr.onerror=()=>rej(fr.error); fr.readAsDataURL(f) }); data={url,name:f.name,size:($('dk-wm-size')||{}).value||'small',updated:Date.now(),local:true} }
      if(await wmSave(data)) msg.textContent='Added. It will appear on the next PDF.';
    }catch(err){ msg.textContent='Could not add the emblem: '+((err&&(err.message||err.code))||err) }
  });
  wmPop.addEventListener('click',async e=>{ const a=e.target.closest('[data-wm]'); if(!a) return;
    if(a.dataset.wm==='close'){ wmPop.hidden=true; return }
    if(a.dataset.wm==='remove'){ if(a.dataset.sure!=='1'){ a.dataset.sure='1'; a.textContent='Confirm remove'; return }
      const old=WM; if(await wmSave(null)&&old&&old.asset_id&&assetsCap){ try{ await assetsCap.delete(old.asset_id) }catch(_){} } return }
    if(a.dataset.wm==='restore'){ await wmSave('default') }
  });
  document.addEventListener('pointerdown',e=>{ if(!wmPop.hidden&&!wmPop.contains(e.target)&&!wmBtn.contains(e.target)) wmPop.hidden=true });
  (async()=>{
    try{ assetsCap=await ordo.use('assets') }catch(_){ assetsCap=null }
    let db=null; try{ db=await ordo.use('db') }catch(_){}
    if(db){ wmDoc=db.doc('settings/watermark'); wmDoc.onSnapshot(s=>{ WM=wmFrom(s.exists?s.data():null); wmApply() },()=>{}) }
    else { try{ WM=wmFrom(JSON.parse(localStorage.getItem('ordo.wm')||'null')) }catch(_){ WM=WM_DEFAULT } wmApply() }
  })();
  function wmImage(){
    if(!WM||!WM.url) return Promise.resolve(null);
    if(wmImgCache) return wmImgCache;
    wmImgCache=new Promise(res=>{ const img=new Image(); img.onload=()=>{ try{ const s=Math.min(1,900/Math.max(img.naturalWidth||900,img.naturalHeight||900)); const w=Math.max(1,Math.round((img.naturalWidth||600)*s)), h=Math.max(1,Math.round((img.naturalHeight||600)*s)); const cv=document.createElement('canvas'); cv.width=w; cv.height=h; cv.getContext('2d').drawImage(img,0,0,w,h); res({data:cv.toDataURL('image/png'),w,h}) }catch(_){ res(null) } }; img.onerror=()=>res(null); img.src=WM.url });
    return wmImgCache;
  }
  const dlBtn=$('dk-dl'), dlLbl=$('dk-dl-l'), dlBar=$('dk-dl-bar');
  let dlBusy=false, dlCap;
  (async()=>{ try{ dlCap=await ordo.use('downloads') }catch(_){ dlCap=null } if(!dlCap){ dlBtn.title='Downloads aren\u2019t available in this view. Use a browser that allows downloads.' } })();
  dlBtn.addEventListener('click',async()=>{
    if(dlBusy) return;
    if(dkView==='pub'&&pubBlob&&!pubDirty){ dlBusy=true; try{ const cap=dlCap||await ordo.use('downloads'); if(!cap) throw {code:'unavailable'}; await cap.save({filename:'ordotools-documentation.pdf',data:pubBlob}); toast('PDF saved') }catch(e){ const c=e&&e.code; toast(c==='declined'?'Download cancelled':c==='unavailable'||c==='not_granted'?'Downloads aren\u2019t available in this view':'Could not save the PDF: '+((e&&e.message)||c||e)) }finally{ dlBusy=false } return }
    if(dlCap===null){ toast('Downloads aren\u2019t available in this view. Use a browser that allows downloads.'); return }
    dlBusy=true; dlBtn.classList.add('busy'); dlBtn.setAttribute('aria-busy','true');
    const prog=n=>{ dlBar.style.width=n+'%'; dlLbl.textContent='Preparing PDF \u00b7 '+n+'%' };
    try{
      prog(2);
      for(const el of pendingSave.keys()) { clearTimeout(pendingSave.get(el)); await saveBlock(el) }
      const {blob,pages}=await makePdf(prog);
      dlLbl.textContent='Saving\u2026';
      const cap=dlCap||await ordo.use('downloads');
      if(!cap) throw {code:'unavailable'};
      await cap.save({filename:'ordotools-documentation.pdf',data:blob});
      toast('PDF saved ('+pages+' pages)');
    }catch(e){
      const c=e&&e.code;
      toast(c==='declined'?'Download cancelled':c==='rate_limited'?'A save prompt is already open':c==='unavailable'||c==='not_granted'?'Downloads aren\u2019t available in this view':'Could not make the PDF: '+((e&&e.message)||c||e));
    }finally{
      dlBusy=false; dlBtn.classList.remove('busy'); dlBtn.removeAttribute('aria-busy'); dlLbl.textContent='Download PDF'; dlBar.style.width='0';
    }
  });
  window.__ordoMakePdf=makePdf;
