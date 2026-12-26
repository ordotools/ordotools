  /* ---------- the file list beside the code: every file by folder, with a filter ---------- */
  (()=>{
    const nav=$('cv-files'), list=$('fl-list'), q=$('fl-q'), tg=$('tg-files');
    const small=matchMedia('(max-width:900px)');
    let shown=store.get('ordo.files')!=='0'&&!small.matches;
    // samples of whole years are 64 files of the same kind: folded until asked for
    const folded=d=>/^tests\/sample_years/.test(d);
    list.innerHTML=Object.keys(groups).sort().map(d=>'<details class="fl-dir"'+(folded(d)?'':' open')+'><summary>'+esc(d)+' <span class="n">'+groups[d].length+'</span></summary>'
      +groups[d].map(f=>'<button type="button" class="fl-f" data-p="'+esc(f.p)+'" title="'+esc(f.p)+(f.upd?' (changed in the last sync)':'')+'"><span class="nm">'+esc(baseName(f.p))+'</span>'+(f.upd?'<span class="ch">changed</span>':'')+'</button>').join('')+'</details>').join('')
      +'<p class="fl-none" hidden>No file has that name.</p>';
    const dirs=[...list.querySelectorAll('.fl-dir')], files=[...list.querySelectorAll('.fl-f')], none=list.querySelector('.fl-none');
    const paintShown=()=>{ nav.hidden=!shown; tg.setAttribute('aria-pressed',String(shown)); $('cv-work').classList.toggle('with-files',shown); if(!panC.hidden) sizeSplit() };
    paintFiles=()=>{
      const p=activeIdx>=0&&tabs[activeIdx]?tabs[activeIdx].p:'';
      files.forEach(b=>{ const on=b.dataset.p===p; if(on===b.hasAttribute('aria-current')) return;
        if(!on){ b.removeAttribute('aria-current'); return }
        b.setAttribute('aria-current','true'); b.parentElement.open=true;
        // bring it into view inside the list only; scrollIntoView would also move the page
        const r=b.getBoundingClientRect(), l=list.getBoundingClientRect(); if(r.top<l.top||r.bottom>l.bottom) list.scrollTop+=r.top-l.top-l.height/3 });
    };
    q.addEventListener('input',()=>{
      const s=q.value.trim().toLowerCase(); let any=false;
      files.forEach(b=>{ b.hidden=!!s&&!b.dataset.p.toLowerCase().includes(s); any=any||!b.hidden });
      dirs.forEach(d=>{ const hit=[...d.querySelectorAll('.fl-f')].some(b=>!b.hidden); d.hidden=!hit; if(s) d.open=hit; else d.open=!folded(d.querySelector('.fl-f').dataset.p)||!!d.querySelector('[aria-current]') });
      none.hidden=any;
    });
    // Enter opens the first match; the arrows walk the files
    nav.addEventListener('keydown',e=>{
      const vis=files.filter(b=>!b.hidden&&b.parentElement.open), i=vis.indexOf(document.activeElement);
      if(e.key==='Enter'&&e.target===q&&vis[0]){ e.preventDefault(); openFile(vis[0].dataset.p) }
      else if(e.key==='ArrowDown'&&(e.target===q||i>=0)){ e.preventDefault(); (vis[i+1]||vis[i]||q).focus() }
      else if(e.key==='ArrowUp'&&i>=0){ e.preventDefault(); (vis[i-1]||q).focus() }
    });
    list.addEventListener('click',e=>{ const b=e.target.closest('.fl-f'); if(!b) return; openFile(b.dataset.p); if(small.matches){ shown=false; paintShown() } });
    tg.addEventListener('click',()=>{ shown=!shown; if(!small.matches) store.set('ordo.files',shown?'1':'0'); paintShown(); paintFiles() });
    hint.addEventListener('click',()=>{ shown=true; openFile(BY.has('ordotools/tools/main.py')?'ordotools/tools/main.py':FILES[0].p); paintShown(); paintFiles(); q.focus({preventScroll:true}) });
    small.addEventListener('change',()=>{ shown=!small.matches&&store.get('ordo.files')!=='0'; paintShown() });
    paintShown(); paintFiles();
  })();

  /* the underline of the chosen tab slides over from the last one */
  if(window.Feedback){ Feedback.ink($('tabstrip')); document.querySelectorAll('.ck-subtabs').forEach(Feedback.ink) }
