  /* ---------- paste a Claude reply: extract code blocks ---------- */
  const allPaths=FILES.map(f=>f.p);
  function resolvePath(s){
    if(!s) return null; s=s.replace(/^[ab]\//,'').replace(/^\.?\//,'').replace(/^ordotools-master\//,'').trim();
    if(BY.has(s)) return s;
    const m=allPaths.filter(p=>p.endsWith('/'+s)||p===s); if(m.length===1) return m[0];
    const b=allPaths.filter(p=>baseName(p)===baseName(s)); return b.length===1?b[0]:(s.includes('/')&&/\.\w+$/.test(s)?s:null);
  }
  function locate(orig, block){
    const t=block.map(x=>x.trim()).filter(Boolean); if(!t.length) return null;
    const first=t[0], last=t[t.length-1];
    const O=orig.map(x=>x.trim());
    const i=O.indexOf(first); if(i<0) return null;
    let j=-1; for(let k=i;k<Math.min(O.length,i+block.length*2+10);k++) if(O[k]===last) j=k;
    return j>=i?[i+1,j+1]:null;
  }
  function parseReply(text){
    const out=[]; const re=/(^|\n)([ \t]*)(```+|~~~+)([^\n]*)\n([\s\S]*?)\n\2\3[ \t]*(?=\n|$)/g; let m;
    while((m=re.exec(text))){
      const info=m[4].trim(), body=m[5].replace(new RegExp('^'+m[2],'gm'),''), before=text.slice(Math.max(0,m.index-400),m.index);
      const lang=(info.match(/^[\w+-]+/)||[''])[0].toLowerCase();
      const kv={}; info.replace(/(\w+)=("([^"]*)"|'([^']*)'|(\S+))/g,(_,k,__,a,b,c)=>{kv[k.toLowerCase()]=a??b??c;return ''});
      if(lang==='diff'||lang==='patch'||/^(---|\+\+\+|@@) /m.test(body)&&/^@@ /m.test(body)){ out.push(...parseDiff(body,kv)); continue }
      if(['bash','sh','shell','console','text','txt','json','yaml','yml','sql','html','css','javascript','js'].includes(lang)&&!kv.path&&!kv.file) continue;
      let path=resolvePath(kv.path||kv.file||kv.filename||(info.match(/[\w./-]+\.(py|html|js|yaml|yml|json|sql|cfg|toml|sh|txt)\b/)||[])[0]);
      if(!path){ const mm=[...before.matchAll(/[`*]*([\w./-]+\.(?:py|html|js|yaml|yml|json|sql|cfg|toml|sh))[`*]*/g)].pop(); path=resolvePath(mm&&mm[1]) }
      if(!path&&current) path=current.p;
      const lines=splitLines(body);
      let start=0,end=0,why='';
      const lv=(kv.lines||kv.line||'').toLowerCase();
      if(lv==='all'||lv==='new'||lv==='whole'){ start=end=0; why='whole file' }
      else if(/^\d+(\s*[-\u2013:]\s*\d+)?$/.test(lv)){ const q=lv.split(/[-\u2013:]/).map(x=>+x.trim()); start=q[0]; end=q[1]||q[0]; why='from the block header' }
      else {
        const bm=[...before.matchAll(/lines?\s+(\d+)\s*(?:[-\u2013]|to|through)\s*(\d+)|line\s+(\d+)/gi)].pop();
        const orig=path?linesOf(path):[];
        const loc=orig.length?locate(orig,lines):null;
        if(loc){ start=loc[0]; end=loc[1]; why='matched against the original' }
        else if(bm){ start=+(bm[1]||bm[3]); end=+(bm[2]||bm[3]); why='from the reply text' }
        else if(orig.length&&lines.length>=orig.length*0.6){ why='looks like the whole file' }
        else { start=1; end=Math.min(orig.length,lines.length)||1; why='needs a line range' }
      }
      const title=kv.title||((before.match(/(?:^|\n)\s*(?:#+\s*|\*\*|\d+\.\s*)([^\n*]{4,90})\**\s*:?\s*$/)||[])[1]||'').trim();
      out.push({path,start,end,code:body.replace(/\s+$/,''),title,why,ok:!!path});
    }
    return out;
  }
  function parseDiff(body,kv){
    const res=[]; let path=resolvePath(kv.path||kv.file), h=null;
    const flush=()=>{ if(h&&path){ res.push({path,start:h.a,end:h.a+h.old.length-1,code:h.nw.join('\n'),title:kv.title||'',why:'from a diff hunk',ok:true}) } h=null };
    splitLines(body).forEach(l=>{
      if(l.startsWith('+++ ')){ flush(); const q=l.slice(4).trim(); if(q!=='/dev/null') path=resolvePath(q)||path }
      else if(l.startsWith('--- ')){ flush() }
      else if(l.startsWith('@@')){ flush(); const m=l.match(/-(\d+)(?:,(\d+))?/); h={a:+(m?m[1]:1),old:[],nw:[]} }
      else if(h){ if(l.startsWith('-')) h.old.push(l.slice(1)); else if(l.startsWith('+')) h.nw.push(l.slice(1)); else { h.old.push(l.slice(1)); h.nw.push(l.slice(1)) } }
    });
    flush(); return res;
  }
  $('paste-go').addEventListener('click',()=>{
    pending=parseReply($('paste-in').value);
    const box=$('paste-found');
    if(!pending.length){ box.innerHTML='<p class="empty small">No code blocks found. Paste the whole reply, including the ``` fences.</p>'; return }
    box.innerHTML=pending.map((b,i)=>'<div class="pf" data-i="'+i+'"><div class="pfh"><select aria-label="File for block '+(i+1)+'" data-f="path">'+(b.path&&!BY.has(b.path)?'<option value="'+esc(b.path)+'" selected>'+esc(b.path)+' (new)</option>':'')+allPaths.filter(p=>/\.(py|html|js)$/.test(p)).map(p=>'<option value="'+esc(p)+'"'+(p===b.path?' selected':'')+'>'+esc(p)+'</option>').join('')+'</select>'
      +'<label><input type="checkbox" data-f="whole"'+(b.start?'':' checked')+'> whole file</label>'
      +'<label>lines <input type="number" min="1" data-f="start" value="'+(b.start||'')+'" aria-label="Start line"></label><label>\u2013 <input type="number" min="1" data-f="end" value="'+(b.end||'')+'" aria-label="End line"></label>'
      +'<label class="keep"><input type="checkbox" data-f="keep" checked> add</label></div>'
      +'<input type="text" data-f="title" placeholder="Title" value="'+esc(b.title||'')+'" aria-label="Title for block '+(i+1)+'">'
      +'<p class="why">'+esc(b.why)+' \u00b7 '+splitLines(b.code).length+' lines</p></div>').join('')
      +'<button type="button" class="pri" id="paste-add">Add '+pending.length+' Claude suggestion'+(pending.length===1?'':'s')+'</button>';
  });
  $('paste-found').addEventListener('click',async e=>{
    if(e.target.id!=='paste-add') return;
    let n=0;
    for(const el of $('paste-found').querySelectorAll('.pf')){
      const b=pending[+el.dataset.i], g=k=>el.querySelector('[data-f="'+k+'"]');
      if(!g('keep').checked) continue;
      const whole=g('whole').checked;
      await Store.add({path:g('path').value,start:whole?0:+g('start').value||1,end:whole?0:+g('end').value||+g('start').value||1,code:b.code,title:g('title').value.trim(),source:'claude',origin:'paste'}); n++;
    }
    $('paste-found').innerHTML=''; $('paste-in').value=''; pending=[];
    toast(n+' Claude suggestion'+(n===1?'':'s')+' added');
  });

  /* ---------- prompt composer ---------- */
  const pScope=$('p-scope'), pAsk=$('p-ask'), pOut=$('p-out');
  [pScope,pAsk,$('p-rel'),$('p-err'),$('p-drafts')].forEach(el=>el.addEventListener('input',composePrompt));
  let promptErr=null;
  function composePrompt(){
    if(!current) return;
    const p=current.p, f=current, L=linesOf(p);
    const scope=pScope.value;
    let s=1,e=L.length;
    if(scope==='note'&&curNote){ s=curNote.s; e=curNote.e }
    if(scope==='error'&&promptErr&&promptErr.p===p){ const ln=promptErr.line||1; s=Math.max(1,ln-12); e=Math.min(L.length,ln+12) }
    pScope.querySelector('[value="note"]').textContent=curNote?'Current note \u00b7 lines '+curNote.s+'\u2013'+curNote.e:'Current note';
    pScope.querySelector('[value="error"]').disabled=!(promptErr&&promptErr.p===p);
    const excerpt=L.slice(s-1,e).join('\n');
    const lines=[];
    lines.push('I\u2019m drafting pre-push changes to the ordotools repository ('+REPO+'), a Python generator for the traditional Roman liturgical calendar (Ordo). Propose code for the request below.');
    lines.push('');
    lines.push('Request: '+(pAsk.value.trim()||'(describe the change you want)'));
    lines.push('');
    lines.push('File: '+p+' ('+(s===1&&e===L.length?'whole file, ':'lines '+s+'\u2013'+e+' of ')+L.length+' lines)');
    { const fs=DocEdits.textFor('file'); if(fs) lines.push('What this file does: '+fs) }
    if(scope==='note'&&curNote) lines.push('This section: '+DocEdits.textFor(String(notes.indexOf(curNote))));
    if($('p-rel').checked){
      const E=(edgesByFile.get(p)||[]).filter(x=>x[2]>=s&&x[2]<=e), outs=[...new Set(E.map(x=>x[1]))].map(i=>dispQ(SYMS[i])+' ('+SYMS[i].p+':'+SYMS[i].s+')');
      const defs=(symsByFile.get(p)||[]).filter(x=>x.s>=s&&x.s<=e&&!x.q.startsWith('<'));
      const ins=[...new Set(defs.flatMap(d=>inE[d.i].map(x=>x[0]+':'+x[2])))].map(k=>{const [i,ln]=k.split(':');return dispQ(SYMS[+i])+' ('+SYMS[+i].p+':'+ln+')'});
      if(outs.length) lines.push('Calls: '+outs.slice(0,14).join('; ')+(outs.length>14?' \u2026':''));
      if(ins.length) lines.push('Called by: '+ins.slice(0,14).join('; ')+(ins.length>14?' \u2026':''));
    }
    lines.push('');
    lines.push('```python path='+p+' lines='+(s===1&&e===L.length?'all':s+'-'+e));
    lines.push(excerpt);
    lines.push('```');
    if($('p-err').checked){
      const errs=promptErr?[promptErr]:(lastCheck?lastCheck.problems.filter(x=>x.p===p||(x.frames||[]).some(fr=>fr.p===p)).slice(0,4):[]);
      if(errs.length){ lines.push(''); lines.push('Errors from the last check'+(lastCheck?' ('+lastCheck.label+', Python '+(lastCheck.python||'3.12')+')':'')+':');
        errs.forEach(x=>{ lines.push('- '+(x.type?x.type+': ':'')+x.msg+(x.where?' \u2014 in '+x.where:''));
          (x.frames||[]).slice(-5).forEach(fr=>lines.push('    at '+fr.p+':'+fr.line+' '+fr.fn+'  \u2192 '+fr.src)) }) }
    }
    if($('p-drafts').checked){
      const ap=Store.forFile(p).filter(d=>d.status==='applied');
      if(ap.length){ lines.push(''); lines.push('Changes already drafted for this file (original line numbers; avoid overlapping them):'); ap.forEach(d=>lines.push('- '+rangeLabel(d)+(d.title?': '+d.title:'')+' ('+srcLabel(d).toLowerCase()+')')) }
    }
    lines.push('');
    lines.push('How to answer:');
    lines.push('- Put each change in a fenced block whose info line names the file and the ORIGINAL lines it replaces, for example ```python path='+p+' lines='+s+'-'+Math.min(e,s+5)+' title="Short description"');
    lines.push('- The block holds the complete replacement for those lines, not a diff. Use lines=all to replace the whole file and lines=new for a new file.');
    lines.push('- Keep the existing indentation and say briefly why each change is needed.');
    const text=lines.join('\n');
    pOut.value=text;
    $('p-len').textContent=text.length.toLocaleString()+' characters';
  }
  $('p-copy').addEventListener('click',()=>copyText(pOut.value,'Prompt'));

  /* ---------- hooks from the viewer ---------- */
  const Drafts={
    onFile(p){ viewDraft=viewDraft&&hasDraft(p); paintCode(); if(promptErr&&promptErr.p!==p) promptErr=null; editing=null; renderDrafts();
      const L=linesOf(p).length; fS.max=fE.max=L },
    onNote(n){ curNote=n||null; if(n&&!editing&&document.activeElement!==fC&&!fC.value){ fS.value=n.s; fE.value=n.e } if(draftsOn&&pScope.value==='note') composePrompt() },
    askAbout(err){
      promptErr=err; draftsOn=true; applyLayout();
      const go2=()=>{ pScope.value='error'; if(!pAsk.value.trim()) pAsk.value='Fix this error: '+(err.type?err.type+': ':'')+err.msg; $('ask-box').open=true; renderDrafts(); pAsk.focus() };
      if(err.p&&BY.has(err.p)){ openFile(err.p,{line:err.line||1}); go2() } else go2();
    }
  };
  Store.subs.add(()=>{ if(current){ paintCode(); renderDrafts() } renderCheckFiles(); updateCheckBadge() });
  applyLayout();
