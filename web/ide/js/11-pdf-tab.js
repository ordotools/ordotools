  /* ---------- PDF tab: preview + download of the compiled documentation ---------- */
  const tabP=$('tab-pdf');
  const pdf={info:null,doc:null,buf:null,loading:false,sc:1,gen:0,boxes:[],obs:null,w:0};
  const PDF_URL='ordotools-architecture.pdf.b64.txt', PDF_INFO='pdf-info.json';
  const pe={title:$('pdf-title'),meta:$('pdf-meta'),status:$('pdf-status'),pages:$('pdf-pages'),outline:$('pdf-outline'),dl:$('pdf-dl'),zoom:$('pdf-zoom'),go:$('pdf-goto'),count:$('pdf-count'),stale:$('pdf-stale')};
  const fmtBytes=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
  function pdfStatus(t,bad){ pe.status.textContent=t||''; pe.status.hidden=!t; pe.status.className=bad?'bad':'' }
  function showPdf(){
    if(activeIdx>=0) saveScroll(); else if(activeIdx===-1) overviewY=window.scrollY;
    activeIdx=-4; panO.hidden=true; panC.hidden=true; $('panel-check').hidden=true; $('panel-ref').hidden=true; panP.hidden=false; renderTabs(); window.scrollTo(0,0);
    /* the published PDF loads when its view is shown (see the PDF tab layout below) */
  }
  tabP.addEventListener('click',showPdf);
  function pdfHead(){
    const i=pdf.info, m=DATA.meta||{};
    pe.title.textContent=i.title;
    const bits=[['Version','v'+i.version],['Snapshot',i.snapshot],['Commit',i.short],['Pages',i.pages],['Size',fmtBytes(i.bytes)],['Generated',i.generated]];
    pe.meta.innerHTML=bits.map(b=>'<span>'+esc(b[0])+' <b>'+esc(b[1])+'</b></span>').join('');
    if(m.commit && i.commit && m.commit!==i.commit){ pe.stale.hidden=false; pe.stale.textContent='This PDF was built from commit '+i.short+', but the page data is at '+String(m.commit).slice(0,7)+'. A newer PDF is on its way with the next sync.' }
    else pe.stale.hidden=true;
  }
  async function pdfLoad(){
    if(pdf.doc||pdf.loading) return;
    pdf.loading=true; pdfStatus('Loading the PDF\u2026');
    try{
      const ir=await fetch(PDF_INFO,{cache:'no-cache'}); if(!ir.ok) throw new Error('pdf-info.json '+ir.status);
      pdf.info=await ir.json(); pdfHead();
      const r=await fetch(PDF_URL,{cache:'no-cache'}); if(!r.ok) throw new Error('PDF '+r.status);
      const b=atob((await r.text()).replace(/\s+/g,'')),u=new Uint8Array(b.length); for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i); pdf.buf=u.buffer;
      pe.dl.disabled=false;
    }catch(e){ pdf.loading=false; pdfStatus('The PDF could not be loaded ('+(e&&e.message||e)+'). Try again in a moment.',true); return }
    try{
      if(!window.pdfjsLib) throw new Error('viewer library blocked');
      pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      pdf.doc=await pdfjsLib.getDocument({data:new Uint8Array(pdf.buf.slice(0))}).promise;
      pdfStatus('');
      await pdfLayout(); pdfOutline();
    }catch(e){ pdfStatus('The in-page preview is not available here ('+(e&&e.message||e)+'). Download or open the PDF instead.',true) }
    pdf.loading=false;
  }
  async function pdfLayout(){
    if(!pdf.doc) return;
    const gen=++pdf.gen; if(pdf.obs) pdf.obs.disconnect();
    const p1=await pdf.doc.getPage(1), v1=p1.getViewport({scale:1});
    const avail=Math.max(280,pe.pages.clientWidth||pe.pages.parentElement.clientWidth||800);
    const z=pe.zoom.value; pdf.sc=z==='fit'?Math.min(avail/v1.width,1.8):parseFloat(z)*96/72;
    pdf.w=avail;
    pe.pages.replaceChildren();
    pdf.boxes=[];
    const n=pdf.doc.numPages; pe.count.textContent='of '+n; pe.go.max=n;
    for(let i=0;i<n;i++){
      const b=document.createElement('div'); b.className='pdf-pg'; b.dataset.i=i;
      b.style.width=Math.floor(v1.width*pdf.sc)+'px'; b.style.height=Math.floor(v1.height*pdf.sc)+'px';
      b.innerHTML='<span class="ph">Page '+(i+1)+'</span>';
      pe.pages.appendChild(b); pdf.boxes.push(b);
    }
    pdf.obs=new IntersectionObserver(es=>{ es.forEach(en=>{ if(en.isIntersecting){ pdf.obs.unobserve(en.target); pdfRenderPage(+en.target.dataset.i,gen) } }) },{rootMargin:'900px 0px'});
    pdf.boxes.forEach(b=>pdf.obs.observe(b));
  }
  async function pdfRenderPage(i,gen){
    try{
      const page=await pdf.doc.getPage(i+1); if(gen!==pdf.gen) return;
      const vp=page.getViewport({scale:pdf.sc}), dpr=Math.min(window.devicePixelRatio||1,2);
      const cv=document.createElement('canvas'); cv.width=Math.floor(vp.width*dpr); cv.height=Math.floor(vp.height*dpr);
      cv.style.width=Math.floor(vp.width)+'px'; cv.style.height=Math.floor(vp.height)+'px';
      await page.render({canvasContext:cv.getContext('2d'),canvas:cv,viewport:vp,transform:dpr!==1?[dpr,0,0,dpr,0,0]:null}).promise;
      if(gen!==pdf.gen) return;
      const box=pdf.boxes[i]; box.replaceChildren(cv);
      const anns=await page.getAnnotations({intent:'display'});
      for(const a of anns){
        if(a.subtype!=='Link'||!a.rect) continue;
        const t=vp.transform, X=(x,y)=>t[0]*x+t[2]*y+t[4], Y=(x,y)=>t[1]*x+t[3]*y+t[5], q=a.rect, xs=[X(q[0],q[1]),X(q[2],q[3])], ys=[Y(q[0],q[1]),Y(q[2],q[3])], r=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
        const l=document.createElement('a'); l.className='pdf-link';
        l.style.left=r[0]+'px'; l.style.top=r[1]+'px'; l.style.width=(r[2]-r[0])+'px'; l.style.height=(r[3]-r[1])+'px';
        if(a.url){ l.href=a.url; l.target='_blank'; l.rel='noopener' }
        else if(a.dest){ l.href='#'; l.addEventListener('click',ev=>{ ev.preventDefault(); pdfGoDest(a.dest) }) }
        else continue;
        box.appendChild(l);
      }
    }catch(e){ console.warn('pdf page',i+1,e); if(gen===pdf.gen&&pdf.boxes[i]) pdf.boxes[i].firstChild.textContent='Page '+(i+1)+' could not be drawn' }
  }
  async function pdfGoDest(d){
    try{
      const arr=typeof d==='string'?await pdf.doc.getDestination(d):d; if(!arr) return;
      const ref=arr[0]; const idx=(ref&&typeof ref==='object')?await pdf.doc.getPageIndex(ref):ref;
      pdfGoPage(idx+1);
    }catch(e){}
  }
  function pdfGoPage(n){ const b=pdf.boxes[Math.min(Math.max(1,n),pdf.boxes.length)-1]; if(b) b.scrollIntoView({block:'start',behavior:reduced?'auto':'smooth'}) }
  async function pdfOutline(){
    try{
      const ol=await pdf.doc.getOutline(); if(!ol||!ol.length) return;
      const build=items=>{ const ul=document.createElement('ul'); items.forEach(it=>{ const li=document.createElement('li'); const b=document.createElement('button'); b.type='button'; b.textContent=it.title; b.addEventListener('click',()=>pdfGoDest(it.dest)); li.appendChild(b); if(it.items&&it.items.length) li.appendChild(build(it.items)); ul.appendChild(li) }); return ul };
      pe.outline.replaceChildren(build(ol)); pe.outline.hidden=false;
    }catch(e){}
  }
  pe.zoom.addEventListener('change',()=>pdfLayout());
  pe.go.addEventListener('change',()=>pdfGoPage(parseInt(pe.go.value,10)||1));
  let _rz=0; window.addEventListener('resize',()=>{ if(panP.hidden||!pdf.doc||pe.zoom.value!=='fit') return; clearTimeout(_rz); _rz=setTimeout(()=>{ if(Math.abs((pe.pages.clientWidth||0)-pdf.w)>40) pdfLayout() },250) });
  let _sc=0; document.getElementById('dk-scroll').addEventListener('scroll',()=>{ if(panP.hidden||!pdf.boxes.length||_sc) return; _sc=requestAnimationFrame(()=>{ _sc=0; let cur=1; for(let i=0;i<pdf.boxes.length;i++){ if(pdf.boxes[i].getBoundingClientRect().bottom>140){ cur=i+1; break } } if(document.activeElement!==pe.go) pe.go.value=cur }) },{passive:true});
  pe.dl.addEventListener('click',async()=>{
    if(!pdf.buf||!pdf.info) return;
    let dls=null; try{ dls=await ordo.use('downloads') }catch(e){}
    if(!dls){ pdfStatus('Saving files is not available in this view. Use \u201cOpen in new tab\u201d and save from the browser\u2019s PDF viewer.',true); return }
    try{ await dls.save({filename:pdf.info.filename,data:new Blob([pdf.buf.slice(0)],{type:'application/pdf'})}); pdfStatus('Saved '+pdf.info.filename+'.') }
    catch(e){ if(e&&e.code==='declined') pdfStatus(''); else pdfStatus('Could not save the file ('+(e&&(e.message||e.code)||'error')+').',true) }
  });
