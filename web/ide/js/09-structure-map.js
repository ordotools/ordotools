  /* =====================================================================
     Structure map: every box opens its file(s) in the Code tab.
     ===================================================================== */
  (function(){
    const svg=document.querySelector('#layers svg'); if(!svg) return;
    const T='ordotools/tools/', R=T+'repositories/', M=T+'migration_scripts/';
    const has=p=>BY.has(p);
    const under=(dir,skip)=>FILES.map(f=>f.p).filter(p=>p.startsWith(dir)&&p.endsWith('.py')&&!(skip||/__init__/).test(p));
    const symLine=q=>{ const s=SYMS.find(x=>x.q===q); return s?{p:s.p,line:s.s}:null };
    const B=[
      {x:20,y:20,w:160,h:56,t:'Entry scripts',files:['run.py','test.py']},
      {x:200,y:20,w:160,h:56,t:'ordotools.sh',files:['ordotools.sh']},
      {x:380,y:20,w:160,h:56,t:'Tests',files:['tests/test_.py','tests/run.py','tests/performance_history.json']},
      {x:560,y:20,w:160,h:56,t:'Benchmark and profilers',files:['benchmark.py','profiledRun.py','extendedRun.py','liturgical_profile_test.py','profile_wrapper.py','pyspy_profiler.py','benchmark_history.json']},
      {x:20,y:120,w:700,h:64,t:'LiturgicalCalendar.build()',files:[T+'main.py'],go:symLine('LiturgicalCalendar.build')},
      {x:20,y:240,w:124,h:64,t:'temporal.py',files:[T+'temporal.py']},
      {x:164,y:240,w:124,h:64,t:'rank.py',files:[T+'rank.py']},
      {x:308,y:240,w:124,h:64,t:'commemorations.py',files:[T+'commemorations.py']},
      {x:452,y:240,w:124,h:64,t:'feast.py',files:[T+'feast.py']},
      {x:596,y:240,w:124,h:64,t:'helpers.py',files:[T+'helpers.py']},
      {x:20,y:360,w:220,h:60,t:'FeastsRepository',files:[R+'feasts_repo.py']},
      {x:260,y:360,w:220,h:60,t:'TranslationsRepository',files:[R+'translations_repo.py']},
      {x:500,y:360,w:220,h:60,t:'Legacy repositories',files:[R+'temporal_repo.py',R+'sanctoral_repo.py',R+'dioceses_repo.py']},
      {x:20,y:470,w:200,h:60,t:'db.py',files:[T+'db.py']},
      {x:240,y:470,w:480,h:60,t:'ordotools.sqlite3',note:'The database file is binary, so it can\u2019t be shown as code. These files create and read it.',files:[T+'db.py','build_database.py',R+'feasts_repo.py',R+'translations_repo.py']},
      {x:240,y:590,w:200,h:60,t:'YAML data',files:FILES.map(f=>f.p).filter(p=>p.startsWith('data/'))},
      {x:460,y:590,w:260,h:60,t:'build_database.py',files:['build_database.py']},
      {x:760,y:20,w:300,h:80,t:'Unused modules',files:[T+'algorithm.py',T+'fasting.py',T+'sanctoral_repo.py',T+'logger.py']},
      {x:760,y:120,w:300,h:80,t:'Web admin (removed in 34c6497)',files:[]},
      {x:760,y:300,w:300,h:80,t:'Legacy Python data',files:[T+'temporal_data.py',T+'translations.py',T+'parts.py'].concat(under('ordotools/sanctoral/diocese/'),under('ordotools/sanctoral/country/'))},
      {x:760,y:440,w:300,h:90,t:'Export and migration scripts',files:['export_to_yaml.py','export_temporal_to_yaml.py','export_tranlsations_to_yaml.py','models.py','transform_yaml_nobility.py','migrate_temporal.py'].concat(under(M))},
    ];
    B.forEach(b=>{ b.files=b.files.filter(has) });
    const NS='http://www.w3.org/2000/svg';
    const layer=document.createElementNS(NS,'g'); layer.setAttribute('class','hits');
    B.forEach((b,i)=>{
      if(!b.files.length) return;
      const g=document.createElementNS(NS,'g');
      g.setAttribute('class','hit'); g.setAttribute('tabindex','0'); g.setAttribute('role','button');
      const single=b.files.length===1&&!b.note;
      const label=single?'Open '+b.files[0]:'Choose from '+b.files.length+' files: '+b.t;
      g.setAttribute('aria-label',label);
      if(single){ if(b.go){ g.dataset.go=b.go.p; g.dataset.line=b.go.line } else g.dataset.open=b.files[0] }
      else { g.dataset.box=i; g.setAttribute('aria-haspopup','menu') }
      const r=document.createElementNS(NS,'rect');
      ['x','y','width','height'].forEach((k,j)=>r.setAttribute(k,[b.x-2,b.y-2,b.w+4,b.h+4][j])); r.setAttribute('rx','5');
      const ti=document.createElementNS(NS,'title'); ti.textContent=label;
      const badge=document.createElementNS(NS,'text'); badge.setAttribute('x',b.x+b.w-8); badge.setAttribute('y',b.y+15); badge.setAttribute('text-anchor','end'); badge.setAttribute('class','hitb');
      badge.textContent=single?'open \u2197':b.files.length+' files \u25be';
      g.append(ti,r,badge); layer.appendChild(g);
    });
    svg.appendChild(layer);

    /* chooser for boxes that stand for several files */
    const sec=$('layers'); const menu=document.createElement('div'); menu.className='boxmenu'; menu.hidden=true; menu.setAttribute('role','menu'); sec.appendChild(menu);
    let openFor=null;
    function closeMenu(){ if(menu.hidden) return; menu.hidden=true; if(openFor){ openFor.setAttribute('aria-expanded','false'); try{openFor.focus({preventScroll:true})}catch(_){} } openFor=null }
    function showMenu(g){
      const b=B[+g.dataset.box];
      if(openFor===g){ closeMenu(); return }
      openFor=g; g.setAttribute('aria-expanded','true');
      menu.innerHTML='<div class="bmh"><b>'+esc(b.t)+'</b><span>'+b.files.length+' files</span></div>'+(b.note?'<p class="bmn">'+esc(b.note)+'</p>':'')
        +'<div class="bml">'+b.files.map(p=>{ const f=BY.get(p); const st=S[f.st]; return '<button type="button" role="menuitem" class="bmi" data-bm-open="'+esc(p)+'"><span class="nm">'+esc(p)+'</span>'+(st?'<span class="chip '+st[1]+'">'+esc(st[0])+'</span>':'')+'</button>' }).join('')+'</div>'
        +'<div class="bmf"><button type="button" class="btn" data-bm-all="1">Open all '+b.files.length+' in tabs</button></div>';
      menu.hidden=false;
      const sr=sec.getBoundingClientRect(), gr=g.getBoundingClientRect();
      const w=Math.min(380, sr.width-8);
      let left=gr.left-sr.left; left=Math.max(0,Math.min(left, sr.width-w));
      menu.style.width=w+'px'; menu.style.left=left+'px'; menu.style.top=(gr.bottom-sr.top+6)+'px';
      (menu.querySelector('.bmi')||menu).focus();
    }
    svg.addEventListener('click',e=>{ const g=e.target.closest('.hit[data-box]'); if(g){ e.preventDefault(); e.stopPropagation(); showMenu(g) } });
    svg.addEventListener('keydown',e=>{ const g=e.target.closest&&e.target.closest('.hit'); if(!g) return;
      if(e.key==='Enter'||e.key===' '){ e.preventDefault(); if(g.dataset.box) showMenu(g); else if(g.dataset.go) go(g.dataset.go,+g.dataset.line); else openFile(g.dataset.open) } });
    menu.addEventListener('click',e=>{
      const one=e.target.closest('[data-bm-open]'), all=e.target.closest('[data-bm-all]');
      if(one){ const p=one.dataset.bmOpen; closeMenu(); openFile(p) }
      else if(all){ const b=B[+openFor.dataset.box]; closeMenu(); b.files.forEach(p=>openFile(p,{push:false})); const i=tabs.findIndex(t=>t.p===b.files[0]); if(i>=0) activate(i) }
    });
    menu.addEventListener('keydown',e=>{
      const items=[...menu.querySelectorAll('button')], i=items.indexOf(document.activeElement);
      if(e.key==='Escape'){ e.preventDefault(); closeMenu() }
      else if(e.key==='ArrowDown'){ e.preventDefault(); (items[i+1]||items[0]).focus() }
      else if(e.key==='ArrowUp'){ e.preventDefault(); (items[i-1]||items[items.length-1]).focus() }
    });
    document.addEventListener('click',e=>{ if(!menu.hidden&&!menu.contains(e.target)&&!e.target.closest('.hit[data-box]')) closeMenu() });
    window.addEventListener('resize',closeMenu);
    const intro=sec.querySelector('p'); if(intro) intro.insertAdjacentHTML('beforeend',' Click any box to open its code; boxes that stand for several files let you pick one or open them all.');
  })();
